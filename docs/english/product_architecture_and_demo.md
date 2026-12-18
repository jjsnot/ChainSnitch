# ChainSnitch — User Journey, Under-the-Hood Architecture & Presentation Playbook

> **Objective:** Build an ambitious, genuinely working winning version targeting BOTH **€1,500 SpaceXSI Best Overall AI Agent** AND **€500 Crypto Challenge (Crypto Club Vienna / Team1)**.
> Not a "chatbot over Etherscan", but **"Cursor for Crypto Forensics"** — a spatial investigation canvas + hybrid-first forensics engine with explicit data provenance + Grok Agent Harness with hot-togglable runtime guardrails.

---

## PART 1: From the User's Perspective (Step-by-Step UX)

### Screen 0 — Entry / Case Launch Bar
You open `ChainSnitch` in the browser. Zero marketing bloat, zero login wall — straight into a clean, minimalist investigation workspace (Linear / Miro / Arkham aesthetic):

1. **Centered Case Input Bar:**
   - Paste a **transaction hash**, a **wallet address** (`0x...`, `bc1...`), or a **natural-language brief** (*"Trace the 142 ETH stolen in tx 0xabc... to any KYC exchange cash-out"*).
   - Compact inline config pills (sensible defaults pre-selected):
     - Chain: `Auto-detect` (`Ethereum`, `Avalanche C-Chain`, `Arbitrum`, `Base`, `Bitcoin`)
     - Depth: `Auto (up to 6 hops)`
     - Tracing by pre-credit balance
     - Mode: `Autonomous` (runs end-to-end) or `Co-Pilot` (pauses on mixers/bridges for human confirmation).
2. **Three 1-Click Hero Cases Underneath (for instant demoing):**
   - `[Ronin · 500 ETH → 5 ETH · 750 ETH mixed_funds]`
   - `[Stars Arena · Avalanche · 11 internal transfers]`
   - `[Independent THORChain swap · ETH → BTC]`
   *(Judges can either click a real documented heist or paste any address of their own live.)*

---

### Screen 1 — Live Investigation (3-Panel Workspace)

Clicking **"Start Investigation"** transitions smoothly into a **3-panel live workspace** — no 40-second loading spinners; nodes and findings stream in every 1–2 seconds:

#### 1. Left Panel — `Agent Reasoning & Hypotheses` (Live Grok Harness Feed)
Structured real-time investigative step cards instead of a wall of markdown:
- `EV-01 · 500 ETH` — first transaction in the block, opening balance 0 wei.
- `EV-02 · 5 ETH` — the next recipient also started with 0 wei.
- `EV-03 · 750 ETH` — a later deposit to the first recipient has a mixed balance. Mark it `mixed_funds`.
- **Active Hypotheses Drawer** with transparent heuristic scores (`score 87/100`) and clickable `[EV-03]` evidence chips that highlight the exact node/edge on the graph.

#### 2. Center Panel — `Spatial Evidence Canvas` (Live Interactive Graph)
Powered by React Flow (`@xyflow/react`) — grows live as the agent investigates:
- **Visual Node Language:**
  - ⚪ *Standard Wallet (EOA)* — short address + chain badge (`ETH`, `AVAX`, `BTC`) + tracing status (`mixed_funds`).
  - 🟣 *Bridge / DEX Semantic Node* — `THORChain Router`, `Stargate Bridge`, `Uniswap V3` (collapsed into clean business actions instead of 500 raw internal calls).
  - 🔴 *High-Risk / Sanctioned* — `Tornado Cash 10 ETH`, `Lazarus Cluster` (red highlight + source badge).
  - 🟢 *Terminal Cash-Out / CEX Sink* — `Binance Hot Wallet`, `OKX Deposit` — agent **automatically halts expansion here** and tags `CASH-OUT TARGET (KYC)`.
- **Edges** display amount, asset, timestamp, and type (`Transfer`, `Swap`, `Cross-Chain`, or dashed `Mixer hypothesis · score 82/100`).
- **Bottom `Timeline Scrubber`:** Replay the laundering sequence chronologically hop by hop.

