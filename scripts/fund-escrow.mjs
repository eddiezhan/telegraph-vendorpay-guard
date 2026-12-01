import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { loadConfig } from '../src/config.mjs';

const config = await loadConfig({ cwd: process.cwd() });
if (!config.evmPrivateKey) {
  throw new Error('EVM_PRIVATE_KEY is required.');
}
if (config.paymentNetwork !== 'eip155:11155111') {
  throw new Error('The escrow funding helper supports Ethereum Sepolia.');
}

const amount = parseUnits(process.env.ESCROW_FUND_USDC ?? '0.05', 6);
const rpcUrl =
  process.env.ETHEREUM_SEPOLIA_RPC ??
  'https://ethereum-sepolia-rpc.publicnode.com';
const account = privateKeyToAccount(config.evmPrivateKey);
const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(rpcUrl),
});
const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http(rpcUrl),
});

const challengeResponse = await fetch(
  `${config.nodeUrl}/engine/v1/ask`,
  {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      intent: 'TRANSACTION_RISK_GENERAL',
      params: { transaction: 'telegraph-escrow-funding-probe' },
    }),
  },
);
const challenge = await challengeResponse.json();
const escrow = challenge.accepts?.find(
  (accept) =>
    accept.scheme === 'escrow' &&
    accept.network === config.paymentNetwork,
);
if (!escrow?.payTo) {
  throw new Error('The node did not return a Sepolia escrow destination.');
}

const erc20Abi = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ name: 'balance', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: 'allowance', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: 'success', type: 'bool' }],
  },
];

const balance = await publicClient.readContract({
  address: config.paymentAsset,
  abi: erc20Abi,
  functionName: 'balanceOf',
  args: [account.address],
});
if (balance < amount) {
  throw new Error(
    `Wallet has ${balance} test-USDC base units but needs ${amount}.`,
  );
}

const allowance = await publicClient.readContract({
  address: config.paymentAsset,
  abi: erc20Abi,
  functionName: 'allowance',
  args: [account.address, escrow.payTo],
});

let approvalHash = null;
if (allowance < amount) {
  approvalHash = await walletClient.writeContract({
    address: config.paymentAsset,
    abi: erc20Abi,
    functionName: 'approve',
    args: [escrow.payTo, amount],
  });
  await publicClient.waitForTransactionReceipt({
    hash: approvalHash,
    confirmations: 1,
    timeout: 90_000,
  });
}

const depositHash = await walletClient.writeContract({
  address: escrow.payTo,
  abi: [
    {
      type: 'function',
      name: 'depositUSDC',
      stateMutability: 'nonpayable',
      inputs: [{ name: 'amount', type: 'uint256' }],
      outputs: [],
    },
  ],
  functionName: 'depositUSDC',
  args: [amount],
});
const depositReceipt = await publicClient.waitForTransactionReceipt({
  hash: depositHash,
  confirmations: 1,
  timeout: 90_000,
});

let ledger = null;
for (let attempt = 0; attempt < 20; attempt += 1) {
  const response = await fetch(
    `${config.nodeUrl}/v1/ledger/account/${account.address}`,
  );
  if (response.ok) {
    ledger = await response.json();
    if (BigInt(ledger.available ?? '0') >= BigInt(amount)) break;
  }
  await new Promise((resolve) => setTimeout(resolve, 1_000));
}

console.log(
  JSON.stringify(
    {
      address: account.address,
      diamond: escrow.payTo,
      amountUusdc: amount.toString(),
      approvalHash,
      depositHash,
      depositStatus: depositReceipt.status,
      ledger,
    },
    null,
    2,
  ),
);
