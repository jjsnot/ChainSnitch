"""Regression cases for receipts, pagination, graph integrity and report verification."""

from dataclasses import replace
from unittest.mock import AsyncMock

import httpx
import pytest

from backend.forensics.cache import CachedHttpClient
from backend.forensics.evidence import Transfer, classify, format_units
from backend.forensics.events import SWAP_V2, SWAP_V3, TRANSFER, dex_swaps, receipt_transfers
from backend.forensics.labels import AttributionStore
from backend.forensics.routescan import AddressPage, EnrichedTransfer, RoutescanClient, movements, trace_inbound
from backend.forensics.swaps import match_swap
from backend.harness.audit import audit, rank_branches, reconcile
from backend.harness.store import CaseStore
from backend.harness.tools import ToolExecutor
from backend.harness.verifier import build_dossier, verify_report
from backend.models import SteerRequest
from evals.replay import capture, cases, read_transfers

A, B, C, D, POOL, TOKEN = ["0x" + i * 40 for i in "123456"]
TX = "0x" + "a" * 64
OTHER = "0x" + "b" * 64
USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"
T = Transfer(1, TX, 100, 0, A, B, 10**18)
EMPTY = {"status": "0", "message": "No transactions found", "result": []}


def new_store(**kwargs):
    return CaseStore("case", 1, labels=AttributionStore(), **(kwargs or {"seed_tx": TX}))


def enriched(t, opening=None, raw=None):
    return EnrichedTransfer(t, classify(t, opening), opening, [], raw or {})


def link(eid):
    return {"op": "link", "ev_id": eid, "kind": "fact"}


def log(sig, contract, a, b, values, index):
    return {
        "address": contract, "logIndex": hex(index), "transactionHash": TX,
        "topics": [sig, "0x" + a[2:].zfill(64), "0x" + b[2:].zfill(64)],
        "data": "0x" + "".join(f"{n % 2**256:064x}" for n in values),
    }


def receipt(*logs):
    return {"status": "0x1", "transactionHash": TX, "blockNumber": "0x64",
            "transactionIndex": "0x0", "logs": list(logs)}


def test_euler_pinned_receipt_keeps_native_and_dai_separate():
    native, dai = read_transfers("euler", cases("native")["euler"])
    assert native.asset == "ETH" and dai.asset == "DAI"
    assert dai.amount_wei == 34186225919500945938720264
    assert dai.log_index == 46 and dai.internal_row is None
    assert dai.amount_display == "34186225.919500945938720264 DAI"
    assert trace_inbound(dai, lambda _: pytest.fail("native balance queried")).reason == "unknown_balance"


def test_token_only_receipt_exact_amount_repeated_legs_and_invalid_logs():
    tx = {"chainId": "0x1", "hash": TX, "blockNumber": "0x64", "transactionIndex": "0x0", "value": "0x0"}
    valid = log(TRANSFER, USDC, A, B, [10**6], 1)
    nft = valid | {"topics": [*valid["topics"], "0x" + "0" * 64], "data": "0x"}
    unknown = log(TRANSFER, TOKEN, A, B, [2**256-1], 3)
    r = receipt(nft, valid | {"removed": True}, valid | {"data": "0x12"}, valid,
                valid | {"logIndex": "0x2"}, unknown)
    tokens = movements(1, TX, tx, r)
    assert len(tokens) == 3 and len({t.dedup_key for t in tokens}) == 3
    assert tokens[0].amount_display == "1 USDC"
    assert tokens[2].amount_display == f"{2**256-1} ERC20 (raw)"
    assert format_units(10**60 + 1, 18, "T") == "1" + "0"*42 + ".000000000000000001 T"
    assert format_units(1230, 0, "T") == "1230 T"
    with pytest.raises(ValueError, match="receipt"):
        movements(1, TX, tx, receipt(valid | {"transactionHash": OTHER}))
    with pytest.raises(ValueError, match="duplicate"):
        movements(1, TX, tx, receipt(valid, valid))


