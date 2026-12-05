'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import India, { SvgMapLocation } from '@svg-maps/india'
import { JobService } from '@/services/job-service'
import { LocationCount, Statistics } from '@/types'
import {
  Layers,
  ShieldCheck,
  ArrowUpRight,
  Rocket,
  Briefcase,
  UserCheck,
  Building2,
  MapPin,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

export interface HubDefinition {
  id: string
  name: string
  matchKeys: string[]
  state: string
  stateId: string
  svgX: number
  svgY: number
  inBottomChips?: boolean
}

const HUB_DEFINITIONS: HubDefinition[] = [
  { id: 'bengaluru', name: 'Bengaluru', matchKeys: ['bengaluru', 'bangalore'], state: 'Karnataka', stateId: 'ka', svgX: 195, svgY: 565, inBottomChips: true },
  { id: 'hyderabad', name: 'Hyderabad', matchKeys: ['hyderabad'], state: 'Telangana', stateId: 'tg', svgX: 232, svgY: 462, inBottomChips: true },
  { id: 'mumbai', name: 'Mumbai', matchKeys: ['mumbai', 'navi mumbai', 'thane'], state: 'Maharashtra', stateId: 'mh', svgX: 104, svgY: 428, inBottomChips: true },
  { id: 'pune', name: 'Pune', matchKeys: ['pune'], state: 'Maharashtra', stateId: 'mh', svgX: 128, svgY: 445, inBottomChips: true },
  { id: 'chennai', name: 'Chennai', matchKeys: ['chennai'], state: 'Tamil Nadu', stateId: 'tn', svgX: 246, svgY: 558, inBottomChips: true },
  { id: 'delhi-ncr', name: 'Delhi NCR', matchKeys: ['delhi', 'new delhi', 'ncr', 'delhi ncr'], state: 'Delhi', stateId: 'dl', svgX: 186, svgY: 210, inBottomChips: true },
  { id: 'ahmedabad', name: 'Ahmedabad', matchKeys: ['ahmedabad'], state: 'Gujarat', stateId: 'gj', svgX: 82, svgY: 336, inBottomChips: true },
  { id: 'kolkata', name: 'Kolkata', matchKeys: ['kolkata'], state: 'West Bengal', stateId: 'wb', svgX: 392, svgY: 368, inBottomChips: true },
  { id: 'kochi', name: 'Kochi', matchKeys: ['kochi', 'ernakulam'], state: 'Kerala', stateId: 'kl', svgX: 170, svgY: 625 },
  { id: 'jaipur', name: 'Jaipur', matchKeys: ['jaipur'], state: 'Rajasthan', stateId: 'rj', svgX: 158, svgY: 256 },
  { id: 'gurugram', name: 'Gurugram', matchKeys: ['gurugram', 'gurgaon'], state: 'Haryana', stateId: 'hr', svgX: 176, svgY: 218 },
  { id: 'noida', name: 'Noida', matchKeys: ['noida', 'greater noida'], state: 'Uttar Pradesh', stateId: 'up', svgX: 198, svgY: 218 },
]

interface EnrichedHub extends HubDefinition {
  startups: number
  jobs: number
  tier: 'high' | 'medium' | 'low'
  color: string
}

interface IndiaHeroMapProps {
  stats?: Statistics | null
  interactive?: boolean
  isHeroMode?: boolean
  triggerTransition?: boolean
  onTransitionComplete?: () => void
  onSkip?: () => void
  className?: string
}

export default function IndiaHeroMap({
  stats: propStats,
  triggerTransition = false,
  onTransitionComplete,
  className = '',
}: IndiaHeroMapProps) {
  const [stats, setStats] = useState<Statistics | null>(propStats || null)
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [loading, setLoading] = useState(!propStats)
  const [error, setError] = useState<string | null>(null)

  const [selectedHubId, setSelectedHubId] = useState<string>('bengaluru')
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null)
  const [industryFilter, setIndustryFilter] = useState<string>('')
  const [legendOpenMobile, setLegendOpenMobile] = useState(false)

  // Zoom & Pan state
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })

  useEffect(() => {
    if (propStats) setStats(propStats)
  }, [propStats])

  useEffect(() => {
    let active = true
    async function loadMapData() {
      try {
        const [st, locs] = await Promise.all([
          propStats ? Promise.resolve(propStats) : JobService.getStats(),
          JobService.getLocations(),
        ])
        if (!active) return
        setStats(st)
        setLocations(locs || [])
        setError(null)
      } catch {
        if (active) setError('Unable to load live map data')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadMapData()
    return () => {
      active = false
    }
  }, [propStats])

  useEffect(() => {
    if (triggerTransition) {
      const timer = setTimeout(() => {
        if (onTransitionComplete) onTransitionComplete()
      }, 750)
      return () => clearTimeout(timer)
    }
  }, [triggerTransition, onTransitionComplete])

  // Compute dynamic thresholds & enriched hubs from actual backend location counts
  const { enrichedHubs, highMin, medMin } = useMemo(() => {
    const rawCounts = HUB_DEFINITIONS.map(def => {
      const matched = locations.filter(l =>
        def.matchKeys.includes((l.city || '').toLowerCase().trim())
      )
      const startups = matched.reduce((acc, l) => acc + (l.company_count || 0), 0)
      const jobs = matched.reduce((acc, l) => acc + (l.open_jobs_count ?? l.job_count ?? 0), 0)
      return { def, startups, jobs }
    })

    const maxCount = Math.max(...rawCounts.map(r => r.startups), 1)
    const computedHigh = Math.max(2, Math.ceil(maxCount * 0.6))
    const computedMed = Math.max(1, Math.ceil(maxCount * 0.25))

    const hubs: EnrichedHub[] = rawCounts.map(({ def, startups, jobs }) => {
      let tier: 'high' | 'medium' | 'low' = 'low'
      let color = '#35D5F5' // Cyan (low)
      if (startups >= computedHigh) {
        tier = 'high'
        color = '#A44CFF' // Electric Violet (high)
      } else if (startups >= computedMed) {
        tier = 'medium'
        color = '#EC4899' // Pink/Coral (medium)
      }
      return { ...def, startups, jobs, tier, color }
    })

    return { enrichedHubs: hubs, highMin: computedHigh, medMin: computedMed }
  }, [locations])

  const selectedHub = useMemo(
    () => enrichedHubs.find(h => h.id === selectedHubId) || enrichedHubs[0],
    [enrichedHubs, selectedHubId]
  )
  const activeHub = useMemo(
    () => enrichedHubs.find(h => h.id === hoveredHubId) || selectedHub,
    [enrichedHubs, hoveredHubId, selectedHub]
  )

  const bottomCities = useMemo(() => enrichedHubs.filter(h => h.inBottomChips), [enrichedHubs])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return
    const dx = e.clientX - draggingRef.current.startX
    const dy = e.clientY - draggingRef.current.startY
    setPan({ x: draggingRef.current.origX + dx, y: draggingRef.current.origY + dy })
  }

  const handlePointerUp = () => {
    draggingRef.current.active = false
  }

  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const cityQueryParam = encodeURIComponent(selectedHub.name === 'Delhi NCR' ? 'Delhi' : selectedHub.name)
  const industryQueryParam = industryFilter ? `&industry=${encodeURIComponent(industryFilter)}` : ''

  return (
    <div
      className={`rounded-3xl border border-subtle bg-surface shadow-lg overflow-hidden select-none ${className}`}
    >
      {/* 1. Dashboard Header */}
      <div className="px-4 sm:px-5 py-3 bg-white dark:bg-surface border-b border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-8 h-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shadow-sm">
            <Layers className="w-4 h-4" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-main tracking-tight">
            India Startup Atlas
          </h3>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Directory</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={industryFilter}
            onChange={e => setIndustryFilter(e.target.value)}
            aria-label="Filter startups by industry"
            className="hidden sm:block px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-secondary border border-subtle text-xs text-slate-800 dark:text-main focus:outline-none focus:border-purple-500"
          >
            <option value="">All Industries</option>
            <option value="fintech">Fintech</option>
            <option value="saas">SaaS</option>
            <option value="ai">AI &amp; ML</option>
            <option value="ecommerce">E-Commerce</option>
          </select>

          <Link
            href="/map"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-500/35 bg-purple-500/5 hover:bg-purple-500/15 text-xs font-semibold text-[#793CFA] dark:text-purple-300 transition-colors"
          >
            <span>Full Map</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 2. Interactive Map & Statistics Body */}
      <div className="relative bg-[#13182B] p-4 sm:p-5 text-white">
        {error && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/30 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Left Side: 4 Compact Startup Statistics */}
          <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-2.5 z-10">
            <Link
              href="/companies"
              className="rounded-2xl bg-[#EFEAFE] text-[#171B3A] p-3 flex items-center gap-3 hover:scale-[1.02] transition-transform shadow-sm"
            >
              <div className="w-8 h-8 rounded-xl bg-[#793CFA]/15 text-[#793CFA] flex items-center justify-center flex-shrink-0">
                <Rocket className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold leading-none">
                  {loading ? '…' : stats?.verified_companies ?? 0}
                </p>
                <p className="text-[11px] font-medium text-slate-600 truncate">Verified Startups</p>
              </div>
            </Link>

            <Link
              href="/jobs"
              className="rounded-2xl bg-[#E6F8F1] text-[#171B3A] p-3 flex items-center gap-3 hover:scale-[1.02] transition-transform shadow-sm"
            >
              <div className="w-8 h-8 rounded-xl bg-[#16C784]/15 text-[#16C784] flex items-center justify-center flex-shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold leading-none">
                  {loading ? '…' : stats?.total_jobs ?? 0}
                </p>
                <p className="text-[11px] font-medium text-slate-600 truncate">Live Jobs</p>
              </div>
            </Link>

            <Link
              href="/jobs?fresher_only=true"
              className="rounded-2xl bg-[#FDECEF] text-[#171B3A] p-3 flex items-center gap-3 hover:scale-[1.02] transition-transform shadow-sm"
            >
              <div className="w-8 h-8 rounded-xl bg-[#FF6B75]/15 text-[#FF6B75] flex items-center justify-center flex-shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold leading-none">
                  {loading ? '…' : stats?.fresher_jobs ?? 0}
                </p>
                <p className="text-[11px] font-medium text-slate-600 truncate">Fresher Roles</p>
              </div>
            </Link>

            <Link
              href="/locations"
              className="rounded-2xl bg-[#E7F3FF] text-[#171B3A] p-3 flex items-center gap-3 hover:scale-[1.02] transition-transform shadow-sm"
            >
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold leading-none">
                  {loading ? '…' : stats?.total_cities ?? 0}
                </p>
                <p className="text-[11px] font-medium text-slate-600 truncate">Active Hubs</p>
              </div>
            </Link>
          </div>

          {/* Centre: Interactive India SVG Map */}
          <div className="lg:col-span-6 relative flex flex-col items-center justify-center">
            {/* Zoom Controls */}
            <div className="absolute top-1 left-1 z-20 flex items-center gap-1 bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setZoom(z => Math.min(2.2, +(z + 0.25).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label="Zoom in"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(z => Math.max(0.85, +(z - 0.25).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label="Zoom out"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label="Reset map view"
                title="Reset view"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full max-w-[360px] h-[300px] sm:h-[330px] overflow-hidden cursor-grab active:cursor-grabbing flex items-center justify-center"
            >
              <svg
                viewBox={India.viewBox}
                className="w-full h-full transition-transform duration-150"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              >
                <defs>
                  <filter id="hubGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* All Indian States & UTs */}
                {India.locations.map((loc: SvgMapLocation) => {
                  const isHighlighted = activeHub.stateId === loc.id
                  return (
                    <path
                      key={loc.id}
                      d={loc.path}
                      fill={isHighlighted ? '#5B3DF5' : '#2D306E'}
                      fillOpacity={isHighlighted ? 0.85 : 0.65}
                      stroke={isHighlighted ? '#A44CFF' : '#6366F1'}
                      strokeWidth={isHighlighted ? 1.4 : 0.7}
                      strokeOpacity={isHighlighted ? 0.95 : 0.45}
                      className="transition-colors duration-200"
                    />
                  )
                })}

                {/* City Hub Markers */}
                {enrichedHubs.map(hub => {
                  const isSelected = hub.id === selectedHub.id
                  const isHovered = hub.id === hoveredHubId
                  return (
                    <g
                      key={hub.id}
                      className="cursor-pointer"
                      onClick={e => {
                        e.stopPropagation()
                        setSelectedHubId(hub.id)
                      }}
                      onMouseEnter={() => setHoveredHubId(hub.id)}
                      onMouseLeave={() => setHoveredHubId(null)}
                    >
                      <circle
                        cx={hub.svgX}
                        cy={hub.svgY}
                        r={isSelected || isHovered ? 13 : 9}
                        fill={hub.color}
                        fillOpacity={0.28}
                        filter="url(#hubGlow)"
                      />
                      <circle
                        cx={hub.svgX}
                        cy={hub.svgY}
                        r={isSelected ? 5.5 : 4}
                        fill={hub.color}
                        stroke="#FFFFFF"
                        strokeWidth={isSelected ? 1.8 : 1.2}
                      />
                    </g>
                  )
                })}
              </svg>
            </div>

            {/* Compact City Info Popup */}
            <div className="w-full max-w-sm rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white truncate">
                  {activeHub.name} <span className="font-normal text-indigo-200">• {activeHub.state}</span>
                </p>
                <p className="text-[11px] text-indigo-200">
                  {activeHub.startups} Verified Startups • {activeHub.jobs} Active Jobs
                </p>
              </div>
              <Link
                href={`/companies?city=${cityQueryParam}${industryQueryParam}`}
                className="px-2.5 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-colors"
              >
                <span>Explore</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Right Side: Startup Density Legend */}
          <div className="lg:col-span-3 z-10">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setLegendOpenMobile(!legendOpenMobile)}
                className="w-full flex items-center justify-between text-xs font-bold text-white lg:cursor-default"
              >
                <span>Startup Density</span>
                <span className="lg:hidden">
                  {legendOpenMobile ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              <div className={`${legendOpenMobile ? 'block' : 'hidden'} lg:block space-y-2 text-[11px]`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-indigo-100">
                    <span className="w-3 h-3 rounded-full bg-[#A44CFF]" />
                    <span>High Density</span>
                  </span>
                  <span className="text-indigo-200 font-semibold">{highMin}+ startups</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-indigo-100">
                    <span className="w-3 h-3 rounded-full bg-[#EC4899]" />
                    <span>Medium Density</span>
                  </span>
                  <span className="text-indigo-200 font-semibold">
                    {medMin}–{Math.max(medMin, highMin - 1)} startups
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-indigo-100">
                    <span className="w-3 h-3 rounded-full bg-[#35D5F5]" />
                    <span>Emerging Hub</span>
                  </span>
                  <span className="text-indigo-200 font-semibold">
                    0–{Math.max(0, medMin - 1)} startups
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Explore by City Section (Responsive Wrapping — No Horizontal Scrollbar) */}
        <div className="mt-5 pt-4 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#A44CFF]" />
              <h4 className="text-xs sm:text-sm font-bold text-white">Explore by City</h4>
            </div>
            <Link
              href={`/companies?city=${cityQueryParam}${industryQueryParam}`}
              className="text-xs font-semibold text-purple-300 hover:text-white inline-flex items-center gap-1"
            >
              <span>Explore Startups</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {bottomCities.map(city => {
              const active = city.id === selectedHub.id
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => setSelectedHubId(city.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-white text-[#171B3A] hover:bg-slate-100 border border-white/20'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 opacity-80" />
                  <span>
                    {city.name} ({city.startups})
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
