import Link from 'next/link'
import { DomainMeta } from '@/lib/branding'

interface DomainChipProps {
  domain: DomainMeta
  count?: number | string
  active?: boolean
  onClick?: () => void
  href?: string
}

export default function DomainChip({
  domain,
  count,
  active = false,
  onClick,
  href
}: DomainChipProps) {
  const content = (
    <div
      onClick={onClick}
      className={`domain-chip ${domain.chipClass} cursor-pointer hover:scale-105 transition-all p-2 rounded-lg flex items-center justify-between gap-2.5 ${
        active ? 'ring-2 ring-startup-purple shadow-sm' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="text-sm">{domain.icon}</span>
        <span className="font-semibold text-xs truncate">{domain.name}</span>
      </div>
      {count !== undefined && (
        <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/20 text-white/80 font-mono">
          {count}
        </span>
      )}
    </div>
  )

  const destination = href || domain.queryUrl || `/jobs?industry=${domain.slug}`

  if (onClick) {
    return content
  }

  return (
    <Link href={destination} className="block no-underline">
      {content}
    </Link>
  )
}
