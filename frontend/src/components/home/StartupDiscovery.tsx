'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CompanyService } from '@/services/company-service'
import { CompanyListItem } from '@/types'
import { Search, MapPin, Globe, Briefcase, ArrowRight, ExternalLink } from 'lucide-react'

const ACCENT_BORDERS = [
  'border-t-indigo-500',
  'border-t-emerald-500',
  'border-t-violet-500',
  'border-t-rose-500',
  'border-t-sky-500',
  'border-t-amber-500',
]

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
          limit: 6,
        })
        if (active) setCompanies(res.items || [])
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
          <h2 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
            Explore Companies Building the Future
          </h2>
          <p className="text-sm text-muted">
            Discover verified Indian startups, their products, and direct official career portals.
          </p>
        </div>

        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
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
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={industry}
          onChange={e => setIndustry(e.target.value)}
          aria-label="Filter companies by industry"
          className="px-3 py-2 rounded-xl bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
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
          className="px-3 py-2 rounded-xl bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-56 rounded-2xl bg-surface border border-subtle animate-pulse" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-subtle p-8 text-center text-sm text-muted">
          No verified startups matched your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((c, idx) => {
            const accent = ACCENT_BORDERS[idx % ACCENT_BORDERS.length]
            const primaryIndustry = c.industries?.[0]?.name || 'Technology Startup'
            return (
              <div
                key={c.id}
                className={`rounded-2xl bg-surface border border-subtle border-t-4 ${accent} p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md transition-all`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {c.logo_url ? (
                        <img
                          src={c.logo_url}
                          alt={c.name}
                          className="w-11 h-11 rounded-xl object-cover border border-subtle flex-shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-secondary text-main font-extrabold text-base flex items-center justify-center border border-subtle flex-shrink-0">
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <Link
                          href={`/companies/${c.slug}`}
                          className="text-sm font-bold text-main hover:text-indigo-600 dark:hover:text-indigo-400 truncate block"
                        >
                          {c.name}
                        </Link>
                        <p className="text-[11px] text-muted truncate">{primaryIndustry}</p>
                      </div>
                    </div>

                    {c.company_stage && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary text-main border border-subtle flex-shrink-0">
                        {c.company_stage}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                    {c.short_description || `Verified Indian startup building innovative solutions in ${primaryIndustry}.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {c.city || 'India'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <Briefcase className="w-3 h-3" /> {c.active_jobs_count} open positions
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-subtle text-[11px]">
                  <div className="flex items-center gap-3">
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
                    className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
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
