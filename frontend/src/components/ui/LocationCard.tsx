import Link from 'next/link'
import { MapPin, ArrowRight } from 'lucide-react'

export interface LocationCardProps {
  city: string
  jobCount?: number | string
  companyCount?: number | string
  color: string
  state?: string
  href?: string
}

export default function LocationCard({
  city,
  jobCount,
  companyCount,
  color,
  state,
  href
}: LocationCardProps) {
  const destination = href || `/jobs?city=${encodeURIComponent(city)}`

  return (
    <Link
      href={destination}
      className="glass-panel p-3.5 rounded-xl border border-subtle hover:border-hover transition-all duration-200 group flex flex-col justify-between relative overflow-hidden"
      style={{
        borderTop: `3px solid ${color}`
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div 
            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${color}18`, color }}
          >
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-main group-hover:text-startup-purple transition-colors truncate">
              {city}
            </h3>
            {state && <p className="text-[10px] text-dim truncate">{state}</p>}
          </div>
        </div>
        <ArrowRight className="w-3 h-3 text-dim opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
      </div>

      <div className="mt-3 pt-2 border-t border-subtle flex items-center justify-between text-[11px]">
        {jobCount !== undefined && (
          <span className="font-semibold" style={{ color }}>
            {jobCount}
          </span>
        )}
        {companyCount !== undefined && (
          <span className="text-dim text-[10px]">
            {companyCount} Startups
          </span>
        )}
      </div>
    </Link>

  )
}
