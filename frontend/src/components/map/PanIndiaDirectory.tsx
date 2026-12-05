'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { JobService } from '@/services/job-service'
import { MapPin, Search, ArrowRight, Building2, Briefcase, GraduationCap } from 'lucide-react'

interface StateSummary {
  name: string
  code: string
  type: string
  capital: string
  region: string
  live_job_count: number
  fresher_job_count: number
  office_job_count: number
  company_count: number
  active_cities: { city: string; job_count: number }[]
  sync_status?: string
  last_successful_sync?: string | null
  error_details?: string | null
}

interface CompanyOffice {
  id: string
  company_id: string
  company_name: string
  company_slug: string
  logo_url?: string | null
  brand_primary_color?: string | null
  office_type: string
  address?: string | null
  city?: string | null
  state?: string | null
  verification_status: string
}

export default function PanIndiaDirectory() {
  const [mapMode, setMapMode] = useState<'jobs' | 'offices'>('jobs')
  const [states, setStates] = useState<StateSummary[]>([])
  const [offices, setOffices] = useState<CompanyOffice[]>([])
  const [search, setSearch] = useState('')
  const [filterMode, setFilterMode] = useState<'all' | 'live' | 'zero' | 'pending'>('all')
  const [officeTypeFilter, setOfficeTypeFilter] = useState<'all' | 'headquarters' | 'branch'>('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([JobService.getPanIndiaSummary(), JobService.getCompanyOfficesMap()])
      .then(([sRes, oRes]) => {
        if (sRes.status === 'fulfilled') setStates(sRes.value.states || [])
        if (oRes.status === 'fulfilled') setOffices(oRes.value.offices || [])
      })
      .finally(() => setLoading(false))
  }, [])

  const filteredStates = useMemo(() => {
    return states.filter(s => {
      if (search.trim()) {
        const q = search.toLowerCase()
        const cityHit = (s.active_cities || []).some(c => c.city.toLowerCase().includes(q))
        if (!s.name.toLowerCase().includes(q) && !s.capital.toLowerCase().includes(q) && !cityHit) {
          return false
        }
      }
      if (filterMode === 'live') return s.live_job_count > 0
      if (filterMode === 'zero') return s.live_job_count === 0 && s.sync_status === 'zero_results'
      if (filterMode === 'pending') return s.live_job_count === 0 && (!s.sync_status || s.sync_status === 'pending')
      return true
    })
  }, [states, search, filterMode])

  const filteredOffices = useMemo(() => {
    return offices.filter(o => {
      if (officeTypeFilter !== 'all' && o.office_type !== officeTypeFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        if (
          !o.company_name.toLowerCase().includes(q) &&
          !(o.city || '').toLowerCase().includes(q) &&
          !(o.state || '').toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [offices, officeTypeFilter, search])

  const liveCount = states.filter(s => s.live_job_count > 0).length

  return (
    <section className="space-y-4 pt-6 border-t border-subtle">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-main font-heading flex items-center gap-2">
            <MapPin className="w-4 h-4 text-indigo-500" />
            <span>
              {mapMode === 'jobs'
                ? 'Live Job Locations — All 36 States & Union Territories'
                : 'Company Offices — Headquarters & Branches Across India'}
            </span>
          </h2>
          <p className="text-xs text-muted">
            {mapMode === 'jobs'
              ? `${states.length} locations tracked • ${liveCount} with verified live vacancies`
              : `${offices.length} verified & discovered company office records (separate from job locations)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Selectable Map Mode Toggle */}
          <div className="inline-flex rounded-lg border border-border p-0.5 bg-secondary">
            <button
              onClick={() => setMapMode('offices')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                mapMode === 'offices' ? 'bg-indigo-600 text-white' : 'text-muted hover:text-main'
              }`}
            >
              Company Offices ({offices.length})
            </button>
            <button
              onClick={() => setMapMode('jobs')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                mapMode === 'jobs' ? 'bg-indigo-600 text-white' : 'text-muted hover:text-main'
              }`}
            >
              Live Job Locations
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={mapMode === 'jobs' ? 'Search state, UT, or city...' : 'Search company, city, or state...'}
              className="h-8 pl-8 pr-3 rounded-lg bg-input border border-border text-xs text-main"
            />
          </div>

          {mapMode === 'jobs' ? (
            <select
              value={filterMode}
              onChange={e => setFilterMode(e.target.value as any)}
              className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main"
            >
              <option value="all">All 36 Locations</option>
              <option value="live">Live Openings Available</option>
              <option value="zero">Zero Verified Jobs</option>
              <option value="pending">Sync Pending</option>
            </select>
          ) : (
            <select
              value={officeTypeFilter}
              onChange={e => setOfficeTypeFilter(e.target.value as any)}
              className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main"
            >
              <option value="all">All Office Types</option>
              <option value="headquarters">Headquarters Only</option>
              <option value="branch">Branches Only</option>
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="glass-panel p-6 rounded-xl animate-pulse h-32" />
      ) : mapMode === 'offices' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredOffices.map(o => (
            <div
              key={o.id}
              className="glass-panel p-3.5 rounded-xl border border-subtle flex flex-col justify-between gap-2"
              style={{ borderLeft: `3px solid ${o.brand_primary_color || '#6366F1'}` }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/companies/${o.company_slug}`} className="text-sm font-bold text-main hover:text-indigo-500 font-heading">
                    {o.company_name}
                  </Link>
                  <div className="text-xs text-muted">
                    {o.city || 'India'}{o.state ? `, ${o.state}` : ''}
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                  o.office_type === 'headquarters'
                    ? 'bg-indigo-500/15 text-indigo-500'
                    : 'bg-emerald-500/15 text-emerald-500'
                }`}>
                  {o.office_type}
                </span>
              </div>
              {o.address && <p className="text-[11px] text-muted line-clamp-1">{o.address}</p>}
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-subtle">
                <span className="text-dim">{o.verification_status}</span>
                <Link href={`/companies/${o.company_slug}`} className="font-semibold text-indigo-500 hover:underline flex items-center gap-1">
                  <span>View Company</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredStates.map(s => {
            const hasJobs = s.live_job_count > 0
            return (
              <div
                key={s.name}
                className={`glass-panel p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                  hasJobs ? 'border-indigo-500/35' : 'border-subtle opacity-90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-main font-heading">
                      {s.name}{' '}
                      <span className="text-[10px] font-semibold text-muted uppercase">
                        ({s.type === 'union_territory' ? 'UT' : 'State'})
                      </span>
                    </div>
                    <div className="text-[11px] text-muted">
                      {s.active_cities.length > 0
                        ? s.active_cities.map(c => `${c.city} (${c.job_count})`).slice(0, 3).join(', ')
                        : `Capital: ${s.capital}`}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 ${
                      hasJobs
                        ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                        : s.sync_status === 'failed'
                        ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                        : s.sync_status === 'zero_results'
                        ? 'bg-secondary text-muted border border-subtle'
                        : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                    }`}
                  >
                    {hasJobs
                      ? 'Live'
                      : s.sync_status === 'failed'
                      ? 'Sync Failed'
                      : s.sync_status === 'zero_results'
                      ? 'No verified jobs'
                      : 'Sync pending'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-1 border-t border-subtle">
                  <div className="flex items-center gap-1 text-main font-semibold">
                    <Briefcase className="w-3 h-3 text-indigo-500" />
                    <span>{s.live_job_count} live</span>
                  </div>
                  <div className="flex items-center gap-1 text-muted">
                    <Building2 className="w-3 h-3" />
                    <span>{s.company_count} cos</span>
                  </div>
                  <div className="flex items-center gap-1 text-muted">
                    <GraduationCap className="w-3 h-3 text-emerald-500" />
                    <span>{s.fresher_job_count} fresher</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-dim">{s.office_job_count} office roles</span>
                  <Link
                    href={`/jobs?state=${encodeURIComponent(s.name)}`}
                    className="font-semibold text-indigo-500 hover:underline flex items-center gap-1"
                  >
                    <span>View Live Jobs in This State</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
