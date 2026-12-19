'use client'

import { Statistics } from '@/types'
import { Building2, Briefcase, GraduationCap, ShieldCheck, CheckCircle2, Info, Landmark, ExternalLink } from 'lucide-react'

export default function EcosystemStatistics({ stats }: { stats: Statistics | null }) {
  const defs = stats?.metric_definitions || {}

  const metrics = [
    {
      label: 'India Startup Ecosystem',
      sublabel: stats?.dpiit_count_as_of ? `DPIIT · PIB ${stats.dpiit_count_as_of}` : 'DPIIT · PIB 2026-11-09',
      value: '2.62L+',
      tooltip:
        defs.india_dpiit_recognized_startups ||
        'Official Government of India DPIIT-recognised startup total (PIB, 9 Nov 2026). National ecosystem benchmark, separate from StartupAtlas DB.',
      icon: Landmark,
      tone: 'text-[#0F172A] dark:text-slate-200 bg-secondary',
    },
    {
      label: 'StartupAtlas Directory',
      sublabel: `${stats?.companies_with_careers_pages ?? stats?.companies_with_careers_page ?? '—'} with careers URL`,
      value: stats?.total_companies ?? '—',
      tooltip: defs.total_companies || 'Unique non-deleted Indian startup profiles in the StartupAtlas database.',
      icon: Building2,
      tone: 'text-[#2563EB] dark:text-blue-400 bg-[#2563EB]/10',
    },
    {
      label: 'Verified Startups',
      sublabel: 'Meet verification policy',
      value: stats?.verified_companies ?? '—',
      tooltip: defs.verified_companies || 'Unique startups meeting StartupAtlas verification criteria.',
      icon: ShieldCheck,
      tone: 'text-[#0F766E] dark:text-teal-400 bg-[#0F766E]/10',
    },
    {
      label: 'Companies Hiring',
      sublabel: 'With verified open jobs',
      value: stats?.companies_hiring ?? '—',
      tooltip: defs.companies_hiring || 'Distinct companies with at least one Verified Open, non-expired vacancy.',
      icon: CheckCircle2,
      tone: 'text-[#0F766E] dark:text-teal-400 bg-[#0F766E]/10',
    },
    {
      label: 'Verified Live Jobs',
      sublabel: `${stats?.total_open_jobs ?? stats?.total_jobs ?? '—'} total open`,
      value: stats?.verified_open_jobs ?? stats?.live_verified_jobs ?? stats?.verified_jobs ?? '—',
      tooltip: defs.verified_open_jobs || 'Open, non-expired vacancies with Verified Open link status.',
      icon: Briefcase,
      tone: 'text-[#2563EB] dark:text-blue-400 bg-[#2563EB]/10',
    },
    {
      label: 'Fresher Opportunities',
      sublabel: 'Explicitly fresher-eligible',
      value: stats?.fresher_jobs ?? '—',
      tooltip: defs.fresher_jobs || 'Open, non-expired vacancies explicitly marked fresher_eligible = true.',
      icon: GraduationCap,
      tone: 'text-[#0F766E] dark:text-teal-400 bg-[#0F766E]/10',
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
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Cities covered: <strong className="text-main">{stats?.total_cities ?? '—'}</strong> across{' '}
            <strong className="text-main">{stats?.states_covered ?? '—'}</strong> states/UTs
          </span>
          {stats?.dpiit_source_url && (
            <a
              href={stats.dpiit_source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline"
            >
              <span>PIB DPIIT Source ({stats.dpiit_count_as_of || '2026-11-09'})</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <span>Last updated: {stats?.last_updated || '—'}</span>
      </div>
    </section>
  )
}
