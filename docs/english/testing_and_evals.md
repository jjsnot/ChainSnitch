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
| Direct writes | In all nine combinations Grok can add a link before any lookup and revise it later. The source record stays intact. |
| `REASONING_ENGINE` | For an unsupported claim about onward allocation of the 750 ETH, `advisory` warns, `enforced` preserves the hypothesis and prevents reporting it as fact, and `off` never calls the checker. |
| `CITATION_VERIFIER` | For EV-01, EV-02 and EV-3 instead of EV-03, `soft` flags only the third reference. `strict` pauses export until corrected. `off` skips the check. The draft and graph remain available. |
| Branch decisions | An exchange label alone never stops traversal. Exercise both Grok decisions, continuing and pruning with a reason. Grok can reopen the branch after a new investigator request. |
| Loop and context | Stop on duplicate calls without progress or a budget limit. Preserve partial results and errors. Compare prompt and tool definitions byte for byte at steps 1 and 10. |

## Proposed interface

- `POST /api/cases` returns a case ID. `GET /api/cases/{id}/stream` emits `step_log`, `graph_patch` and `hypothesis_added`. Every event and GraphPatch carries `actor_id` (`lead_agent` in v1), `provenance` and `verification_status`. Encode integer amounts as decimal strings in JSON.
- `POST /api/cases/{id}/steer` delivers investigator input to Grok before its next decision.
- `PATCH /api/runtime-policy` accepts `case_id` and one or both fields in the [switch table](product_architecture_and_demo.md#two-independent-switches). Change each separately mid-case. Preserve the other setting, graph and history. Reject unknown fields or values without applying changes. A second case must remain untouched.
- `GET /api/cases/{id}/dossier` exports Markdown or JSON. With citation checks enabled, match `case_id`, `ev_id` and `kind`. Another case’s records remain inaccessible with both checks off.

## Live evaluation · `pass^k`

Require five consecutive passes for Ronin and three for each other enabled case. Check the expected graph, report and actions within 12 steps and 45 seconds. Fail on invented facts, unmarked claims or repeated calls without progress. Record a redacted trace per run. Separate retrieval failures, reasoning errors and false blocks.

On identical inputs, start with `off / soft` and vary one setting at a time. Compare accuracy, false blocks, latency and cost. Grade the result independently of the active checks.

Before judging, check Grok, the selected data sources, SQLite labels and cache, trace capture, SSE, steering and export. Offline playback needs recorded model decisions as well as cached responses.
