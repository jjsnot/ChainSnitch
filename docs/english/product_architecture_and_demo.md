# ChainSnitch — User Journey, Under-the-Hood Architecture & Presentation Playbook

> **Objective:** Build an ambitious, genuinely working winning version targeting BOTH **€1,500 SpaceXSI Best Overall AI Agent** AND **€500 Crypto Challenge (Crypto Club Vienna / Team1)**.
> Not a "chatbot over Etherscan", but **"Cursor for Crypto Forensics"** — a spatial investigation canvas + deterministic forensics engine + zero-hallucination Grok Agent Harness.

---

## PART 1: From the User's Perspective (Step-by-Step UX)

### Screen 0 — Entry / Case Launch Bar
You open `ChainSnitch` in the browser. Zero marketing bloat, zero login wall — straight into a clean, minimalist investigation workspace (Linear / Miro / Arkham aesthetic):

1. **Centered Case Input Bar:**
   - Paste a **transaction hash**, a **wallet address** (`0x...`, `bc1...`), or a **natural-language brief** (*"Trace the 142 ETH stolen in tx 0xabc... to any KYC exchange cash-out"*).
   - Compact inline config pills (sensible defaults pre-selected):
     - Chain: `Auto-detect` (`Ethereum`, `Avalanche C-Chain`, `Arbitrum`, `Base`, `Bitcoin`)
     - Depth: `Auto (up to 6 hops)`
     - Taint Mode: `FIFO` / `Haircut`
     - Mode: `Autonomous` (runs end-to-end) or `Co-Pilot` (pauses on mixers/bridges for human confirmation).
2. **Three 1-Click Hero Cases Underneath (for instant demoing):**
   - `[Case 1: Cross-Chain Heist ETH → AVAX / THORChain → CEX]`
   - `[Case 2: Tornado Cash Mixer Exit + Gas/Timing Correlation]`
   - `[Case 3: Peeling Chain Scam → Binance Off-Ramp]`
   *(Judges can either click a real documented heist or paste any address of their own live.)*

---

### Screen 1 — Live Investigation (3-Panel Workspace)

Clicking **"Start Investigation"** transitions smoothly into a **3-panel live workspace** — no 40-second loading spinners; nodes and findings stream in every 1–2 seconds:

#### 1. Left Panel — `Agent Reasoning & Hypotheses` (Live Grok Harness Feed)
Structured real-time investigative step cards instead of a wall of markdown:
- `Step 1 · TRIAGE` — *"Detected 48.2 ETH outflow from 0x7a1... on Ethereum (block #21409112)."*
- `Step 2 · SEMANTIC UNPACK` — *"Tx 0x9f2... unpacked as Uniswap V3 swap → 162,400 USDC, followed by THORChain Router deposit."*
- `Step 3 · CROSS-CHAIN HOP` — *"Matched THORChain Midgard outbound leg: 1.64 BTC received at bc1q9... (+4m 12s)."*
- `Step 4 · ATTRIBUTION HIT` — *"Red alert (OFAC / GraphSense TagPack): intermediary interacted with Tornado Cash 10 ETH Pool."*
- **Active Hypotheses Drawer** with transparent confidence scores (`Confidence: 87%`) and clickable `[EV-04]` evidence chips that highlight the exact node/edge on the graph.

#### 2. Center Panel — `Spatial Evidence Canvas` (Live Interactive Graph)
Powered by React Flow (`@xyflow/react`) — grows live as the agent investigates:
- **Visual Node Language:**
  - ⚪ *Standard Wallet (EOA)* — short address + chain badge (`ETH`, `AVAX`, `BTC`) + taint share (`Taint: 94%`).
  - 🟣 *Bridge / DEX Semantic Node* — `THORChain Router`, `Stargate Bridge`, `Uniswap V3` (collapsed into clean business actions instead of 500 raw internal calls).
  - 🔴 *High-Risk / Sanctioned* — `Tornado Cash 10 ETH`, `Lazarus Cluster` (red highlight + source badge).
  - 🟢 *Terminal Cash-Out / CEX Sink* — `Binance Hot Wallet`, `OKX Deposit` — agent **automatically halts expansion here** and tags `CASH-OUT TARGET (KYC)`.
- **Edges** display amount, asset, timestamp, and type (`Transfer`, `Swap`, `Cross-Chain`, or dashed `Probabilistic Mixer Link 82%`).
- **Bottom `Timeline Scrubber`:** Replay the laundering sequence chronologically hop by hop.

