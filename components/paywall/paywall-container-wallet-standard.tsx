'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { WalletAccount } from '@wallet-standard/base'
import type { WalletWithSolanaFeatures } from '@solana/wallet-standard-features'
import { env } from '@/lib/env'
import { getUsdcMintPk } from '@/lib/solana'
import { PriceBox } from './price-box'
import { StatusMessage } from './status-message'
import { ActionButton } from './action-button'
import { usePaymentCheck } from './hooks/use-payment-check'
import {
  useWalletOptions,
  useSilentWalletConnection,
  useSolanaBalance,
  useSolanaSigner,
  useWalletEvents,
  usePaymentFlow,
  getStandardConnectFeature,
  getStandardDisconnectFeature,
  type WalletOption,
} from './hooks/wallet-standard'

export function PaywallContainerWalletStandard() {
  const [status, setStatus] = useState<string>('')
  const [hideBalance, setHideBalance] = useState(true)

  const walletOptions = useWalletOptions()
  const [selectedWalletValue, setSelectedWalletValue] = useState<string>('')
  const [activeWallet, setActiveWallet] = useState<WalletWithSolanaFeatures | null>(null)
  const [activeAccount, setActiveAccount] = useState<WalletAccount | null>(null)
  const attemptedSilentConnectWalletsRef = useRef<Set<string>>(new Set())

  const formattedAmount = env.NEXT_PUBLIC_PAYMENT_AMOUNT_USD.toFixed(2)
  const usdcMintAddress = getUsdcMintPk()
  const network = env.NEXT_PUBLIC_NETWORK
  const chainName = network === 'solana-devnet' ? 'Solana Devnet' : 'Solana Mainnet'
  const targetChain = network === 'solana-devnet' ? ('solana:devnet' as const) : ('solana:mainnet' as const)

  const { usdcBalance, formattedBalance, isFetchingBalance, refreshBalance, resetBalance } = useSolanaBalance({
    activeAccount,
    usdcMintAddress,
    onStatus: setStatus,
  })

  const walletSigner = useSolanaSigner({
    activeWallet,
    activeAccount,
    targetChain,
  })

  const paymentFlow = usePaymentFlow({
    signer: walletSigner,
    onSuccess: () => {
      setStatus('Payment successful!')
    },
  })

  usePaymentCheck()

  // Auto-select first wallet if only one is available
  useEffect(() => {
    if (!selectedWalletValue && walletOptions.length === 1) {
      setSelectedWalletValue(walletOptions[0].value)
    }
  }, [walletOptions, selectedWalletValue])

  // Clean up if active wallet is unregistered
  useEffect(() => {
    if (!activeWallet) {
      return
    }

    if (!walletOptions.some(option => option.wallet === activeWallet)) {
      setActiveWallet(null)
      setActiveAccount(null)
      setSelectedWalletValue('')
      resetBalance()
    }
  }, [walletOptions, activeWallet, resetBalance])

  useSilentWalletConnection({
    walletOptions,
    activeWallet,
    targetChain,
    attemptedSilentConnectWalletsRef,
    setSelectedWalletValue,
    setActiveWallet,
    setActiveAccount,
    refreshBalance,
    setStatus,
  })

  useWalletEvents({
    activeWallet,
    targetChain,
    chainName,
    setActiveWallet,
    setActiveAccount,
    setSelectedWalletValue,
    setStatus,
    resetBalance,
    refreshBalance,
  })

  const handleConnect = useCallback(async () => {
    const wallet = walletOptions.find((option: WalletOption) => option.value === selectedWalletValue)?.wallet
    if (!wallet) {
      setStatus('Select a Solana wallet to continue.')
      return
    }

    const connectFeature = getStandardConnectFeature(wallet)
    if (!connectFeature) {
      setStatus('Selected wallet does not support standard connect.')
      return
    }

    try {
      setStatus('Connecting to wallet...')
      const { accounts } = await connectFeature.connect()
      if (!accounts?.length) {
        throw new Error('Wallet did not provide any accounts.')
      }

      const matchingAccount = accounts.find((account: WalletAccount) => account.chains?.includes(targetChain)) ?? accounts[0]

      setActiveWallet(wallet)
      setActiveAccount(matchingAccount)
      setStatus('')
      await refreshBalance(matchingAccount)
    } catch (error) {
      console.error('Failed to connect wallet', error)
      setStatus(error instanceof Error ? error.message : 'Failed to connect wallet.')
    }
  }, [walletOptions, selectedWalletValue, targetChain, refreshBalance])

  const handleDisconnect = useCallback(async () => {
    const disconnectFeature = activeWallet && getStandardDisconnectFeature(activeWallet)
    if (disconnectFeature) {
      await disconnectFeature.disconnect().catch(console.error)
    }

    setActiveWallet(null)
    setActiveAccount(null)
    resetBalance()
    setStatus('')
  }, [activeWallet, resetBalance])

  const buttonText = activeAccount
    ? (paymentFlow.buttonText || `Pay $${formattedAmount} USDC`)
    : 'Connect Wallet'

  const handleAction = async () => {
    if (!activeAccount) {
      await handleConnect()
    } else {
      await paymentFlow.handlePayment()
    }
  }

  // Combine status messages from connection and payment flows
  const displayStatus = status || paymentFlow.statusMessage
  const displayStatusType = status ? (status.includes('failed') || status.includes('error') ? 'error' : 'info') : paymentFlow.statusType

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[linear-gradient(135deg,#14F195_0%,#9945FF_100%)]">
      <div className="bg-white rounded-2xl shadow-2xl max-w-[480px] w-full p-12 text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-3">Payment Required</h1>

        <p className="text-base text-gray-600 mb-8 leading-relaxed">
          Connect your Solana wallet and pay with USDC to access this protected content
        </p>

        <PriceBox />

        {/* Wallet Selection */}
        {!activeAccount && walletOptions.length > 0 && (
          <div className="mb-4">
            <select
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none transition-colors"
              value={selectedWalletValue}
              onChange={event => setSelectedWalletValue(event.target.value)}
            >
              <option value="" disabled>
                Select a wallet
              </option>
              {walletOptions.map(option => (
                <option value={option.value} key={option.value}>
                  {option.wallet.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Wallet Address Display */}
        {activeAccount && (
          <div className="mb-4 p-4 bg-gray-50 rounded-xl">
            <div className="text-xs text-gray-500 mb-1">Connected Wallet</div>
            <div className="text-sm font-mono text-gray-900">
              {activeAccount.address.slice(0, 6)}...{activeAccount.address.slice(-4)}
            </div>
          </div>
        )}

        {/* Balance Display */}
        {activeAccount && (
          <div className="mb-4 p-4 bg-gray-50 rounded-xl flex justify-between items-center">
            <span className="text-sm text-gray-600">Available balance:</span>
            <button
              className="text-sm font-semibold text-gray-900 hover:text-purple-600 transition-colors"
              onClick={() => setHideBalance(prev => !prev)}
            >
              {!hideBalance && formattedBalance
                ? `${formattedBalance} USDC`
                : isFetchingBalance
                  ? 'Loading...'
                  : '••••• USDC'}
            </button>
          </div>
        )}

        <StatusMessage message={displayStatus} type={displayStatusType} />

        <div className="flex gap-3">
          {activeAccount && (
            <button
              className="flex-1 px-6 py-4 bg-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-300 transition-colors"
              onClick={handleDisconnect}
            >
              Disconnect
            </button>
          )}
          <ActionButton
            text={buttonText}
            onClick={handleAction}
            disabled={!activeAccount && !selectedWalletValue}
            isLoading={paymentFlow.isLoading}
            className={activeAccount ? 'flex-1' : 'w-full'}
          />
        </div>

        {!walletOptions.length && (
          <div className="mt-6 text-sm text-gray-600">
            Install a Solana wallet such as Phantom, Solflare, or Backpack to continue, then refresh this page.
          </div>
        )}

        <div className="mt-8 pt-6 border-t-2 border-gray-100 text-xs text-gray-500">
          <div className="font-semibold text-gray-600 mb-1.5">Network: {chainName}</div>
          <div>Powered by Wallet Standard + x402 Protocol</div>
        </div>
      </div>
    </div>
  )
}
