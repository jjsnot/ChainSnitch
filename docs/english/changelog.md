# ChainSnitch — Detailed Changelog

> **Workflow Rule:** After every completed development or documentation stage:
> 1. Append a detailed entry to `docs/other/changelog.md` (canonical) and sync this English mirror (`docs/english/changelog.md`).
> 2. Create a clean, atomic `git commit` describing the completed stage.
>
> Entry format: date, stage title, detailed changes, key decisions/files, verification status.

---

## 2026-12-18

### Stage 7 — ChainSnitch master prompt for the six-hour hackathon
- Updated `docs/other/master_prompt.md`, `docs/english/master_prompt.md` and `docs/english/master_prompt_en.md`. Specified SQLite WAL, one Grok agent, five actions and no paid usage. Defined claim validation, accounting, failure handling, recovery, authorization and demo steps.
- Added `inputs.schema.json`, `evidence.sql`, the separate synthetic `split_control.json` and `test_contracts.py` under `docs/contracts/`. Kept the synthetic decision test separate from the public BTC → AVAX transaction.
- Passed 9 offline specification tests on Python 3.12 with jsonschema 4.25.1 and SQLite. Verified local links, system prompt parity and both English copies. No application or live Grok testing.

### Stage 6 — Free tool selection and BTC → AVAX swap verification
- Mapped 14 previous tools to five Grok actions and assessed 10 engine modules in `docs/{other,english}/tool_research.md`. Recorded conditions for free access and alternatives.
- Added selected public fields, provenance and request timings to `docs/contracts/btc_thor_avax.json`. Cross-checked the BTC output, THORChain swap and internal AVAX payout across indexers. This is a neutral example.
- Verified eight successful requests in the sample, 75 matching external links across both documents and JSON parsing. No paid services or Grok calls.

### Stage 5 — Testing Strategy, Real On-Chain Benchmarks & Commit/Changelog Workflow
- **Changes:**
  - Created full code testing and agent eval strategy (`docs/other/testing_and_evals.md` + English mirror `docs/english/testing_and_evals.md`) aligned with `docs/other/ai-agent-engineering-standard.md`.
  - Defined 3-layer `pytest` pyramid (unit tests for taint/mixer/Citation Verifier/sink pruning/KV-cache/on-chain prompt injection → offline Record-Replay fixtures → FastAPI/SSE/Steer contract tests).
  - Selected and verified 5 real public on-chain Ground-Truth benchmark cases: *Platypus Finance / Stars Arena* (Avalanche C-Chain for Team1), *THORChain Cross-Chain Exploit* (ETH ↔ BTC), *Ronin Bridge / Lazarus* (OFAC + Tornado Cash), *Euler Finance Exploiter 2* (DeFi fan-out), and *Negative Control* (Binance Hot Wallet + clean wallet).
  - Added `pass^k` reliability gates (`pass^3` all cases, `pass^5` Hero Demo Case) and 15-second pre-demo `scripts/smoke_demo.py`.
  - Added `testing_and_evals.md` as a 3rd live document card in Frame `05 Live .md Docs` on both Miro boards (`docs/other/architecture_board.html`, `docs/english/architecture_board.html`).
  - Created this changelog (`docs/other/changelog.md` + `docs/english/changelog.md`) and added mandatory per-stage commit + changelog rules to `agent.md`.
- **Verification:** Verified JS syntax on both HTML boards (`node --check` = 0); verified address formats for all benchmark cases.

### Stage 4 — Full Architecture, User ↔ Engine Flow, Miro Boards & v2 Readiness
- **Changes:**
  - Authored end-to-end UX, under-the-hood architecture, 10 deterministic forensic tools, 6-hour build plan, and 3 live demo variants (`docs/other/product_architecture_and_demo.md` & `docs/english/product_architecture_and_demo.md`).
  - Designed Zero-Hallucination `EvidenceGraph` (SQLite WAL + read-through `api_cache`), `Citation Verifier`, and `Langfuse` audit trail.
  - Added model-agnostic `LLMProvider` (Grok default + OpenAI/Claude/Gemini/OpenRouter/Ollama) and v2 readiness for pluggable external agent brains (`Codex`, `Claude Code`, `Antigravity` via MCP) and multi-agent orchestration (`actor_id` on SSE/`GraphPatch`).
  - Built minimalist single-file interactive Miro architecture boards with smooth zoom, draggable cards, and live `.md` loading in `docs/other/architecture_board.html` and `docs/english/architecture_board.html`.
  - Added `agent.md` designating `docs/other/` as the canonical source of truth.
- **Commits:** `3f64c6b`

### Stage 3 — Production AI Agent Engineering Standard
- **Changes:**
  - Added `docs/other/ai-agent-engineering-standard.md` (execution loop invariants, ACI, KV-cache, Lethal Trifecta security, observability, `pass^k` evals).
- **Commits:** `93c44ae`

### Stage 2 — Hackathon Intel, Forensics Industry Research & Strategic Playbook
- **Changes:**
  - Completed deep intel on **Grok Build Hackathon Vienna** (`luma.com/spacexai-vienna`): 6-hour build schedule, no-slides rule, dual-prize targets (€1,500 SpaceXSI + €500 Crypto Club Vienna / Team1), and sponsor advantages (Team1 = Avalanche via Routescan/AvaCloud, Vienna GraphSense TagPacks for ABC Research, Olostep/Apify, Langfuse).
  - Mapped competitors (Chainalysis Agents, TRM Ardence, Elliptic Copilot, BlockSec `trace.ai`, AMLBot, GraphSense) and core papers (`RISKTAGGER`, `AMLGuard`, `ABCTracer`, Tornado Cash heuristics).
  - Published 10-step playbook with agent prompts in `docs/other/chain_snitch_playbook.md` and `docs/english/chain_snitch_playbook.md`.
- **Commits:** `716cea5`

### Stage 1 — Repository Initialization
- **Changes:** Initialized `ChainSnitch` repository (`README.md`).
- **Commits:** `f91cffb`
