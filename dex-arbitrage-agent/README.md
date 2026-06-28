# DEX Arbitrage Agent 🤖

AI Agent untuk memantau peluang arbitrase DEX-to-DEX lintas chain (cross-chain) dan mengirim notifikasi ke Telegram bot secara real-time.

## Fitur

- **Multi-Chain Monitoring** — Ethereum, BSC, Polygon, Arbitrum, Optimism, Avalanche, Base
- **Multi-DEX Support** — Uniswap V2/V3, SushiSwap, PancakeSwap, QuickSwap, Camelot, Velodrome, TraderJoe, Pangolin, Aerodrome
- **Cross-Chain & Same-Chain Arbitrage Detection** — Deteksi spread harga antar DEX di chain berbeda maupun chain yang sama
- **Telegram Bot Notifications** — Alert real-time dengan detail lengkap (harga beli/jual, spread, estimasi profit, biaya gas & bridge)
- **Bot Commands** — `/status`, `/stats`, `/help` untuk interaksi langsung
- **Configurable** — Token pairs, chains, threshold profit, dan parameter lainnya bisa dikonfigurasi via YAML
- **Rate Limiting** — Cooldown alert untuk menghindari spam notifikasi

## Arsitektur

```
dex-arbitrage-agent/
├── main.py                    # Entry point
├── config.yaml                # Konfigurasi chains, DEXes, token pairs
├── .env.example               # Template environment variables
├── requirements.txt           # Python dependencies
├── src/
│   ├── agent.py               # Orchestrator utama
│   ├── config_loader.py       # Config & env loader
│   ├── chains/
│   │   └── chain_manager.py   # Multi-chain Web3 connection manager
│   ├── dex/
│   │   ├── base.py            # Base DEX class & PriceQuote model
│   │   ├── uniswap_v2.py     # Uniswap V2 / fork handler
│   │   ├── uniswap_v3.py     # Uniswap V3 / fork handler
│   │   └── price_fetcher.py   # Aggregated price fetching
│   ├── arbitrage/
│   │   ├── detector.py        # Arbitrage detection engine
│   │   └── opportunity.py     # Opportunity data model
│   ├── notifications/
│   │   └── telegram_bot.py    # Telegram notifier & bot commands
│   └── utils/
│       ├── constants.py       # ABI constants
│       └── logger.py          # Logging setup
└── tests/
    └── test_detector.py       # Unit tests
```

## Setup

### 1. Clone & Install

```bash
git clone https://github.com/saodah01/dex-arbitrage-agent.git
cd dex-arbitrage-agent
pip install -r requirements.txt
```

### 2. Buat Telegram Bot

1. Buka [@BotFather](https://t.me/BotFather) di Telegram
2. Kirim `/newbot` dan ikuti instruksi
3. Copy **Bot Token** yang diberikan
4. Untuk mendapatkan **Chat ID**:
   - Kirim pesan ke bot Anda
   - Buka `https://api.telegram.org/bot<TOKEN>/getUpdates`
   - Cari `"chat":{"id": <CHAT_ID>}`

### 3. Konfigurasi Environment

```bash
cp .env.example .env
```

Edit `.env` dan isi:
```
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

Opsional: ganti RPC URLs dengan endpoint premium (Alchemy, Infura, QuickNode) untuk performa lebih baik.

### 4. Konfigurasi Token Pairs (Opsional)

Edit `config.yaml` untuk menambah/mengubah token pairs yang dimonitor, chains, atau DEXes.

### 5. Jalankan Agent

```bash
# Mode normal - monitoring terus-menerus
python main.py

# Dry run - satu kali scan tanpa Telegram
python main.py --dry-run

# Custom config
python main.py --config my_config.yaml
```

## Konfigurasi

### Environment Variables

| Variable | Deskripsi | Default |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Token dari BotFather | (wajib) |
| `TELEGRAM_CHAT_ID` | ID chat Telegram tujuan | (wajib) |
| `ETH_RPC_URL` | Ethereum RPC endpoint | Public RPC |
| `BSC_RPC_URL` | BSC RPC endpoint | Public RPC |
| `POLYGON_RPC_URL` | Polygon RPC endpoint | Public RPC |
| `ARBITRUM_RPC_URL` | Arbitrum RPC endpoint | Public RPC |
| `POLL_INTERVAL_SECONDS` | Interval scan (detik) | 30 |
| `MIN_PROFIT_PERCENT` | Minimum profit untuk alert | 0.5 |
| `BRIDGE_FEE_PERCENT` | Estimasi fee bridge | 0.3 |

### config.yaml

- **chains**: Daftar blockchain yang dimonitor beserta RPC dan DEX yang aktif
- **token_pairs**: Pasangan token dengan alamat kontrak per chain
- **dexes**: Konfigurasi DEX (factory, router, quoter addresses)
- **monitoring**: Parameter monitoring (interval, threshold, cooldown)

## Contoh Notifikasi Telegram

```
🌐 Cross-Chain Arbitrage Detected!
━━━━━━━━━━━━━━━━━━━━━

📈 Pair: WETH/USDC

💰 Buy:  Uniswap V3 (ethereum)
   Price: 2000.123456

💸 Sell: SushiSwap (arbitrum)
   Price: 2025.456789

📊 Spread: 1.267%
🟢 Net Profit (est.): 0.867%
🌉 Bridge Fee: 0.30%
⛽ Gas Cost: ~$10.00

⏰ Act quickly - prices change rapidly!
```

## Telegram Bot Commands

| Command | Deskripsi |
|---|---|
| `/status` | Cek status agent |
| `/stats` | Lihat statistik alert |
| `/help` | Tampilkan bantuan |

## Token Pairs Default

| Pair | Chains |
|---|---|
| USDC/USDT | Ethereum, BSC, Polygon, Arbitrum |
| WETH/USDC | Ethereum, Arbitrum, Optimism, Base, Polygon |
| WBTC/USDC | Ethereum, Arbitrum, Polygon |

## Catatan Penting

- Agent ini **hanya memantau dan memberikan notifikasi**, tidak melakukan trading otomatis
- Gunakan RPC endpoint premium untuk hasil yang lebih akurat dan cepat
- Estimasi profit belum memperhitungkan slippage — profit aktual bisa lebih rendah
- Selalu lakukan riset sendiri sebelum mengambil tindakan trading

## License

MIT
