# ChainSnitch · Tool selection for the hackathon

**18 December 2026 · Vienna · 6 hours · out-of-pocket cost €0.** The decisions below apply only to the ChainSnitch demo.

**First choice** — follow a real BTC → THORChain → Avalanche C-Chain swap to a supported result, let Grok select and explain the next check and show a reproducible graph. The public example below is neutral. It provides no basis for alleging theft or identifying a person.

### Selection method

1. Exclude payment, automatic billing, trials requiring a card, unclear data rights and heavy infrastructure. Allow event grants only with a guaranteed zero bill.
2. Require specific evidence including chain, event position, exact quantity, finality and status. Prefer verifiable, paginated responses with documented errors.
3. Break ties by keyless access, integration effort, reproducibility and fallback coverage. A successful request establishes availability of that method at that time. There is no market-wide p95 or coverage benchmark.

**Status.** Tested means a public GET and field inspection. Documented means documentation or repository review without invoking the service. Local means no paid service dependency. Before enabling a new source, require a success fixture, failure case, pagination check and comparison on a known transaction.

## 1. Live data check

[Selected fields, URLs and timings](../contracts/btc_thor_avax.json) · [BTC input](https://mempool.space/tx/37c55a2f49deab4fcaecd647a0a3ef3433eab2371558ce4552b43593c6beec10) · [AVAX output](https://build.avax.network/explorer/mainnet/c-chain/tx/0x11f0fe7af475223cdfc64bbee6c067e10839020c1bc509409b9dda60b6680293).

| Keyless source and method | Observed on 2026-12-18 UTC | One request |
|---|---|---:|
| [Mempool](https://mempool.space/docs/api/rest) and [Blockstream Esplora](https://github.com/Blockstream/esplora/blob/master/API.md) · `GET /api/tx/{id}` | Same txid, block 980640, confirmed output 0 for 137000 sat. Output 2 for 368167 sat is outside this amount. | 61 / 508 ms |
| [Midgard](https://dev.thorchain.org/examples/tutorials.html) · `/v2/actions?txid=…` | `swap`, `success`, BTC.BTC → AVAX.AVAX. The initial ten-swap asset search took 4.786 s. Use a txid for the demo. | 107 ms |
| [THORNode](https://dev.thorchain.org/concepts/connecting-to-thorchain.html) · `/thorchain/tx/status/{id}` | BTC destination matched vout 0. Outbound matched Midgard. Both APIs use Liquify, so verify both chains. | 45 ms |
| [Avalanche Data API](https://build.avax.network/docs/api-reference/data-api) · `/v1/chains/43114/transactions/{hash}` | Block 103437632, successful router call, one internal payout of 10288555040000000000 wei to recipient. | 201 ms |
| [Routescan](https://docs.routescan.io/getting-started/get-started) · `eth_getTransactionReceipt` / `txlistinternal` | Same block and hash, success status, `TransferOut` event, matching recipient and amount. No `traceId` in this response. | 443 / 527 ms |
| [Sourcify](https://docs.sourcify.dev/blog/apiv2-lookup-endpoints/) · `/server/v2/contract/43114/{router}?fields=abi` | Returned ABI for `transferOut` and `TransferOut`. | 117 ms |

**Implementation finding.** [THORChain uses 10⁸ units](https://dev.thorchain.org/concepts/querying-thorchain.html). `1028855504 × 10¹⁰` gives the exact wei quantity, or 10.28855504 AVAX. The outer router payment, log and internal transfer describe one economic payout. Its key here is verified log 0. Two indexers agree on the block. Their underlying infrastructure may overlap.

Additional successful checks include Routescan `eth_blockNumber` for chains 1 and 43114, Avalanche address history and a [historical quote](https://coins.llama.fi/prices/historical/1797580253/coingecko:avalanche-2,coingecko:bitcoin). A query for second 1797580253 returned a snapshot at 1797580255. Display the quote time. The old `midgard.ninerealms.com` host failed DNS resolution during this check.

## 2. Disposition of all 14 original tools

One Grok gets five actions. Code, the operator or a separate check without tools handle the rest. Build five interfaces around the existing functions in §3. External APIs have no shared representation of our evidence IDs, access rules or investigation state.

| Former tool | Demo decision and reusable component | Custom logic and acceptance check |
|---|---|---|
| `chain_explore_branch` | `explore_node` · HTTPX, Avalanche, Esplora, Midgard | Expand a selected node. Retry returns the same EVs and an 80/20 split retains both branches. |
| `chain_inspect_tx` | `inspect_complex_tx` · [eth-abi](https://eth-abi.readthedocs.io/en/latest/decoding.html), Sourcify, receipt | Check emitter, block-specific ABI and net effect. An unknown contract stays unknown. |
| `forensics_run_sandbox` | Remove code execution. `score_mixer_exits` applies fixed comparisons to local data. | No shell, model-written Python, SQL or Dune. Test two equally plausible candidates. |
| `osint_search_web` | `osint_investigate` · [SQLite FTS5](https://www.sqlite.org/fts5.html) or exact index, optional free search | Derive the query from verified public fields. User text never leaves the process. |
| `case_read_state` | Prefetch a SQLite snapshot before each step, UI details on click | Scope by case, cursor and 8 KiB cap. Never reveal foreign evidence. |
| `case_record_judgment` | `update_investigation` · [Pydantic discriminated unions](https://pydantic.dev/docs/validation/latest/concepts/unions/) | Accept a hypothesis, prune request or finish request. Only the engine confirms facts. |
| `case_read_node` | Shared SQLite projection, [MultiDiGraph](https://networkx.org/documentation/stable/reference/classes/multidigraph.html) if needed | One read path with different UI and agent projections. Preserve two transfers between the same endpoints. |
| `plan_update_checklist` | SQLite task table with event-driven transitions | Restore open tasks, blockers and budgets after restart. |
| `plan_dispatch_intents` | One queue and a SQLite unique key | Different windows and anchor EVs are valid. Duplicate work is blocked. |
| `plan_control_worker` | FastAPI `POST /steer` and operator queue | Implement pause, resume, stop and focus. Test stop during an HTTP request. |
| `plan_prove_goal` | Pure Python predicates over SQLite | Match sender, recipient, asset, quantity and status. An unrelated real transfer cannot satisfy a goal. |
| `eval_get_case_bundle` | Versioned snapshot of facts | Hide private fields and untrusted text. New evidence invalidates old verdicts. |
| `eval_inspect_node` | Per-claim evidence projection | Missing details produce `incomplete`. No full journal or network access for Grok. |
| `eval_submit_verdict` | JSON from an isolated Grok call without tools, followed by code checks | Reject `APPROVE` with a blocker, negative rubric or unreviewed claim. |

## 3. Ten engine modules

### 1 · `fetch_transfers`

- **Avalanche C, tested.** [Data API](https://build.avax.network/docs/api-reference/data-api/evm-transactions/listTransactionsV2) provides address history with a subset of events. Request full details by transaction hash next. [Keyless](https://build.avax.network/docs/api-reference/data-api/rate-limits) allowance is 6,000 CU/min and 1.2M CU/day, method-dependent. Restrict to chain 43114.
- **Avalanche fallback and Ethereum.** [Routescan](https://docs.routescan.io/plans-and-limits/rate-limits) allows 2 requests/s and 10,000/day per IP without a key. Base `https://api.routescan.io/v2/network/mainnet/evm/{chainId}/etherscan/api`. Tested block-scoped history on 43114 and tip on both chains. Inspect the response body. Never invent a trace index when the source omits the call path.
- **Ethereum, documented.** [Etherscan V2](https://docs.etherscan.io/rate-limits) with a free key on eligible chains, up to 3/s and 100,000/day. Verify each method. [Internal transactions by address](https://docs.etherscan.io/api-reference/endpoint/txlistinternal) can include `traceId`. Use [JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/) for a known receipt. Address history needs an indexer.
- **Bitcoin, tested.** The two §1 providers use the Esplora format. Continue from a particular output using `/tx/{txid}/outspend/{vout}`. Page address history using a cursor and 25 confirmed transactions per page. Handle mixed inputs and unknown change. Assume no SLA.
- **Prices.** [DeFiLlama Coins](https://api-docs.defillama.com/) tested without a key. Batch by historical time and asset IDs. Check source, timestamp and age. Missing price → `null`. Omit paid MCP.

### 2 · `unpack_defi_semantics`

[web3.py](https://web3py.readthedocs.io/en/stable/web3.contract.html) + eth-abi + Sourcify. Maintain a small registry of known contracts, chains, block ranges and events. Check receipt status, proxy implementation at the block and actual asset movements. [Sourcify also serves OpenChain](https://docs.sourcify.dev/blog/recap-2025/). [Selector collisions](https://docs.sourcify.dev/blog/signatures-analysis/) preclude proof by function name alone. Missing ABI or reliable confirmation → `unknown_contract`. [Geth callTracer](https://geth.ethereum.org/docs/developers/evm-tracing/built-in-tracers) helps when a trace exists. Free debug access is not assumed. Keep [Heimdall](https://github.com/Jon-Becker/heimdall-rs) and [Tenderly](https://tenderly.co/pricing) off the critical path. Pseudocode and simulation cannot establish historical execution.

### 3 · `resolve_crosschain_hop`

**Build one complete THORChain resolver.** Use `gateway.liquify.com/chain/thorchain_midgard` and `gateway.liquify.com/chain/thorchain_api` for §1. [Liquify limit](https://dev.thorchain.org/concepts/connecting-to-thorchain.html) is 50,000/day per IP. Inspect all `actions[], in[], out[]`, fees, refunds and empty IDs. A signed outbound still requires destination verification. Keep the affected balance unresolved on either side's failure.

Recognize other protocols only through the registry. None of the following is a promised integration.

| Documented candidate | Reusable result and missing evidence |
|---|---|
| [LI.FI Status](https://docs.li.fi/api-reference/check-the-status-of-a-cross-chain-transfer) | `DONE` may include `PARTIAL`, `REFUNDED` or multiple operations. Inspect `batchStatus` and actual `receiving`. |
| [Wormhole](https://wormhole.com/docs/protocol/infrastructure/vaas/), [CCTP](https://developers.circle.com/cctp/references/technical-guide), [LayerZero](https://docs.layerzero.network/v2/developers/evm/oft/oft-patterns-extensions) | VAA by emitter/sequence, domain-scoped nonce or message GUID link messages. Prove destination execution and receipt of the asset separately. |
| [Avalanche Atomic](https://build.avax.network/docs/api-reference/data-api), [ICM](https://build.avax.network/docs/cross-chain/icm-contracts/overview) | Separate export/import UTXOs or message ID plus destination event. A C-Chain receipt is insufficient. Disable X/P/L1. |
| [BTC.b](https://support.avax.network/en/articles/6349640-where-can-i-find-support-for-the-avalanche-bitcoin-bridge), [Lombard](https://docs.lombard.finance/use/btcb) | The previous infrastructure was wound down. Historical Avalanche Bridge and current Lombard need epoch-specific rules. Section 1 uses native AVAX without BTC.b. |
| [Axelar](https://docs.axelar.dev/gmp/track-and-recover/transaction-states), [Across](https://legacy.docs.across.to/introduction/tracking-deposits), deBridge, Range | Each requires a working free source, order/deposit/message matching and execution verification. End-to-end eligibility is unverified. |

### 4 · `propagate_taint`

[TaintTrail](https://github.com/TrailBit-Labs/TaintTrail) compares Bitcoin methods via Mempool. [TaintedTX](https://github.com/tintiron/taintedtx) handles Bitcoin-like transaction tables. They can provide independent reference cases after version and license review. Neither interface conserves one source share across BTC/AVAX with different units. Choose [Fraction](https://docs.python.org/3/library/fractions.html) and a small ledger-based allocator. Use Haircut for complete inputs, FIFO only for ordered lots. Compare on 80/20 splits, merges, fees, missing balances and cycles.

### 5 · `cluster_wallets`

**Keep signals only.** Find the first visible inbound native asset transfer within available complete history. Check ordering and record the coverage boundary. Shared funding, joint BTC inputs, change and repeated deposits have alternative explanations. Represent these as hypotheses without merging owners or propagating funds. The [GraphSense](https://github.com/graphsense/graphsense-lib) web API needs Cassandra and PostgreSQL. [BlockSci](https://github.com/citp/blocksci) has been unsupported since November 2020. A SQLite query suffices for demo signals.

### 6 · `score_mixer_exits`

[Tutela](https://github.com/pareto-xyz/tutela-app) combines research heuristics, scripts, a web app and BigQuery ingestion. Its README describes a gas-price heuristic specific to the pre-EIP-1559 period. Limit the demo to deterministic comparisons of already loaded public events from one pool. Return matching observations and counterarguments without probabilities, transferred balances or identity claims. Incomplete window → `insufficient_data`. Omit network-wide search.

### 7 · `lookup_attribution`

- **Local.** Use [public GraphSense TagPacks](https://github.com/graphsense/graphsense-tagpacks), [validate the format](https://github.com/graphsense/graphsense-tagpack-tool) and import selected packs with provenance and license. [OFAC SLS](https://ofac.treasury.gov/sanctions-list-service) supplies primary SDN snapshots. Require [exact digital address matches](https://ofac.treasury.gov/faqs/594) scoped to asset and network. Distinguish list date from transfer date.
- **Documented.** [Etherscan Metadata](https://docs.etherscan.io/api-reference/endpoint/getaddresstag) requires Pro Plus. Skip it unless an independently permitted export exists. [OpenSanctions](https://www.opensanctions.org/docs/commercial/exemption/) has non-commercial conditions. Prefer SLS for SDN alone. [GoPlus](https://docs.gopluslabs.io/) provides risk signals and [Chainabuse](https://docs.chainabuse.com/docs/getting-started-2-1) limits standard keys to ten calls a month. Avoid automatic fan-out. Keep Arkham, MetaSleuth, ScamSniffer and Web3.bio disabled absent confirmed free access and tag provenance.

### 8 · `osint_investigate`

**Local first.** Index addresses and public links from the pack. The operator selects an eligible public entity for external searches. Use one preflighted adapter. [Olostep](https://www.olostep.com/frequently-asked-questions) advertises 500 free credits and 10 requests/minute. Verify entitlement to [search](https://www.olostep.com/apis/serp-api). [Apify](https://apify.com/pricing) includes $5 monthly usage. Check individual Actor and proxy charges. [Tavily](https://www.tavily.com/pricing) offers 1,000 credits/month on its free plan. Only enable with a free key and no possible overage. Exa and crt.sh are unnecessary for this scenario. [urlscan](https://docs.urlscan.io/pages/visibility) can publish submitted URLs. Disable scan submissions.

### 9 · `prune_or_tag_node`

Store branch state in SQLite and surface the reason in the UI. Separate observation, label trust and operator decision. Follow pool outputs and use activity volume only to bound expansion. An exchange label alone cannot establish a cash withdrawal. Test conflicting labels, source outage and repeated visits to a router.

### 10 · `compile_case_dossier`

Prefer local JSON and HTML with [print CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing) for PDF. One verified snapshot supplies chronology, hypotheses, limitations, sources, graph and draft request. WeasyPrint and Typst would add another renderer. Verify offline print with a long hash and Cyrillic. Allow only known explorer hosts.

## 4. Existing agents, MCP and infrastructure

| Candidate | Decision |
|---|---|
| [Etherscan MCP](https://docs.etherscan.io/build-with-ai/mcp) | 17 keyless tools per documentation. Useful for manual comparison. Direct HTTP gives control of recording and request accounting. |
| [Blockscout MCP](https://github.com/blockscout/mcp-server) | Includes `get_transaction_info` and `get_contract_abi`. Data tools require a PRO API key. Free coverage of required calls is unconfirmed. Exclude generic `direct_api_call`. |
| [Manteclaw](https://github.com/manteclaw/mcp-server-onchain-forensics) | README lists 15 free calls/day. Its chain list omits AVAX and BTC, leaving the selected route uncovered. |
| [MistTrack Skills](https://github.com/slowmist/misttrack-skills) | Open wrapper backed by a subscription or x402 payments. Exclude both. |
| [Dune Sim](https://dune.com/blog/sunsetting-sim) | Sunset on 2026-08-01. Dune SQL does not provide an equivalent synchronous address-history interface. |
| [Helius](https://www.helius.dev/blog/parsed-events-scan), [TronGrid](https://developers.tron.network/docs/api), [TonAPI](https://docs.tonapi.io/tonapi/rest-api/events) | Different execution models. Helius Enhanced Transactions is in maintenance mode. Omit these networks without verified free fixtures and accounting rules. |
| [Grok tools](https://docs.grok.com/developers/tools/function-calling), [models](https://docs.grok.com/developers/models) | Sole LLM. Confirm API entitlement for [event credits](https://luma.com/spacexai-vienna). [Billing](https://docs.grok.com/console/billing) requires a $0 invoiced limit, auto top-up disabled and event balance only. No account checks or inference calls performed. |
| [SQLite WAL](https://www.sqlite.org/wal.html), [FK](https://sqlite.org/foreignkeys.html), [FastAPI SSE](https://fastapi.tiangolo.com/tutorial/server-sent-events/), [React Flow](https://reactflow.dev/learn/layouting/layouting) | One writer, short transactions, FK checks on every connection. SSE publishes committed events. Use Dagre for a small flat graph. |
| [Langfuse Hobby](https://langfuse.com/pricing), [SDK](https://langfuse.com/docs/observability/sdk/instrumentation) | 50,000 units/month. Keep a local journal. Require opt-in for export, `capture_input=False`, `capture_output=False`, scrubbed errors and allowlisted metadata. |

## 5. Confirming the selection before judging

First replay §1 locally, then perform one cold-cache run on the same txid. Compare exact amounts, blocks and recipient. Locally simulate 429, empty `out`, reverted payment, repeated page, SSE disconnect and conflicting labels. Record per-adapter method coverage, calls, CU, latency, errors, version and date. Preserve conflicting observations and return `conflict`. Prefer completeness over speed. These application tests remain to be run.
