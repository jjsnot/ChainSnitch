# ChainSnitch

**An AI investigator for stolen crypto.** Paste a transaction hash. A Grok agent follows the money across addresses, draws what it finds on a live graph and writes a report in which every claim links back to the original blockchain record. The investigator watches, clicks a node to redirect the agent, and opens any edge to see the raw source.

Built for Grok Build Hackathon Vienna, December 2026.

> **Status · V1:** specification and frontend contract. The backend and UI are being built against [`contract/`](contract/). This README describes the target behaviour of the first release.

## What you see

Three panels. **Left:** the agent's reasoning and tool calls as they happen. **Centre:** the money-flow graph, growing live. Solid edges are observed facts, dashed edges are hypotheses. **Right:** the selected record with its exact amounts, block and raw API response.

Grok can stop and ask a question. Its options appear as buttons. Right-click a node for **Deep Dive**, **Prune** or **Pin**, or type an instruction. Grok reads it before its next step.

## Demo case: Ronin exploit, Ethereum

1. [Transaction 1](https://etherscan.io/tx/0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715): the Ronin Bridge Exploiter sends 500 ETH to `0x9fae…533f`, which held **0 wei** before. Every wei there afterwards is exploit money. Solid edge.
2. [Transaction 2](https://etherscan.io/tx/0xc8330a1f61a513ae7d0e0fe825bf4d1ca50dcd1b3d6805e16a340696ff096f1c): `0x9fae…533f` sends 5 ETH to another empty address. Solid edge.
3. [Transaction 3](https://etherscan.io/tx/0xb4a10ba6d65564b7c16301c160d6cc20c302930372bbc7b6ae8b6c7c00e6329b): the exploiter sends 750 ETH more to `0x9fae…533f`, which still holds 32,103,411,039,000 wei. From now on, later outflows mix two deposits. Grok draws this one **dashed** as `mixed_funds` and says why.

Second case: [Stars Arena](https://snowtrace.io/tx/0x4f37ffecdad598f53b8d5a2d9df98e3c00fbda4328585eb9947a412b5fe17ac5) on Avalanche C-Chain. The exploit transaction has 11 internal transfers. The last one returns 266,103.97278 AVAX to the attacker.

## How it works

```mermaid
flowchart LR
    UI["Next.js + React Flow"] -- "POST /cases, /steer" --> API["FastAPI"]
    API -- "SSE events" --> UI
    API --> Loop["Agent loop"]
    Loop <-- "tool calls" --> Grok["Grok (xAI API)"]
    Loop --> Tools["inspect_tx · explore_address · update_graph · ask_investigator"]
    Tools --> RS["Routescan API (+ read-through cache)"]
    Tools --> Ev[("Evidence records EV-01…")]
```

One agent and one loop. Grok decides every step: what to fetch, what to draw, when to ask the investigator and when to write the report. The backend runs the tools, records evidence and streams events. It never overrides a decision Grok makes.

```python
messages = [SYSTEM_PROMPT, goal, seed_result]        # seed tx is fetched before Grok's first turn
for step in range(MAX_STEPS):                        # safety stop against runaway cost, 30 by default
    reply = grok.chat(messages, tools=TOOLS)
    if not reply.tool_calls:
        emit("report", reply.text); break            # Grok decided it is done
    for call in reply.tool_calls:
        result = run_tool(call)                       # fetch, assign EV ids, emit events
        messages.append(tool_result(call, result))
    messages += pending_steering()                    # Deep Dive / Prune / Pin / text
```

Adding a capability means adding one tool. See [docs/backend.md](docs/backend.md) for tool schemas, the system prompt, storage and data sources. See [contract/](contract/) for every event the UI receives.

## Why not just give a generic agent an explorer API?

1. **No invented numbers.** Grok never writes a hash or an amount. It links edges to evidence IDs, and the backend copies the exact values from the stored API response. An edge without a record is drawn grey, so a guess can never look like a fact.
2. **Forensic context in every tool result.** Each transfer arrives with its exact wei amount, the recipient's balance just before it, and any known label for the address. The agent reasons about money flows, not about pages of raw JSON.
3. **A graph you can steer.** Branching money flows do not fit in a chat transcript. The investigator sees the whole case at once and redirects the agent with a click.

## Evidence rules

The system prompt gives Grok these rules. The tools supply the data they need.

- A recipient that held **0** before a transfer received only that transfer's funds: the edge is a **fact**.
- A recipient with a **positive** opening balance mixes funds: the edge is a **hypothesis** (`mixed_funds`).
- A missing or imprecise balance gives a **hypothesis** (`unknown_balance`). The transfer itself is always recorded.
- An address label is a clue with a source and a date. It applies to that address only and does not by itself end a branch.
- The report separates facts, hypotheses and open questions, and cites `[EV-xx]` for every claim.

## Repository

| Path | Contents |
|---|---|
| [`contract/`](contract/) | Event and API types shared by backend and UI, with a full example case |
| [`docs/backend.md`](docs/backend.md) | Implementation spec: loop, tools, prompt, storage, data sources, reference cases |
| [`docs/research/`](docs/research/) | Pre-build research: hackathon facts, competitors, investigator workflow, papers, data sources. Its architecture sketch is superseded. |
| [`CHANGELOG.md`](CHANGELOG.md) | Release history |
| [`agent.md`](agent.md) | Rules for coding agents working in this repo |

Planned for the build: `backend/` (Python 3.12, FastAPI), `frontend/` (Next.js, React Flow) and `recordings/` (saved live runs).

## Known limitations

- A zero opening balance describes native funds at that block. It does not prove ownership or intent.
- No FIFO or haircut allocation. After funds mix, ChainSnitch says so instead of picking an allocation rule.
- Internal transfers keep their direction and value, but their origin stays `unknown_balance` until exact pre-credit state is available.
- An exchange label cannot prove a particular customer's cash-out.
- Explorer responses are snapshots. Cross-chain swaps, token transfers, clustering and mixer analysis come after V1.
