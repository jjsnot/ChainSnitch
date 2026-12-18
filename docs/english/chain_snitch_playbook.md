# ChainSnitch · Demo plan and hackathon research

**Live demo without slides.** Start with the Ronin hash. Let the investigator pick a branch and show which question stays open after 750 ETH arrives. [Script and ownership](product_architecture_and_demo.md) · [Reference cases](testing_and_evals.md)

## What to show the judges

- **AI Agent.** Grok draws a hypothesis before checking it. The investigator asks for a deeper look. Show Grok revising the link as data arrives.
- **Crypto.** Inspect the source of the amount and the opening balance. If the Avalanche example is ready, show Stars Arena separately.
- **Fallback.** Label recorded playback. An explorer cache alone cannot run the model offline.

## Background research

The following planning notes cover future ideas and potential integrations. The specification defines the first release. Recheck API terms before use.

### Core Facts (`luma.com/spacexai-vienna`)
- **Event Name:** Grok Build Hackathon Vienna (hosted by **SpaceXSI for Vienna**)
- **Venue:** WU Library & Learning Center, Vienna (300 seats)
- **Team Format:** Solo or teams up to 4 (teams lock at 12:00)
- **Schedule (Friday, December 18, 10:00–21:00 CET):**
  - `10:00` — Doors open
  - `12:00` — Build starts (**only 6 hours of on-site building!**)
  - `18:00` — Build ends
  - `18:00–19:30` — Judging and food (**90 minutes for ~75–100 teams → you get 2–3 minutes to demo!**)
  - `19:30–20:30` — Winners announced and live stage demos
