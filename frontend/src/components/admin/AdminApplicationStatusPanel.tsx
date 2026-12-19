'use client'

import { useEffect, useState } from 'react'
import { ApplicationService } from '@/services/application-service'
import { JobApplicationItem } from '@/types'
import { CheckCircle2, AlertCircle, RefreshCw, ClipboardList } from 'lucide-react'

const EMPLOYER_STATUS_OPTIONS = [
  { value: 'employer_viewed', label: 'Employer Viewed' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview_scheduled', label: 'Interview Scheduled' },
  { value: 'interview_completed', label: 'Interview Completed' },
  { value: 'offer_received', label: 'Offer Received' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
]

export default function AdminApplicationStatusPanel({ adminKey }: { adminKey: string }) {
  const [apps, setApps] = useState<JobApplicationItem[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [newStatus, setNewStatus] = useState('under_review')
  const [interviewDate, setInterviewDate] = useState('')
  const [evidenceRef, setEvidenceRef] = useState('')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const loadApps = async () => {
    if (!adminKey) return
    setLoading(true)
    setErr(null)
    try {
      const list = await ApplicationService.adminListApplications(adminKey, query.trim() || undefined)
      setApps(list)
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id)
    } catch (e: any) {
      setErr(e.message || 'Could not load applications.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadApps()
  }, [adminKey])

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedId) return
    setErr(null)
    setMsg(null)
    try {
      const updated = await ApplicationService.adminUpdateEmployerStatus(
        selectedId,
        {
          new_status: newStatus,
          interview_date: interviewDate.trim() || undefined,
          evidence_ref: evidenceRef.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        adminKey
      )
      setMsg(`Updated ${updated.company_name} (${updated.job_title}) to ${updated.application_status}. Candidate notified.`)
      setNotes('')
      setEvidenceRef('')
      await loadApps()
    } catch (e: any) {
      setErr(e.message || 'Status update failed.')
    }
  }

  return (
    <div className="rounded-xl bg-surface border border-subtle p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-main flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#2563EB]" />
            <span>Recruiter / Admin Application Status Updates</span>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Record verified employer recruitment decisions (marked as Admin/Recruiter Reported) and notify candidates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Filter by company or role..."
            className="px-3 py-1.5 rounded-md border border-subtle bg-background text-xs text-main"
          />
          <button
            type="button"
            onClick={loadApps}
            className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Load</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-2.5 rounded-md bg-[#0F766E]/10 border border-[#0F766E]/25 text-xs text-[#0F766E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/25 text-xs text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <form onSubmit={handleUpdate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <select
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          className="lg:col-span-2 px-3 py-2 rounded-md border border-subtle bg-background text-main"
        >
          {apps.length === 0 ? (
            <option value="">No applications loaded</option>
          ) : (
            apps.map(a => (
              <option key={a.id} value={a.id}>
                {a.company_name} — {a.job_title} ({a.application_status || 'ready_to_apply'})
              </option>
            ))
          )}
        </select>

        <select
          value={newStatus}
          onChange={e => setNewStatus(e.target.value)}
          className="px-3 py-2 rounded-md border border-subtle bg-background text-main"
        >
          {EMPLOYER_STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={interviewDate}
          onChange={e => setInterviewDate(e.target.value)}
          placeholder="Interview date (optional)"
          className="px-3 py-2 rounded-md border border-subtle bg-background text-main"
        />

        <input
          type="text"
          value={evidenceRef}
          onChange={e => setEvidenceRef(e.target.value)}
          placeholder="Evidence / ATS Ref (optional)"
          className="px-3 py-2 rounded-md border border-subtle bg-background text-main"
        />

        <input
          type="text"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Optional status notes..."
          className="md:col-span-2 lg:col-span-4 px-3 py-2 rounded-md border border-subtle bg-background text-main"
        />

        <button
          type="submit"
          disabled={!selectedId}
          className="px-4 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-40 cursor-pointer"
        >
          Record Employer Status
        </button>
      </form>
    </div>
  )
}