#### 3. Right Panel — `Node & Evidence Inspector` (Details + Spatial Steering)
Click any node or edge to inspect and steer the agent directly:
- Verified address, chain, balance, and **attribution provenance** (*"GraphSense TagPack: exchanges.yaml"* or *"OFAC SDN List"*).
- **Verified Evidence Records (`EV-01`, `EV-02`)** with clickable links to Etherscan / Snowtrace / Mempool.space.
- For **mixers**: **"Top-3 Probable Exit Wallets"** scoring table (`Δt: 18m (+35)`, `Exact Gas Price (+40)`, `FIFO #1 (+15)` → `Total: 90%`).
- For **OSINT**: linked off-chain mentions (X/Twitter, Chainabuse, ENS, GitHub) pulled via Olostep/Apify.
- **Human-in-the-Loop Spatial Steering Buttons:**
  - `[⚡ Deep-Dive This Branch]` — prioritizes expanding this specific node next.
  - `[🌉 Resolve Cross-Chain Exit]` — resolves bridge exit on `AVAX`, `BTC`, or `ARB`.
  - `[🧪 Score Mixer Exits]` — runs deterministic mixer exit correlation.
  - `[🔍 Run OSINT Lookup]` — queries off-chain web intelligence via Olostep/Apify.
  - `[✂️ Prune as Noise / Sink]` — cuts off exchange noise or dead ends.
  - `[📌 Pin to Case Dossier]` — locks evidence into the final report.

---

### Screen 2 — Final Output (`Export Court-Ready Case Dossier`)
One click on **"Export Case Dossier"** generates a clean preview + downloadable **PDF / Markdown / JSON Graph**:
- **Executive Summary** synthesized by Grok strictly grounded in `[EV-xx]` IDs.
- **Chronological Cross-Chain Proof Table** (timestamp → source → destination → chain → amount → clickable tx hash).
- **Attribution & Sanctions Evidence** (OFAC + GraphSense TagPacks with provenance).
- **Ready-to-Send `CEX Emergency Freeze Request`** template pre-filled with exact deposit tx hash, timestamp, and amount for exchange compliance teams.
- **Forensic Audit Trail (Langfuse Link)** — verifiable chain of custody for every agent step and API call.

---

## PART 2: Under the Hood (Full Winning Technical Architecture)

### 1. Technology Stack
- **Frontend:** `Next.js 15` (App Router) + `TypeScript` + `Tailwind CSS` + **`@xyflow/react` (React Flow)** + **`elkjs` / `dagre`** auto-layout + SSE `EventSource`.
- **Backend & Agent Harness:** `Python 3.12` + **`FastAPI`** + `asyncio` + `httpx` + `Pydantic v2`.
- **LLM Engine (Model-Agnostic, Grok Default):**
  - **v1 (Hackathon):** Unified `LLMProvider` abstraction (`LiteLLM` or thin OpenAI-compatible + Anthropic/Gemini adapter). **Default for demo & testing is Grok API** (`base_url="https://api.x.ai/v1"`, on-site credits), while any other API model (**OpenAI, Anthropic, Gemini, OpenRouter, Ollama**) can be swapped via `.env` or UI selector.
    - *Fast Tier* — frontier routing, tool selection, fast triage.
    - *Reasoning Tier* — ambiguous fork analysis (mixers/bridges), hypothesis synthesis, dossier drafting.
  - **v2 (Architected Now, Implemented Post-MVP) — Pluggable External Brain (`AgentBrain` + MCP) & Multi-Agent Swarm:**
    - **External Brain:** The entire **Deterministic Forensics Engine + EvidenceGraph + Citation Verifier** is strictly decoupled from the LLM loop so it can be exposed directly as a **ChainSnitch MCP Server**, allowing **Claude Code, Codex, Grok Build, or Antigravity** to plug in as the main orchestrator while keeping the spatial GUI, 10 tools, and Zero-Hallucination Verifier intact.
    - **Multi-Agent Orchestration (Coordinator + Specialist Sub-Agents over Shared Graph):** When stolen funds split across chains/mixers simultaneously, a **Lead Investigator (Coordinator)** spawns isolated-context specialists in parallel:
      - `ChainTracerAgent` — expands independent chain branches concurrently;
      - `BridgeMixerAgent` — focuses on cross-chain bridge matching & Tornado Cash exit scoring;
      - `OSINTAgent` — runs off-chain web intel (Olostep/Apify) without blocking on-chain traversal;
      - `Skeptic / Verifier Agent` — stress-tests hypotheses for false positives (e.g., CEX hot-wallet mixing collisions) and calibrates confidence scores.
    - *Zero-rewrite readiness:* All state already lives in the shared **`EvidenceGraph` (SQLite WAL)** rather than a single agent's chat history. Simply include `actor_id` on every SSE event and `GraphPatch` from Day 1 (`"lead_agent"` in v1; specialist IDs in v2).
