import { keccak256, toBytes, verifyTypedData } from "viem";
import {
  ARC_TESTNET_CAIP2,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  decodeX402Header,
  getUsdcTransferAuthTypedData,
  type EndpointRecord,
  type X402ExactPayload,
  type X402PaymentPayload,
} from "@recoil/shared";

import type { IRecoilStore } from "./store.js";

export type VerifyExactResult =
  | {
      valid: true;
      payer: `0x${string}`;
      amount: string;
      nonceKey: string;
      payload: X402PaymentPayload;
    }
  | {
      valid: false;
      reason: string;
    };

export interface SettleExactResult {
  settled: boolean;
  txHash?: string;
  errorReason?: string;
}

function isExactPayload(
  payload: X402PaymentPayload["payload"]
): payload is X402ExactPayload {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "signature" in payload &&
    "authorization" in payload
  );
}

export class X402Verifier {
  private readonly usedNonces = new Set<string>();
  private readonly facilitatorUrl?: string;
  private readonly fetchImpl: typeof fetch;
  private readonly store?: IRecoilStore;

  constructor(opts?: {
    facilitatorUrl?: string;
    fetchImpl?: typeof fetch;
    store?: IRecoilStore;
  }) {
    const rawUrl = opts?.facilitatorUrl ?? process.env.X402_FACILITATOR_URL;
    this.facilitatorUrl = rawUrl?.trim()
      ? rawUrl.trim().replace(/\/$/, "")
      : undefined;
    this.fetchImpl = opts?.fetchImpl ?? fetch;
    this.store = opts?.store;
  }

