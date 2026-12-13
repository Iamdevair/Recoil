import {
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  RECOIL_VAULT_ADDRESS,
} from "./chain";
import type { X402Challenge } from "./types";

export const X402_VERSION = 2 as const;
export const ARC_TESTNET_CAIP2 = `eip155:${ARC_TESTNET_CHAIN_ID}` as const;

export const X402_HEADERS = {
  PAYMENT_REQUIRED: "PAYMENT-REQUIRED",
  PAYMENT_SIGNATURE: "PAYMENT-SIGNATURE",
  PAYMENT_RESPONSE: "PAYMENT-RESPONSE",
  LEGACY_PAYMENT: "X-PAYMENT",
  LEGACY_PAYMENT_RESPONSE: "X-PAYMENT-RESPONSE",
} as const;

export type X402Scheme = "exact" | "recoil-vault-v1";

export interface X402ResourceInfo {
  url: string;
  description?: string;
  mimeType?: string;
}

export interface X402PaymentRequirements {
  scheme: X402Scheme;
  network: string;
  asset: `0x${string}`;
  amount: string;
  payTo: `0x${string}`;
  maxTimeoutSeconds: number;
  extra?: {
    name?: string;
    version?: string;
    vaultAddress?: `0x${string}`;
    endpointId?: `0x${string}`;
    endpointSlug?: string;
    sessionEndpoint?: string;
  };
}

export interface X402PaymentRequired {
  x402Version: 2;
  error?: string;
  resource: X402ResourceInfo;
  accepts: X402PaymentRequirements[];
}

export interface X402ExactAuthorization {
  from: `0x${string}`;
  to: `0x${string}`;
  value: string;
  validAfter: string;
  validBefore: string;
  nonce: `0x${string}`;
}

export interface X402ExactPayload {
  signature: `0x${string}`;
  authorization: X402ExactAuthorization;
}

export interface X402RecoilVaultPayload {
  subKey: string;
}

export interface X402PaymentPayload {
  x402Version: 2;
  accepted: X402PaymentRequirements;
  payload: X402ExactPayload | X402RecoilVaultPayload;
}

export interface X402SettlementResponse {
  success: boolean;
  payer?: `0x${string}`;
  network: string;
  transaction?: string;
  scheme: X402Scheme;
  errorReason?: string;
}

export function encodeX402Header<T>(value: T): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis.btoa(binary);
}

export function decodeX402Header<T>(headerValue: string): T | null {
  try {
    const normalized = headerValue
      .trim()
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const padded = normalized + "===".slice((normalized.length + 3) % 4);
    const binary = globalThis.atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function getUsdcTransferAuthTypedData(
  auth: X402ExactAuthorization,
  opts?: {
    asset?: `0x${string}`;
    chainId?: number;
    tokenName?: string;
    tokenVersion?: string;
  }
) {
  return {
    domain: {
      name: opts?.tokenName ?? "USDC",
      version: opts?.tokenVersion ?? "2",
      chainId: opts?.chainId ?? ARC_TESTNET_CHAIN_ID,
      verifyingContract: opts?.asset ?? ARC_TESTNET_USDC_ADDRESS,
    },
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization" as const,
    message: {
      from: auth.from,
      to: auth.to,
      value: BigInt(auth.value),
      validAfter: BigInt(auth.validAfter),
      validBefore: BigInt(auth.validBefore),
      nonce: auth.nonce,
    },
  };
}

export function buildX402PaymentRequired(params: {
  resourceUrl: string;
  description?: string;
  endpointId: `0x${string}`;
  endpointSlug: string;
  creator: `0x${string}`;
  pricePerCallUsdc: string;
  vaultAddress?: `0x${string}`;
  asset?: `0x${string}`;
  chainId?: number;
  error?: string;
}): X402PaymentRequired {
  const chainId = params.chainId ?? ARC_TESTNET_CHAIN_ID;
  const network = `eip155:${chainId}`;
  const asset = params.asset ?? ARC_TESTNET_USDC_ADDRESS;
  const vaultAddress = params.vaultAddress ?? RECOIL_VAULT_ADDRESS;

  return {
    x402Version: X402_VERSION,
    error: params.error,
    resource: {
      url: params.resourceUrl,
      description: params.description,
      mimeType: "application/json",
    },
    accepts: [
      {
        scheme: "exact",
        network,
        asset,
        amount: params.pricePerCallUsdc,
        payTo: params.creator,
        maxTimeoutSeconds: 60,
        extra: {
          name: "USDC",
          version: "2",
          endpointId: params.endpointId,
          endpointSlug: params.endpointSlug,
        },
      },
      {
        scheme: "recoil-vault-v1",
        network,
        asset,
        amount: params.pricePerCallUsdc,
        payTo: vaultAddress,
        maxTimeoutSeconds: 300,
        extra: {
          vaultAddress,
          endpointId: params.endpointId,
          endpointSlug: params.endpointSlug,
          sessionEndpoint: "/api/sessions",
        },
      },
    ],
  };
}

export function parseX402ChallengeFromResponse(res: Response): {
  paymentRequired: X402PaymentRequired | null;
  legacy: Partial<X402Challenge> | null;
} {
  const v2Header = res.headers.get(X402_HEADERS.PAYMENT_REQUIRED);
  const paymentRequired = v2Header
    ? decodeX402Header<X402PaymentRequired>(v2Header)
    : null;

  const vaultAddress = res.headers.get("X-402-Vault") as
    | `0x${string}`
    | null;
  const endpointId = res.headers.get("X-402-Endpoint-Id") as
    | `0x${string}`
    | null;
  const amount = res.headers.get("X-402-Amount");
  const asset = res.headers.get("X-402-Asset") as `0x${string}` | null;
  const chainIdRaw = res.headers.get("X-402-Chain-Id");
  const scheme = res.headers.get("X-402-Scheme");

  const legacy: Partial<X402Challenge> | null =
    vaultAddress || endpointId || amount
      ? {
          scheme: (scheme as "recoil-vault-v1") ?? "recoil-vault-v1",
          network: "arc-testnet",
          chainId: (chainIdRaw
            ? Number(chainIdRaw)
            : ARC_TESTNET_CHAIN_ID) as typeof ARC_TESTNET_CHAIN_ID,
          vaultAddress: vaultAddress ?? RECOIL_VAULT_ADDRESS,
          asset: asset ?? ARC_TESTNET_USDC_ADDRESS,
          endpointId: endpointId ?? undefined,
          pricePerCallUsdc: amount ?? undefined,
        }
      : null;

  return { paymentRequired, legacy };
}
