'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { AIService } from '@/services/ai-service'
import { JobRecommendationItem } from '@/types'
import { Target, MessageSquare, ArrowRight, CheckCircle2, MapPin } from 'lucide-react'

export default function RecommendedJobsSection() {
  const [items, setItems] = useState<JobRecommendationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    const u = AuthService.getUser()
    setSignedIn(!!u)
    if (!u) {
      setLoading(false)
      return
    }
    AIService.getRecommendations()
      .then(res => setItems((res.items || []).slice(0, 3)))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <section className="rounded-xl bg-surface border border-subtle p-6 sm:p-8 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Target className="w-3.5 h-3.5" />
            <span>AI Profile Matching</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-main tracking-tight">
            Jobs Matched to Your Profile
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Scored against your verified resume skills, education, experience, projects, and preferences.
          </p>
        </div>

        <Link
          href="/ai-agent"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors self-start sm:self-auto"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Open Career Assistant</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-36 rounded-2xl bg-secondary/60 animate-pulse" />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {items.map(rec => (
            <div
              key={rec.id}
              className="rounded-2xl bg-background border border-subtle p-4 flex flex-col justify-between gap-3 hover:border-indigo-500/40 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/jobs/${rec.job.id}`}
                      className="text-sm font-bold text-main hover:text-indigo-600 dark:hover:text-indigo-400 truncate block"
                    >
                      {rec.job.title}
                    </Link>
                    <p className="text-xs text-muted truncate">{rec.job.company?.name}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                    {Math.round(rec.match_score)}% match
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <MapPin className="w-3 h-3" />
                  <span>{rec.job.city || rec.job.location_text || 'India'}</span>
                </div>

                {rec.reasons?.length > 0 && (
                  <p className="text-[11px] text-muted flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{rec.reasons[0]}</span>
                  </p>
                )}
              </div>

              <Link
                href={`/jobs/${rec.job.id}`}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Inspect Match</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-secondary/40 border border-dashed border-subtle p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-sm font-bold text-main">
              {signedIn
                ? 'Upload your resume in the AI Career Agent to unlock real profile-based job scores'
                : 'Sign in & upload your resume for personalized startup job matching'}
            </p>
            <p className="text-xs text-muted">
              Every match score is computed from your real skills, projects, experience, and location preferences.
            </p>
          </div>
          <Link
            href={signedIn ? '/ai-agent' : '/login'}
            className="px-4 py-2 rounded-xl bg-surface border border-subtle hover:border-indigo-500 text-xs font-semibold text-main whitespace-nowrap transition-colors"
          >
            {signedIn ? 'Upload Resume in Chat →' : 'Sign In to Match →'}
          </Link>
        </div>
      )}
    </section>
  )
}
