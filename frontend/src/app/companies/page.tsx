'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import CompanyCard from '@/components/companies/CompanyCard'
import CompanyLogo from '@/components/companies/CompanyLogo'
import EmptyState from '@/components/ui/EmptyState'
import { CompanyService } from '@/services/company-service'
import { JobService } from '@/services/job-service'
import { CompanyListItem, IndustryCount, LocationCount } from '@/types'
import {
  Search,
  Briefcase,
  RotateCcw,
  CheckCircle2,
  LayoutGrid,
  Table2,
  ExternalLink,
} from 'lucide-react'

const STAGES = ['Idea', 'Seed', 'Early', 'Growth', 'Mature']

function availabilityBadge(status?: string, activeCount = 0) {
  const s = (status || (activeCount > 0 ? 'AVAILABLE' : 'VERIFICATION REQUIRED')).toUpperCase()
  if (s === 'AVAILABLE') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
        Available ({activeCount})
      </span>
    )
  }
  if (s === 'NOT AVAILABLE') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-secondary text-muted border border-subtle whitespace-nowrap">
        Not Available
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
      Check Status
    </span>
  )
}

function CompaniesContent() {
  const searchParams = useSearchParams()
  const initialIndustry = searchParams.get('industry') || ''
  const initialState = searchParams.get('state') || ''
  const initialCity = searchParams.get('city') || ''
  const initialQ = searchParams.get('q') || ''

  const [q, setQ] = useState(initialQ)
  const [selectedIndustry, setSelectedIndustry] = useState(initialIndustry)
  const [selectedState, setSelectedState] = useState(initialState)
  const [selectedCity, setSelectedCity] = useState(initialCity)
  const [selectedStage, setSelectedStage] = useState('')
  const [selectedVerification, setSelectedVerification] = useState('')
  const [selectedAvailability, setSelectedAvailability] = useState('')
  const [hasActiveJobs, setHasActiveJobs] = useState(false)
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const [companies, setCompanies] = useState<CompanyListItem[]>([])
  const [industries, setIndustries] = useState<IndustryCount[]>([])
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [allStates, setAllStates] = useState<string[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchFilters() {
      try {
        const [indList, locList, stateBench] = await Promise.all([
          JobService.getIndustries(),
          JobService.getLocations(),
          JobService.getStateBenchmarks().catch(() => null),
        ])
        setIndustries(indList)
        setLocations(locList)
        if (stateBench?.regions) {
          setAllStates(stateBench.regions.map(r => r.state).sort())
        }
      } catch (err) {
        console.error('Filter fetch error:', err)
      }
    }
    fetchFilters()
  }, [])

  useEffect(() => {
    setPage(1)
  }, [q, selectedIndustry, selectedState, selectedCity, selectedStage, selectedVerification, selectedAvailability, hasActiveJobs])

  useEffect(() => {
    async function loadCompanies() {
      setLoading(true)
      try {
        const res = await CompanyService.getCompanies({
          q: q || undefined,
          industry: selectedIndustry || undefined,
          state: selectedState || undefined,
          city: selectedCity || undefined,
          stage: selectedStage || undefined,
          verification_status: selectedVerification || undefined,
          job_availability: selectedAvailability || undefined,
          has_active_jobs: hasActiveJobs ? true : undefined,
          page,
          limit: 50,
        })
        setCompanies(res.items)
        setTotal(res.pagination.total)
        setTotalPages(res.pagination.totalPages || 1)
      } catch (err) {
        console.error('Failed to load companies:', err)
      } finally {
        setLoading(false)
      }
    }

    const timer = setTimeout(() => {
      loadCompanies()
    }, 150)
    return () => clearTimeout(timer)
  }, [q, selectedIndustry, selectedState, selectedCity, selectedStage, selectedVerification, selectedAvailability, hasActiveJobs, page])

  const resetFilters = () => {
    setQ('')
    setSelectedIndustry('')
    setSelectedState('')
    setSelectedCity('')
    setSelectedStage('')
    setSelectedVerification('')
    setSelectedAvailability('')
    setHasActiveJobs(false)
  }

  const states =
    allStates.length > 0
      ? allStates
      : Array.from(new Set(locations.map(l => l.state).filter(Boolean))).sort()
  const hasFilters = Boolean(
    q || selectedIndustry || selectedState || selectedCity || selectedStage || selectedVerification || selectedAvailability || hasActiveJobs
  )

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[28px] sm:text-[32px] font-semibold text-main tracking-tight">
              India Startup <span className="text-[#2563EB] dark:text-blue-400">Hiring Directory</span>
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-md bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 border border-[#0F766E]/25 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{total} Startups Tracked</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted mt-1.5 max-w-3xl leading-relaxed">
            Explore consolidated Indian startups with verified official websites, careers portals, and live job availability.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'table' ? 'bg-[#2563EB] text-white' : 'text-muted hover:text-main'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Directory</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'cards' ? 'bg-[#2563EB] text-white' : 'text-muted hover:text-main'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
          </div>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="text-xs text-rose-500 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface p-3.5 mb-6 rounded-lg border border-subtle shadow-sm space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search company name, product, sector..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-background border border-subtle rounded-xl text-main placeholder-muted focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <select
            value={selectedState}
            onChange={e => setSelectedState(e.target.value)}
            aria-label="Filter by state"
            className="px-2.5 py-2 text-xs bg-background border border-subtle rounded-xl text-main focus:outline-none focus:border-[#2563EB]"
          >
            <option value="">All States</option>
            {states.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <select
            value={selectedCity}
            onChange={e => setSelectedCity(e.target.value)}
            aria-label="Filter by city"
            className="px-2.5 py-2 text-xs bg-background border border-subtle rounded-xl text-main focus:outline-none focus:border-[#2563EB]"
          >
            <option value="">All Cities</option>
            {locations.map(loc => (
              <option key={loc.city} value={loc.city}>
                {loc.city} ({loc.company_count})
              </option>
            ))}
          </select>

          <select
            value={selectedIndustry}
            onChange={e => setSelectedIndustry(e.target.value)}
            aria-label="Filter by sector"
            className="px-2.5 py-2 text-xs bg-background border border-subtle rounded-xl text-main focus:outline-none focus:border-[#2563EB]"
          >
            <option value="">All Sectors</option>
            {industries.map(ind => (
              <option key={ind.slug} value={ind.slug}>
                {ind.name} ({ind.company_count})
              </option>
            ))}
          </select>

          <select
            value={selectedAvailability}
            onChange={e => setSelectedAvailability(e.target.value)}
            aria-label="Filter by job availability"
            className="px-2.5 py-2 text-xs bg-background border border-subtle rounded-xl text-main focus:outline-none focus:border-[#2563EB]"
          >
            <option value="">All Hiring Statuses</option>
            <option value="AVAILABLE">Available (Hiring)</option>
            <option value="NOT AVAILABLE">Not Available</option>
            <option value="VERIFICATION REQUIRED">Verification Required</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-subtle text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedStage}
              onChange={e => setSelectedStage(e.target.value)}
              aria-label="Filter by stage"
              className="px-2.5 py-1 text-[11px] bg-background border border-subtle rounded-lg text-main"
            >
              <option value="">All Stages</option>
              {STAGES.map(stage => (
                <option key={stage} value={stage}>{stage} Stage</option>
              ))}
            </select>

            <select
              value={selectedVerification}
              onChange={e => setSelectedVerification(e.target.value)}
              aria-label="Filter by verification status"
              className="px-2.5 py-1 text-[11px] bg-background border border-subtle rounded-lg text-main"
            >
              <option value="">All Verification Categories</option>
              <option value="verified">All Verified Startups</option>
              <option value="dpiit_recognized">DPIIT Recognized</option>
              <option value="state_gov_recognized">State Govt Recognized</option>
              <option value="incubator_backed">Govt Incubator / Accelerator</option>
              <option value="verified_official_startup">Verified Official Startup</option>
              <option value="company_submitted_pending">Company-Submitted (Pending)</option>
              <option value="unverified">Unverified Public Lead</option>
              <option value="inactive_or_closed">Inactive / Closed</option>
            </select>

            <button
              type="button"
              onClick={() => setHasActiveJobs(!hasActiveJobs)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer border ${
                hasActiveJobs
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-background text-muted border-subtle hover:text-main hover:bg-secondary'
              }`}
            >
              <Briefcase className="w-3 h-3" />
              <span>Available Jobs Only</span>
            </button>
          </div>
        </div>
      </div>

      {/* Directory Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="p-5 h-44 animate-pulse bg-surface border border-subtle rounded-2xl" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <EmptyState
          title="No startups found matching your filter criteria"
          description="Try removing one or more filters to discover more Indian startups."
          actionLabel="Clear All Filters"
          actionHref="/companies"
          onAction={resetFilters}
        />
      ) : viewMode === 'table' ? (
        <div className="bg-surface rounded-lg border border-subtle shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-subtle bg-secondary/40 text-[11px] uppercase tracking-wider text-muted">
                <th className="py-3 px-4 font-semibold">Company</th>
                <th className="py-3 px-4 font-semibold">Location</th>
                <th className="py-3 px-4 font-semibold">Sector</th>
                <th className="py-3 px-4 font-semibold">Verification</th>
                <th className="py-3 px-4 font-semibold">Jobs Available</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {companies.map(c => {
                const sector = c.industries?.[0]?.name || 'Technology'
                const avail = (c.job_availability || (c.active_jobs_count > 0 ? 'AVAILABLE' : 'VERIFICATION REQUIRED')).toUpperCase()
                return (
                  <tr key={c.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-4">
                      <Link href={`/companies/${c.slug}`} className="flex items-center gap-2.5 group">
                        <CompanyLogo
                          name={c.name}
                          logoUrl={c.logo_url}
                          websiteUrl={c.website_url}
                          accentColor={c.brand_primary_color || '#2563EB'}
                          sizeClass="w-8 h-8"
                        />
                        <div className="min-w-0">
                          <span className="font-bold text-main group-hover:text-[#2563EB] block truncate">{c.name}</span>
                          {c.company_stage && <span className="text-[10px] text-muted block truncate max-w-[220px]">{c.company_stage}</span>}
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-muted">
                      {[c.city, c.state].filter(Boolean).join(', ') || 'India'}
                    </td>
                    <td className="py-3 px-4 text-main">{sector}</td>
                    <td className="py-3 px-4">
                      {c.verification_status === 'verified' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          Verification Required
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">{availabilityBadge(c.job_availability, c.active_jobs_count)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {avail === 'AVAILABLE' || c.active_jobs_count > 0 ? (
                          <Link
                            href={`/companies/${c.slug}#jobs`}
                            className="px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-medium whitespace-nowrap transition-colors"
                          >
                            View Jobs
                          </Link>
                        ) : (
                          <Link
                            href={`/companies/${c.slug}`}
                            className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main text-[11px] font-medium whitespace-nowrap transition-colors"
                          >
                            View Company
                          </Link>
                        )}
                        {c.careers_url ? (
                          <a
                            href={c.careers_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg text-muted hover:text-main hover:bg-secondary transition-colors"
                            title="Official Careers Portal"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="w-[26px] inline-block" aria-hidden="true" />
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map(company => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>
      )}

      {!loading && totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-xs text-muted">
          <span>
            Page {page} of {totalPages} ({total} startups)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-subtle bg-surface text-main font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-secondary"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-subtle bg-surface text-main font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-secondary"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function CompaniesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-16 text-center text-muted">
          <div className="w-8 h-8 rounded-full border-2 border-[#2563EB]/30 border-t-[#2563EB] animate-spin mx-auto mb-3" />
          <p className="text-xs">Loading startup directory...</p>
        </div>
      }
    >
      <CompaniesContent />
    </Suspense>
  )
}
