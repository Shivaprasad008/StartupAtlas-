import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

interface SectionHeaderProps {
  title: string
  subtitle?: string
  icon?: React.ReactNode
  badge?: string
  actionLabel?: string
  actionHref?: string
  className?: string
}

export default function SectionHeader({
  title,
  subtitle,
  icon,
  badge,
  actionLabel,
  actionHref,
  className = ''
}: SectionHeaderProps) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 ${className}`}>
      <div>
        <div className="flex items-center gap-2">
          {icon && <span className="text-startup-purple">{icon}</span>}
          <h2 className="text-base sm:text-lg font-bold text-main tracking-tight">
            {title}
          </h2>
          {badge && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-startup-purple">
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-xs text-muted mt-0.5">{subtitle}</p>
        )}
      </div>

      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="text-xs text-startup-purple hover:underline flex items-center gap-1 font-semibold flex-shrink-0 group"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      )}
    </div>
  )
}
