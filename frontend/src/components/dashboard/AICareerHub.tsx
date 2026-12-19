'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AIService } from '@/services/ai-service'
import { ApplicationService } from '@/services/application-service'
import { getCompanyBrandTheme } from '@/lib/branding'
import {
  AISearchResponse,
  JobRecommendationItem,
  OnboardingState,
  RecommendationsResponse,
} from '@/types'
import {
  Sparkles,
  RefreshCw,
  Send,
  FileText,
  Mail,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Search,
  MapPin,
  Briefcase,
  ExternalLink,
} from 'lucide-react'

export default function AICareerHub() {
  const router = useRouter()
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null)
  const [recs, setRecs] = useState<RecommendationsResponse | null>(null)
  const [loadingRecs, setLoadingRecs] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [preparingJobId, setPreparingJobId] = useState<string | null>(null)
  const [expandedGapId, setExpandedGapId] = useState<string | null>(null)

  // Filters
  const [category, setCategory] = useState<string>('')
  const [fresherOnly, setFresherOnly] = useState(false)
  const [workMode, setWorkMode] = useState('')
  const [sortBy, setSortBy] = useState('relevance')

  // AI Search Assistant
  const [aiQuery, setAiQuery] = useState('')
  const [aiSearching, setAiSearching] = useState(false)
  const [aiResult, setAiResult] = useState<AISearchResponse | null>(null)

  // Onboarding quick answers
  const [selectedRole, setSelectedRole] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedExp, setSelectedExp] = useState('Fresher')
  const [selectedMode, setSelectedMode] = useState('All modes')
  const [selectedEmp, setSelectedEmp] = useState('Full-time')
  const [savingOnboarding, setSavingOnboarding] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const loadRecommendations = async () => {
    setLoadingRecs(true)
    try {
      const data = await AIService.getRecommendations({
        category: category || undefined,
        fresher_only: fresherOnly,
        work_mode: workMode || undefined,
        sort_by: sortBy,
      })
      setRecs(data)
    } catch (err: any) {
      setError(err.message || 'Could not load recommendations.')
    } finally {
      setLoadingRecs(false)
    }
  }

  useEffect(() => {
    AIService.getOnboardingState().then(setOnboarding).catch(() => {})
    loadRecommendations()
  }, [category, fresherOnly, workMode, sortBy])

  const handleRefreshRecommendations = async () => {
    setRefreshing(true)
    setError(null)
    try {
      const data = await AIService.refreshRecommendations()
      setRecs(data)
    } catch (err: any) {
      setError(err.message || 'Refresh failed.')
    } finally {
      setRefreshing(false)
    }
  }

  const handleAISearch = async (e: React.FormEvent, onlyResume = false) => {
    e.preventDefault()
    if (!aiQuery.trim()) return
    setAiSearching(true)
    setError(null)
    try {
      const res = await AIService.searchJobs(aiQuery, onlyResume)
      setAiResult(res)
    } catch (err: any) {
      setError(err.message || 'AI search failed.')
    } finally {
      setAiSearching(false)
    }
  }

  const handleSaveOnboarding = async () => {
    setSavingOnboarding(true)
    try {
      const payload: any = { mark_completed: true }
      if (selectedRole.trim()) payload.target_roles = [selectedRole.trim()]
      if (selectedCity.trim()) {
        if (selectedCity === 'All India') payload.all_india = true
        else payload.preferred_cities = [selectedCity.trim()]
      }
      if (selectedExp) payload.experience_level = selectedExp
      if (selectedMode) payload.work_modes = [selectedMode]
      if (selectedEmp) payload.employment_types = [selectedEmp]

      const updated = await AIService.saveOnboardingAnswers(payload)
      setOnboarding(updated)
      await handleRefreshRecommendations()
    } catch (err: any) {
      setError(err.message || 'Could not save preferences.')
    } finally {
      setSavingOnboarding(false)
    }
  }

  const handlePrepareApplication = async (jobId: string) => {
    setPreparingJobId(jobId)
    setError(null)
    try {
      await ApplicationService.prepareApplication({ job_id: jobId })
      router.push('/dashboard/applications')
    } catch (err: any) {
      setError(err.message || 'Upload and confirm your resume first to prepare an application.')
    } finally {
      setPreparingJobId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick Action Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link
          href="/dashboard/resume"
          className="glass-panel p-4 rounded-xl border border-subtle hover:border-[#2563EB]/50 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/15 text-[#2563EB] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-main">Resume Center</div>
              <div className="text-[11px] text-muted">
                {onboarding?.profile_confirmed ? 'Profile confirmed' : 'Upload PDF/DOCX & review'}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#2563EB]">Open â†’</span>
        </Link>

        <Link
          href="/dashboard/applications"
          className="glass-panel p-4 rounded-xl border border-subtle hover:border-emerald-500/50 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-main">Gmail & Approval Center</div>
              <div className="text-[11px] text-muted">Connect Gmail, approve & track apps</div>
            </div>
          </div>
          <span className="text-xs font-semibold text-emerald-500">Open â†’</span>
        </Link>

        <button
          onClick={handleRefreshRecommendations}
          disabled={refreshing}
          className="glass-panel p-4 rounded-xl border border-subtle hover:border-purple-500/50 flex items-center justify-between text-left transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-500/15 text-purple-500 flex items-center justify-center">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <div className="text-xs font-bold text-main">Refresh My Recommendations</div>
              <div className="text-[11px] text-muted">
                {recs?.last_updated_at
                  ? `Updated ${new Date(recs.last_updated_at).toLocaleTimeString()}`
                  : 'Run live AI resume matching'}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-purple-500">{refreshing ? 'Running...' : 'Sync'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
          {error}
        </div>
      )}

      {/* Conversational AI Onboarding (only shown if missing questions) */}
      {onboarding && !onboarding.onboarding_completed && onboarding.missing_questions.length > 0 && (
        <div className="glass-panel p-5 rounded-xl border border-[#2563EB]/30 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#2563EB] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick AI Preference Setup ({onboarding.missing_questions.length} items)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value)}
              placeholder="Role (e.g. Python Developer)"
              className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
            />
            <select
              value={selectedCity}
              onChange={e => setSelectedCity(e.target.value)}
              className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
            >
              <option value="">Location (All India)</option>
              <option value="All India">All India</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Pune">Pune</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi NCR">Delhi NCR</option>
              <option value="Chennai">Chennai</option>
            </select>
            <select
              value={selectedExp}
              onChange={e => setSelectedExp(e.target.value)}
              className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
            >
              <option value="Fresher">Fresher</option>
              <option value="Internship experience">Internship experience</option>
              <option value="0â€“1 years">0â€“1 years</option>
              <option value="1â€“3 years">1â€“3 years</option>
              <option value="3â€“5 years">3â€“5 years</option>
              <option value="5â€“10 years">5â€“10 years</option>
            </select>
            <select
              value={selectedMode}
              onChange={e => setSelectedMode(e.target.value)}
              className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
            >
              <option value="All modes">All modes</option>
              <option value="Work from office">Work from office</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
            <button
              onClick={handleSaveOnboarding}
              disabled={savingOnboarding}
              className="btn-primary h-9 px-4 text-xs font-semibold"
            >
              {savingOnboarding ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      )}

      {/* AI Job Search Assistant */}
      <div className="glass-panel p-4 rounded-xl border border-subtle space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-main font-heading flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
            <span>AI Job Search Assistant</span>
          </h2>
          <span className="text-[11px] text-muted">Searches real live verified startup vacancies</span>
        </div>

        <form onSubmit={e => handleAISearch(e, false)} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-2.5" />
            <input
              value={aiQuery}
              onChange={e => setAiQuery(e.target.value)}
              placeholder='Try: "Find fresher Python Developer jobs in Hyderabad" or "AI/ML internships matching my resume"'
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-input border border-border text-xs text-main"
            />
          </div>
          <button type="submit" disabled={aiSearching} className="btn-primary h-9 px-4 text-xs font-semibold">
            {aiSearching ? 'Searching...' : 'Ask AI Agent'}
          </button>
          <button
            type="button"
            onClick={e => handleAISearch(e, true)}
            disabled={aiSearching}
            className="btn-secondary h-9 px-3 text-xs font-semibold"
          >
            Match My Resume
          </button>
        </form>

        {aiResult && (
          <div className="pt-2 space-y-2 border-t border-subtle">
            <div className="text-xs text-main font-medium">
              {aiResult.assistant_message}{' '}
              {aiResult.follow_up_question && (
                <button
                  onClick={e => handleAISearch(e as any, true)}
                  className="text-[#2563EB] underline ml-1"
                >
                  {aiResult.follow_up_question}
                </button>
              )}
            </div>
            {aiResult.jobs.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                {aiResult.jobs.slice(0, 6).map(job => (
                  <div key={job.id} className="p-3 rounded-xl border border-subtle bg-secondary/40 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/jobs/${job.id}`} className="text-xs font-bold text-main hover:text-[#2563EB] truncate block">
                        {job.title}
                      </Link>
                      <div className="text-[11px] text-muted truncate">
                        {job.company.name} â€¢ {job.city || 'India'} â€¢ {job.work_mode || 'Standard'}
                      </div>
                    </div>
                    <button
                      onClick={() => handlePrepareApplication(job.id)}
                      disabled={preparingJobId === job.id}
                      className="btn-primary h-8 px-3 text-[11px] font-semibold flex-shrink-0"
                    >
                      {preparingJobId === job.id ? '...' : 'Prepare Apply'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recommended Jobs for You */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-main font-heading">Recommended Jobs for You</h2>
            <p className="text-xs text-muted">
              {recs ? `${recs.excellent_count} Excellent (80â€“100%) â€¢ ${recs.good_count} Good (60â€“79%) â€¢ ${recs.potential_count} Potential (<60%)` : 'Personalized matches'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={category} onChange={e => setCategory(e.target.value)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
              <option value="">Best Matches (All)</option>
              <option value="excellent">Excellent Matches (80%+)</option>
              <option value="good">Good Matches (60â€“79%)</option>
              <option value="potential">Potential Matches</option>
            </select>
            <select value={workMode} onChange={e => setWorkMode(e.target.value)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
              <option value="">All Work Modes</option>
              <option value="onsite">Work from Office</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
            <button
              onClick={() => setFresherOnly(!fresherOnly)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold ${
                fresherOnly ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500' : 'bg-input border-border text-muted'
              }`}
            >
              Fresher Roles
            </button>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
              <option value="relevance">Sort: Relevance</option>
              <option value="eligibility">Sort: Eligibility</option>
              <option value="freshness">Sort: Recently Published</option>
            </select>
          </div>
        </div>

        {loadingRecs ? (
          <div className="glass-panel p-6 rounded-xl animate-pulse h-36" />
        ) : !recs?.items.length ? (
          <div className="glass-panel p-6 rounded-xl border border-subtle text-center space-y-2">
            <div className="text-sm font-bold text-main">No personalized recommendations yet</div>
            <p className="text-xs text-muted">
              Upload and confirm your resume in the Resume Center, then click Refresh My Recommendations.
            </p>
            <Link href="/dashboard/resume" className="btn-primary inline-flex h-9 px-4 text-xs items-center">
              Go to Resume Center
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {recs.items.slice(0, 12).map((rec: JobRecommendationItem) => {
              const brand = getCompanyBrandTheme(rec.job.company.name)
              const isExpanded = expandedGapId === rec.id
              return (
                <div
                  key={rec.id}
                  className="glass-panel p-4 rounded-xl border border-subtle space-y-3"
                  style={{ borderLeft: `3px solid ${brand.primaryColor}` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/jobs/${rec.job.id}`} className="text-sm font-bold text-main hover:text-[#2563EB] truncate block font-heading">
                        {rec.job.title}
                      </Link>
                      <div className="text-xs text-muted flex items-center gap-2 mt-0.5">
                        <span className="font-semibold text-main">{rec.job.company.name}</span>
                        <span>â€¢</span>
                        <span className="flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" /> {rec.job.city || 'India'}
                        </span>
                        <span>â€¢</span>
                        <span className="flex items-center gap-0.5">
                          <Briefcase className="w-3 h-3" /> {rec.job.work_mode || 'Standard'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          rec.match_category === 'excellent'
                            ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                            : rec.match_category === 'good'
                            ? 'bg-indigo-500/15 text-[#2563EB] border border-[#2563EB]/30'
                            : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                        }`}
                      >
                        {rec.match_score}% Match
                      </span>
                    </div>
                  </div>

                  {!rec.mandatory_eligible && rec.mandatory_gaps.length > 0 && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-600 dark:text-amber-400 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{rec.mandatory_gaps[0]}</span>
                    </div>
                  )}

                  {rec.reasons.length > 0 && (
                    <p className="text-[11px] text-muted line-clamp-2">{rec.reasons[0]}</p>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-subtle">
                    <button
                      onClick={() => setExpandedGapId(isExpanded ? null : rec.id)}
                      className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-1"
                    >
                      <span>Skill Gap Analysis</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    <div className="flex items-center gap-2">
                      <Link href={`/jobs/${rec.job.id}`} className="btn-secondary h-8 px-2.5 text-[11px] flex items-center gap-1">
                        <span>View</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      <button
                        onClick={() => handlePrepareApplication(rec.job.id)}
                        disabled={preparingJobId === rec.job.id}
                        className="btn-primary h-8 px-3 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>{preparingJobId === rec.job.id ? 'Preparing...' : 'Apply with AI'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Skill Gap Analysis Drawer */}
                  {isExpanded && (
                    <div className="p-3 rounded-lg bg-secondary/50 border border-subtle space-y-2 text-[11px]">
                      <div>
                        <span className="font-bold text-emerald-500">Your Matching Skills: </span>
                        <span className="text-main">
                          {rec.skill_gap.skills_matched.length ? rec.skill_gap.skills_matched.join(', ') : 'None listed'}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-rose-500">Skills to Improve: </span>
                        <span className="text-main">
                          {rec.skill_gap.skills_missing_required.length
                            ? rec.skill_gap.skills_missing_required.join(', ')
                            : 'No required skill gaps detected'}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-main">Experience: </span>
                        <span className="text-muted">{rec.skill_gap.experience_compatibility}</span>
                      </div>
                      <div>
                        <span className="font-bold text-main">Education: </span>
                        <span className="text-muted">{rec.skill_gap.education_compatibility}</span>
                      </div>
                      {rec.skill_gap.learning_suggestions.length > 0 && (
                        <div>
                          <span className="font-bold text-[#2563EB]">Suggestions: </span>
                          <span className="text-muted">{rec.skill_gap.learning_suggestions[0]}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
