# ChainSnitch

**An evidence-verified AI crypto-forensics agent for Avalanche C-Chain, Ethereum, and cross-chain Bitcoin flows.**

Paste a transaction hash or wallet address. A hybrid **Grok 4.7 (`xai-sdk`)** investigator traces stolen funds across outer transfers, internal contract calls, ERC-20 logs, DEX swaps, and cross-chain bridges, enriches leads with live web & X (Twitter) intelligence, streams a live interactive money-flow graph over SSE, and compiles a **zero-hallucination forensic report + CEX / Law Enforcement freeze-request dossier** where every claim is cryptographically grounded in raw API evidence.

> **Verified Build Snapshot:** Python 3.12 / FastAPI backend · native **Avalanche C-Chain (`43114`)** + Ethereum (`1`) + Bitcoin cross-chain support · hybrid `xai-sdk` (`grok-4.7`) agent with **3 native server tools + 8 client forensic tools** · **1,277+ sourced public attributions** (OFAC SDN, Etherscan, Snowtrace, and open **GraphSense TagPack YAML**) · zero-dependency `tsc --strict` TypeScript / ES Modules interactive graph UI · **3 live-verified Grok 4.7 recordings** (`37/37` valid citations, `0` hallucinated) · **62 Python + 9 frontend passing tests** over **37 SHA-256-pinned mainnet captures**.

---

## Executive Overview (Architecture & Evaluation Map)

| Pillar | What ChainSnitch Ships & Proves in Code | Key Artifacts |
|---|---|---|
| **Technical Implementation** | Production-grade async FastAPI + Pydantic v2 backend mirroring `contract/types.ts` 1:1; SHA-256 read-through cache with bounded concurrency (`Semaphore(4)`) and 429/5xx backoff; strict arbitrary-precision integer base units (`wei`/`sat`); append-only JSONL event sourcing with `Last-Event-ID` SSE reconnection; zero-dependency strict-TS interactive SVG/HTML canvas UI; 71 automated tests. | [`backend/api/app.py`](backend/api/app.py), [`contract/types.ts`](contract/types.ts), [`backend/forensics/cache.py`](backend/forensics/cache.py), [`backend/harness/store.py`](backend/harness/store.py), [`frontend/web/graph.js`](frontend/web/graph.js), [`tests/`](tests/) |
| **Avalanche Integration** | First-class native **Avalanche C-Chain (`chainId: 43114`)** support across the entire contract, backend, attribution store, CLI, and UI. Solves Etherscan V2's free-tier exclusion of Avalanche via **Routescan (Snowtrace API)**; decodes Avalanche internal calls, `WAVAX`/`USDC` ERC-20 logs, and V2/V3 DEX swaps; includes Avalanche GraphSense TagPack entries and a live-verified **Stars Arena 266,103.97 AVAX exploit** trace & 1-click preset. | [`backend/forensics/routescan.py`](backend/forensics/routescan.py), [`backend/forensics/events.py`](backend/forensics/events.py), [`backend/data/tagpack_vienna.yaml`](backend/data/tagpack_vienna.yaml), [`recordings/stars_arena.json`](recordings/stars_arena.json), [`tests/fixtures/stars.json`](tests/fixtures/stars.json) |
| **AI Agent Functionality** | Single transparent hybrid agent loop powered by official **`xai-sdk` (`grok-4.7`)** combining server-side `web_search`, `x_search`, and `code_execution` with **8 schema-validated forensic tools** (`inspect_tx`, `explore_address`, `follow_best_branch`, `audit_trace`, `check_thorchain_swap`, `web_search`, `update_graph`, `ask_investigator`), autonomous branch prioritization, automatic self-repair coverage pass, live human-in-the-loop spatial steering, loop detection, and hard step/time/token caps. | [`backend/harness/agent.py`](backend/harness/agent.py), [`backend/harness/grok_client.py`](backend/harness/grok_client.py), [`backend/harness/tools.py`](backend/harness/tools.py), [`backend/harness/audit.py`](backend/harness/audit.py), [`backend/harness/prompt.py`](backend/harness/prompt.py) |
| **Real-World Problem Solving** | Open-source, self-hostable alternative to USD 50k–250k+/yr closed forensics SaaS (Chainalysis / TRM / Elliptic). Traces real exploits (Stars Arena on Avalanche, Ronin Bridge on Ethereum, THORChain ETH→BTC swaps) in under 60 seconds, surfaces OFAC/exchange/bridge attributions with explicit provenance, and exports an actionable **Forensic Dossier + CEX / Law Enforcement Asset Preservation Freeze Request** (`GET /api/cases/{id}/dossier`). | [`backend/harness/verifier.py`](backend/harness/verifier.py), [`backend/forensics/swaps.py`](backend/forensics/swaps.py), [`backend/forensics/labels.py`](backend/forensics/labels.py), [`backend/data/labels.json`](backend/data/labels.json) |
| **Innovation** | **Zero-Hallucination Evidence-Hydrated Graph** (the LLM cannot write hashes, addresses, or amounts into verified edges); **Epistemic Opening-Balance Proof Engine** separating verified isolated `ObservedFact` (`0 wei` prior balance) from `mixed_funds` / `unknown_balance` `Hypothesis` edges; **Predicate-Compiled Report Verifier** rendering verified facts, clickable explorer links, and per-node flow balances in 9 languages; **Live Spatial Steering** directly on the canvas. | [`backend/forensics/evidence.py`](backend/forensics/evidence.py), [`backend/harness/verifier.py`](backend/harness/verifier.py), [`backend/harness/report_text.py`](backend/harness/report_text.py), [`frontend/web/workspace.js`](frontend/web/workspace.js) |

