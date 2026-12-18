"""Strict typed citation verifier, markdown [EV-xx] checker, and dossier builder."""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timezone

from backend.forensics.evidence import Attribution, Hypothesis, ObservedFact
from backend.forensics.swaps import VerifiedSwap
from backend.harness.audit import audit
from backend.harness.report_text import report_text
from backend.harness.store import CaseStore
from backend.models import CaseSnapshot, CitationCheck, ClaimCheck, DossierExport, Evidence, ReportData

TypedEvidence = ObservedFact | Attribution | Hypothesis | VerifiedSwap

_CITATION_RE = re.compile(r"\[(EV-[0-9]+)\]")


@dataclass(frozen=True)
class Record:
    case_id: str
    ev_id: str
    evidence: TypedEvidence


class CitationVerifier:
    """Reject free prose, unverified fields and unsupported predicates."""

    def __init__(self, case_id: str, records: Iterable[Record]):
        self.case_id = case_id
        self._records: dict[str, TypedEvidence] = {}
        for record in records:
            if (
                not case_id
                or record.case_id != case_id
                or record.ev_id in self._records
                or not re.fullmatch(r"EV-[0-9]+", record.ev_id)
                or type(record.evidence)
                not in (ObservedFact, Attribution, Hypothesis, VerifiedSwap)
            ):
                raise ValueError("Invalid, duplicate or foreign evidence")
            self._records[record.ev_id] = record.evidence

    def render(self, claims: list[dict]) -> str:
        """Render strictly from typed engine records."""
        if type(claims) is not list or not claims:
            raise ValueError("Empty dossier")
        lines: list[str] = []
        for claim in claims:
            if (
                type(claim) is not dict
                or set(claim) != {"case_id", "ev_id", "kind"}
                or claim["case_id"] != self.case_id
                or type(claim["ev_id"]) is not str
            ):
                raise ValueError("Expected only a case, evidence ID and kind")
            item = self._records.get(claim["ev_id"])
            if item is None or claim["kind"] != type(item).__name__:
                raise ValueError("Unknown evidence or unsupported assertion")
            lines.append(f"[{claim['ev_id']}] {_describe(item)}")
        return "\n".join(lines)


def _describe(item: TypedEvidence) -> str:
    if isinstance(item, VerifiedSwap):
        return (
            f"Verified THORChain swap — {item.inbound.tx_hash} "
            f"({item.inbound.amount_wei} wei) → {item.btc_txid}:{item.vout} "
            f"({item.amount_sat} sat to {item.address})"
        )
    if isinstance(item, Attribution):
        return (
            f"Attribution on chain {item.chain} for {item.address} — "
            f"{item.label} per {item.source} as of {item.as_of}"
        )
    t = item.transfer
    if t.is_erc20:
        return (f"ERC-20 transfer on chain {t.chain}, {t.sender} → {t.recipient}, "
                f"{t.amount_wei} base units of {t.token_contract}, {t.tx_hash} (log {t.log_index})")
    location = "outer" if t.internal_row is None else f"internal row {t.internal_row}"
    movement = (
        f"chain {t.chain}, {t.sender} → {t.recipient}, {t.amount_wei} wei, "
        f"{t.tx_hash} ({location})"
    )
    if isinstance(item, Hypothesis):
        score = "" if item.score is None else f", score {item.score}/100"
        balance = (
            ""
            if item.opening_wei is None
            else f", opening balance {item.opening_wei} wei"
        )
        return f"Hypothesis ({item.reason}{balance}{score}) — {movement}"
    return f"Observed transfer (opening balance 0 wei) — {movement}"


def check_markdown_citations(markdown: str, valid_ev_ids: set[str]) -> list[CitationCheck]:
    """Scan a report for [EV-xx] citations and validate exact ID membership."""
    seen: set[str] = set()
    results: list[CitationCheck] = []
    for match in _CITATION_RE.finditer(markdown or ""):
        ev_id = match.group(1)
        if ev_id in seen:
            continue
        seen.add(ev_id)
        results.append(CitationCheck(ev_id=ev_id, ok=ev_id in valid_ev_ids))
    return results


_EXPLORERS = {1: "https://etherscan.io", 43114: "https://snowtrace.io", "btc": "https://mempool.space"}