- **Local Data & Speed Layer:** **`SQLite` (WAL mode)** — 3 tables in one file:
  1. `attribution_tags` — pre-loaded **GraphSense TagPacks (YAML) + OFAC SDN + Etherscan Labels** (`<1ms` indexed lookup).
  2. `api_cache` — transparent read-through cache for all RPC/explorer calls (bulletproof against rate limits and venue Wi-Fi).
  3. `cases` — persisted `EvidenceGraph` JSON, agent logs, investigator pins.
- **Observability / Chain of Custody:** **`Langfuse`** Python SDK (`@observe()` wrapping every agent turn and tool call).

---

### 2. Core Differentiator: Zero-Hallucination Evidence Graph

```text
[Generic Coding Agent]:  Explorer JSON (50k tokens) ──▶ LLM ──▶ Free-form text (hallucinates hashes!)

[ChainSnitch]:           Explorer / Bridge / Mixer APIs
                                │
                                ▼
                  Deterministic Forensics Engine (Python)
                   • parses, computes taint, queries TagPacks
                   • mints immutable EvidenceRecords (EV-01, EV-02...)
                   • mutates EvidenceGraph (ONLY Python writes to graph!)
                                │
                                ▼ (feeds compact Semantic Summary < 2k tokens to LLM)
                       Grok Agent Harness
                   • sees compact graph state + EV-IDs only
                   • decides which deterministic tool to call next
                   • cites [EV-01], [EV-04] in hypotheses & summaries
                                │
                                ▼
                    Citation Verifier (Python)
                   • asserts every [EV-XX] exists in EvidenceGraph
                   • hydrates exact verified tx hashes, amounts & links
```

**Result:** The LLM is **architecturally incapable** of fabricating a transaction hash, address, or amount. Grok drives strategy and reasoning; Python + `EvidenceGraph` own ground truth.

---

### 3. Agent Harness State Machine

Each investigation executes as an async loop over a **Frontier Priority Queue**:
1. **`INTAKE`**: Parse input (regex detects `tx_hash`, `EVM`, `BTC`, or Grok extracts entities from prose).
2. **`SEED_INGEST`**: Fetch initial tx/wallet, run `lookup_attribution()`, stream initial node via SSE (`event: graph_patch`).
3. **`PLAN_NEXT_STEP` (Grok Fast)**: Inspect compact `active_frontier` (unexpanded non-sink nodes with taint & tags) and invoke 1+ tools.
4. **`EXECUTE_TOOLS` (Async Python)**: Run deterministic tools → append `EvidenceRecord`s → trigger **Auto-Sink Pruning** (halt automatically on `CEX_HOT_WALLET` / high-volume `DEX_POOL` sinks) → push incremental SSE patches (`step_log`, `graph_patch`, `hypothesis_added`).
5. **`HUMAN_INTERRUPT_CHECK`**: Check `POST /api/cases/{id}/steer` queue after every step; investigator clicks immediately jump to top priority.
6. **`STOP_OR_SYNTHESIZE`**: Once all priority branches hit `CEX_OFFRAMP`, `SANCTIONED_ENTITY`, `UNRESOLVED_MIXER`, or `max_hops`, **Grok Reasoning** synthesizes findings and `Citation Verifier` validates 100% of `[EV-xx]` citations.

---

### 4. The 10 Deterministic Forensic Tools

| # | Tool Name | Under-the-Hood Logic | Data Sources |
| :--- | :--- | :--- | :--- |
| 1 | `fetch_transfers(addr, chain, after_ts)` | Pulls native + token transfers post-incident, filters dust (`<$10`) | Etherscan V2 (ETH/ARB/BASE), **Routescan/AvaCloud (Avalanche C-Chain)**, Mempool.space (BTC) |
| 2 | `unpack_defi_semantics(tx_hash, chain)` | Converts raw logs/calldata into **DeFi Semantic Units** (`SWAP`, `BRIDGE_DEPOSIT`, `MIXER_DEPOSIT`, `TRANSFER`) *(AMLGuard)* | Tx receipt logs + known router ABI signatures |
| 3 | `resolve_crosschain_hop(tx_hash, chain)` | Matches outbound leg across chains (ETH ↔ BTC ↔ AVAX ↔ ARB) *(ABCTracer)* | **THORChain Midgard API**, **Wormholescan API**, **LayerZero Scan API**, LI.FI API |
| 4 | `propagate_taint(seed_node, mode)` | Computes exact illicit share (`FIFO` or `Haircut`) + detects **peeling chains** | Pure deterministic math over `EvidenceGraph` |
| 5 | `cluster_wallets(addr, chain)` | Clusters same-actor wallets via **gas-funder link**, shared CEX deposit address, BTC Common Input Ownership | First-tx gas-funder lookup + UTXO inputs |
| 6 | `score_mixer_exits(deposit_tx, pool)` | Scans Tornado Cash pool withdrawals in `[+1m .. +48h]` and ranks candidates by `Δt`, exact gas/priority fee match, relayer match, FIFO rank, and address reuse | Pool contract logs + deterministic scorer |
| 7 | `lookup_attribution(addresses)` | Instant labeling (`Binance`, `Tornado Cash`, `OFAC`, `THORChain`, `Exploiter`) with provenance | Local SQLite: **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** |
| 8 | `osint_investigate(query_or_addr)` | Searches off-chain footprint (X/Twitter, Chainabuse, hack reports, ENS, GitHub) | **Olostep API** (or **Apify**) — sponsor credits! |
| 9 | `prune_or_tag_node(node_id, action)` | Marks node as `CEX_SINK`, `DEX_ROUTER`, `NOISE`, or `HIGH_PRIORITY` (callable by agent or human click) | Local `EvidenceGraph` |
| 10 | `compile_case_dossier(case_id)` | Compiles dossier + `CEX Freeze Request` + runs `Citation Verifier` + attaches Langfuse trace URL | `EvidenceGraph` + Grok Reasoning + Langfuse |