---

## 1. Real-World Problem & Why Existing Tools Fail

Billions of dollars in crypto assets are drained every year across EVM ecosystems like **Avalanche C-Chain** and **Ethereum**, then rapidly obfuscated through internal contract calls, multi-hop peeling chains, mixed wallets, DEX swaps, and cross-chain liquidity bridges (e.g., ETH → BTC via THORChain).

Today, incident responders, DeFi protocols, victims, and public-sector investigators face a broken binary choice:

| Approach | Critical Failure Mode | How **ChainSnitch** Solves It |
|---|---|---|
| **Enterprise Forensics SaaS** *(Chainalysis, TRM Labs, Elliptic)* | USD 50k–250k+/yr closed black-box cloud platforms; opaque attribution heuristics; unacceptable data sovereignty risk for independent researchers and European agencies. | **Open, self-hostable, auditable** Python + TypeScript workbench built on open **GraphSense TagPack YAML** provenance and raw SHA-256-hashed API snapshots. |
| **Generic LLM / CLI Coding Agents** *(wrapping an explorer API)* | Hallucinate transaction hashes and wei amounts; drown context windows in raw explorer JSON; invent unsupported taint assumptions; trap branching multi-chain trails inside linear terminal chat; vulnerable to prompt injection from malicious token symbols or web pages. | **Architecturally zero-hallucination evidence hydration**, deterministic multi-stream pagination, formal `fact` vs. `hypothesis` opening-balance proofs, **live spatial graph steering**, predicate-compiled reports, and strict untrusted-data isolation. |
| **Static One-Click Tracers** | Break on ambiguous forks (mixers, high-volume pools, internal contract drains) with no way to redirect traversal mid-run. | **Interactive Human-in-the-Loop Harness:** watch the graph grow live over SSE, answer agent questions via quick-reply buttons, or right-click any node to **Deep Dive**, **Prune**, or **Pin** in real time. |

---

## 2. Native Avalanche C-Chain Integration (`chainId: 43114`)

Avalanche C-Chain is a first-class network across every layer of ChainSnitch—from the wire contract and deterministic indexer to attribution tagpacks, live UI, and verified exploit benchmarks.