#### 3. Right Panel — `Node & Evidence Inspector` (Details + Spatial Steering)
Click any node or edge to inspect and steer the agent directly:
- Verified address, chain, balance, and **attribution provenance** (*"GraphSense TagPack: exchanges.yaml"* or *"OFAC SDN List"*).
- **Verified Evidence Records (`EV-01`, `EV-02`)** with clickable links to Etherscan / Snowtrace / Mempool.space.
- For **mixers**: **"Top-3 Probable Exit Wallets"** scoring table (`Δt: 18m (+35)`, `Exact Gas Price (+40)`, `FIFO #1 (+15)` → `score 90/100`).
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
      - `Skeptic / Verifier Agent` — stress-tests hypotheses for false positives (e.g., CEX hot-wallet mixing collisions) and calibrates heuristic scores.
    - *Zero-rewrite readiness:* All state already lives in the shared **`EvidenceGraph` (SQLite WAL)** rather than a single agent's chat history. Simply include `actor_id` on every SSE event and `GraphPatch` from Day 1 (`"lead_agent"` in v1; specialist IDs in v2).
- **Local Data & Speed Layer:** **`SQLite` (WAL mode)** — 3 tables in one file:
  1. `attribution_tags` — pre-loaded **GraphSense TagPacks (YAML) + OFAC SDN + Etherscan Labels** (`<1ms` indexed lookup).
  2. `api_cache` — transparent read-through cache for all RPC/explorer calls (bulletproof against rate limits and venue Wi-Fi).
  3. `cases` — persisted `EvidenceGraph` JSON, agent logs, investigator pins.
- **Observability / Chain of Custody:** **`Langfuse`** Python SDK (`@observe()` wrapping every agent turn and tool call).

---

### 2. Evidence, Limits of Inference & Runtime Guardrail Switches (`RuntimePolicy`)

Python preserves direction, transaction hash, movement position and integer amounts in wei or satoshis. Every tracing edge retains its underlying transfer.

- `ObservedFact` records a confirmed inbound transfer with a verified zero opening balance.
- `Hypothesis` marks positive balances as `mixed_funds` and missing balances as `unknown_balance`. Later transactions require a same-block activity check. Internal calls need exact pre-credit state.
- `Attribution` requires a dated source. A transfer alone cannot establish ownership.
- `VerifiedSwap` requires both matched legs and the specific BTC output.

#### Why Guardrails Are Hot-Togglable (Hybrid-First Architecture)
The current `backend/harness/verifier.py` implements `strict` mode: the model selects only `case_id`, `ev_id` and `kind`, and **a single wrong ID breaks the entire dossier**. Similarly, rigid deterministic parsers can deadlock the agent on unfamiliar DeFi contracts or bridges where a frontier LLM reasons cleanly.

Therefore, **`hybrid` is the primary architecture mode**, and every guardrail sits behind a central `RuntimePolicy` (`backend/config/runtime_policy.py`) switchable in 1 click via `.env`, `PATCH /api/runtime-policy`, or a hidden Dev Panel (`Cmd+Shift+D` / `?debug=1`):

| Switch (`RuntimePolicy`) | Default | Alternatives | Behavior |
| :--- | :--- | :--- | :--- |
| **Graph Engine** (`graph_engine_mode`) | **`hybrid`** | `deterministic`, `llm_direct` | `hybrid` keeps deterministic tools **and** lets the LLM mutate the graph directly (`upsert_node`, `upsert_edge`, `annotate_node`); `deterministic` restricts writes to Python; `llm_direct` bypasses deterministic reasoning middleware. |
| **Citation Verifier** (`citation_verifier_mode`) | **`soft`** | `strict`, `off` | `soft` hydrates valid `[EV-XX]` records and attaches non-blocking warnings to mismatches without failing the dossier; `strict` fails closed on any invalid ID (current `verifier.py`); `off` passes raw LLM output through. |
| **Auto Pruning** (`auto_pruning`) | **`on`** | `off` | Halts expansion on verified CEX/DEX sinks; `off` lets the agent inspect past high-volume sinks. |
| **Reasoning Validation** (`reasoning_validation`) | **`advisory`** | `blocking`, `off` | `advisory` emits structured Python warnings without blocking the agent; `blocking` rejects invalid steps; `off` bypasses validation. |

