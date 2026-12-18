"""Conservative matcher for a single native ETH -> BTC THORChain action."""

import re
from dataclasses import dataclass

from .evidence import Transfer, units


@dataclass(frozen=True)
class VerifiedSwap:
    inbound: Transfer
    btc_txid: str
    vout: int
    address: str
    amount_sat: int

    def __post_init__(self):
        if not units(self.amount_sat) or not re.fullmatch(
            r"[a-f0-9]{64}", self.btc_txid
        ):
            raise ValueError("Invalid BTC output")
        units(self.vout)


def match_swap(inbound: Transfer, midgard: dict, bitcoin: dict) -> VerifiedSwap | None:
    """Return no link for ambiguous, missing or unconfirmed evidence."""
    if inbound.chain != 1 or inbound.internal_row is not None:
        return None
    try:
        (action,) = midgard["actions"]
        if action["type"] != "swap" or action["status"] != "success":
            return None
        (src,) = action["in"]
        (dst,) = action["out"]
        (eth,) = src["coins"]
        (btc,) = dst["coins"]
        if (
            src["txID"].lower() != inbound.tx_hash[2:]
            or src["address"].lower() != inbound.sender
            or eth["asset"] != "ETH.ETH"
            or btc["asset"] != "BTC.BTC"
            or not re.fullmatch(r"[0-9]+", eth["amount"])
            or not re.fullmatch(r"[0-9]+", btc["amount"])
            or int(eth["amount"]) * 10**10 != inbound.amount_wei
            or dst["txID"].lower() != bitcoin["txid"]
            or bitcoin["status"]["confirmed"] is not True
            or not dst["address"]
            or action["metadata"]["swap"]["memo"].split(":")[2] != dst["address"]
        ):
            return None
        # Midgard uses 8 decimal places here. Only the matching output counts.
        (index,) = (
            i
            for i, out in enumerate(bitcoin["vout"])
            if out.get("scriptpubkey_address") == dst["address"]
            and units(out["value"]) == int(btc["amount"])
        )
        return VerifiedSwap(
            inbound, bitcoin["txid"], index, dst["address"], int(btc["amount"])
        )
    except (AttributeError, IndexError, KeyError, TypeError, ValueError):
        return None
