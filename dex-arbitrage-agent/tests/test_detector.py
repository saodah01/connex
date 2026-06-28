import time
import unittest

from src.arbitrage.detector import ArbitrageDetector
from src.dex.base import PriceQuote


class TestArbitrageDetector(unittest.TestCase):
    def setUp(self) -> None:
        self.detector = ArbitrageDetector(
            min_profit_percent=0.5,
            bridge_fee_percent=0.3,
            gas_cost_usd=5.0,
        )
        self.detector.alert_cooldown = 0  # disable cooldown for tests

    def _make_quote(
        self,
        dex: str,
        chain: str,
        price: float,
        pair_name: str = "WETH/USDC",
        fee: float = 0.3,
    ) -> PriceQuote:
        return PriceQuote(
            dex_name=dex,
            chain=chain,
            token_a="0xtoken_a",
            token_b="0xtoken_b",
            price=price,
            fee_percent=fee,
            timestamp=time.time(),
            pair_name=pair_name,
        )

    def test_detects_cross_chain_arbitrage(self) -> None:
        quotes = [
            self._make_quote("Uniswap V3", "ethereum", 2000.0),
            self._make_quote("SushiSwap", "arbitrum", 2030.0),
        ]
        results = self.detector.detect(quotes)
        self.assertTrue(len(results) > 0)
        opp = results[0]
        self.assertTrue(opp.is_cross_chain)
        self.assertEqual(opp.buy_chain, "ethereum")
        self.assertEqual(opp.sell_chain, "arbitrum")

    def test_detects_same_chain_arbitrage(self) -> None:
        quotes = [
            self._make_quote("Uniswap V3", "ethereum", 2000.0),
            self._make_quote("SushiSwap", "ethereum", 2025.0),
        ]
        results = self.detector.detect(quotes)
        self.assertTrue(len(results) > 0)
        opp = results[0]
        self.assertFalse(opp.is_cross_chain)

    def test_ignores_small_spread(self) -> None:
        quotes = [
            self._make_quote("Uniswap V3", "ethereum", 2000.0),
            self._make_quote("SushiSwap", "ethereum", 2001.0),
        ]
        results = self.detector.detect(quotes)
        self.assertEqual(len(results), 0)

    def test_no_opportunities_with_single_quote(self) -> None:
        quotes = [self._make_quote("Uniswap V3", "ethereum", 2000.0)]
        results = self.detector.detect(quotes)
        self.assertEqual(len(results), 0)

    def test_empty_quotes(self) -> None:
        results = self.detector.detect([])
        self.assertEqual(len(results), 0)

    def test_sorted_by_profit(self) -> None:
        quotes = [
            self._make_quote("DEX_A", "ethereum", 2000.0),
            self._make_quote("DEX_B", "arbitrum", 2050.0),
            self._make_quote("DEX_C", "polygon", 2080.0),
        ]
        results = self.detector.detect(quotes)
        if len(results) > 1:
            self.assertGreaterEqual(
                results[0].net_profit_percent, results[1].net_profit_percent
            )

    def test_bridge_fee_applied_cross_chain(self) -> None:
        quotes = [
            self._make_quote("DEX_A", "ethereum", 2000.0),
            self._make_quote("DEX_B", "arbitrum", 2030.0),
        ]
        results = self.detector.detect(quotes)
        if results:
            self.assertGreater(results[0].estimated_bridge_fee_percent, 0)

    def test_no_bridge_fee_same_chain(self) -> None:
        quotes = [
            self._make_quote("DEX_A", "ethereum", 2000.0),
            self._make_quote("DEX_B", "ethereum", 2030.0),
        ]
        results = self.detector.detect(quotes)
        if results:
            self.assertEqual(results[0].estimated_bridge_fee_percent, 0)


class TestArbitrageOpportunity(unittest.TestCase):
    def test_summary_format(self) -> None:
        from src.arbitrage.opportunity import ArbitrageOpportunity

        opp = ArbitrageOpportunity(
            pair_name="WETH/USDC",
            buy_dex="Uniswap V3",
            buy_chain="ethereum",
            buy_price=2000.0,
            sell_dex="SushiSwap",
            sell_chain="arbitrum",
            sell_price=2030.0,
            spread_percent=1.5,
            net_profit_percent=0.9,
            estimated_bridge_fee_percent=0.3,
            estimated_gas_cost_usd=10.0,
            is_cross_chain=True,
        )
        summary = opp.summary
        self.assertIn("Cross-Chain", summary)
        self.assertIn("WETH/USDC", summary)
        self.assertIn("Uniswap V3", summary)


if __name__ == "__main__":
    unittest.main()
