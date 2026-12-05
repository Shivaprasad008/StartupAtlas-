'use client'

import { AlertCircle, RotateCcw } from 'lucide-react'

interface ErrorStateProps {
  title?: string
  message?: string
  onRetry?: () => void
  className?: string
}

export default function ErrorState({
  title = 'Unable to Load Live Data',
  message = 'We encountered an issue communicating with the verified backend service. Please check your network or try again.',
  onRetry,
  className = ''
}: ErrorStateProps) {
  return (
    <div className={`glass-panel p-6 sm:p-8 rounded-xl border border-red-500/20 text-center max-w-lg mx-auto my-6 ${className}`}>
      <div className="w-12 h-12 rounded-full bg-red-500/10 text-startup-coral flex items-center justify-center mx-auto mb-3">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-main mb-1.5">{title}</h3>
      <p className="text-xs text-muted leading-relaxed mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn-secondary text-xs py-2 px-4 inline-flex items-center gap-1.5 mx-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry Request</span>
        </button>
      )}
    </div>
  )
}
