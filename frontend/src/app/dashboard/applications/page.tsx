'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { ApplicationService } from '@/services/application-service'
import {
  ApplicationsDashboard,
  GmailStatus,
  JobApplicationItem,
  NotificationPreference,
} from '@/types'
import {
  AlertCircle,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unplug,
  X,
  XCircle,
} from 'lucide-react'

const STATUS_META: Record<string, { label: string; badge: string }> = {
  saved: {
    label: 'Saved',
    badge: 'bg-secondary text-muted border-subtle',
  },
  ready_to_apply: {
    label: 'Ready to Apply',
    badge: 'bg-amber-500/10 text-[#D97706] border-amber-500/25',
  },
  application_submitted: {
    label: 'Application Submitted',
    badge: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25',
  },
  employer_viewed: {
    label: 'Employer Viewed',
    badge: 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25',
  },
  under_review: {
    label: 'Under Review',
    badge: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25',
  },
  shortlisted: {
    label: 'Shortlisted',
    badge: 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25',
  },
  interview_scheduled: {
    label: 'Interview Scheduled',
    badge: 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25',
  },
  interview_completed: {
    label: 'Interview Completed',
    badge: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25',
  },
  offer_received: {
    label: 'Offer Received',
    badge: 'bg-[#0F766E]/15 text-[#0F766E] border-[#0F766E]/30',
  },
  selected: {
    label: 'Selected',
    badge: 'bg-[#0F766E]/15 text-[#0F766E] border-[#0F766E]/30',
  },
  rejected: {
    label: 'Rejected',
    badge: 'bg-red-500/10 text-[#DC2626] border-red-500/25',
  },
  withdrawn: {
    label: 'Withdrawn',
    badge: 'bg-secondary text-muted border-subtle',
  },
}

const SOURCE_LABELS: Record<string, string> = {
  candidate: 'Candidate Confirmed',
  admin_manual: 'Admin Reported',
  recruiter_manual: 'Recruiter Reported',
  ats_webhook: 'ATS Integration Verified',
  email_delivery: 'Email Delivery Verified',
  system: 'System',
}

function ApplicationsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [gmail, setGmail] = useState<GmailStatus | null>(null)
  const [dashboard, setDashboard] = useState<ApplicationsDashboard | null>(null)
  const [selectedApp, setSelectedApp] = useState<JobApplicationItem | null>(null)

  // Filters & Pagination
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10

  // Editable draft & tracking fields
  const [editSubject, setEditSubject] = useState('')
  const [editBody, setEditBody] = useState('')
  const [editRecipient, setEditRecipient] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editInterviewDate, setEditInterviewDate] = useState('')

  // Notification preferences modal
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [prefs, setPrefs] = useState<NotificationPreference | null>(null)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const syncSelectedFields = (app: JobApplicationItem | null) => {
    setSelectedApp(app)
    setEditSubject(app?.email_subject || '')
    setEditBody(app?.email_body || '')
    setEditRecipient(app?.recipient_email || '')
    setEditNotes(app?.notes || '')
    setEditInterviewDate(app?.interview_date || '')
  }

  const loadAll = async (preserveId?: string) => {
    setLoading(true)
    try {
      const [g, d] = await Promise.all([
        ApplicationService.getGmailStatus().catch(() => null),
        ApplicationService.getDashboard({
          q: q.trim() || undefined,
          status: statusFilter || undefined,
          sort: sortOrder,
        }),
      ])
      if (g) setGmail(g)
      setDashboard(d)

      const targetId = preserveId || searchParams.get('app') || selectedApp?.id
      const matched = d.items.find(i => i.id === targetId) || d.items[0] || null
      syncSelectedFields(matched)
    } catch (err: any) {
      setError(err.message || 'Failed to load applications dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!AuthService.getUser()) {
      router.push('/login?redirect=/dashboard/applications')
      return
    }

    const approvalApp = searchParams.get('approval_app')
    const token = searchParams.get('token')
    const decision = searchParams.get('decision') as 'approve' | 'reject' | null

    if (approvalApp && token && (decision === 'approve' || decision === 'reject')) {
      setBusy(true)
      ApplicationService.submitDecision(approvalApp, decision, token)
        .then(updated => {
          setMsg(
            decision === 'approve'
              ? `Application to ${updated.company_name} approved (${updated.sending_status}).`
              : `Application to ${updated.company_name} rejected.`
          )
        })
        .catch(err => setError(err.message || 'Approval link could not be processed.'))
        .finally(() => {
          setBusy(false)
          loadAll(approvalApp)
        })
    } else {
      loadAll()
    }
  }, [router, searchParams])

  useEffect(() => {
    if (!AuthService.getUser()) return
    const t = setTimeout(() => {
      setPage(1)
      loadAll()
    }, 180)
    return () => clearTimeout(t)
  }, [q, statusFilter, sortOrder])

  const paginatedItems = useMemo(() => {
    const items = dashboard?.items || []
    const start = (page - 1) * PAGE_SIZE
    return items.slice(start, start + PAGE_SIZE)
  }, [dashboard?.items, page])

  const totalPages = Math.max(1, Math.ceil((dashboard?.items?.length || 0) / PAGE_SIZE))

  const handleConfirmExternal = async (submitted: boolean) => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const updated = await ApplicationService.confirmExternalSubmission(selectedApp.id, submitted)
      setMsg(
        submitted
          ? `Recorded "Application Submitted" for ${updated.company_name}.`
          : `Reverted submission status to "Ready to Apply" for ${updated.company_name}.`
      )
      await loadAll(updated.id)
    } catch (err: any) {
      setError(err.message || 'Could not update external submission status.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveNotes = async () => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      await ApplicationService.updateStatus(selectedApp.id, {
        notes: editNotes,
        interview_date: editInterviewDate || undefined,
      })
      setMsg('Application notes & interview date saved.')
      await loadAll(selectedApp.id)
    } catch (err: any) {
      setError(err.message || 'Failed to save notes.')
    } finally {
      setBusy(false)
    }
  }

  const handleWithdraw = async () => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    try {
      const updated = await ApplicationService.withdrawApplication(selectedApp.id)
      setMsg(`Application for ${updated.job_title} marked Withdrawn.`)
      await loadAll(updated.id)
    } catch (err: any) {
      setError(err.message || 'Could not withdraw application.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedApp) return
    setBusy(true)
    try {
      await ApplicationService.deleteApplication(selectedApp.id)
      setMsg('Application removed from tracker.')
      syncSelectedFields(null)
      await loadAll()
    } catch (err: any) {
      setError(err.message || 'Could not remove application.')
    } finally {
      setBusy(false)
    }
  }

  const handleConnectGmail = async () => {
    setError(null)
    try {
      const { auth_url } = await ApplicationService.getGmailConnectUrl()
      window.location.href = auth_url
    } catch (err: any) {
      setError(err.message || 'Gmail OAuth is not configured on the server yet.')
    }
  }

  const handleDisconnectGmail = async () => {
    await ApplicationService.disconnectGmail()
    await loadAll()
    setMsg('Gmail account disconnected.')
  }

  const handleSaveDraft = async () => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const updated = await ApplicationService.updateDraft(selectedApp.id, {
        email_subject: editSubject,
        email_body: editBody,
        recipient_email: editRecipient || undefined,
      })
      setMsg('Email draft updated.')
      await loadAll(updated.id)
    } catch (err: any) {
      setError(err.message || 'Failed to update draft.')
    } finally {
      setBusy(false)
    }
  }

  const handleRequestConfirmation = async () => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const res = await ApplicationService.requestConfirmation(selectedApp.id)
      setMsg(res.message)
      await loadAll(selectedApp.id)
    } catch (err: any) {
      setError(err.message || 'Failed to send approval email.')
    } finally {
      setBusy(false)
    }
  }

  const handleExportCsv = () => {
    const items = dashboard?.items || []
    if (items.length === 0) return
    const header = ['Company', 'Job Title', 'Location', 'Method', 'Status', 'Submitted At', 'Application URL']
    const rows = items.map(a => [
      `"${(a.company_name || '').replace(/"/g, '""')}"`,
      `"${(a.job_title || '').replace(/"/g, '""')}"`,
      `"${(a.location_text || '').replace(/"/g, '""')}"`,
      `"${a.application_method}"`,
      `"${a.application_status || 'ready_to_apply'}"`,
      `"${a.submitted_at || ''}"`,
      `"${a.application_url || ''}"`,
    ])
    const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'startupatlas_applications.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const openPreferences = async () => {
    try {
      const p = await ApplicationService.getNotificationPreferences()
      setPrefs(p)
      setPrefsOpen(true)
    } catch (err: any) {
      setError(err.message || 'Could not load notification preferences.')
    }
  }

  const savePreferences = async () => {
    if (!prefs) return
    setBusy(true)
    try {
      const saved = await ApplicationService.updateNotificationPreferences(prefs)
      setPrefs(saved)
      setPrefsOpen(false)
      setMsg('Notification preferences updated.')
    } catch (err: any) {
      setError(err.message || 'Failed to save preferences.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !dashboard) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-[#2563EB]/30 border-t-[#2563EB] animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading your job applications...</p>
      </div>
    )
  }

  const activeStatusKey = selectedApp?.application_status || 'ready_to_apply'
  const activeMeta = STATUS_META[activeStatusKey] || STATUS_META.ready_to_apply
  const hasEmployerUpdate = (selectedApp?.status_events || []).some(e =>
    ['admin_manual', 'recruiter_manual', 'ats_webhook'].includes(e.update_source)
  )

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold text-main tracking-tight">
            My Job Applications
          </h1>
          <p className="text-sm text-muted mt-1">
            Track your applications, monitor recruitment progress and manage your next career opportunity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openPreferences}
            className="px-3 py-1.5 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Notification Preferences</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!dashboard?.items?.length}
            className="px-3 py-1.5 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => loadAll()}
            className="px-3 py-1.5 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-main inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/jobs"
            className="px-3.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Application</span>
          </Link>
        </div>
      </div>

      {/* Feedback Alerts */}
      {msg && (
        <div className="p-3 rounded-lg bg-[#0F766E]/10 border border-[#0F766E]/25 text-[#0F766E] dark:text-teal-400 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            {msg}
          </span>
          <button type="button" onClick={() => setMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-[#DC2626] text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
          {[
            { label: 'Total Tracked', value: dashboard.total_applications, tone: 'text-main' },
            { label: 'Applied', value: dashboard.submitted_count ?? 0, tone: 'text-[#2563EB]' },
            { label: 'Employer Viewed', value: dashboard.viewed_count ?? 0, tone: 'text-[#0F766E]' },
            { label: 'Under Review', value: dashboard.under_review_count ?? 0, tone: 'text-[#2563EB]' },
            {
              label: 'Shortlisted / Interview',
              value: (dashboard.shortlisted_count ?? 0) + (dashboard.interview_count ?? 0),
              tone: 'text-[#0F766E]',
            },
            {
              label: 'Offers / Selected',
              value: (dashboard.offer_count ?? 0) + (dashboard.selected_count ?? 0),
              tone: 'text-[#0F766E]',
            },
            {
              label: 'Rejected / Withdrawn',
              value: (dashboard.rejected_count ?? 0) + (dashboard.withdrawn_count ?? 0),
              tone: 'text-[#DC2626]',
            },
          ].map(card => (
            <div key={card.label} className="rounded-lg bg-surface border border-subtle p-3 shadow-sm">
              <p className="text-[11px] text-muted truncate">{card.label}</p>
              <p className={`text-xl font-semibold mt-0.5 ${card.tone}`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="rounded-lg bg-surface border border-subtle p-3 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by job title or company..."
            className="w-full pl-8 pr-3 py-2 rounded-md border border-subtle bg-background text-main"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            aria-label="Filter by application status"
            className="px-2.5 py-2 rounded-md border border-subtle bg-background text-main"
          >
            <option value="">All Statuses</option>
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
          <select
            value={sortOrder}
            onChange={e => setSortOrder(e.target.value as 'newest' | 'oldest')}
            aria-label="Sort applications"
            className="px-2.5 py-2 rounded-md border border-subtle bg-background text-main"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Application List */}
        <div className="lg:col-span-5 space-y-2.5">
          {paginatedItems.length === 0 ? (
            <div className="rounded-lg bg-surface border border-subtle p-8 text-center space-y-3">
              <Briefcase className="w-7 h-7 text-muted mx-auto" />
              <p className="text-sm font-medium text-main">No applications tracked yet</p>
              <p className="text-xs text-muted">
                Browse open startup jobs or run a resume search in AI Agent to start tracking your applications.
              </p>
              <Link
                href="/jobs"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#2563EB] text-white text-xs font-medium"
              >
                Explore Open Jobs
              </Link>
            </div>
          ) : (
            <>
              {paginatedItems.map(app => {
                const stKey = app.application_status || 'ready_to_apply'
                const meta = STATUS_META[stKey] || STATUS_META.ready_to_apply
                const isSelected = selectedApp?.id === app.id
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => syncSelectedFields(app)}
                    className={`w-full text-left rounded-lg p-3.5 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-surface border-[#2563EB] shadow-sm'
                        : 'bg-surface border-subtle hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-main truncate">{app.job_title}</p>
                        <p className="text-xs text-muted truncate">
                          {app.company_name}
                          {app.location_text ? ` · ${app.location_text}` : ''}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-medium border flex-shrink-0 ${meta.badge}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span>
                        {app.application_method === 'email_application' ? 'Email Workflow' : 'Official Career Portal'}
                      </span>
                      <span>
                        {app.submitted_at
                          ? `Submitted ${new Date(app.submitted_at).toLocaleDateString('en-IN')}`
                          : `Updated ${new Date(app.updated_at).toLocaleDateString('en-IN')}`}
                      </span>
                    </div>
                  </button>
                )
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-muted">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-subtle bg-surface disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 rounded border border-subtle bg-surface disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Detailed Tracking & Timeline */}
        <div className="lg:col-span-7 space-y-4">
          {selectedApp ? (
            <div className="rounded-lg bg-surface border border-subtle p-5 shadow-sm space-y-5">
              {/* Top Info */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-subtle">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-semibold text-main">{selectedApp.job_title}</h2>
                    <span className={`px-2 py-0.5 rounded text-[11px] font-medium border ${activeMeta.badge}`}>
                      {activeMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {selectedApp.company_name}
                    {selectedApp.location_text ? ` · ${selectedApp.location_text}` : ''} ·{' '}
                    {selectedApp.application_method === 'email_application'
                      ? 'Email Application'
                      : 'Official ATS Portal'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedApp.application_url && (
                    <a
                      href={selectedApp.application_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1"
                    >
                      <span>Open Official Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {!['withdrawn', 'selected', 'rejected'].includes(activeStatusKey) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleWithdraw}
                      className="px-2.5 py-1.5 rounded-md border border-subtle text-xs font-medium text-muted hover:text-main cursor-pointer"
                    >
                      Withdraw
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="p-1.5 rounded-md border border-subtle text-muted hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete application"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* External ATS Submission Confirmation Prompt */}
              {selectedApp.application_method === 'official_ats_application' && (
                <div className="rounded-lg bg-background border border-subtle p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  {activeStatusKey === 'ready_to_apply' || activeStatusKey === 'saved' ? (
                    <>
                      <div>
                        <p className="font-semibold text-main">Have you submitted your application?</p>
                        <p className="text-muted mt-0.5">
                          Opening the official portal does not mark your application submitted until you confirm.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmExternal(true)}
                          className="px-3 py-1.5 rounded-md bg-[#0F766E] hover:opacity-90 text-white font-medium cursor-pointer"
                        >
                          Yes, Mark Submitted
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmExternal(false)}
                          className="px-3 py-1.5 rounded-md border border-subtle bg-surface text-muted hover:text-main font-medium cursor-pointer"
                        >
                          Not Yet
                        </button>
                      </div>
                    </>
                  ) : activeStatusKey === 'application_submitted' ? (
                    <>
                      <div>
                        <p className="font-medium text-[#0F766E]">
                          Application submission recorded{' '}
                          {selectedApp.submitted_at
                            ? `on ${new Date(selectedApp.submitted_at).toLocaleString('en-IN')}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleConfirmExternal(false)}
                        className="text-xs text-muted hover:text-main underline cursor-pointer flex-shrink-0"
                      >
                        Revert accidental confirmation
                      </button>
                    </>
                  ) : null}
                </div>
              )}

              {/* Chronological Activity Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Application Timeline
                  </h3>
                  {!hasEmployerUpdate && (
                    <span className="text-[11px] text-muted">
                      No employer status update received yet.
                    </span>
                  )}
                </div>

                <div className="space-y-2.5 border-l-2 border-subtle ml-2 pl-4">
                  <div className="relative text-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] absolute -left-[21px] top-1" />
                    <p className="font-medium text-main">Application Created</p>
                    <p className="text-[11px] text-muted">
                      {new Date(selectedApp.created_at).toLocaleString('en-IN')} · System
                    </p>
                  </div>

                  {(selectedApp.status_events || []).map(ev => {
                    const evMeta = STATUS_META[ev.new_status] || { label: ev.new_status, badge: '' }
                    return (
                      <div key={ev.id} className="relative text-xs">
                        <span
                          className={`w-2.5 h-2.5 rounded-full absolute -left-[21px] top-1 ${
                            ev.new_status === 'rejected'
                              ? 'bg-[#DC2626]'
                              : ['employer_viewed', 'shortlisted', 'interview_scheduled', 'offer_received', 'selected'].includes(ev.new_status)
                              ? 'bg-[#0F766E]'
                              : 'bg-[#2563EB]'
                          }`}
                        />
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-main">{evMeta.label}</span>
                          <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px] text-muted border border-subtle">
                            {SOURCE_LABELS[ev.update_source] || ev.update_source}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted">
                          {new Date(ev.created_at).toLocaleString('en-IN')}
                          {ev.evidence_ref ? ` · Ref: ${ev.evidence_ref}` : ''}
                        </p>
                        {ev.notes && <p className="text-xs text-muted mt-0.5">{ev.notes}</p>}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Candidate Notes & Interview Date */}
              <div className="pt-4 border-t border-subtle space-y-3 text-xs">
                <h3 className="font-semibold text-main">Notes &amp; Interview Schedule</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted mb-1">Interview Date / Time</label>
                    <input
                      type="text"
                      value={editInterviewDate}
                      onChange={e => setEditInterviewDate(e.target.value)}
                      placeholder="e.g. Dec 24, 2026 at 3:00 PM IST"
                      className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                    />
                  </div>
                  <div>
                    <label className="block text-muted mb-1">Notes</label>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={e => setEditNotes(e.target.value)}
                      placeholder="Recruiter contact, round details, etc."
                      className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveNotes}
                    className="px-3.5 py-1.5 rounded-md bg-[#0F172A] dark:bg-[#2563EB] text-white font-medium cursor-pointer"
                  >
                    Save Notes
                  </button>
                </div>
              </div>

              {/* Preserved Email Draft & Gmail Approval Workflow (only for email applications) */}
              {selectedApp.application_method === 'email_application' && (
                <div className="pt-4 border-t border-subtle space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-main flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Email Delivery &amp; Approval ({selectedApp.sending_status})</span>
                    </h3>
                    {gmail?.connected ? (
                      <button
                        type="button"
                        onClick={handleDisconnectGmail}
                        className="text-[11px] text-muted hover:text-[#DC2626] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Unplug className="w-3 h-3" /> Disconnect {gmail.gmail_address}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConnectGmail}
                        className="text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Connect Gmail to send
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      value={editRecipient}
                      onChange={e => setEditRecipient(e.target.value)}
                      placeholder="Verified HR Recipient Email"
                      className="px-3 py-2 rounded-md border border-subtle bg-background text-main"
                    />
                    <input
                      type="text"
                      value={editSubject}
                      onChange={e => setEditSubject(e.target.value)}
                      placeholder="Email Subject"
                      className="px-3 py-2 rounded-md border border-subtle bg-background text-main"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={editBody}
                    onChange={e => setEditBody(e.target.value)}
                    placeholder="Email body..."
                    className="w-full px-3 py-2 rounded-md border border-subtle bg-background text-main"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSaveDraft}
                      className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main font-medium cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={busy || !gmail?.connected}
                      onClick={handleRequestConfirmation}
                      className="px-3.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Approval Email</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Notification History for this application */}
              {(selectedApp.notifications || []).length > 0 && (
                <div className="pt-4 border-t border-subtle space-y-2 text-xs">
                  <h3 className="font-semibold text-main">Notification History</h3>
                  <div className="space-y-1.5">
                    {(selectedApp.notifications || []).map(n => (
                      <div key={n.id} className="p-2.5 rounded-md bg-background border border-subtle flex items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-main">{n.title}</p>
                          <p className="text-[11px] text-muted">{n.message}</p>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-secondary text-muted border border-subtle flex-shrink-0">
                          {n.delivery_status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg bg-surface border border-subtle p-10 text-center text-xs text-muted">
              Select an application on the left to view its recruitment timeline, notes, and notification history.
            </div>
          )}
        </div>
      </div>

      {/* Notification Preferences Modal */}
      {prefsOpen && prefs && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-surface border border-subtle shadow-xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-main">Notification Preferences</h3>
              <button type="button" onClick={() => setPrefsOpen(false)} className="text-muted hover:text-main cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {(
                [
                  ['email_enabled', 'Send email notifications to registered address'],
                  ['in_app_enabled', 'Show in-app notifications in header'],
                  ['notify_on_submitted', 'Notify when application submission is recorded'],
                  ['notify_on_under_review', 'Notify when marked Employer Viewed / Under Review'],
                  ['notify_on_shortlisted', 'Notify when marked Shortlisted'],
                  ['notify_on_interview', 'Notify when interview is scheduled or completed'],
                  ['notify_on_decision', 'Notify on Offer Received, Selected, or Rejected'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-main">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={e => setPrefs({ ...prefs, [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-subtle">
              <button
                type="button"
                onClick={() => setPrefsOpen(false)}
                className="px-3 py-1.5 rounded-md border border-subtle text-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={savePreferences}
                className="px-4 py-1.5 rounded-md bg-[#2563EB] text-white font-medium cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-16 text-center text-muted text-xs">
          Loading applications...
        </div>
      }
    >
      <ApplicationsContent />
    </Suspense>
  )
}
