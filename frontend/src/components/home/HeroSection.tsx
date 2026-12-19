'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, MapPin, Briefcase, ArrowRight, GraduationCap, Building2, Layers } from 'lucide-react'

const TRENDING_KEYWORDS = [
  { label: 'Python', href: '/jobs?q=Python' },
  { label: 'AI/ML', href: '/jobs?q=AI' },
  { label: 'Fresher Jobs', href: '/jobs?fresher_only=true' },
  { label: 'Internships', href: '/jobs?employment_type=internship' },
  { label: 'Remote', href: '/jobs?work_mode=remote' },
  { label: 'Bengaluru Startups', href: '/companies?city=Bengaluru' },
]

export default function HeroSection() {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedIndustry, setSelectedIndustry] = useState('')
  const [selectedExperience, setSelectedExperience] = useState('')
  const [selectedWorkMode, setSelectedWorkMode] = useState('')

  const handleFindJobs = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const params = new URLSearchParams()
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    if (selectedCity) params.set('city', selectedCity)
    if (selectedIndustry) params.set('role_category', selectedIndustry)
    if (selectedExperience === 'internship') {
      params.set('employment_type', 'internship')
    } else if (selectedExperience) {
      params.set('experience_level', selectedExperience)
    }
    if (selectedWorkMode) params.set('work_mode', selectedWorkMode)
    router.push(`/jobs?${params.toString()}`)
  }

  const handleExploreStartups = () => {
    const params = new URLSearchParams()
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    if (selectedCity) params.set('city', selectedCity)
    if (selectedIndustry) params.set('industry', selectedIndustry)
    router.push(`/companies?${params.toString()}`)
  }

  return (
    <section className="relative pt-3 pb-0 lg:pt-5 lg:pb-0">
      <div className="w-full mx-auto text-center space-y-4">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface border border-subtle text-[11px] font-medium text-muted">
            INDIA&apos;S DEDICATED STARTUP DISCOVERY &amp; CAREER PLATFORM
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-tight text-main leading-tight">
            Discover India&apos;s startups.{' '}
            <span className="text-[#2563EB] dark:text-blue-400">Explore real career opportunities.</span>
          </h1>
          <p className="text-sm text-muted max-w-2xl mx-auto leading-relaxed">
            Find the right startup for your future — explore verified Indian startups across all states and UTs,
            browse internships, fresher roles, and experienced openings, and track every application.
          </p>
        </div>

        {/* Dual-Journey Search Panel */}
        <form
          onSubmit={handleFindJobs}
          className="w-full text-left rounded-lg bg-surface border border-subtle shadow-sm p-3 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-col md:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search startups, job titles, skills, or cities..."
                className="w-full h-10 pl-9 pr-3 rounded-md bg-background border border-subtle text-sm text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
              <button
                type="submit"
                className="h-10 px-4 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <span>Find Startup Jobs</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleExploreStartups}
                className="h-10 px-4 rounded-md bg-background hover:bg-secondary border border-subtle text-main text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
                <span>Explore Startups</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCity}
                onChange={e => setSelectedCity(e.target.value)}
                aria-label="Select city or location"
                className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">All India Cities &amp; States</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Pune">Pune</option>
                <option value="Chennai">Chennai</option>
                <option value="Delhi">Delhi NCR</option>
                <option value="Gurugram">Gurugram</option>
                <option value="Noida">Noida</option>
                <option value="Ahmedabad">Ahmedabad</option>
                <option value="Kochi">Kochi</option>
                <option value="Jaipur">Jaipur</option>
              </select>
            </div>

            <div className="relative">
              <Layers className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedIndustry}
                onChange={e => setSelectedIndustry(e.target.value)}
                aria-label="Select industry"
                className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">All Industries</option>
                <option value="fintech">Fintech</option>
                <option value="saas">SaaS</option>
                <option value="ai">AI &amp; ML</option>
                <option value="ecommerce">E-Commerce</option>
                <option value="edtech">EdTech</option>
                <option value="healthtech">HealthTech</option>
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
                <option value="internship">Internship</option>
                <option value="fresher">Fresher (0–1 yrs)</option>
                <option value="1-3">Early Career (1–3 yrs)</option>
                <option value="3-5">Mid-Level (3–5 yrs)</option>
                <option value="5+">Experienced (5+ yrs)</option>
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
                <option value="onsite">On-site</option>
              </select>
            </div>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
          <span className="text-muted mr-1">Popular:</span>
          {TRENDING_KEYWORDS.map(item => (
            <Link
              key={item.label}
              href={item.href}
              className="px-2.5 py-1 rounded-full bg-surface border border-subtle text-muted hover:text-main hover:border-[#2563EB]/40 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