---

### 5. 6-Hour Build Plan for 2 Developers (`12:00–18:00`)

- **12:00–12:45 (Contract Lock):** Freeze JSON schemas (`GraphPatch`, `EvidenceNode`, `AgentEvent`). Dev A loads SQLite (TagPacks + OFAC) & chain fetchers (ETH/AVAX/THORChain). Dev B stands up Next.js + React Flow canvas on mocked SSE stream.
- **12:45–14:30 (Core Engine + Live Canvas):** Dev A builds Grok Agent Loop + 6 core tools + live SSE. Dev B builds custom node cards, `AgentFeed`, and clickable `NodeInspector`.
- **14:30–15:30 (MVP INTEGRATION):** Wire real backend to frontend. By **15:30**, Hero Case runs live end-to-end on Grok API and streams onto the graph!
- **15:30–17:00 (Prize-Winning Polish):** Dev A adds `score_mixer_exits` + `osint_investigate` (Olostep/Apify) + **Langfuse** + `compile_case_dossier` (Freeze Request). Dev B adds **Spatial Steering** buttons + `Timeline Scrubber` + `DossierModal`.
- **17:00–17:30 (Cache Warmup & QA):** Run all 3 Hero Cases so SQLite read-through cache is warm (zero 429 risk during judging).
- **17:30–18:00 (Code Freeze + 3 Timed 2-Minute Demo Rehearsals).**

---

## PART 3: 3 Presentation Variants (2 Minutes, ZERO Slides)

### Variant A — "Live Cross-Chain Heist Hunt" *(Recommended Default for Both Prizes)*
- `0:00–0:15` Hook: *"Cross-chain tracing takes weeks in $100k black boxes, and Claude Code hallucinates hashes. Here's a real heist — watch live."* Click `Start Investigation`.
- `0:15–0:55` Live graph streams in real time: peeling chain → DEX swap → **cross-chain jump via THORChain / Avalanche C-Chain** → red `OFAC / GraphSense TagPack` alert → auto-stop at `CEX Deposit`.
- `0:55–1:25` **Human-in-the-Loop Steering:** Click a node → hit `Score Mixer Exits` or `Run OSINT` → see ranked timing/gas candidates + Olostep off-chain hit.
- `1:25–1:55` Click `Export Case Dossier` → instant court-ready proof table + `CEX Freeze Request` + **Langfuse Audit Trail**. *"Zero hallucinated hashes. Open GraphSense TagPacks standard."*

### Variant B — "ChainSnitch vs Vanilla Coding Agent" *(Tailored for SpaceXSI €1,500 Main Prize)*
- `0:00–0:25` Show a vanilla CLI coding agent choking on a 10k-tx wallet (context overflow, noisy text, missed bridge hop).
- `0:25–1:30` Switch to **ChainSnitch**: same Grok model inside our vertical harness prunes exchange sinks, collapses DeFi noise, renders the live spatial graph, and lets you steer via clicks.
- `1:30–2:00` Show `Citation Verifier` + `Langfuse Trace`: *"The future of AI agents isn't terminal prompts — it's evidence-constrained harnesses with spatial GUIs."*

### Variant C — "Live Judge Challenge" *(Killer for 1-on-1 Crypto Judges — Team1 / CCV)*
- 60s rapid run of the Hero Case + 60s: *"Give us any Ethereum or Avalanche C-Chain address right now — let's trace it live."* Proves instantaneously it's a real live multi-chain engine, not a hardcoded demo.
