'use client'

import { useEffect, useState } from 'react'
import { AdminService } from '@/services/admin-service'
import { Building2, RefreshCw, Sparkles, CheckCircle2 } from 'lucide-react'

export default function CompanyLocationMonitor({ adminKey }: { adminKey: string }) {
  const [data, setData] = useState<any>(null)
  const [stateFilter, setStateFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const load = async () => {
    try {
      const res = await AdminService.getCompanyLocationsMonitor(adminKey)
      setData(res)
    } catch {}
  }

  useEffect(() => {
    load()
  }, [adminKey])

  const handleSync = async () => {
    setSyncing(true)
    setMsg(null)
    try {
      const res = await AdminService.syncCompanyLocations(adminKey)
      setMsg(`Synced ${res.total_companies} companies: ${res.verified_headquarters} verified HQ, ${res.branches_discovered} new branches.`)
      await load()
    } finally {
      setSyncing(false)
    }
  }

  const handleGenerateAssets = async () => {
    setGenerating(true)
    setMsg(null)
    try {
      const res = await AdminService.generateCompanyAssets(adminKey)
      setMsg(`Generated ${res.illustrations_generated} unique cartoon illustrations and populated ${res.logos_populated} official logos.`)
    } finally {
      setGenerating(false)
    }
  }

  const handleVerify = async (officeId: string) => {
    await AdminService.verifyCompanyOffice(officeId, adminKey)
    await load()
  }

  const offices = (data?.offices || []).filter((o: any) => {
    if (stateFilter && o.state !== stateFilter) return false
    if (statusFilter && o.verification_status !== statusFilter) return false
    return true
  })

  return (
    <div className="glass-panel p-5 rounded-xl border border-subtle space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-main font-heading flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-500" />
            <span>India Company Location Monitor & Brand Studio</span>
          </h2>
          <p className="text-xs text-muted">
            {data
              ? `${data.total_companies} companies • ${data.verified_headquarters} verified HQ • ${data.multiple_offices_companies} multi-office • ${data.awaiting_verification} awaiting verification • ${data.geocoding_failures} geocoding failures`
              : 'Loading company office records...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleSync} disabled={syncing} className="btn-secondary h-8 px-3 text-xs font-semibold flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Company Locations'}</span>
          </button>
          <button onClick={handleGenerateAssets} disabled={generating} className="btn-primary h-8 px-3 text-xs font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{generating ? 'Generating...' : 'Regenerate Illustrations'}</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">
          {msg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select value={stateFilter} onChange={e => setStateFilter(e.target.value)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
          <option value="">All States</option>
          {(data?.offices_by_state || []).map((s: any) => (
            <option key={s.state} value={s.state}>{s.state} ({s.count})</option>
          ))}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
          <option value="">All Verification Statuses</option>
          <option value="verified">Verified</option>
          <option value="pending_verification">Pending Verification</option>
        </select>
      </div>

      <div className="overflow-x-auto max-h-72 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-subtle text-[11px] text-muted">
              <th className="py-2 pr-3">Company</th>
              <th className="py-2 px-2">Office Type</th>
              <th className="py-2 px-2">City</th>
              <th className="py-2 px-2">State</th>
              <th className="py-2 px-2">Status</th>
              <th className="py-2 pl-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {offices.map((o: any) => (
              <tr key={o.id} className="hover:bg-secondary/30">
                <td className="py-2 pr-3 font-semibold text-main">{o.company_name}</td>
                <td className="py-2 px-2 capitalize text-muted">{o.office_type}</td>
                <td className="py-2 px-2 text-main">{o.city || '—'}</td>
                <td className="py-2 px-2 text-muted">{o.state || '—'}</td>
                <td className="py-2 px-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    o.verification_status === 'verified' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                  }`}>
                    {o.verification_status}
                  </span>
                </td>
                <td className="py-2 pl-2 text-right">
                  {o.verification_status !== 'verified' && (
                    <button
                      onClick={() => handleVerify(o.id)}
                      className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Verify</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