### Engineering for Real Avalanche Infrastructure Constraints
- **Keyless Avalanche Mainnet Indexing via Routescan (Snowtrace API):** Etherscan API V2 excludes Avalanche C-Chain (`chainid=43114`) from its free tier. ChainSnitch integrates directly with **Routescan's public Avalanche C-Chain Etherscan-compatible endpoint** (`https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api`), fetching outer transactions (`eth_getTransactionByHash`), receipts (`eth_getTransactionReceipt`), internal EVM call traces (`txlistinternal`), ERC-20 transfers (`tokentx`), and historical block-level state (`balancehistory` at `block - 1`) with zero paid API-key friction.
- **End-to-End `43114` Contract & UI Support:** `EvmChainId = 1 | 43114` is typed across [`contract/types.ts`](contract/types.ts), [`backend/models.py`](backend/models.py), [`backend/forensics/evidence.py`](backend/forensics/evidence.py) (`ASSET_BY_CHAIN[43114] = "AVAX"`), [`backend/harness/tools.py`](backend/harness/tools.py), the CLI (`--chain 43114` in [`backend/scripts/run_case.py`](backend/scripts/run_case.py)), and the UI network picker & graph badges (`AVAX` + clickable `https://snowtrace.io/tx/...` explorer links in [`backend/harness/verifier.py`](backend/harness/verifier.py) and [`frontend/web/new-case.html`](frontend/web/new-case.html)).
- **Avalanche Token & DeFi Receipt Decoding ([`backend/forensics/events.py`](backend/forensics/events.py)):** Ships canonical Avalanche C-Chain token metadata for **`WAVAX`** (`0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7`, 18 decimals) and native Avalanche **`USDC`** (`0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e`, 6 decimals), decodes ERC-20 `Transfer` logs directly from successful receipts (ignoring 4-topic ERC-721 logs), and matches Uniswap V2-compatible and V3-compatible DEX `Swap` logs against exact receipt token legs.
- **Avalanche GraphSense TagPack Attribution ([`backend/data/tagpack_vienna.yaml`](backend/data/tagpack_vienna.yaml)):** Native `currency: AVAX` → `43114` YAML loader in [`backend/forensics/labels.py`](backend/forensics/labels.py) with Snowtrace provenance URLs for real Avalanche entities (`Stars Arena Contract` `0xa481b139a1a654ca19d2074f174f17d7534e8cec` and `Stars Arena Exploiter` `0xa2ebf3fcd757e9be1e58b643b6b5077d11b4ad7a`).

### Flagship Live-Verified Avalanche Case: Stars Arena Exploit (`stars-arena-avax`)
Built directly into `GET /api/presets`, recorded live with Grok 4.7 in [`recordings/stars_arena.json`](recordings/stars_arena.json), and regression-tested offline against SHA-256-pinned Avalanche fixtures ([`tests/fixtures/stars_tx.json`](tests/fixtures/stars_tx.json), [`stars_receipt.json`](tests/fixtures/stars_receipt.json), [`stars.json`](tests/fixtures/stars.json)):

