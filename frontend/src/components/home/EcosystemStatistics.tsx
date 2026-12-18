'use client'

import { Statistics } from '@/types'
import { Building2, Briefcase, GraduationCap, MapPin, CheckCircle2 } from 'lucide-react'

export default function EcosystemStatistics({ stats }: { stats: Statistics | null }) {
  const metrics = [
    {
      label: 'Verified Startups',
      value: stats?.verified_companies ?? '—',
      icon: Building2,
      tone: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10',
    },
    {
      label: 'Active Jobs',
      value: stats?.total_jobs ?? '—',
      icon: Briefcase,
      tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
      label: 'Fresher Opportunities',
      value: stats?.fresher_jobs ?? '—',
      icon: GraduationCap,
      tone: 'text-violet-600 dark:text-violet-400 bg-violet-500/10',
    },
    {
      label: 'Startup Hubs',
      value: stats?.total_cities ?? '—',
      icon: MapPin,
      tone: 'text-rose-500 bg-rose-500/10',
    },
    {
      label: 'Companies Hiring',
      value: stats?.total_companies ?? stats?.verified_companies ?? '—',
      icon: CheckCircle2,
      tone: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
    },
  ]

  return (
    <section className="rounded-xl bg-surface border border-subtle px-4 py-4 shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-0 lg:divide-x divide-subtle">
        {metrics.map(m => {
          const Icon = m.icon
          return (
            <div key={m.label} className="flex items-center gap-3 lg:px-4 first:lg:pl-0 last:lg:pr-0">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${m.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-bold text-main leading-tight">{m.value}</p>
                <p className="text-[11px] text-muted truncate">{m.label}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
