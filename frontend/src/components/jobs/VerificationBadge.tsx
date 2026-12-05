import React from 'react'
import { ShieldCheck, AlertCircle, AlertTriangle, XCircle, CheckCircle } from 'lucide-react'

interface VerificationBadgeProps {
  status?: string | null
  lastVerified?: string | null
  compact?: boolean
}

export function VerificationBadge({ status, lastVerified, compact = false }: VerificationBadgeProps) {
  const normStatus = status || 'Verified Open'

  const formattedDate = lastVerified 
    ? new Date(lastVerified).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : null

  if (normStatus === 'Verified Open') {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Verified Live
        </span>
        {!compact && formattedDate && (
          <span className="text-[10px] text-slate-400">
            Verified {formattedDate}
          </span>
        )}
      </div>
    )
  }

  if (normStatus === 'Needs Reverification' || normStatus === 'pending') {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          Needs Reverification
        </span>
        {!compact && formattedDate && (
          <span className="text-[10px] text-slate-400">
            Checked {formattedDate}
          </span>
        )}
      </div>
    )
  }

  if (normStatus === 'Link Error') {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
          <XCircle className="w-3.5 h-3.5 text-rose-400" />
          Link Broken (404)
        </span>
        {!compact && (
          <span className="text-[10px] text-rose-400/80 font-medium">
            Apply Disabled
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">
        <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
        {normStatus}
      </span>
    </div>
  )
}
