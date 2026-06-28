import time
from typing import Optional

from web3 import AsyncWeb3

from src.dex.base import BaseDEX, PriceQuote
from src.utils.constants import UNISWAP_V3_QUOTER_ABI
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class UniswapV3DEX(BaseDEX):
    """Handles price fetching for Uniswap V3 style DEXes."""

    def __init__(self, name: str, chain: str, w3: AsyncWeb3, config: dict):
        super().__init__(name, chain, w3, config)
        quoter_address = config.get("quoter", {}).get(chain, "")
        self.fee_tiers = config.get("fee_tiers", [3000])

        if quoter_address:
            self.quoter = self.w3.eth.contract(
                address=self.w3.to_checksum_address(quoter_address),
                abi=UNISWAP_V3_QUOTER_ABI,
            )
        else:
            self.quoter = None

    async def get_price(
        self,
        token_a: str,
        token_b: str,
        decimals_a: int,
        decimals_b: int,
        amount_in: float = 1.0,
    ) -> Optional[PriceQuote]:
        if not self.quoter:
            return None

        amount_in_wei = int(amount_in * (10**decimals_a))
        best_quote: Optional[PriceQuote] = None
        best_amount_out = 0

        for fee_tier in self.fee_tiers:
            try:
                amount_out = await self.quoter.functions.quoteExactInputSingle(
                    self.w3.to_checksum_address(token_a),
                    self.w3.to_checksum_address(token_b),
                    fee_tier,
                    amount_in_wei,
                    0,
                ).call()

                if amount_out > best_amount_out:
                    best_amount_out = amount_out
                    price = (amount_out / (10**decimals_b)) / amount_in
                    fee_percent = fee_tier / 10000

                    best_quote = PriceQuote(
                        dex_name=self.name,
                        chain=self.chain,
                        token_a=token_a,
                        token_b=token_b,
                        price=price,
                        fee_percent=fee_percent,
                        timestamp=time.time(),
                    )
            except Exception as e:
                logger.debug(
                    "V3 quote failed for fee tier %d on %s/%s: %s",
                    fee_tier,
                    self.name,
                    self.chain,
                    e,
                )
                continue

        return best_quote

    async def is_pair_available(self, token_a: str, token_b: str) -> bool:
        if not self.quoter:
            return False

        # Try a small quote to check if pair exists
        try:
            amount_in_wei = 10**6  # small amount
            for fee_tier in self.fee_tiers:
                try:
                    await self.quoter.functions.quoteExactInputSingle(
                        self.w3.to_checksum_address(token_a),
                        self.w3.to_checksum_address(token_b),
                        fee_tier,
                        amount_in_wei,
                        0,
                    ).call()
                    return True
                except Exception:
                    continue
        except Exception:
            pass
        return False
