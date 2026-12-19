'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import CompanyLogo from '@/components/companies/CompanyLogo'
import { AuthService } from '@/services/auth-service'
import { ResumeService } from '@/services/resume-service'
import { AIService } from '@/services/ai-service'
import {
  CandidateProfile,
  JobRecommendationItem,
  RecommendationsResponse,
  ResumeItem,
} from '@/types'
import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  MessageSquare,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react'

interface ResumeMatchResultsProps {
  resume: ResumeItem
  profile: CandidateProfile
  recommendations: RecommendationsResponse
  jobsAnalyzed: number
  provisional: boolean
  isGuest?: boolean
  onReplaceResume: () => void
  onOpenChat: (initialPrompt?: string) => void
  onProfileUpdated: (nextProfile: CandidateProfile, nextRecs: RecommendationsResponse) => void
}

function getCategoryStyle(item: JobRecommendationItem) {
  if (!item.mandatory_eligible) {
    return {
      label: 'Not Eligible',
      badge: 'bg-red-500/10 text-[#DC2626] dark:text-red-400 border-red-500/25',
      scoreText: 'text-[#DC2626] dark:text-red-400',
    }
  }
  if (item.match_category === 'excellent') {
    return {
      label: 'Excellent Match',
      badge: 'bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 border-[#0F766E]/25',
      scoreText: 'text-[#0F766E] dark:text-teal-400',
    }
  }
  if (item.match_category === 'good') {
    return {
      label: 'Good Match',
      badge: 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 border-[#2563EB]/25',
      scoreText: 'text-[#2563EB] dark:text-blue-400',
    }
  }
  return {
    label: 'Potential Match',
    badge: 'bg-amber-500/10 text-[#D97706] dark:text-amber-400 border-amber-500/25',
    scoreText: 'text-[#D97706] dark:text-amber-400',
  }
}

export default function ResumeMatchResults({
  resume,
  profile,
  recommendations,
  jobsAnalyzed,
  provisional,
  isGuest = false,
  onReplaceResume,
  onOpenChat,
  onProfileUpdated,
}: ResumeMatchResultsProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'excellent' | 'good' | 'potential'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  const [workModeFilter, setWorkModeFilter] = useState('')
  const [fresherOnly, setFresherOnly] = useState(false)
  const [sortBy, setSortBy] = useState<'score' | 'recent' | 'fresher'>('score')
  const [visibleCount, setVisibleCount] = useState(5)
  const [applyAuthJob, setApplyAuthJob] = useState<JobRecommendationItem | null>(null)

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const raw = localStorage.getItem('startupatlas_saved_jobs')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  const [comparingItem, setComparingItem] = useState<JobRecommendationItem | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // Editable profile fields
  const [editFullName, setEditFullName] = useState(profile.full_name || '')
  const [editCity, setEditCity] = useState(profile.location_city || '')
  const [editExpYears, setEditExpYears] = useState(String(profile.experience_years ?? 0))
  const [editExpLevel, setEditExpLevel] = useState(profile.experience_level || 'fresher')
  const [editTargetRoles, setEditTargetRoles] = useState(
    (profile.preferences?.target_roles || []).join(', ')
  )
  const [editSkills, setEditSkills] = useState(
    [
      ...(profile.skills?.languages || []),
      ...(profile.skills?.frameworks || []),
      ...(profile.skills?.tools || []),
      ...(profile.skills?.technical_skills || []),
    ].join(', ')
  )

  const allSkills = useMemo(() => {
    return Array.from(
      new Set([
        ...(profile.skills?.languages || []),
        ...(profile.skills?.frameworks || []),
        ...(profile.skills?.tools || []),
        ...(profile.skills?.technical_skills || []),
      ])
    )
  }, [profile])

  const cities = useMemo(() => {
    const set = new Set<string>()
    recommendations.items.forEach(item => {
      if (item.job.city) set.add(item.job.city)
    })
    return Array.from(set).sort()
  }, [recommendations.items])

  const filteredItems = useMemo(() => {
    let list = [...recommendations.items]
    if (categoryFilter !== 'all') {
      list = list.filter(i => i.match_category === categoryFilter)
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase()
      list = list.filter(
        i =>
          i.job.title.toLowerCase().includes(q) ||
          (i.job.company?.name || '').toLowerCase().includes(q) ||
          i.skill_gap.skills_matched.some(s => s.toLowerCase().includes(q))
      )
    }
    if (cityFilter) {
      list = list.filter(i => (i.job.city || '').toLowerCase().includes(cityFilter.toLowerCase()))
    }
    if (workModeFilter) {
      list = list.filter(i => (i.job.work_mode || '').toLowerCase() === workModeFilter.toLowerCase())
    }
    if (fresherOnly) {
      list = list.filter(i => i.job.fresher_eligible)
    }

    if (sortBy === 'recent') {
      list.sort((a, b) => {
        const ta = a.job.first_seen_at ? new Date(a.job.first_seen_at).getTime() : 0
        const tb = b.job.first_seen_at ? new Date(b.job.first_seen_at).getTime() : 0
        return tb - ta || b.match_score - a.match_score
      })
    } else if (sortBy === 'fresher') {
      list.sort((a, b) => Number(b.job.fresher_eligible) - Number(a.job.fresher_eligible) || b.match_score - a.match_score)
    } else {
      list.sort((a, b) => b.match_score - a.match_score)
    }
    return list
  }, [recommendations.items, categoryFilter, searchTerm, cityFilter, workModeFilter, fresherOnly, sortBy])

  const toggleSave = async (jobId: string) => {
    if (!AuthService.getToken()) {
      const target = recommendations.items.find(i => i.job_id === jobId) || null
      if (target) setApplyAuthJob(target)
      return
    }
    const isSaved = savedIds.includes(jobId)
    const next = isSaved ? savedIds.filter(x => x !== jobId) : [...savedIds, jobId]
    setSavedIds(next)
    try {
      localStorage.setItem('startupatlas_saved_jobs', JSON.stringify(next))
    } catch {}
    try {
      if (isSaved) await AuthService.unsaveJob(jobId)
      else await AuthService.saveJob(jobId)
    } catch {}
  }

  const handleApplyClick = (item: JobRecommendationItem) => {
    if (!AuthService.getToken()) {
      setApplyAuthJob(item)
      return
    }
    if (item.job.application_url) {
      window.open(item.job.application_url, '_blank', 'noopener,noreferrer')
    }
  }

  const handleAuthRedirect = (path: '/login' | '/register') => {
    if (!applyAuthJob) return
    try {
      sessionStorage.setItem(
        'startupatlas_pending_apply',
        JSON.stringify({
          job_id: applyAuthJob.job.id,
          title: applyAuthJob.job.title,
          application_url: applyAuthJob.job.application_url || null,
        })
      )
    } catch {}
    const redirectTarget = encodeURIComponent(`/jobs/${applyAuthJob.job.id}`)
    window.location.href = `${path}?redirect=${redirectTarget}`
  }

  const handleConfirmProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    setProfileError(null)
    try {
      const parsedSkills = editSkills
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
      const parsedRoles = editTargetRoles
        .split(',')
        .map(r => r.trim())
        .filter(Boolean)

      const updatedProfile = await ResumeService.updateAndConfirmProfile({
        active_resume_id: resume.id,
        full_name: editFullName.trim() || profile.full_name,
        email: profile.email,
        phone: profile.phone,
        location_city: editCity.trim() || undefined,
        location_state: profile.location_state,
        education: profile.education,
        experience: profile.experience,
        projects: profile.projects,
        certifications: profile.certifications,
        achievements: profile.achievements,
        experience_years: Number(editExpYears) || 0,
        experience_level: editExpLevel,
        skills: {
          languages: parsedSkills,
          frameworks: [],
          tools: [],
          technical_skills: [],
        },
        preferences: {
          target_roles: parsedRoles,
          preferred_cities: editCity.trim() ? [editCity.trim()] : profile.preferences?.preferred_cities || [],
          preferred_states: profile.preferences?.preferred_states || [],
          all_india: profile.preferences?.all_india ?? true,
          work_modes: profile.preferences?.work_modes || [],
          employment_types: profile.preferences?.employment_types || [],
        },
        confirm_profile: true,
      })
      const refreshedRecs = await AIService.refreshRecommendations()
      onProfileUpdated(updatedProfile, refreshedRecs)
      setProfileOpen(false)
    } catch (err: any) {
      setProfileError(err?.message || 'Could not update profile and recalculate matches.')
    } finally {
      setSavingProfile(false)
    }
  }

  const analyzedDate = recommendations.last_updated_at
    ? new Date(recommendations.last_updated_at).toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Just now'

  return (
    <div className="space-y-5">
      {/* Results Header */}
      <div className="rounded-lg bg-surface border border-subtle p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                {visibleCount <= 5 ? 'Your Top 5 Job Matches' : 'Jobs matched to your resume'}
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${
                  provisional
                    ? 'bg-amber-500/10 text-[#D97706] border-amber-500/25'
                    : 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{isGuest ? 'Guest Analysis' : provisional ? 'Provisional Profile' : 'Confirmed Profile'}</span>
              </span>
            </div>
            <p className="text-xs text-muted">
              These opportunities have been ranked based on your resume, skills, experience and projects.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted pt-0.5">
              <span className="inline-flex items-center gap-1 font-medium text-main">
                <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                {resume.filename}
              </span>
              <span>·</span>
              <span>Analyzed {analyzedDate}</span>
              <span>·</span>
              <span>{jobsAnalyzed} live jobs analyzed</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(!profileOpen)}
              className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{provisional ? 'Review & Confirm Profile' : 'Edit Profile'}</span>
              {profileOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onReplaceResume}
              className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-muted" />
              <span>Replace Resume</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenChat()}
              className="px-3.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Ask AI About Matches</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-subtle text-xs">
          <div className="rounded-md bg-background border border-subtle px-3 py-2">
            <p className="text-muted text-[11px]">Suitable Matches</p>
            <p className="text-base font-semibold text-main">{recommendations.total}</p>
          </div>
          <div className="rounded-md bg-background border border-subtle px-3 py-2">
            <p className="text-muted text-[11px]">Excellent (80%+)</p>
            <p className="text-base font-semibold text-[#0F766E] dark:text-teal-400">
              {recommendations.excellent_count}
            </p>
          </div>
          <div className="rounded-md bg-background border border-subtle px-3 py-2">
            <p className="text-muted text-[11px]">Good (60–79%)</p>
            <p className="text-base font-semibold text-[#2563EB] dark:text-blue-400">
              {recommendations.good_count}
            </p>
          </div>
          <div className="rounded-md bg-background border border-subtle px-3 py-2">
            <p className="text-muted text-[11px]">Potential Matches</p>
            <p className="text-base font-semibold text-[#D97706] dark:text-amber-400">
              {recommendations.potential_count}
            </p>
          </div>
        </div>

        {/* Extracted Profile Snapshot + Editable Form */}
        {profileOpen && (
          <form onSubmit={handleConfirmProfile} className="pt-4 border-t border-subtle space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-main">Extracted Candidate Profile</h3>
                <p className="text-xs text-muted">
                  Review and adjust your extracted details, then recalculate matches.
                </p>
              </div>
              <span className="text-xs text-muted">
                {profile.education?.length || 0} Education · {profile.projects?.length || 0} Projects ·{' '}
                {profile.experience?.length || 0} Experience
              </span>
            </div>

            {profileError && (
              <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/25 text-xs text-[#DC2626]">
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-muted mb-1 font-medium">Full Name</label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={e => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-medium">City</label>
                <input
                  type="text"
                  value={editCity}
                  onChange={e => setEditCity(e.target.value)}
                  placeholder="e.g. Bengaluru, Hyderabad"
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-medium">Experience (Years)</label>
                <input
                  type="number"
                  min="0"
                  max="40"
                  step="0.5"
                  value={editExpYears}
                  onChange={e => setEditExpYears(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-medium">Career Level</label>
                <select
                  value={editExpLevel}
                  onChange={e => setEditExpLevel(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                >
                  <option value="fresher">Fresher (0–1 yrs)</option>
                  <option value="junior">Junior (1–3 yrs)</option>
                  <option value="mid">Mid-Level (3–5 yrs)</option>
                  <option value="senior">Senior (5+ yrs)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-muted mb-1 font-medium">Target Roles (comma-separated)</label>
                <input
                  type="text"
                  value={editTargetRoles}
                  onChange={e => setEditTargetRoles(e.target.value)}
                  placeholder="e.g. Python Developer, Backend Engineer"
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-medium">Extracted Technical Skills (comma-separated)</label>
                <input
                  type="text"
                  value={editSkills}
                  onChange={e => setEditSkills(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="px-3 py-1.5 rounded-md border border-subtle text-xs font-medium text-muted hover:text-main cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${savingProfile ? 'animate-spin' : ''}`} />
                <span>{savingProfile ? 'Recalculating...' : 'Confirm & Recalculate Matches'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Quick Extracted Skills Preview */}
        {!profileOpen && allSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-muted font-medium mr-1">Detected skills:</span>
            {allSkills.slice(0, 12).map(s => (
              <span key={s} className="px-2 py-0.5 rounded bg-secondary text-main border border-subtle">
                {s}
              </span>
            ))}
            {allSkills.length > 12 && (
              <span className="text-muted">+{allSkills.length - 12} more</span>
            )}
          </div>
        )}
      </div>

      {/* Filters & Sort */}
      <div className="rounded-lg bg-surface border border-subtle p-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `All (${recommendations.total})` },
              { key: 'excellent', label: `Excellent (${recommendations.excellent_count})` },
              { key: 'good', label: `Good (${recommendations.good_count})` },
              { key: 'potential', label: `Potential (${recommendations.potential_count})` },
            ] as const
          ).map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setCategoryFilter(tab.key)
                setVisibleCount(5)
              }}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                categoryFilter === tab.key
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-background border border-subtle text-muted hover:text-main'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Filter title, company, skill..."
              className="pl-8 pr-2.5 py-1.5 rounded-md border border-subtle bg-background text-main w-44"
            />
          </div>

          <select
            value={cityFilter}
            onChange={e => setCityFilter(e.target.value)}
            aria-label="Filter matches by city"
            className="px-2.5 py-1.5 rounded-md border border-subtle bg-background text-main"
          >
            <option value="">All Cities</option>
            {cities.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={workModeFilter}
            onChange={e => setWorkModeFilter(e.target.value)}
            aria-label="Filter matches by work mode"
            className="px-2.5 py-1.5 rounded-md border border-subtle bg-background text-main"
          >
            <option value="">Any Work Mode</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>

          <button
            type="button"
            onClick={() => setFresherOnly(!fresherOnly)}
            className={`px-2.5 py-1.5 rounded-md border font-medium cursor-pointer ${
              fresherOnly
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-background border-subtle text-muted hover:text-main'
            }`}
          >
            Fresher-Friendly
          </button>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'score' | 'recent' | 'fresher')}
            aria-label="Sort matches"
            className="px-2.5 py-1.5 rounded-md border border-subtle bg-background text-main"
          >
            <option value="score">Sort: Highest Match</option>
            <option value="recent">Sort: Latest Posted</option>
            <option value="fresher">Sort: Fresher-Friendly</option>
          </select>
        </div>
      </div>

      {/* Match Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg bg-surface border border-subtle p-8 text-center space-y-2">
          <p className="text-sm font-medium text-main">No matching jobs found for the current filters.</p>
          <p className="text-xs text-muted">
            Try clearing a filter or adding more skills/target roles in &ldquo;Review &amp; Confirm Profile&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.slice(0, visibleCount).map(item => {
            const cat = getCategoryStyle(item)
            const isSaved = savedIds.includes(item.job_id)
            const companyName = item.job.company?.name || 'Startup'
            const salary =
              item.job.salary_min || item.job.salary_max
                ? `₹${item.job.salary_min || ''}–${item.job.salary_max || ''}`
                : null

            return (
              <div
                key={item.id}
                className="rounded-lg bg-surface border border-subtle hover:border-[#CBD5E1] p-4 shadow-sm transition-colors space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CompanyLogo
                      name={companyName}
                      logoUrl={item.job.company?.logo_url}
                      websiteUrl={item.job.company?.website_url}
                      accentColor="#2563EB"
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/jobs/${item.job.id}`}
                          className="text-base font-semibold text-main hover:text-[#2563EB] truncate"
                        >
                          {item.job.title}
                        </Link>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium border ${cat.badge}`}>
                          {cat.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        <span className="font-medium text-main">{companyName}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {item.job.city || item.job.location_text || 'India'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3 h-3" /> {item.job.work_mode || 'Onsite'} ·{' '}
                          {item.job.experience_label || '0–2 yrs'}
                        </span>
                        {salary && <span className="font-medium text-main">{salary}</span>}
                        {item.job.fresher_eligible && (
                          <span className="inline-flex items-center gap-1 text-[#0F766E] dark:text-teal-400 font-medium">
                            <GraduationCap className="w-3 h-3" /> Fresher-eligible
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Match Percentage */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1 flex-shrink-0">
                    <span className={`text-2xl font-bold leading-none ${cat.scoreText}`}>
                      {Math.round(item.match_score)}%
                    </span>
                    <span className="text-[11px] text-muted">Match Score</span>
                  </div>
                </div>

                {/* Skills Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-subtle">
                  <div>
                    <p className="text-[11px] font-medium text-muted mb-1">Matching skills</p>
                    {item.skill_gap.skills_matched.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.skill_gap.skills_matched.slice(0, 6).map(s => (
                          <span
                            key={s}
                            className="px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 border border-[#0F766E]/20 text-[11px]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">General role/profile alignment</span>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-muted mb-1">Skills to improve</p>
                    {item.skill_gap.skills_missing_required.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.skill_gap.skills_missing_required.slice(0, 6).map(s => (
                          <span
                            key={s}
                            className="px-2 py-0.5 rounded bg-amber-500/10 text-[#D97706] dark:text-amber-400 border border-amber-500/20 text-[11px]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#0F766E] dark:text-teal-400">All listed required skills covered</span>
                    )}
                  </div>
                </div>

                {/* Reasons & Eligibility Warnings */}
                {(item.reasons.length > 0 || item.mandatory_gaps.length > 0) && (
                  <div className="space-y-1 text-xs">
                    {item.reasons.slice(0, 2).map((reason, idx) => (
                      <p key={idx} className="text-muted">
                        • {reason}
                      </p>
                    ))}
                    {item.mandatory_gaps.map((gap, idx) => (
                      <p key={idx} className="text-[#DC2626] dark:text-red-400 flex items-center gap-1.5 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>{gap}</span>
                      </p>
                    ))}
                  </div>
                )}

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-subtle text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComparingItem(item)}
                      className="px-2.5 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Compare Requirements</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChat(
                          `Why is "${item.job.title}" at ${companyName} a ${Math.round(
                            item.match_score
                          )}% match for my resume, and what should I improve?`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-muted" />
                      <span>Ask AI</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSave(item.job_id)}
                      className={`px-2.5 py-1.5 rounded-md border font-medium inline-flex items-center gap-1 cursor-pointer ${
                        isSaved
                          ? 'bg-[#2563EB]/10 border-[#2563EB]/30 text-[#2563EB]'
                          : 'border-subtle bg-background hover:bg-secondary text-main'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      <span>{isSaved ? 'Saved' : 'Save Job'}</span>
                    </button>
                    <Link
                      href={`/jobs/${item.job.id}`}
                      className="px-2.5 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main font-medium"
                    >
                      View Job
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleApplyClick(item)}
                      className="px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Apply Now</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}

          {filteredItems.length > visibleCount && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount(v => v + 5)}
                className="px-4 py-2 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-main cursor-pointer"
              >
                Find More Jobs ({filteredItems.length - visibleCount} more available)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Apply Now Auth Modal (Only shown when unauthenticated) */}
      {applyAuthJob && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-surface border border-subtle shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-main">Create an account to apply</h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Sign in or create your free StartupAtlas account to continue with{' '}
                  <strong className="text-main">{applyAuthJob.job.title}</strong> and track your application.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyAuthJob(null)}
                className="p-1 rounded hover:bg-secondary text-muted cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleAuthRedirect('/login')}
                className="w-full py-2 px-4 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleAuthRedirect('/register')}
                className="w-full py-2 px-4 rounded-md border border-subtle bg-background hover:bg-secondary text-main text-xs font-medium cursor-pointer"
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => setApplyAuthJob(null)}
                className="w-full py-2 px-4 rounded-md text-muted hover:text-main text-xs font-medium cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px] text-muted text-center">
        Match scores are transparent guidance based on your resume and available job descriptions, not a guarantee of selection.
      </p>

      {/* Detailed Comparison Modal */}
      {comparingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-xl bg-surface border border-subtle shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-main">
                  Match Breakdown — {comparingItem.job.title}
                </h3>
                <p className="text-xs text-muted">
                  {comparingItem.job.company?.name || 'Startup'} · Overall Match:{' '}
                  <strong className="text-main">{Math.round(comparingItem.match_score)}%</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComparingItem(null)}
                className="p-1.5 rounded-md hover:bg-secondary text-muted cursor-pointer"
                aria-label="Close comparison"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-subtle text-[11px] uppercase text-muted">
                    <th className="py-2 pr-3 font-semibold">Criterion (Weight)</th>
                    <th className="py-2 pr-3 font-semibold">Your Profile</th>
                    <th className="py-2 pr-3 font-semibold">Job Requirement</th>
                    <th className="py-2 font-semibold text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Skills (35%)</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {comparingItem.skill_gap.skills_matched.slice(0, 4).join(', ') || 'See profile'}
                    </td>
                    <td className="py-2.5 pr-3 text-muted">
                      {comparingItem.skill_gap.skills_missing_required.length > 0
                        ? `Missing: ${comparingItem.skill_gap.skills_missing_required.slice(0, 4).join(', ')}`
                        : 'Requirements met'}
                    </td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.skills_score)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Role Relevance (20%)</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {(profile.preferences?.target_roles || []).join(', ') || 'Derived from resume'}
                    </td>
                    <td className="py-2.5 pr-3 text-muted">{comparingItem.job.title}</td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.role_score)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Experience (20%)</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {profile.experience_years ?? 0} yrs ({profile.experience_level || 'fresher'})
                    </td>
                    <td className="py-2.5 pr-3 text-muted">
                      {comparingItem.skill_gap.experience_compatibility || comparingItem.job.experience_label || 'Not specified'}
                    </td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.experience_score)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Education (10%)</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {profile.education?.[0]?.degree || 'Extracted from resume'}
                    </td>
                    <td className="py-2.5 pr-3 text-muted">
                      {comparingItem.skill_gap.education_compatibility || 'Compatible'}
                    </td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.education_score)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Projects (10%)</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {profile.projects?.length || 0} project(s) extracted
                    </td>
                    <td className="py-2.5 pr-3 text-muted">Practical stack alignment</td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.projects_score)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-main">Location (5%)</td>
                    <td className="py-2.5 pr-3 text-muted">{profile.location_city || 'India'}</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {comparingItem.skill_gap.location_compatibility || comparingItem.job.city || 'India'}
                    </td>
                    <td className="py-2.5 font-semibold text-right text-main">
                      {Math.round(comparingItem.score_breakdown.location_score)}%
                    </td>
                  </tr>
                </tbody>
              </table>

              {comparingItem.mandatory_gaps.length > 0 && (
                <div className="p-3 rounded-md bg-red-500/10 border border-red-500/25 text-[#DC2626] space-y-1">
                  <p className="font-semibold">Mandatory Eligibility Warnings</p>
                  {comparingItem.mandatory_gaps.map((g, i) => (
                    <p key={i}>• {g}</p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
