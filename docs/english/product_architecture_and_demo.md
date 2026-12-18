# ChainSnitch · Investigation and demo

**Specification only.** Start with one Ethereum transaction. Follow transfers on a graph, choose which branch to explore and export a report that distinguishes observations from hypotheses.

## Two minutes with Ronin

| Time | What to show |
|---|---|
| 0:00–0:25 | Start from the [500 ETH hash](testing_and_evals.md) alone. Open EV-01 to see the transfer and the recipient’s prior balance of zero. |
| 0:25–0:55 | Select that recipient and click **Deep Dive**. Follow 5 ETH to a second address with a zero balance (EV-02). |
| 0:55–1:25 | Return to the first address. It received another 750 ETH (EV-03) while holding 32,103,411,039,000 wei. The transfer is recorded. Any onward allocation remains uncertain. |
| 1:25–2:00 | Pin the two observations and the dashed `mixed_funds` hypothesis. Open the report and follow a citation back to its source. |

The Next.js workspace shows a step log on the left, a React Flow graph in the center and the selected record on the right. **Deep Dive** prioritizes a branch, **Prune** skips it and **Pin** includes it in the report. None changes the evidence.

## One case, one loop

The next branch depends on what each transfer reveals. Ask Grok to choose where to look. Let Python handle every fixed step, including pagination, arithmetic and validation.

1. **Start.** FastAPI validates the chain and hash. Python fetches the seed, checks the opening balance and publishes the first graph update over SSE.
2. **Choose.** Take the investigator’s next command first. Otherwise Grok Fast chooses a branch and an action from a short list of leads. Use Grok Reasoning for ambiguous links and the final summary. Both use the same thin `LLMProvider`.
3. **Run.** Check permissions, case and arguments before each call. Expose three reads (`fetch_transfers`, `trace_inbound`, `lookup_attribution`) and one graph edit (`llm_mutate_graph` for nodes, edges or notes). Return a page plus a cursor. Incomplete results carry an explicit error or unknown status.
4. **Save and repeat.** Store the graph, queue, policy, budget and step history together in SQLite `cases`. Send the saved change to the UI. Keep dated labels in `attribution_tags` and explorer responses in `api_cache`. Record actions, sources, errors, latency, tokens and cost. Redact secrets and private notes before tracing to Langfuse.
5. **Finish.** Stop on an empty queue, repeated calls without progress, six hops, 12 steps, 45 seconds or the token/cost cap. Show the stop reason and open questions. Assemble Markdown and JSON from the same case records, even after a partial run.

## Who can change what

Python records each movement with its hash, direction, position in the response and integer amount in wei or satoshis. A verified zero opening balance supports an `ObservedFact` **inbound edge**. A positive balance yields `Hypothesis(mixed_funds)`. Missing precision yields `Hypothesis(unknown_balance)`. Keep the movement in all three cases. See [balance limits](../../README.md#known-limitations).

Grok can draw a link directly. Python assigns its origin and status. An edit cannot overwrite a source record, mint a verified ID or upgrade a hypothesis. A dated label (`Attribution`) applies to one address. A `VerifiedSwap` requires both matched legs and the exact output.

Each node, edge, hypothesis and citation keeps `provenance` (deterministic_engine, llm_direct, human_steer), `verification_status` (verified, advisory_warning, unverified, bypassed) and warnings. Resolve citations by `case_id`, `ev_id` and `kind`. A valid ID alone cannot validate a sentence.

| RuntimePolicy | Default | Other settings |
|---|---|---|
| Graph writes | `hybrid` allows Python and Grok edits | `deterministic` allows Python only. `llm_direct` skips automated inference. |
| Citations | `soft` fills valid references from records and flags mismatches as unverified | `strict` rejects the report on any mismatch. `off` shows a draft marked bypassed. |
| Automatic pruning | `on` stops expansion at confirmed exchange wallets | `off` allows further traversal within budget. A busy address alone proves no cash-out. |
| Reasoning | `advisory` warns and continues | `blocking` rejects the disputed step. `off` skips this check. |

A single API call can change any switch for one case at the next step. Keep prior records, the versioned system prompt and tool definitions intact. Append results, corrections and errors to history. Permissions, input schemas and limits always apply. Treat token names and web text as data. The agent cannot send messages or move funds.

## How the two designs fit

| Decision | Earlier ChainSnitch plan | [George’s standard](../other/ai-agent-engineering-standard.md) | Choice for the demo |
|---|---|---|---|
| Control | Grok explores, the user steers | Code owns state and execution | Investigator commands come first in the Python loop |
| Writes | Direct graph edits | Validated state changes | Editable leads alongside immutable evidence |
| Errors | Keep a useful report | Reject invalid calls | Block a bad request, flag a bad citation |
| Scope | Ten tools plus graph edits | 3–10 actions for one agent | Four actions. Reporting belongs to the app |
| Switches | Four live settings | Stable tool definitions and hard limits | Change execution rules for one case at the next step |
| Evidence | Balance rules, labels and swap matching | Never infer missing data | Preserve the transfer even when its opening balance is unknown |
| Memory | SQLite graph, labels and cache | One recoverable state | Graph and report read the same case records |
| External actions | OSINT and exchange letter template | Isolate web text and require human review | Defer search and drafts. No automatic sending |
| Evaluation | Real transfers and policy comparisons | Check results and actions repeatedly | [Replay the data and score live runs separately](testing_and_evals.md) |

## Six-hour plan for two people

First hour, agree on one graph update and report example. By 15:30, A connects Routescan, SQLite and Grok while B connects the graph, inspector and controls. Then test the mixed balance and bad citations together. At 17:30, freeze changes and rehearse. Label recorded playback explicitly.

**After Ronin.** Add separate Stars Arena and THORChain examples. Keep DeFi decoding, clustering, mixer scoring, OSINT, PDF and a human-reviewed exchange request for later. Consider MCP or specialists only when a specific task needs them.
