from dataclasses import dataclass, field


@dataclass
class ArbitrageOpportunity:
    """Represents a detected arbitrage opportunity."""

    pair_name: str
    buy_dex: str
    buy_chain: str
    buy_price: float
    sell_dex: str
    sell_chain: str
    sell_price: float
    spread_percent: float
    net_profit_percent: float
    estimated_bridge_fee_percent: float
    estimated_gas_cost_usd: float
    is_cross_chain: bool
    timestamp: float = 0.0
    id: str = field(default="")

    def __post_init__(self) -> None:
        if not self.id:
            self.id = f"{self.pair_name}_{self.buy_chain}_{self.buy_dex}_{self.sell_chain}_{self.sell_dex}"

    @property
    def summary(self) -> str:
        cross = "🌐 Cross-Chain" if self.is_cross_chain else "🔄 Same-Chain"
        return (
            f"{cross} Arbitrage: {self.pair_name}\n"
            f"  Buy:  {self.buy_dex} ({self.buy_chain}) @ {self.buy_price:.6f}\n"
            f"  Sell: {self.sell_dex} ({self.sell_chain}) @ {self.sell_price:.6f}\n"
            f"  Spread: {self.spread_percent:.3f}%\n"
            f"  Net Profit (est.): {self.net_profit_percent:.3f}%\n"
            f"  Bridge Fee: {self.estimated_bridge_fee_percent:.2f}%\n"
            f"  Gas Cost: ~${self.estimated_gas_cost_usd:.2f}"
        )
