'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import Link from 'next/link'
import India, { SvgMapLocation } from '@svg-maps/india'
import { CompanyListItem, LocationCount } from '@/types'
import { 
  MapPin, 
  Building2, 
  Briefcase, 
  Sparkles, 
  ExternalLink, 
  Search, 
  ChevronRight,
  Layers,
  ShieldCheck,
  Compass,
  RotateCcw
} from 'lucide-react'

export interface AreaHubDef {
  id: string
  name: string
  state: string
  stateId: string
  svgX: number
  svgY: number
  labelAnchor?: 'start' | 'end' | 'middle'
  labelDx?: number
  labelDy?: number
  color: string
  accentGradient: string
  description: string
  keyAreas: string[]
  topSectors: string[]
}

export const AREA_HUBS: AreaHubDef[] = [
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    stateId: 'ka',
    svgX: 195,
    svgY: 565,
    labelAnchor: 'end',
    labelDx: -12,
    labelDy: 2,
    color: '#8B5CF6',
    accentGradient: 'from-purple-500 to-indigo-600',
    description: 'Silicon Valley of India — Epicenter of AI, SaaS, Fintech & DeepTech.',
    keyAreas: ['Koramangala', 'Bellandur & ORR', 'HSR Layout', 'Indiranagar', 'Whitefield', 'JP Nagar'],
    topSectors: ['Fintech', 'Developer Tools', 'AI & Machine Learning', 'FoodTech']
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    stateId: 'tg',
    svgX: 232,
    svgY: 462,
    labelAnchor: 'start',
    labelDx: 14,
    labelDy: 2,
    color: '#10B981',
    accentGradient: 'from-emerald-500 to-teal-600',
    description: 'Cyberabad & HITEC City — Leading hub for Enterprise SaaS, Aerospace & HRTech.',
    keyAreas: ['HITEC City', 'Gachibowli', 'Kondapur & Whitefields', 'Madhapur', 'Financial District'],
    topSectors: ['Enterprise SaaS', 'HR Technology', 'SpaceTech', 'DeepTech']
  },
  {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    stateId: 'tn',
    svgX: 246,
    svgY: 558,
    labelAnchor: 'start',
    labelDx: 14,
    labelDy: 2,
    color: '#FACC15',
    accentGradient: 'from-amber-400 to-yellow-600',
    description: 'SaaS Capital of India — Global B2B SaaS, Conversational AI & Cloud Infrastructure.',
    keyAreas: ['OMR & Rajiv Gandhi Salai', 'Perungudi', 'Tidel Park & Tharamani', 'Guindy', 'Adyar'],
    topSectors: ['B2B SaaS', 'Customer Experience', 'Conversational AI', 'Fintech']
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    stateId: 'mh',
    svgX: 104,
    svgY: 428,
    labelAnchor: 'end',
    labelDx: -12,
    labelDy: -2,
    color: '#06B6D4',
    accentGradient: 'from-cyan-500 to-blue-600',
    description: 'Financial & Consumer Tech Capital — Neobanking, Quick Commerce & Media Tech.',
    keyAreas: ['BKC (Bandra Kurla)', 'Andheri East & Vikhroli', 'Lower Parel', 'Powai', 'Worli'],
    topSectors: ['Fintech & WealthTech', 'Quick Commerce', 'Ecommerce', 'MediaTech']
  },
  {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    stateId: 'mh',
    svgX: 128,
    svgY: 445,
    labelAnchor: 'start',
    labelDx: 12,
    labelDy: 12,
    color: '#EC4899',
    accentGradient: 'from-pink-500 to-rose-600',
    description: 'Oxford of the East & Auto-Tech Corridor — Cloud Security & Contract Intelligence.',
    keyAreas: ['Baner & Balewadi', 'Senapati Bapat Rd', 'Hinjewadi IT Park', 'Kalyani Nagar', 'Viman Nagar'],
    topSectors: ['Cybersecurity', 'Contract Intelligence', 'CleanTech', 'AutoTech']
  },
  {
    id: 'delhi-ncr',
    name: 'Delhi NCR',
    state: 'Delhi',
    stateId: 'dl',
    svgX: 186,
    svgY: 210,
    labelAnchor: 'start',
    labelDx: 14,
    labelDy: 2,
    color: '#FF9F43',
    accentGradient: 'from-orange-500 to-amber-600',
    description: 'Gurugram & Noida Corridor — Quick Commerce, Consumer Platforms, Robotics & D2C.',
    keyAreas: ['Cyber City Gurugram', 'Golf Course Road', 'Sector 62 Noida', 'Faridabad', 'Aerocity'],
    topSectors: ['Consumer Tech', 'Ecommerce & D2C', 'Fintech', 'Warehouse Robotics']
  },
  {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    state: 'Gujarat',
    stateId: 'gj',
    svgX: 82,
    svgY: 336,
    labelAnchor: 'end',
    labelDx: -12,
    labelDy: 2,
    color: '#3B82F6',
    accentGradient: 'from-blue-500 to-indigo-600',
    description: 'GIFT City & Western Corridor — International Financial Services, EdTech & Clean Energy.',
    keyAreas: ['GIFT City', 'SG Highway', 'Prahlad Nagar', 'Bodakdev', 'Sanand Tech Zone'],
    topSectors: ['Fintech & RegTech', 'Clean Energy', 'EdTech', 'Logistics']
  }
]

