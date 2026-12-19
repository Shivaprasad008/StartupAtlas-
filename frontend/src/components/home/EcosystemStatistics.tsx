'use client'

import { Statistics } from '@/types'
import { Building2, Briefcase, GraduationCap, MapPin, CheckCircle2, Info, Landmark } from 'lucide-react'

export default function EcosystemStatistics({ stats }: { stats: Statistics | null }) {
  const defs = stats?.metric_definitions || {}

  const metrics = [
    {
      label: 'DPIIT National Benchmark',
      sublabel: stats?.dpiit_benchmark_date ? `PIB · ${stats.dpiit_benchmark_date}` : 'PIB · 9 Nov 2026',
      value: stats?.dpiit_national_benchmark ? '2.62L+' : '2.62L+',
      tooltip:
        defs.dpiit_national_benchmark ||
        'Official Government of India DPIIT-recognised startup total (PIB, 9 Nov 2026). National ecosystem benchmark, not StartupAtlas DB count.',
      icon: Landmark,
      tone: 'text-[#0F172A] dark:text-slate-200 bg-secondary',
    },
    {
      label: 'StartupAtlas Directory',
      sublabel: `${stats?.verified_companies ?? '—'} verified`,
      value: stats?.total_companies ?? '—',
      tooltip: defs.total_companies || 'Distinct Indian startup profiles currently stored in the StartupAtlas database.',
      icon: Building2,
      tone: 'text-[#2563EB] dark:text-blue-400 bg-[#2563EB]/10',
    },
    {
      label: 'Companies Hiring',
      sublabel: 'With open roles',
      value: stats?.companies_hiring ?? '—',
      tooltip: defs.companies_hiring || 'Distinct startups with at least one verified open, non-expired vacancy.',
      icon: CheckCircle2,
      tone: 'text-[#0F766E] dark:text-teal-400 bg-[#0F766E]/10',
    },
    {
      label: 'Live Verified Jobs',
      sublabel: `${stats?.total_jobs ?? '—'} total open`,
      value: stats?.live_verified_jobs ?? stats?.verified_jobs ?? '—',
      tooltip: defs.live_verified_jobs || 'Open, non-expired vacancies with Verified Open link status.',
      icon: Briefcase,
      tone: 'text-[#2563EB] dark:text-blue-400 bg-[#2563EB]/10',
    },
    {
      label: 'Fresher Roles',
      sublabel: `${stats?.internship_jobs ?? 0} internships`,
      value: stats?.fresher_jobs ?? '—',
      tooltip: defs.fresher_jobs || 'Open, non-expired vacancies explicitly marked fresher-eligible.',
      icon: GraduationCap,
      tone: 'text-[#0F766E] dark:text-teal-400 bg-[#0F766E]/10',
    },
    {
      label: 'India Coverage',
      sublabel: `${stats?.total_cities ?? '—'} cities`,
      value: stats?.states_covered !== undefined ? `${stats.states_covered} States` : '—',
      tooltip: defs.states_covered || 'Distinct Indian States/UTs and cities with imported startup records.',
      icon: MapPin,
      tone: 'text-[#0F172A] dark:text-slate-300 bg-secondary',
    },
  ]

  return (
    <section className="rounded-lg bg-surface border border-subtle px-4 py-3 shadow-sm space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 lg:gap-0 lg:divide-x divide-subtle">
        {metrics.map(m => {
          const Icon = m.icon
          return (
            <div
              key={m.label}
              title={m.tooltip}
              className="flex items-center gap-2.5 lg:px-3 first:lg:pl-0 last:lg:pr-0"
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${m.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-main leading-tight flex items-center gap-1">
                  <span>{m.value}</span>
                  <Info className="w-3 h-3 text-muted opacity-60 flex-shrink-0" />
                </p>
                <p className="text-[11px] font-medium text-main truncate">{m.label}</p>
                <p className="text-[10px] text-muted truncate">{m.sublabel}</p>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-subtle text-[11px] text-muted">
        <span>
          National benchmark ({stats?.dpiit_benchmark_source || 'PIB, Govt. of India'}) is separate from StartupAtlas
          database counts.
        </span>
        <span>Last updated: {stats?.last_updated || '—'}</span>
      </div>
    </section>
  )
}
