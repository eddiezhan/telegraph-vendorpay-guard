# VendorPay Guard — public summary

Autonomous agents increasingly buy data, APIs and digital services without a
central procurement team. The weak point is the last step: an agent may release
a vendor payment faster than its operator can verify what it is buying.

VendorPay Guard is an HTTP payment gate for that last step. Before authorizing a
vendor payment, the agent requests `TRANSACTION_RISK_GENERAL` intelligence
through Telegraph. The answer is normalized into a risk score, compared with a
spend policy, and stored with sanitized x402 payment metadata and the Telegraph
receipt header. High risk is blocked. Medium or unknown risk is sent to a human.
A low-risk call is returned with an auditable authorization record.

The project demonstrates three parts of the workflow needed for procurement
agents:

1. machine-to-machine request for intelligence;
2. deterministic application of the returned answer;
3. accounting tied to the returned receipt and decision.

The browser console is an operator-facing reproduction surface. The JSON API is
the integration point for an agent runtime.

## Telegraph integration

- Intent: `TRANSACTION_RISK_GENERAL`
- Route: `POST /engine/v1/ask`
- Payment: x402 escrow by default, with the exact scheme available by
  configuration
- Default cap: one `$0.01` intelligence request per evaluation
- Evidence: miner, shortened payer reference, signal hash, sanitized payment
  metadata and receipt header

The project is built so a reviewer can swap in a funded testnet wallet, submit a
sample transaction, and independently verify the stored signal.

Current live evidence status: the devnode accepted one escrow-funded request
for a nominal `$0.01` testnet charge and returned a receipt header. Epoch 96
later returned HTTP 200 with the delivery record, epoch roots and a 10-step
Merkle proof. The response is committed as `evidence/epoch-96-proof.json`.
Production adoption and external customer demand are not claimed.
