'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { ApplicationService } from '@/services/application-service'
import { ClipboardList, ArrowRight, ExternalLink, Mail, Calendar } from 'lucide-react'

const TRACKED_STATUSES = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Rejected',
  'Offer Received',
]

export default function ApplicationOverview() {
  const [apps, setApps] = useState<any[]>([])
  const [signedIn, setSignedIn] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const u = AuthService.getUser()
    setSignedIn(!!u)
    if (!u) {
      setLoading(false)
      return
    }
    ApplicationService.getDashboard()
      .then(res => setApps(res.items || []))
      .catch(() => setApps([]))
      .finally(() => setLoading(false))
  }, [])

  const counts = TRACKED_STATUSES.map(status => ({
    status,
    count: apps.filter(a => (a.user_status || (a.sending_status === 'sent' ? 'Applied' : 'Applied')) === status).length,
  }))

  return (
    <section className="rounded-3xl bg-surface border border-subtle p-6 sm:p-8 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Application Activity</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-main tracking-tight">
            Track Your Startup Applications
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Monitor statuses, recruiter contacts, and follow-up dates — or update them conversationally via AI.
          </p>
        </div>

        <Link
          href="/ai-agent"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          <span>Ask AI to Track Applications</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Compact Status Pipeline Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {counts.map(c => (
          <div key={c.status} className="rounded-xl bg-background border border-subtle px-3 py-2.5">
            <p className="text-base font-extrabold text-main">{signedIn ? c.count : '—'}</p>
            <p className="text-[11px] text-muted truncate">{c.status}</p>
          </div>
        ))}
      </div>

      {!loading && signedIn && apps.length > 0 && (
        <div className="divide-y divide-subtle rounded-2xl border border-subtle bg-background overflow-hidden">
          {apps.slice(0, 4).map(app => (
            <div key={app.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-main truncate">{app.job_title}</p>
                <p className="text-[11px] text-muted truncate">
                  {app.company_name} • {new Date(app.submitted_at || app.created_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                {app.recipient_email && (
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Mail className="w-3 h-3" /> {app.recipient_email}
                  </span>
                )}
                {app.follow_up_date && (
                  <span className="inline-flex items-center gap-1 text-amber-500">
                    <Calendar className="w-3 h-3" /> {app.follow_up_date}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold">
                  {app.user_status || (app.sending_status === 'sent' ? 'Applied' : 'Ready')}
                </span>
                {app.application_url && (
                  <a
                    href={app.application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted hover:text-main"
                    aria-label="Application link"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
