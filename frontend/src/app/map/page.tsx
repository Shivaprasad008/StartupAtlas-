'use client'

import { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import CompanyCard from '@/components/companies/CompanyCard'
import EmptyState from '@/components/ui/EmptyState'
import InteractiveIndiaMap, { AREA_HUBS } from '@/components/map/InteractiveIndiaMap'
import GoogleStartupMap from '@/components/map/GoogleStartupMap'
import PanIndiaDirectory from '@/components/map/PanIndiaDirectory'
import { CompanyService } from '@/services/company-service'
import { JobService } from '@/services/job-service'
import { CompanyListItem, IndustryCount, LocationCount } from '@/types'
import {
  Compass,
  MapPin,
  Building2,
  Briefcase,
  Search,
  RotateCcw,
  ChevronRight,
  Globe,
  ExternalLink,
  Navigation,
  X,
} from 'lucide-react'

function StartupMapContent() {
  const searchParams = useSearchParams()
  const initialArea = searchParams?.get('area') || 'Bengaluru'

  const [selectedState, setSelectedState] = useState<string>('')
  const [selectedArea, setSelectedArea] = useState<string>(initialArea)
  const [selectedLocality, setSelectedLocality] = useState<string>('')
  const [selectedIndustry, setSelectedIndustry] = useState<string>('')
  const [hiringOnly, setHiringOnly] = useState<boolean>(false)
  const [searchFilter, setSearchFilter] = useState<string>('')

  const [allCompanies, setAllCompanies] = useState<CompanyListItem[]>([])
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [industries, setIndustries] = useState<IndustryCount[]>([])
  const [localities, setLocalities] = useState<any[]>([])
  const [offices, setOffices] = useState<any[]>([])
  const [selectedOffice, setSelectedOffice] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const areaParam = searchParams?.get('area')
    if (areaParam) {
      setSelectedArea(areaParam)
      setSelectedLocality('')
    }
  }, [searchParams])

  useEffect(() => {
    async function loadData() {
      setLoading(true)
      try {
        const [locList, indList, compList] = await Promise.all([
          JobService.getLocations(),
          JobService.getIndustries(),
          CompanyService.getCompanies({ limit: 100 }),
        ])
        setLocations(locList)
        setIndustries(indList)
        setAllCompanies(compList.items)
      } catch (err) {
        console.error('Failed to load map data:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  // Load verified localities & office markers whenever State / City / Locality / Industry / Hiring changes
  useEffect(() => {
    const cityFilter = selectedArea && selectedArea.toLowerCase() !== 'all' ? selectedArea : undefined
    JobService.getLocalities({ city: cityFilter, state: selectedState || undefined })
      .then(setLocalities)
      .catch(() => setLocalities([]))

    JobService.getCompanyOfficesMap({
      city: cityFilter,
      state: selectedState || undefined,
      locality: selectedLocality || undefined,
      industry: selectedIndustry || undefined,
      hiring_only: hiringOnly,
    })
      .then(res => setOffices(res?.offices || []))
      .catch(() => setOffices([]))
  }, [selectedArea, selectedState, selectedLocality, selectedIndustry, hiringOnly])

  const statesList = useMemo(
    () => Array.from(new Set(locations.map(l => l.state).filter(Boolean))).sort(),
    [locations]
  )

  const displayedCompanies = useMemo(() => {
    return allCompanies.filter(c => {
      if (selectedState) {
        const st = (c.state || '').toLowerCase()
        if (!st.includes(selectedState.toLowerCase())) return false
      }
      if (selectedArea && selectedArea.toLowerCase() !== 'all') {
        const city = (c.city || '').toLowerCase()
        const areaName = selectedArea.toLowerCase()
        const matchesArea =
          city.includes(areaName) ||
          areaName.includes(city) ||
          (areaName.includes('delhi') &&
            (city.includes('ncr') || city.includes('delhi') || city.includes('gurugram') || city.includes('noida')))
        if (!matchesArea) return false
      }
      if (selectedLocality) {
        const locMatches = c.office_locations?.some(
          o => (o.locality || '').toLowerCase() === selectedLocality.toLowerCase()
        )
        if (!locMatches) return false
      }
      if (selectedIndustry) {
        const hasIndustry = c.industries.some(
          i => i.slug === selectedIndustry || i.name.toLowerCase().includes(selectedIndustry.toLowerCase())
        )
        if (!hasIndustry) return false
      }
      if (hiringOnly && (!c.active_jobs_count || c.active_jobs_count === 0)) {
        return false
      }
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase().trim()
        const hay = `${c.name} ${c.product_name || ''} ${c.short_description || ''} ${c.city || ''} ${c.state || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allCompanies, selectedState, selectedArea, selectedLocality, selectedIndustry, hiringOnly, searchFilter])

  const activeAreaMeta = AREA_HUBS.find(
    h => h.name.toLowerCase() === selectedArea.toLowerCase() || h.id === selectedArea.toLowerCase()
  )

  const resetAll = () => {
    setSelectedState('')
    setSelectedArea('all')
    setSelectedLocality('')
    setSelectedIndustry('')
    setHiringOnly(false)
    setSearchFilter('')
    setSelectedOffice(null)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-subtle text-xs font-semibold mb-2">
            <Compass className="w-3.5 h-3.5 text-[#4F46E5]" />
            <span className="text-main">Multi-Level Startup Location Explorer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight">
            India Startup Map &amp; Locality Explorer
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1 max-w-2xl">
            Drill down from India to states, cities, verified localities, and individual startup offices with live job availability.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/companies" className="btn-secondary text-xs px-3.5 py-2 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#4F46E5]" />
            <span>Hiring Directory</span>
          </Link>
          <Link href="/jobs" className="btn-primary text-xs px-3.5 py-2 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Explore Jobs</span>
          </Link>
        </div>
      </div>

      {/* Breadcrumbs & Multi-Level Controls */}
      <div className="bg-surface rounded-2xl border border-subtle p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <nav className="flex items-center gap-1.5 text-xs font-medium flex-wrap" aria-label="Map location breadcrumbs">
          <button
            type="button"
            onClick={() => {
              setSelectedState('')
              setSelectedArea('all')
              setSelectedLocality('')
              setSelectedOffice(null)
            }}
            className={`px-2 py-1 rounded-lg cursor-pointer transition-colors ${
              selectedArea === 'all' && !selectedState ? 'bg-[#4F46E5] text-white font-semibold' : 'text-main hover:bg-secondary'
            }`}
          >
            India
          </button>

          {selectedState && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-muted" />
              <button
                type="button"
                onClick={() => {
                  setSelectedArea('all')
                  setSelectedLocality('')
                  setSelectedOffice(null)
                }}
                className="px-2 py-1 rounded-lg text-main hover:bg-secondary cursor-pointer"
              >
                {selectedState}
              </button>
            </>
          )}

          {selectedArea && selectedArea !== 'all' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-muted" />
              <button
                type="button"
                onClick={() => {
                  setSelectedLocality('')
                  setSelectedOffice(null)
                }}
                className={`px-2 py-1 rounded-lg cursor-pointer ${
                  !selectedLocality ? 'bg-[#4F46E5] text-white font-semibold' : 'text-main hover:bg-secondary'
                }`}
              >
                {selectedArea}
              </button>
            </>
          )}

          {selectedLocality && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-muted" />
              <span className="px-2 py-1 rounded-lg bg-[#4F46E5] text-white font-semibold">
                {selectedLocality}
              </span>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={selectedState}
            onChange={e => {
              setSelectedState(e.target.value)
              setSelectedArea('all')
              setSelectedLocality('')
            }}
            aria-label="Filter by state"
            className="px-2.5 py-1.5 rounded-lg bg-background border border-subtle text-main text-xs"
          >
            <option value="">All States</option>
            {statesList.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetAll}
            className="px-2.5 py-1.5 rounded-lg border border-subtle bg-background hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Back to India</span>
          </button>
        </div>
      </div>

      {/* Level 1 & 2: Interactive India -> State Focus -> City Hub Map */}
      <InteractiveIndiaMap
        companies={allCompanies}
        locations={locations}
        selectedState={selectedState}
        selectedArea={selectedArea}
        onSelectState={st => {
          setSelectedState(st)
          setSelectedLocality('')
          setSelectedOffice(null)
        }}
        onSelectArea={area => {
          setSelectedArea(area)
          setSelectedLocality('')
          setSelectedOffice(null)
        }}
      />

      {/* Level 3: Verified Localities inside Selected City */}
      {localities.length > 0 && (
        <div className="bg-surface rounded-2xl border border-subtle p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-main flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#4F46E5]" />
              <span>
                Verified Localities {selectedArea !== 'all' ? `in ${selectedArea}` : 'Across India'} ({localities.length})
              </span>
            </h2>
            {selectedLocality && (
              <button
                type="button"
                onClick={() => setSelectedLocality('')}
                className="text-xs text-[#4F46E5] hover:underline cursor-pointer"
              >
                Show all localities
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {localities.map(loc => {
              const active = selectedLocality.toLowerCase() === (loc.locality || '').toLowerCase()
              return (
                <button
                  key={`${loc.city}-${loc.locality}`}
                  type="button"
                  onClick={() => setSelectedLocality(active ? '' : loc.locality)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-background border border-subtle text-main hover:border-[#4F46E5]'
                  }`}
                >
                  {loc.locality} ({loc.company_count} {loc.company_count === 1 ? 'company' : 'companies'} • {loc.live_jobs_count} jobs)
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Level 4: Individual Verified Office Locations + Selected Office Preview Popup */}
      {offices.length > 0 && (
        <div className="bg-surface rounded-2xl border border-subtle p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-main">
              Verified Company Office Locations ({offices.length})
            </h2>
            <span className="text-[11px] text-muted">Click any office marker to inspect profile &amp; jobs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {offices.slice(0, 12).map(o => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedOffice(o)}
                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  selectedOffice?.id === o.id
                    ? 'border-[#4F46E5] bg-[#4F46E5]/5'
                    : 'border-subtle bg-background hover:border-[#4F46E5]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-main truncate">{o.company_name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      o.live_jobs_count > 0
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-secondary text-muted'
                    }`}
                  >
                    {o.live_jobs_count > 0 ? `${o.live_jobs_count} Jobs` : 'Check Status'}
                  </span>
                </div>
                <p className="text-[11px] text-muted truncate mt-0.5">
                  {[o.locality, o.city, o.state].filter(Boolean).join(', ')} • {o.industry}
                </p>
              </button>
            ))}
          </div>

          {selectedOffice && (
            <div className="rounded-2xl border border-[#4F46E5]/30 bg-background p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedOffice.official_logo_url ? (
                    <img
                      src={selectedOffice.official_logo_url}
                      alt={selectedOffice.company_name}
                      className="w-10 h-10 rounded-xl object-cover border border-subtle"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-[#4F46E5] text-white font-bold flex items-center justify-center">
                      {(selectedOffice.company_name || 'S').charAt(0)}
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-main">{selectedOffice.company_name}</h3>
                    <p className="text-xs text-muted">
                      {[selectedOffice.locality, selectedOffice.city, selectedOffice.state].filter(Boolean).join(', ')} •{' '}
                      {selectedOffice.industry}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOffice(null)}
                  className="p-1 rounded-lg text-muted hover:text-main cursor-pointer"
                  aria-label="Close office preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedOffice.complete_address && (
                <p className="text-xs text-muted">{selectedOffice.complete_address}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href={`/companies/${selectedOffice.company_slug}`}
                  className="px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white font-semibold"
                >
                  View Company
                </Link>
                <Link
                  href={`/companies/${selectedOffice.company_slug}#jobs`}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  View Jobs ({selectedOffice.live_jobs_count})
                </Link>
                {selectedOffice.website_url && (
                  <a
                    href={selectedOffice.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-subtle bg-surface text-main inline-flex items-center gap-1"
                  >
                    <Globe className="w-3.5 h-3.5" /> Official Website
                  </a>
                )}
                {selectedOffice.careers_url && (
                  <a
                    href={selectedOffice.careers_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-subtle bg-surface text-main inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Careers Portal
                  </a>
                )}
                {selectedOffice.google_directions_url && (
                  <a
                    href={selectedOffice.google_directions_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-subtle bg-surface text-main inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5" /> Directions
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Companies List & Filters for Selected Level */}
      <div className="space-y-4 pt-2">
        <div className="bg-surface p-4 sm:p-5 rounded-2xl border border-subtle shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-main flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#4F46E5]" />
                  <span>
                    {selectedLocality
                      ? `Startups in ${selectedLocality}, ${selectedArea}`
                      : selectedArea === 'all' || !selectedArea
                      ? 'All Indian Startups'
                      : `Companies in ${selectedArea}`}
                  </span>
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] font-semibold border border-[#4F46E5]/20">
                  {displayedCompanies.length} {displayedCompanies.length === 1 ? 'Startup' : 'Startups'}
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                {activeAreaMeta
                  ? activeAreaMeta.description
                  : 'Displaying verified startup records across Indian technology corridors.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px]">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={e => setSearchFilter(e.target.value)}
                  placeholder="Filter in this area..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-background border border-subtle rounded-lg text-main placeholder-muted focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <select
                value={selectedIndustry}
                onChange={e => setSelectedIndustry(e.target.value)}
                aria-label="Filter by industry"
                className="px-2.5 py-1.5 text-xs bg-background border border-subtle rounded-lg text-main focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="">All Industry Sectors</option>
                {industries.map(ind => (
                  <option key={ind.slug} value={ind.slug}>
                    {ind.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setHiringOnly(!hiringOnly)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  hiringOnly
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-secondary text-muted border border-subtle hover:text-main'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Hiring Only</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="p-5 h-48 animate-pulse bg-surface border border-subtle rounded-2xl" />
            ))}
          </div>
        ) : displayedCompanies.length === 0 ? (
          <EmptyState
            title="No startups found matching current filters"
            description="Try clearing a locality or industry filter, or return to All India."
            actionLabel="Back to India"
            actionHref="/map"
            onAction={resetAll}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedCompanies.map(company => (
              <CompanyCard key={company.id} company={company} />
            ))}
          </div>
        )}
      </div>

      <GoogleStartupMap />

      <PanIndiaDirectory />
    </div>
  )
}

export default function StartupMapPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-center text-muted">
          <div className="w-8 h-8 rounded-full border-2 border-[#4F46E5]/30 border-t-[#4F46E5] animate-spin mx-auto mb-3" />
          <p className="text-xs">Loading India Startup Map...</p>
        </div>
      }
    >
      <StartupMapContent />
    </Suspense>
  )
}
