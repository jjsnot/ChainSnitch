# ChainSnitch

The Python evidence engine reads native transfer data, checks opening balances and renders case-scoped citations. The full agent and UI are planned in the [architecture](docs/english/product_architecture_and_demo.md).

Use Python 3.12 and pytest. Run `python3 -m pytest -q` from the repository root. Tests run offline.

## Replay the benchmark

Run `python3 -m evals.replay` offline to render the Ronin branch. [Transaction 1](https://etherscan.io/tx/0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715) delivers 500 ETH to a zero-balance address. [Transaction 2](https://etherscan.io/tx/0xc8330a1f61a513ae7d0e0fe825bf4d1ca50dcd1b3d6805e16a340696ff096f1c) sends 5 ETH to another zero-balance address. [Transaction 3](https://etherscan.io/tx/0xb4a10ba6d65564b7c16301c160d6cc20c302930372bbc7b6ae8b6c7c00e6329b) returns to the first recipient with 750 ETH when it already holds 32,103,411,039,000 wei. Only the third tracing edge is a hypothesis.

See [expected results](evals/cases), [request URLs and SHA-256 digests](tests/fixtures/manifest.json) and the [benchmark guide](docs/english/testing_and_evals.md). Parse case JSON with integer precision. The saved API responses retain the original encodings.

## Evidence rules

- Store amounts as Python integers in wei or satoshis. Each movement keeps its direction and position in a pinned response.
- A verified zero opening balance supports an observed inbound edge. A positive balance produces a `mixed_funds` hypothesis. Missing or imprecise history produces `unknown_balance`. The underlying movement stays available in every case.
- The current `backend/harness/verifier.py` implements `strict` mode (the model selects a case, evidence ID and kind; Python renders from the stored record and fails the dossier on a single invalid ID). An attribution requires its own source and date; a swap requires matched transaction legs.
- Planned agent runtime switches (`RuntimePolicy`, defaults: Graph Engine `hybrid`, Citation Verifier `soft`, Auto Pruning `on`, Reasoning Validation `advisory`) let the LLM mutate the graph directly, surface non-blocking Python warnings, hot-toggle any guardrail without losing context, and preserve `provenance` + `verification_status` for empirical ablation in evals. See [architecture](docs/english/product_architecture_and_demo.md).
- Display heuristic ranks as `score 90/100`. A score has no calibrated probability interpretation.

## Known limitations

- Zero opening balance describes the native funds at that instant. It cannot establish first-ever use, ownership, intent or the source of a later payment. For a later direct payment we also require a single matching plain transfer and no indexed internal activity for the recipient in the block. This depends on complete explorer indexing. Internal calls need exact pre-credit state. Missing history stays unresolved.
- FIFO and haircut are deferred. With 90 pre-existing clean ETH, 10 flagged ETH arriving and 10 ETH leaving, FIFO would assign 0 flagged ETH and a proportional haircut would assign 1 ETH. Neither is an observed amount. Full allocation needs ordered history, fees, dust, rounding, token decimals, swaps, splits, merges and reorg handling.
- Mixer and clustering heuristics need calibration, negative controls and an abstention rule. An exchange label alone cannot establish a particular customer's cash-out.
- The swap matcher covers one successful native ETH input and one confirmed BTC leg with an explicit destination. Refunds, multiple legs, unknown memo formats and unmatched outputs stay unresolved.
- Explorer responses are snapshots. Row positions belong to that snapshot. Cryptographic inclusion proofs, production chain of custody, persistent graph storage and live agent evaluations remain future work.
