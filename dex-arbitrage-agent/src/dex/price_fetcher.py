import asyncio
from typing import Optional

from src.chains.chain_manager import ChainManager
from src.dex.base import BaseDEX, PriceQuote
from src.dex.uniswap_v2 import UniswapV2DEX
from src.dex.uniswap_v3 import UniswapV3DEX
from src.utils.logger import setup_logger

logger = setup_logger(__name__)

DEX_TYPE_MAP = {
    "uniswap_v2": UniswapV2DEX,
    "solidly": UniswapV2DEX,  # Solidly forks use similar interface to V2
    "uniswap_v3": UniswapV3DEX,
}


class PriceFetcher:
    """Fetches prices from multiple DEXes across multiple chains."""

    def __init__(self, chain_manager: ChainManager, dexes_config: dict, chains_config: dict):
        self._chain_manager = chain_manager
        self._dexes_config = dexes_config
        self._chains_config = chains_config
        self._dex_instances: dict[str, BaseDEX] = {}

    async def _get_dex_instance(self, dex_id: str, chain: str) -> Optional[BaseDEX]:
        key = f"{dex_id}_{chain}"
        if key in self._dex_instances:
            return self._dex_instances[key]

        dex_config = self._dexes_config.get(dex_id)
        if not dex_config:
            return None

        dex_type = dex_config.get("type", "uniswap_v2")
        dex_class = DEX_TYPE_MAP.get(dex_type)
        if not dex_class:
            logger.warning("Unknown DEX type: %s", dex_type)
            return None

        w3 = await self._chain_manager.get_web3(chain)
        if not w3:
            return None

        instance = dex_class(
            name=dex_config["name"],
            chain=chain,
            w3=w3,
            config=dex_config,
        )
        self._dex_instances[key] = instance
        return instance

    async def fetch_price(
        self,
        dex_id: str,
        chain: str,
        token_a: str,
        token_b: str,
        decimals_a: int,
        decimals_b: int,
        pair_name: str = "",
    ) -> Optional[PriceQuote]:
        dex = await self._get_dex_instance(dex_id, chain)
        if not dex:
            return None

        quote = await dex.get_price(token_a, token_b, decimals_a, decimals_b)
        if quote:
            quote.pair_name = pair_name
        return quote

    async def fetch_all_prices(
        self,
        token_pair_config: dict,
    ) -> list[PriceQuote]:
        """Fetch prices for a token pair from all available DEXes across chains."""
        pair_name = token_pair_config["name"]
        tokens = token_pair_config["tokens"]
        tasks = []

        for chain, chain_tokens in tokens.items():
            chain_config = self._chains_config.get(chain)
            if not chain_config:
                continue

            available_dexes = chain_config.get("dexes", [])
            for dex_id in available_dexes:
                tasks.append(
                    self.fetch_price(
                        dex_id=dex_id,
                        chain=chain,
                        token_a=chain_tokens["token_a"],
                        token_b=chain_tokens["token_b"],
                        decimals_a=chain_tokens["decimals_a"],
                        decimals_b=chain_tokens["decimals_b"],
                        pair_name=pair_name,
                    )
                )

        results = await asyncio.gather(*tasks, return_exceptions=True)

        quotes: list[PriceQuote] = []
        for result in results:
            if isinstance(result, PriceQuote):
                quotes.append(result)
            elif isinstance(result, Exception):
                logger.debug("Price fetch error: %s", result)

        return quotes
