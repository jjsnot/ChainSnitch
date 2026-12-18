"""Case-level graph integrity, accounting and next-hop selection."""

from __future__ import annotations

from collections import defaultdict
from fractions import Fraction
from typing import TYPE_CHECKING

from backend.models import Evidence, FlowBalance, TraceAudit

if TYPE_CHECKING:
    from .store import CaseStore


def _reachable(adjacency: dict[str, set[str]], roots: set[str]) -> set[str]:
    seen = set(roots)
    todo = list(roots)
    while todo:
        for node in adjacency.get(todo.pop(), ()):
            if node not in seen:
                seen.add(node)
                todo.append(node)
    return seen


def graph_check(store: CaseStore) -> tuple[set[str], set[str], list[str]]:
    """Weak connectivity to the seed. A grey conjecture cannot connect two verified components."""
    backed: dict[str, set[str]] = defaultdict(set)
    all_links: dict[str, set[str]] = defaultdict(set)
    seed_ids = [ev.ev_id for ev in store.evidences.values() if ev.kind == "transfer"
                and ev.chain == store.chain and ev.summary["tx_hash"] == store.seed_tx]
    roots = set()
    if store.seed_address:
        roots.add(f"{store.chain}:{store.seed_address}")
    elif seed_ids:
        # Keep a single anchor even if a receipt contains unrelated log spam.
        seed = store.evidences[seed_ids[0]]
        roots.add(f"{seed.chain}:{seed.summary['from']}")
    for edge in store.edges.values():
        for graph in ([all_links, backed] if edge.ev_ids else [all_links]):
            graph[edge.from_].add(edge.to)
            graph[edge.to].add(edge.from_)
    disconnected = set(backed) - _reachable(backed, roots)
    isolated = set(store.nodes) - _reachable(all_links, roots)
    return disconnected, isolated, [eid for eid in seed_ids if eid not in store.edges]


def reconcile(evidences: dict[str, Evidence]) -> list[FlowBalance]:
    """Net observed flows. Never count the synthetic ETH→BTC edge as another ETH debit."""
    groups: dict[tuple[str, str | None], FlowBalance] = {}
    outer = {(e.chain, e.summary["tx_hash"]) for e in evidences.values()
             if e.kind == "transfer" and not e.summary.get("token_contract")
             and e.summary.get("internal_row") is None}

    def add(ev: Evidence, node: str, asset: str, contract: str | None, amount: int, incoming: bool):
        key = (node, contract)
        if key not in groups:
            groups[key] = FlowBalance(node_id=node, asset=asset, token_contract=contract,
                                      incoming="0", outgoing="0", net="0", status="balanced", ev_ids=[])
        row = groups[key]
        if incoming:
            row.incoming = str(int(row.incoming) + amount)
        else:
            row.outgoing = str(int(row.outgoing) + amount)
        if not row.ev_ids or row.ev_ids[-1] != ev.ev_id:
            row.ev_ids.append(ev.ev_id)

    for ev in evidences.values():
        s = ev.summary
        if ev.kind == "transfer":
            for key in ("from", "to"):
                add(ev, f"{ev.chain}:{s[key]}", s["asset"], s.get("token_contract"),
                    int(s["amount_wei"]), key == "to")
        elif ev.kind == "swap":
            if (ev.chain, s["tx_hash"]) not in outer:
                add(ev, f"{ev.chain}:{s['from']}", "ETH", None, int(s["inbound_amount_wei"]), False)
            add(ev, f"btc:{s['to']}", "BTC", None, int(s["outbound_amount_sat"]), True)
    for row in groups.values():
        delta = int(row.incoming) - int(row.outgoing)
        row.net = str(delta)
        row.status = "net_inflow" if delta > 0 else "net_outflow" if delta < 0 else "balanced"
    return list(groups.values())


def audit(store: CaseStore) -> TraceAudit:
    detached, isolated, missing = graph_check(store)
    return TraceAudit(
        connected=bool(store.edges) and not (detached or isolated)
                  and any(e.ev_ids for e in store.edges.values()),
        disconnected_nodes=sorted(detached | isolated),
        unbacked_edges=[e.id for e in store.edges.values() if not e.ev_ids],
        missing_seed_edges=missing, incomplete_scans=sorted(store.incomplete_scans.values()),
        balances=reconcile(store.evidences),
    )


def rank_branches(store: CaseStore, limit: int = 5) -> list[dict]:
    """Rank by investigator priority, attribution, then share of the same source asset."""
    explored = store.explored
    totals = defaultdict(int)
    groups = defaultdict(list)
    # Only follow forward movements reachable from the seed. Ignore historical
    # payments seen before the recipient was credited and unrelated inspections.
    transfers = sorted(
        (ev for ev in store.evidences.values() if ev.kind == "transfer" and ev.chain == store.chain),
        key=lambda e: (e.summary["block"], e.summary["tx_index"]),
    )
    reachable = {f"{store.chain}:{store.seed_address}"} if store.seed_address else set()
    for ev in transfers:
        s = ev.summary
        source, target = f"{ev.chain}:{s['from']}", f"{ev.chain}:{s['to']}"
        if source == target or s["to"] in ("0x" + "0" * 40, "0x" + "0" * 36 + "dead"):
            continue
        if s["tx_hash"] != store.seed_tx and (source not in explored or source not in reachable):
            continue
        if source in store.nodes and store.nodes[source].status == "pruned":
            continue
        reachable.add(target)
        key = (source, s.get("token_contract"))
        totals[key] += int(s["amount_wei"])
        node = store.nodes.get(target)
        if target in explored or (node and node.status != "open"):
            continue
        groups[key, target].append(ev)

    intermediaries = {source for source, _ in totals}
    ranked = []
    for (key, target), records in groups.items():
        first = min(records, key=lambda e: e.summary["block"])
        s = first.summary
        amount = sum(int(e.summary["amount_wei"]) for e in records)
        share = Fraction(amount, totals[key])
        attr = store.labels.lookup(first.chain, s["to"])
        role = store.labels.infer_role(attr)
        pinned = bool(store.nodes.get(target) and store.nodes[target].pinned)
        score = (
            target == store.deep_dive, pinned, role == "suspect", target not in intermediaries,
            role in ("bridge", "mixer", "exchange"), share, s["recipient_opening_balance_wei"] == "0",
        )
        ranked.append((score, {
            "node_id": target, "chain": first.chain, "address": s["to"], "from_block": s["block"],
            "asset": s["asset"], "token_contract": key[1], "amount_raw": str(amount),
            "source_share_bps": int(share * 10000), "role": role, "pinned": pinned,
            "ev_ids": [e.ev_id for e in records],
        }))
    ranked.sort(key=lambda pair: pair[0], reverse=True)
    result = {}
    for _, branch in ranked:
        result.setdefault(branch["node_id"], branch)
    return list(result.values())[:limit]
