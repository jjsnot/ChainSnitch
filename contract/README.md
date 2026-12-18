# ChainSnitch event contract

The backend runs one Grok agent loop and streams everything it does as events. The UI only renders events. It never needs to know how the agent works.

- [`types.ts`](types.ts) is the source of truth. Copy it into the frontend.
- [`ronin_events.json`](ronin_events.json) is a full case built from real Routescan responses (Ronin exploit, Ethereum). Play it with `t_ms` pacing to build the UI before the backend exists. The live backend emits the same shapes.

## Event flow

```
case_started
  thought → tool_call → evidence* → tool_result      (Grok reads chain data)
  thought → tool_call(update_graph) → graph_patch    (Grok draws)
  question → steer                                   (investigator answers or clicks)
  …repeat…
report → case_finished
```

| Event | UI |
|---|---|
| `thought` | Agent log, left panel. Stream it, it is the "agent is thinking" moment. |
| `tool_call` / `tool_result` | Compact log row: tool name, one-line `summary`, `ev_ids` as chips. |
| `evidence` | Store by `ev_id`. Inspector opens it on chip or edge click: `title`, `summary` table, `raw` JSON, source links. |
| `graph_patch` | Apply `ops` in order to React Flow. Animate new nodes and edges. |
| `question` | Show `options` as buttons. A click sends `POST /steer` with `action` and `question_id`. |
| `steer` | Log row marked as the investigator. |
| `report` | Markdown panel. Render `[EV-xx]` as chips that open the inspector. |
| `case_finished` | Stop spinners. Show steps and duration. |

## Graph rendering rules

- Edge `kind: "fact"` → solid. `kind: "hypothesis"` → dashed, with `reason` as a badge (`mixed_funds`).
- Edge with empty `ev_ids` → grey. The agent drew it without a source.
- Edge label: `amount`. Hover: `timestamp`, `tx_hash`, `note`.
- Node label: `label` if present, else short address. `role: "seed"` gets an accent. `status: "pruned"` is faded, not removed.
- Two edges can join the same pair of nodes (EV-01 and EV-03). Keep both.

## Steering from the graph

Node context menu → `POST /api/cases/{id}/steer` with `{"action": "deep_dive" | "prune" | "pin", "node_id": "..."}`. Free text → `{"action": "message", "text": "..."}`. Grok sees the request before its next step.

## Conventions

- `node.id` is `"<chain>:<lowercase address>"`. `edge.id` is the `ev_id` for transfer edges.
- Amounts in wei are decimal strings. Use `amount` for display.
- `ev_id` values are assigned by the backend, one per fetched record. Grok cites them, it never invents them.
- `t_ms` is milliseconds from case start. Replay speed is a UI choice.
