'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import CompanyLogo from '@/components/companies/CompanyLogo'
import GlobalSearch from '@/components/search/GlobalSearch'
import { SearchService, UnifiedSearchResult } from '@/services/search-service'
import { Briefcase, Building2, ExternalLink, Layers, Loader2, MapPin, RotateCw } from 'lucide-react'

type TabKey = 'all' | 'jobs' | 'startups' | 'locations'

function SearchPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const q = (searchParams.get('q') || '').trim()
  const initialTab = (searchParams.get('tab') as TabKey) || 'all'
  const pageParam = Math.max(1, Number(searchParams.get('page') || '1') || 1)

  const [tab, setTab] = useState<TabKey>(initialTab)
  const [page, setPage] = useState(pageParam)
  const [data, setData] = useState<UnifiedSearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [q])

  const loadResults = async (signal?: AbortSignal) => {
    if (!q) {
      setData(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await SearchService.search(q, 12, page, signal)
      setData(res)
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      setError(err?.message || 'Failed to load search results.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    loadResults(controller.signal)
    return () => controller.abort()
  }, [q, page])

  const handleTabChange = (nextTab: TabKey) => {
    setTab(nextTab)
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (nextTab !== 'all') params.set('tab', nextTab)
    router.replace(`/search?${params.toString()}`)
  }

  const totalCount =
    (data?.total_jobs || 0) + (data?.total_companies || 0) + (data?.total_locations || 0)

  const maxTotalForTab =
    tab === 'jobs'
      ? data?.total_jobs || 0
      : tab === 'startups'
      ? data?.total_companies || 0
      : Math.max(data?.total_jobs || 0, data?.total_companies || 0)
  const totalPages = Math.max(1, Math.ceil(maxTotalForTab / 12))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-main tracking-tight">
          {q ? `Search results for "${q}"` : 'Search StartupAtlas India'}
        </h1>
        <GlobalSearch initialQuery={q} className="max-w-2xl" />
      </div>

      {!q ? (
        <div className="rounded-lg bg-surface border border-subtle p-8 text-center text-sm text-muted">
          Enter a startup name, job title, skill (e.g. Python, AI), or Indian city/state (e.g. Hyderabad, Bengaluru) above.
        </div>
      ) : (
        <>
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { key: 'all', label: `All (${totalCount})` },
                  { key: 'jobs', label: `Jobs (${data?.total_jobs ?? 0})` },
                  { key: 'startups', label: `Startups (${data?.total_companies ?? 0})` },
                  { key: 'locations', label: `Locations (${data?.total_locations ?? 0})` },
                ] as { key: TabKey; label: string }[]
              ).map(t => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleTabChange(t.key)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                    tab === t.key
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-surface border border-subtle text-muted hover:text-main'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              <span>Searching unified startup directory &amp; jobs...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg bg-surface border border-rose-500/25 p-6 flex items-center justify-between gap-3 text-sm text-rose-600 dark:text-rose-400">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => loadResults()}
                className="px-3 py-1.5 rounded-md border border-subtle text-xs font-medium text-main hover:bg-secondary inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : totalCount === 0 && (data?.industries?.length || 0) === 0 ? (
            <div className="rounded-lg bg-surface border border-subtle p-8 text-center text-sm text-muted">
              No startups, jobs, or locations matched &ldquo;{q}&rdquo;. Try another keyword or browse{' '}
              <Link href="/jobs" className="text-[#2563EB] hover:underline">
                Find Jobs
              </Link>{' '}
              or{' '}
              <Link href="/companies" className="text-[#2563EB] hover:underline">
                Explore Startups
              </Link>
              .
            </div>
          ) : (
            <div className="space-y-8">
              {/* Locations */}
              {(tab === 'all' || tab === 'locations') && (data?.locations?.length || 0) > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-main uppercase tracking-wide flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0F766E]" /> Locations
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data!.locations.map(loc => (
                      <div
                        key={`${loc.location_type}-${loc.label}`}
                        className="rounded-lg bg-surface border border-subtle p-3.5 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-main">{loc.label}</p>
                          <p className="text-xs text-muted">
                            {loc.company_count} startups · {loc.job_count} open jobs
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <Link
                            href={
                              loc.location_type === 'city' && loc.city
                                ? `/jobs?city=${encodeURIComponent(loc.city)}`
                                : `/jobs?state=${encodeURIComponent(loc.state || loc.label)}`
                            }
                            className="px-2 py-1 rounded bg-[#2563EB]/10 text-[#2563EB] font-medium hover:underline"
                          >
                            Jobs
                          </Link>
                          <Link
                            href={
                              loc.location_type === 'city' && loc.city
                                ? `/companies?city=${encodeURIComponent(loc.city)}`
                                : `/companies?state=${encodeURIComponent(loc.state || loc.label)}`
                            }
                            className="px-2 py-1 rounded bg-secondary text-main font-medium hover:underline"
                          >
                            Startups
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Matching Industries */}
              {tab === 'all' && (data?.industries?.length || 0) > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-main uppercase tracking-wide flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#2563EB]" /> Industries
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {data!.industries.map(ind => (
                      <Link
                        key={ind.id}
                        href={`/companies?industry=${encodeURIComponent(ind.slug)}`}
                        className="px-3 py-1.5 rounded-md bg-surface border border-subtle hover:border-[#2563EB]/40 text-xs font-medium text-main"
                      >
                        {ind.name} ({ind.company_count})
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Matching Startups */}
              {(tab === 'all' || tab === 'startups') && (data?.companies?.length || 0) > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-main uppercase tracking-wide flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#0F766E]" /> Startups ({data?.total_companies})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data!.companies.map(c => (
                      <Link
                        key={c.id}
                        href={`/companies/${c.slug}`}
                        className="rounded-lg bg-surface border border-subtle hover:border-[#2563EB]/40 p-3 space-y-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <CompanyLogo name={c.name} logoUrl={c.logo_url} websiteUrl={c.website_url} sizeClass="w-8 h-8" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-main truncate">{c.name}</p>
                            <p className="text-[11px] text-muted truncate">
                              {c.industries?.[0]?.name || 'Startup'} · {c.city || c.state || 'India'}
                            </p>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#0F766E] font-medium">
                          {c.active_jobs_count} open positions
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Matching Jobs */}
              {(tab === 'all' || tab === 'jobs') && (data?.jobs?.length || 0) > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-main uppercase tracking-wide flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-[#2563EB]" /> Jobs ({data?.total_jobs})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data!.jobs.map(j => (
                      <div
                        key={j.id}
                        className="rounded-lg bg-surface border border-subtle p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <Link
                            href={`/jobs/${j.id}`}
                            className="text-sm font-semibold text-main hover:text-[#2563EB] line-clamp-1"
                          >
                            {j.title}
                          </Link>
                          <p className="text-xs text-muted truncate">{j.company?.name}</p>
                          <p className="text-[11px] text-muted mt-1">
                            {j.city || j.location_text || 'India'} · {j.work_mode || 'Onsite'}
                            {j.fresher_eligible ? ' · Fresher-friendly' : ''}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-subtle text-xs">
                          <Link href={`/jobs/${j.id}`} className="text-[#2563EB] hover:underline font-medium">
                            View Details
                          </Link>
                          {j.application_url && (
                            <a
                              href={j.application_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-muted hover:text-main"
                            >
                              Apply <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-3 border-t border-subtle text-xs text-muted">
                  <span>Page {page} of {totalPages}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className="px-3 py-1 rounded border border-subtle disabled:opacity-50 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      className="px-3 py-1 rounded border border-subtle disabled:opacity-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-10 text-sm text-muted">Loading search...</div>}>
      <SearchPageContent />
    </Suspense>
  )
}
