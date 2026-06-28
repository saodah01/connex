from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional

from web3 import AsyncWeb3


@dataclass
class PriceQuote:
    """Represents a price quote from a DEX."""

    dex_name: str
    chain: str
    token_a: str
    token_b: str
    price: float  # price of token_a in terms of token_b
    liquidity_usd: Optional[float] = None
    fee_percent: float = 0.3
    timestamp: float = 0.0
    pair_name: str = ""


class BaseDEX(ABC):
    """Base class for all DEX integrations."""

    def __init__(self, name: str, chain: str, w3: AsyncWeb3, config: dict):
        self.name = name
        self.chain = chain
        self.w3 = w3
        self.config = config

    @abstractmethod
    async def get_price(
        self,
        token_a: str,
        token_b: str,
        decimals_a: int,
        decimals_b: int,
        amount_in: float = 1.0,
    ) -> Optional[PriceQuote]:
        """Get the price of token_a in terms of token_b."""

    @abstractmethod
    async def is_pair_available(self, token_a: str, token_b: str) -> bool:
        """Check if a trading pair exists on this DEX."""
