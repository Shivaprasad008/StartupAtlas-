'use client'

import { useEffect, useState } from 'react'
import { AdminService } from '@/services/admin-service'
import { RefreshCw, Upload, CheckCircle2, Building2 } from 'lucide-react'

export default function HiringFeedAdminPanel({ adminKey }: { adminKey: string }) {
  const [hiringSummary, setHiringSummary] = useState<any>(null)
  const [checking, setChecking] = useState(false)
  const [importing, setImporting] = useState(false)
  const [message, setMessage] = useState('')

  const loadSummary = () => {
    AdminService.getHiringSummary(adminKey)
      .then(setHiringSummary)
      .catch(() => {})
  }

  useEffect(() => {
    loadSummary()
  }, [adminKey])

  const handleHiringCheck = async () => {
    setChecking(true)
    setMessage('')
    try {
      const res = await AdminService.runHiringCheck(adminKey)
      setMessage(`Hiring check completed: ${res.available} Available, ${res.not_available} Not Available, ${res.verification_required} Verification Required.`)
      loadSummary()
    } catch (err: any) {
      setMessage(err.message || 'Hiring check failed.')
    } finally {
      setChecking(false)
    }
  }

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setMessage('')
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const records = Array.isArray(parsed) ? parsed : parsed.companies || parsed.records || []
      const res = await AdminService.importResearchFeed(records, adminKey)
      setMessage(
        `Imported ${res.imported_companies} new companies, updated ${res.updated_companies}, added ${res.imported_jobs} verified jobs.`
      )
      loadSummary()
    } catch (err: any) {
      setMessage(err.message || 'Could not import research JSON file.')
    } finally {
      setImporting(false)
      e.target.value = ''
    }
  }

  return (
    <div className="bg-surface rounded-2xl border border-subtle p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-main flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#2563EB]" />
            <span>Company Verification &amp; Consolidated Hiring Feed</span>
          </h3>
          <p className="text-xs text-muted">
            Admin-only: reconcile company hiring availability or import consolidated JSON research feeds (e.g. startupatlas_hiring_feed_2026-12-03.json).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleHiringCheck}
            disabled={checking}
            className="px-3 py-1.5 rounded-lg border border-subtle bg-background hover:bg-secondary text-xs font-semibold text-main inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>Run Hiring Check</span>
          </button>

          <label className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{importing ? 'Importing...' : 'Import Hiring Feed JSON'}</span>
            <input type="file" accept=".json" className="hidden" onChange={handleJsonUpload} disabled={importing} />
          </label>
        </div>
      </div>

      {hiringSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-main">{hiringSummary.total_companies}</p>
            <p className="text-[11px] text-muted">Total Companies</p>
          </div>
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-main">{hiringSummary.verified_companies}</p>
            <p className="text-[11px] text-muted">Verified Startups</p>
          </div>
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-emerald-600">{hiringSummary.available_companies}</p>
            <p className="text-[11px] text-muted">Available (Hiring)</p>
          </div>
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-main">{hiringSummary.not_available_companies}</p>
            <p className="text-[11px] text-muted">Not Available</p>
          </div>
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-amber-600">{hiringSummary.verification_required}</p>
            <p className="text-[11px] text-muted">Verify Required</p>
          </div>
          <div className="p-3 rounded-xl bg-background border border-subtle">
            <p className="text-base font-bold text-[#2563EB]">{hiringSummary.active_jobs}</p>
            <p className="text-[11px] text-muted">Active Jobs</p>
          </div>
        </div>
      )}

      {message && (
        <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{message}</span>
        </p>
      )}
    </div>
  )
}
