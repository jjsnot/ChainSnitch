# ChainSnitch

The Python evidence engine reads native transfer data, checks opening balances and renders case-scoped citations. The full agent and UI are planned in the [architecture](docs/english/product_architecture_and_demo.md).

Use Python 3.12 and pytest. Run `python3 -m pytest -q` from the repository root. Tests run offline.

## Evidence rules

- Store amounts as Python integers in wei or satoshis. Each movement keeps its direction and position in a pinned response.
- A verified zero opening balance supports an observed inbound edge. A positive balance produces a `mixed_funds` hypothesis. Missing or imprecise history produces `unknown_balance`. The underlying movement stays available in every case.
- The model selects a case, evidence ID and kind. Python renders the statement from the stored record. An attribution requires its own source and date. A swap requires matched transaction legs.
- Display heuristic ranks as `score 90/100`. A score has no calibrated probability interpretation.

## Known limitations

- Zero opening balance describes the native funds at that instant. It cannot establish first-ever use, ownership, intent or the source of a later payment. The previous block is used only for the first direct transaction in a block. Other positions and internal calls need exact pre-credit state. Missing history stays unresolved.
- FIFO and haircut are deferred. With 90 pre-existing clean ETH, 10 flagged ETH arriving and 10 ETH leaving, FIFO would assign 0 flagged ETH and a proportional haircut would assign 1 ETH. Neither is an observed amount. Full allocation needs ordered history, fees, dust, rounding, token decimals, swaps, splits, merges and reorg handling.
- Mixer and clustering heuristics need calibration, negative controls and an abstention rule. An exchange label alone cannot establish a particular customer's cash-out.
- The swap matcher covers one successful native ETH input and one confirmed BTC leg with an explicit destination. Refunds, multiple legs, unknown memo formats and unmatched outputs stay unresolved.
- Explorer responses are snapshots. Row positions belong to that snapshot. Cryptographic inclusion proofs, production chain of custody, persistent graph storage and live agent evaluations remain future work.
