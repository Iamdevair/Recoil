import type { SessionJwtPayload, SpendVoucher } from "./types";
import { ARC_TESTNET_CHAIN_ID, RECOIL_VAULT_ADDRESS } from "./chain";

function toBase64Url(input: Uint8Array | string): string {
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function hmacSha256(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data)
  );
  return new Uint8Array(sig);
}

/**
 * Mints a compact scoped Recoil Session JWT (HS256) for both Edge Proxy
 * and Mode A (Zero-Hop Direct Verification).
 */
export async function signRecoilJwt(
  payload: SessionJwtPayload,
  secret: string
): Promise<string> {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const sig = await hmacSha256(secret, signingInput);
  return `${signingInput}.${toBase64Url(sig)}`;
}

export interface JwtVerifyResult {
  valid: boolean;
  payload?: SessionJwtPayload;
  error?: string;
}

/**
 * Mode A (Direct Mode) — 0ms offline JWT signature & expiry verification.
 * Creators call this directly in their backend with zero network hops to Recoil.
 */
export async function verifyRecoilJwt(
  token: string,
  secret: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000)
): Promise<JwtVerifyResult> {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, error: "Malformed JWT" };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = toBase64Url(
    await hmacSha256(secret, `${headerB64}.${payloadB64}`)
  );

  if (expectedSig.length !== sigB64.length) {
    return { valid: false, error: "Invalid signature" };
  }
  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < expectedSig.length; i++) {
    diff |= expectedSig.charCodeAt(i) ^ sigB64.charCodeAt(i);
  }
  if (diff !== 0) {
    return { valid: false, error: "Invalid signature" };
  }

  try {
    const decoded = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(decoded) as SessionJwtPayload;
    if (payload.iss !== "recoil") {
      return { valid: false, error: "Invalid issuer" };
    }
    if (typeof payload.exp !== "number" || nowUnixSeconds >= payload.exp) {
      return { valid: false, error: "Session sub-key expired" };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Corrupt JWT payload" };
  }
}

/**
 * Builds the exact EIP-712 typed data payload matching RecoilVault.sol's
 * `SpendVoucher(bytes32 sessionId,uint256 cumulativeAmount,uint256 nonce)`
 * for Mode A buyer-signed cumulative vouchers.
 */
export function getSpendVoucherTypedData(
  voucher: SpendVoucher,
  vaultAddress: `0x${string}` = RECOIL_VAULT_ADDRESS,
  chainId: number = ARC_TESTNET_CHAIN_ID
) {
  return {
    domain: {
      name: "RecoilVault",
      version: "1",
      chainId,
      verifyingContract: vaultAddress,
    },
    types: {
      SpendVoucher: [
        { name: "sessionId", type: "bytes32" },
        { name: "cumulativeAmount", type: "uint256" },
        { name: "nonce", type: "uint256" },
      ],
    },
    primaryType: "SpendVoucher" as const,
    message: {
      sessionId: voucher.sessionId,
      cumulativeAmount: voucher.cumulativeAmount,
      nonce: voucher.nonce,
    },
  };
}
