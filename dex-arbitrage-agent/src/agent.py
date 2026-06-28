import asyncio
import signal
import time
from typing import Optional

from src.arbitrage.detector import ArbitrageDetector
from src.chains.chain_manager import ChainManager
from src.config_loader import ConfigLoader
from src.dex.price_fetcher import PriceFetcher
from src.notifications.telegram_bot import TelegramNotifier
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class ArbitrageAgent:
    """Main agent that orchestrates DEX arbitrage monitoring."""

    def __init__(self, config_path: str = "config.yaml"):
        self._config_loader = ConfigLoader(config_path)
        self._chain_manager: Optional[ChainManager] = None
        self._price_fetcher: Optional[PriceFetcher] = None
        self._detector: Optional[ArbitrageDetector] = None
        self._notifier: Optional[TelegramNotifier] = None
        self._running = False
        self._scan_count = 0
        self._total_opportunities = 0

    async def initialize(self) -> None:
        """Initialize all components."""
        config = self._config_loader.load()

        self._chain_manager = ChainManager(self._config_loader.chains)

        self._price_fetcher = PriceFetcher(
            chain_manager=self._chain_manager,
            dexes_config=self._config_loader.dexes,
            chains_config=self._config_loader.chains,
        )

        self._detector = ArbitrageDetector(
            min_profit_percent=self._config_loader.min_profit_percent,
            bridge_fee_percent=self._config_loader.bridge_fee_percent,
            gas_cost_usd=self._config_loader.gas_cost_usd,
        )
        self._detector.alert_cooldown = config.get("monitoring", {}).get(
            "alert_cooldown_seconds", 300
        )

        telegram_token = self._config_loader.telegram_token
        telegram_chat_id = self._config_loader.telegram_chat_id

        if telegram_token and telegram_chat_id:
            self._notifier = TelegramNotifier(telegram_token, telegram_chat_id)
            self._notifier.setup_commands()
            logger.info("Telegram notifier initialized")
        else:
            logger.warning(
                "Telegram credentials not set. Alerts will only be logged to console."
            )

    async def run(self) -> None:
        """Run the monitoring loop."""
        await self.initialize()
        self._running = True

        loop = asyncio.get_event_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            loop.add_signal_handler(sig, lambda: asyncio.create_task(self.stop()))

        logger.info("=" * 60)
        logger.info("DEX Arbitrage Agent Starting")
        logger.info("=" * 60)
        logger.info(
            "Monitoring %d token pairs across %d chains",
            len(self._config_loader.token_pairs),
            len(self._config_loader.chains),
        )
        logger.info("Min profit threshold: %.2f%%", self._config_loader.min_profit_percent)
        logger.info("Poll interval: %ds", self._config_loader.poll_interval)
        logger.info("=" * 60)

        if self._notifier:
            await self._notifier.send_startup_message()
            await self._notifier.start_polling()

        try:
            while self._running:
                await self._scan_cycle()
                await asyncio.sleep(self._config_loader.poll_interval)
        except asyncio.CancelledError:
            logger.info("Agent cancelled")
        finally:
            await self._cleanup()

    async def _scan_cycle(self) -> None:
        """Perform one scan cycle across all token pairs."""
        self._scan_count += 1
        start_time = time.time()
        cycle_opportunities = 0

        logger.info("--- Scan #%d ---", self._scan_count)

        for pair_config in self._config_loader.token_pairs:
            pair_name = pair_config["name"]

            try:
                quotes = await self._price_fetcher.fetch_all_prices(pair_config)

                if not quotes:
                    logger.debug("No quotes received for %s", pair_name)
                    continue

                logger.info(
                    "  %s: received %d quotes from %d DEXes",
                    pair_name,
                    len(quotes),
                    len({q.dex_name for q in quotes}),
                )

                for q in quotes:
                    logger.info(
                        "    %s (%s): %.6f",
                        q.dex_name,
                        q.chain,
                        q.price,
                    )

                opportunities = self._detector.detect(quotes)

                if opportunities:
                    cycle_opportunities += len(opportunities)
                    self._total_opportunities += len(opportunities)
                    logger.info(
                        "  🎯 Found %d arbitrage opportunities for %s!",
                        len(opportunities),
                        pair_name,
                    )

                    for opp in opportunities:
                        logger.info("\n%s", opp.summary)

                    if self._notifier:
                        sent = await self._notifier.send_batch_alerts(opportunities)
                        logger.info("  Sent %d/%d alerts to Telegram", sent, len(opportunities))

            except Exception as e:
                logger.error("Error scanning %s: %s", pair_name, e)

        elapsed = time.time() - start_time
        logger.info(
            "Scan #%d completed in %.1fs | Opportunities: %d | Total: %d",
            self._scan_count,
            elapsed,
            cycle_opportunities,
            self._total_opportunities,
        )

        if self._notifier:
            self._notifier.update_stats(cycle_opportunities)

    async def stop(self) -> None:
        """Stop the agent gracefully."""
        logger.info("Stopping agent...")
        self._running = False

    async def _cleanup(self) -> None:
        """Clean up resources."""
        if self._notifier:
            await self._notifier.send_status(
                f"Agent shutting down.\n"
                f"Total scans: {self._scan_count}\n"
                f"Total opportunities: {self._total_opportunities}"
            )
            await self._notifier.stop_polling()

        if self._chain_manager:
            await self._chain_manager.close_all()

        logger.info("Agent stopped cleanly")