@pytest.mark.parametrize("signature,values", [(SWAP_V2, [100, 0, 0, 20]), (SWAP_V3, [-20, 100, 7, 5, -1])])
async def test_swap_family_requires_both_exact_token_legs(signature, values):
    r = receipt(log(TRANSFER, USDC, A, POOL, [100], 1), log(TRANSFER, TOKEN, POOL, B, [20], 2),
                log(signature, POOL, C, B, values, 3))
    legs = receipt_transfers(1, r, None)
    assert dex_swaps(r, {"EV-01": legs[0]})[0]["status"] == "unresolved"
    client = AsyncMock()
    client.inspect_tx.return_value = [enriched(t, raw={"receipt": {"result": r}}) for t in legs]
    store = new_store()
    tools = ToolExecutor(store, client, None, store.labels)
    for i in range(2):
        result = await tools.execute(i, str(i), "inspect_tx", {"chain": 1, "tx_hash": TX})
        assert result.ok and result.ev_ids == ["EV-01", "EV-02", "EV-03"]
        swap = result.payload["dex_swaps"][0]
        assert swap["status"] == "matched"
        assert (swap["input_ev_id"], swap["output_ev_id"]) == ("EV-01", "EV-02")
    assert len(audit(store).balances) == 4
    with pytest.raises(ValueError, match="non-transfer"):
        store.apply_agent_graph_ops(1, [link("EV-03")])
    checked = verify_report(store, "lang ru\ndex [EV-03]\nswap [EV-03]")
    assert [c.ok for c in checked.claims] == [True, False]
    assert "Uniswap" in checked.markdown


def account_row(i, **values):
    return {"hash": f"0x{i:064x}", "blockNumber": str(i), "transactionIndex": "0",
            "from": A, "to": B, "value": str(i), "isError": "0", **values}


async def test_real_upstream_pages_sparse_direction_and_token_dedup(tmp_path):
    requested = []
    rows = [account_row(i, **{"from": B, "to": A}) for i in range(1, 101)]
    rows.append(account_row(101, value=str(10**22)))
    token = account_row(4, contractAddress=USDC, hash=TX, tokenDecimal="18", tokenSymbol="FAKE")

    def serve(request):
        params = request.url.params
        action = params["action"]
        if action == "balancehistory":
            return httpx.Response(200, json={"status": "1", "result": "0"})
        page = int(params["page"])
        requested.append((action, page))
        batch = {"txlist": rows, "txlistinternal": [], "tokentx": [token, token]}[action]
        part = batch[(page-1)*100:page*100]
        return httpx.Response(200, json={"status": "1", "result": part} if part else EMPTY)

    async with httpx.AsyncClient(transport=httpx.MockTransport(serve)) as raw:
        store = new_store(seed_address=A)
        rs = RoutescanClient(CachedHttpClient(tmp_path, client=raw))
        tools = ToolExecutor(store, rs, None, store.labels)
        result = await tools.execute(1, "scan", "explore_address",
                                     {"chain": 1, "address": A, "direction": "out", "limit": 1})
    assert result.ok and result.payload["complete"] and result.payload["pages"] >= 3
    assert ("txlist", 2) in requested and ("tokentx", 1) in requested
    assert [ev.summary["amount_wei"] for ev in store.evidences.values()] == ["4", "4", str(10**22)]
    assert result.payload["transfers"][0]["asset"] == "USDC"
    for i in range(2):
        _, fresh = store.record_transfer(enriched(Transfer(1, TX, 4, 0, A, B, 4, token_contract=USDC,
                                                          log_index=9+i, occurrence=i)))
        assert not fresh
    assert len(store.evidences) == 3


async def test_automatic_scan_cap_resume_and_branch_choice():
    store = new_store(seed_address=A)
    client = AsyncMock()
    client.explore_address.side_effect = [
        AddressPage([enriched(T)], "next", 2),
        AddressPage([enriched(replace(T, recipient=C, tx_hash=OTHER, amount_wei=10**22))], None, 2),
        AddressPage([], None, 0),
    ]
    tools = ToolExecutor(store, client, None, store.labels, max_scan_pages=1)
    first = await tools.execute(1, "scan", "explore_address", {"chain": 1, "address": A})
    assert not first.payload["complete"] and audit(store).incomplete_scans
    args, = tools.pending_scans.values()
    second = await tools.execute(2, "scan2", "explore_address", args)
    assert second.payload["complete"] and not audit(store).incomplete_scans
    assert second.payload["ranked_branches"][0]["address"] == C
    result = await tools.execute(3, "auto", "follow_best_branch", {"to_block": 200})
    assert result.payload["selected"]["address"] == C
    assert client.explore_address.call_args.args == (1, C)
    assert client.explore_address.call_args.kwargs["to_block"] == 200
    assert rank_branches(store)[0]["address"] == B


def test_graph_rejects_detached_evidence_even_with_grey_bridge_and_rolls_back():
    store = new_store()
    store.record_transfer(enriched(T))
    store.record_transfer(enriched(replace(T, tx_hash=OTHER, sender=C, recipient=D)))
    store.record_transfer(enriched(replace(T, tx_hash="0x"+"c"*64, sender=B, recipient=C)))
    store.apply_agent_graph_ops(1, [link("EV-01")])
    assert store.edges["EV-01"].reason == "unknown_balance"
    before = store.snapshot()
    with pytest.raises(ValueError, match="Disconnected"):
        store.apply_agent_graph_ops(2, [{"op": "draw", "from": "1:"+B, "to": "1:"+C, "note": "guess"},
                                        link("EV-02")])
    assert store.snapshot() == before
    store.apply_agent_graph_ops(3, [link("EV-02"), link("EV-03")])
    assert audit(store).connected
    with pytest.raises(ValueError, match="Disconnected"):
        store.apply_agent_graph_ops(4, [{"op": "remove", "id": "EV-03"}])
    assert len(store.edges) == 3
    store.submit_steer(SteerRequest(action="prune", node_id="1:"+B))
    assert rank_branches(store) == []


