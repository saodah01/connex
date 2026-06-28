#!/usr/bin/env python3
"""DEX Arbitrage Agent - Cross-chain DEX arbitrage monitor with Telegram alerts."""

import argparse
import asyncio
import sys

from src.agent import ArbitrageAgent
from src.utils.logger import setup_logger

logger = setup_logger("main")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="DEX Arbitrage Agent - Monitor cross-chain DEX arbitrage opportunities"
    )
    parser.add_argument(
        "--config",
        type=str,
        default="config.yaml",
        help="Path to config file (default: config.yaml)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run one scan cycle and exit (no Telegram alerts)",
    )
    return parser.parse_args()


async def main() -> None:
    args = parse_args()

    agent = ArbitrageAgent(config_path=args.config)

    if args.dry_run:
        logger.info("Running in dry-run mode (single scan, no Telegram)")
        await agent.initialize()
        await agent._scan_cycle()
        logger.info("Dry run complete")
    else:
        await agent.run()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Interrupted by user")
        sys.exit(0)
