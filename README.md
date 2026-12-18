# ChainSnitch

The [event contract](contract/README.md) connects the UI to the case API.
[types.ts](contract/types.ts) owns the public TypeScript types.
[ronin_events.json](contract/ronin_events.json) is a 23-event Ethereum recording.
The UI can replay it without a model key, a database or network access to providers.

## Run the development API

Use Node.js 24.2 or newer. The server uses only Node built-ins.

```sh
cd frontend
npm run replay
```

Open [the recording](http://127.0.0.1:8000/api/replays/ronin) or run this in another terminal.

```sh
curl -sS -H 'Content-Type: application/json' http://127.0.0.1:8000/api/cases \
  -d '{"chain":1,"tx_hash":"0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715","replay":"ronin"}'
```

Use the returned ID in `curl -N http://127.0.0.1:8000/api/cases/ID/stream`.
The server sends past events first, then follows the recording clock for 12.6 seconds.
Reconnect with `Last-Event-ID` to skip events already seen. Each run has its own in-memory
snapshot and evidence. Restarting clears all cases. At 100 cases the next run
evicts a finished one or returns HTTP 429.

## Connect a frontend

Proxy the same-origin `/api` path to the development server. The [client](frontend/src/api.ts)
handles named SSE events and closes the stream on completion. The
[reducer](frontend/src/contract.ts) also works directly on the JSON recording.

```ts
import { caseApi } from "./src/api.ts";
import { applyEvent, emptyCase } from "./src/contract.ts";

const api = caseApi();
const [start] = await api.replay("ronin");
if (start.type !== "case_started") throw Error("Missing seed");
const { case_id } = await api.create({
  chain: start.data.chain, tx_hash: start.data.seed.tx_hash, replay: "ronin",
});
let state = emptyCase(case_id);
const unsubscribe = api.stream(case_id, event => {
  state = applyEvent(state, event);
  console.log(state.status, state.nodes.length, state.edges.length);
});
// Call unsubscribe() when leaving the case.
```

The recorded answer plays automatically. While waiting, the operator can send the
recorded `deep_dive` or answer the question with the matching option text.
`stop` ends an active run. Other branches return 409. This is a replay adapter
for UI development. Live Grok, the FastAPI engine and the visual UI remain separate work.
See [integration boundaries](docs/english/master_prompt.md#api-and-screen).

## Check the contract

```sh
cd frontend
npm ci
npm run typecheck
npm test
```

The tests type-check the actual JSON against the contract, apply graph changes and
exercise HTTP/SSE handlers in memory. The Python checks in
[docs/contracts](docs/contracts/) cover the independent Grok, SQLite and BTC → AVAX specifications.
