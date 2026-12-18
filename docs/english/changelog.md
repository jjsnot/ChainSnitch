# ChainSnitch — Detailed Changelog

> **Workflow Rule:** After every completed development or documentation stage:
> 1. Append a detailed entry to `docs/other/changelog.md` (canonical) and sync this English mirror (`docs/english/changelog.md`).
> 2. Create a clean, atomic `git commit` describing the completed stage.
>
> Entry format: date, stage title, detailed changes, key decisions/files, verification status.

---

## 2026-12-18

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

### Stage 6 — Typed evidence and native balances · 2026-12-18
- Added immutable native movements, balance classification, ETH/BTC matching and case-scoped citation rendering in `backend/forensics` and `backend/harness/verifier.py`. Unknown opening balances stay hypotheses.
- Updated README, agent guidance, both architecture documents and boards. Deferred FIFO, Haircut and calibration. Added pytest configuration and ignores.
- Verification — 21 unit tests passed in `tests/unit/test_evidence.py`. Real capture checks follow separately.

### Stage 7 — Reproducible benchmarks and corrected demo · 2026-12-18
- Supersedes the Stage 5 verification claim. Added pinned expectations in `evals/cases`, an offline `evals.replay` entry point, 37 public responses with request URLs and SHA-256 digests in `tests/fixtures`, and integration tests. Both testing guides, playbooks, architecture specs and boards now use the Ronin branch. Updated README and agent guidance.
- Checked same-block activity before trusting later direct credits in `backend/forensics/routescan.py`. The two recipients opened at zero. A later receipt of 750 ETH is mixed. The verifier shows the opening balance. Normalized Python formatting and updated unit tests.
- Corrected Euler. Separated Stars Arena and Ronin gross transfers, a successful independent ETH/BTC swap and an unresolved THORChain incident. The Binance control tests attribution only. Platypus remains outside the active set.
- Verification — 35 offline tests on Python 3.12, Ruff, both board scripts and local Markdown links passed. Live Routescan opening balances matched replay for all three demo transfers. No live LLM or SSE evaluation.

### Stage 8 — Hybrid-First Architecture & Hot-Togglable RuntimePolicy Guardrails · 2026-12-18
- **Changes:**
  - Defined 4 hot-togglable `RuntimePolicy` switches (`backend/config/runtime_policy.py`) with hybrid-first defaults: **Graph Engine** (`hybrid` default | `deterministic`, `llm_direct`), **Citation Verifier** (`soft` default | `strict`, `off`), **Auto Pruning** (`on` default | `off`), and **Reasoning Validation** (`advisory` default | `blocking`, `off`).
  - Codified 4 core principles: (1) direct LLM graph mutations are allowed, (2) Python emits non-blocking warnings without stalling the agent or breaking the whole dossier (addressing the current `strict` behavior in `backend/harness/verifier.py`, where a single invalid ID breaks the entire dossier), (3) any guardrail layer can be toggled on the fly (`PATCH /api/runtime-policy` / hidden Dev Panel) without losing context, and (4) every item preserves `provenance` and `verification_status`.
  - Added a **Guardrail Ablation Matrix** to `docs/other/testing_and_evals.md` and `docs/english/testing_and_evals.md` so `evals/run_evals.py` empirically determines which guardrails justify their existence (`hybrid+soft+on+advisory` vs `deterministic+strict+on+blocking` vs `llm_direct+off+off+off`).
  - Updated `agent.md`, `README.md`, `docs/other/{product_architecture_and_demo,testing_and_evals,chain_snitch_playbook}.md`, `docs/english/` mirrors, and both `architecture_board.html` boards.
- **Verification:** Verified JS syntax on both HTML boards (`node --check`), ran offline test suite (`python3 -m pytest -q`), and verified local Markdown links.

### Stage 9 — Return to specification work · 2026-12-18
- At the user's request, removed the prototype under `backend/`, `tests/` and `evals/`, including API snapshots, along with its `pyproject.toml` and `.gitignore`. Preserved Git history. Results from stages 6–8 refer to the earlier revision.
- Updated README, agent.md and both language versions of the architecture and test plan. Retained the hybrid policy, interactive boards and reference cases with direct links. Documented pagination, empty Routescan results and memo validation requirements.
- Checked the repository inventory, local Markdown links and syntax of both boards. All 13 paths match the documentation inventory at `61761f5`. The 37 live reference responses matched the historical snapshots after one Mempool.space retry. This check covered data sources only. This revision contains no application.

### Stage 10 — Shared Ronin demo specification · 2026-12-18
- Compared nine ChainSnitch design decisions with George’s unchanged standard in `product_architecture_and_demo.md`. One agent has four actions. Python controls execution and evidence, Grok can add hypotheses and the investigator sets priority.
- Aligned README, agent.md and both versions of the architecture, test plan, playbook and interactive board. Removed duplicate plans and old prompts. Specified per-case switching, exact amounts in JSON and separate handling of invalid requests and citations.
- Checked 32 local links, both board scripts, the JSON example and the unchanged eight reference cases in each language. Exercised both boards in both languages in Chrome via Playwright, including card details and the document reader. Specification only. No application or live Grok runs.

### Stage 11 — Grok leads the investigation · 2026-12-18
- In the LLM-first specification Grok sets the plan, edits the graph directly and decides when to prune or reopen branches. Ownership of investigation state is the sole exception to George’s standard. Code persists state, executes calls and enforces access and limits.
- Retained two independent switches with defaults `REASONING_ENGINE=off` and `CITATION_VERIFIER=soft`. Distinguished inference checks from report export. Updated README, agent.md and both versions of the architecture, board, playbook and test plan.
- Checked 34 local links, JSON examples, board syntax and the unchanged standard and eight reference cases. Exercised both boards in both languages in Chrome via Playwright, including card details and the document reader. All nine mode combinations are planned tests. No application or live Grok runs.

### Stage 12 — UI event contract · 2026-12-18
- Added `contract/`: `types.ts` (SSE events, graph, evidence, HTTP requests), `ronin_events.json` (a full 23-event Ronin case built from real Routescan responses kept in `d001d8f`) and a `README.md` with UI rendering rules.
- Verified: `tsc --strict` compiles the types with the sample; a script checked `seq` order, required fields per event, edge references to nodes and `ev_ids` to evidence. No backend yet.
