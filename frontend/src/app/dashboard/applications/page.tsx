'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { ApplicationService } from '@/services/application-service'
import { ApplicationsDashboard, GmailStatus, JobApplicationItem } from '@/types'
import {
  Mail,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Send,
  ExternalLink,
  ShieldCheck,
  Clock,
  RefreshCw,
  FileText,
  Unplug,
} from 'lucide-react'

function ApplicationsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [gmail, setGmail] = useState<GmailStatus | null>(null)
  const [dashboard, setDashboard] = useState<ApplicationsDashboard | null>(null)
  const [selectedApp, setSelectedApp] = useState<JobApplicationItem | null>(null)
  const [editSubject, setEditSubject] = useState('')
  const [editBody, setEditBody] = useState('')
  const [editRecipient, setEditRecipient] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [g, d] = await Promise.all([
        ApplicationService.getGmailStatus(),
        ApplicationService.getDashboard(),
      ])
      setGmail(g)
      setDashboard(d)
      if (d.items.length > 0 && !selectedApp) {
        const first = d.items[0]
        setSelectedApp(first)
        setEditSubject(first.email_subject || '')
        setEditBody(first.email_body || '')
        setEditRecipient(first.recipient_email || '')
      }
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
              ? `Application to ${updated.company_name} approved and processed (${updated.sending_status}).`
              : `Application to ${updated.company_name} rejected.`
          )
        })
        .catch(err => setError(err.message || 'Approval link could not be processed.'))
        .finally(() => {
          setBusy(false)
          loadAll()
        })
    } else {
      loadAll()
    }
  }, [router, searchParams])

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
      setSelectedApp(updated)
      await loadAll()
      setMsg('Draft updated. Any previous confirmation was invalidated for safety.')
    } catch (err: any) {
      setError(err.message || 'Could not update draft.')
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
      await loadAll()
    } catch (err: any) {
      setError(err.message || 'Could not send confirmation email.')
    } finally {
      setBusy(false)
    }
  }

  const handleInAppDecision = async (decision: 'approve' | 'reject') => {
    if (!selectedApp) return
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const updated = await ApplicationService.submitDecision(selectedApp.id, decision)
      setSelectedApp(updated)
      setMsg(
        decision === 'approve'
          ? `Application status: ${updated.sending_status}`
          : 'Application rejected and will not be sent.'
      )
      await loadAll()
    } catch (err: any) {
      setError(err.message || 'Decision failed.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="glass-panel p-6 rounded-xl animate-pulse h-48" />
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            <Send className="w-3.5 h-3.5" />
            <span>Email Approval Center & Tracker</span>
          </div>
          <h1 className="text-2xl font-bold text-main font-heading">My Job Applications</h1>
          <p className="text-xs text-muted">
            Connect Gmail, review AI-generated emails, confirm via your Gmail inbox, and track every application.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="btn-secondary text-xs h-9 px-3 flex items-center">
            AI Recommendations
          </Link>
          <Link href="/dashboard/resume" className="btn-secondary text-xs h-9 px-3 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>My Resume</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* Gmail Connection Card */}
      <div className="glass-panel p-4 rounded-xl border border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${gmail?.connected ? 'bg-emerald-500/15 text-emerald-500' : 'bg-indigo-500/15 text-[#2563EB]'}`}>
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-main font-heading">
              {gmail?.connected ? `Connected: ${gmail.gmail_address}` : 'Connect Your Gmail Account'}
            </div>
            <div className="text-[11px] text-muted">
              {gmail?.connected
                ? `Status: ${gmail.status} â€¢ Least-privilege gmail.send scope â€¢ Tokens encrypted on backend`
                : gmail?.oauth_configured
                ? 'Authorize Gmail via Google OAuth 2.0 to receive confirmation emails and send approved applications.'
                : 'Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) not yet configured in backend/.env.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {gmail?.connected ? (
            <>
              <button onClick={handleConnectGmail} className="btn-secondary text-xs h-9 px-3 flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reconnect</span>
              </button>
              <button onClick={handleDisconnectGmail} className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5">
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <button onClick={handleConnectGmail} className="btn-primary text-xs h-9 px-4 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              <span>Connect Gmail</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Counters */}
      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { label: 'Total', val: dashboard.total_applications },
            { label: 'Drafts', val: dashboard.draft_count },
            { label: 'Awaiting Approval', val: dashboard.awaiting_confirmation_count },
            { label: 'Approved', val: dashboard.approved_count },
            { label: 'Sent', val: dashboard.sent_count },
            { label: 'Failed', val: dashboard.failed_count },
            { label: 'Rejected / ATS', val: dashboard.rejected_count + dashboard.ats_opened_count },
          ].map(stat => (
            <div key={stat.label} className="glass-panel p-3 rounded-xl border border-subtle">
              <div className="text-lg font-bold text-main font-heading">{stat.val}</div>
              <div className="text-[11px] text-muted truncate">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Applications List + Approval Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5">
          <h2 className="text-sm font-bold text-main font-heading">Applications ({dashboard?.items.length || 0})</h2>
          {!dashboard?.items.length ? (
            <div className="glass-panel p-5 rounded-xl border border-subtle text-xs text-muted">
              No applications prepared yet. Select any recommended job from your Dashboard to prepare a personalized application.
            </div>
          ) : (
            dashboard.items.map(item => (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedApp(item)
                  setEditSubject(item.email_subject || '')
                  setEditBody(item.email_body || '')
                  setEditRecipient(item.recipient_email || '')
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                  selectedApp?.id === item.id
                    ? 'border-[#2563EB] bg-indigo-500/5'
                    : 'border-subtle glass-panel hover:border-[#2563EB]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-main truncate">{item.job_title}</div>
                    <div className="text-[11px] text-muted truncate">{item.company_name} â€¢ {item.location_text || 'India'}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-secondary text-main border border-subtle flex-shrink-0">
                    {item.sending_status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                  <span>{item.application_method === 'email_application' ? `HR: ${item.recipient_email || 'Pending'}` : 'Official ATS Portal'}</span>
                  {item.ai_match_score !== null && item.ai_match_score !== undefined && (
                    <span className="font-semibold text-[#2563EB]">{item.ai_match_score}% Match</span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedApp ? (
            <div className="glass-panel p-5 rounded-xl border border-subtle space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-subtle pb-3">
                <div>
                  <h3 className="text-base font-bold text-main font-heading">{selectedApp.job_title}</h3>
                  <p className="text-xs text-muted">
                    {selectedApp.company_name} â€¢ Method:{' '}
                    <span className="font-semibold text-main">
                      {selectedApp.application_method === 'email_application' ? 'Email Application' : 'Official ATS Application'}
                    </span>
                  </p>
                </div>
                {selectedApp.application_url && (
                  <a
                    href={selectedApp.application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary text-xs h-8 px-3 flex items-center gap-1"
                  >
                    <span>Official Job Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {selectedApp.application_method === 'official_ats_application' ? (
                <div className="p-4 rounded-xl bg-indigo-500/10 border border-[#2563EB]/20 space-y-2 text-xs">
                  <div className="font-bold text-main">Official ATS Application Required</div>
                  <p className="text-muted">
                    HR email is not published for this vacancy. Use the official job application link above to submit your reviewed profile directly on the employer&apos;s ATS portal.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Verified HR Recipient</label>
                    <input
                      value={editRecipient}
                      onChange={e => setEditRecipient(e.target.value)}
                      disabled={selectedApp.sending_status === 'sent'}
                      className="w-full h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Email Subject</label>
                    <input
                      value={editSubject}
                      onChange={e => setEditSubject(e.target.value)}
                      disabled={selectedApp.sending_status === 'sent'}
                      className="w-full h-9 px-3 rounded-lg bg-input border border-border text-xs text-main"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Email Body</label>
                    <textarea
                      rows={8}
                      value={editBody}
                      onChange={e => setEditBody(e.target.value)}
                      disabled={selectedApp.sending_status === 'sent'}
                      className="w-full p-3 rounded-lg bg-input border border-border text-xs text-main font-sans"
                    />
                  </div>

                  {selectedApp.sending_status !== 'sent' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button onClick={handleSaveDraft} disabled={busy} className="btn-secondary h-9 px-3 text-xs font-semibold">
                        Save Draft
                      </button>
                      <button onClick={handleRequestConfirmation} disabled={busy} className="btn-primary h-9 px-4 text-xs font-semibold flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span>Send Confirmation Email to My Gmail</span>
                      </button>
                      {selectedApp.sending_status === 'awaiting_confirmation' && (
                        <>
                          <button
                            onClick={() => handleInAppDecision('approve')}
                            disabled={busy}
                            className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Approve & Send Now</span>
                          </button>
                          <button
                            onClick={() => handleInAppDecision('reject')}
                            disabled={busy}
                            className="h-9 px-3 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {selectedApp.gmail_message_id && (
                    <div className="text-[11px] text-emerald-500 font-medium">
                      Gmail API accepted send request â€¢ Message ID: {selectedApp.gmail_message_id}
                    </div>
                  )}
                </div>
              )}

              {/* Audit Trail */}
              {selectedApp.audits && selectedApp.audits.length > 0 && (
                <div className="pt-3 border-t border-subtle space-y-1.5">
                  <div className="text-xs font-bold text-main flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-muted" />
                    <span>Application Audit Trail</span>
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {selectedApp.audits.map(a => (
                      <div key={a.id} className="text-[11px] text-muted flex items-center justify-between">
                        <span>
                          <span className="font-semibold text-main">{a.event_type}</span> ({a.result}) â€” {a.details}
                        </span>
                        <span className="text-[10px]">{new Date(a.created_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="glass-panel p-8 rounded-xl border border-subtle text-center text-xs text-muted">
              Select an application on the left to review its email draft, approval status, and audit trail.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-10 text-xs text-muted">Loading...</div>}>
      <ApplicationsContent />
    </Suspense>
  )
}
