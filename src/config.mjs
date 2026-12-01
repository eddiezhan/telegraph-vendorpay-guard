import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const NETWORKS = {
  'eip155:11155111': {
    name: 'Ethereum Sepolia',
    asset: '0xcc194e1a843B658526D0D5C431f670028582Ae17',
  },
  'eip155:84532': {
    name: 'Base Sepolia',
    asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  },
};

async function loadDotEnv(path) {
  try {
    const source = await readFile(path, 'utf8');
    return Object.fromEntries(
      source
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const separator = line.indexOf('=');
          const key = line.slice(0, separator).trim();
          const value = line
            .slice(separator + 1)
            .trim()
            .replace(/^(['"])(.*)\1$/, '$2');
          return [key, value];
        }),
    );
  } catch (error) {
    if (error?.code === 'ENOENT') return {};
    throw error;
  }
}

export async function loadConfig({
  cwd = process.cwd(),
  env = process.env,
} = {}) {
  const fileEnv = await loadDotEnv(resolve(cwd, '.env'));
  const merged = { ...fileEnv, ...env };
  const network = merged.PAYMENT_NETWORK ?? 'eip155:11155111';
  const networkConfig = NETWORKS[network];
  if (!networkConfig) {
    throw new Error(
      `Unsupported PAYMENT_NETWORK ${network}. Use eip155:11155111 or eip155:84532.`,
    );
  }
  const paymentScheme = merged.PAYMENT_SCHEME ?? 'escrow';
  if (!['escrow', 'exact'].includes(paymentScheme)) {
    throw new Error('PAYMENT_SCHEME must be either escrow or exact.');
  }

  const maxPayment = Number(merged.MAX_INTELLIGENCE_SPEND_UUSDC ?? '10000');
  if (!Number.isSafeInteger(maxPayment) || maxPayment <= 0 || maxPayment > 10_000) {
    throw new Error(
      'MAX_INTELLIGENCE_SPEND_UUSDC must be a positive integer no greater than 10000.',
    );
  }

  const port = Number(merged.PORT ?? '4173');
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  return {
    evmPrivateKey: merged.EVM_PRIVATE_KEY ?? null,
    nodeUrl: (merged.TELEGRAPH_NODE_URL ?? 'https://devnode.telegraphprotocol.com').replace(
      /\/+$/,
      '',
    ),
    paymentNetwork: network,
    paymentNetworkName: networkConfig.name,
    paymentAsset: networkConfig.asset,
    paymentScheme,
    maxIntelligenceSpendUusdc: maxPayment,
    port,
    dataDir: resolve(cwd, 'data'),
  };
}
