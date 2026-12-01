# Business summary

## Customer

Teams running autonomous procurement, research, finance or operations agents
that can buy APIs, datasets, digital services or vendor credits.

## Pain

Existing spend controls usually check budgets. They do not buy a fresh,
transaction-specific risk answer at the moment of release. API-key onboarding
also prevents small agents from trying a risk provider without a procurement
cycle.

## Product

A spend-controlled gate used immediately before a vendor payment:

```text
agent proposes payment
→ VendorPay Guard requests ranked risk intelligence
→ deterministic policy returns allow, review or block
→ evidence is stored with the receipt
→ calling system executes only on allow
```

The initial use case is a fixed `$0.01`-capped testnet Telegraph request against
a configurable vendor amount and risk threshold.

## Proposed commercial model

The following packaging is a hypothesis and has not been validated with paying
customers.

- Usage fee per guarded payment, charged to the agent operator.
- Higher monthly allowance for multi-step approval, reviewer queues and custom
  evidence exports.
- Self-hosted licence for teams that cannot send transaction context to a
  managed control plane.

The core check is deliberately simple. The value is policy enforcement,
accounting tied to the returned receipt, and integration at the last mile of an
autonomous purchase.

## Evidence currently available

- One accepted paid Telegraph request on the stated testnet.
- The receipt, signal hash and epoch delivery Merkle proof retained with the
  demo.
- An observed latency and actual intelligence cost.
- Separate labels for testnet, internal demo and external customer demand.

No production usage or customer revenue is claimed without independent evidence.
