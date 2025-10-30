import { useMemo } from "react";
import { address as toAddress } from "gill";
import type { WalletAccount } from "@wallet-standard/base";
import type { WalletWithSolanaFeatures } from "@solana/wallet-standard-features";

import { getSolanaSignTransactionFeature } from "./features";

type Params = {
  activeWallet: WalletWithSolanaFeatures | null;
  activeAccount: WalletAccount | null;
  targetChain: "solana:mainnet" | "solana:devnet";
};

export type WalletStandardSigner = {
  address: string;
  signTransaction: (serializedTransaction: Uint8Array) => Promise<Uint8Array>;
  signAndSendTransaction?: (serializedTransaction: Uint8Array) => Promise<string>;
};

/**
 * Derives a transaction signer that proxies requests to the connected Solana wallet.
 *
 * @param params - Hook parameters defining the active wallet/account and chain target.
 * @param params.activeWallet - Wallet currently selected by the user.
 * @param params.activeAccount - Account inside the wallet authorised for signing.
 * @param params.targetChain - Identifier of the Solana cluster to sign transactions for.
 * @returns A transaction signer or null when the wallet cannot sign.
 */
export function useSolanaSigner({
  activeWallet,
  activeAccount,
  targetChain,
}: Params): WalletStandardSigner | null {
  return useMemo(() => {
    if (!activeWallet || !activeAccount) {
      return null;
    }

    const signFeature = getSolanaSignTransactionFeature(activeWallet);
    if (!signFeature) {
      return null;
    }

    return {
      address: activeAccount.address,
      async signTransaction(serializedTransaction: Uint8Array): Promise<Uint8Array> {
        const [signed] = await signFeature.signTransaction({
          account: activeAccount,
          transaction: serializedTransaction,
          chain: targetChain,
        });

        return new Uint8Array(signed.signedTransaction);
      },
    };
  }, [activeWallet, activeAccount, targetChain]);
}