def test_reconcile_per_chain_contract_self_transfer_and_cross_chain():
    store = new_store()
    for t in (T, replace(T, tx_hash=OTHER, sender=B, recipient=C, amount_wei=10**18+7),
              replace(T, tx_hash="0x"+"c"*64, sender=B, recipient=B, amount_wei=100),
              replace(T, chain=43114), replace(T, token_symbol="ETH", token_contract=TOKEN)):
        store.record_transfer(enriched(t))
    balances = {(b.node_id, b.token_contract): b for b in reconcile(store.evidences)}
    row = balances["1:"+B, None]
    assert row.net == "-7" and row.status == "net_outflow" and len(row.ev_ids) == 3
    assert balances["43114:"+B, None].net == balances["1:"+B, TOKEN].net == str(10**18)
    inbound, = read_transfers("swap", cases("crosschain")["swap"])
    swap = match_swap(inbound, capture("swap"), capture("swap_btc"))
    store = new_store(seed_tx=inbound.tx_hash)
    store.record_transfer(enriched(inbound))
    store.record_swap(swap, [], {})
    rows = {b.node_id: b for b in audit(store).balances}
    assert rows["1:"+inbound.sender].outgoing == str(inbound.amount_wei)
    assert rows["btc:"+swap.address].incoming == "221535"
    report = verify_report(store, "lang en\nswap [EV-02]")
    assert "https://mempool.space/tx/" + swap.btc_txid in report.markdown


def test_claim_predicates_deny_invented_information_and_wrong_source():
    store = new_store(seed_tx=TX, goal="Куда ушли средства?")
    store.record_transfer(enriched(T, 10))
    store.record_page(url="https://example.test/x", title="News [EV-999]", source_kind="web_search")
    report = verify_report(store, "\n".join([
        "transfer [EV-01]", "mixed [EV-01]", "source [EV-02]", "follow [EV-01]",
        "999 ETH [EV-01]", "unknown [EV-01]", "transfer [EV-02]", "source [EV-01]",
        "transfer [EV-99]", "Someone cashed out", "transfer [EV-01] and [EV-02]",
    ]))
    assert [c.ok for c in report.claims] == [True]*4 + [False]*7
    assert report.claims[-2].reason == "missing_evidence"
    assert "999 ETH" not in report.markdown and "cashed out" not in report.markdown
    assert "https://etherscan.io/tx/" + TX in report.markdown
    assert "Ончейн-факты" in report.markdown and "Начальный остаток" in report.markdown
    assert "[EV-02]" not in report.markdown.split("## Интернет-источники")[0]
    assert "[EV-999]" not in report.markdown
    store.report = report
    dossier = build_dossier(store.snapshot(), store.evidences)
    ledger = dossier.markdown.split("## On-chain evidence ledger")[1].split("## Internet")[0]
    assert "EV-02" not in ledger and "News" not in dossier.freeze_request


def test_ronin_rank_skips_pass_through_and_pre_seed_history():
    store = new_store(seed_tx=cases("native")["ronin"]["tx_hash"])
    legs = read_transfers("ronin", cases("native")["ronin"])
    for t in legs:
        store.record_transfer(enriched(t))
    assert rank_branches(store)[0]["address"] == legs[-1].recipient
    store.explored.add("1:" + legs[-1].recipient)
    store.record_transfer(enriched(replace(T, sender=legs[-1].recipient, block=1)))
    assert B not in {b["address"] for b in rank_branches(store)}


async def test_failed_token_index_is_partial_not_evidence_of_absence(tmp_path):
    def serve(request):
        result = EMPTY if request.url.params["action"] != "tokentx" else {"status": "0", "result": "NOTOK"}
        return httpx.Response(200, json=result)

    store = new_store(seed_address=A)
    async with httpx.AsyncClient(transport=httpx.MockTransport(serve)) as raw:
        rs = RoutescanClient(CachedHttpClient(tmp_path, client=raw))
        tools = ToolExecutor(store, rs, None, store.labels)
        result = await tools.execute(1, "scan", "explore_address", {"chain": 1, "address": A})
        assert not result.payload["complete"] and "tokentx" in result.payload["warnings"][0]
    assert "Неполная выборка" in verify_report(store, "lang ru").markdown
