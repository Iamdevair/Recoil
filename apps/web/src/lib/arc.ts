import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type EIP1193Provider,
} from "viem";
import {
  RECOIL_VAULT_ADDRESS,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_EXPLORER_URL,
  ARC_TESTNET_USDC_ADDRESS,
  recoilVaultAbi,
  createArcTestnetChain,
  erc20UsdcAbi,
} from "@recoil/shared";

export const GATEWAY_URL =
  process.env.NEXT_PUBLIC_GATEWAY_URL || "https://recoil-pay.netlify.app";

export const CIRCLE_FAUCET_URL = "https://faucet.circle.com";

export const ARC_RPC_URL =
  process.env.NEXT_PUBLIC_ARC_TESTNET_RPC_URL ||
  "https://rpc.testnet.arc.network";

export const VAULT_ADDRESS =
  (process.env.NEXT_PUBLIC_RECOIL_VAULT_ADDRESS as `0x${string}` | undefined) ??
  RECOIL_VAULT_ADDRESS;

export const USDC_ADDRESS =
  (process.env.NEXT_PUBLIC_ARC_USDC_ADDRESS as `0x${string}` | undefined) ??
  ARC_TESTNET_USDC_ADDRESS;

export const arcChain = createArcTestnetChain(ARC_RPC_URL);

export const publicClient = createPublicClient({
  chain: arcChain,
  transport: http(ARC_RPC_URL),
});

export function getExplorerTxUrl(txHash: string) {
  return `${ARC_TESTNET_EXPLORER_URL}/tx/${txHash}`;
}

export function getExplorerAddressUrl(address: string) {
  return `${ARC_TESTNET_EXPLORER_URL}/address/${address}`;
}

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export async function connectBrowserWallet(
  forceAccountPicker = false
): Promise<`0x${string}`> {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No browser wallet detected. Install MetaMask or Rabby.");
  }

  // Force MetaMask to open the account picker when reconnecting after logout
  if (forceAccountPicker) {
    try {
      await window.ethereum.request({
        method: "wallet_requestPermissions",
        params: [{ eth_accounts: {} }],
      });
    } catch {
      // User cancelled or wallet doesn't support wallet_requestPermissions; fall through
    }
  }

  const accounts = (await window.ethereum.request({
    method: "eth_requestAccounts",
  })) as `0x${string}`[];

  const chainHex = `0x${ARC_TESTNET_CHAIN_ID.toString(16)}`;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: chainHex }],
    });
  } catch {
    try {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: chainHex,
            chainName: "Arc Testnet",
            nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
            rpcUrls: [ARC_RPC_URL],
            blockExplorerUrls: [ARC_TESTNET_EXPLORER_URL],
          },
        ],
      });
    } catch {
      // User may reject chain add; allow read-only fallback
    }
  }

  if (!accounts[0]) throw new Error("No wallet account returned.");
  return accounts[0];
}

export function getBrowserWalletClient(account: `0x${string}`) {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No browser wallet detected.");
  }
  return createWalletClient({
    account,
    chain: arcChain,
    transport: custom(window.ethereum),
  });
}

export async function fetchWalletBalances(address: `0x${string}`) {
  try {
    const [usdcBalance, creatorEarnings] = await Promise.all([
      publicClient.readContract({
        address: USDC_ADDRESS,
        abi: erc20UsdcAbi,
        functionName: "balanceOf",
        args: [address],
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: recoilVaultAbi,
        functionName: "creatorBalances",
        args: [address],
      }),
    ]);
    return { usdcBalance, creatorEarnings };
  } catch {
    return { usdcBalance: 0n, creatorEarnings: 0n };
  }
}

export async function approveAndCreateOnChainSession(params: {
  account: `0x${string}`;
  sessionId: `0x${string}`;
  endpointId: `0x${string}`;
  maxSpendUsdc: bigint;
  expiresAt: bigint;
}) {
  const wallet = getBrowserWalletClient(params.account);

  const approveTx = await wallet.writeContract({
    address: USDC_ADDRESS,
    abi: erc20UsdcAbi,
    functionName: "approve",
    args: [VAULT_ADDRESS, params.maxSpendUsdc],
  });
  await publicClient.waitForTransactionReceipt({ hash: approveTx, timeout: 25_000 });

  const sessionTx = await wallet.writeContract({
    address: VAULT_ADDRESS,
    abi: recoilVaultAbi,
    functionName: "createSession",
    args: [
      params.sessionId,
      params.endpointId,
      params.maxSpendUsdc,
      params.expiresAt,
    ],
  });
  await publicClient.waitForTransactionReceipt({ hash: sessionTx, timeout: 25_000 });
  return sessionTx;
}

export async function registerEndpointOnChain(params: {
  account: `0x${string}`;
  endpointId: `0x${string}`;
  pricePerCall: bigint;
}) {
  const wallet = getBrowserWalletClient(params.account);
  const txHash = await wallet.writeContract({
    address: VAULT_ADDRESS,
    abi: recoilVaultAbi,
    functionName: "registerEndpoint",
    args: [params.endpointId, params.pricePerCall],
  });
  await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 25_000 });
  return txHash;
}

export async function refundSessionOnChain(params: {
  account: `0x${string}`;
  sessionId: `0x${string}`;
}) {
  const wallet = getBrowserWalletClient(params.account);
  const txHash = await wallet.writeContract({
    address: VAULT_ADDRESS,
    abi: recoilVaultAbi,
    functionName: "refundSession",
    args: [params.sessionId],
  });
  await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 25_000 });
  return txHash;
}

export async function withdrawCreatorEarningsOnChain(account: `0x${string}`) {
  const wallet = getBrowserWalletClient(account);
  const txHash = await wallet.writeContract({
    address: VAULT_ADDRESS,
    abi: recoilVaultAbi,
    functionName: "withdrawCreatorEarnings",
  });
  await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 25_000 });
  return txHash;
}
