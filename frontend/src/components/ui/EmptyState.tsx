import Link from 'next/link'

interface EmptyStateProps {
  title: string
  description: string
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
}

export default function EmptyState({ title, description, actionLabel, actionHref, onAction }: EmptyStateProps) {
  return (
    <div className="glass-card p-12 text-center my-8 max-w-xl mx-auto border border-subtle">
      <div className="w-16 h-16 rounded-2xl bg-startup-purple/10 border border-startup-purple/20 text-3xl flex items-center justify-center mx-auto mb-4">
        🔍
      </div>
      <h3 className="text-lg font-bold text-main mb-2">{title}</h3>
      <p className="text-sm text-muted mb-6 leading-relaxed">{description}</p>
      {actionLabel && (
        onAction ? (
          <button onClick={onAction} className="btn-secondary text-xs cursor-pointer">
            {actionLabel}
          </button>
        ) : actionHref ? (
          <Link href={actionHref} className="btn-secondary text-xs">
            {actionLabel}
          </Link>
        ) : null
      )}
    </div>
  )
}
