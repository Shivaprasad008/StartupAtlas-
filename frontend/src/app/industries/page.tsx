'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { JobService } from '@/services/job-service'
import { IndustryCount } from '@/types'

export default function IndustriesPage() {
  const [industries, setIndustries] = useState<IndustryCount[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const data = await JobService.getIndustries()
        setIndustries(data)
      } catch (err) {
        console.error('Failed to load industries:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-main tracking-tight">Explore by Startup Industry</h1>
        <p className="text-sm text-muted mt-1">
          Browse verified Indian startups categorized by technology sector, product vertical, and market focus.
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
          {industries.map(ind => (
            <Link
              key={ind.id}
              href={`/companies?industry=${ind.slug}`}
              className="glass-card p-6 flex flex-col justify-between group border border-subtle hover:border-startup-purple/40 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-main text-base group-hover:text-startup-purple transition-colors">
                    {ind.name}
                  </h3>
                  <span className="badge badge-indigo text-xs">
                    {ind.company_count} {ind.company_count === 1 ? 'Startup' : 'Startups'}
                  </span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {ind.description || 'Indian technology companies innovating in this sector.'}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-subtle flex items-center justify-between text-xs text-startup-purple font-semibold">
                <span>View Startups</span>
                <span>â†’</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>

  )
}
