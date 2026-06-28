import time
from typing import Optional

from web3 import AsyncWeb3

from src.dex.base import BaseDEX, PriceQuote
from src.utils.constants import (
    UNISWAP_V2_FACTORY_ABI,
    UNISWAP_V2_PAIR_ABI,
    ZERO_ADDRESS,
)
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class UniswapV2DEX(BaseDEX):
    """Handles price fetching for Uniswap V2 style DEXes (SushiSwap, PancakeSwap, etc.)."""

    def __init__(self, name: str, chain: str, w3: AsyncWeb3, config: dict):
        super().__init__(name, chain, w3, config)
        factory_address = config.get("factory", {}).get(chain, "")
        self.fee_percent = config.get("fee", 0.3)

        if factory_address:
            self.factory = self.w3.eth.contract(
                address=self.w3.to_checksum_address(factory_address),
                abi=UNISWAP_V2_FACTORY_ABI,
            )
        else:
            self.factory = None

        self._pair_cache: dict[str, str] = {}

    async def _get_pair_address(self, token_a: str, token_b: str) -> Optional[str]:
        cache_key = f"{token_a}-{token_b}"
        if cache_key in self._pair_cache:
            return self._pair_cache[cache_key]

        if not self.factory:
            return None

        try:
            pair_address = await self.factory.functions.getPair(
                self.w3.to_checksum_address(token_a),
                self.w3.to_checksum_address(token_b),
            ).call()

            if pair_address == ZERO_ADDRESS:
                return None

            self._pair_cache[cache_key] = pair_address
            self._pair_cache[f"{token_b}-{token_a}"] = pair_address
            return pair_address
        except Exception as e:
            logger.debug("Error getting pair for %s/%s on %s: %s", token_a[:10], token_b[:10], self.name, e)
            return None

    async def get_price(
        self,
        token_a: str,
        token_b: str,
        decimals_a: int,
        decimals_b: int,
        amount_in: float = 1.0,
    ) -> Optional[PriceQuote]:
        pair_address = await self._get_pair_address(token_a, token_b)
        if not pair_address:
            return None

        try:
            pair_contract = self.w3.eth.contract(
                address=self.w3.to_checksum_address(pair_address),
                abi=UNISWAP_V2_PAIR_ABI,
            )

            reserves = await pair_contract.functions.getReserves().call()
            token0 = await pair_contract.functions.token0().call()

            reserve0, reserve1 = reserves[0], reserves[1]

            if token0.lower() == token_a.lower():
                reserve_a, reserve_b = reserve0, reserve1
            else:
                reserve_a, reserve_b = reserve1, reserve0

            reserve_a_adj = reserve_a / (10**decimals_a)
            reserve_b_adj = reserve_b / (10**decimals_b)

            if reserve_a_adj == 0:
                return None

            # Uniswap V2 constant product: price = reserve_b / reserve_a
            # With fee applied on input
            fee_multiplier = 1 - (self.fee_percent / 100)
            effective_amount_in = amount_in * fee_multiplier
            amount_out = (effective_amount_in * reserve_b_adj) / (reserve_a_adj + effective_amount_in)
            price = amount_out / amount_in

            return PriceQuote(
                dex_name=self.name,
                chain=self.chain,
                token_a=token_a,
                token_b=token_b,
                price=price,
                fee_percent=self.fee_percent,
                timestamp=time.time(),
            )

        except Exception as e:
            logger.debug("Error fetching price from %s on %s: %s", self.name, self.chain, e)
            return None

    async def is_pair_available(self, token_a: str, token_b: str) -> bool:
        pair = await self._get_pair_address(token_a, token_b)
        return pair is not None
