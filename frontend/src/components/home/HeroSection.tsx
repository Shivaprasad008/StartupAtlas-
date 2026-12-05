'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import IndiaHeroMap from '@/components/map/IndiaHeroMap'
import { Statistics } from '@/types'
import { Search, MapPin, Briefcase, ArrowRight, GraduationCap } from 'lucide-react'

const TRENDING_KEYWORDS = [
  { label: 'Python', href: '/jobs?q=Python' },
  { label: 'AI/ML', href: '/jobs?q=AI' },
  { label: 'Data Analyst', href: '/jobs?q=Data+Analyst' },
  { label: 'Freshers', href: '/jobs?fresher_only=true' },
  { label: 'Remote', href: '/jobs?work_mode=remote' },
  { label: 'Product', href: '/jobs?q=Product' },
]

export default function HeroSection({ stats }: { stats: Statistics | null }) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedExperience, setSelectedExperience] = useState('')
  const [selectedWorkMode, setSelectedWorkMode] = useState('')

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    if (selectedCity) params.set('city', selectedCity)
    if (selectedExperience) params.set('experience_level', selectedExperience)
    if (selectedWorkMode) params.set('work_mode', selectedWorkMode)
    router.push(`/jobs?${params.toString()}`)
  }

  return (
    <section className="relative pt-4 pb-8 lg:pt-8 lg:pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Editorial Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-subtle text-muted text-[11px] font-semibold tracking-wider uppercase">
            <span>India Startup Directory</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-main leading-[1.15]">
              Find your next role in{' '}
              <span className="text-[#4F46E5] dark:text-indigo-400">India&apos;s startup ecosystem.</span>
            </h1>
            <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
              Browse verified Indian startups, explore open engineering and product roles, and track your applications in one place.
            </p>
          </div>

          {/* Compact SaaS Search Interface */}
          <form
            onSubmit={handleSearchSubmit}
            className="rounded-2xl bg-surface border border-subtle shadow-sm p-2.5 sm:p-3 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search job title, company or skill..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-background border border-subtle text-xs sm:text-sm text-main placeholder:text-muted focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer flex-shrink-0"
              >
                <span>Search Jobs</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedCity}
                  onChange={e => setSelectedCity(e.target.value)}
                  aria-label="Select location"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-background border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
                >
                  <option value="">All India Locations</option>
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Pune">Pune</option>
                  <option value="Chennai">Chennai</option>
                  <option value="Delhi">Delhi NCR</option>
                </select>
              </div>

              <div className="relative">
                <GraduationCap className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedExperience}
                  onChange={e => setSelectedExperience(e.target.value)}
                  aria-label="Select experience level"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-background border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Any Experience</option>
                  <option value="fresher">Fresher (0–1 yrs)</option>
                  <option value="junior">Junior (1–3 yrs)</option>
                  <option value="mid">Mid-Level (3–5 yrs)</option>
                  <option value="senior">Senior (5+ yrs)</option>
                </select>
              </div>

              <div className="relative">
                <Briefcase className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedWorkMode}
                  onChange={e => setSelectedWorkMode(e.target.value)}
                  aria-label="Select work mode"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-background border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Any Work Mode</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Work from Office</option>
                </select>
              </div>
            </div>
          </form>

          {/* Compact Trending Keywords */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted font-medium">Trending:</span>
            {TRENDING_KEYWORDS.map((kw, idx) => (
              <span key={kw.label} className="inline-flex items-center gap-2">
                <Link
                  href={kw.href}
                  className="px-2.5 py-1 rounded-full bg-surface border border-subtle hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 text-main font-medium transition-colors"
                >
                  {kw.label}
                </Link>
                {idx < TRENDING_KEYWORDS.length - 1 && (
                  <span className="text-subtle hidden sm:inline">|</span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Right Interactive Startup Ecosystem Dashboard */}
        <div className="lg:col-span-7">
          <IndiaHeroMap stats={stats} />
        </div>
      </div>
    </section>
  )
}
