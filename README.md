# VendorPay Guard

VendorPay Guard is a payment-authorization service for autonomous agents. It
requests a live, ranked transaction-risk answer through Telegraph's x402 API
using escrow by default, applies a deterministic spend policy, and stores the
payer, signal and receipt header beside the vendor request it authorized. The
`exact` scheme remains available as an explicit opt-in.

The included web console is a working operator surface. The same logic can be
called by an agent before releasing a vendor payment.

## Why it exists

An autonomous procurement agent can move money quickly, but many agents either
trust a vendor without checking the payment or skip checks when no API key is
configured. VendorPay Guard makes the check an HTTP request with no account or
API key, caps the intelligence spend before signing, and produces an audit
record that an operator can inspect after the request.

## Run

Requirements: Node.js 22 or newer.

```bash
npm install
cp .env.example .env
# Put a funded testnet wallet key in .env. Never commit the file.
npm test
npm start
```

Open `http://127.0.0.1:4173`.

The default configuration accepts only the `TRANSACTION_RISK_GENERAL` intent,
pays at most `$0.01` per evaluation, and stores evidence in
`data/evidence.jsonl` with mode `0600`. It uses the x402 `escrow` scheme by
default. Set `PAYMENT_SCHEME=exact` only for a separately funded exact-scheme
trial.

## Reviewer quickstart

- Accepted testnet request and epoch proof:
  [`evidence/live-call.json`](evidence/live-call.json)
  and [`evidence/epoch-96-proof.json`](evidence/epoch-96-proof.json)
- UI evidence:
  [`screenshots/dashboard.png`](screenshots/dashboard.png) and
  [`screenshots/live-receipt.png`](screenshots/live-receipt.png)
- Demo: [`demo/vendorpay-guard-demo.mp4`](demo/vendorpay-guard-demo.mp4)
- Reproduce without a network payment: `npm ci && npm test`
- Browser smoke test: set `CHROMIUM_PATH` to a local Chrome/Chromium binary,
  then run `npm run verify`

The Telegraph devnode accepted a `10,000 uUSDC` (`$0.01`) escrow-funded testnet
request and returned a receipt header for epoch 96. At
`2026-12-02T05:08:54+08:00`, the epoch delivery endpoint returned HTTP 200 with
the delivery record, epoch roots and a 10-step Merkle proof. The response is
retained in `evidence/epoch-96-proof.json`. This proves protocol delivery
recording. Production adoption, external demand and execution of the separate
vendor payment are not claimed.

## API

### `GET /api/status`

Returns the configured network, public payer address, cap and aggregate counts.
It never returns the private key.

### `POST /api/evaluate`

```json
{
  "vendor": "DataForge API",
  "amountUsd": 42,
  "purpose": "30-day API credits",
  "threshold": 65,
  "transaction": "{\"chain\":\"base\",\"to\":\"0x…\",\"data\":\"0x…\"}"
}
```

The method:

1. validates the vendor request;
2. calls `POST /engine/v1/ask` with
   `{"intent":"TRANSACTION_RISK_GENERAL","params":{"transaction":"…"}}`;
3. lets the x402 client answer a `402` challenge within the configured cap;
4. applies the threshold policy;
5. persists the decision, risk answer, signal hash, payer and receipt.

The default payment scheme is `escrow`. Set `PAYMENT_SCHEME=exact` only when
the Telegraph node offers an exact-scheme challenge for the configured network.

The demo never sends the external vendor payment. An `allow` result is an
authorization returned to the calling system.

The editable sample is a Base transaction description. It is risk input, not
an executed vendor payment. The x402 escrow request runs separately on
Telegraph's Ethereum Sepolia path. The demo does not execute the vendor payment
on either network.

### `GET /api/evidence?limit=20`

Returns recent decisions newest first.

## Policy

- `critical`, `severe` or `high` risk is blocked.
- A numeric score equal to or above the operator's threshold is blocked.
- `medium` or `elevated` risk requires review.
- Unsupported response shapes require review.
- Every intelligence payment is capped by `MAX_INTELLIGENCE_SPEND_UUSDC`.

## Validate

```bash
npm test
node --check src/server.mjs
node --check public/app.js
npm run verify
```

`npm run verify` uses `playwright-core` plus a local Chrome/Chromium. Set
`CHROMIUM_PATH` if the browser is not at the platform default.

After an accepted testnet evaluation, rerun `npm run demo` and inspect both
`data/evidence.jsonl` and the dashboard. Live evidence is not committed.

## Security boundaries

- The server binds to `127.0.0.1`.
- Request bodies are capped at 64 KiB.
- Static paths are resolved under `public/`.
- The browser page uses a restrictive content-security policy.
- `EVM_PRIVATE_KEY` is read from the environment or ignored `.env` file.
- The payer can hold only the minimum testnet balance needed for the demo.

## Submission status

This repository is the candidate implementation for Telegraph Protocol H2,
Apps & Agents. The public package includes a runbook, a 3 minute 41 second
demo, an accepted escrow-funded testnet request and the epoch-96 delivery proof.
The form submission status remains tracked in `SUBMISSION.md`.