1. **Seed Transaction (Block `36136406`, `2023-10-07T05:23:35Z`):** [`0x4f37ffec…fe17ac5`](https://snowtrace.io/tx/0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5) — `Stars Arena Exploiter` sends **`1 AVAX`** outer call to `0x7f28…c7ac` (verified `0 wei` opening balance → solid `fact` edge `[EV-01]`).
2. **Complete Internal Reentrancy Unpacking (`EV-02`–`EV-12`):** Decodes all **11 internal AVAX movements** without double-counting gross value: `1 AVAX` forwarded through helper contract `0xdd9a…63ea` into `Stars Arena Contract`, triggering reentrant drains (`246,899.6712 AVAX` + `19,203.30776 AVAX` + fee payouts) and returning **`266,103.97278 AVAX`** gross back to the exploiter (`EV-12`, transparently classified `unknown_balance` hypothesis because pre-credit internal state is unindexed).
3. **Autonomous Post-Exploit Follow-Through (`EV-13`–`EV-18`):** Without human prompting, Grok explores the exploiter's outbound Avalanche history and uncovers the same-day relocation of **`266,000 AVAX`** in [`0x8f5b2e88…0ef9fb1`](https://snowtrace.io/tx/0x8f5b2e8869260d6854ce4c93f58dfcbf6e8fb18b96c3e76db1eeb6dce0ef9fb1) (block `36149820`) to fresh address `0xef60…2978` (verified `0 wei` opening balance → solid `fact` edge `[EV-13]`), plus subsequent 2023–2025 residual transfers (`EV-14`–`EV-18`).
4. **Live OSINT Correlation (`EV-19`–`EV-22`):** Pulls CertiK, SlowMist, and Triathon incident write-ups while strictly separating unverified off-chain bounty-recovery claims from on-chain facts.
5. **Measured Output:** `6` nodes · `13` edges · `23` immutable evidence records · **`22/22` verified citations (`0` hallucinated)** · completed in `56.4s` across `3` steps.

---

## 3. Hybrid AI Agent Architecture & Capabilities

```mermaid
flowchart LR
    UI["Zero-Dependency Strict-TS UI\n(Agent Log · Interactive SVG Graph · Evidence Inspector)"]
    API["FastAPI Server\n(11 REST/SSE Endpoints · Per-Case X-XAI-Key)"]
    Loop["Single Transparent Agent Loop\n(Seed Ingest · Guardrails · Self-Repair Coverage Pass)"]
    Grok["Grok 4.7 via Official xai-sdk\n(Responses API + Native web_search · x_search · code_execution)"]
    Tools["8 Validated Forensic Tools\ninspect_tx · explore_address · follow_best_branch · audit_trace\ncheck_thorchain_swap · web_search · update_graph · ask_investigator"]
    Chain["Public Multi-Chain Clients\nRoutescan (Avalanche 43114 & ETH 1) · Midgard · Mempool.space · Olostep\n(SHA-256 Read-Through Cache · Semaphore(4) · 429 Backoff)"]
    Labels[("Read-Only Attribution Store\n1,277+ OFAC · Etherscan · Snowtrace · GraphSense TagPack YAML")]
    Store[("CaseStore + Append-Only JSONL\nImmutable EV-xx Registry · Flow Reconciliation · Verifier")]

    UI -- "POST /cases, /steer · GET /dossier" --> API
    API -- "SSE (id: seq, Last-Event-ID)" --> UI
    API --> Loop
    Loop <-- "xai-sdk (or OpenAI-compat fallback)" --> Grok
    Loop --> Tools
    Tools --> Chain
    Tools --> Labels
    Tools --> Store
    Store --> API
```

### How the Agent Loop Operates ([`backend/harness/agent.py`](backend/harness/agent.py))
1. **Immediate Step-0 Seed Ingest:** Before Grok's first turn, the backend deterministically executes `inspect_tx` (for a `tx_hash` seed) or `explore_address` (for a wallet `address` seed) so verified `EV-01…` records stream to the UI within seconds.
2. **Hybrid Native + Domain Tool Calling ([`backend/harness/grok_client.py`](backend/harness/grok_client.py)):**
   - **3 Native xAI Server-Side Tools** (via official `xai-sdk` Responses API with `store_messages=True` and inline citation extraction): `web_search`, `x_search`, and sandboxed `code_execution`. Returned X posts and web URLs are automatically promoted into immutable `Evidence(kind="page")` records with `EV-xx` IDs.
   - **8 Strict Pydantic-Validated Client Forensic Tools** ([`backend/harness/tools.py`](backend/harness/tools.py)):

| Tool | Purpose & Deterministic Safeguards |
|---|---|
| `inspect_tx` | Fetches outer tx, verified receipt (`status == 0x1` required), internal transfers (`txlistinternal`), receipt ERC-20 `Transfer` logs, and V2/V3 DEX `Swap` events on Avalanche (`43114`) or Ethereum (`1`), enriched with opening balances, labels, and `ranked_branches`. |
| `explore_address` | Automatically paginates (up to `MAX_SCAN_PAGES=8`) across merged ascending `txlist`, `txlistinternal`, and `tokentx` streams with duplicate-ordinal preservation across page boundaries, incomplete-scan tracking, and observed per-node flow balances. |
| `follow_best_branch` | Autonomously selects and scans the highest-priority unexplored recipient from [`audit.py`](backend/harness/audit.py)'s `rank_branches()` scorer (prioritizing investigator `deep_dive` / `pinned` nodes, high-signal roles `suspect`/`bridge`/`mixer`/`exchange`, exact `Fraction` share of source asset in bps, and fresh `0 wei` wallets). |
| `audit_trace` | Runs case-wide graph integrity checks: weak seed connectivity (grey conjectures cannot connect components), missing seed edges, incomplete scans, and exact per-node/per-contract `incoming - outgoing = net` accounting. |
| `check_thorchain_swap` | Cross-verifies an Ethereum native deposit against THORChain Midgard (`/v2/actions`) and Bitcoin Mempool.space (`/api/tx/{btc_txid}`); verifies **only** on single-action `swap`/`success`, exact 1e8→1e18 amount parity, memo destination match, and confirmed single Bitcoin `vout`. |
| `web_search` | Off-chain OSINT client ([`backend/forensics/osint.py`](backend/forensics/osint.py)) backed by sponsor **Olostep** (`OLOSTEP_API_KEY`) or OpenRouter's live web plugin when native xAI tools are disabled; SHA-256 cached and tagged strictly as `off_chain` untrusted data. |
| `update_graph` | Atomically validates and applies `link`, `node`, `draw`, and `remove` graph ops, hydrates verified edges exclusively from stored `EV-xx` evidence, emits `upsert_node` before `upsert_edge`, and recovers gracefully from misplaced cross-op fields via `drop_foreign_graph_fields()`. |
| `ask_investigator` | Pauses execution (`status: "waiting"`), renders quick-reply buttons in the UI, and resumes immediately when the human responds via `POST /api/cases/{id}/steer`. |

3. **Autonomous Self-Repair Coverage Pass:** When Grok proposes finishing, [`agent.py`](backend/harness/agent.py) runs `audit(store)`. The harness automatically resumes pending scans within the case budget and requests one repair pass for missing seed edges or disconnected nodes. Any remaining coverage gaps are listed in the report.
4. **Live Spatial Human-in-the-Loop Steering:** While the agent runs, investigators can right-click or select any wallet node on the canvas for **Deep Dive**, **Prune**, or **Pin**, send free-text instructions, or click **Stop** (triggering a clean tool-free summary turn). `Prune` and `Pin` emit immediate `actor: "investigator"` graph patches while guiding Grok's next step.
5. **Production Safety & Observability:** Enforces hard limits (`MAX_STEPS=30`, `MAX_SCAN_PAGES=8`, `CASE_TIMEOUT_SECONDS=120`, `MAX_TOKENS=120000`), detects 3× repeated identical tool-call loops, tracks token/USD cost telemetry, and supports optional **Langfuse** per-step forensic audit traces.

---

## 4. Technical Innovations & Forensic Guarantees

### 1. Zero-Hallucination Evidence-Hydrated Graph ([`backend/harness/store.py`](backend/harness/store.py))
Grok **never writes** a transaction hash, wallet address, block number, timestamp, or wei amount into a verified graph edge. To draw an observed movement, the agent calls `update_graph` with `{"op": "link", "ev_id": "EV-01", "kind": "fact"}`. The backend validates that `EV-01` exists in the immutable case registry (failing atomically on unknown IDs) and copies every numeric and address field verbatim from the SHA-256-verified explorer response. Speculative links drawn via `op: "draw"` carry `ev_ids: []`, contain no amounts/hashes, and render explicitly grey.

### 2. Epistemic Opening-Balance Proof Engine ([`backend/forensics/evidence.py`](backend/forensics/evidence.py), [`routescan.py`](backend/forensics/routescan.py))
Instead of silently guessing FIFO or haircut taint allocations after funds commingle, ChainSnitch enforces strict evidentiary classes backed by `balancehistory` at `block - 1` and same-block credit-isolation checks (`txlist` + `txlistinternal`):
- **Isolated `0 wei` opening balance** (single plain outer transfer, `gasUsed == "21000"`, `input == "0x"`, zero same-block internal activity) → **`ObservedFact`** (**solid edge**).
- **Positive opening balance (`> 0 wei`)** → **`Hypothesis (mixed_funds)`** (**dashed edge**), explicitly noting why subsequent outflows may mix funds.
- **Internal transfer, ERC-20, self-transfer, or non-isolated/unavailable snapshot** → **`Hypothesis (unknown_balance)`** (**dashed edge**). The underlying movement is always preserved without pretending the pre-credit balance is zero.
- **Cross-chain THORChain swaps** → **`VerifiedSwap`** (`fact`) **only** when Midgard + memo + confirmed Mempool.space Bitcoin output match strictly; otherwise `unresolved`.

### 3. Predicate-Compiled Multilingual Report Verifier & Dossier Export ([`backend/harness/verifier.py`](backend/harness/verifier.py), [`report_text.py`](backend/harness/report_text.py))
- **No Unverified Free-Form Prose in Final Reports:** Grok emits a structured predicate plan (`lang <code>` + `transfer`/`mixed`/`unknown`/`swap`/`dex`/`source`/`follow` `[EV-xx]`). `verify_report()` validates every single predicate against the case's stored evidence (`ClaimCheck`), compiles deterministic Markdown with verified clickable explorer links (`etherscan.io`, `snowtrace.io`, `mempool.space`), observed per-node flow balances (`incoming - outgoing = net`), and localized section headings in **9 languages** (`en`, `ru`, `uk`, `de`, `fr`, `es`, `it`, `pt`, `zh`).
- **One-Click Forensic Dossier & Freeze Request (`GET /api/cases/{id}/dossier`):** Exports the verified investigation report, pinned entities, **On-Chain Evidence Ledger** with SHA-256 source digests, separated unverified internet sources, and a ready-to-review **CEX / Law Enforcement Asset Preservation & Freeze Request** template.

### 4. Exact Integer Precision & Cryptographic Provenance
- Every native and token amount is validated as a non-negative Python `int` in base units (`wei` / `satoshis`) and transmitted as decimal strings in JSON (`contract/types.ts`) so values never lose precision above `2^53`.
- Every fetched JSON response is stored atomically in `data/cache/{sha256(url)}.json` with `fetched_at` (UTC ISO 8601) and raw body `sha256` digest exposed directly in the UI Evidence Inspector.

### 5. Prompt-Injection Security Boundary
- External data (token symbols, contract names, explorer labels, memos, web pages, X posts) is strictly quarantined as untrusted data (`sanitize_token_symbol()` strips control/markup characters and truncates symbols; `_plain()` sanitizes Markdown/citation injection; tool outputs never enter system/user instruction channels).
- Tool arguments use Pydantic `extra="forbid"` and strict hex regexes (`evm_tx_hash`, `evm_address`) preventing SSRF or URL manipulation.
- The 1,277-entry `AttributionStore` is strictly read-only at runtime; external model output can never write or overwrite entity labels.
- Per-case `X-XAI-Key` headers override `XAI_API_KEY` only in an ephemeral settings copy for that task and are never logged or persisted to disk.

### 6. Zero-Dependency Strict TypeScript Interactive Workspace ([`frontend/`](frontend/))
Built with zero frontend runtime dependencies—native ES Modules, strict TypeScript (`tsc --strict --noEmit`), a bespoke HTML/SVG pan-zoom money-trail renderer ([`frontend/web/graph.js`](frontend/web/graph.js)) with hop-depth layout and animated directional edges, three synchronized panes (**Agent Log & Steering** · **Live Money-Trail Graph** · **Evidence Inspector & Raw JSON**), an inline Markdown/PDF/Dossier report modal, and built-in **1× / 2× / Instant** replay playback.

---

## 5. Verified Benchmarks, Live Recordings & Test Coverage

### Live-Verified Grok 4.7 Benchmark Runs (`recordings/`, served via `GET /api/replays`)

| Recording | Chain(s) | Seed Tx | Live Model & Tools | Evidence & Graph | Citation Verification | Runtime |
|---|---|---|---|---|---|---|
| **[`stars_arena.json`](recordings/stars_arena.json)** *(Avalanche Flagship)* | **Avalanche C-Chain (`43114`)** | [`0x4f37…17ac5`](https://snowtrace.io/tx/0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5) | `x-ai/grok-4.7` + `inspect_tx`, `explore_address`, `web_search` | 6 nodes, 13 edges (`266,103.97 AVAX` drain + `266,000 AVAX` outflow), 23 evidence records | **`22/22` valid (`0` bad)** | `56.4s` (3 steps) |
| **[`ronin.json`](recordings/ronin.json)** | Ethereum (`1`) | [`0x4779…a0715`](https://etherscan.io/tx/0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715) | Official `xai-sdk` `grok-4.7` + native `x_search` & `web_search` | 500 ETH fact, 5 ETH fact, 750 ETH `mixed_funds` hypothesis + OFAC/Lazarus X & web OSINT, 66 evidence records | **`12/12` valid (`0` bad)** | `79.5s` (7 steps) |
| **[`thorchain_swap.json`](recordings/thorchain_swap.json)** | Ethereum (`1`) → **Bitcoin (`btc`)** | [`0xd6c5…62e3f`](https://etherscan.io/tx/0xd6c5fee6eb90e6485cf672db6e11eccaa52bad70f2c3ce11dbe7fed1b9862e3f) | Official `xai-sdk` `grok-4.7` + Midgard + Mempool.space + TagPack `THORChain Router v4` | Verified cross-chain swap `0.069 ETH` → `221,535 sat` BTC (`1975ef8a…:0`), 3 evidence records | **`3/3` valid (`0` bad)** | `22.2s` (4 steps) |

### Offline Automated Verification Suite (71 Tests Passing)
- **62 Python `pytest` tests** ([`tests/unit/`](tests/unit/), [`tests/integration/`](tests/integration/)) running in `~1.2s` against **37 SHA-256-pinned real mainnet captures** ([`tests/fixtures/manifest.json`](tests/fixtures/manifest.json)), including **3 forensic negative controls**:
  - *Euler Finance Exploiter 2* (`0x298bde…5db55`): malformed address and failed receipt (`status: 0x0`) strictly rejected.
  - *THORChain incident refund* (`0xc32f00…0bbeb`): pending refund never guessed as a cross-chain BTC swap (`unresolved`).
  - *Binance 14* (`0x28c6c0…21d60`): exchange label applies solely to that address and never fabricates customer cash-out proof.
- **9 Node contract, replay and transaction-link tests** ([`frontend/test/replay.test.ts`](frontend/test/replay.test.ts)) validating strict contract parity, `Last-Event-ID` recovery, parallel edges, and steering isolation + clean `tsc --noEmit`.

---

## 6. API Surface

All endpoints and event envelopes are strictly typed in [`contract/types.ts`](contract/types.ts) and mirrored in [`backend/models.py`](backend/models.py):

| Method & Endpoint | Description |
|---|---|
| `GET /api/health` | Service status, configured Grok model, active native tools, and loaded attribution count (`1,277`). |
| `GET /api/presets` | 1-click curated reference cases (`ronin-eth`, `stars-arena-avax`, `thorchain-eth-btc`). |
| `POST /api/cases` | Start an investigation from `chain` (`1` or `43114`) + `tx_hash` **or** `address` (+ optional per-case `X-XAI-Key`). |
| `GET /api/cases` / `GET /api/cases/{id}` | List cases or fetch/rebuild full `CaseSnapshot` from append-only JSONL storage. |
| `GET /api/cases/{id}/stream` | Live SSE stream (`id: <seq>`, `event: <type>`) with `Last-Event-ID` & `?after_seq=` zero-duplicate resume. |
| `GET /api/cases/{id}/evidence/{ev_id}` | Fetch one immutable `Evidence` record with SHA-256 digests and untouched raw API JSON. |
| `POST /api/cases/{id}/steer` | Send live human steering (`deep_dive`, `prune`, `pin`, `message`, `answer`, `stop`). |
| `GET /api/cases/{id}/dossier` | Export complete verified Markdown forensic dossier + CEX / Law Enforcement freeze-request template. |
| `GET /api/replays` / `GET /api/replays/{name}` | List and stream recorded live Grok 4.7 benchmark investigations. |

---

## 7. Quickstart & Reproducible Verification

### 1. Backend Setup & Full Test Suite
```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e ".[dev]"
cp .env.example .env           # set XAI_API_KEY (official xAI Console or OpenRouter)

# Run all 62 unit, integration, security & API tests (offline, ~1.2s)
.venv/bin/pytest -v

# Run deterministic offline Ronin branch verifier
.venv/bin/python -m evals.replay

# Start FastAPI server on http://localhost:8000 (Swagger docs at /docs)
.venv/bin/uvicorn backend.api.app:app --reload --port 8000
```

### 2. Frontend Workbench & Strict TypeScript Checks
With the backend running on port `8000`:
```bash
cd frontend
npm test                       # 9/9 contract, SSE and explorer-link tests
npm run typecheck              # tsc --noEmit (strict mode)
npm run dev                    # UI at http://127.0.0.1:3000 (/api proxied same-origin)
```
> **Zero-key instant demo:** Run `cd frontend && npm run replay` to launch the interactive UI offline against the recorded Ronin stream, or open any recorded run (`stars_arena`, `ronin`, `thorchain_swap`) directly via `/api/replays/{name}` with **1× / 2× / Instant** playback. Users can also paste their own xAI key on Screen 0 (sent per-case via `X-XAI-Key` and never saved to disk).

### 3. Live On-Chain Verification & CLI Runner
```bash
# Verify & SHA-256-cache all 3 real reference cases (Avalanche C-Chain, Ethereum, THORChain/BTC)
.venv/bin/python -m backend.scripts.run_case --warm-presets

# Run a live Grok investigation directly on Avalanche C-Chain (43114)
.venv/bin/python -m backend.scripts.run_case \
  --chain 43114 \
  --tx 0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5 \
  --goal "Trace the Stars Arena exploit drain and immediate AVAX outflows."
```

---

## 8. Repository Structure

| Path | Contents |
|---|---|
| [`backend/api/app.py`](backend/api/app.py) | FastAPI server, 11 REST/SSE routes, per-case `X-XAI-Key` isolation, 3 curated presets |
| [`backend/forensics/`](backend/forensics/) | `routescan.py` (Avalanche `43114` & ETH `1`), `events.py` (ERC-20 & V2/V3 DEX log decoding), `swaps.py` (THORChain Midgard + Mempool.space), `evidence.py`, `labels.py` (OFAC + GraphSense TagPack YAML), `osint.py` (Olostep / OpenRouter), `cache.py` (SHA-256 + 429 backoff) |
| [`backend/harness/`](backend/harness/) | `agent.py` (hybrid Grok loop + self-repair pass), `grok_client.py` (official `xai-sdk` + fallback), `tools.py` (8 Pydantic-validated forensic tools), `store.py` (evidence hydration + JSONL event log), `audit.py` (connectivity, flow accounting, branch ranking), `verifier.py` + `report_text.py` (predicate report compiler, 9 languages, dossier & freeze-request export) |
| [`backend/data/`](backend/data/) | `labels.json` + `tagpack_vienna.yaml` (1,277+ sourced Ethereum, Avalanche, and Bitcoin attributions) |
| [`contract/`](contract/) | Shared `tsc --strict` TypeScript contract (`types.ts`) and example Ronin event stream (`ronin_events.json`) |
| [`frontend/`](frontend/) | Zero-dependency ES Module & TypeScript workbench (`graph.js`, `workspace.js`, `replay-player.js`, `serve.ts`, `replay.ts`, `test/replay.test.ts`) |
| [`recordings/`](recordings/) | 3 real live-verified Grok 4.7 runs (`stars_arena.json`, `ronin.json`, `thorchain_swap.json`) |
| [`tests/`](tests/) & [`evals/`](evals/) | 62 pytest tests, 37 SHA-256-pinned mainnet captures (`tests/fixtures/`), and offline evaluator (`evals/replay.py`) |
| [`docs/backend.md`](docs/backend.md) | Complete backend specification, environment variables, tool schemas & GraphSense TagPack reference |
| [`CHANGELOG.md`](CHANGELOG.md) | Release history & verification logs |

---

## 9. Explicit Evidentiary Boundaries

Intellectual honesty is a core forensic requirement—ChainSnitch explicitly surfaces uncertainty rather than fabricating confidence:
- A `0 wei` opening balance establishes an isolated native credit at that block; it does not prove beneficial ownership or legal intent.
- No speculative FIFO or haircut allocation: once funds mix (`opening_balance > 0`), ChainSnitch marks `mixed_funds` rather than inventing an allocation ratio.
- Internal contract transfers and ERC-20 logs preserve exact direction and integer value while classifying pre-credit state as `unknown_balance` unless proven isolated.
- Observed per-node net balances (`in - out`) reflect observed movements only and exclude gas fees and unobserved activity.
- Public address labels (including CEX hot wallets) carry explicit `source` and `date` provenance and apply strictly to that address—they never alone prove a specific customer's cash-out.
