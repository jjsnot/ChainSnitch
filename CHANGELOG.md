# Changelog

## V1 — Specification and frontend contract · 2026-12-18

- **Product:** a Grok agent investigates a stolen-funds transaction, draws a live money-flow graph and writes a cited report. The investigator steers it from the graph.
- **Architecture:** one agent loop with four tools (`inspect_tx`, `explore_address`, `update_graph`, `ask_investigator`). Grok owns every decision. The backend runs tools, assigns evidence IDs, fills edge values from stored records and streams events. No runtime policy switches.
- **Contract:** `contract/types.ts` defines SSE events, graph objects, evidence and endpoints. `contract/ronin_events.json` is a 23-event example case built from real Routescan captures. Recorded real runs will live in `recordings/` and replay through the same UI.
- **Docs:** README rewritten as the product page. `docs/backend.md` specifies the loop, tool schemas, system prompt, Routescan queries, opening-balance rule, cache, storage, recordings, reference cases and tests.
- **Rules kept from earlier designs:** tool arguments are validated against their schema and errors return to Grok; fetched content is data and cannot trigger actions; THORChain swaps need a matching memo, and incident membership alone stays `unresolved`; a case is recorded only after five consecutive clean live runs.
- **Research:** the original strategy playbook from `716cea5` (English and Ukrainian) is kept in `docs/research/` with a note that its architecture is superseded.
- **Removed:** the later planning documents, architecture boards, test plan and the team engineering standard. They described earlier designs (a Python-led state machine, then runtime guardrail switches) that V1 replaces. All remain in Git history before this release.
- **Verified:** `tsc --strict` compiles the types with the example stream. A script checked event order, required fields, node references and evidence references. All local Markdown links resolve.

## Before V1

Planning on 2026-12-18 went through a strategy playbook (`716cea5`), a Python-led harness with ten deterministic tools (`3f64c6b`), a prototype with 35 offline tests and 37 recorded API responses (`90f6ee8`, `d001d8f`), hybrid runtime switches (`b9b88ad`), a return to documentation only (`1f7f813`) and an LLM-first revision (`986761e`). The recorded responses in `d001d8f` remain the source for tests and the example contract.