#### 4 Core Guardrail Principles
1. **Direct LLM Graph Writes:** In `hybrid` and `llm_direct`, the LLM can directly create/edit graph nodes, edges, and annotations without being blocked by hardcoded parsers.
2. **Non-Blocking Python Warnings:** Under default modes (`soft` + `advisory`), Python surfaces errors and mismatches as warnings without halting the agent loop or breaking the dossier.
3. **Hot-Toggle Without Context Loss:** Any middleware layer can be toggled on the fly via API or Dev Panel without resetting active investigation state, graph, or KV-cache (tool definitions remain registered; only runtime enforcement switches).
4. **Preserve Provenance & Verification Status:** Every node, edge, hypothesis, and citation retains:
   - `provenance`: `"deterministic_engine"` | `"llm_direct"` | `"human_steer"`
   - `verification_status`: `"verified"` | `"advisory_warning"` | `"unverified"` | `"bypassed"`
   - `warnings`: list of non-blocking Python warnings (if any).

> **Empirical Validation:** We build these switches into the architecture now and use **ablation runs in `evals/run_evals.py`** on real cases to prove which guardrails justify their existence. Display heuristic ranks as `score 90/100`. Deferred allocation details are in the [README](../../README.md#known-limitations).

---

### 3. Agent Harness State Machine

Each investigation executes as an async loop over a **Frontier Priority Queue**:
1. **`INTAKE`**: Parse input (regex detects `tx_hash`, `EVM`, `BTC`, or Grok extracts entities from prose).
2. **`SEED_INGEST`**: Fetch initial tx/wallet, run `lookup_attribution()`, stream initial node via SSE (`event: graph_patch`).
3. **`PLAN_NEXT_STEP` (Grok Fast)**: Inspect compact `active_frontier` (unexpanded non-sink nodes with taint & tags) and invoke 1+ tools.
4. **`EXECUTE_TOOLS` (Async Python + RuntimePolicy)**: Run deterministic tools and (in `hybrid` / `llm_direct`) direct LLM graph mutations → record `provenance` and `verification_status` → attach non-blocking Python warnings under `reasoning_validation="advisory"` → trigger **Auto-Sink Pruning** when `auto_pruning="on"` → push incremental SSE patches (`step_log`, `graph_patch`, `hypothesis_added`).
5. **`HUMAN_INTERRUPT_CHECK`**: Check `POST /api/cases/{id}/steer` and live `RuntimePolicy` (`PATCH /api/runtime-policy`, hot-togglable without context loss) after every step; investigator clicks immediately jump to top priority.
6. **`STOP_OR_SYNTHESIZE`**: Once all priority branches hit `CEX_OFFRAMP`, `SANCTIONED_ENTITY`, `UNRESOLVED_MIXER`, or `max_hops`, **Grok Reasoning** synthesizes findings and `Citation Verifier` runs according to policy (`soft` default — hydrates valid `[EV-xx]` and warns on mismatches without breaking the dossier; `strict` or `off` on demand).

---

### 4. Forensic Tools (10 Deterministic + Direct LLM Graph Tools in `hybrid`/`llm_direct`)

| # | Tool Name | Under-the-Hood Logic | Data Sources |
| :--- | :--- | :--- | :--- |
| 1 | `fetch_transfers(addr, chain, after_ts)` | Pulls native + token transfers post-incident, filters dust (`<$10`) | Etherscan V2 (ETH/ARB/BASE), **Routescan/AvaCloud (Avalanche C-Chain)**, Mempool.space (BTC) |
| 2 | `unpack_defi_semantics(tx_hash, chain)` | Converts raw logs/calldata into **DeFi Semantic Units** (`SWAP`, `BRIDGE_DEPOSIT`, `MIXER_DEPOSIT`, `TRANSFER`) *(AMLGuard)* | Tx receipt logs + known router ABI signatures |
| 3 | `resolve_crosschain_hop(tx_hash, chain)` | Matches outbound leg across chains (ETH ↔ BTC ↔ AVAX ↔ ARB) *(ABCTracer)* | **THORChain Midgard API**, **Wormholescan API**, **LayerZero Scan API**, LI.FI API |
| 4 | `trace_inbound` | Checks the pre-credit balance. FIFO and Haircut are deferred. | Routescan balancehistory |
| 5 | `cluster_wallets(addr, chain)` | Clusters same-actor wallets via **gas-funder link**, shared CEX deposit address, BTC Common Input Ownership | First-tx gas-funder lookup + UTXO inputs |
| 6 | `score_mixer_exits(deposit_tx, pool)` | Scans Tornado Cash pool withdrawals in `[+1m .. +48h]` and ranks candidates by `Δt`, exact gas/priority fee match, relayer match, FIFO rank, and address reuse | Pool contract logs + deterministic scorer |
| 7 | `lookup_attribution(addresses)` | Instant labeling (`Binance`, `Tornado Cash`, `OFAC`, `THORChain`, `Exploiter`) with provenance | Local SQLite: **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** |
| 8 | `osint_investigate(query_or_addr)` | Searches off-chain footprint (X/Twitter, Chainabuse, hack reports, ENS, GitHub) | **Olostep API** (or **Apify**) — sponsor credits! |
| 9 | `prune_or_tag_node(node_id, action)` | Marks node as `CEX_SINK`, `DEX_ROUTER`, `NOISE`, or `HIGH_PRIORITY` (callable by agent or human click; respects `auto_pruning`) | Local `EvidenceGraph` |
| 10 | `compile_case_dossier(case_id)` | Compiles dossier + `CEX Freeze Request` + runs `Citation Verifier` (`soft`/`strict`/`off`) + attaches Langfuse trace URL | `EvidenceGraph` + Grok Reasoning + Langfuse |
| + | `llm_mutate_graph` (`upsert_node` / `upsert_edge` / `annotate_node`) | Active in `hybrid` (default) and `llm_direct`: lets the LLM directly mutate the graph with `provenance="llm_direct"` and non-blocking `verification_status` | Local `EvidenceGraph` + `RuntimePolicy` |

---

### 5. 6-Hour Build Plan for 2 Developers (`12:00–18:00`)

- **12:00–12:45 (Contract Lock):** Freeze JSON schemas (`GraphPatch`, `EvidenceNode`, `AgentEvent`). Dev A loads SQLite (TagPacks + OFAC) & chain fetchers (ETH/AVAX/THORChain). Dev B stands up Next.js + React Flow canvas on mocked SSE stream.
- **12:45–14:30 (Core Engine + Live Canvas):** Dev A builds Grok Agent Loop + 6 core tools + live SSE. Dev B builds custom node cards, `AgentFeed`, and clickable `NodeInspector`.
- **14:30–15:30 (MVP INTEGRATION):** Wire real backend to frontend. By **15:30**, Hero Case runs live end-to-end on Grok API and streams onto the graph!
- **15:30–17:00 (Prize-Winning Polish):** Dev A adds `score_mixer_exits` + `osint_investigate` (Olostep/Apify) + **Langfuse** + `compile_case_dossier` (Freeze Request). Dev B adds **Spatial Steering** buttons + `Timeline Scrubber` + `DossierModal`.
- **17:00–17:30 (Cache Warmup & QA):** Run all 3 independent examples so SQLite read-through cache is warm (zero 429 risk during judging).
- **17:30–18:00 (Code Freeze + 3 Timed 2-Minute Demo Rehearsals).**

---

## PART 3: 3 Presentation Variants (2 Minutes, ZERO Slides)

### Variant A — Ronin on Ethereum

- `0:00–0:25` Open the [Ronin branch](../../evals/cases/native.json) and show the 500 ETH receipt and zero opening balance.
- `0:25–0:55` Follow the 5 ETH payment. Inspect its recipient and source record.
- `0:55–1:25` Show the subsequent 750 ETH deposit. The existing 32,103,411,039,000 wei triggers `mixed_funds`. Leave onward allocation unresolved.
- `1:25–2:00` Show the verifier rejecting a hypothesis promoted to fact. Open the independent ETH → BTC swap separately.

### Variant B — "ChainSnitch vs Vanilla Coding Agent" *(Tailored for SpaceXSI €1,500 Main Prize)*
- `0:00–0:25` Show a vanilla CLI coding agent choking on a 10k-tx wallet (context overflow, noisy text, missed bridge hop).
- `0:25–1:30` Switch to **ChainSnitch**: same Grok model inside our vertical harness prunes exchange sinks, collapses DeFi noise, renders the live spatial graph, and lets you steer via clicks.
- `1:30–2:00` Show `Citation Verifier` + `Langfuse Trace`: *"The future of AI agents isn't terminal prompts — it's evidence-constrained harnesses with spatial GUIs."*

### Variant C — "Live Judge Challenge" *(Killer for 1-on-1 Crypto Judges — Team1 / CCV)*
- 60s rapid run of the Hero Case + 60s: *"Give us any Ethereum or Avalanche C-Chain address right now — let's trace it live."* Proves instantaneously it's a real live multi-chain engine, not a hardcoded demo.
