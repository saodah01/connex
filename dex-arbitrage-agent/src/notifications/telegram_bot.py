import asyncio
import html
from typing import Optional

from telegram import Bot, Update
from telegram.ext import ApplicationBuilder, CommandHandler, ContextTypes

from src.arbitrage.opportunity import ArbitrageOpportunity
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class TelegramNotifier:
    """Sends arbitrage alerts to Telegram and handles bot commands."""

    def __init__(self, bot_token: str, chat_id: str):
        self._bot_token = bot_token
        self._chat_id = chat_id
        self._bot = Bot(token=bot_token)
        self._app: Optional[object] = None
        self._running = False
        self._stats = {
            "alerts_sent": 0,
            "opportunities_found": 0,
            "scans_completed": 0,
        }

    async def send_alert(self, opportunity: ArbitrageOpportunity) -> bool:
        """Send an arbitrage opportunity alert to Telegram."""
        message = self._format_alert(opportunity)
        return await self._send_message(message)

    async def send_batch_alerts(self, opportunities: list[ArbitrageOpportunity]) -> int:
        """Send multiple alerts, returns count of successfully sent."""
        sent = 0
        for opp in opportunities:
            if await self.send_alert(opp):
                sent += 1
                self._stats["alerts_sent"] += 1
                await asyncio.sleep(0.5)  # rate limiting
        return sent

    async def send_status(self, status_text: str) -> bool:
        """Send a status update message."""
        message = f"📊 <b>Status Update</b>\n\n{html.escape(status_text)}"
        return await self._send_message(message)

    async def send_startup_message(self) -> bool:
        """Send a message when the agent starts."""
        message = (
            "🤖 <b>DEX Arbitrage Agent Started</b>\n\n"
            "Monitoring cross-chain arbitrage opportunities...\n\n"
            "Commands:\n"
            "/status - Agent status\n"
            "/stats - Alert statistics\n"
            "/help - Show commands"
        )
        return await self._send_message(message)

    def _format_alert(self, opp: ArbitrageOpportunity) -> str:
        cross_icon = "🌐" if opp.is_cross_chain else "🔄"
        arb_type = "Cross-Chain" if opp.is_cross_chain else "Same-Chain"

        profit_icon = "🟢" if opp.net_profit_percent >= 1.0 else "🟡"

        message = (
            f"{cross_icon} <b>{arb_type} Arbitrage Detected!</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━━\n\n"
            f"📈 Pair: <b>{html.escape(opp.pair_name)}</b>\n\n"
            f"💰 Buy:  <b>{html.escape(opp.buy_dex)}</b> ({html.escape(opp.buy_chain)})\n"
            f"   Price: <code>{opp.buy_price:.6f}</code>\n\n"
            f"💸 Sell: <b>{html.escape(opp.sell_dex)}</b> ({html.escape(opp.sell_chain)})\n"
            f"   Price: <code>{opp.sell_price:.6f}</code>\n\n"
            f"📊 Spread: <b>{opp.spread_percent:.3f}%</b>\n"
            f"{profit_icon} Net Profit (est.): <b>{opp.net_profit_percent:.3f}%</b>\n"
        )

        if opp.is_cross_chain:
            message += f"🌉 Bridge Fee: {opp.estimated_bridge_fee_percent:.2f}%\n"

        message += (
            f"⛽ Gas Cost: ~${opp.estimated_gas_cost_usd:.2f}\n\n"
            f"⏰ <i>Act quickly - prices change rapidly!</i>"
        )

        return message

    async def _send_message(self, text: str) -> bool:
        try:
            await self._bot.send_message(
                chat_id=self._chat_id,
                text=text,
                parse_mode="HTML",
            )
            return True
        except Exception as e:
            logger.error("Failed to send Telegram message: %s", e)
            return False

    def update_stats(self, opportunities_found: int) -> None:
        self._stats["opportunities_found"] += opportunities_found
        self._stats["scans_completed"] += 1

    def setup_commands(self) -> None:
        """Set up bot command handlers for interactive use."""
        self._app = ApplicationBuilder().token(self._bot_token).build()

        self._app.add_handler(CommandHandler("status", self._cmd_status))
        self._app.add_handler(CommandHandler("stats", self._cmd_stats))
        self._app.add_handler(CommandHandler("help", self._cmd_help))

    async def _cmd_status(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        status = (
            "🤖 <b>Agent Status: Running</b>\n\n"
            f"Scans completed: {self._stats['scans_completed']}\n"
            f"Opportunities found: {self._stats['opportunities_found']}\n"
            f"Alerts sent: {self._stats['alerts_sent']}"
        )
        if update.effective_chat:
            await update.effective_chat.send_message(text=status, parse_mode="HTML")

    async def _cmd_stats(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        stats = (
            "📊 <b>Statistics</b>\n\n"
            f"Total scans: {self._stats['scans_completed']}\n"
            f"Opportunities detected: {self._stats['opportunities_found']}\n"
            f"Alerts sent: {self._stats['alerts_sent']}\n"
            f"Alert rate: {self._stats['alerts_sent'] / max(self._stats['scans_completed'], 1):.1f}/scan"
        )
        if update.effective_chat:
            await update.effective_chat.send_message(text=stats, parse_mode="HTML")

    async def _cmd_help(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        help_text = (
            "🤖 <b>DEX Arbitrage Agent Commands</b>\n\n"
            "/status - Check agent status\n"
            "/stats - View statistics\n"
            "/help - Show this help message"
        )
        if update.effective_chat:
            await update.effective_chat.send_message(text=help_text, parse_mode="HTML")

    async def start_polling(self) -> None:
        """Start the bot polling for commands (non-blocking)."""
        if self._app and not self._running:
            self._running = True
            await self._app.initialize()
            await self._app.start()
            if self._app.updater:
                await self._app.updater.start_polling()
            logger.info("Telegram bot command polling started")

    async def stop_polling(self) -> None:
        """Stop the bot polling."""
        if self._app and self._running:
            self._running = False
            if self._app.updater:
                await self._app.updater.stop()
            await self._app.stop()
            await self._app.shutdown()
            logger.info("Telegram bot command polling stopped")
