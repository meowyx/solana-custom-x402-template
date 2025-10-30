'use client'

import { useState } from 'react'
import Link from 'next/link'

const CAT_GIFS = [
  {
    url: 'https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif',
    caption: 'You made it! 🐱💰',
  },
  {
    url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif',
    caption: 'Party time! 🎉🐱',
  },
  {
    url: 'https://media.giphy.com/media/3oriO0OEd9QIDdllqo/giphy.gif',
    caption: 'Money cat approves! 💵🐱',
  },
  {
    url: 'https://media.giphy.com/media/12NUbkX6p4xOO4/giphy.gif',
    caption: 'So excited! 🎊🐱',
  },
]

export default function ProtectedPage() {
  const [currentCatIndex, setCurrentCatIndex] = useState(Math.floor(Math.random() * CAT_GIFS.length))

  const nextCat = () => {
    setCurrentCatIndex((prev) => (prev + 1) % CAT_GIFS.length)
  }

  const previousCat = () => {
    setCurrentCatIndex((prev) => (prev - 1 + CAT_GIFS.length) % CAT_GIFS.length)
  }

  const handleTestPaywallAgain = async () => {
    await fetch('/api/clear-payment', { method: 'POST' })
    window.location.href = '/protected'   //from gui: let's use nextjs navigations or redirects instead
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#14F195] to-[#9945FF] font-sans">
      <main className="flex w-full max-w-2xl flex-col items-center justify-center p-8">
        <div className="bg-white rounded-2xl shadow-2xl p-12 text-center">
          <div className="mb-6">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>

          <h1 className="text-4xl font-bold text-gray-900 mb-4">You&apos;re In! 🎉</h1>

          <p className="text-xl text-gray-600 mb-4">
            Nice! Your payment went through. Welcome to the other side.
          </p>

          {/* Interactive Celebration Cat Gif */}
          <div className="mb-8">
            <div className="relative animate-bounce-slow">
              <div className="relative rounded-2xl overflow-hidden shadow-lg border-4 border-purple-300 max-w-md mx-auto">
                <img
                  key={currentCatIndex}
                  src={CAT_GIFS[currentCatIndex].url}
                  alt="Celebration Cat"
                  className="w-full h-auto transition-opacity duration-300"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4">
                  <p className="text-white text-center font-bold text-lg">{CAT_GIFS[currentCatIndex].caption}</p>
                </div>
              </div>

              {/* Navigation buttons */}
              <button
                onClick={previousCat}
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white text-gray-800 rounded-full p-3 shadow-lg transition-all hover:scale-110"
                aria-label="Previous cat"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <button
                onClick={nextCat}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white text-gray-800 rounded-full p-3 shadow-lg transition-all hover:scale-110"
                aria-label="Next cat"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            {/* Cat counter */}
            <div className="text-center mt-4">
              <div className="inline-flex items-center gap-2 bg-purple-100 px-4 py-2 rounded-full">
                <span className="text-sm font-semibold text-purple-700">
                  Cat {currentCatIndex + 1} of {CAT_GIFS.length}
                </span>
                <button
                  onClick={nextCat}
                  className="text-xs bg-purple-200 hover:bg-purple-300 text-purple-700 px-3 py-1 rounded-full transition-colors font-medium"
                >
                  Next Cat 🐱
                </button>
              </div>
            </div>
          </div>

          {/* Premium Content Box */}
          <div className="bg-gradient-to-br from-purple-50 to-green-50 rounded-xl p-8 mb-8 border-2 border-purple-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">🔓 What Just Happened?</h2>
            <div className="space-y-4 text-gray-700 leading-relaxed">
              <p>
                You just paid <span className="font-semibold text-purple-600">$0.01</span> to access this page.
                No signup, no email, no password. Just wallet → pay → done.
              </p>
              <p>
                This works using <span className="font-semibold">x402</span> - basically HTTP&apos;s version of a paywall.
                Your payment was verified on Solana&apos;s blockchain in real-time, and you got instant access.
              </p>
              <p className="text-sm bg-white/50 p-4 rounded-lg border border-purple-200">
                <span className="font-semibold">💡 Why this matters:</span> Imagine APIs, articles, AI tools, or any digital content
                you could access for pennies without creating an account. That&apos;s the idea.
              </p>
              <p className="text-sm text-gray-600">
                Your access lasts 24 hours. After that, just pay another penny if you want back in.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors">
              <div className="text-2xl font-bold text-green-600">$0.01</div>
              <div className="text-sm text-gray-600 mt-1">What you paid</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors">
              <div className="text-2xl font-bold text-blue-600">~2s</div>
              <div className="text-sm text-gray-600 mt-1">Payment time</div>
            </div>
          </div>

          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/"
              className="px-6 py-3 bg-gradient-to-r from-[#14F195] to-[#9945FF] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity"
            >
              ← Back Home
            </Link>
            <button
              onClick={handleTestPaywallAgain}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition-colors"
            >
              Try Again 🔄
            </button>
          </div>

          <p className="text-center text-sm text-gray-500 mt-6">
            Built with Solana • Wallet Standard • Next.js
          </p>
        </div>
      </main>
    </div>
  )
}
