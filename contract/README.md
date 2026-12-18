# ChainSnitch event contract

The backend runs one Grok agent loop and streams everything it does as events. The UI only renders events. It never needs to know how the agent works.

- [`types.ts`](types.ts) is the source of truth. Copy it into the frontend.
- [`ronin_events.json`](ronin_events.json) is a hand-assembled example stream for building the UI before the backend runs. Every transaction, amount, balance and raw response in it is a real Routescan capture (Ronin exploit, Ethereum). The agent's thoughts and report text are illustrative. Recordings of real runs replace it later (see [Recorded cases](#recorded-cases)).

## Event flow

```
case_started
  tool_call(inspect_tx) → evidence → tool_result → graph_patch   (seed ingest: backend, before Grok)
  thought → tool_call → evidence* → tool_result                  (Grok reads chain data)
  thought → tool_call(update_graph) → graph_patch                (Grok draws)
  question → steer                                               (investigator answers or clicks)
  …repeat…
report → case_finished
```

The example starts with Grok calling `inspect_tx` itself. The live backend runs that first call before Grok's first turn so the seed appears within a second. The events are the same.

| Event | UI |
|---|---|
| `thought` | Agent log, left panel. Stream it: it is the "agent is thinking" moment. |
| `tool_call` / `tool_result` | Compact log row: tool name, one-line `summary`, `ev_ids` as chips. |
| `evidence` | Store by `ev_id`. The inspector opens it on chip or edge click: `title`, `summary` table, `raw` JSON, source links. |
| `graph_patch` | Apply `ops` in order to React Flow. Animate new nodes and edges. |
| `question` | Show `options` as buttons. A click sends `POST /steer` with `action` and `question_id`. |
| `steer` | Log row marked as the investigator. |
| `report` | Markdown panel. Render `[EV-xx]` as chips that open the inspector. |
| `case_finished` | Stop spinners. Show steps and duration. |

## Graph rendering rules

- Edge `kind: "fact"` → solid. `kind: "hypothesis"` → dashed, with `reason` as a badge (`mixed_funds`).
- Edge with empty `ev_ids` → grey. Grok drew it without a record, so it has no amount or hash.
- Edge label: `amount`. Hover: `timestamp`, `tx_hash`, `note`.
- Node label: `label` if present, else the short address. `role: "seed"` gets an accent. `status: "pruned"` is faded, not removed.
- Two edges can join the same pair of nodes (EV-01 and EV-03). Keep both.

## Who writes what

`graph_patch` always carries complete nodes and edges. Grok never sends amounts or hashes. It calls `update_graph` with short ops such as `{"op": "link", "ev_id": "EV-03", "kind": "hypothesis", "reason": "mixed_funds"}`. The backend copies the addresses, hash, block, time and amount from the evidence record and emits the full edge. The `tool_call` event shows Grok's short ops, the `graph_patch` event shows the result. See [docs/backend.md](../docs/backend.md#update_graph).

## Steering from the graph

Node context menu → `POST /api/cases/{id}/steer` with `{"action": "deep_dive" | "prune" | "pin", "node_id": "..."}`. Free text → `{"action": "message", "text": "..."}`. Grok sees the request before its next step.

## Recorded cases

Every live run is saved as an event list. Selected runs go to `recordings/<name>.json` with a `ReplayInfo` header. `GET /api/replays` lists them and `GET /api/replays/{name}` returns the events.

In the UI, the start screen shows recorded cases next to the hash input. Opening one plays it through the same renderer as a live case, paced by `t_ms`, with a visible "Recorded run" badge and a speed control. No separate code path: a replay is a case whose events come from a file.

## Conventions

- `node.id` is `"<chain>:<lowercase address>"`. A transfer edge's `id` is its `ev_id`.
- Amounts in wei are decimal strings. Use `amount` for display.
- `ev_id` values are assigned by the backend, one per fetched record. Grok cites them and never invents them.
- `t_ms` is milliseconds from case start. Replay speed is a UI choice.
