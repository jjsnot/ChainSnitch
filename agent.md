# ChainSnitch — Agent Instructions

## Scope

This repository is in the specification phase. Treat module paths, commands, endpoints and test suites as proposed designs. Keep changes documentation-only until the user explicitly requests implementation. Preserve the interactive architecture boards as documentation.

## Documentation Source of Truth
- **`docs/other/` (Ukrainian) is the canonical, always up-to-date source of truth** for all project documentation, architecture specs, playbooks, and interactive boards.
- **`docs/english/`** is the English mirror. Whenever updating docs in `docs/other/`, mirror the changes to `docs/english/`. If any discrepancy exists between the two folders, **`docs/other/` takes precedence**.

## Git & Changelog Workflow (Mandatory)
1. **Commit Every Stage:** Every completed milestone / stage (feature module, architecture update, test suite, bugfix batch) MUST be committed as a clean, atomic `git commit` with a descriptive message. Do not batch multiple unrelated stages into one giant commit.
2. **Maintain Detailed Changelog:** Before committing each stage, append a detailed entry (what changed, key engineering decisions, files touched, verification results) to `docs/other/changelog.md` and mirror it in `docs/english/changelog.md`.

## Design references

- [Product, architecture and demo](docs/other/product_architecture_and_demo.md) defines the first release. The [playbook](docs/other/chain_snitch_playbook.md) is research context. Keep the [team standard](docs/other/ai-agent-engineering-standard.md) as the general engineering reference.
- Preserve one Python loop, Grok behind a thin provider, human steering and direct graph edits. Only validated source data can establish evidence. Keep the four independent defaults `hybrid / soft / on / advisory`. Permissions, case isolation, schemas and budgets always apply.
- Use the [test plan](docs/other/testing_and_evals.md) for precise benchmark expectations, policy behavior and proposed API checks. Keep `actor_id`, provenance and verification status on SSE events and GraphPatch. Keep live evaluation separate from replay.
