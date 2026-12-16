'use client'

import { useEffect, useMemo, useState } from 'react'
import { AdminService } from '@/services/admin-service'
import { RefreshCw, MapPin, AlertCircle, Download } from 'lucide-react'

const EXPORT_BUTTONS = [
  { key: 'company_directory', label: 'Company Directory CSV' },
  { key: 'company_offices', label: 'Offices CSV' },
  { key: 'company_gps', label: 'GPS Coordinates CSV' },
  { key: 'startup_jobs', label: 'Startup Jobs CSV' },
  { key: 'state_coverage', label: 'State Coverage CSV' },
  { key: 'data_quality_report', label: 'Data Quality CSV' },
]

interface CoverageRow {
  id: string
  state_name: string
  code: string
  region_type: string
  queries_completed: number
  queries_failed: number
  total_jobs_discovered: number
  live_jobs_verified: number
  fresher_jobs: number
  office_jobs: number
  companies_count: number
  last_successful_sync?: string | null
  sync_status: string
  error_details?: string | null
}

export default function PanIndiaCoverageMonitor({ adminKey }: { adminKey: string }) {
  const [data, setData] = useState<any>(null)
  const [filter, setFilter] = useState<'all' | 'with_jobs' | 'zero' | 'failed' | 'pending'>('all')
  const [syncingState, setSyncingState] = useState<string | null>(null)
  const [syncingAll, setSyncingAll] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const loadCoverage = async () => {
    try {
      const res = await AdminService.getCoverage(adminKey)
      setData(res)
    } catch {}
  }

  useEffect(() => {
    loadCoverage()
  }, [adminKey])

  const handleSyncState = async (stateName: string) => {
    setSyncingState(stateName)
    setMsg(null)
    try {
      const res = await AdminService.syncStateCoverage(stateName, adminKey)
      setMsg(`${stateName}: ${res.sync_status} (created ${res.created}, discovered ${res.discovered})${res.error ? ` — ${res.error}` : ''}`)
      await loadCoverage()
    } catch (err: any) {
      setMsg(err.message || `Failed to sync ${stateName}`)
    } finally {
      setSyncingState(null)
    }
  }

  const handleSyncAll = async () => {
    setSyncingAll(true)
    setMsg(null)
    try {
      const res = await AdminService.syncAllCoverage(adminKey)
      setMsg(`Pan-India Sync finished: ${res.locations_configured} locations, created ${res.created}, updated ${res.updated}.`)
      await loadCoverage()
    } catch (err: any) {
      setMsg(err.message || 'Pan-India sync failed.')
    } finally {
      setSyncingAll(false)
    }
  }

  const handleExportCsv = async (dataset: string) => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1'
      const res = await fetch(`${apiBase}/admin/pan-india/export/${dataset}`, {
        headers: { 'X-Admin-Key': adminKey },
      })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `india_${dataset}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      setMsg(err.message || `Failed to export ${dataset}`)
    }
  }

  const rows: CoverageRow[] = useMemo(() => {
    const items: CoverageRow[] = data?.items || []
    return items.filter(r => {
      if (filter === 'with_jobs') return r.live_jobs_verified > 0
      if (filter === 'zero') return r.sync_status === 'zero_results'
      if (filter === 'failed') return r.sync_status === 'failed'
      if (filter === 'pending') return r.sync_status === 'pending'
      return true
    })
  }, [data, filter])

  return (
    <div className="glass-panel p-5 rounded-xl border border-subtle space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-main font-heading flex items-center gap-2">
            <MapPin className="w-4 h-4 text-indigo-500" />
            <span>Pan-India Job Coverage Monitor (All 36 States & UTs)</span>
          </h2>
          <p className="text-xs text-muted">
            {data
              ? `${data.total_locations} locations • ${data.locations_with_jobs} with live jobs • ${data.zero_result_locations} zero-result • ${data.failed_locations} failed • ${data.pending_locations} pending`
              : 'Loading coverage...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={filter} onChange={e => setFilter(e.target.value as any)} className="h-8 px-2.5 rounded-lg bg-input border border-border text-xs text-main">
            <option value="all">All Locations (36)</option>
            <option value="with_jobs">Locations with Jobs</option>
            <option value="zero">Zero-Result Locations</option>
            <option value="failed">Sync Failures</option>
            <option value="pending">Pending Verification</option>
          </select>
          <button
            onClick={handleSyncAll}
            disabled={syncingAll}
            className="btn-primary h-8 px-3 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Syncing All 36...' : 'Sync All 36 Locations'}</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-main flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {EXPORT_BUTTONS.map(b => (
          <button
            key={b.key}
            type="button"
            onClick={() => handleExportCsv(b.key)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary hover:bg-secondary/80 border border-subtle text-[11px] font-medium text-main cursor-pointer"
          >
            <Download className="w-3 h-3 text-[#4F46E5]" />
            <span>{b.label}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-subtle text-[11px] text-muted">
              <th className="py-2 pr-3">Location</th>
              <th className="py-2 px-2">Discovered</th>
              <th className="py-2 px-2">Live Verified</th>
              <th className="py-2 px-2">Fresher</th>
              <th className="py-2 px-2">Office</th>
              <th className="py-2 px-2">Companies</th>
              <th className="py-2 px-2">Last Sync</th>
              <th className="py-2 px-2">Status</th>
              <th className="py-2 pl-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {rows.map(r => (
              <tr key={r.id} className="hover:bg-secondary/30">
                <td className="py-2 pr-3 font-semibold text-main">
                  {r.state_name} <span className="text-[10px] text-muted">({r.code})</span>
                </td>
                <td className="py-2 px-2 text-muted">{r.total_jobs_discovered}</td>
                <td className="py-2 px-2 font-bold text-main">{r.live_jobs_verified}</td>
                <td className="py-2 px-2 text-muted">{r.fresher_jobs}</td>
                <td className="py-2 px-2 text-muted">{r.office_jobs}</td>
                <td className="py-2 px-2 text-muted">{r.companies_count}</td>
                <td className="py-2 px-2 text-muted">
                  {r.last_successful_sync ? new Date(r.last_successful_sync).toLocaleDateString() : '—'}
                </td>
                <td className="py-2 px-2">
                  <span
                    title={r.error_details || undefined}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r.live_jobs_verified > 0
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : r.sync_status === 'failed'
                        ? 'bg-rose-500/15 text-rose-500'
                        : r.sync_status === 'zero_results'
                        ? 'bg-secondary text-muted'
                        : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {r.sync_status}
                  </span>
                </td>
                <td className="py-2 pl-2 text-right">
                  <button
                    onClick={() => handleSyncState(r.state_name)}
                    disabled={syncingState === r.state_name}
                    className="px-2 py-1 rounded bg-secondary hover:bg-secondary/80 text-[10px] font-semibold text-main"
                  >
                    {syncingState === r.state_name ? 'Syncing...' : 'Sync'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