def tx_link(chain: int | str, txid: str) -> str:
    pattern = r"[a-fA-F0-9]{64}" if chain == "btc" else r"0x[a-fA-F0-9]{64}"
    if chain not in _EXPLORERS or not re.fullmatch(pattern, txid):
        raise ValueError("Invalid transaction reference")
    return f"[{txid}]({_EXPLORERS[chain]}/tx/{txid})"


def _plain(value: object) -> str:
    """External text may not create Markdown, lines, or synthetic citations."""
    return re.sub(r"[\x00-\x1f\x7f`*_|<>\[\]\\]", " ", str(value)).strip()


def _page_link(ev: Evidence) -> str:
    url = str(ev.summary.get("url") or "")
    title = _plain(ev.title)
    if re.fullmatch(r"https?://[^\s()<>\[\]`\\]+", url):
        return f"[{title or 'URL'}]({url})"
    return title or "URL"


_ACTIONS = {"transfer": "transfer", "swap": "swap", "dex": "dex_swap",
            "source": "page", "follow": "transfer", "mixed": "transfer", "unknown": "transfer"}
_CLAIM = re.compile(r"(?:- )?([a-z]+) \[(EV-\d+)\]")


def _check_action(action: str, ev: Evidence | None) -> str | None:
    if ev is None:
        return "unknown_evidence"
    if _ACTIONS.get(action) != ev.kind:
        return "wrong_evidence_type"
    if action == "dex" and ev.summary.get("status") != "matched":
        return "unresolved_swap"
    balance = ev.summary.get("recipient_opening_balance_wei")
    if action == "mixed" and (balance is None or int(balance) <= 0):
        return "no_positive_opening_balance"
    if action == "unknown" and balance is not None:
        return "known_opening_balance"
    return None


