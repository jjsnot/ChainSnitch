"""Immutable forensic observations. All native amounts use integer base units."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timezone

ASSET_BY_CHAIN: dict[int | str, str] = {
    1: "ETH",
    43114: "AVAX",
    "btc": "BTC",
}


def units(value: int) -> int:
    if type(value) is not int or value < 0:
        raise ValueError("Expected a non-negative integer in base units")
    return value


def evm_address(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"0x[0-9a-fA-F]{40}", value):
        raise ValueError("Expected a 20-byte EVM address (0x + 40 hex chars)")
    return value.lower()


def evm_tx_hash(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"0x[0-9a-fA-F]{64}", value):
        raise ValueError("Expected a 32-byte transaction hash (0x + 64 hex chars)")
    return value.lower()


def normalize_node_id(chain: int | str, address: str) -> str:
    if chain in (1, 43114):
        return f"{chain}:{evm_address(address)}"
    if chain == "btc":
        cleaned = address.strip()
        if not cleaned or any(ch.isspace() for ch in cleaned):
            raise ValueError("Expected a valid Bitcoin address")
        return f"btc:{cleaned}"
    raise ValueError(f"Unsupported chain: {chain}")


def parse_node_id(node_id: str) -> tuple[int | str, str]:
    if not isinstance(node_id, str) or ":" not in node_id:
        raise ValueError("node_id must be formatted as '<chain>:<address>'")
    raw_chain, raw_addr = node_id.split(":", 1)
    if raw_chain in ("1", "43114"):
        chain: int | str = int(raw_chain)
        return chain, evm_address(raw_addr)
    if raw_chain == "btc":
        cleaned = raw_addr.strip()
        if not cleaned or any(ch.isspace() for ch in cleaned):
            raise ValueError("Invalid BTC address in node_id")
        return "btc", cleaned
    raise ValueError(f"Unsupported chain in node_id: {raw_chain}")


def short_address(address: str) -> str:
    if len(address) <= 12:
        return address
    return f"{address[:6]}…{address[-4:]}"


def format_units(amount: int, decimals: int, asset: str) -> str:
    units(amount)
    if units(decimals) > 255:
        raise ValueError("Invalid token decimals")
    digits = str(amount).zfill(decimals + 1)
    if decimals:
        digits = (digits[:-decimals] + "." + digits[-decimals:]).rstrip("0").rstrip(".")
    return f"{digits} {asset}"


def sanitize_token_symbol(raw: str | None) -> str:
    """Keep token symbols printable ASCII data only — never executable/control text."""
    if not raw:
        return "ERC20"
    cleaned = "".join(ch for ch in str(raw) if 32 <= ord(ch) < 127 and ch not in "`[]{}<>\\")
    cleaned = cleaned.strip()[:16]
    return cleaned or "ERC20"


def format_wei(amount_wei: int, asset: str = "ETH") -> str:
    return format_units(amount_wei, 18, asset)


def format_sat(amount_sat: int) -> str:
    units(amount_sat)
    return f"{amount_sat:,} sat"


def iso_from_unix(ts: int | str | None) -> str | None:
    if ts is None:
        return None
    if isinstance(ts, str):
        ts = int(ts, 16) if ts.startswith("0x") else int(ts)
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@dataclass(frozen=True)
class Transfer:
    chain: int
    tx_hash: str
    block: int
    tx_index: int
    sender: str
    recipient: str
    amount_wei: int
    # Position in the pinned explorer response. None denotes the outer transfer.
    internal_row: int | None = None
    timestamp: str | None = None
    token_contract: str | None = None
    token_symbol: str | None = None
    token_decimals: int | None = None
    log_index: int | None = None
    # Ordinal among identical movements in one tx, independent of address filtering.
    occurrence: int = 0

    def __post_init__(self):
        if units(self.chain) not in (1, 43114):
            raise ValueError("Unsupported native chain")
        if not re.fullmatch(r"0x[0-9a-f]{64}", self.tx_hash):
            raise ValueError("Invalid transaction hash")
        for address in (self.sender, self.recipient):
            if evm_address(address) != address:
                raise ValueError("Normalize EVM addresses before storing them")
        if self.token_contract is not None and evm_address(self.token_contract) != self.token_contract:
            raise ValueError("Normalize token_contract before storing")
        units(self.occurrence)
        if self.log_index is not None:
            units(self.log_index)
        if self.token_decimals is not None and units(self.token_decimals) > 255:
            raise ValueError("Invalid token decimals")
        units(self.block)
        units(self.tx_index)
        if self.internal_row is not None:
            units(self.internal_row)
        if not units(self.amount_wei):
            raise ValueError("A zero-value call is not a native transfer")

    @property
    def is_erc20(self) -> bool:
        return self.token_contract is not None

    @property
    def asset(self) -> str:
        if self.is_erc20:
            return sanitize_token_symbol(self.token_symbol)
        return ASSET_BY_CHAIN[self.chain]

    @property
    def amount_display(self) -> str:
        if self.is_erc20:
            if self.token_decimals is None:
                return f"{self.amount_wei} {self.asset} (raw)"
            return format_units(self.amount_wei, self.token_decimals, self.asset)
        return format_wei(self.amount_wei, self.asset)

    @property
    def dedup_key(self) -> str:
        if self.is_erc20 and self.log_index is not None:
            return f"log:{self.chain}:{self.tx_hash}:{self.log_index}"
        return self.movement_key

    @property
    def movement_key(self) -> str:
        """Fallback when the address index does not expose a receipt log index."""
        if not self.is_erc20 and self.internal_row is None:
            return f"transfer:{self.chain}:{self.tx_hash}:outer"
        kind = self.token_contract or "internal"
        return (f"{kind}:{self.chain}:{self.tx_hash}:{self.sender}:{self.recipient}:"
                f"{self.amount_wei}:{self.occurrence}")


@dataclass(frozen=True)
class ObservedFact:
    transfer: Transfer
    opening_wei: int = 0

    def __post_init__(self):
        if units(self.opening_wei) != 0:
            raise ValueError("A traced fact requires a verified zero opening balance")


@dataclass(frozen=True)
class Hypothesis:
    transfer: Transfer
    opening_wei: int | None
    score: int | None = None

    def __post_init__(self):
        if self.opening_wei is not None and not units(self.opening_wei):
            raise ValueError("Mixed funds require a positive opening balance")
        if self.score is not None and units(self.score) > 100:
            raise ValueError("Score must be between 0 and 100")

    @property
    def reason(self) -> str:
        return "unknown_balance" if self.opening_wei is None else "mixed_funds"


@dataclass(frozen=True)
class Attribution:
    chain: int | str
    address: str
    label: str
    source: str
    as_of: str
    tags: tuple[str, ...] = ()

    def __post_init__(self):
        if self.chain in (1, 43114):
            if evm_address(self.address) != self.address:
                raise ValueError("Expected a normalized EVM address")
        elif self.chain == "btc":
            if not isinstance(self.address, str) or not self.address.strip():
                raise ValueError("Expected a valid Bitcoin address")
        else:
            raise ValueError("Expected a supported chain (1, 43114, or 'btc')")
        if not all(
            isinstance(s, str) and s.strip() and s.isprintable()
            for s in (self.label, self.source, self.as_of)
        ):
            raise ValueError("Attribution requires a label, source and snapshot date")


def classify(transfer: Transfer, opening_wei: int | None) -> ObservedFact | Hypothesis:
    """Classify a tracing edge. The underlying movement always remains available."""
    if opening_wei is None or units(opening_wei) > 0:
        return Hypothesis(transfer, opening_wei)
    return ObservedFact(transfer)
