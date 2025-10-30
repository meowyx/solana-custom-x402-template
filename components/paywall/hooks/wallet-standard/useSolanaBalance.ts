import { useCallback, useEffect, useState } from "react";
import { formatUnits } from "viem";
import type { WalletAccount } from "@wallet-standard/base";
import type { Address } from "gill";
import { address as toAddress } from "gill";
import { getAssociatedTokenAddress, getTokenAccountBalance, getClient } from "@/lib/solana";
import { env } from "@/lib/env";

type Params = {
  activeAccount: WalletAccount | null;
  usdcMintAddress: Address;
  onStatus: (message: string) => void;
};

type BalanceState = {
  usdcBalance: bigint | null;
  formattedBalance: string;
  isFetchingBalance: boolean;
  refreshBalance: (account?: WalletAccount | null) => Promise<bigint | null>;
  resetBalance: () => void;
};

/**
 * Tracks and refreshes the Solana USDC balance for the active account.
 *
 * @param params - Hook parameters containing account details and callbacks.
 * @param params.activeAccount - Wallet account whose balance is being tracked.
 * @param params.usdcMintAddress - USDC mint address to check balance for.
 * @param params.onStatus - Callback for reporting status messages to the UI.
 * @returns Balance state and helper methods for refreshing/resetting data.
 */
export function useSolanaBalance({
  activeAccount,
  usdcMintAddress,
  onStatus,
}: Params): BalanceState {
  const [usdcBalance, setUsdcBalance] = useState<bigint | null>(null);
  const [formattedBalance, setFormattedBalance] = useState<string>("");
  const [isFetchingBalance, setIsFetchingBalance] = useState(false);

  const resetBalance = useCallback(() => {
    setUsdcBalance(null);
    setFormattedBalance("");
  }, []);

  const refreshBalance = useCallback(
    async (account: WalletAccount | null = activeAccount) => {
      if (!account) {
        resetBalance();
        return null;
      }

      try {
        setIsFetchingBalance(true);

        const ownerAddress = toAddress(account.address);
        const ata = await getAssociatedTokenAddress(usdcMintAddress, ownerAddress);

        const balance = await getTokenAccountBalance(ata);

        setUsdcBalance(balance);
        setFormattedBalance(formatUnits(balance, env.NEXT_PUBLIC_USDC_DECIMALS));
        return balance;
      } catch (error) {
        console.error("Failed to fetch Solana USDC balance", error);
        onStatus("Unable to read your USDC balance. Please retry.");
        resetBalance();
        return null;
      } finally {
        setIsFetchingBalance(false);
      }
    },
    [activeAccount, usdcMintAddress, onStatus, resetBalance],
  );

  useEffect(() => {
    if (activeAccount) {
      void refreshBalance();
    }
  }, [activeAccount, refreshBalance]);

  return {
    usdcBalance,
    formattedBalance,
    isFetchingBalance,
    refreshBalance,
    resetBalance,
  };
}
