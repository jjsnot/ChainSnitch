"""Native EVM transfers from Routescan's Etherscan-compatible responses."""

import json
import re
from collections.abc import Callable
from urllib.request import urlopen

from .evidence import Transfer, classify, evm_address


def movements(
    chain: int, tx_hash: str, tx: dict, receipt: dict, internal: dict | None = None
) -> list[Transfer]:
    if (
        tx["hash"] != tx_hash
        or receipt["transactionHash"] != tx_hash
        or int(tx["chainId"], 16) != chain
        or receipt["status"] != "0x1"
        or any(
            tx[k] != receipt[k]
            for k in ("blockHash", "blockNumber", "transactionIndex", "from", "to")
        )
    ):
        raise ValueError("Inconsistent or failed transaction")
    block = int(tx["blockNumber"], 16)
    index = int(tx["transactionIndex"], 16)
    result = []
    value = int(tx["value"], 16)
    if value:
        target = tx["to"] or receipt["contractAddress"]
        result.append(
            Transfer(
                chain,
                tx_hash,
                block,
                index,
                evm_address(tx["from"]),
                evm_address(target),
                value,
            )
        )
    if internal is not None:
        if internal["status"] != "1" or not isinstance(internal["result"], list):
            raise ValueError("Internal transfer lookup failed")
        for i, row in enumerate(internal["result"]):
            if (
                int(row["blockNumber"]) != block
                or row.get("hash", tx_hash) != tx_hash
                or row["isError"] not in ("0", "1")
            ):
                raise ValueError("Inconsistent internal transfer")
            if row["isError"] == "1" or row["value"] == "0":
                continue
            if not re.fullmatch(r"[0-9]+", row["value"]):
                raise ValueError("Invalid internal value")
            result.append(
                Transfer(
                    chain,
                    tx_hash,
                    block,
                    index,
                    evm_address(row["from"]),
                    evm_address(row["to"]),
                    int(row["value"]),
                    i,
                )
            )
    return result


def balance_url(transfer: Transfer) -> str:
    return (
        f"https://api.routescan.io/v2/network/mainnet/evm/{transfer.chain}/etherscan/api"
        f"?module=account&action=balancehistory&address={transfer.recipient}"
        f"&blockno={transfer.block - 1}"
    )


def fetch_json(url: str) -> dict:
    with urlopen(url, timeout=5) as response:
        return json.load(response)


def _isolated_credit(t: Transfer, fetch: Callable[[str], dict]) -> bool:
    """Require one matching direct payment and no indexed internal activity."""
    base = f"https://api.routescan.io/v2/network/mainnet/evm/{t.chain}/etherscan/api"
    query = (
        f"&address={t.recipient}&startblock={t.block}&endblock={t.block}"
        "&page=1&offset=2&sort=asc"
    )
    normal = fetch(base + "?module=account&action=txlist" + query)
    if not isinstance(normal, dict) or normal.get("status") != "1":
        return False
    rows = normal.get("result")
    if not isinstance(rows, list) or len(rows) != 1 or not isinstance(rows[0], dict):
        return False
    expected = {
        "hash": t.tx_hash,
        "blockNumber": str(t.block),
        "transactionIndex": str(t.tx_index),
        "to": t.recipient,
        "from": t.sender,
        "value": str(t.amount_wei),
        "input": "0x",
        "isError": "0",
        "gasUsed": "21000",
    }
    if any(rows[0].get(k) != v for k, v in expected.items()):
        return False
    internal = fetch(base + "?module=account&action=txlistinternal" + query)
    return internal == {"status": "0", "message": "No transactions found", "result": []}


def trace_inbound(transfer: Transfer, fetch: Callable[[str], dict] = fetch_json):
    """Use a block snapshot only when no earlier credit or debit can be seen."""
    if (
        transfer.internal_row is not None
        or not transfer.block
        or transfer.sender == transfer.recipient
    ):
        return classify(transfer, None)
    try:
        if transfer.tx_index and not _isolated_credit(transfer, fetch):
            return classify(transfer, None)
        data = fetch(balance_url(transfer))
        if (
            isinstance(data, dict)
            and data.get("status") == "1"
            and isinstance(data.get("result"), str)
            and re.fullmatch(r"[0-9]+", data["result"])
        ):
            return classify(transfer, int(data["result"]))
    except (OSError, ValueError):
        pass
    return classify(transfer, None)
