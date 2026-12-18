# ChainSnitch — Agent Instructions

## Documentation Source of Truth
- **`docs/other/` (Ukrainian) is the canonical, always up-to-date source of truth** for all project documentation, architecture specs, playbooks, and interactive boards.
- **`docs/english/`** is the English mirror. Whenever updating docs in `docs/other/`, mirror the changes to `docs/english/`. If any discrepancy exists between the two folders, **`docs/other/` takes precedence**.

### Key Docs
- `contract/types.ts` defines the UI HTTP and SSE payloads. Keep the original `contract/ronin_events.json` replay compatible. Use `frontend/src/contract.ts` for frontend imports and projection. Internal Grok inputs and SQLite records remain under `docs/contracts/`.
- `docs/other/chain_snitch_playbook.md` — Hackathon intel (Grok Build Hackathon Vienna), sponsor angles, competitor landscape, academic papers, 10-step plan.
- `docs/other/product_architecture_and_demo.md` — End-to-end User UX, under-the-hood technical architecture, 10 deterministic forensic tools, 6-hour build plan, 3 demo variants.
- `docs/other/architecture_board.html` — Interactive Miro-style architecture board (English mirror at `docs/english/architecture_board.html`).
- `docs/other/testing_and_evals.md` — Code testing pyramid (`pytest` + Record-Replay), 5 real on-chain Ground-Truth benchmark cases, `pass^k` evals, and pre-demo smoke test.
- `docs/other/changelog.md` — Detailed stage-by-stage project changelog (English mirror at `docs/english/changelog.md`).
- `docs/other/ai-agent-engineering-standard.md` — Team production AI agent engineering standard (KV-cache, fail-closed validation, Lethal Trifecta, `pass^k` evals).

## Git & Changelog Workflow (Mandatory)
1. **Commit Every Stage:** Every completed milestone / stage (feature module, architecture update, test suite, bugfix batch) MUST be committed as a clean, atomic `git commit` with a descriptive message. Do not batch multiple unrelated stages into one giant commit.
2. **Maintain Detailed Changelog:** Before committing each stage, append a detailed entry (what changed, key engineering decisions, files touched, verification results) to `docs/other/changelog.md` and mirror it in `docs/english/changelog.md`.

## Core Architectural Rules
1. **Zero-Hallucination Evidence Graph:** Only the deterministic Python Forensics Engine may write/mutate nodes, edges, and `EvidenceRecord`s (`EV-XX`) in SQLite (`EvidenceGraph`). The LLM never writes raw hashes or amounts directly — it cites `[EV-XX]`, which `Citation Verifier` validates.
2. **Model-Agnostic LLM Layer (Grok Default):** Use `Grok API` (`Fast` + `Reasoning` tiers) as the default for hackathon demo and testing, behind a unified `LLMProvider` interface (`backend/harness/providers.py`) supporting any API model (OpenAI, Anthropic, Gemini, OpenRouter, Ollama).
3. **v2-Ready Pluggable Brain & Multi-Agent:**
   - Keep `backend/forensics/`, `EvidenceGraph`, and `Citation Verifier` strictly decoupled from the LLM loop behind `AgentBrain` (`backend/harness/base.py`) so external coding agents (**Codex, Claude Code, Antigravity, Grok Build**) can later plug in as the main orchestrator via a thin MCP server (`backend/mcp_server.py`).
   - Keep `actor_id` on every internal event and graph mutation from Day 1 (`"lead_agent"` in v1) so parallel specialist sub-agents (`ChainTracer`, `BridgeMixer`, `OSINT`, `Skeptic`) slot in without rewriting backend or frontend.
4. **Sponsor & Domain Guardrails:**
   - **Avalanche C-Chain (Team1):** Etherscan V2 free tier excludes Avalanche (`43114`) — use free **Routescan (Snowtrace API)** or **AvaCloud Data API**.
   - **Attribution (Vienna / ABC Research):** Load open **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** into local SQLite (`<1ms` lookup).
   - **OSINT & Audit:** Wire **Olostep/Apify** for off-chain OSINT and **Langfuse** `@observe()` for forensic audit trails.
   - **Demo Resilience:** Use a SQLite read-through cache (`api_cache`) for all RPC/explorer calls to prevent rate-limit or Wi-Fi failures during live judging.