- **On-Site Credits:** Distributed for **all Grok models, Grok Build, Grok Bot, and Mazed** (*"Spend them all. That's the point."*).
- **Prize Pool (€4,000 cash + €500 credits):**
  1. **€1,500 — 1st Place Overall (SpaceXSI):** *"for the best overall AI agent"* — **TARGET #1**
  2. **€500 — Crypto Challenge (Crypto Club Vienna & Team1):** *"for the best project in the crypto space"* — **TARGET #2**
  3. *€1,000 + €500 credits — Mazed Challenge:* best voice/video call agent powered by Mazed (stay focused, don't dilute).
  4. *€1,000 — Imploa Challenge ("Beyond the Terminal"):* best shared workspace where a team and AI coding agents run a client project without a terminal (stay focused, though our GUI harness shares the "beyond the terminal" spirit).
- **Sponsors & Partners:** SpaceXSI, Mazed, Imploa AI, **Team1**, **Apify**, **Olostep**, Labyrinth Labs, Red Bull, **ABC Research**, **Daytona**, **Langfuse**, WU Ignite Ventures, *brutkasten* (media).
- **Hosts:** Muhlis Olcay (CEO mazed.ai), Abdul Basit Banbhan (SpaceXSI Community Ambassador, Cognition Ambassador, AI MSc @ JKU), Daria Rybakova (Crypto Club Vienna).

## Competitive Landscape: What Already Exists & How to Differentiate

Yes, AI crypto forensics tools already exist — knowing them cold gives you instant credibility with crypto judges:

### Existing Players
- **Enterprise Giants ($50k–$250k+/yr, closed black-box SaaS):**
  - **Chainalysis** — *Blockchain Intelligence Agents / Chain AI Workspace* (natural-language querying and automation over Reactor).
  - **TRM Labs** — *Ardence* + *Co-Case Agent* (tracks fund flows, pulls external sources, builds case files).
  - **Elliptic** — *Elliptic Copilot* (cross-chain investigation & SAR narrative drafting).
  - **AnChain.AI** — agentic AI AML & DeFi forensics for regulators and exchanges.
- **Self-Serve Web3 AI Tracers (closest direct analogs):**
  - **BlockSec `trace.ai`** (from the makers of MetaSleuth) — input an address/tx/incident description → AI agent traces stolen funds cross-chain and generates a report.
  - **AMLBot AI Tracer** — self-service AI tracer mapping multi-chain flows and risk labels.
  - **Recoveris** — compiles legally defensible evidence packages for asset recovery.
- **Open-Source (building blocks exist, no complete agentic workbench):**
  - **GraphSense** (Vienna) — flagship open-source clustering & **TagPacks**, but deterministic only (no LLM agent harness).
  - **FraudGraph AI** (`fraudgraph-ai/fraudgraph`) & **SENGRA** (`Precise-Goals/sengra`) — graph multi-agent fraud platforms, not specialized for cross-chain crypto forensics (bridges, Tornado Cash, EVM/AVAX/BTC).
  - **Txplain** (`txplain/txplain`) — explains single transactions, not multi-hop investigations.

## How Real Crypto Investigators Work (Tools, Workflows, Cases)

### Industry Tools (What to Borrow for Our UX)

| Platform | Users | Core Superpower | What We Borrow for ChainSnitch |
| :--- | :--- | :--- | :--- |
| **Chainalysis Reactor** | FBI, IRS-CI, police, top exchanges | Interactive graph, cluster collapsing, DEX/bridge unpacking, courtroom evidence | **Interactive graph + verifiable dossier** with every claim linked to a tx hash |
| **TRM Labs / Elliptic** | Banks, compliance, VASPs | Holistic cross-chain tracing, transparent risk scores & confidence levels | **Unified cross-chain graph** + explicit heuristic scores per hypothesis |
| **MetaSleuth** (BlockSec) | Web3 security, hack researchers | Automated fund-flow trees, deep DeFi/smart contract parsing | **Automated DeFi unpacking** (swap/bridge semantics instead of raw hex) |
| **Breadcrumbs** | Independent sleuths, journalists | Custom visual canvas + OSINT overlays (Telegram, X, forums) directly on nodes | **Human-in-the-Loop board**: pruning branches, pinning notes, OSINT cards |
| **Arkham Intelligence** | ZachXBT, analysts, traders | Entity deanonymization (real organization/exchange names, not raw addresses) | **Entity aggregation** ("Binance Hot Wallet", "Tornado 100 ETH", "THORChain Router") |
| **GraphSense** (Vienna, OSS) | EU law enforcement, academia | Open-source clustering + open **TagPacks** (YAML with provenance) | **Open TagPacks schema** + full algorithmic transparency |

### 4 Landmark Real-World Cases
- **Bitfinex Hack (2016 → 2022 arrests, Ilya Lichtenstein & Razzlekhan):** 119,756 BTC sat dormant for years; methodical tracing of tiny laundering drips through mixers and exchanges proved blockchain permanence and led to multi-billion-dollar seizures.
- **Genesis Creditor Theft ($243M, 2024 — ZachXBT):** Social engineering theft rapidly fragmented across swaps and mixers; ZachXBT fused on-chain tracing with off-chain OSINT to trigger freezes and international arrests.
- **Bybit Hack / Lazarus Group ($1.4B+, DPRK):** Textbook modern laundering — massive instant fan-out + heavy **THORChain** cross-chain ETH → BTC swaps bypassing KYC.
- **Tornado Cash & Ronin/Harmony Bridges:** Demonstrates how timing/gas/relayer heuristics combined with OFAC SDN sanctions lists expose high-confidence post-mixer trails.

> **Primary demo** — the [Ronin branch](./testing_and_evals.md) with two zero opening balances and a mixed-funds control. Show Stars Arena and the unrelated swap separately.

---

## Academic Papers & Open-Source / API Stack

### 4 High-Impact Papers to Steal Architecture From

1. **RISKTAGGER** (`arXiv:2510.17848`) — *"Evidence-Guided LLM Agent for Post-Incident Forensic Analysis of Money Laundering in Web3"*
   - **Core Idea:** Embeds the LLM as an **evidence-constrained decision component** inside a controlled recursive tracing loop over a risk-labeled fund-flow graph, producing verifiable analyst reports. *(Direct blueprint for ChainSnitch.)*
2. **AMLGuard / Tracing the Shadows** (`arXiv:2607.18869`, ISSTA) — *"Automatic Tracking and Analysis of Crypto Money Laundering via Transaction Semantic Analysis"*
   - **Core Idea:** Translates complex DeFi calls into **DeFi Semantic Units (DSUs)** (swap, bridge, mix) using static rules + RAG/LLM reasoning so tracing doesn't break on smart contracts.
3. **ABCTracer** (`arXiv:2504.01822`) — *"Track and Trace: Automatically Uncovering Cross-chain Transactions in the Multi-blockchain Ecosystems"*
   - **Core Idea:** Automated bi-directional cross-chain tracing by mining bridge event logs (chain IDs, destination addresses, tokens, time windows).
4. **Tornado Cash Deanonymization Studies** (Address Reuse, Gas-Price Fingerprinting, Relayer & FIFO Temporal Matching)
   - **Core Idea:** A clean ~1-hour Python module scoring candidate `Deposit → Withdrawal` pairs by time delta Δt, gas fingerprint, and FIFO ordering delivers genuine scientific depth in a live demo.

### Open-Source Repos, MCPs & Public Label Datasets

- **Open-Source Tools & Skills:**
  - `graphsense/graphsense-*` — Vienna open-source crypto analytics platform (MIT).
  - `graphsense/graphsense-tagpacks` — curated YAML attribution packs (exchanges, mixers, darknet markets, scammers).
  - `slowmist/misttrack-skills` — SlowMist's open-source AML skills for AI agents.
  - `manteclaw/mcp-server-onchain-forensics` — open-source MCP server for on-chain forensics (path tracking, clustering, mixer detection).
  - `mcp.etherscan.io` — official Etherscan MCP server (50+ chains).
  - `citp/BlockSci` — Princeton's high-speed C++/Python UTXO research engine.
- **Free Attribution Datasets (load locally into SQLite/DuckDB in 5 minutes):**
  - `0xB10C/ofac-sanctioned-digital-currency-addresses` — OFAC SDN crypto addresses (BTC, ETH, USDT, etc.).
  - `ultrasoundmoney/ofac-ethereum-addresses` — OFAC Ethereum list (Tornado Cash, Lazarus).
  - `brianleect/etherscan-labels` — public EVM address name tags (exchanges, bridges, routers, exploiters).

### Fast, Free-Friendly API Stack for a 6-Hour Build
- **EVM (Ethereum, Arbitrum, Base, Optimism, Polygon):** Etherscan API V2 (free: 3 req/sec, 100k/day) or Alchemy / Blockscout API.
- **Avalanche C-Chain (for Team1!):** **Routescan / Snowtrace API** or **AvaCloud Data API** (free — Etherscan V2 `chainid=43114` is paid only).
- **Cross-Chain Native Swaps (ETH ↔ BTC ↔ AVAX):** **THORChain Midgard API** (completely open & free; returns inbound + outbound swap txs in one JSON).
- **Cross-Chain Bridges (EVM ↔ EVM):** LI.FI / Socket / Wormholescan / LayerZero Scan public APIs.
- **Bitcoin (UTXO):** `mempool.space/api` or Blockstream API (free, keyless).
- **Off-Chain OSINT:** Olostep / Apify (on-site sponsor credits!).
