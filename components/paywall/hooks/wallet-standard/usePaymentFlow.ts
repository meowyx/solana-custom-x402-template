import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { address, type Address } from 'gill'
import { env } from '@/lib/env'
import {
  getUsdcMintPk,
  getTreasuryPk,
  getAssociatedTokenAddress,
  createTransferCheckedInstruction,
  createAssociatedTokenAccountInstruction,
  tokenAccountExists,
  confirmTransaction,
  getClient,
  getTokenAccountBalance,
} from '@/lib/solana'
import { buildPaymentHeader } from '@/lib/x402'
import type { WalletStandardSigner } from './useSolanaSigner'

const CONFIRMATION_DELAY_MS = 2000
const REDIRECT_DELAY_MS = 1500

type StatusType = 'success' | 'error' | 'info' | null

interface UsePaymentFlowReturn {
  isLoading: boolean
  buttonText: string
  handlePayment: () => Promise<void>
  showStatus: (message: string, type: StatusType) => void
  statusMessage: string
  statusType: StatusType
}

interface Params {
  signer: WalletStandardSigner | null
  onSuccess?: () => void
}

function getErrorMessage(error: unknown): string {
  const errorMsg = error instanceof Error ? error.message : ''

  if (errorMsg.includes('already been processed')) {
    return 'Transaction was already sent. Please manually refresh the page.'
  }

  if (errorMsg.includes('0x1') || errorMsg.includes('insufficient')) {
    return 'Insufficient USDC balance. Get devnet USDC at: https://faucet.circle.com/'
  }

  if (errorMsg.includes('User rejected') || errorMsg.includes('cancelled')) {
    return 'Transaction cancelled by user.'
  }

  if (errorMsg.includes('Payment verification failed')) {
    return 'Payment was sent but verification failed. Check console for details, then manually refresh to see if it worked.'
  }

  return `Payment failed: ${errorMsg || 'Unknown error'}`
}

/**
 * Payment flow hook for wallet-standard signers.
 * Handles the entire payment process from balance check to server verification.
 *
 * @param params - Hook parameters
 * @param params.signer - Wallet-standard signer instance
 * @param params.onSuccess - Optional callback called on successful payment
 * @returns Payment flow state and handlers
 */
