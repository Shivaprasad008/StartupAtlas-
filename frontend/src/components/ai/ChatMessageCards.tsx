'use client'

import { useState } from 'react'
import Link from 'next/link'
import { JobListItem } from '@/types'
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  MapPin,
  Briefcase,
  ExternalLink,
  Mail,
  Bookmark,
  MessageSquare,
  Calendar,
  Trash2,
} from 'lucide-react'

const APP_STATUSES = [
  'Interested',
  'Saved',
  'Ready to Apply',
  'Applied',
  'Email Sent',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Rejected',
  'Offer Received',
]

export function ResumeAnalysisCard({ analysis }: { analysis: any }) {
  if (!analysis) return null
  return (
    <div className="mt-3 rounded-2xl border border-subtle bg-surface p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-subtle">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-500 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-main">{analysis.filename}</p>
            <p className="text-[10px] text-muted">Version {analysis.version || 1} â€¢ Parsed Profile</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
          ATS Score: {analysis.ats_score}%
        </span>
      </div>

      {/* Technical Skills */}
      {analysis.technical_skills?.length > 0 && (
        <div>
          <p className="text-[11px] font-bold text-main mb-1.5">Technical Skills</p>
          <div className="flex flex-wrap gap-1.5">
            {analysis.technical_skills.map((s: string) => (
              <span key={s} className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-300 text-[11px] font-medium border border-purple-500/20">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {analysis.education?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-secondary/50 border border-subtle">
            <p className="text-[11px] font-bold text-main mb-1">Education</p>
            <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
              {analysis.education.map((e: string, i: number) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}
        {analysis.work_experience?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-secondary/50 border border-subtle">
            <p className="text-[11px] font-bold text-main mb-1">Work Experience</p>
            <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
              {analysis.work_experience.map((e: string, i: number) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}
        {analysis.projects?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-secondary/50 border border-subtle">
            <p className="text-[11px] font-bold text-main mb-1">Projects</p>
            <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
              {analysis.projects.slice(0, 4).map((p: string, i: number) => <li key={i}>{p}</li>)}
            </ul>
          </div>
        )}
        {analysis.certifications?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-secondary/50 border border-subtle">
            <p className="text-[11px] font-bold text-main mb-1">Certifications</p>
            <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
              {analysis.certifications.map((c: string, i: number) => <li key={i}>{c}</li>)}
            </ul>
          </div>
        )}
      </div>

      {/* Strengths & Missing Skills */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {analysis.strengths?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <p className="text-[11px] font-bold text-emerald-500 flex items-center gap-1 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Strengths
            </p>
            <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
              {analysis.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        )}
        {analysis.missing_skills?.length > 0 && (
          <div className="p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
            <p className="text-[11px] font-bold text-amber-500 flex items-center gap-1 mb-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Missing In-Demand Skills
            </p>
            <div className="flex flex-wrap gap-1 mt-1">
              {analysis.missing_skills.map((s: string) => (
                <span key={s} className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-medium">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {analysis.suggestions?.length > 0 && (
        <div className="p-2.5 rounded-xl bg-indigo-500/5 border border-[#2563EB]/20">
          <p className="text-[11px] font-bold text-[#2563EB] flex items-center gap-1 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Resume Improvement Suggestions
          </p>
          <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
            {analysis.suggestions.map((s: string, i: number) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

export function JobResultsGrid({
  jobs,
  onApplyJob,
  onSaveJob,
  onAskAboutJob,
}: {
  jobs: JobListItem[]
  onApplyJob: (job: JobListItem) => void
  onSaveJob: (job: JobListItem) => void
  onAskAboutJob: (job: JobListItem) => void
}) {
  if (!jobs?.length) return null
  return (
    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
      {jobs.map(job => {
        const companyName = job.company?.name || 'Startup'
        const logoUrl = job.company?.logo_url
        const salary =
          job.salary_min || job.salary_max
            ? `â‚¹${job.salary_min || ''}â€“${job.salary_max || ''}`
            : 'Competitive'
        const expText =
          job.experience_label ||
          (job.experience_min !== null && job.experience_min !== undefined
            ? `${job.experience_min}â€“${job.experience_max ?? '+'} yrs`
            : '0â€“2 yrs')
        return (
          <div
            key={job.id}
            className="rounded-2xl border border-subtle bg-surface p-3.5 flex flex-col justify-between gap-2.5 hover:border-purple-500/40 transition-colors shadow-sm"
          >
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {logoUrl ? (
                    <img src={logoUrl} alt={companyName} className="w-8 h-8 rounded-lg object-cover border border-subtle flex-shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                      {companyName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <Link href={`/jobs/${job.id}`} className="text-xs font-bold text-main hover:text-purple-500 truncate block">
                      {job.title}
                    </Link>
                    <p className="text-[11px] text-muted truncate">{companyName}</p>
                  </div>
                </div>
                {job.fresher_eligible && (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-500 flex-shrink-0">
                    Fresher
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 text-[10px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {job.city || job.location_text || 'India'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="w-3 h-3" /> {job.work_mode || 'Onsite'} â€¢ {expText}
                </span>
                <span className="font-semibold text-main">{salary}</span>
              </div>

              {job.required_skills?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {job.required_skills.slice(0, 4).map(sk => (
                    <span key={sk} className="px-1.5 py-0.5 rounded bg-secondary text-[10px] text-muted">
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              {job.application_url && (
                <a
                  href={job.application_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-[#2563EB] hover:underline truncate max-w-full"
                >
                  <ExternalLink className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">Official Application Link</span>
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-subtle">
              <Link
                href={`/jobs/${job.id}`}
                className="px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-[10px] font-semibold text-main"
              >
                View Job
              </Link>
              <button
                type="button"
                onClick={() => onApplyJob(job)}
                className="px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[10px] font-semibold transition-colors cursor-pointer"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => onSaveJob(job)}
                className="px-2 py-1 rounded-lg border border-subtle hover:bg-secondary text-[10px] text-muted hover:text-main inline-flex items-center gap-1 cursor-pointer"
              >
                <Bookmark className="w-3 h-3" /> Save
              </button>
              <button
                type="button"
                onClick={() => onAskAboutJob(job)}
                className="px-2 py-1 rounded-lg border border-purple-500/25 bg-purple-500/10 text-purple-600 dark:text-purple-300 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <MessageSquare className="w-3 h-3" /> Ask AI
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function ApplicationTrackerCard({
  applications,
  onUpdateStatus,
  onPrepareFollowUp,
  onDeleteApplication,
}: {
  applications: any[]
  onUpdateStatus: (appId: string, payload: { user_status?: string; interview_date?: string; follow_up_date?: string }) => Promise<void>
  onPrepareFollowUp: (app: any) => void
  onDeleteApplication: (appId: string) => Promise<void>
}) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [interviewDate, setInterviewDate] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')

  if (!applications?.length) return null

  return (
    <div className="mt-3 space-y-2.5">
      {applications.map(app => (
        <div key={app.id} className="rounded-2xl border border-subtle bg-surface p-3.5 space-y-2 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-main">{app.job_title}</p>
              <p className="text-[11px] text-muted">
                {app.company_name} â€¢ {app.location_text || 'India'} â€¢ Applied{' '}
                {new Date(app.application_date).toLocaleDateString()}
              </p>
            </div>
            <select
              value={app.current_status || 'Ready to Apply'}
              onChange={e => onUpdateStatus(app.id, { user_status: e.target.value })}
              className="px-2.5 py-1 rounded-lg bg-secondary border border-subtle text-[11px] font-semibold text-main focus:outline-none focus:border-purple-500"
            >
              {APP_STATUSES.map(st => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
            <span>Email: <strong className="text-main capitalize">{app.email_status}</strong></span>
            {app.interview_date && (
              <span className="inline-flex items-center gap-1 text-purple-500 font-medium">
                <Calendar className="w-3 h-3" /> Interview: {app.interview_date}
              </span>
            )}
            {app.follow_up_date && (
              <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                <Calendar className="w-3 h-3" /> Follow-up: {app.follow_up_date}
              </span>
            )}
          </div>

          {editingId === app.id && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-subtle">
              <input
                type="text"
                placeholder="Interview date (e.g. Dec 10, 3 PM)"
                value={interviewDate}
                onChange={e => setInterviewDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-background border border-subtle text-[11px] text-main flex-1 min-w-[160px]"
              />
              <input
                type="text"
                placeholder="Follow-up reminder"
                value={followUpDate}
                onChange={e => setFollowUpDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-background border border-subtle text-[11px] text-main flex-1 min-w-[140px]"
              />
              <button
                type="button"
                onClick={async () => {
                  await onUpdateStatus(app.id, {
                    interview_date: interviewDate || undefined,
                    follow_up_date: followUpDate || undefined,
                  })
                  setEditingId(null)
                }}
                className="px-3 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setEditingId(editingId === app.id ? null : app.id)
                setInterviewDate(app.interview_date || '')
                setFollowUpDate(app.follow_up_date || '')
              }}
              className="px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-[10px] font-medium text-main inline-flex items-center gap-1 cursor-pointer"
            >
              <Calendar className="w-3 h-3" /> Add Interview Details
            </button>
            <button
              type="button"
              onClick={() => onPrepareFollowUp(app)}
              className="px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-300 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Mail className="w-3 h-3" /> Prepare Follow-up Email
            </button>
            {app.application_url && (
              <a
                href={app.application_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg border border-subtle text-[10px] text-muted hover:text-main inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> View Application
              </a>
            )}
            <button
              type="button"
              onClick={() => onDeleteApplication(app.id)}
              className="px-2 py-1 rounded-lg text-[10px] text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1 ml-auto cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export function GuidedSetupCard({
  question,
  onSelectOption,
}: {
  question: any
  onSelectOption: (stepKey: string, option: string) => void
}) {
  if (!question) return null
  return (
    <div className="mt-3 rounded-2xl border border-purple-500/25 bg-purple-500/5 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between text-[10px] font-semibold text-purple-500">
        <span>
          Step {(question.step_index ?? 0) + 1} of {question.total_steps ?? 6}
        </span>
        <button
          type="button"
          onClick={() => onSelectOption(question.step_key, 'skip')}
          className="text-muted hover:text-main underline cursor-pointer"
        >
          Skip
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(question.options || []).map((opt: string) => (
          <button
            key={opt}
            type="button"
            onClick={() => onSelectOption(question.step_key, opt)}
            className="px-3 py-1.5 rounded-full bg-surface border border-subtle hover:border-purple-500 hover:text-purple-500 text-xs font-medium text-main transition-colors cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}

export function InterviewPrepCard({ prep }: { prep: any }) {
  if (!prep) return null
  return (
    <div className="mt-3 rounded-2xl border border-subtle bg-surface p-4 space-y-3 shadow-sm">
      <p className="text-xs font-bold text-main">Interview Preparation â€” {prep.role}</p>
      <div className="space-y-2 text-xs">
        <div>
          <p className="text-[11px] font-bold text-purple-500 mb-1">Technical Questions</p>
          <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
            {prep.technical_questions?.map((q: string, i: number) => <li key={i}>{q}</li>)}
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-bold text-[#2563EB] mb-1">Behavioral Questions</p>
          <ul className="space-y-1 text-[11px] text-muted list-disc pl-4">
            {prep.behavioral_questions?.map((q: string, i: number) => <li key={i}>{q}</li>)}
          </ul>
        </div>
        {prep.focus_areas && (
          <p className="text-[11px] text-muted bg-secondary/60 p-2 rounded-lg border border-subtle">
            <strong className="text-main">Focus Tip:</strong> {prep.focus_areas}
          </p>
        )}
      </div>
    </div>
  )
}
