'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import CompactJobRow from '@/components/jobs/CompactJobRow'
import EmptyState from '@/components/ui/EmptyState'
import { JobService } from '@/services/job-service'
import { JobListItem, LocationCount } from '@/types'
import {
  Search,
  RotateCcw,
  CheckCircle2,
  GraduationCap,
  ShieldCheck
} from 'lucide-react'

const ROLE_CATEGORIES = [
  'Software & Backend',
  'Frontend Development',
  'AI & Machine Learning',
  'Deep Tech & Systems',
  'Product & Analytics',
  'UI/UX Design',
  'DevOps & Cloud',
  'Marketing & Growth',
  'Operations & Trainee',
  'Sales & Business Development',
  'Finance & Accounting'
]

function JobsContent() {
  const searchParams = useSearchParams()
  const initialQ = searchParams.get('q') || ''
  const initialFresher = searchParams.get('fresher_only') === 'true'
  const initialRole = searchParams.get('role_category') || ''
  const initialCity = searchParams.get('city') || ''
  const initialSkill = searchParams.get('skill') || ''

  const [q, setQ] = useState(initialQ)
  const [fresherOnly, setFresherOnly] = useState(initialFresher)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [roleCategory, setRoleCategory] = useState(initialRole)
  const [workMode, setWorkMode] = useState('')
  const [city, setCity] = useState(initialCity)
  const [experienceLevel, setExperienceLevel] = useState('')

  const [jobs, setJobs] = useState<JobListItem[]>([])
  const [locations, setLocations] = useState<LocationCount[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadLocations() {
      try {
        const locs = await JobService.getLocations()
        setLocations(locs)
      } catch (err) {
        console.error('Failed to load locations:', err)
      }
    }
    loadLocations()
  }, [])

  useEffect(() => {
    async function loadJobs() {
      setLoading(true)
      try {
        const res = await JobService.getJobs({
          q: q || undefined,
          fresher_only: fresherOnly ? true : undefined,
          verified_only: verifiedOnly ? true : undefined,
          role_category: roleCategory || undefined,
          work_mode: workMode || undefined,
          city: city || undefined,
          experience_level: experienceLevel || undefined,
          skill: initialSkill || undefined,
          limit: 100
        })
        setJobs(res.items)
        setTotal(res.pagination.total)
      } catch (err) {
        console.error('Failed to load jobs:', err)
      } finally {
        setLoading(false)
      }
    }

    const timer = setTimeout(() => {
      loadJobs()
    }, 150)
    return () => clearTimeout(timer)
  }, [q, fresherOnly, verifiedOnly, roleCategory, workMode, city, experienceLevel, initialSkill])

  const resetFilters = () => {
    setQ('')
    setFresherOnly(false)
    setVerifiedOnly(false)
    setRoleCategory('')
    setWorkMode('')
    setCity('')
    setExperienceLevel('')
  }

  const hasActiveFilters = Boolean(q || fresherOnly || verifiedOnly || roleCategory || workMode || city || experienceLevel || initialSkill)

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20">
      {/* Page Title & Count Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold text-main tracking-tight flex items-center gap-2.5 flex-wrap">
            <span>Verified Startup <span className="text-[#2563EB] dark:text-blue-400">Opportunities</span></span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface text-muted border border-subtle font-semibold">
              {total} Live Openings
            </span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Authoritative, live vacancies directly connected to India&apos;s verified startup career feeds.
          </p>
        </div>

        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="self-start sm:self-auto text-xs text-startup-coral hover:underline flex items-center gap-1 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Compact Unified Search & Filter Toolbar */}
      <div className="glass-panel p-3 mb-4 rounded-xl border border-subtle shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          {/* Search Keywords */}
          <div className="lg:col-span-5 relative">
            <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search by role, skills (Python, Go, React), startup name..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-input border border-border rounded-lg text-main placeholder-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors"
            />
          </div>

          {/* Role Category */}
          <div className="lg:col-span-3">
            <select
              value={roleCategory}
              onChange={e => setRoleCategory(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors"
            >
              <option value="">All Domains / Categories</option>
              {ROLE_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* City */}
          <div className="lg:col-span-2">
            <select
              value={city}
              onChange={e => setCity(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors"
            >
              <option value="">All Cities</option>
              {locations.map(l => (
                <option key={l.city} value={l.city}>{l.city} ({l.job_count})</option>
              ))}
            </select>
          </div>

          {/* Work Mode */}
          <div className="lg:col-span-2">
            <select
              value={workMode}
              onChange={e => setWorkMode(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:border-startup-purple"
            >
              <option value="">Any Work Mode</option>
              <option value="remote">Remote Only</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
            </select>
          </div>
        </div>

        {/* Quick Filter Badges Row */}
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-subtle text-xs">
          <button
            onClick={() => setVerifiedOnly(!verifiedOnly)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${verifiedOnly
                ? 'bg-emerald-600 text-white shadow-sm font-bold'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20'
              }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Live Links Only</span>
          </button>

          <button
            onClick={() => setFresherOnly(!fresherOnly)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${fresherOnly
                ? 'bg-startup-emerald text-white shadow-sm font-bold'
                : 'bg-startup-emerald/10 text-startup-emerald border border-startup-emerald/25 hover:bg-startup-emerald/20'
              }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Fresher / 0 Exp Friendly</span>
          </button>

          <button
            onClick={() => setExperienceLevel(experienceLevel === '1-3' ? '' : '1-3')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${experienceLevel === '1-3'
                ? 'bg-startup-purple text-white font-bold'
                : 'bg-secondary text-muted border border-subtle hover:bg-secondary/80'
              }`}
          >
            1–3 Years
          </button>

          <button
            onClick={() => setExperienceLevel(experienceLevel === '3-5' ? '' : '3-5')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${experienceLevel === '3-5'
                ? 'bg-startup-purple text-white font-bold'
                : 'bg-secondary text-muted border border-subtle hover:bg-secondary/80'
              }`}
          >
            3–5 Years
          </button>

          <button
            onClick={() => setExperienceLevel(experienceLevel === '5+' ? '' : '5+')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${experienceLevel === '5+'
                ? 'bg-startup-purple text-white font-bold'
                : 'bg-secondary text-muted border border-subtle hover:bg-secondary/80'
              }`}
          >
            5+ Years (Lead / Staff)
          </button>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-muted mb-3 px-1">
        <span>Showing {jobs.length} listings</span>
        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Live verified from official career portals
        </span>
      </div>

      {/* Compact Job Rows List */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="compact-job-row p-4 h-24 animate-pulse bg-surface/50 border border-subtle rounded-xl"></div>
          ))}
        </div>
      ) : jobs.length === 0 ? (

        <EmptyState
          title="No open startup roles matched your criteria"
          description="Try broadening your role title or clearing specific filters to see more opportunities."
          actionLabel="Clear All Filters"
          actionHref="/jobs"
          onAction={resetFilters}
        />
      ) : (
        <div className="space-y-2">
          {jobs.map(job => (
            <CompactJobRow key={job.id} job={job} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function JobsPage() {
  return (
    <Suspense fallback={
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading verified startup openings...</p>
      </div>
    }>
      <JobsContent />
    </Suspense>
  )
}
