'use client'

import React, { useState } from 'react'
import { ExternalLink, AlertTriangle, Globe, Flag, Check, Loader2 } from 'lucide-react'
import { JobService } from '@/services/job-service'
import { safeUrl } from '@/lib/utils'

interface LiveApplyButtonProps {
  jobId: string
  jobTitle: string
  companyName: string
  verificationStatus?: string | null
  applicationUrl?: string | null
  fallbackCareersUrl?: string | null
  variant?: 'card' | 'detail'
}

export function LiveApplyButton({
  jobId,
  jobTitle,
  companyName,
  verificationStatus,
  applicationUrl,
  fallbackCareersUrl,
  variant = 'card'
}: LiveApplyButtonProps) {
  const [checking, setChecking] = useState(false)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [activeFallbackUrl, setActiveFallbackUrl] = useState<string | null>(fallbackCareersUrl || null)
  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)

  const isKnownBroken = verificationStatus === 'Link Error' || verificationStatus === 'Closed'

  const handleApplyClick = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    // If already known as broken or closed
    if (isKnownBroken) {
      setErrorNotice('Application link needs verification. Destination page is currently unavailable (404).')
      return
    }

    // Call live application gate to double-check destination
    try {
      setChecking(true)
      const res = await JobService.checkApply(jobId)

      if (res.can_apply && res.application_url) {
        window.open(safeUrl(res.application_url), '_blank', 'noopener,noreferrer')
      } else {
        setErrorNotice(res.reason || 'Application link needs verification. We protect applicants by not redirecting to unavailable URLs.')
        if (res.fallback_careers_url) {
          setActiveFallbackUrl(res.fallback_careers_url)
        }
      }
    } catch {
      // In case backend gate had network issue, fall back to stored URL only if verified
      if (verificationStatus === 'Verified Open' && applicationUrl) {
        window.open(safeUrl(applicationUrl), '_blank', 'noopener,noreferrer')
      } else {
        setErrorNotice('Application link is undergoing verification. Please check the official company careers portal.')
      }
    } finally {
      setChecking(false)
    }
  }

  const handleReport = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      setReporting(true)
      await JobService.reportBrokenLink(jobId, 'Candidate reported broken link from UI')
      setReported(true)
    } catch (err) {
      console.error('Failed to report broken link:', err)
    } finally {
      setReporting(false)
    }
  }

  if (variant === 'card') {
    if (isKnownBroken || !applicationUrl) {
      return (
        <button
          disabled
          title="Individual job application URL is currently unavailable."
          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500/10 text-rose-400/90 border border-rose-500/20 cursor-not-allowed"
        >
          Application Unavailable
        </button>
      )
    }

    return (
      <button
        onClick={handleApplyClick}
        disabled={checking}
        className="btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5"
      >
        {checking ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Verifying...</span>
          </>
        ) : (
          <>
            <span>Apply on Company Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </>
        )}
      </button>
    )
  }

  // Variant === 'detail'
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {isKnownBroken ? (
          <div className="flex items-center gap-2">
            <button
              disabled
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20 cursor-not-allowed flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Application Link Unavailable</span>
            </button>
            {activeFallbackUrl && (
              <a
                href={safeUrl(activeFallbackUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs px-4 py-2 flex items-center gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8]"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Visit Official Careers Portal</span>
              </a>
            )}
          </div>
        ) : (
          <button
            onClick={handleApplyClick}
            disabled={checking}
            className="btn-primary text-xs px-5 py-2.5 flex items-center gap-2 shadow-lg shadow-indigo-500/20"
          >
            {checking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Link Freshness...</span>
              </>
            ) : (
              <>
                <span>Apply on Company Site</span>
                <ExternalLink className="w-4 h-4" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Warning Box if Link is broken or unverified */}
      {(errorNotice || isKnownBroken) && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-950 dark:text-white">
                Application link needs verification
              </p>
              <p className="text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                {errorNotice || 'The direct application link for this role returned an error (such as 404 Not Found). To protect candidates from dead ends, direct apply is temporarily paused.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-amber-500/20">
            {activeFallbackUrl && (
              <a
                href={safeUrl(activeFallbackUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-300 underline flex items-center gap-1"
              >
                <Globe className="w-3.5 h-3.5 text-amber-500" />
                <span>Check {companyName}&apos;s Official Careers Portal</span>
              </a>
            )}

            <button
              onClick={handleReport}
              disabled={reporting || reported}
              className="text-[11px] text-muted hover:text-main flex items-center gap-1 ml-auto"
            >
              {reported ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Reported to admin</span>
                </>
              ) : reporting ? (
                <span>Logging...</span>
              ) : (
                <>
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report Broken Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
