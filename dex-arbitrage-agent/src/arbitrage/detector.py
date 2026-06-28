import time
from itertools import combinations

from src.arbitrage.opportunity import ArbitrageOpportunity
from src.dex.base import PriceQuote
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class ArbitrageDetector:
    """Detects arbitrage opportunities across DEXes and chains."""

    def __init__(
        self,
        min_profit_percent: float = 0.5,
        bridge_fee_percent: float = 0.3,
        gas_cost_usd: float = 5.0,
    ):
        self.min_profit_percent = min_profit_percent
        self.bridge_fee_percent = bridge_fee_percent
        self.gas_cost_usd = gas_cost_usd
        self._alert_history: dict[str, float] = {}
        self.alert_cooldown = 300  # seconds

    def detect(self, quotes: list[PriceQuote]) -> list[ArbitrageOpportunity]:
        """Find arbitrage opportunities from a list of price quotes."""
        if len(quotes) < 2:
            return []

        opportunities: list[ArbitrageOpportunity] = []

        for quote_a, quote_b in combinations(quotes, 2):
            opp = self._compare_quotes(quote_a, quote_b)
            if opp and self._should_alert(opp):
                opportunities.append(opp)

        opportunities.sort(key=lambda x: x.net_profit_percent, reverse=True)
        return opportunities

    def _compare_quotes(
        self, quote_a: PriceQuote, quote_b: PriceQuote
    ) -> ArbitrageOpportunity | None:
        if quote_a.price <= 0 or quote_b.price <= 0:
            return None

        # Determine buy (lower price) and sell (higher price)
        if quote_a.price < quote_b.price:
            buy, sell = quote_a, quote_b
        else:
            buy, sell = quote_b, quote_a

        spread_percent = ((sell.price - buy.price) / buy.price) * 100

        is_cross_chain = buy.chain != sell.chain

        # Calculate estimated costs
        bridge_fee = self.bridge_fee_percent if is_cross_chain else 0.0
        total_dex_fees = buy.fee_percent + sell.fee_percent
        net_profit = spread_percent - bridge_fee - total_dex_fees

        if net_profit < self.min_profit_percent:
            return None

        return ArbitrageOpportunity(
            pair_name=buy.pair_name or sell.pair_name,
            buy_dex=buy.dex_name,
            buy_chain=buy.chain,
            buy_price=buy.price,
            sell_dex=sell.dex_name,
            sell_chain=sell.chain,
            sell_price=sell.price,
            spread_percent=spread_percent,
            net_profit_percent=net_profit,
            estimated_bridge_fee_percent=bridge_fee,
            estimated_gas_cost_usd=self.gas_cost_usd * (2 if is_cross_chain else 1),
            is_cross_chain=is_cross_chain,
            timestamp=time.time(),
        )

    def _should_alert(self, opportunity: ArbitrageOpportunity) -> bool:
        """Rate-limit alerts to avoid spamming."""
        now = time.time()
        last_alert = self._alert_history.get(opportunity.id, 0)

        if now - last_alert < self.alert_cooldown:
            return False

        self._alert_history[opportunity.id] = now

        # Clean old entries
        cutoff = now - self.alert_cooldown * 2
        self._alert_history = {k: v for k, v in self._alert_history.items() if v > cutoff}

        return True
