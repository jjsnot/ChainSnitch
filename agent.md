# ChainSnitch — Agent Instructions

## Scope

This repository is in the specification phase. Treat module paths, commands, endpoints and test suites as proposed designs. Keep changes documentation-only until the user explicitly requests implementation. Preserve the interactive architecture boards as documentation.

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
1. **Hybrid-First Evidence Graph & Runtime Policy (`backend/config/runtime_policy.py`):**
   - Keep the deterministic Python evidence engine (`ObservedFact`, `Attribution`, `Hypothesis`, `VerifiedSwap`, integer wei/sat, `mixed_funds`, `unknown_balance`, ordinal scores `/100`), **but run guardrails behind hot-togglable runtime switches** so rigid middleware never deadlocks the agent:
     - `Graph Engine`: **`hybrid`** (default) | `deterministic` | `llm_direct`
     - `Citation Verifier`: **`soft`** (default) | `strict` | `off` (`strict` rejects a dossier with an invalid ID. `soft` resolves valid IDs and warns on invalid references.)
     - `Auto Pruning`: **`on`** (default) | `off`
     - `Reasoning Validation`: **`advisory`** (default) | `blocking` | `off`
   - **Four Mandatory Principles:**
     1. **Direct LLM Graph Writes:** In `hybrid` and `llm_direct`, the LLM may mutate the graph directly (e.g., `upsert_node`, `upsert_edge`, `annotate_node`).
     2. **Non-Blocking Python Warnings:** Python may emit structured warnings without blocking the agent loop or breaking the dossier (`advisory` / `soft`).
     3. **Hot-Toggle Without Context Loss:** Any guardrail layer can be switched on the fly (`.env`, `PATCH /api/runtime-policy`, or hidden Dev Panel) without resetting active investigation state or context.
     4. **Provenance & Verification Status:** Every node, edge, hypothesis, and citation preserves `provenance` (`deterministic_engine` | `llm_direct` | `human_steer`) and `verification_status` (`verified` | `advisory_warning` | `unverified` | `bypassed`).
   - **Empirical Validation:** Use `evals/run_evals.py` ablation runs across policy profiles to determine which guardrails actually justify their existence. See README for the limits of deterministic balance rules.
2. **Model-Agnostic LLM Layer (Grok Default):** Use `Grok API` (`Fast` + `Reasoning` tiers) as the default for hackathon demo and testing, behind a unified `LLMProvider` interface (`backend/harness/providers.py`) supporting any API model (OpenAI, Anthropic, Gemini, OpenRouter, Ollama).
3. **v2-Ready Pluggable Brain & Multi-Agent:**
   - Keep `backend/forensics/`, `EvidenceGraph`, and `Citation Verifier` strictly decoupled from the LLM loop behind `AgentBrain` (`backend/harness/base.py`) so external coding agents (**Codex, Claude Code, Antigravity, Grok Build**) can later plug in as the main orchestrator via a thin MCP server (`backend/mcp_server.py`).
   - Include `actor_id` on every SSE event and `GraphPatch` from Day 1 (`"lead_agent"` in v1) so parallel specialist sub-agents (`ChainTracer`, `BridgeMixer`, `OSINT`, `Skeptic`) slot in without rewriting backend or frontend.
4. **Sponsor & Domain Guardrails:**
   - **Avalanche C-Chain (Team1):** Etherscan V2 free tier excludes Avalanche (`43114`) — use free **Routescan (Snowtrace API)** or **AvaCloud Data API**.
   - **Attribution (Vienna / ABC Research):** Load open **GraphSense TagPacks (YAML)** + **OFAC SDN** + **Etherscan Labels** into local SQLite (`<1ms` lookup).
   - **OSINT & Audit:** Wire **Olostep/Apify** for off-chain OSINT and **Langfuse** `@observe()` for forensic audit trails.
   - **Demo Resilience:** Use a SQLite read-through cache (`api_cache`) for all RPC/explorer calls to prevent rate-limit or Wi-Fi failures during live judging.
