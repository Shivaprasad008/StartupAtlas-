'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import CompanyLogo from '@/components/companies/CompanyLogo'
import { CompanyService } from '@/services/company-service'
import { CompanyListItem } from '@/types'
import { Search, MapPin, Globe, Briefcase, ArrowRight, ExternalLink } from 'lucide-react'

function verificationBadgeLabel(status?: string) {
  const s = (status || 'unverified').toLowerCase()
  if (s === 'dpiit_recognized') return { label: 'DPIIT Recognized', verified: true }
  if (s === 'state_gov_recognized') return { label: 'State Govt Recognized', verified: true }
  if (s === 'incubator_backed') return { label: 'Incubator Portfolio', verified: true }
  if (s === 'verified' || s === 'verified_official_startup') return { label: 'Verified Startup', verified: true }
  if (s === 'company_submitted_pending') return { label: 'Pending Review', verified: false }
  return { label: 'Unverified Lead', verified: false }
}

function selectDiverseCompanies(pool: CompanyListItem[], target = 9): CompanyListItem[] {
  const unique: CompanyListItem[] = []
  const seenIds = new Set<string>()
  for (const c of pool) {
    if (!seenIds.has(c.id)) {
      seenIds.add(c.id)
      unique.push(c)
    }
  }
  const picked: CompanyListItem[] = []
  const pickedIds = new Set<string>()
  const seenIndustries = new Set<string>()
  const seenCities = new Set<string>()

  // Pass 1: prioritize distinct (industry, city) combinations
  for (const c of unique) {
    if (picked.length >= target) break
    const ind = (c.industries?.[0]?.name || 'Other').toLowerCase()
    const ct = (c.city || 'India').toLowerCase()
    if (!seenIndustries.has(ind) || !seenCities.has(ct)) {
      picked.push(c)
      pickedIds.add(c.id)
      seenIndustries.add(ind)
      seenCities.add(ct)
    }
  }
  // Pass 2: fill remaining up to target deterministically
  for (const c of unique) {
    if (picked.length >= target) break
    if (!pickedIds.has(c.id)) {
      picked.push(c)
      pickedIds.add(c.id)
    }
  }
  return picked
}

export default function StartupDiscovery() {
  const [companies, setCompanies] = useState<CompanyListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('')
  const [city, setCity] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const res = await CompanyService.getCompanies({
          q: search.trim() || undefined,
          industry: industry || undefined,
          city: city || undefined,
          limit: 27,
        })
        if (active) setCompanies(selectDiverseCompanies(res.items || [], 9))
      } catch {
        if (active) setCompanies([])
      } finally {
        if (active) setLoading(false)
      }
    }
    const timer = setTimeout(load, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [search, industry, city])

  return (
    <section className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
            Explore Companies Building the Future
          </h2>
          <p className="text-sm text-muted">
            Discover verified Indian startups, their products, and direct official career portals.
          </p>
        </div>

        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
        >
          <span>Explore All Startups</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Company Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search companies..."
            className="w-full pl-8 pr-3 py-2 rounded-md bg-surface border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <select
          value={industry}
          onChange={e => setIndustry(e.target.value)}
          aria-label="Filter companies by industry"
          className="px-3 py-2 rounded-md bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
        >
          <option value="">All Industries</option>
          <option value="fintech">Fintech</option>
          <option value="saas">SaaS</option>
          <option value="ai">AI &amp; ML</option>
          <option value="ecommerce">E-Commerce</option>
          <option value="edtech">EdTech</option>
          <option value="healthtech">HealthTech</option>
        </select>

        <select
          value={city}
          onChange={e => setCity(e.target.value)}
          aria-label="Filter companies by location"
          className="px-3 py-2 rounded-xl bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
        >
          <option value="">All Locations</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Mumbai">Mumbai</option>
          <option value="Pune">Pune</option>
          <option value="Chennai">Chennai</option>
          <option value="Delhi">Delhi NCR</option>
        </select>
      </div>

      {/* Logo-Led Company Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-36 rounded-lg bg-surface border border-subtle animate-pulse" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="rounded-lg bg-surface border border-subtle p-6 text-center text-sm text-muted">
          No verified startups matched your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {companies.map(c => {
            const primaryIndustry = c.industries?.[0]?.name || 'Technology Startup'
            return (
              <div
                key={c.id}
                className="rounded-lg bg-surface border border-subtle hover:border-[#CBD5E1] p-3 flex flex-col justify-between gap-2 shadow-sm transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CompanyLogo
                        name={c.name}
                        logoUrl={c.logo_url}
                        websiteUrl={c.website_url}
                        accentColor={c.brand_primary_color || '#2563EB'}
                        sizeClass="w-8 h-8"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/companies/${c.slug}`}
                          className="text-sm font-semibold text-main hover:text-[#2563EB] dark:hover:text-blue-400 truncate block leading-snug"
                        >
                          {c.name}
                        </Link>
                        <p className="text-[11px] text-muted truncate">{primaryIndustry}</p>
                      </div>
                    </div>

                    {(() => {
                      const badge = verificationBadgeLabel(c.verification_status)
                      return (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border flex-shrink-0 ${
                            badge.verified
                              ? 'bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 border-[#0F766E]/25'
                              : 'bg-secondary text-muted border-subtle'
                          }`}
                        >
                          {badge.label}
                        </span>
                      )
                    })()}
                  </div>

                  <p className="text-[11px] text-muted line-clamp-1 leading-snug">
                    {c.short_description || `Indian startup building solutions in ${primaryIndustry}.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                      <MapPin className="w-3 h-3 flex-shrink-0" /> {c.city ? `${c.city}${c.state ? `, ${c.state}` : ''}` : c.state || 'India'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#0F766E] dark:text-teal-400">
                      <Briefcase className="w-3 h-3" /> {c.active_jobs_count} open
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-subtle text-[11px]">
                  <div className="flex items-center gap-2.5">
                    {c.website_url && (
                      <a
                        href={c.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted hover:text-main"
                      >
                        <Globe className="w-3 h-3" /> Website
                      </a>
                    )}
                    {c.careers_url && (
                      <a
                        href={c.careers_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted hover:text-main"
                      >
                        <ExternalLink className="w-3 h-3" /> Careers
                      </a>
                    )}
                  </div>

                  <Link
                    href={`/companies/${c.slug}`}
                    className="font-medium text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Profile</span>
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
