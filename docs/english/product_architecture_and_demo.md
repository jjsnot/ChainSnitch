# ChainSnitch · Investigating with Grok

**LLM-first specification.** The investigator sets the goal. Grok owns the case, edits the graph directly and writes the report. It decides what evidence to seek, when to prune a branch and when to reopen it.

## How Grok runs a case

1. **Read the goal and seed hash.** Grok plans the investigation and adapts as evidence arrives. It can query a source, edit the graph, ask the investigator a question or finish.
2. **Gather data as needed.** `fetch_transfers` returns a page of transfers, `trace_inbound` returns the opening balance and `lookup_attribution` returns a dated, sourced label. Grok chooses the order and whether to fetch another page.
3. **Write directly.** With `llm_mutate_graph`, Grok creates and revises nodes, links, hypotheses and notes. It can draw a dashed link immediately and seek supporting evidence later.
4. **Choose where to go next.** An exchange label is a clue. Grok can prune the branch with a reason or keep investigating. A pruned branch stays visible and can be reopened. Grok separates facts, hypotheses and open questions in its report.

**The investigator** sees the action log, graph and selected record. **Deep Dive** asks Grok to explore a branch. **Pin** includes a record in the report. Grok receives new instructions before its next decision.

**Execution.** FastAPI checks permissions and arguments. Python tools return data or an explicit error. SQLite persists case state and keeps original responses separately. Next.js displays SSE updates in React Flow. Reports export to Markdown or JSON.

**Evidence.** Each entry carries `provenance` and `verification_status`. Store amounts as integer wei or satoshis. Graph edits preserve the [original transfer data](../../README.md#evidence-rules).

## Two independent switches

| Setting | Default | Behavior |
|---|---|---|
| `REASONING_ENGINE` | `off` | `off` skips inference checks. `advisory` adds warnings. `enforced` keeps unsupported conclusions on the graph as hypotheses and prevents presenting them as confirmed. |
| `CITATION_VERIFIER` | `soft` | `soft` flags invalid references in the report. `strict` pauses export until corrected. `off` skips citation checks and marks the report unchecked. |

For example, one internal API request turns off `enforced` during an investigation. A frontend control is optional.

```http
PATCH /api/runtime-policy
Content-Type: application/json

{"case_id":"ronin","REASONING_ENGINE":"off"}
```

The change applies to the next step of this case only. To disable citation checks separately, send `"CITATION_VERIFIER":"off"` with `case_id`. The other setting, graph and history stay intact. Direct writes are always available. Grok decides when to prune.

## How the two designs fit

The only exception to [George’s standard](../other/ai-agent-engineering-standard.md) is **ownership of investigation state**. Code persists state and executes actions. Grok determines the plan, links and conclusions.

| George’s principle | Decision | In ChainSnitch |
|---|---|---|
| Code owns state | Change | Grok manages the plan, graph and hypotheses. The investigator can redirect it. |
| Simple loop and tools | Keep | One agent, four tools and a thin `LLMProvider` adapter. |
| Execution and safety | Keep | Code executes calls and controls access. External content cannot grant permissions. Fund transfers and sending messages are unavailable. |
| Context and recovery | Keep | One SQLite case state, stable prompt and tool schemas, append-only history including results and errors. |
| Limits and evaluation | Keep | Up to 6 hops, 12 steps and 45 seconds. Token and cost caps, loop detection, redacted Langfuse traces and [repeated evaluations](testing_and_evals.md). |

## Two minutes with Ronin

| Time | What to show |
|---|---|
| 0:00–0:25 | Start from the [500 ETH hash](testing_and_evals.md) alone. Open EV-01 to see the transfer and the recipient’s prior balance of zero. |
| 0:25–0:55 | Select that recipient and click **Deep Dive**. Follow 5 ETH to a second address with a zero balance (EV-02). |
| 0:55–1:25 | Return to the first address. It received another 750 ETH (EV-03) while holding 32,103,411,039,000 wei. The transfer is recorded. Any onward allocation remains uncertain. |
| 1:25–2:00 | Pin the two observations and the dashed `mixed_funds` hypothesis. Open the report and follow a citation back to its source. |

**Two different errors.** If Grok attributes a later payment specifically to those 750 ETH, `enforced` keeps that explanation as a hypothesis. If it writes EV-3 instead of EV-03, `soft` flags the bad reference.

## Six-hour plan for two people

First hour, agree on one graph update and report example. By 15:30, A connects Routescan, SQLite and Grok while B connects the graph, inspector and controls. Then test the mixed balance and bad citations together. At 17:30, freeze changes and rehearse. Label recorded playback explicitly.

**After Ronin.** Add separate Stars Arena and THORChain examples. Keep DeFi decoding, clustering, mixer scoring, OSINT, PDF and a human-reviewed exchange request for later. Consider MCP or specialists only when a specific task needs them.
