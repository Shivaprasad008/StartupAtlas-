'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { setOptions, importLibrary } from '@googlemaps/js-api-loader'
import { MarkerClusterer } from '@googlemaps/markerclusterer'
import { JobService } from '@/services/job-service'
import CompanyLogo, { resolveHighResLogo } from '@/components/companies/CompanyLogo'
import {
  MapPin,
  Search,
  ExternalLink,
  Navigation,
  Building2,
  Briefcase,
  RotateCcw,
  Globe,
} from 'lucide-react'

export interface MapOfficeMarker {
  id: string
  company_id: string
  company_name: string
  company_slug: string
  website_url?: string | null
  industry: string
  official_logo_url?: string | null
  cartoon_logo_url?: string | null
  brand_primary_color: string
  office_name: string
  office_type: string
  address?: string | null
  complete_address?: string | null
  locality?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  google_place_id?: string | null
  latitude?: number | null
  longitude?: number | null
  location_accuracy: string
  verification_status: string
  live_jobs_count: number
  google_maps_url?: string | null
  google_directions_url?: string | null
}

const CITY_PRESETS: Record<string, { lat: number; lng: number; zoom: number }> = {
  'All India': { lat: 22.5, lng: 79.0, zoom: 5 },
  Bengaluru: { lat: 12.9716, lng: 77.5946, zoom: 12 },
  Hyderabad: { lat: 17.385, lng: 78.4867, zoom: 12 },
  Mumbai: { lat: 19.076, lng: 72.8777, zoom: 12 },
  Pune: { lat: 18.5204, lng: 73.8567, zoom: 12 },
  Chennai: { lat: 13.0827, lng: 80.2707, zoom: 12 },
  Delhi: { lat: 28.6139, lng: 77.209, zoom: 12 },
  Gurugram: { lat: 28.4595, lng: 77.0266, zoom: 12 },
  Noida: { lat: 28.5355, lng: 77.391, zoom: 12 },
}

const ACCURACY_LABELS: Record<string, { label: string; badgeClass: string }> = {
  exact_building: { label: 'Exact Office Location', badgeClass: 'bg-emerald-500/15 text-emerald-500' },
  verified_street: { label: 'Verified Street Address', badgeClass: 'bg-emerald-500/15 text-emerald-500' },
  approximate_locality: { label: 'Verified Business Locality', badgeClass: 'bg-indigo-500/15 text-indigo-500' },
  city_only: { label: 'City-level Estimate (Not Exact Pin)', badgeClass: 'bg-amber-500/15 text-amber-500' },
  district_only: { label: 'District-level Estimate (Not Exact Pin)', badgeClass: 'bg-amber-500/15 text-amber-500' },
  address_unavailable: { label: 'Address Unavailable', badgeClass: 'bg-secondary text-muted' },
}