def verify_report(store: CaseStore, draft: str) -> ReportData:
    """Compile case-scoped predicates. No free-form model assertion enters the report."""
    checks: list[ClaimCheck] = []
    selected: dict[str, Evidence] = {}
    follow = set()
    language = None
    for line_no, raw in enumerate(draft.splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        if line_no == 1 and re.fullmatch(r"lang [a-z]{2}", line):
            language = line[-2:]
            continue
        ids = _CITATION_RE.findall(line)
        match = _CLAIM.fullmatch(line)
        reason = "unsupported_assertion" if ids else "missing_evidence"
        if match:
            action, eid = match.groups()
            ev = store.evidences.get(eid)
            reason = _check_action(action, ev)
            if reason is None:
                selected[eid] = ev
                if action == "follow":
                    follow.add(eid)
        checks.append(ClaimCheck(line=line_no, ev_ids=ids, ok=reason is None, reason=reason))

    # Always include the seed and drawn records, even if a model omits them.
    # A missing/invalid plan falls back to observations, never to the draft.
    fallback = not selected or not any(e.kind != "page" for e in selected.values())
    for eid, ev in store.evidences.items():
        if (fallback or eid in store.edges or ev.kind in ("page", "dex_swap", "swap")
                or (store.seed_tx and ev.summary.get("tx_hash") == store.seed_tx)):
            selected[eid] = ev
    text = report_text(store.goal, language)
    review = audit(store)
    facts, limits, sources, questions, flows = [], [], [], [], []
    for eid, ev in selected.items():
        s = ev.summary
        ref = f"[{eid}]"
        if ev.kind == "page":
            sources.append(f"{_page_link(ev)} {ref}")
            continue
        if ev.kind not in ("transfer", "swap", "dex_swap"):
            continue
        tx = tx_link(ev.chain, s["tx_hash"])
        if ev.kind == "swap":
            target = tx_link("btc", s["btc_txid"])
            facts.append(f"THORChain · {s['inbound_amount']} → {s['outbound_amount']} · "
                         f"`{_plain(s['to'])}` · {tx} → {target}:{s['btc_vout']} {ref}")
        elif ev.kind == "dex_swap":
            pool = f"{s['family']} · `{s['pool']}`"
            if s["status"] != "matched":
                limits.append(f"{pool} · Swap ? · {tx} {ref}")
            else:
                legs = [store.evidences[s[k]] for k in ("input_ev_id", "output_ev_id")]
                amounts = " → ".join(f"{_plain(leg.summary['amount'])} [{leg.ev_id}]" for leg in legs)
                facts.append(f"{pool} · {amounts} · {tx} {ref}")
        else:
            amount = _plain(s["amount"])
            if s.get("token_contract"):
                amount += f" · `{s['token_contract']}`"
            route = f"`{s['from']}` → `{s['to']}`"
            facts.append(f"**{amount}** · {route} · #{s['block']} · {tx} {ref}")
            balance = s["recipient_opening_balance_wei"]
            if balance is None:
                limits.append(f"{text.unknown} · `{s['to']}` {ref}")
            elif int(balance) > 0:
                limits.append(f"{text.mixed} · `{s['to']}` · {balance} wei {ref}")
            if eid in follow:
                questions.append(f"{text.follow} `{s['to']}` {ref}")

    for row in review.balances:
        # Keep terminal one-sided rows in the structured audit. Highlight
        # through-accounts and explicitly scanned addresses in the narrative.
        if (row.incoming == "0" or row.outgoing == "0") and row.node_id not in store.explored:
            continue
        asset = row.token_contract or ("sat" if row.asset == "BTC" else f"{row.asset} / wei")
        refs = " ".join(f"[{eid}]" for eid in row.ev_ids)
        flows.append(f"`{row.node_id}` · `{asset}` · {row.incoming} − {row.outgoing} = **{row.net}** {refs}")
    if not review.connected or review.missing_seed_edges:
        refs = " ".join(f"[{eid}]" for eid in review.missing_seed_edges)
        limits.append(f"{text.graph} {refs}".strip())
    for scope in review.incomplete_scans:
        target = scope.rsplit(": ", 1)[0].replace(" both ", " ↔ ").replace(" out ", " → ")
        target = target.replace(" in ", " ← ").replace("latest", "…")
        limits.append(f"{text.incomplete} · `{_plain(target)}`")

    blocks = []
    for heading, lines in ((text.facts, facts or [text.empty]), (text.net, flows),
                           (text.hypotheses, limits), (text.sources, sources), (text.questions, questions)):
        if lines:
            blocks.append(f"## {heading}\n\n" + "\n".join(f"- {line}" for line in lines))
    markdown = "\n\n".join(blocks)
    # Backwards compatibility: citations measure ID membership, claims measure support.
    citations = check_markdown_citations(markdown + "\n" + draft, set(store.evidences))
    return ReportData(markdown=markdown, citations=citations, claims=checks, audit=review)


def build_dossier(
    snapshot: CaseSnapshot,
    evidences: dict[str, Evidence],
) -> DossierExport:
    """Compile a verifiable Markdown dossier and CEX freeze-request template."""
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    report_md = snapshot.report.markdown if snapshot.report else "_Investigation still in progress — no final narrative report yet._"
    citations = list(snapshot.report.citations) if snapshot.report else []

    ledger_lines = [
        "| Evidence ID | Kind | Chain | Summary | Source SHA-256 |",
        "|---|---|---|---|---|",
    ]
    web_lines = []
    for ev_id in sorted(evidences.keys()):
        ev = evidences[ev_id]
        if ev.kind == "page":
            web_lines.append(f"- {_page_link(ev)} [{ev_id}]")
            continue
        digest = ev.sources[0].sha256[:12] + "…" if ev.sources and ev.sources[0].sha256 else "n/a"
        title_clean = _plain(ev.title)
        if ev.summary.get("tx_hash"):
            title_clean += " · " + tx_link(ev.chain, ev.summary["tx_hash"])
        if ev.summary.get("btc_txid"):
            title_clean += " → " + tx_link("btc", ev.summary["btc_txid"])
        ledger_lines.append(f"| `{ev.ev_id}` | `{ev.kind}` | `{ev.chain}` | {title_clean} | `{digest}` |")

    if web_lines:
        ledger_lines.extend(["", "## Internet sources (unverified context)", "", *web_lines])

    pinned_nodes = [n for n in snapshot.nodes if n.pinned]
    pinned_block = ""
    if pinned_nodes:
        rows = [
            f"- `{n.id}`"
            + (f" — **{n.label}** ({n.label_source})" if n.label else "")
            for n in pinned_nodes
        ]
        pinned_block = "\n## Investigator Pinned Entities\n\n" + "\n".join(rows) + "\n"

    seed_ref = snapshot.seed_tx or snapshot.seed_address or "n/a"
    seed_label = "Seed Transaction" if snapshot.seed_tx else "Seed Address"
    seed_display = tx_link(snapshot.chain, seed_ref) if snapshot.seed_tx else f"`{seed_ref}`"
    dossier_md = (
        f"# ChainSnitch Forensic Case Dossier — `{snapshot.case_id}`\n\n"
        f"- **Generated (UTC):** {generated_at}\n"
        f"- **Seed Chain:** `{snapshot.chain}`\n"
        f"- **{seed_label}:** {seed_display}\n"
        f"- **Model:** `{snapshot.model}` (`{snapshot.mode}`)\n"
        f"- **Status:** `{snapshot.status}`\n"
        f"- **On-chain records:** {len(evidences) - len(web_lines)}\n\n"
        f"---\n\n"
        f"## Investigation Report\n\n"
        f"{report_md.strip()}\n"
        f"{pinned_block}\n"
        f"## On-chain evidence ledger\n\n"
        + "\n".join(ledger_lines)
        + "\n\n---\n"
        f"_Amounts are displayed from recorded base units. Net flows exclude fees and activity "
        f"outside the observed data. Internet sources are unverified context._\n"
    )

    # CEX / Law Enforcement Freeze Request template grounded strictly in recorded facts
    fact_edges = [e for e in snapshot.edges if e.kind == "fact" and e.ev_ids]
    hyp_edges = [e for e in snapshot.edges if e.kind == "hypothesis" and e.ev_ids]
    exchange_nodes = [n for n in snapshot.nodes if n.role == "exchange" and n.label and n.label_source]

    tx_bullets = []
    for e in fact_edges:
        tx_bullets.append(
            f"- `[{', '.join(e.ev_ids)}]` **Observed Fact** · `{e.amount}` · `{e.from_}` → `{e.to}` "
            f"(tx `{e.tx_hash}`, block `{e.block}`, UTC `{e.timestamp}`)"
        )
    for e in hyp_edges:
        tx_bullets.append(
            f"- `[{', '.join(e.ev_ids)}]` **Hypothesis ({e.reason or 'unverified'})** · `{e.amount}` · "
            f"`{e.from_}` → `{e.to}` (tx `{e.tx_hash}`, block `{e.block}`)"
        )
    if not tx_bullets:
        for ev_id in sorted(evidences.keys()):
            ev = evidences[ev_id]
            if ev.kind in ("transfer", "swap"):
                tx_bullets.append(f"- `[{ev.ev_id}]` {ev.title} (tx `{ev.summary.get('tx_hash', 'n/a')}`)")

    target_entities = (
        "\n".join(f"- `{n.address}` — {n.label} (source: {n.label_source})" for n in exchange_nodes)
        if exchange_nodes
        else "- _[Insert target VASP / exchange deposit address identified in the evidence ledger above]_"
    )

    freeze_request = (
        f"Subject: Urgent Asset Preservation & Trace Inquiry — Case {snapshot.case_id}\n\n"
        f"To: Compliance & Law Enforcement Response Team\n"
        f"Date (UTC): {generated_at}\n"
        f"Originating Seed ({seed_label}, Chain {snapshot.chain}): {seed_ref}\n\n"
        f"1. Summary of On-Chain Trace\n"
        f"   We are investigating suspected illicit funds originating from "
        f"{seed_ref}. The following on-chain movements were captured with immutable "
        f"API snapshots:\n\n"
        + ("\n".join(tx_bullets) if tx_bullets else "- No transfers recorded yet.")
        + "\n\n2. Relevant Attributed / Exchange Addresses\n"
        + target_entities
        + "\n\n3. Requested Action\n"
        f"   Pending formal legal process, please review the referenced transaction hashes and "
        f"advise on preservation procedures per your compliance policy.\n\n"
        f"4. Evidentiary Caveat\n"
        f"   Address attributions reflect public labels with recorded snapshot dates and do not "
        f"by themselves establish customer identity or beneficial ownership. Any movement marked "
        f"'mixed_funds' or 'unknown_balance' denotes a non-zero or unestablished pre-credit balance.\n"
    )

    return DossierExport(
        case_id=snapshot.case_id,
        chain=snapshot.chain,
        seed_tx=snapshot.seed_tx,
        seed_address=snapshot.seed_address,
        generated_at=generated_at,
        markdown=dossier_md,
        freeze_request=freeze_request,
        citations=citations,
        evidence_count=len(evidences),
    )