export function usePaymentFlow({ signer, onSuccess }: Params): UsePaymentFlowReturn {
  const router = useRouter()
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [statusType, setStatusType] = useState<StatusType>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [buttonText, setButtonText] = useState('')

  const showStatus = (message: string, type: StatusType) => {
    setStatusMessage(message)
    setStatusType(type)
    if (type === 'error') {
      console.error(message)
    }
  }

  const handlePayment = async () => {
    if (!signer) {
      showStatus('Please connect your wallet first', 'error')
      return
    }

    setIsLoading(true)
    setButtonText('Processing Payment...')
    showStatus('Creating transaction...', 'info')

    try {
      const treasuryPk = getTreasuryPk()
      const usdcMint = getUsdcMintPk()
      const usdcAmount = Math.floor(env.NEXT_PUBLIC_PAYMENT_AMOUNT_USD * Math.pow(10, env.NEXT_PUBLIC_USDC_DECIMALS))
      const formattedAmount = env.NEXT_PUBLIC_PAYMENT_AMOUNT_USD.toFixed(2)

      showStatus('Finding token accounts...', 'info')

      const ownerAddress: Address = address(signer.address)

      const senderTokenAccount = await getAssociatedTokenAddress(usdcMint, ownerAddress)
      const treasuryTokenAccount = await getAssociatedTokenAddress(usdcMint, treasuryPk)

      showStatus('Checking USDC balance...', 'info')

      // Check if sender's token account exists
      const senderAccountExists = await tokenAccountExists(senderTokenAccount)

      if (!senderAccountExists) {
        throw new Error(
          `You don't have a USDC token account yet. Please get devnet USDC first at: https://faucet.circle.com/\n\nOnce you request USDC from the faucet, it will automatically create your token account.`
        )
      }

      const balance = await getTokenAccountBalance(senderTokenAccount)

      if (balance < BigInt(usdcAmount)) {
        const balanceFormatted = (Number(balance) / Math.pow(10, env.NEXT_PUBLIC_USDC_DECIMALS)).toFixed(2)
        throw new Error(
          `Insufficient USDC balance. You have ${balanceFormatted} USDC but need ${formattedAmount} USDC. Get devnet USDC at: https://faucet.circle.com/`
        )
      }

      showStatus('Building transaction...', 'info')

      // Build array of instructions - may need to create treasury token account first
      const instructions = []

      // Check if treasury token account exists, if not, create it
      const treasuryAccountExists = await tokenAccountExists(treasuryTokenAccount)
      if (!treasuryAccountExists) {
        showStatus('Creating treasury token account...', 'info')
        const createAccountIx = createAssociatedTokenAccountInstruction({
          payer: ownerAddress,
          associatedToken: treasuryTokenAccount,
          owner: treasuryPk,
          mint: usdcMint,
        })
        instructions.push(createAccountIx)
      }

      // Add transfer instruction
      const transferInstruction = createTransferCheckedInstruction({
        source: senderTokenAccount,
        mint: usdcMint,
        destination: treasuryTokenAccount,
        owner: ownerAddress,
        amount: BigInt(usdcAmount),
        decimals: env.NEXT_PUBLIC_USDC_DECIMALS,
      })
      instructions.push(transferInstruction)

      const { rpc } = getClient()
      const { value: latestBlockhash } = await rpc.getLatestBlockhash().send()

      // Build transaction for wallet-standard signing
      // We need to serialize the instructions into a transaction
      const { Transaction, PublicKey, TransactionInstruction } = await import('@solana/web3.js')

      const transaction = new Transaction()
      transaction.feePayer = new PublicKey(signer.address)
      transaction.recentBlockhash = latestBlockhash.blockhash

      // Convert all Gill instructions to web3.js format and add to transaction
      for (const instruction of instructions) {
        const web3Instruction = new TransactionInstruction({
          programId: new PublicKey(instruction.programAddress),
          keys: (instruction.accounts || []).map((acc) => ({
            pubkey: new PublicKey(acc.address),
            isSigner: acc.role === 2,
            isWritable: acc.role === 1 || acc.role === 2,
          })),
          data: Buffer.from(instruction.data || new Uint8Array()),
        })
        transaction.add(web3Instruction)
      }

      showStatus('Please approve the transaction in your wallet...', 'info')

      // Sign transaction using wallet-standard
      // Use serialize() instead of serializeMessage() to create a properly formatted transaction
      const serializedTransaction = transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false
      })
      let signedTransactionBytes: Uint8Array

      try {
        signedTransactionBytes = await signer.signTransaction(serializedTransaction)
      } catch (signError) {
        const errorMsg = signError instanceof Error ? signError.message : ''
        if (errorMsg.includes('User rejected') || errorMsg.includes('cancelled')) {
          throw new Error('Transaction cancelled by user.')
        }
        throw signError
      }

      showStatus('Sending transaction...', 'info')

      // Send the signed transaction
      // Convert Uint8Array to base64 string since we're using encoding: 'base64'
      const base64Transaction = Buffer.from(signedTransactionBytes).toString('base64')
      const signature = await rpc
        .sendTransaction(base64Transaction, { encoding: 'base64', skipPreflight: false })
        .send()

      showStatus('Confirming transaction...', 'info')
      await confirmTransaction(signature)

      await new Promise((resolve) => setTimeout(resolve, CONFIRMATION_DELAY_MS))

      const paymentHeader = buildPaymentHeader({
        signature,
        from: signer.address,
        to: env.NEXT_PUBLIC_TREASURY_ADDRESS,
        amount: usdcAmount.toString(),
        token: env.NEXT_PUBLIC_USDC_DEVNET_MINT,
      })

      showStatus('Verifying payment with server...', 'info')

      const resource = '/protected'

      const response = await fetch(resource, {
        method: 'GET',
        headers: {
          'X-PAYMENT': paymentHeader,
        },
      })

      if (response.ok) {
        showStatus('Payment successful! Redirecting...', 'success')
        setButtonText('Success! Redirecting...')

        if (onSuccess) {
          onSuccess()
        }

        setTimeout(() => {
          router.push('/protected')
        }, REDIRECT_DELAY_MS)
      } else {
        const errorText = await response.text()
        console.error('❌ Payment verification failed!')
        console.error('Response Status:', response.status)
        console.error('Response Body:', errorText)

        throw new Error('Payment verification failed. Check console for details.')
      }
    } catch (error) {
      console.error('Payment error:', error)
      showStatus(getErrorMessage(error), 'error')
      setButtonText('Retry Payment')
    } finally {
      setIsLoading(false)
    }
  }

  return {
    isLoading,
    buttonText,
    handlePayment,
    showStatus,
    statusMessage,
    statusType,
  }
}
