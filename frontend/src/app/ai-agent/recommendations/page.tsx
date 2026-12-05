'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import AICareerHub from '@/components/dashboard/AICareerHub'
import { Sparkles, FileText, Mail } from 'lucide-react'

export default function AIRecommendationsPage() {
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    setUser(AuthService.getUser())
  }, [])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-500">
            <Sparkles className="w-3.5 h-3.5" />
            <span>StartupAtlas AI Matching Engine</span>
          </div>
          <h1 className="text-2xl font-bold text-main font-heading">Recommended Jobs for You</h1>
          <p className="text-xs text-muted">
            Personalized job matches ranked against your reviewed resume, skills, education, and preferences.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/ai-agent" className="btn-secondary h-9 px-3 text-xs font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Career Agent</span>
          </Link>
          <Link href="/dashboard/resume" className="btn-secondary h-9 px-3 text-xs font-semibold flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>My Resume</span>
          </Link>
          <Link href="/dashboard/applications" className="btn-primary h-9 px-3 text-xs font-semibold flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            <span>My Applications</span>
          </Link>
        </div>
      </div>

      {!user ? (
        <div className="glass-panel p-8 rounded-2xl border border-subtle text-center space-y-3">
          <h2 className="text-base font-bold text-main font-heading">Sign in to view your personalized recommendations</h2>
          <p className="text-xs text-muted">
            Upload your PDF or DOCX resume and get transparent AI match scores across live Indian startup vacancies.
          </p>
          <Link href="/login?redirect=/ai-agent/recommendations" className="btn-primary inline-flex h-9 px-5 text-xs items-center">
            Sign In to Continue
          </Link>
        </div>
      ) : (
        <AICareerHub />
      )}
    </div>
  )
}
