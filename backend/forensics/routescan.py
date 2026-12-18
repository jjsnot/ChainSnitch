"""Native EVM transfers from Routescan's Etherscan-compatible responses."""
from collections.abc import Callable
import json
import re
from urllib.request import urlopen

from .evidence import Transfer, classify, evm_address


def movements(chain: int, tx_hash: str, tx: dict, receipt: dict,
              internal: dict | None = None) -> list[Transfer]:
    if (tx["hash"] != tx_hash or receipt["transactionHash"] != tx_hash
            or int(tx["chainId"], 16) != chain or receipt["status"] != "0x1"
            or any(tx[k] != receipt[k] for k in ("blockHash", "blockNumber", "transactionIndex",
                                                "from", "to"))):
        raise ValueError("Inconsistent or failed transaction")
    block = int(tx["blockNumber"], 16)
    index = int(tx["transactionIndex"], 16)
    result = []
    value = int(tx["value"], 16)
    if value:
        target = tx["to"] or receipt["contractAddress"]
        result.append(Transfer(chain, tx_hash, block, index, evm_address(tx["from"]),
                               evm_address(target), value))
    if internal is not None:
        if internal["status"] != "1" or not isinstance(internal["result"], list):
            raise ValueError("Internal transfer lookup failed")
        for i, row in enumerate(internal["result"]):
            if (int(row["blockNumber"]) != block or row.get("hash", tx_hash) != tx_hash
                    or row["isError"] not in ("0", "1")):
                raise ValueError("Inconsistent internal transfer")
            if row["isError"] == "1" or row["value"] == "0":
                continue
            if not re.fullmatch(r"[0-9]+", row["value"]):
                raise ValueError("Invalid internal value")
            result.append(Transfer(chain, tx_hash, block, index, evm_address(row["from"]),
                                   evm_address(row["to"]), int(row["value"]), i))
    return result


def balance_url(transfer: Transfer) -> str:
    return (f"https://api.routescan.io/v2/network/mainnet/evm/{transfer.chain}/etherscan/api"
            f"?module=account&action=balancehistory&address={transfer.recipient}"
            f"&blockno={transfer.block - 1}")


def fetch_json(url: str) -> dict:
    with urlopen(url, timeout=5) as response:
        return json.load(response)


def trace_inbound(transfer: Transfer, fetch: Callable[[str], dict] = fetch_json):
    """Previous block is exact only at tx index zero on a direct transfer.

    A sender can also be the recipient of an internal refund. Do not use the
    block opening balance as the pre-credit balance for that case.
    """
    if (transfer.tx_index or transfer.internal_row is not None or not transfer.block
            or transfer.sender == transfer.recipient):
        return classify(transfer, None)
    try:
        data = fetch(balance_url(transfer))
        if (isinstance(data, dict) and data.get("status") == "1"
                and isinstance(data.get("result"), str)
                and re.fullmatch(r"[0-9]+", data["result"])):
            return classify(transfer, int(data["result"]))
    except (OSError, ValueError):
        pass
    return classify(transfer, None)