export default function GoogleStartupMap() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const [offices, setOffices] = useState<MapOfficeMarker[]>([])
  const [selectedCity, setSelectedCity] = useState<string>('All India')
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid' | 'satellite'>('hybrid')
  const [searchText, setSearchText] = useState('')
  const [selectedOffice, setSelectedOffice] = useState<MapOfficeMarker | null>(null)
  const [loading, setLoading] = useState(true)
  const [googleMapReady, setGoogleMapReady] = useState(false)

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'

  useEffect(() => {
    JobService.getCompanyOfficesMap()
      .then(res => setOffices(res.offices || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filteredOffices = useMemo(() => {
    return offices.filter(o => {
      if (selectedCity !== 'All India' && (o.city || '').toLowerCase() !== selectedCity.toLowerCase()) {
        return false
      }
      if (searchText.trim()) {
        const q = searchText.toLowerCase()
        return (
          o.company_name.toLowerCase().includes(q) ||
          (o.city || '').toLowerCase().includes(q) ||
          (o.state || '').toLowerCase().includes(q) ||
          (o.locality || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [offices, selectedCity, searchText])

  useEffect(() => {
    if (!apiKey || !mapContainerRef.current || loading) return

    let cancelled = false
    setOptions({ key: apiKey, v: 'weekly', libraries: ['marker'] })

    Promise.all([importLibrary('maps'), importLibrary('marker')]).then(([{ Map }, { AdvancedMarkerElement }]) => {
      if (cancelled || !mapContainerRef.current) return

      const preset = CITY_PRESETS[selectedCity] || CITY_PRESETS['All India']
      const map = new Map(mapContainerRef.current, {
        center: { lat: preset.lat, lng: preset.lng },
        zoom: preset.zoom,
        mapId,
        mapTypeId,
        mapTypeControl: false,
        streetViewControl: false,
      })

      const markers = filteredOffices
        .filter(
          o =>
            o.latitude !== null &&
            o.latitude !== undefined &&
            o.longitude !== null &&
            o.longitude !== undefined &&
            o.location_accuracy !== 'city_only' &&
            o.location_accuracy !== 'district_only' &&
            o.location_accuracy !== 'address_unavailable'
        )
        .map((o) => {
          const lat = o.latitude as number
          const lng = o.longitude as number

          const el = document.createElement('div')
          el.style.width = selectedOffice?.id === o.id ? '44px' : '34px'
          el.style.height = selectedOffice?.id === o.id ? '44px' : '34px'
          el.style.borderRadius = '9999px'
          el.style.border = `2.5px solid ${o.brand_primary_color || '#6366F1'}`
          el.style.background = '#ffffff'
          el.style.boxShadow = '0 4px 12px rgba(0,0,0,0.22)'
          el.style.overflow = 'hidden'
          el.style.cursor = 'pointer'
          el.title = `${o.company_name} • ${o.locality || o.city || 'India'} • ${o.office_type}`

          const img = document.createElement('img')
          img.src = resolveHighResLogo(o.official_logo_url, o.website_url) || ''
          img.alt = o.company_name
          img.style.width = '100%'
          img.style.height = '100%'
          img.style.objectFit = 'contain'
          img.style.padding = '4px'
          el.appendChild(img)

          const marker = new AdvancedMarkerElement({
            map,
            position: { lat, lng },
            content: el,
            title: `${o.company_name} (${o.office_type})`,
          })
          marker.addListener('click', () => setSelectedOffice(o))
          return marker
        })

      new MarkerClusterer({ map, markers })
      setGoogleMapReady(true)
    }).catch(() => {
      setGoogleMapReady(false)
    })

    return () => {
      cancelled = true
    }
  }, [apiKey, mapId, selectedCity, filteredOffices, loading, selectedOffice?.id, mapTypeId])

  const accuracyMeta = selectedOffice
    ? ACCURACY_LABELS[selectedOffice.location_accuracy] || ACCURACY_LABELS.city_only
    : null

  return (
    <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-subtle space-y-4">
      {/* Header & City Zoom Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-main font-heading flex items-center gap-2">
            <MapPin className="w-4 h-4 text-indigo-500" />
            <span>Google Maps Company Office Explorer</span>
          </h2>
          <p className="text-xs text-muted">
            Select a city (e.g., Bengaluru) to zoom in and click any company logo marker to view the verified office & Google Maps link.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-input p-0.5 text-[11px]">
            {(['roadmap', 'hybrid', 'satellite'] as const).map(mode => (
              <button
                key={mode}
                type="button"
                onClick={() => setMapTypeId(mode)}
                className={`px-2 py-1 rounded-md capitalize cursor-pointer ${
                  mapTypeId === mode ? 'bg-[#4F46E5] text-white font-semibold' : 'text-muted hover:text-main'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-2.5" />
            <input
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="Search company, city, area..."
              className="h-8 pl-8 pr-3 rounded-lg bg-input border border-border text-xs text-main"
            />
          </div>
          {selectedCity !== 'All India' && (
            <button
              onClick={() => {
                setSelectedCity('All India')
                setSelectedOffice(null)
              }}
              className="h-8 px-2.5 rounded-lg border border-subtle text-xs text-muted hover:text-main flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset India</span>
            </button>
          )}
        </div>
      </div>

      {/* City Zoom Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {Object.keys(CITY_PRESETS).map(city => (
          <button
            key={city}
            onClick={() => {
              setSelectedCity(city)
              setSelectedOffice(null)
            }}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              selectedCity === city
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-secondary text-muted hover:text-main border border-subtle'
            }`}
          >
            {city}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Google Map Canvas (or Visual Company-Logo Explorer when API key not set) */}
        <div className="lg:col-span-8">
          {apiKey ? (
            <div ref={mapContainerRef} className="w-full h-[420px] rounded-xl border border-subtle overflow-hidden bg-secondary/30" />
          ) : (
            <div className="w-full min-h-[380px] rounded-xl border border-subtle bg-secondary/20 p-4 space-y-3">
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300">
                Google Maps JS API key (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`) is not configured in `frontend/.env.local` yet. Showing interactive company-logo office markers for <strong>{selectedCity}</strong> ({filteredOffices.length} offices).
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {filteredOffices.map(o => (
                  <button
                    key={o.id}
                    onClick={() => setSelectedOffice(o)}
                    title={`${o.company_name} • ${o.city || 'India'} • ${o.office_type}`}
                    className={`group relative rounded-full p-0.5 transition-transform ${
                      selectedOffice?.id === o.id ? 'scale-125 ring-2 ring-indigo-500' : 'hover:scale-110'
                    }`}
                    style={{ border: `2.5px solid ${o.brand_primary_color}`, backgroundColor: '#fff' }}
                  >
                    <CompanyLogo
                      name={o.company_name}
                      logoUrl={o.official_logo_url}
                      websiteUrl={o.website_url}
                      accentColor={o.brand_primary_color}
                      sizeClass="w-9 h-9 rounded-full"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Selected Office Info Card */}
        <div className="lg:col-span-4">
          {selectedOffice ? (
            <div className="glass-panel p-4 rounded-xl border border-subtle space-y-3 h-full flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <CompanyLogo
                    name={selectedOffice.company_name}
                    logoUrl={selectedOffice.official_logo_url}
                    websiteUrl={selectedOffice.website_url}
                    accentColor={selectedOffice.brand_primary_color}
                    sizeClass="w-12 h-12"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-main truncate font-heading">
                      {selectedOffice.company_name}
                    </h3>
                    <div className="text-[11px] text-muted capitalize">
                      {selectedOffice.office_type} • {selectedOffice.industry}
                    </div>
                  </div>
                </div>

                {accuracyMeta && (
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${accuracyMeta.badgeClass}`}>
                    {accuracyMeta.label}
                  </span>
                )}

                <div className="text-xs text-main space-y-1">
                  <div className="font-semibold">
                    {selectedOffice.complete_address || `${selectedOffice.city || 'India'}${selectedOffice.state ? `, ${selectedOffice.state}` : ''}`}
                  </div>
                  {selectedOffice.latitude && selectedOffice.longitude && (
                    <div className="text-[10px] text-dim">
                      Coords: {selectedOffice.latitude.toFixed(4)}, {selectedOffice.longitude.toFixed(4)}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-muted pt-1 border-t border-subtle">
                  <span className="flex items-center gap-1 font-semibold text-main">
                    <Briefcase className="w-3.5 h-3.5 text-emerald-500" />
                    {selectedOffice.live_jobs_count} live jobs
                  </span>
                  {selectedOffice.website_url && (
                    <a
                      href={selectedOffice.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-indigo-500 hover:underline"
                    >
                      <Globe className="w-3 h-3" />
                      <span>Website</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-subtle">
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/companies/${selectedOffice.company_slug}`}
                    className="btn-secondary h-8 text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Building2 className="w-3 h-3" />
                    <span>Profile</span>
                  </Link>
                  <Link
                    href={`/jobs?q=${encodeURIComponent(selectedOffice.company_name)}`}
                    className="btn-secondary h-8 text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Briefcase className="w-3 h-3" />
                    <span>View Jobs</span>
                  </Link>
                </div>

                {selectedOffice.google_maps_url && (
                  <a
                    href={selectedOffice.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary w-full h-9 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span>Open Exact Location in Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                {selectedOffice.google_directions_url && (
                  <a
                    href={selectedOffice.google_directions_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary w-full h-8 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Get Directions</span>
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-panel p-6 rounded-xl border border-subtle h-full flex flex-col items-center justify-center text-center space-y-2">
              <MapPin className="w-7 h-7 text-indigo-500 opacity-70" />
              <div className="text-xs font-bold text-main">Select a Company Marker</div>
              <p className="text-[11px] text-muted">
                Click any company logo marker on the map to inspect the company&apos;s verified office address, live jobs, and direct Google Maps link.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
