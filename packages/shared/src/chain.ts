import { defineChain } from "viem";

export const ARC_TESTNET_CHAIN_ID = 5042002 as const;
export const ARC_TESTNET_USDC_ADDRESS =
  "0x3600000000000000000000000000000000000000" as const;
export const RECOIL_VAULT_ADDRESS =
  "0xbfb61cf89c1d1c707d8bd565997b3c1ab2d881fc" as const;
export const RECOIL_TREASURY_ADDRESS =
  "0x0419a58643Cb9bFA1667FAbf2456E3f36c2fcA62" as const;
export const ARC_TESTNET_EXPLORER_URL = "https://explorer.testnet.arc.io" as const;
export const USDC_DECIMALS = 6 as const;

export function createArcTestnetChain(rpcUrl = "https://rpc.testnet.arc.network") {
  return defineChain({
    id: ARC_TESTNET_CHAIN_ID,
    name: "Arc Testnet",
    nativeCurrency: {
      name: "USDC",
      symbol: "USDC",
      decimals: 18,
    },
    rpcUrls: {
      default: { http: [rpcUrl] },
    },
    blockExplorers: {
      default: {
        name: "Arc Testnet Explorer",
        url: ARC_TESTNET_EXPLORER_URL,
      },
    },
    testnet: true,
  });
}

export const arcTestnet = createArcTestnetChain();

export function formatUsdc(rawUnits: bigint | number | string): string {
  const n = BigInt(rawUnits);
  const whole = n / 1_000_000n;
  const frac = (n % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}.00`;
}

export function parseUsdc(usdAmount: string | number): bigint {
  const str = String(usdAmount).trim();
  const [wholePart = "0", fracPart = ""] = str.split(".");
  const paddedFrac = fracPart.slice(0, 6).padEnd(6, "0");
  return BigInt(wholePart) * 1_000_000n + BigInt(paddedFrac);
}
