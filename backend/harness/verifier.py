"""The model may select typed citations only. Render from engine records."""

import re
from collections.abc import Iterable
from dataclasses import dataclass

from backend.forensics.evidence import Attribution, Hypothesis, ObservedFact
from backend.forensics.swaps import VerifiedSwap

Evidence = ObservedFact | Attribution | Hypothesis | VerifiedSwap


@dataclass(frozen=True)
class Record:
    case_id: str
    ev_id: str
    evidence: Evidence


class CitationVerifier:
    def __init__(self, case_id: str, records: Iterable[Record]):
        self.case_id = case_id
        self._records = {}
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
        """Reject free prose, unverified fields and unsupported predicates."""
        if type(claims) is not list or not claims:
            raise ValueError("Empty dossier")
        lines = []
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


def _describe(item: Evidence) -> str:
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
