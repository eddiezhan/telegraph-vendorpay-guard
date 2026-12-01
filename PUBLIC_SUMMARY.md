# VendorPay Guard — public summary

Autonomous agents can now buy data, APIs and digital services without a central
procurement team. The weak point is the last step: an agent may release a vendor
payment faster than its operator can verify what it is buying.

VendorPay Guard is an HTTP payment gate for that last step. Before authorizing a
vendor payment, the agent buys `TRANSACTION_RISK_GENERAL` intelligence through
Telegraph. The answer is normalized into a risk score, compared with a spend
policy, and stored with the x402 settlement data and Telegraph receipt header.
High risk is blocked. Medium or unknown risk is sent to a human. A low-risk
call is returned with an auditable authorization record.

The project demonstrates three parts of a production procurement workflow:

1. machine-to-machine purchase of the intelligence;
2. deterministic application of the purchased answer;
3. accounting tied to the returned receipt and decision.

The browser console is an operator-facing reproduction surface. The JSON API is
the integration point for an agent runtime.

## Telegraph integration

- Intent: `TRANSACTION_RISK_GENERAL`
- Route: `POST /engine/v1/ask`
- Payment: x402 escrow by default, with the exact scheme available by
  configuration
- Default cap: one `$0.01` intelligence purchase per evaluation
- Evidence: miner, payer, signal hash, payment response and receipt header

The project is built so a reviewer can swap in a funded testnet wallet, submit a
sample transaction, and independently verify the stored signal.

Current live evidence status: the devnode accepted one escrow-funded request
for `$0.01` and returned a receipt header. Epoch 96 had not yet produced a
queryable delivery proof at the last check, so the evidence remains labeled as
pending final epoch settlement.
