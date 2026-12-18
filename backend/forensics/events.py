"""Decode fungible transfers and pool events from successful EVM receipts."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import replace
from typing import Any, Iterator

from .evidence import Transfer, evm_address

TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
SWAP_V2 = "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822"
SWAP_V3 = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67"

# Receipt events do not include decimals. Never guess a scale from a symbol.
TOKENS = {
    (1, "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"): ("USDC", 6),
    (1, "0xdac17f958d2ee523a2206206994597c13d831ec7"): ("USDT", 6),
    (1, "0x6b175474e89094c44da98b954eedeac495271d0f"): ("DAI", 18),
    (1, "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"): ("WETH", 18),
    (43114, "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e"): ("USDC", 6),
    (43114, "0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7"): ("WAVAX", 18),
}


def token_metadata(chain: int, contract: str, row: dict) -> tuple[str | None, int | None]:
    if (chain, contract) in TOKENS:
        return TOKENS[chain, contract]
    raw = str(row.get("tokenDecimal"))
    decimals = int(raw) if re.fullmatch(r"[0-9]{1,3}", raw) and int(raw) <= 255 else None
    return row.get("tokenSymbol"), decimals


def _logs(receipt: dict, signatures: set[str]) -> Iterator[tuple[int, str, str, str, str, str]]:
    """Only accept indexed addresses, canonical ABI words and matching receipt identity."""
    if receipt.get("status") != "0x1":
        return
    seen = set()
    for log in receipt.get("logs") or []:
        if not isinstance(log, dict) or log.get("removed"):
            continue
        topics = log.get("topics")
        if not isinstance(topics, list) or len(topics) != 3:
            continue  # ERC-721 has a fourth indexed tokenId
        sig = str(topics[0]).lower()
        if sig not in signatures or any(
            not re.fullmatch(r"0x0{24}[a-fA-F0-9]{40}", str(t)) for t in topics[1:]
        ):
            continue
        if any(str(log[k]).lower() != str(receipt.get(k)).lower()
               for k in ("transactionHash", "blockHash", "blockNumber", "transactionIndex") if k in log):
            raise ValueError("Log does not belong to this receipt")
        data = str(log.get("data"))
        if not re.fullmatch(r"0x(?:[a-fA-F0-9]{64}){1,5}", data):
            continue
        index = int(str(log["logIndex"]), 0)
        if index < 0 or index in seen:
            raise ValueError("Invalid or duplicate logIndex")
        seen.add(index)
        yield (index, sig, evm_address(log["address"]), evm_address("0x" + topics[1][-40:]),
               evm_address("0x" + topics[2][-40:]), data[2:])


def receipt_transfers(chain: int, receipt: dict, timestamp: str | None) -> list[Transfer]:
    result = []
    for index, _, contract, sender, recipient, data in _logs(receipt, {TRANSFER}):
        if len(data) != 64 or not int(data, 16):
            continue
        symbol, decimals = token_metadata(chain, contract, {})
        result.append(Transfer(
            chain, receipt["transactionHash"].lower(), int(receipt["blockNumber"], 16),
            int(receipt["transactionIndex"], 16), sender, recipient, int(data, 16),
            timestamp=timestamp, token_contract=contract, token_symbol=symbol,
            token_decimals=decimals, log_index=index,
        ))
    return sorted(result, key=lambda t: t.log_index)


def number_occurrences(transfers: list[Transfer]) -> list[Transfer]:
    """Account indexes may omit logIndex and renumber internal rows by address."""
    counts = Counter()
    numbered = []
    for t in transfers:
        key = t.movement_key
        numbered.append(replace(t, occurrence=counts[key]))
        counts[key] += 1
    return numbered


def dex_swaps(receipt: dict, legs: dict[str, Transfer]) -> list[dict[str, Any]]:
    """Recognize ABI families, without asserting a pool owner or wallet identity."""
    results = []
    last_swap: dict[str, int] = {}
    for idx, sig, pool, caller, recipient, data in sorted(_logs(receipt, {SWAP_V2, SWAP_V3})):
        words = [bytes.fromhex(data[i:i+64]) for i in range(0, len(data), 64)]
        if sig == SWAP_V2 and len(words) == 4:
            i0, i1, o0, o1 = [int.from_bytes(w) for w in words]
            if not ((i0 and o1 and not (i1 or o0)) or (i1 and o0 and not (i0 or o1))):
                continue
            amount_in, amount_out = i0 + i1, o0 + o1
        elif sig == SWAP_V3 and len(words) == 5:
            a, b = [int.from_bytes(w, signed=True) for w in words[:2]]
            if a * b >= 0:
                continue
            amount_in, amount_out = max(a, b), -min(a, b)
        else:
            continue
        window = [(ev_id, t) for ev_id, t in legs.items()
                  if t.is_erc20 and t.tx_hash == receipt["transactionHash"].lower() and t.log_index is not None
                  and last_swap.get(pool, -1) < t.log_index < idx]
        last_swap[pool] = idx
        inputs = [(eid, t) for eid, t in window if t.recipient == pool and t.amount_wei == amount_in]
        outputs = [(eid, t) for eid, t in window if t.sender == pool and t.recipient == recipient
                   and t.amount_wei == amount_out]
        swap = {
            "family": "Uniswap V2-compatible" if sig == SWAP_V2 else "Uniswap V3-compatible",
            "tx_hash": receipt["transactionHash"].lower(), "log_index": idx,
            "pool": pool, "caller": caller, "recipient": recipient,
            "amount_in": str(amount_in), "amount_out": str(amount_out), "status": "unresolved",
        }
        if len(inputs) == len(outputs) == 1 and inputs[0][1].token_contract != outputs[0][1].token_contract:
            swap.update(status="matched", input_ev_id=inputs[0][0], output_ev_id=outputs[0][0],
                        token_in=inputs[0][1].token_contract, token_out=outputs[0][1].token_contract)
        results.append(swap)
    return results
