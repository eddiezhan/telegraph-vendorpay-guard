# Two-minute demo script

## 0:00–0:20 — the failure mode

Show a procurement agent that has an approved `$42` vendor invoice. Ask what
stops it from paying a risky destination after the budget check passed.

## 0:20–0:45 — the workflow

Open VendorPay Guard. Point out the operator-set threshold, the per-check
`$0.01` cap, and the request that is about to be evaluated.

## 0:45–1:15 — the paid intelligence call

Submit the request. Show the completed pipeline:

- Telegraph intent;
- selected miner;
- measured latency and cost;
- payer and signal hash;
- decoded receipt header.

The request is an actual x402 escrow purchase on Ethereum Sepolia, not a
recorded API response. State the network on screen.

For escrow, there is no transaction hash in the receipt header. Show the
epoch-specific delivery and Merkle proof from
`/v1/blocks/<epoch_id>/deliveries/<receipt_hash>` when that proof is available.
Until the epoch block is recorded, label the request as accepted but not yet
final.

## 1:15–1:35 — policy

Explain why the answer became `allow`, `review` or `block`. For an allow, show
that the external vendor payment is still not executed by the demo; the API
returns an authorization for the calling system.

## 1:35–1:50 — audit

Open the evidence record. Show that the vendor request, risk answer, spend,
receipt and decision survive a server restart.

## 1:50–2:00 — integration

Show the `POST /api/evaluate` request and explain the one-line integration point
for an agent runtime.

Say and caption this distinction explicitly: the Base transfer is sample
transaction input, the `$0.01` Telegraph request is the actual Sepolia escrow
payment, and the `$42` vendor payment is never executed by this demo.
