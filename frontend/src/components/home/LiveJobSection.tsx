'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { JobService } from '@/services/job-service'
import { AuthService } from '@/services/auth-service'
import { JobListItem } from '@/types'
import {
  MapPin,
  Briefcase,
  Bookmark,
  ArrowRight,
  ExternalLink,
  Calendar,
  GraduationCap,
} from 'lucide-react'

const QUICK_FILTERS = [
  { key: 'all', label: 'All Open Roles' },
  { key: 'fresher', label: 'Fresher' },
  { key: 'internship', label: 'Internship' },
  { key: 'full_time', label: 'Full-time' },
  { key: 'remote', label: 'Remote' },
  { key: 'hybrid', label: 'Hybrid' },
]

export default function LiveJobSection() {
  const [jobs, setJobs] = useState<JobListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeFilter, setActiveFilter] = useState('all')
  const [city, setCity] = useState('')
  const [category, setCategory] = useState('')
  const [savedIds, setSavedIds] = useState<string[]>([])

  useEffect(() => {
    const token = AuthService.getToken()
    if (token) {
      AuthService.getSavedJobs()
        .then(list => setSavedIds(list.map(item => item.job_id)))
        .catch(() => {})
      return
    }
    try {
      const raw = localStorage.getItem('startupatlas_saved_jobs')
      if (raw) setSavedIds(JSON.parse(raw))
    } catch {}
  }, [])

  useEffect(() => {
    let active = true
    async function fetchJobs() {
      setLoading(true)
      try {
        const params: Record<string, any> = { limit: 10 }
        if (activeFilter === 'fresher') params.fresher_only = true
        if (activeFilter === 'internship') params.employment_type = 'internship'
        if (activeFilter === 'full_time') params.employment_type = 'full_time'
        if (activeFilter === 'remote') params.work_mode = 'remote'
        if (activeFilter === 'hybrid') params.work_mode = 'hybrid'
        if (city) params.city = city
        if (category) params.role_category = category

        const res = await JobService.getJobs(params)
        if (active) setJobs(res.items || [])
      } catch {
        if (active) setJobs([])
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchJobs()
    return () => {
      active = false
    }
  }, [activeFilter, city, category])

  const toggleSave = async (id: string) => {
    const isSaved = savedIds.includes(id)
    setSavedIds(prev => {
      const next = isSaved ? prev.filter(x => x !== id) : [...prev, id]
      try {
        localStorage.setItem('startupatlas_saved_jobs', JSON.stringify(next))
      } catch {}
      return next
    })
    if (AuthService.getToken()) {
      try {
        if (isSaved) {
          await AuthService.unsaveJob(id)
        } else {
          await AuthService.saveJob(id)
        }
      } catch {}
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
            Opportunities Worth Exploring
          </h2>
          <p className="text-sm text-muted">
            Discover newly published opportunities from India&apos;s growing startup ecosystem.
          </p>
        </div>

        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          <span>View All Verified Jobs</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_FILTERS.map(f => {
            const selected = activeFilter === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-surface border border-subtle text-muted hover:text-main hover:border-indigo-500/40'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={city}
            onChange={e => setCity(e.target.value)}
            aria-label="Filter jobs by location"
            className="px-3 py-1.5 rounded-xl bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Locations</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Hyderabad">Hyderabad</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Pune">Pune</option>
            <option value="Chennai">Chennai</option>
            <option value="Delhi">Delhi NCR</option>
          </select>

          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            aria-label="Filter jobs by category"
            className="px-3 py-1.5 rounded-xl bg-surface border border-subtle text-xs text-main focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Categories</option>
            <option value="Software & Backend">Software &amp; Backend</option>
            <option value="AI & Machine Learning">AI &amp; Machine Learning</option>
            <option value="Data & Analytics">Data &amp; Analytics</option>
            <option value="Product & Design">Product &amp; Design</option>
          </select>
        </div>
      </div>

      {/* Horizontal Scroll / Modern Compact Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-52 rounded-2xl bg-surface border border-subtle animate-pulse" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-subtle p-8 text-center text-sm text-muted">
          No active jobs matched these filters. Try resetting to &ldquo;All Open Roles&rdquo;.
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory">
          {jobs.map(job => {
            const companyName = job.company?.name || 'Startup'
            const isSaved = savedIds.includes(job.id)
            const salary =
              job.salary_min || job.salary_max
                ? `₹${job.salary_min || ''}–${job.salary_max || ''}`
                : 'Competitive'
            const expText =
              job.experience_label ||
              (job.experience_min !== null && job.experience_min !== undefined
                ? `${job.experience_min}–${job.experience_max ?? '+'} yrs`
                : '0–2 yrs')
            const posted = job.first_seen_at
              ? new Date(job.first_seen_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
              : 'Recent'

            return (
              <div
                key={job.id}
                className="min-w-[300px] sm:min-w-[330px] max-w-[340px] snap-start rounded-2xl bg-surface border border-subtle hover:border-indigo-500/40 p-4 flex flex-col justify-between gap-3 shadow-sm transition-all flex-shrink-0"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {job.company?.logo_url ? (
                        <img
                          src={job.company.logo_url}
                          alt={companyName}
                          className="w-10 h-10 rounded-xl object-cover border border-subtle flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                          {companyName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <Link
                          href={`/jobs/${job.id}`}
                          className="text-sm font-bold text-main hover:text-indigo-600 dark:hover:text-indigo-400 truncate block"
                        >
                          {job.title}
                        </Link>
                        <p className="text-xs text-muted truncate">{companyName}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSave(job.id)}
                      aria-label={isSaved ? 'Remove saved job' : 'Save job'}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                          : 'border-subtle text-muted hover:text-main'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary/70">
                      <MapPin className="w-3 h-3" /> {job.city || job.location_text || 'India'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary/70">
                      <Briefcase className="w-3 h-3" /> {job.work_mode || 'Onsite'} • {expText}
                    </span>
                    {job.fresher_eligible && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <GraduationCap className="w-3 h-3" /> Fresher-friendly
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="font-bold text-main">{salary}</span>
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Calendar className="w-3 h-3" /> {posted}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2.5 border-t border-subtle">
                  <Link
                    href={`/jobs/${job.id}`}
                    className="flex-1 text-center py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-xs font-semibold text-main transition-colors"
                  >
                    View Details
                  </Link>
                  <a
                    href={job.application_url || `/jobs/${job.id}`}
                    target={job.application_url ? '_blank' : undefined}
                    rel={job.application_url ? 'noopener noreferrer' : undefined}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
                  >
                    <span>Apply Now</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
