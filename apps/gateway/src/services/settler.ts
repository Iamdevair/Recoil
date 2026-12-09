import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  RECOIL_VAULT_ADDRESS,
  recoilVaultAbi,
  createArcTestnetChain,
} from "@recoil/shared";

export interface SettleResult {
  settledOnChain: boolean;
  txHash?: `0x${string}`;
  reason?: string;
}

const ZERO_PK =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export class ArcVaultSettler {
  private readonly rpcUrl: string;
  private readonly vaultAddress: `0x${string}`;
  private readonly privateKey?: `0x${string}`;

  constructor(opts?: {
    rpcUrl?: string;
    vaultAddress?: `0x${string}`;
    privateKey?: string;
  }) {
    this.rpcUrl =
      opts?.rpcUrl ??
      process.env.ARC_TESTNET_RPC_URL ??
      "https://rpc.testnet.arc.network";
    this.vaultAddress =
      opts?.vaultAddress ??
      ((process.env.RECOIL_VAULT_ADDRESS as `0x${string}` | undefined) ??
        RECOIL_VAULT_ADDRESS);
    const pk = opts?.privateKey ?? process.env.SETTLER_PRIVATE_KEY;
    if (pk && pk.startsWith("0x") && pk.length === 66 && pk !== ZERO_PK) {
      this.privateKey = pk as `0x${string}`;
    }
  }

  async settleSingleCall(
    sessionId: `0x${string}`,
    receiptHash: `0x${string}`
  ): Promise<SettleResult> {
    if (!this.privateKey) {
      return {
        settledOnChain: false,
        reason: "SETTLER_PRIVATE_KEY not configured (local metering mode)",
      };
    }

    try {
      const chain = createArcTestnetChain(this.rpcUrl);
      const account = privateKeyToAccount(this.privateKey);
      const walletClient = createWalletClient({
        account,
        chain,
        transport: http(this.rpcUrl),
      });
      const publicClient = createPublicClient({
        chain,
        transport: http(this.rpcUrl),
      });

      const txHash = await walletClient.writeContract({
        address: this.vaultAddress,
        abi: recoilVaultAbi,
        functionName: "settleCalls",
        args: [sessionId, 1n, receiptHash],
      });

      await publicClient.waitForTransactionReceipt({ hash: txHash });
      return { settledOnChain: true, txHash };
    } catch (err) {
      return {
        settledOnChain: false,
        reason: err instanceof Error ? err.message : "On-chain settlement failed",
      };
    }
  }
}
