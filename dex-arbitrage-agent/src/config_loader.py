import os
from pathlib import Path
from typing import Any

import yaml
from dotenv import load_dotenv

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class ConfigLoader:
    """Loads and validates the application configuration."""

    def __init__(self, config_path: str = "config.yaml", env_path: str = ".env"):
        self._config_path = config_path
        self._env_path = env_path
        self._config: dict[str, Any] = {}

    def load(self) -> dict[str, Any]:
        load_dotenv(self._env_path)

        config_file = Path(self._config_path)
        if not config_file.exists():
            raise FileNotFoundError(f"Config file not found: {self._config_path}")

        with open(config_file) as f:
            self._config = yaml.safe_load(f)

        self._validate()
        logger.info("Configuration loaded from %s", self._config_path)
        return self._config

    def _validate(self) -> None:
        required_sections = ["chains", "dexes", "token_pairs", "monitoring"]
        for section in required_sections:
            if section not in self._config:
                raise ValueError(f"Missing required config section: {section}")

    @property
    def chains(self) -> dict:
        return self._config.get("chains", {})

    @property
    def dexes(self) -> dict:
        return self._config.get("dexes", {})

    @property
    def token_pairs(self) -> list[dict]:
        return self._config.get("token_pairs", [])

    @property
    def monitoring(self) -> dict:
        return self._config.get("monitoring", {})

    @property
    def telegram_token(self) -> str:
        return os.getenv("TELEGRAM_BOT_TOKEN", "")

    @property
    def telegram_chat_id(self) -> str:
        return os.getenv("TELEGRAM_CHAT_ID", "")

    @property
    def poll_interval(self) -> int:
        env_val = os.getenv("POLL_INTERVAL_SECONDS")
        if env_val:
            return int(env_val)
        return self.monitoring.get("poll_interval_seconds", 30)

    @property
    def min_profit_percent(self) -> float:
        env_val = os.getenv("MIN_PROFIT_PERCENT")
        if env_val:
            return float(env_val)
        return self.monitoring.get("min_profit_percent", 0.5)

    @property
    def bridge_fee_percent(self) -> float:
        env_val = os.getenv("BRIDGE_FEE_PERCENT")
        if env_val:
            return float(env_val)
        return self.monitoring.get("bridge_fee_percent", 0.3)

    @property
    def gas_cost_usd(self) -> float:
        return self.monitoring.get("gas_cost_usd", 5.0)
