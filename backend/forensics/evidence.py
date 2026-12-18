"""Immutable engine observations. All native amounts use integer base units."""

import re
from dataclasses import dataclass


def units(value: int) -> int:
    if type(value) is not int or value < 0:
        raise ValueError("Expected a non-negative integer in base units")
    return value


def evm_address(value: str) -> str:
    if not re.fullmatch(r"0x[0-9a-fA-F]{40}", value):
        raise ValueError("Expected a 20-byte EVM address")
    return value.lower()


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

    def __post_init__(self):
        if units(self.chain) not in (1, 43114):
            raise ValueError("Unsupported native chain")
        if not re.fullmatch(r"0x[0-9a-f]{64}", self.tx_hash):
            raise ValueError("Invalid transaction hash")
        for address in (self.sender, self.recipient):
            if evm_address(address) != address:
                raise ValueError("Normalize EVM addresses before storing them")
        units(self.block)
        units(self.tx_index)
        if self.internal_row is not None:
            units(self.internal_row)
        if not units(self.amount_wei):
            raise ValueError("A zero-value call is not a native transfer")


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
    chain: int
    address: str
    label: str
    source: str
    as_of: str

    def __post_init__(self):
        if (
            units(self.chain) not in (1, 43114)
            or evm_address(self.address) != self.address
        ):
            raise ValueError("Expected a normalized address and supported chain")
        if not all(
            s.strip() and s.isprintable() for s in (self.label, self.source, self.as_of)
        ):
            raise ValueError("Attribution requires a label, source and snapshot date")


def classify(transfer: Transfer, opening_wei: int | None) -> ObservedFact | Hypothesis:
    """Classify a tracing edge. The underlying movement always remains available."""
    if opening_wei is None or units(opening_wei) > 0:
        return Hypothesis(transfer, opening_wei)
    return ObservedFact(transfer)
