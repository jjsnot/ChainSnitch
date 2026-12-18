# ChainSnitch — Agent Instructions

## Documentation Source of Truth
- **`docs/other/` (Ukrainian) is the canonical, always up-to-date source of truth** for all project documentation, architecture specs, playbooks, and interactive boards.
- **`docs/english/`** is the English mirror. Whenever updating docs in `docs/other/`, mirror the changes to `docs/english/`. If any discrepancy exists between the two folders, **`docs/other/` takes precedence**.

### Key Docs
- `docs/other/chain_snitch_playbook.md` — Hackathon intel (Grok Build Hackathon Vienna), sponsor angles, competitor landscape, academic papers, 10-step plan.
- `docs/other/product_architecture_and_demo.md` — End-to-end User UX, under-the-hood technical architecture, 10 deterministic forensic tools, 6-hour build plan, 3 demo variants.
- `docs/other/architecture_board.html` — Interactive Miro-style architecture board (English mirror at `docs/english/architecture_board.html`).
- `docs/other/testing_and_evals.md` — Code testing pyramid (`pytest` + Record-Replay), pinned Ronin, Stars Arena, Euler, THORChain and attribution controls, `pass^k` evals, and pre-demo smoke test.
- `docs/other/changelog.md` — Detailed stage-by-stage project changelog (English mirror at `docs/english/changelog.md`).
- `docs/other/ai-agent-engineering-standard.md` — Team production AI agent engineering standard (KV-cache, fail-closed validation, Lethal Trifecta, `pass^k` evals).

## Git & Changelog Workflow (Mandatory)
1. **Commit Every Stage:** Every completed milestone / stage (feature module, architecture update, test suite, bugfix batch) MUST be committed as a clean, atomic `git commit` with a descriptive message. Do not batch multiple unrelated stages into one giant commit.
2. **Maintain Detailed Changelog:** Before committing each stage, append a detailed entry (what changed, key engineering decisions, files touched, verification results) to `docs/other/changelog.md` and mirror it in `docs/english/changelog.md`.

## Core Architectural Rules
1. **Evidence Graph:** Only Python creates evidence. The model selects case-scoped evidence IDs and kinds. Render from typed records only. Separate observations, dated attributions, hypotheses and verified swaps. Store native amounts as integer wei or satoshis. Classify positive pre-credit balances as `mixed_funds` and unavailable balances as `unknown_balance`. Use ordinal scores out of 100. See README for the limits of these rules.
2. **Model-Agnostic LLM Layer (Grok Default):** Use `Grok API` (`Fast` + `Reasoning` tiers) as the default for hackathon demo and testing, behind a unified `LLMProvider` interface (`backend/harness/providers.py`) supporting any API model (OpenAI, Anthropic, Gemini, OpenRouter, Ollama).
3. **v2-Ready Pluggable Brain & Multi-Agent:**
   - Keep `backend/forensics/`, `EvidenceGraph`, and `Citation Verifier` strictly decoupled from the LLM loop behind `AgentBrain` (`backend/harness/base.py`) so external coding agents (**Codex, Claude Code, Antigravity, Grok Build**) can later plug in as the main orchestrator via a thin MCP server (`backend/mcp_server.py`).
   - Include `actor_id` on every SSE event and `GraphPatch` from Day 1 (`"lead_agent"` in v1) so parallel specialist sub-agents (`ChainTracer`, `BridgeMixer`, `OSINT`, `Skeptic`) slot in without rewriting backend or frontend.
4. **Sponsor & Domain Guardrails:**
   - **Avalanche C-Chain (Team1):** Etherscan V2 free tier excludes Avalanche (`43114`) — use free **Routescan (Snowtrace API)** or **AvaCloud Data API**.
   - **Attribution (Vienna / ABC Research):** Load open **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** into local SQLite (`<1ms` lookup).
   - **OSINT & Audit:** Wire **Olostep/Apify** for off-chain OSINT and **Langfuse** `@observe()` for forensic audit trails.
   - **Demo Resilience:** Use a SQLite read-through cache (`api_cache`) for all RPC/explorer calls to prevent rate-limit or Wi-Fi failures during live judging.
