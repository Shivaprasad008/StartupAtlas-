'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { JobService } from '@/services/job-service'
import { LocationCount } from '@/types'

export default function LocationsPage() {
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const data = await JobService.getLocations()
        setLocations(data)
      } catch (err) {
        console.error('Failed to load locations:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-main tracking-tight">Indian Startup Hubs & Cities</h1>
        <p className="text-sm text-muted mt-1">
          Explore startup ecosystems, verified office locations, and local hiring activity across top Indian cities.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="glass-card p-6 h-36 animate-pulse bg-surface/50 border border-subtle"></div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {locations.map(loc => (
            <div key={loc.city} className="glass-card p-6 flex flex-col justify-between group border border-subtle">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-main text-lg group-hover:text-startup-purple transition-colors">
                    {loc.city}
                  </h3>
                  <span className="badge bg-secondary text-dim border border-subtle text-xs">
                    {loc.state}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted mt-3">
                  <div>
                    <span className="font-bold text-main text-sm">{loc.company_count}</span> Startups
                  </div>
                  <div>â€¢</div>
                  <div>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">{loc.job_count}</span> Open Jobs
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-subtle flex items-center justify-between text-xs">
                <Link
                  href={`/companies?city=${encodeURIComponent(loc.city)}`}
                  className="text-muted hover:text-main transition-colors"
                >
                  View Startups â†’
                </Link>
                <Link
                  href={`/jobs?city=${encodeURIComponent(loc.city)}`}
                  className="font-semibold text-startup-purple hover:underline"
                >
                  Explore Jobs â†’
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>

  )
}
