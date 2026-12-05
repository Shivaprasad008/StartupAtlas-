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
    <section className="rounded-2xl bg-surface border border-subtle px-4 py-3.5 shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-subtle">
        {metrics.map(m => {
          const Icon = m.icon
          return (
            <div key={m.label} className="flex items-center gap-3 pt-2 sm:pt-0 sm:pl-4 first:pl-0 first:pt-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${m.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-extrabold text-main leading-tight">{m.value}</p>
                <p className="text-[11px] text-muted">{m.label}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
