# H2 submission checklist

Official deadline: `2026-12-01T23:59:59Z`
(`2026-12-02 07:59:59 Asia/Shanghai`).

## Implemented locally

- [x] Working browser operator console.
- [x] Working JSON API.
- [x] `TRANSACTION_RISK_GENERAL` integration client.
- [x] Per-request x402 spend cap.
- [x] Escrow is the default payment scheme; exact remains an explicit opt-in.
- [x] Deterministic allow/review/block policy.
- [x] Receipt and evidence persistence.
- [x] Unit tests.
- [x] Local and remote verification scripts.
- [x] Public-ready project summary.
- [x] Business summary.
- [x] Two-minute demo script.
- [x] Sanitized live-call evidence draft saved locally.
- [x] Dashboard and receipt screenshots inspected.

## External gates that require explicit action-time confirmation or user control

- [ ] Create the public GitHub repository and push the candidate.
- [ ] Publish a working or reviewer-access URL.
- [ ] Confirm the GitHub username on the submission form.
- [x] Star `github.com/telegraphprotocol/bounties`.
- [x] Fund one disposable testnet payer with Sepolia ETH and test USDC.
- [x] Execute one paid `TRANSACTION_RISK_GENERAL` request and preserve its local receipt header.
- [ ] Obtain the Epoch 96 delivery and Merkle proof for the receipt hash.
- [ ] Record the 2–5 minute demo at the public working URL.
- [ ] Submit the Apps & Agents entry before the deadline.

The live testnet request was accepted through Telegraph escrow for `$0.01`.
The ledger exposed an unbilled `10000` uUSDC charge, but Epoch 96 had not yet
been recorded when last checked. Its redacted evidence is stored in
`evidence/live-call.json` with status `pending_epoch_finalization`. An unchecked
external gate must not be represented as complete.

## Verified form requirements

The current `/dashboard/submit` bundle requires:

- Step 1: team or project name, contact, and a GitHub username whose account
  has already starred `telegraphprotocol/bounties`.
- App row: project name, a public GitHub URL from a repository pushed after
  November 1, a working or reviewer-access link, and a 2–5 minute demo video
  link.
- At least one supported mission, the intended buyer, the concrete
  improvement, what the project does today, adoption rationale, how to try it
  and who maintains it, purchased intelligence and outcome, run instructions,
  evidence, and a short public summary.

The live app link, H2 update link and content links are optional. The form does
not make these required fields complete, so they remain unchecked above.

## Growth evidence

These are not hard submission fields, but a strong listing should show at least
three H2 updates on different dates, a tutorial, and independent testing.
There is no verified history for the three-date requirement, so it is not
backfilled or claimed here.

- [ ] Three dated H2 updates.
- [ ] Tutorial.
- [ ] Independent testing notes.
