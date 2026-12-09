"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { connectBrowserWallet, fetchWalletBalances } from "@/lib/arc";

interface WalletContextValue {
  walletAddress: `0x${string}` | null;
  usdcBalance: bigint;
  creatorEarnings: bigint;
  connect: () => Promise<`0x${string}` | null>;
  disconnect: () => void;
  refreshBalances: () => Promise<void>;
}

const WalletContext = createContext<WalletContextValue>({
  walletAddress: null,
  usdcBalance: 0n,
  creatorEarnings: 0n,
  connect: async () => null,
  disconnect: () => {},
  refreshBalances: async () => {},
});

const DISCONNECT_KEY = "recoil_wallet_disconnected";

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<`0x${string}` | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [creatorEarnings, setCreatorEarnings] = useState<bigint>(0n);

  const loadBalances = useCallback(async (addr: `0x${string}`) => {
    const bal = await fetchWalletBalances(addr);
    setUsdcBalance(bal.usdcBalance);
    setCreatorEarnings(bal.creatorEarnings);
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!walletAddress) return;
    await loadBalances(walletAddress);
  }, [walletAddress, loadBalances]);

  // Silent auto-reconnect on mount + listen to MetaMask account switches
  useEffect(() => {
    if (typeof window === "undefined" || !window.ethereum) return;

    const ethereum = window.ethereum as {
      request: (args: { method: string }) => Promise<unknown>;
      on?: (event: string, cb: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
    };

    if (localStorage.getItem(DISCONNECT_KEY) !== "1") {
      void ethereum
        .request({ method: "eth_accounts" })
        .then((accounts) => {
          const list = accounts as `0x${string}`[];
          if (list?.[0]) {
            setWalletAddress(list[0]);
            void loadBalances(list[0]);
          }
        })
        .catch(() => {});
    }

    const handleAccountsChanged = (accounts: unknown) => {
      const list = accounts as `0x${string}`[];
      if (list?.[0]) {
        localStorage.removeItem(DISCONNECT_KEY);
        setWalletAddress(list[0]);
        void loadBalances(list[0]);
      } else {
        setWalletAddress(null);
        setUsdcBalance(0n);
        setCreatorEarnings(0n);
      }
    };

    ethereum.on?.("accountsChanged", handleAccountsChanged);
    return () => {
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
    };
  }, [loadBalances]);

  const connect = useCallback(async () => {
    const wasDisconnected = localStorage.getItem(DISCONNECT_KEY) === "1";
    const addr = await connectBrowserWallet(wasDisconnected);
    localStorage.removeItem(DISCONNECT_KEY);
    setWalletAddress(addr);
    await loadBalances(addr);
    return addr;
  }, [loadBalances]);

  const disconnect = useCallback(() => {
    localStorage.setItem(DISCONNECT_KEY, "1");
    setWalletAddress(null);
    setUsdcBalance(0n);
    setCreatorEarnings(0n);
  }, []);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        usdcBalance,
        creatorEarnings,
        connect,
        disconnect,
        refreshBalances,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
