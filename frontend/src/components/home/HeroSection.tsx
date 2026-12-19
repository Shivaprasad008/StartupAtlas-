'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, MapPin, Briefcase, ArrowRight, GraduationCap } from 'lucide-react'

const TRENDING_KEYWORDS = [
  { label: 'Python', href: '/jobs?q=Python' },
  { label: 'AI/ML', href: '/jobs?q=AI' },
  { label: 'Data Analyst', href: '/jobs?q=Data+Analyst' },
  { label: 'Freshers', href: '/jobs?fresher_only=true' },
  { label: 'Remote', href: '/jobs?work_mode=remote' },
  { label: 'Product', href: '/jobs?q=Product' },
]

export default function HeroSection() {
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
    <section className="relative pt-2 pb-0 lg:pt-4 lg:pb-0">
      <div className="w-full mx-auto text-center space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-main leading-tight">
            Find your next role in{' '}
            <span className="text-[#2563EB] dark:text-blue-400">India&apos;s startup ecosystem</span>
          </h1>
          <p className="text-sm text-muted max-w-2xl mx-auto leading-relaxed">
            Browse verified Indian startups, explore open engineering and product roles, and track your applications in one place.
          </p>
        </div>

        {/* Structured Job Search Panel */}
        <form
          onSubmit={handleSearchSubmit}
          className="w-full text-left rounded-lg bg-surface border border-subtle shadow-sm p-3 sm:p-3.5 space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search job title, company or skill..."
                className="w-full h-10 pl-9 pr-3 rounded-md bg-background border border-subtle text-sm text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer flex-shrink-0"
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
                className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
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
                className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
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
                className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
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
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs pt-0.5">
          <span className="text-muted font-medium">Trending:</span>
          {TRENDING_KEYWORDS.map((kw, idx) => (
            <span key={kw.label} className="inline-flex items-center gap-2">
              <Link
                href={kw.href}
                className="px-2.5 py-1 rounded-md bg-surface border border-subtle hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400 text-main font-medium transition-colors"
              >
                {kw.label}
              </Link>
              {idx < TRENDING_KEYWORDS.length - 1 && (
                <span className="text-subtle hidden sm:inline">·</span>
              )}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
