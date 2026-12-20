'use client'

import { useEffect, useState } from 'react'
import { apiClient } from '@/services/api-client'
import { CheckCircle2, Lock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react'

interface SourceConnector {
  key: string
  name: string
  source_type: string
  access_method: string
  api_configured: boolean
  permission_status: string
  is_enabled: boolean
  last_successful_sync?: string | null
  last_error?: string | null
  jobs_discovered: number
  new_jobs_imported: number
  duplicates_removed: number
  terms_notes: string
}

interface ReviewCandidate {
  id: string
  name: string
  city?: string | null
  state?: string | null
  verification_status: string
  source_notes?: string | null
}

export default function AdminSourceRegistryPanel({ adminKey }: { adminKey: string }) {
  const [connectors, setConnectors] = useState<SourceConnector[]>([])
  const [reviewQueue, setReviewQueue] = useState<ReviewCandidate[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<string | null>(null)

  const headers = adminKey ? { 'X-Admin-Key': adminKey } : undefined

  const loadData = async () => {
    setLoading(true)
    try {
      const [reg, queue] = await Promise.all([
        apiClient<{ connectors: SourceConnector[] }>('/admin/sources/registry', { headers }),
        apiClient<{ items: ReviewCandidate[] }>('/admin/companies/review-queue', { headers }),
      ])
      setConnectors(reg.connectors || [])
      setReviewQueue(queue.items || [])
    } catch {
      setConnectors([])
      setReviewQueue([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [adminKey])

  const handleToggle = async (key: string, nextEnabled: boolean) => {
    setMsg(null)
    try {
      await apiClient(`/admin/sources/${key}/toggle?enabled=${nextEnabled}`, {
        method: 'POST',
        headers,
      })
      await loadData()
    } catch (e: any) {
      setMsg(e?.message || 'Unable to update connector status.')
    }
  }

  const handleReview = async (companyId: string, status: string) => {
    setMsg(null)
    try {
      await apiClient(`/admin/companies/${companyId}/review?verification_status=${status}`, {
        method: 'POST',
        headers,
      })
      await loadData()
    } catch (e: any) {
      setMsg(e?.message || 'Review update failed.')
    }
  }

  return (
    <section className="rounded-xl bg-surface border border-subtle p-5 space-y-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-main">Multi-Source Job Registry &amp; Startup Review Queue</h2>
          <p className="text-xs text-muted">
            Manage authorized ATS feeds, aggregator APIs, partner portals, and candidate startups pending verification.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 rounded-md border border-subtle text-xs font-medium text-main hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {msg && (
        <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
          {msg}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-subtle text-muted uppercase text-[10px]">
              <th className="py-2 pr-3">Source</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">API / Permission</th>
              <th className="py-2 pr-3">Discovered / Deduped</th>
              <th className="py-2 pr-3">Last Sync</th>
              <th className="py-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {connectors.map(c => (
              <tr key={c.key} className="hover:bg-secondary/40">
                <td className="py-2.5 pr-3">
                  <p className="font-semibold text-main">{c.name}</p>
                  <p className="text-[11px] text-muted">{c.terms_notes}</p>
                </td>
                <td className="py-2.5 pr-3 capitalize text-muted">{c.source_type.replace('_', ' ')}</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                      c.permission_status === 'requires_partner_api'
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                        : c.api_configured
                        ? 'bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 border-[#0F766E]/25'
                        : 'bg-secondary text-muted border-subtle'
                    }`}
                  >
                    {c.permission_status === 'requires_partner_api' ? (
                      <>
                        <Lock className="w-2.5 h-2.5" /> Partner API Required
                      </>
                    ) : c.api_configured ? (
                      <>
                        <CheckCircle2 className="w-2.5 h-2.5" /> Configured
                      </>
                    ) : (
                      'API Key Missing'
                    )}
                  </span>
                </td>
                <td className="py-2.5 pr-3 text-muted">
                  {c.jobs_discovered} / {c.duplicates_removed} deduped
                </td>
                <td className="py-2.5 pr-3 text-muted">
                  {c.last_successful_sync ? new Date(c.last_successful_sync).toLocaleDateString('en-IN') : 'Never'}
                </td>
                <td className="py-2.5 text-right">
                  <button
                    type="button"
                    disabled={c.permission_status === 'requires_partner_api'}
                    onClick={() => handleToggle(c.key, !c.is_enabled)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      c.is_enabled
                        ? 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25'
                        : 'bg-secondary text-muted border-subtle'
                    }`}
                  >
                    {c.is_enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Candidate Startup Review Queue */}
      <div className="pt-4 border-t border-subtle space-y-3">
        <h3 className="text-sm font-semibold text-main flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          <span>Candidate Startups Pending Eligibility Review ({reviewQueue.length})</span>
        </h3>
        {reviewQueue.length === 0 ? (
          <p className="text-xs text-muted">No candidate startups awaiting review.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {reviewQueue.slice(0, 15).map(comp => (
              <div
                key={comp.id}
                className="p-2.5 rounded-lg bg-background border border-subtle flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-main">{comp.name}</p>
                  <p className="text-[11px] text-muted">
                    {[comp.city, comp.state].filter(Boolean).join(', ') || 'India'} • {comp.source_notes || comp.verification_status}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleReview(comp.id, 'verified_official_startup')}
                    className="px-2.5 py-1 rounded bg-[#0F766E] text-white text-[11px] font-medium cursor-pointer"
                  >
                    Approve Startup
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(comp.id, 'not_eligible_general_employer')}
                    className="px-2.5 py-1 rounded bg-rose-600/10 text-rose-600 border border-rose-500/25 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3 h-3" /> Exclude
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
