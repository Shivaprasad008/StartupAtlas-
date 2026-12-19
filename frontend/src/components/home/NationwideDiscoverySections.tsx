'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import CompanyLogo from '@/components/companies/CompanyLogo'
import { JobService } from '@/services/job-service'
import { IndustryCount, JobListItem, LocationCount, StateBenchmarkItem } from '@/types'
import {
  ArrowRight,
  Briefcase,
  Building2,
  GraduationCap,
  Layers,
  MapPin,
  Search,
} from 'lucide-react'

export default function NationwideDiscoverySections() {
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [industries, setIndustries] = useState<IndustryCount[]>([])
  const [fresherJobs, setFresherJobs] = useState<JobListItem[]>([])
  const [states, setStates] = useState<StateBenchmarkItem[]>([])
  const [citySearch, setCitySearch] = useState('')
  const [stateSearch, setStateSearch] = useState('')
  const [showAllStates, setShowAllStates] = useState(false)

  useEffect(() => {
    JobService.getLocations().then(setLocations).catch(() => setLocations([]))
    JobService.getIndustries().then(setIndustries).catch(() => setIndustries([]))
    JobService.getFeaturedJobs({ fresher_only: true, limit: 6, max_per_company: 1 })
      .then(res => setFresherJobs(res.items || []))
      .catch(() => setFresherJobs([]))
    JobService.getStateBenchmarks()
      .then(res => setStates(res.regions || []))
      .catch(() => setStates([]))
  }, [])

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase()
    const list = q
      ? locations.filter(
          l =>
            l.city.toLowerCase().includes(q) ||
            (l.state && l.state.toLowerCase().includes(q)),
        )
      : locations
    return list.slice(0, 12)
  }, [locations, citySearch])

  const topIndustries = useMemo(() => industries.filter(i => i.company_count > 0).slice(0, 12), [industries])

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase()
    const sorted = [...states].sort(
      (a, b) =>
        b.startupatlas_verified_companies - a.startupatlas_verified_companies ||
        b.open_verified_jobs - a.open_verified_jobs ||
        b.dpiit_recognised_count - a.dpiit_recognised_count,
    )
    const list = q ? sorted.filter(s => s.state.toLowerCase().includes(q)) : sorted
    return showAllStates || q ? list : list.slice(0, 12)
  }, [states, stateSearch, showAllStates])

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* Explore Startups by City */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
              Explore Startups by City
            </h2>
            <p className="text-sm text-muted">
              Browse Indian startup hubs and active open roles derived from our verified directory.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={citySearch}
              onChange={e => setCitySearch(e.target.value)}
              placeholder="Filter cities..."
              className="w-full pl-8 pr-3 py-2 rounded-md bg-surface border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filteredCities.map(loc => (
            <Link
              key={`${loc.city}-${loc.state || ''}`}
              href={`/companies?city=${encodeURIComponent(loc.city)}`}
              className="rounded-lg bg-surface border border-subtle hover:border-[#2563EB]/40 p-3.5 transition-colors shadow-sm"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-main">
                <MapPin className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span className="truncate">{loc.city}</span>
              </div>
              {loc.state && <p className="text-[11px] text-muted mt-0.5 truncate">{loc.state}</p>}
              <div className="flex items-center justify-between text-xs text-muted mt-2.5 pt-2 border-t border-subtle">
                <span>{loc.company_count} startups</span>
                <span className="text-[#0F766E] dark:text-teal-400 font-medium">{loc.job_count} jobs</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Explore by Industry */}
      {topIndustries.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Explore by Industry
              </h2>
              <p className="text-sm text-muted">
                Discover startups building across fintech, SaaS, AI/ML, healthtech, and deep tech.
              </p>
            </div>
            <Link
              href="/industries"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
            >
              <span>All Industries</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {topIndustries.map(ind => (
              <Link
                key={ind.id}
                href={`/companies?industry=${encodeURIComponent(ind.slug)}`}
                className="rounded-lg bg-surface border border-subtle hover:border-[#2563EB]/40 p-3.5 flex items-center justify-between gap-2 transition-colors shadow-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-4 h-4 text-[#0F766E] dark:text-teal-400 flex-shrink-0" />
                  <span className="text-sm font-medium text-main truncate">{ind.name}</span>
                </div>
                <span className="text-xs font-semibold text-muted flex-shrink-0">{ind.company_count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Opportunities for Freshers */}
      {fresherJobs.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Opportunities for Freshers &amp; Interns
              </h2>
              <p className="text-sm text-muted">
                Entry-level roles and internships explicitly marked fresher-eligible across Indian startups.
              </p>
            </div>
            <Link
              href="/jobs?fresher_only=true"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
            >
              <span>All Fresher Roles</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {fresherJobs.map(job => {
              const cname = job.company?.name || 'Startup'
              return (
                <Link
                  key={job.id}
                  href={`/jobs/${job.id}`}
                  className="rounded-lg bg-surface border border-subtle hover:border-[#0F766E]/40 p-4 space-y-2.5 shadow-sm transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CompanyLogo
                      name={cname}
                      logoUrl={job.company?.logo_url}
                      websiteUrl={job.company?.website_url}
                      sizeClass="w-9 h-9"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-main truncate">{job.title}</p>
                      <p className="text-xs text-muted truncate">{cname}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 font-medium">
                      <GraduationCap className="w-3 h-3" /> Fresher / Entry
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary">
                      <MapPin className="w-3 h-3" /> {job.city || job.location_text || 'India'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary">
                      <Briefcase className="w-3 h-3" /> {job.work_mode || 'Onsite'}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Explore Startups Across All States */}
      {states.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Explore Startups Across All States &amp; UTs
              </h2>
              <p className="text-sm text-muted">
                All 36 Indian States and Union Territories with StartupAtlas directory counts and official DPIIT benchmarks.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={stateSearch}
                onChange={e => setStateSearch(e.target.value)}
                placeholder="Search state or UT..."
                className="w-full pl-8 pr-3 py-2 rounded-md bg-surface border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredStates.map(region => (
              <Link
                key={region.state}
                href={`/companies?state=${encodeURIComponent(region.state)}`}
                className="rounded-lg bg-surface border border-subtle hover:border-[#2563EB]/40 p-3.5 transition-colors shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                    <span className="text-sm font-semibold text-main truncate">{region.state}</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-secondary text-muted">
                    {region.region_type === 'union_territory' ? 'UT' : 'State'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 pt-2 border-t border-subtle text-[11px]">
                  <div>
                    <p className="font-semibold text-main">{region.startupatlas_verified_companies}</p>
                    <p className="text-muted">In Directory</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0F766E] dark:text-teal-400">{region.open_verified_jobs}</p>
                    <p className="text-muted">Open Jobs</p>
                  </div>
                  <div>
                    <p className="font-semibold text-main">{region.dpiit_recognised_count.toLocaleString('en-IN')}</p>
                    <p className="text-muted">DPIIT Total</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {!stateSearch.trim() && states.length > 12 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowAllStates(v => !v)}
                className="px-4 py-2 rounded-md bg-surface border border-subtle hover:border-[#2563EB]/40 text-xs font-medium text-main transition-colors cursor-pointer"
              >
                {showAllStates ? 'Show Top 12 States' : `Show All ${states.length} States & Union Territories`}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
