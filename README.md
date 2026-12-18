# ChainSnitch

ChainSnitch is a proposed workspace for investigating on-chain transfers with an AI agent and an interactive evidence graph. This repository contains the specification, design boards and test plan. The earlier prototype is available only in Git history.

**LLM-first.** Grok owns the investigation state. It chooses what to check, edits the graph directly, decides which branches to prune or reopen and writes the report. The investigator can steer at any point.

Only two settings change during a case. `REASONING_ENGINE=off` skips automated inference checks. `CITATION_VERIFIER=soft` flags bad references while keeping the report readable. [Modes and live changes](docs/english/product_architecture_and_demo.md#two-independent-switches) · [How we apply George’s standard](docs/english/product_architecture_and_demo.md#how-the-two-designs-fit)

## Documentation

| Topic | Ukrainian (canonical) | English |
| --- | --- | --- |
| Product and demo | [Architecture](docs/other/product_architecture_and_demo.md) | [Architecture](docs/english/product_architecture_and_demo.md) |
| Interactive diagram | [Board](docs/other/architecture_board.html) | [Board](docs/english/architecture_board.html) |
| Expected outcomes | [Test plan](docs/other/testing_and_evals.md) | [Test plan](docs/english/testing_and_evals.md) |
| Hackathon planning | [Playbook](docs/other/chain_snitch_playbook.md) | [Playbook](docs/english/chain_snitch_playbook.md) |

## Ronin demo scenario

[Transaction 1](https://etherscan.io/tx/0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715) delivers 500 ETH to a zero-balance address. [Transaction 2](https://etherscan.io/tx/0xc8330a1f61a513ae7d0e0fe825bf4d1ca50dcd1b3d6805e16a340696ff096f1c) sends 5 ETH to another zero-balance address. [Transaction 3](https://etherscan.io/tx/0xb4a10ba6d65564b7c16301c160d6cc20c302930372bbc7b6ae8b6c7c00e6329b) returns to the first recipient with 750 ETH when it already holds 32,103,411,039,000 wei. Only the third tracing edge is a hypothesis.

## Evidence rules

- Store amounts as integers in wei or satoshis. Each movement keeps its direction and position in the source response.
- A verified zero opening balance supports an observed inbound edge. A positive balance produces a `mixed_funds` hypothesis. Missing or imprecise history produces `unknown_balance`. The underlying movement stays available in every case.
- An attribution requires its own source and date. A swap requires matched transaction legs.
- Preserve original responses separately from editable graph entries. Track the author of each claim and its verification status independently.
- Display heuristic ranks as `score 90/100`. A score has no calibrated probability interpretation.

## Known limitations

- Zero opening balance describes the native funds at that instant. It cannot establish first-ever use, ownership, intent or the source of a later payment. For a later direct payment we also require a single matching plain transfer and no indexed internal activity for the recipient in the block. This depends on complete explorer indexing. Internal calls need exact pre-credit state. Missing history stays unresolved.
- FIFO and haircut are deferred. With 90 pre-existing clean ETH, 10 flagged ETH arriving and 10 ETH leaving, FIFO would assign 0 flagged ETH and a proportional haircut would assign 1 ETH. Neither is an observed amount. Full allocation needs ordered history, fees, dust, rounding, token decimals, swaps, splits, merges and reorg handling.
- Mixer and clustering heuristics need calibration, negative controls and an abstention rule. An exchange label alone cannot establish a particular customer's cash-out.
- The initial swap specification covers one successful native ETH input and one confirmed BTC leg with an explicit destination. Refunds, multiple legs, unknown memo formats and unmatched outputs stay unresolved.
- Explorer responses are snapshots. Row positions belong to that snapshot. Cryptographic inclusion proofs, production chain of custody, durable graph storage and live agent evaluations remain future work.
