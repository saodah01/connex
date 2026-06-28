import os
from typing import Optional

from web3 import AsyncWeb3
from web3.providers import AsyncHTTPProvider

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class ChainManager:
    """Manages Web3 connections to multiple chains."""

    def __init__(self, chains_config: dict):
        self._chains_config = chains_config
        self._web3_instances: dict[str, AsyncWeb3] = {}

    async def get_web3(self, chain_id: str) -> Optional[AsyncWeb3]:
        if chain_id in self._web3_instances:
            return self._web3_instances[chain_id]

        chain_cfg = self._chains_config.get(chain_id)
        if not chain_cfg:
            logger.error("Chain '%s' not found in config", chain_id)
            return None

        rpc_env = chain_cfg.get("rpc_env", "")
        rpc_url = os.getenv(rpc_env, "")
        if not rpc_url:
            logger.warning("No RPC URL for chain '%s' (env: %s)", chain_id, rpc_env)
            return None

        provider = AsyncHTTPProvider(rpc_url)
        w3 = AsyncWeb3(provider)

        try:
            connected = await w3.is_connected()
            if connected:
                logger.info("Connected to %s (%s)", chain_cfg["name"], rpc_url[:40] + "...")
                self._web3_instances[chain_id] = w3
                return w3
            else:
                logger.error("Failed to connect to %s", chain_cfg["name"])
                return None
        except Exception as e:
            logger.error("Error connecting to %s: %s", chain_cfg["name"], e)
            return None

    def get_chain_config(self, chain_id: str) -> Optional[dict]:
        return self._chains_config.get(chain_id)

    @property
    def supported_chains(self) -> list[str]:
        return list(self._chains_config.keys())

    async def close_all(self) -> None:
        self._web3_instances.clear()
        logger.info("All Web3 connections closed")
