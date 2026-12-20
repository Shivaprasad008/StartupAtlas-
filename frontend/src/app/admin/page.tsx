'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { AdminService } from '@/services/admin-service'
import PanIndiaCoverageMonitor from '@/components/admin/PanIndiaCoverageMonitor'
import CompanyLocationMonitor from '@/components/admin/CompanyLocationMonitor'
import HiringFeedAdminPanel from '@/components/admin/HiringFeedAdminPanel'
import AdminApplicationStatusPanel from '@/components/admin/AdminApplicationStatusPanel'
import AdminSourceRegistryPanel from '@/components/admin/AdminSourceRegistryPanel'
import { 
  ShieldCheck, 
  Upload, 
  RefreshCw, 
  Database, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Lock, 
  Download, 
  AlertTriangle, 
  Globe, 
  ExternalLink,
  RotateCw
} from 'lucide-react'

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState('startupatlas-admin-secret-2026')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  
  // CSV Import State
  const [importType, setImportType] = useState<'companies' | 'jobs'>('companies')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDryRun, setIsDryRun] = useState(true)
  const [importResult, setImportResult] = useState<any>(null)
  const [importing, setImporting] = useState(false)
  
  // Sync Runs & Telemetry State
  const [syncRuns, setSyncRuns] = useState<any[]>([])
  const [sources, setSources] = useState<any[]>([])
  const [brokenLinks, setBrokenLinks] = useState<any[]>([])
  const [summary, setSummary] = useState<any>(null)
  const [syncLoading, setSyncLoading] = useState(false)
  const [verifyingAll, setVerifyingAll] = useState(false)
  const [syncingAll, setSyncingAll] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [reverifyingJobId, setReverifyingJobId] = useState<string | null>(null)

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    if (adminKey.trim()) {
      setIsAuthenticated(true)
      loadAdminData(adminKey.trim())
    }
  }

  const loadAdminData = async (key: string) => {
    try {
      const [runs, srcs, broken, sum] = await Promise.allSettled([
        AdminService.getSyncRuns(key),
        AdminService.getSources(key),
        AdminService.getBrokenLinks(key),
        AdminService.getVerificationSummary(key)
      ])
      if (runs.status === 'fulfilled') setSyncRuns(runs.value)
      if (srcs.status === 'fulfilled') setSources(srcs.value)
      if (broken.status === 'fulfilled') setBrokenLinks(broken.value)
      if (sum.status === 'fulfilled') setSummary(sum.value)
    } catch (err) {
      console.error('Failed to load admin telemetry:', err)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0])
      setImportResult(null)
    }
  }

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      setStatusMsg('Please select a CSV file first.')
      return
    }

    setImporting(true)
    setStatusMsg('')
    try {
      let res: any
      if (importType === 'companies') {
        res = await AdminService.importCompaniesCsv(selectedFile, isDryRun, adminKey)
      } else {
        res = await AdminService.importJobsCsv(selectedFile, isDryRun, adminKey)
      }
      setImportResult(res)
      if (!isDryRun) {
        setStatusMsg('Import successfully applied to database!')
        loadAdminData(adminKey)
      }
    } catch (err: any) {
      setStatusMsg(`Error during import: ${err.message}`)
    } finally {
      setImporting(false)
    }
  }

  const handleTriggerSyncAll = async () => {
    setSyncingAll(true)
    setStatusMsg('')
    try {
      const res = await AdminService.syncAllCompanies(adminKey)
      setStatusMsg(`ATS Synchronization completed! Synced ${res.total_companies_synced} companies.`)
      await loadAdminData(adminKey)
    } catch (err: any) {
      setStatusMsg(`Sync error: ${err.message}`)
    } finally {
      setSyncingAll(false)
    }
  }

  const handleTriggerVerifyAll = async () => {
    setVerifyingAll(true)
    setStatusMsg('')
    try {
      const res = await AdminService.verifyAllJobs(adminKey)
      setStatusMsg(`Verification complete! Checked ${res.total_checked} jobs (${res.verified_open} live, ${res.link_errors} broken links).`)
      await loadAdminData(adminKey)
    } catch (err: any) {
      setStatusMsg(`Verification error: ${err.message}`)
    } finally {
      setVerifyingAll(false)
    }
  }

  const handleReverifyJob = async (jobId: string) => {
    setReverifyingJobId(jobId)
    try {
      const res = await AdminService.verifyJob(jobId, adminKey)
      setStatusMsg(`Job verified! New status: ${res.verification_status} (HTTP ${res.http_status || 'N/A'})`)
      await loadAdminData(adminKey)
    } catch (err: any) {
      setStatusMsg(`Job verify error: ${err.message}`)
    } finally {
      setReverifyingJobId(null)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <div className="glass-panel p-8 rounded-2xl shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-charcoal dark:text-white mb-2">Admin Portal Authentication</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-6">
            Enter your secure administrator secret key to manage database records and verified ingestion feeds.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Secret Key</label>
              <input
                type="password"
                value={adminKey}
                onChange={e => setAdminKey(e.target.value)}
                placeholder="Enter secret key..."
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-charcoal dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30"
              />
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">Default key: startupatlas-admin-secret-2026</p>
            </div>
            <button type="submit" className="btn-primary w-full text-xs py-2.5 flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Authenticate & Access Admin</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              Live Verification & Operations Engine
            </span>
            <span className="text-xs text-slate-400">â€¢ Authenticated</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal dark:text-white tracking-tight">Admin & Source Registry</h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Verify official company career feeds, monitor destination link health, recheck broken pages, and export clean listings.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/users"
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>User Registrations</span>
          </Link>
          <a
            href={AdminService.getExportCsvUrl(adminKey)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-secondary border border-subtle text-main hover:bg-surface transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export Verified CSV</span>
          </a>
          <button
            onClick={() => setIsAuthenticated(false)}
            className="text-xs font-semibold px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Verification Executive Health Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="glass-panel p-4 rounded-xl border border-subtle">
          <span className="text-[11px] text-muted block mb-1">Total Positions Tracked</span>
          <span className="text-2xl font-black text-main">{summary?.total_jobs ?? '...'}</span>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
          <span className="text-[11px] text-emerald-400 block mb-1">âœ… Verified Live & Open</span>
          <span className="text-2xl font-black text-emerald-400">{summary?.verified_open ?? '...'}</span>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-rose-500/30 bg-rose-500/5">
          <span className="text-[11px] text-rose-400 block mb-1">âŒ Broken Links (404/410)</span>
          <span className="text-2xl font-black text-rose-400">{summary?.link_errors ?? '...'}</span>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-amber-500/30 bg-amber-500/5">
          <span className="text-[11px] text-amber-400 block mb-1">âš ï¸ Needs Reverification</span>
          <span className="text-2xl font-black text-amber-400">{summary?.needs_reverification ?? '...'}</span>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-slate-500/30 bg-slate-500/5 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-slate-400 block mb-1">â›” Closed / Redirected</span>
          <span className="text-2xl font-black text-slate-300">{summary?.closed ?? '...'}</span>
        </div>
      </div>

      <PanIndiaCoverageMonitor adminKey={adminKey} />

      <CompanyLocationMonitor adminKey={adminKey} />

      {/* Operations Quick Action Bar */}
      <div className="glass-panel p-4 rounded-xl border border-subtle flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xs font-bold text-main uppercase tracking-wider">
            Continuous Verification & Discovery Engine
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Prefer fewer verified jobs over hundreds of broken links. Run pipeline jobs on demand.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleTriggerSyncAll}
            disabled={syncingAll}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Syncing Feeds...' : 'Sync All ATS Feeds'}</span>
          </button>

          <button
            onClick={handleTriggerVerifyAll}
            disabled={verifyingAll}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#2563EB]/20 text-indigo-300 border border-[#2563EB]/30 hover:bg-[#2563EB]/30 transition-all flex items-center gap-2"
          >
            <RotateCw className={`w-3.5 h-3.5 ${verifyingAll ? 'animate-spin' : ''}`} />
            <span>{verifyingAll ? 'Verifying URLs...' : 'Re-verify All Links'}</span>
          </button>
        </div>
      </div>

      {/* Flagged Broken Links Table (Apply Disabled) */}
      <div className="glass-panel p-6 rounded-2xl border border-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-main flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Detected Broken Links & Flagged Listings ({brokenLinks.length})</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Direct Apply is automatically disabled for these listings to prevent candidate drop-offs.
            </p>
          </div>
        </div>

        {brokenLinks.length === 0 ? (
          <div className="p-6 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-center text-xs text-emerald-400">
            âœ… No broken links currently flagged! All application links have passed verification.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-subtle">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary text-muted font-semibold border-b border-subtle">
                <tr>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3">Role Title</th>
                  <th className="py-2.5 px-3">Destination URL & Error</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Official Careers Fallback</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {brokenLinks.map((item: any) => (
                  <tr key={item.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-main">
                      {item.company_name}
                    </td>
                    <td className="py-2.5 px-3 text-muted font-medium">
                      {item.title}
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate">
                      <span className="text-muted block truncate" title={item.application_url}>
                        {item.application_url}
                      </span>
                      <span className="text-[10px] text-rose-400">
                        {item.verification_error_details || 'HTTP 404 Not Found'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                        {item.verification_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {item.fallback_careers_url ? (
                        <a
                          href={item.fallback_careers_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:underline flex items-center gap-1 text-[11px]"
                        >
                          <Globe className="w-3 h-3" />
                          <span className="truncate max-w-[120px]">{item.fallback_careers_url}</span>
                        </a>
                      ) : (
                        <span className="text-muted text-[11px]">None registered</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleReverifyJob(item.id)}
                        disabled={reverifyingJobId === item.id}
                        className="px-2.5 py-1 rounded bg-secondary hover:bg-surface text-main border border-subtle text-[10px] transition-colors"
                      >
                        {reverifyingJobId === item.id ? 'Checking...' : 'Reverify'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Grid: CSV Importer & ATS Sync Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* CSV Import Wizard */}
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-charcoal dark:text-white">
              CSV Batch Ingestion Wizard
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-5">
            Upload verified company profiles or active job openings. Use Dry Run to preview rows and inspect errors before committing.
          </p>

          <form onSubmit={handleImportSubmit} className="space-y-4">
            {/* Type selector */}
            <div className="flex items-center gap-4 bg-slate-100 dark:bg-white/5 p-2 rounded-xl">
              <label className="flex-1 flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer py-1.5 px-3 rounded-lg transition-colors has-[:checked]:bg-white dark:has-[:checked]:bg-white/10 has-[:checked]:shadow-sm">
                <input
                  type="radio"
                  name="importType"
                  checked={importType === 'companies'}
                  onChange={() => { setImportType('companies'); setImportResult(null) }}
                  className="sr-only"
                />
                <Database className="w-3.5 h-3.5 text-purple-500" />
                <span>Companies CSV</span>
              </label>
              <label className="flex-1 flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer py-1.5 px-3 rounded-lg transition-colors has-[:checked]:bg-white dark:has-[:checked]:bg-white/10 has-[:checked]:shadow-sm">
                <input
                  type="radio"
                  name="importType"
                  checked={importType === 'jobs'}
                  onChange={() => { setImportType('jobs'); setImportResult(null) }}
                  className="sr-only"
                />
                <FileText className="w-3.5 h-3.5 text-teal-500" />
                <span>Jobs CSV</span>
              </label>
            </div>

            {/* File Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Select CSV Spreadsheet</label>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-purple-500/10 file:text-purple-600 dark:file:text-purple-400 hover:file:bg-purple-500/20 cursor-pointer"
              />
            </div>

            {/* Dry Run Checkbox */}
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <input
                type="checkbox"
                id="dryRun"
                checked={isDryRun}
                onChange={e => setIsDryRun(e.target.checked)}
                className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
              />
              <label htmlFor="dryRun" className="text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                Dry Run Mode (Validate syntax & schema without modifying database)
              </label>
            </div>

            <button
              type="submit"
              disabled={importing || !selectedFile}
              className="btn-primary text-xs py-2.5 w-full flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {importing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing CSV Data...</span>
                </>
              ) : isDryRun ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Run Validation Preview</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Execute Real Database Import</span>
                </>
              )}
            </button>
          </form>

          {/* Import Results Box */}
          {importResult && (
            <div className="mt-5 p-4 rounded-xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-charcoal dark:text-white">Validation Output:</p>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">Status: Ready</span>
              </div>
              <pre className="text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto p-3 rounded-lg bg-white dark:bg-white/5 font-mono border border-slate-200 dark:border-white/5 max-h-56">
                {JSON.stringify(importResult, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* ATS Data Sources & Synchronization */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-500 flex items-center justify-center">
                <RefreshCw className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-charcoal dark:text-white">
                Data Source Registry & Connectors
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-5">
              Configured ATS APIs (Greenhouse, Lever, Ashby, Freshteam) and verified portals.
            </p>

            <div className="space-y-3">
              {sources.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-xs text-slate-500">
                  No active ingestion feeds configured.
                </div>
              ) : (
                sources.map(src => (
                  <div
                    key={src.id}
                    className="p-3.5 rounded-xl bg-white/70 dark:bg-white/5 border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs shadow-sm"
                  >
                    <div>
                      <p className="font-bold text-charcoal dark:text-white">{src.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Type: <span className="capitalize font-medium">{src.source_type}</span> â€¢ Health:{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{src.source_health || 'healthy'}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => AdminService.triggerSync(src.id, adminKey)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-charcoal dark:text-white font-medium text-[11px] transition-colors flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sync</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-purple-500" />
              <span>Recent Ingestion Pipeline Runs</span>
            </h3>
            {syncRuns.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 italic">No recent sync runs logged in database.</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {syncRuns.slice(0, 5).map(run => (
                  <div key={run.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-[11px] flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-charcoal dark:text-slate-200">{run.source_name}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold capitalize flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {run.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <HiringFeedAdminPanel adminKey={adminKey} />
      </div>

      <div className="mt-8">
        <AdminApplicationStatusPanel adminKey={adminKey} />
      </div>

      <div className="mt-8">
        <AdminSourceRegistryPanel adminKey={adminKey} />
      </div>
    </div>
  )
}
