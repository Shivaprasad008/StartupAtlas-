'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import CompanyLogo from '@/components/companies/CompanyLogo'
import {
  SearchService,
  UnifiedSearchResult,
} from '@/services/search-service'
import {
  Briefcase,
  Building2,
  Loader2,
  MapPin,
  RotateCw,
  Search,
  X,
} from 'lucide-react'

type CategoryTab = 'all' | 'jobs' | 'startups' | 'locations'

interface FlatSuggestion {
  key: string
  href: string
  type: 'job' | 'startup' | 'location'
  title: string
  subtitle: string
  logoUrl?: string | null
  websiteUrl?: string | null
  badge?: string
}

export default function GlobalSearch({
  initialQuery = '',
  placeholder = 'Search startups, jobs, skills, or cities...',
  className = '',
  onNavigate,
}: {
  initialQuery?: string
  placeholder?: string
  className?: string
  onNavigate?: () => void
}) {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const requestIdRef = useRef(0)

  const [query, setQuery] = useState(initialQuery)
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<CategoryTab>('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<UnifiedSearchResult | null>(null)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  useEffect(() => {
    setQuery(initialQuery)
  }, [initialQuery])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const runSearch = async (term: string, signal?: AbortSignal) => {
    const clean = term.trim()
    if (clean.length < 2) {
      setResult(null)
      setError(null)
      setLoading(false)
      return
    }
    const reqId = ++requestIdRef.current
    setLoading(true)
    setError(null)
    try {
      const data = await SearchService.search(clean, 5, 1, signal)
      if (reqId === requestIdRef.current) {
        setResult(data)
        setHighlightedIndex(-1)
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      if (reqId === requestIdRef.current) {
        setError('Unable to reach search service.')
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    const clean = query.trim()
    if (clean.length < 2) {
      setResult(null)
      setError(null)
      setLoading(false)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      runSearch(clean, controller.signal)
    }, 300)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const flatItems = useMemo<FlatSuggestion[]>(() => {
    if (!result) return []
    const items: FlatSuggestion[] = []

    if (activeTab === 'all' || activeTab === 'jobs') {
      for (const j of result.jobs || []) {
        const loc = j.city || j.location_text || 'India'
        const meta = [j.company?.name || 'Startup', loc, j.fresher_eligible ? 'Fresher' : j.employment_type]
          .filter(Boolean)
          .join(' · ')
        items.push({
          key: `job-${j.id}`,
          href: `/jobs/${j.id}`,
          type: 'job',
          title: j.title,
          subtitle: meta,
          badge: 'Job',
        })
      }
    }

    if (activeTab === 'all' || activeTab === 'startups') {
      for (const c of result.companies || []) {
        const ind = c.industries?.[0]?.name || 'Startup'
        const loc = c.city ? `${c.city}${c.state ? `, ${c.state}` : ''}` : c.state || 'India'
        items.push({
          key: `comp-${c.id}`,
          href: `/companies/${c.slug}`,
          type: 'startup',
          title: c.name,
          subtitle: `${ind} · ${loc} · ${c.active_jobs_count} open jobs`,
          logoUrl: c.logo_url,
          websiteUrl: c.website_url,
          badge: 'Startup',
        })
      }
    }

    if (activeTab === 'all' || activeTab === 'locations') {
      for (const l of result.locations || []) {
        const href =
          l.location_type === 'city' && l.city
            ? `/jobs?city=${encodeURIComponent(l.city)}`
            : `/companies?state=${encodeURIComponent(l.state || l.label)}`
        items.push({
          key: `loc-${l.location_type}-${l.label}`,
          href,
          type: 'location',
          title: l.label,
          subtitle: `${l.company_count} startups · ${l.job_count} open jobs`,
          badge: l.location_type === 'city' ? 'City' : 'State',
        })
      }
    }

    return items
  }, [result, activeTab])

  const navigateTo = (href: string) => {
    setOpen(false)
    if (onNavigate) onNavigate()
    router.push(href)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (highlightedIndex >= 0 && flatItems[highlightedIndex]) {
      navigateTo(flatItems[highlightedIndex].href)
      return
    }
    const clean = query.trim()
    navigateTo(clean ? `/search?q=${encodeURIComponent(clean)}` : '/search')
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!open || flatItems.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex(prev => (prev + 1) % flatItems.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex(prev => (prev <= 0 ? flatItems.length - 1 : prev - 1))
    }
  }

  const showDropdown = open && query.trim().length >= 2

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={e => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label="Global search"
            aria-expanded={showDropdown}
            className="w-full h-9 pl-9 pr-8 rounded-md bg-background border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setResult(null)
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-main cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="h-9 px-3.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer flex-shrink-0"
        >
          Search
        </button>
      </form>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-1.5 rounded-lg bg-surface border border-subtle shadow-lg z-50 overflow-hidden">
          {/* Category Tabs */}
          <div className="flex items-center gap-1 px-2.5 py-2 border-b border-subtle bg-secondary/40 text-[11px]">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'jobs', label: `Jobs (${result?.total_jobs ?? 0})` },
                { key: 'startups', label: `Startups (${result?.total_companies ?? 0})` },
                { key: 'locations', label: `Locations (${result?.total_locations ?? 0})` },
              ] as { key: CategoryTab; label: string }[]
            ).map(t => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key)
                  setHighlightedIndex(-1)
                }}
                className={`px-2 py-1 rounded font-medium transition-colors cursor-pointer ${
                  activeTab === t.key
                    ? 'bg-[#2563EB] text-white'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Dropdown Body */}
          <div className="max-h-80 overflow-y-auto divide-y divide-subtle">
            {loading ? (
              <div className="p-4 flex items-center justify-center gap-2 text-xs text-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                <span>Searching startups, jobs, and locations...</span>
              </div>
            ) : error ? (
              <div className="p-4 flex items-center justify-between gap-2 text-xs text-rose-600 dark:text-rose-400">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => runSearch(query)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-subtle text-main hover:bg-secondary cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" /> Retry
                </button>
              </div>
            ) : flatItems.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted">
                No matching {activeTab === 'all' ? 'results' : activeTab} found for &ldquo;{query.trim()}&rdquo;.
              </div>
            ) : (
              flatItems.map((item, idx) => {
                const isHighlighted = idx === highlightedIndex
                return (
                  <button
                    key={item.key}
                    type="button"
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => navigateTo(item.href)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-[#2563EB]/10' : 'hover:bg-secondary/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.type === 'startup' ? (
                        <CompanyLogo
                          name={item.title}
                          logoUrl={item.logoUrl}
                          websiteUrl={item.websiteUrl}
                          sizeClass="w-7 h-7"
                        />
                      ) : item.type === 'job' ? (
                        <div className="w-7 h-7 rounded-md bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center flex-shrink-0">
                          <Briefcase className="w-3.5 h-3.5" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-md bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center flex-shrink-0">
                          <MapPin className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-main truncate">{item.title}</p>
                        <p className="text-[11px] text-muted truncate">{item.subtitle}</p>
                      </div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted border border-subtle flex-shrink-0">
                      {item.badge}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateTo(`/search?q=${encodeURIComponent(query.trim())}`)}
            className="w-full px-3 py-2 text-center text-xs font-medium text-[#2563EB] dark:text-blue-400 bg-secondary/40 hover:bg-secondary border-t border-subtle cursor-pointer"
          >
            View all search results for &ldquo;{query.trim()}&rdquo; →
          </button>
        </div>
      )}
    </div>
  )
}