  async verifyExactPayment(params: {
    headerValue: string;
    endpoint: EndpointRecord;
    nowUnixSeconds?: number;
  }): Promise<VerifyExactResult> {
    const decoded = decodeX402Header<X402PaymentPayload>(params.headerValue);
    if (!decoded || decoded.x402Version !== 2 || !decoded.accepted) {
      return { valid: false, reason: "Malformed x402 PAYMENT-SIGNATURE header" };
    }

    if (decoded.accepted.scheme !== "exact") {
      return {
        valid: false,
        reason: `Unsupported x402 scheme '${decoded.accepted.scheme}'`,
      };
    }

    if (decoded.accepted.network !== ARC_TESTNET_CAIP2) {
      return {
        valid: false,
        reason: `Unsupported network '${decoded.accepted.network}', expected '${ARC_TESTNET_CAIP2}'`,
      };
    }

    if (
      decoded.accepted.asset.toLowerCase() !==
      ARC_TESTNET_USDC_ADDRESS.toLowerCase()
    ) {
      return {
        valid: false,
        reason: `Unsupported asset '${decoded.accepted.asset}', expected Arc Testnet USDC`,
      };
    }

    if (!isExactPayload(decoded.payload)) {
      return {
        valid: false,
        reason: "Missing authorization or signature in exact x402 payload",
      };
    }

    const auth = decoded.payload.authorization;
    const signature = decoded.payload.signature;

    if (!auth?.from || !auth?.to || !auth?.nonce || !signature) {
      return { valid: false, reason: "Incomplete x402 exact authorization" };
    }

    if (auth.to.toLowerCase() !== params.endpoint.creator.toLowerCase()) {
      return {
        valid: false,
        reason: `Payment recipient '${auth.to}' does not match endpoint creator '${params.endpoint.creator}'`,
      };
    }

    let paidAmount: bigint;
    let requiredAmount: bigint;
    let validAfter: bigint;
    let validBefore: bigint;
    try {
      paidAmount = BigInt(auth.value);
      requiredAmount = BigInt(params.endpoint.pricePerCallUsdc);
      validAfter = BigInt(auth.validAfter);
      validBefore = BigInt(auth.validBefore);
    } catch {
      return {
        valid: false,
        reason: "Invalid numeric fields in x402 exact authorization",
      };
    }

    if (paidAmount < requiredAmount) {
      return {
        valid: false,
        reason: `Insufficient x402 payment amount (${paidAmount.toString()} < ${requiredAmount.toString()})`,
      };
    }

    const now = BigInt(params.nowUnixSeconds ?? Math.floor(Date.now() / 1000));
    if (now < validAfter || now >= validBefore) {
      return {
        valid: false,
        reason: "x402 payment authorization is expired or not yet valid",
      };
    }

    const nonceKey = `${auth.from.toLowerCase()}:${auth.nonce.toLowerCase()}`;
    const alreadyUsed = this.store
      ? await this.store.hasX402Nonce(nonceKey)
      : this.usedNonces.has(nonceKey);
    if (alreadyUsed) {
      return {
        valid: false,
        reason: "Payment authorization nonce already used (replay rejected)",
      };
    }

    if (this.facilitatorUrl) {
      try {
        const res = await this.fetchImpl(`${this.facilitatorUrl}/verify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paymentPayload: decoded,
            paymentRequirements: decoded.accepted,
          }),
        });
        const result = (await res.json()) as {
          isValid?: boolean;
          invalidReason?: string;
        };
        if (!res.ok || !result.isValid) {
          return {
            valid: false,
            reason:
              result.invalidReason ?? "Facilitator rejected x402 signature",
          };
        }
        return {
          valid: true,
          payer: auth.from,
          amount: paidAmount.toString(),
          nonceKey,
          payload: decoded,
        };
      } catch (err) {
        return {
          valid: false,
          reason:
            err instanceof Error
              ? `Facilitator verification failed: ${err.message}`
              : "Facilitator verification failed",
        };
      }
    }

    try {
      const typedData = getUsdcTransferAuthTypedData(auth, {
        asset: decoded.accepted.asset,
        chainId: ARC_TESTNET_CHAIN_ID,
        tokenName: decoded.accepted.extra?.name,
        tokenVersion: decoded.accepted.extra?.version,
      });

      const ok = await verifyTypedData({
        address: auth.from,
        domain: typedData.domain,
        types: typedData.types,
        primaryType: typedData.primaryType,
        message: typedData.message,
        signature,
      });

      if (!ok) {
        return { valid: false, reason: "Invalid EIP-712 x402 signature" };
      }

      return {
        valid: true,
        payer: auth.from,
        amount: paidAmount.toString(),
        nonceKey,
        payload: decoded,
      };
    } catch {
      return { valid: false, reason: "Failed to verify EIP-712 x402 signature" };
    }
  }

  async settleExactPayment(params: {
    nonceKey: string;
    payload: X402PaymentPayload;
  }): Promise<SettleExactResult> {
    const payer = isExactPayload(params.payload.payload)
      ? params.payload.payload.authorization.from
      : undefined;
    const endpointSlug =
      typeof params.payload.accepted.extra?.endpointSlug === "string"
        ? params.payload.accepted.extra.endpointSlug
        : undefined;

    if (this.facilitatorUrl) {
      try {
        const res = await this.fetchImpl(`${this.facilitatorUrl}/settle`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paymentPayload: params.payload,
            paymentRequirements: params.payload.accepted,
          }),
        });
        const result = (await res.json()) as {
          success?: boolean;
          transaction?: string;
          errorReason?: string;
        };
        if (!res.ok || !result.success) {
          return {
            settled: false,
            errorReason: result.errorReason ?? "Facilitator settlement failed",
          };
        }
        if (this.store) {
          const claimed = await this.store.claimX402Nonce(params.nonceKey, {
            payer,
            endpointSlug,
            txHash: result.transaction,
          });
          if (!claimed) {
            return {
              settled: false,
              errorReason:
                "Payment authorization nonce already used (replay rejected)",
            };
          }
        } else {
          this.usedNonces.add(params.nonceKey);
        }
        return {
          settled: true,
          txHash: result.transaction,
        };
      } catch (err) {
        return {
          settled: false,
          errorReason:
            err instanceof Error
              ? err.message
              : "Facilitator settlement error",
        };
      }
    }

    const txHash = keccak256(toBytes(params.nonceKey));
    if (this.store) {
      const claimed = await this.store.claimX402Nonce(params.nonceKey, {
        payer,
        endpointSlug,
        txHash,
      });
      if (!claimed) {
        return {
          settled: false,
          errorReason:
            "Payment authorization nonce already used (replay rejected)",
        };
      }
    } else {
      this.usedNonces.add(params.nonceKey);
    }

    return {
      settled: true,
      txHash,
    };
  }
}
