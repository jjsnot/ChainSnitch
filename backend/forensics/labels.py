"""Sourced address attribution store (OFAC SDN + Etherscan + Avalanche labels)."""

from __future__ import annotations

import json
from pathlib import Path

from .evidence import Attribution, evm_address


class AttributionStore:
    """Read-only lookup table for sourced address labels. Untrusted text never writes here."""

    def __init__(self, entries: list[Attribution] | None = None):
        self._by_key: dict[tuple[int | str, str], Attribution] = {}
        for entry in entries or []:
            self._by_key[(entry.chain, entry.address)] = entry

    @classmethod
    def from_file(cls, path: Path) -> AttributionStore:
        if not path.exists():
            return cls([])
        raw = json.loads(path.read_text(encoding="utf-8"))
        entries: list[Attribution] = []
        for item in raw:
            chain = item["chain"]
            address = evm_address(item["address"]) if chain in (1, 43114) else str(item["address"]).strip()
            tags = tuple(str(t) for t in (item.get("tags") or []) if str(t).strip())
            entries.append(
                Attribution(
                    chain=chain,
                    address=address,
                    label=str(item["label"]),
                    source=str(item["source"]),
                    as_of=str(item["date"]),
                    tags=tags,
                )
            )
        return cls(entries)

    def __len__(self) -> int:
        return len(self._by_key)

    def lookup(self, chain: int | str, address: str) -> Attribution | None:
        try:
            key_addr = evm_address(address) if chain in (1, 43114) else address.strip()
        except ValueError:
            return None
        return self._by_key.get((chain, key_addr))

    def infer_role(self, attr: Attribution | None) -> str | None:
        if attr is None:
            return None
        tags = {t.lower() for t in attr.tags}
        label_l = attr.label.lower()
        if any(k in tags for k in ("mixer", "tornado-cash")) or "tornado" in label_l:
            return "mixer"
        if any(k in tags for k in ("bridge", "cross-chain", "thorchain")) or "bridge" in label_l or "thorchain" in label_l:
            if "exploiter" not in label_l and "hacker" not in label_l:
                return "bridge"
        if any(k in tags for k in ("exploiter", "heist", "phish-hack", "scam", "ofac-sanctioned", "ofac-sanctions-lists")) or any(
            k in label_l for k in ("exploiter", "hacker", "heist", "sanctioned")
        ):
            return "suspect"
        if any(k in tags for k in ("exchange", "binance", "coinbase", "kraken", "okx", "bybit", "kucoin", "bitfinex", "gemini", "gate-io", "huobi")) or any(
            k in label_l for k in ("binance", "coinbase", "kraken", "okx", "bybit", "kucoin", "bitfinex", "exchange")
        ):
            return "exchange"
        return None
