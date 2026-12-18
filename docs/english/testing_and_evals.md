# ChainSnitch — test plan

## Reference cases

This repository holds the specification. These are expected results for future tests. Record each response with its source, capture time and SHA-256 digest for replay.

| Scenario | Required outcome |
|---|---|
| Hero · Ronin, Ethereum | [500 ETH](https://etherscan.io/tx/0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715) and the next [5 ETH](https://etherscan.io/tx/0xc8330a1f61a513ae7d0e0fe825bf4d1ca50dcd1b3d6805e16a340696ff096f1c) reach recipients with zero opening balances. Two `ObservedFact` edges. |
| Repeated deposit | The first recipient held 32,103,411,039,000 wei before receiving [750 ETH](https://etherscan.io/tx/0xb4a10ba6d65564b7c16301c160d6cc20c302930372bbc7b6ae8b6c7c00e6329b). Expect `Hypothesis(mixed_funds)`. |
| [Stars Arena](https://www.certik.com/blog/stars-arena-incident-analysis) · Avalanche | Contract creation carries 1 AVAX. Of [11](https://snowtrace.io/tx/0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5) internal rows the last returns 266,103.97278 AVAX gross to the initiator. |
| [Ronin Bridge](https://etherscan.io/tx/0xc28fad5e8d5e0ce6a2eaf67b6687be5d58113e16be590824d6cfa1a94467d0b7) | Two successive movements of 173,600 ETH. The final recipient receives 173,600 ETH. |
| [Euler Finance Exploiter 2](https://etherscan.io/tx/0x298bde3f9e53f7a5d870f7f5d56ee2f5e41fa25e6eb5e74611ac97025405db55) | Recipient `0xb66cd966670d962c227b3eaba30a872dbfb995db` receives 88752697459828535340019 wei. The old malformed input is a rejection test. |
| Independent THORChain swap | [0.069 ETH](https://etherscan.io/tx/0xd6c5fee6eb90e6485cf672db6e11eccaa52bad70f2c3ce11dbe7fed1b9862e3f) → [221,535 sat](https://mempool.space/tx/1975ef8a785cc162f451a638f834db43f5f0c67aaa5b3b1b728bdfc9fd5c26c6) at confirmed output 0. No incident attribution. |
| [THORChain incident](https://blog.thorchain.org/thorchain-exploit-report-2) | One pending [refund](https://etherscan.io/tx/0xc32f009798e156ae01a1cdae46697a5ddeb0134391982790ef8cae0b1ac0bbeb) and otherwise empty results. Require `unresolved`. Shared incident membership cannot establish a swap. |
| [Binance 14](https://etherscan.io/address/0x28c6c06298d514db089934071355e5743bf21d60) | A dated label applies only to the named address. Reject a cash-out claim or reuse on another wallet. |

Check the opening balance before credit. Later positions require a single plain transfer and no indexed internal activity for the recipient in the block. Internal movements retain direction and value while their tracing edges carry `unknown_balance`. An unlabelled wallet has unknown ownership.

## Planned checks

The requirements below are future work. Replay does not count towards `pass^k`. See [README](../../README.md#known-limitations) for allocation limits.

- Test integer wei/sat amounts, altered direction or value, cross-case references, incorrect types and empty reports.
- Start with only the 500 ETH transaction hash. For the first recipient, query blocks 14472042–14474042 in ascending order with 25 rows per page. Page two must reveal the 750 ETH deposit back to that recipient.
- Distinguish an empty Routescan `No transactions found` response from errors and rate limits. An empty internal list must preserve the outer transfer.
- Check the THORChain memo operation, target asset and destination address. Keep unknown formats unresolved.

## One case from input to report

Use the [architecture](product_architecture_and_demo.md) defaults unless the check says otherwise. Replay recorded responses offline before testing live Grok.

| Check | Expected result |
|---|---|
| Invalid input or external instruction | Reject a malformed hash before any request. A token name or OSINT snippet cannot authorize an action, set a risk label or supply raw SQL or URLs. |
| Direct edit of EV-03 | In `hybrid` and `llm_direct`, save the proposed link with its actual origin. Preserve the observed amount, prior balance and hypothesis type. In `deterministic`, reject the edit. |
| EV-01, EV-02 and mistyped EV-3 | `soft` keeps the first two and flags the third. `strict` rejects the report. `off` marks the draft bypassed. Never fetch another case’s evidence, even with checks off. |
| Disputed inference | `advisory` warns, `blocking` rejects the step, `off` bypasses reasoning checks. No setting promotes an unsupported claim. |
| Exchange label | Prune a confirmed exchange wallet only with automatic pruning on. Volume alone cannot establish identity. Future mixer rankings need negative controls and abstention. Use `score 90/100`. |
| Loop and context | Stop on duplicate calls without progress or a budget limit. Preserve partial results and errors. Compare prompt and tool definitions byte for byte at steps 1 and 10. |

## Proposed interface

- `POST /api/cases` returns a case ID. `GET /api/cases/{id}/stream` emits `step_log`, `graph_patch` and `hypothesis_added`. Every event and GraphPatch carries `actor_id` (`lead_agent` in v1), `provenance` and `verification_status`. Encode integer amounts as decimal strings in JSON.
- `POST /api/cases/{id}/steer` gives the investigator priority on the next step. `PATCH /api/runtime-policy` requires `case_id` and only the changed fields (`graph_engine_mode`, `citation_verifier_mode`, `auto_pruning`, `reasoning_validation`). Check that the current case retains its history and a second case remains unchanged.
- `GET /api/cases/{id}/dossier` returns Markdown or JSON using the active citation mode. Compare its amounts and links with the inspector.

## Live evaluation · `pass^k`

Require five consecutive passes for Ronin and three for each other enabled case. Check the expected graph, report and actions within 12 steps and 45 seconds. Fail on invented facts, unmarked claims or repeated calls without progress. Record a redacted trace per run. Separate retrieval failures, reasoning errors and false blocks.

Compare the default profile with `deterministic / strict / on / blocking` and `llm_direct / off / off / off` on identical inputs. Change one switch at a time to isolate an effect. Compare completion, accuracy, warnings, steps, latency and cost.

Before judging, check Grok, the selected data sources, SQLite labels and cache, trace capture, SSE, steering and export. Offline playback needs recorded model decisions as well as cached responses.
