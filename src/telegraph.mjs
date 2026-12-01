import { wrapFetchWithPaymentFromConfig } from '@x402/fetch';
import { ExactEvmScheme } from '@x402/evm';
import { createWalletClient, http } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';

function decodeReceipt(header) {
  if (!header) return null;
  try {
    return JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
  } catch {
    return { decode_error: 'invalid base64 JSON receipt', raw: header };
  }
}

export function createTelegraphClient(config, { fetchImpl = fetch } = {}) {
  if (!config.evmPrivateKey) {
    throw new Error('EVM_PRIVATE_KEY is required for a live Telegraph request.');
  }

  const account = privateKeyToAccount(config.evmPrivateKey);
  const walletClient =
    config.paymentScheme === 'escrow'
      ? createWalletClient({
          account,
          chain: sepolia,
          transport: http(),
        })
      : null;
  const paidFetch =
    config.paymentScheme === 'exact'
      ? wrapFetchWithPaymentFromConfig(fetchImpl, {
          schemes: [
            {
              network: config.paymentNetwork,
              client: new ExactEvmScheme(account),
            },
          ],
          spendControls: {
            allowedAssets: [
              {
                network: config.paymentNetwork,
                asset: config.paymentAsset,
                maxAmountPerPayment: String(
                  config.maxIntelligenceSpendUusdc,
                ),
              },
            ],
          },
        })
      : null;

  async function evaluateWithExact(transaction) {
    const startedAt = performance.now();
    const response = await paidFetch(`${config.nodeUrl}/engine/v1/ask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        intent: 'TRANSACTION_RISK_GENERAL',
        params: { transaction },
      }),
    });
    const durationMs = Math.round(performance.now() - startedAt);
    const rawBody = await response.text();
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = { raw_response: rawBody };
    }
    return { response, body, durationMs, receiptHeader: response.headers.get('x-telegraph-receipt') };
  }

  async function evaluateWithEscrow(transaction) {
    const startedAt = performance.now();
    const requestBody = JSON.stringify({
      intent: 'TRANSACTION_RISK_GENERAL',
      params: { transaction },
    });
    const requestOptions = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: requestBody,
    };
    const challengeResponse = await fetchImpl(
      `${config.nodeUrl}/engine/v1/ask`,
      requestOptions,
    );
    const challengeBody = await challengeResponse.json();
    if (challengeResponse.status !== 402) {
      throw new Error(
        `Expected a 402 escrow challenge, received HTTP ${challengeResponse.status}.`,
      );
    }
    const escrow = challengeBody.accepts?.find(
      (accept) =>
        accept.scheme === 'escrow' &&
        accept.network === config.paymentNetwork,
    );
    if (!escrow?.extra?.message) {
      throw new Error(
        `The node did not offer an escrow challenge on ${config.paymentNetwork}.`,
      );
    }

    const amountMatch = escrow.extra.message.match(/Amount:\s*(\d+)\s*uUSDC/);
    const amount = amountMatch?.[1];
    if (!amount || Number(amount) > config.maxIntelligenceSpendUusdc) {
      throw new Error(
        `Escrow amount ${amount ?? 'unknown'} exceeds the configured payment cap.`,
      );
    }

    const now = Math.floor(Date.now() / 1_000);
    const authorization = {
      from: account.address.toLowerCase(),
      to: escrow.payTo,
      value: amount,
      validAfter: String(now - 5),
      validBefore: String(now + 100),
      nonce: crypto.randomUUID(),
    };
    const message = escrow.extra.message
      .replace('{from}', authorization.from)
      .replace('{nonce}', authorization.nonce)
      .replace('{validAfter}', authorization.validAfter)
      .replace('{validBefore}', authorization.validBefore);
    const signature = await walletClient.signMessage({ message });
    const payment = Buffer.from(
      JSON.stringify({
        x402Version: 2,
        scheme: 'escrow',
        network: escrow.network,
        payload: { signature, authorization },
      }),
    ).toString('base64');

    const response = await fetchImpl(`${config.nodeUrl}/engine/v1/ask`, {
      ...requestOptions,
      headers: {
        ...requestOptions.headers,
        'x-payment': payment,
      },
    });
    const durationMs = Math.round(performance.now() - startedAt);
    const rawBody = await response.text();
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = { raw_response: rawBody };
    }
    return {
      response,
      body,
      durationMs,
      receiptHeader: response.headers.get('x-payment-response'),
    };
  }

  return {
    address: account.address,

    async evaluateTransaction(transaction) {
      const outcome =
        config.paymentScheme === 'escrow'
          ? await evaluateWithEscrow(transaction)
          : await evaluateWithExact(transaction);
      const { response, body, durationMs, receiptHeader } = outcome;
      if (!response.ok) {
        const error = new Error(
          body?.reason ??
            body?.error?.message ??
            body?.error ??
            `Telegraph request failed with HTTP ${response.status}.`,
        );
        error.status = response.status;
        error.body = body;
        throw error;
      }

      const receipt = decodeReceipt(receiptHeader);
      return {
        address: account.address,
        response: body,
        receipt,
        paymentResponse: receiptHeader,
        signalHash: body?.signal_hash ?? null,
        minerId: body?.miner_id ?? receipt?.miner ?? null,
        costUsd: Number(body?.cost_usd ?? 0.01),
        durationMs,
      };
    },
  };
}
