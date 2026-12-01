import { createPublicClient, createWalletClient, http, parseUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { loadConfig } from '../src/config.mjs';

const config = await loadConfig({ cwd: process.cwd() });
if (!config.evmPrivateKey) {
  throw new Error('EVM_PRIVATE_KEY is required.');
}
if (config.paymentNetwork !== 'eip155:11155111') {
  throw new Error('This mint helper supports the Ethereum Sepolia test token.');
}

const account = privateKeyToAccount(config.evmPrivateKey);
const publicClient = createPublicClient({
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com'),
});
const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com'),
});
const amount = parseUnits(
  process.env.MINT_TEST_USDC ?? '1',
  6,
);

const transactionHash = await walletClient.writeContract({
  address: config.paymentAsset,
  abi: [
    {
      type: 'function',
      name: 'mint',
      stateMutability: 'nonpayable',
      inputs: [
        { name: 'to', type: 'address' },
        { name: 'amount', type: 'uint256' },
      ],
      outputs: [],
    },
  ],
  functionName: 'mint',
  args: [account.address, amount],
});

const receipt = await publicClient.waitForTransactionReceipt({
  hash: transactionHash,
  confirmations: 1,
  timeout: 90_000,
});

const balance = await publicClient.readContract({
  address: config.paymentAsset,
  abi: [
    {
      type: 'function',
      name: 'balanceOf',
      stateMutability: 'view',
      inputs: [{ name: 'owner', type: 'address' }],
      outputs: [{ name: 'balance', type: 'uint256' }],
    },
  ],
  functionName: 'balanceOf',
  args: [account.address],
});

console.log(
  JSON.stringify(
    {
      address: account.address,
      transactionHash,
      status: receipt.status,
      blockNumber: receipt.blockNumber.toString(),
      testUsdcBaseUnits: balance.toString(),
      testUsdc: Number(balance) / 1_000_000,
    },
    null,
    2,
  ),
);
