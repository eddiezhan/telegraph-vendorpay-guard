const baseUrl = process.env.VENDORPAY_URL ?? 'http://127.0.0.1:4173';

const payload = {
  vendor: process.env.DEMO_VENDOR ?? 'DataForge API',
  amountUsd: Number(process.env.DEMO_AMOUNT_USD ?? '42'),
  threshold: Number(process.env.DEMO_RISK_THRESHOLD ?? '65'),
  purpose:
    process.env.DEMO_PURPOSE ??
    '30-day API credits for an autonomous research agent',
  transaction:
    process.env.DEMO_TRANSACTION ??
    JSON.stringify({
      chain: 'base',
      to: '0x198B7B6b6E4f89d0e2A622A378C2D5325E7B6013',
      data: '0xa9059cbb0000000000000000000000006d31d4dc9586d7fbb4a7eecf9d2f62c21b2b48aa0000000000000000000000000000000000000000000000000000000000989680',
      requested_by: 'procurement-agent',
    }),
};

const response = await fetch(`${baseUrl}/api/evaluate`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(payload),
});
const body = await response.json();
console.log(JSON.stringify(body, null, 2));
if (!response.ok) process.exitCode = 1;