interface InteractiveIndiaMapProps {
  companies: CompanyListItem[]
  locations: LocationCount[]
  selectedState?: string
  selectedArea: string
  onSelectState?: (stateName: string) => void
  onSelectArea: (areaName: string) => void
}

export default function InteractiveIndiaMap({
  companies,
  locations,
  selectedState = '',
  selectedArea,
  onSelectState,
  onSelectArea
}: InteractiveIndiaMapProps) {
  const [hoveredHub, setHoveredHub] = useState<AreaHubDef | null>(null)
  const [hoveredState, setHoveredState] = useState<SvgMapLocation | null>(null)
  const [areaSearch, setAreaSearch] = useState('')
  const pathRefs = useRef<Record<string, SVGPathElement | null>>({})
  const [focusedViewBox, setFocusedViewBox] = useState<string>('-30 -10 670 720')

  // Map state company & job counts across all 36 Indian states & UTs
  const stateMetrics = useMemo(() => {
    const counts: Record<string, { companies: number; jobs: number }> = {}

    for (const loc of India.locations) {
      const stateName = loc.name.toLowerCase()
      const matching = companies.filter(c => {
        const cState = (c.state || '').toLowerCase()
        const cCity = (c.city || '').toLowerCase()
        return cState.includes(stateName) || 
               stateName.includes(cState) ||
               (loc.id === 'ka' && cCity.includes('bengaluru')) ||
               (loc.id === 'tg' && cCity.includes('hyderabad')) ||
               (loc.id === 'tn' && cCity.includes('chennai')) ||
               (loc.id === 'mh' && (cCity.includes('mumbai') || cCity.includes('pune'))) ||
               (loc.id === 'dl' && (cCity.includes('delhi') || cCity.includes('gurugram') || cCity.includes('noida'))) ||
               (loc.id === 'gj' && (cCity.includes('ahmedabad') || cCity.includes('gandhinagar')))
      })

      counts[loc.id] = {
        companies: matching.length,
        jobs: matching.reduce((sum, c) => sum + (c.active_jobs_count || 0), 0)
      }
    }
    return counts
  }, [companies])

  // Map area hub company & job counts
  const hubMetrics = useMemo(() => {
    const counts: Record<string, { companies: number; jobs: number }> = {}
    
    for (const hub of AREA_HUBS) {
      const matching = companies.filter(c => {
        const cityMatch = (c.city || '').toLowerCase().includes(hub.name.toLowerCase()) ||
                          hub.name.toLowerCase().includes((c.city || '').toLowerCase())
        const stateMatch = c.state && hub.state.toLowerCase().includes(c.state.toLowerCase())
        return cityMatch || stateMatch
      })

      counts[hub.id] = {
        companies: matching.length,
        jobs: matching.reduce((sum, c) => sum + (c.active_jobs_count || 0), 0)
      }
    }
    return counts
  }, [companies])

  // Active hub definition if selected
  const activeHub = useMemo(() => {
    if (!selectedArea || selectedArea === 'all') return null
    return AREA_HUBS.find(h => 
      h.name.toLowerCase() === selectedArea.toLowerCase() ||
      h.id === selectedArea.toLowerCase() ||
      h.state.toLowerCase() === selectedArea.toLowerCase()
    ) || null
  }, [selectedArea])

  // Determine active state ID from selectedState or selectedArea
  const activeStateId = useMemo(() => {
    const target = (selectedState || (selectedArea && selectedArea !== 'all' ? selectedArea : '')).trim()
    if (!target) return null
    const hub = AREA_HUBS.find(h =>
      h.name.toLowerCase() === target.toLowerCase() ||
      h.id === target.toLowerCase() ||
      h.state.toLowerCase() === target.toLowerCase()
    )
    if (hub) return hub.stateId

    const foundState = India.locations.find(l =>
      l.name.toLowerCase() === target.toLowerCase() ||
      l.name.toLowerCase().includes(target.toLowerCase()) ||
      target.toLowerCase().includes(l.name.toLowerCase())
    )
    return foundState ? foundState.id : null
  }, [selectedState, selectedArea])

  // Focus SVG viewBox directly onto the selected State when drilled down
  useEffect(() => {
    if (!activeStateId) {
      setFocusedViewBox('-30 -10 670 720')
      return
    }
    const el = pathRefs.current[activeStateId]
    if (!el) return
    try {
      const box = el.getBBox()
      if (box.width > 0 && box.height > 0) {
        const pad = Math.max(box.width, box.height) * 0.2 + 12
        setFocusedViewBox(
          `${(box.x - pad).toFixed(1)} ${(box.y - pad).toFixed(1)} ${(box.width + pad * 2).toFixed(1)} ${(box.height + pad * 2).toFixed(1)}`
        )
      }
    } catch {}
  }, [activeStateId])

  // Filtered hubs based on search
  const filteredHubs = useMemo(() => {
    if (!areaSearch.trim()) return AREA_HUBS
    const q = areaSearch.toLowerCase().trim()
    return AREA_HUBS.filter(h => 
      h.name.toLowerCase().includes(q) ||
      h.state.toLowerCase().includes(q) ||
      h.keyAreas.some(a => a.toLowerCase().includes(q)) ||
      h.topSectors.some(s => s.toLowerCase().includes(q))
    )
  }, [areaSearch])

  return (
    <div className="space-y-6">
      {/* ─────────────────────────────────────────────────────────────
         INTERACTIVE MAP WORKSPACE: AUTHENTIC INDIA MAP + AREA DOCK
         ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Authentic Geographic SVG Map of India */}
        <div className="lg:col-span-7 p-4 sm:p-6 rounded-xl border border-subtle relative overflow-hidden bg-surface shadow-sm">
          {/* Map Header Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-subtle">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-main tracking-tight flex items-center gap-2">
                <span>
                  {activeStateId
                    ? `${India.locations.find(l => l.id === activeStateId)?.name || 'State'} Map`
                    : 'Interactive Map of India'}
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-secondary text-muted border border-subtle">
                  {activeStateId ? 'State Focus' : '36 States & UTs'}
                </span>
              </h2>
            </div>
            
            <div className="flex items-center gap-2 text-xs">
              {(activeStateId || (selectedArea && selectedArea !== 'all')) && (
                <button
                  onClick={() => {
                    onSelectState?.('')
                    onSelectArea('all')
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-secondary hover:bg-surface text-muted hover:text-main border border-subtle flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Back to India</span>
                </button>
              )}

              <button
                onClick={() => {
                  onSelectState?.('')
                  onSelectArea('all')
                }}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                  !activeStateId && (selectedArea === 'all' || !selectedArea)
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-secondary text-muted hover:text-main border border-subtle'
                }`}
              >
                All India ({companies.length})
              </button>
            </div>
          </div>

          {/* SVG Map Container */}
          <div className="relative w-full aspect-[612/696] flex items-center justify-center select-none py-2">
            <svg
              viewBox={focusedViewBox}
              className="w-full h-auto overflow-hidden transition-all duration-300"
              style={{ maxHeight: '560px' }}
            >
              <defs>
                {/* Radial Glow Filters */}
                <radialGradient id="mapAmbientGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.10" />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                </radialGradient>
                <filter id="pinGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="activeStateGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#8B5CF6" floodOpacity="0.45" />
                </filter>
              </defs>

              {/* Atmospheric Background Halo */}
              <circle cx="280" cy="360" r="280" fill="url(#mapAmbientGlow)" pointerEvents="none" />

              {/* Decorative Geo-Coordinate Grid */}
              <g stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 4" opacity="0.08" className="text-muted" pointerEvents="none">
                <line x1="10" y1="150" x2="610" y2="150" />
                <line x1="10" y1="300" x2="610" y2="300" />
                <line x1="10" y1="450" x2="610" y2="450" />
                <line x1="10" y1="600" x2="610" y2="600" />
                <line x1="150" y1="30" x2="150" y2="690" />
                <line x1="300" y1="30" x2="300" y2="690" />
                <line x1="450" y1="30" x2="450" y2="690" />
              </g>

              {/* ─────────────────────────────────────────────────────────────
                 AUTHENTIC 36 STATE & UT BOUNDARIES FROM @svg-maps/india
                 ───────────────────────────────────────────────────────────── */}
              <g className="states-group">
                {India.locations.map(loc => {
                  const isStateActive = activeStateId === loc.id
                  const isStateHovered = hoveredState?.id === loc.id
                  const stateCount = stateMetrics[loc.id]?.companies || 0
                  const hasCompanies = stateCount > 0

                  return (
                    <path
                      key={loc.id}
                      ref={el => {
                        pathRefs.current[loc.id] = el
                      }}
                      id={loc.id}
                      name={loc.name}
                      d={loc.path}
                      onClick={() => {
                        onSelectState?.(loc.name)
                        const matchedHub = AREA_HUBS.find(h => h.stateId === loc.id)
                        onSelectArea(matchedHub ? matchedHub.name : 'all')
                      }}
                      onMouseEnter={() => setHoveredState(loc)}
                      onMouseLeave={() => setHoveredState(null)}
                      className="transition-all duration-200 cursor-pointer"
                      style={{
                        opacity: activeStateId && !isStateActive ? 0.14 : 1,
                        fill: isStateActive
                          ? 'rgba(79, 70, 229, 0.24)'
                          : isStateHovered
                          ? 'rgba(79, 70, 229, 0.18)'
                          : hasCompanies
                          ? 'var(--color-state-active, rgba(79, 70, 229, 0.08))'
                          : 'var(--color-state-idle, rgba(148, 163, 184, 0.08))',
                        stroke: isStateActive
                          ? '#4F46E5'
                          : isStateHovered
                          ? '#6366F1'
                          : 'var(--color-border-subtle, rgba(148, 163, 184, 0.35))',
                        strokeWidth: isStateActive ? '1.6' : isStateHovered ? '1.2' : '0.75',
                        strokeLinejoin: 'round',
                        strokeLinecap: 'round',
                      }}
                    />
                  )
                })}
              </g>

              {/* Regional Connecting Innovation Arcs */}
              <g stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.3" className="text-startup-purple" pointerEvents="none">
                {/* Bengaluru to Hyderabad */}
                <path d="M 195 565 Q 220 510 232 462" fill="none" />
                {/* Bengaluru to Chennai */}
                <path d="M 195 565 Q 225 568 246 558" fill="none" />
                {/* Mumbai to Pune */}
                <path d="M 104 428 Q 116 438 128 445" fill="none" />
                {/* Mumbai to Bengaluru */}
                <path d="M 104 428 Q 140 500 195 565" fill="none" />
                {/* Delhi NCR to Bengaluru */}
                <path d="M 186 210 Q 185 380 195 565" fill="none" />
                {/* Mumbai to Ahmedabad */}
                <path d="M 104 428 Q 88 380 82 336" fill="none" />
                {/* Delhi NCR to Hyderabad */}
                <path d="M 186 210 Q 215 330 232 462" fill="none" />
              </g>

              {/* ─────────────────────────────────────────────────────────────
                 ACCURATELY POSITIONED TECH HUB NODES & PIN LABELS
                 ───────────────────────────────────────────────────────────── */}
              {AREA_HUBS.map(hub => {
                const isSelected = selectedArea.toLowerCase() === hub.name.toLowerCase() ||
                                   selectedArea.toLowerCase() === hub.id ||
                                   selectedArea.toLowerCase() === hub.state.toLowerCase()
                const isHovered = hoveredHub?.id === hub.id
                const counts = hubMetrics[hub.id] || { companies: 0, jobs: 0 }
                const anchor = hub.labelAnchor || 'start'
                const dx = hub.labelDx ?? 13
                const dy = hub.labelDy ?? 3

                return (
                  <g
                    key={hub.id}
                    className="cursor-pointer group"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectArea(hub.name)
                    }}
                    onMouseEnter={() => setHoveredHub(hub)}
                    onMouseLeave={() => setHoveredHub(null)}
                  >
                    {/* Pulsing selection aura */}
                    {(isSelected || isHovered) && (
                      <circle
                        cx={hub.svgX}
                        cy={hub.svgY}
                        r="22"
                        fill={hub.color}
                        opacity="0.25"
                        className="animate-ping"
                        pointerEvents="none"
                      />
                    )}

                    {/* Outer glowing beacon halo */}
                    <circle
                      cx={hub.svgX}
                      cy={hub.svgY}
                      r={isSelected ? "14" : "10"}
                      fill={hub.color}
                      opacity={isSelected ? "0.35" : "0.2"}
                      stroke={hub.color}
                      strokeWidth={isSelected ? "2" : "1"}
                      className="transition-all duration-200"
                    />

                    {/* Center Pin Node */}
                    <circle
                      cx={hub.svgX}
                      cy={hub.svgY}
                      r={isSelected ? "6.5" : "5"}
                      fill={hub.color}
                      filter="url(#pinGlow)"
                      className="transition-all duration-200"
                    />

                    {/* Inner core white highlight */}
                    <circle
                      cx={hub.svgX}
                      cy={hub.svgY}
                      r="2"
                      fill="#FFFFFF"
                    />

                    {/* City Name Label on Map */}
                    <text
                      x={hub.svgX + dx}
                      y={hub.svgY + dy}
                      textAnchor={anchor}
                      fill={isSelected ? hub.color : 'currentColor'}
                      fontSize={isSelected ? "12" : "10.5"}
                      fontWeight={isSelected ? "800" : "700"}
                      className={`text-main transition-colors ${isSelected ? 'underline' : ''}`}
                      style={{
                        paintOrder: 'stroke',
                        stroke: 'var(--color-surface, #ffffff)',
                        strokeWidth: '3px',
                        strokeLinejoin: 'round'
                      }}
                    >
                      {hub.name}
                    </text>

                    {/* Startup Count Badge Next to Label */}
                    <text
                      x={hub.svgX + dx}
                      y={hub.svgY + dy + 12}
                      textAnchor={anchor}
                      fill="currentColor"
                      fontSize="9"
                      fontWeight="500"
                      className="text-muted"
                      style={{
                        paintOrder: 'stroke',
                        stroke: 'var(--color-surface, #ffffff)',
                        strokeWidth: '2.5px',
                        strokeLinejoin: 'round'
                      }}
                    >
                      {counts.companies} startups • {counts.jobs} jobs
                    </text>
                  </g>
                )
              })}
            </svg>

            {/* Hover Tooltip Overlay for Hub */}
            {hoveredHub && (
              <div 
                className="absolute z-30 pointer-events-none glass-panel px-3 py-2 rounded-xl border border-subtle shadow-2xl animate-fade-in text-xs max-w-xs"
                style={{
                  left: `${Math.min(75, Math.max(10, (hoveredHub.svgX / 612) * 100))}%`,
                  top: `${Math.min(80, Math.max(10, (hoveredHub.svgY / 696) * 100))}%`,
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-main">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hoveredHub.color }} />
                  <span>{hoveredHub.name}, {hoveredHub.state}</span>
                </div>
                <p className="text-[10px] text-muted mt-0.5">{hoveredHub.description}</p>
                <div className="flex items-center gap-2 mt-1.5 font-semibold text-[10px]">
                  <span className="text-startup-purple font-bold">
                    {hubMetrics[hoveredHub.id]?.companies || 0} Startups
                  </span>
                  <span>•</span>
                  <span className="text-emerald-500 font-bold">
                    {hubMetrics[hoveredHub.id]?.jobs || 0} Open Jobs
                  </span>
                </div>
              </div>
            )}

            {/* Hover Tooltip for State without active Hub hover */}
            {!hoveredHub && hoveredState && (
              <div 
                className="absolute bottom-4 left-4 z-20 pointer-events-none glass-panel px-3 py-2 rounded-xl border border-subtle shadow-lg text-xs"
              >
                <div className="flex items-center gap-1.5 font-bold text-main">
                  <MapPin className="w-3.5 h-3.5 text-startup-purple" />
                  <span>{hoveredState.name}</span>
                </div>
                <div className="text-[10px] text-muted mt-0.5">
                  {stateMetrics[hoveredState.id]?.companies || 0} companies • {stateMetrics[hoveredState.id]?.jobs || 0} jobs
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-subtle flex flex-col sm:flex-row items-center justify-between text-[11px] text-dim gap-2">
            <span>🗺️ Geographically accurate India map with 36 states and union territories</span>
            <span>💡 Click any state or city hub to filter companies</span>
          </div>
        </div>

        {/* Right Column: Area Intelligence & Hub Quick Selector */}
        <div className="lg:col-span-5 space-y-4">
          {/* Area Search / Filter Bar */}
          <div className="glass-panel p-3.5 rounded-2xl border border-subtle shadow-md space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
              <input
                type="text"
                value={areaSearch}
                onChange={e => setAreaSearch(e.target.value)}
                placeholder="Filter by city, state or corridor (e.g. Koramangala, OMR, BKC)..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple"
              />
            </div>

            {/* Quick Hub Selector Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {filteredHubs.map(hub => {
                const isSelected = selectedArea.toLowerCase() === hub.name.toLowerCase() ||
                                   selectedArea.toLowerCase() === hub.id ||
                                   selectedArea.toLowerCase() === hub.state.toLowerCase()
                const counts = hubMetrics[hub.id] || { companies: 0, jobs: 0 }
                return (
                  <button
                    key={hub.id}
                    onClick={() => onSelectArea(hub.name)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-surface text-main border-2 shadow-sm font-bold'
                        : 'bg-secondary text-muted hover:text-main border border-subtle'
                    }`}
                    style={{
                      borderColor: isSelected ? hub.color : undefined
                    }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hub.color }} />
                    <span>{hub.name}</span>
                    <span className="text-[10px] opacity-75 font-mono">({counts.companies})</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active Area Intelligence Card */}
          {activeHub ? (
            <div 
              className="glass-panel p-5 rounded-2xl border border-subtle shadow-lg space-y-4"
              style={{ borderLeft: `4px solid ${activeHub.color}` }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white shadow-sm"
                      style={{ backgroundColor: activeHub.color }}
                    >
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-main">{activeHub.name} Tech Hub</h3>
                      <p className="text-[11px] text-muted">{activeHub.state}, India</p>
                    </div>
                  </div>

                  <span className="text-xs px-2.5 py-1 rounded-full bg-secondary font-mono text-dim border border-subtle">
                    {activeHub.svgX}°E, {activeHub.svgY}°N
                  </span>
                </div>

                <p className="text-xs text-muted mt-2.5 leading-relaxed">
                  {activeHub.description}
                </p>
              </div>

              {/* Area Metrics */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-subtle">
                <div className="p-2.5 rounded-xl bg-secondary/60 border border-subtle">
                  <div className="text-[10px] text-muted font-medium">Verified Companies</div>
                  <div className="text-lg font-black text-main mt-0.5">
                    {hubMetrics[activeHub.id]?.companies || 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Live Vacancies</div>
                  <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {hubMetrics[activeHub.id]?.jobs || 0}
                  </div>
                </div>
              </div>

              {/* Key Neighborhood Corridors */}
              <div>
                <div className="text-[11px] font-bold text-main uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-startup-coral" />
                  <span>Key Tech Corridors & Areas:</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeHub.keyAreas.map(area => (
                    <span 
                      key={area}
                      className="text-[10px] px-2 py-0.5 rounded bg-secondary text-dim border border-subtle"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              {/* Dominant Sectors */}
              <div>
                <div className="text-[11px] font-bold text-main uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-startup-purple" />
                  <span>Top Innovation Verticals:</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeHub.topSectors.map(sec => (
                    <span 
                      key={sec}
                      className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-startup-purple/10 text-startup-purple border border-startup-purple/20"
                    >
                      {sec}
                    </span>
                  ))}
                </div>
              </div>

              {/* Direct Actions */}
              <div className="pt-2 border-t border-subtle flex items-center justify-between">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`startups and tech headquarters in ${activeHub.name} India`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted hover:text-main flex items-center gap-1 transition-colors"
                >
                  <span>Google Maps Satellite View</span>
                  <ExternalLink className="w-3 h-3 text-dim" />
                </a>

                <Link
                  href={`/jobs?city=${encodeURIComponent(activeHub.name)}`}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <span>View All Open Jobs ({hubMetrics[activeHub.id]?.jobs || 0}) →</span>
                </Link>
              </div>
            </div>
          ) : (
            /* Pan India Overview Card */
            <div className="glass-panel p-5 rounded-2xl border border-subtle shadow-md space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-startup-purple/15 text-startup-purple flex items-center justify-center font-bold">
                  🇮🇳
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-main">Pan-India Startup Geography</h3>
                  <p className="text-[11px] text-muted">Across 36 states and union territories</p>
                </div>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                India&apos;s verified technology ecosystem is distributed across 7 major innovation centers, with Bengaluru leading in AI & SaaS, Hyderabad in enterprise tech, Mumbai in fintech, Chennai in global cloud software, Pune in cybersecurity, Delhi NCR in consumer scale, and Ahmedabad/GIFT City in global finance.
              </p>
              <div className="text-[11px] text-dim pt-2 border-t border-subtle">
                Click any state or regional hub on the map or use the search dock to inspect companies in that specific area.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
