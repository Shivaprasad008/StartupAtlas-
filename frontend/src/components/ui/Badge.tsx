export function FresherBadge() {
  return (
    <span className="badge badge-green flex items-center gap-1 font-semibold">
      <span>🎓</span> Fresher Friendly
    </span>
  )
}

export function VerifiedBadge({ status }: { status: string }) {
  if (status === 'verified') {
    return (
      <span className="badge badge-indigo flex items-center gap-1 text-[11px]">
        <span>✓</span> Verified Startup
      </span>
    )
  }
  return (
    <span className="badge badge-amber flex items-center gap-1 text-[11px]">
      <span>⏳</span> Unverified
    </span>
  )
}

export function WorkModeBadge({ mode }: { mode?: string | null }) {
  if (!mode) return null
  const m = mode.toLowerCase()
  if (m === 'remote') {
    return <span className="badge badge-blue">🌐 Remote</span>
  }
  if (m === 'hybrid') {
    return <span className="badge badge-purple">🏢 Hybrid</span>
  }
  return <span className="badge bg-secondary text-main border border-subtle">📍 Onsite</span>
}

export function StageBadge({ stage }: { stage?: string | null }) {
  if (!stage) return null
  return (
    <span className="badge bg-startup-purple/10 text-startup-purple border border-startup-purple/20 text-xs font-semibold">
      🚀 {stage} Stage
    </span>
  )
}

