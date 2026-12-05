'use client'

import { useState } from 'react'
import Link from 'next/link'
import { JobListItem } from '@/types'
import { formatSalary, formatExperience } from '@/lib/utils'
import { getCompanyBrandTheme } from '@/lib/branding'
import { AuthService } from '@/services/auth-service'
import { VerificationBadge } from '@/components/jobs/VerificationBadge'
import { LiveApplyButton } from '@/components/jobs/LiveApplyButton'
import { 
  Building2, 
  MapPin, 
  Clock, 
  Bookmark, 
  GraduationCap
} from 'lucide-react'

interface CompactJobRowProps {
  job: JobListItem
  isSavedInitial?: boolean
  onSaveToggle?: (jobId: string, saved: boolean) => void
}

export default function CompactJobRow({ job, isSavedInitial = false, onSaveToggle }: CompactJobRowProps) {
  const [isSaved, setIsSaved] = useState(isSavedInitial)
  const [saving, setSaving] = useState(false)
  
  const isFresher = job.fresher_eligible || job.experience_min === 0
  const brand = getCompanyBrandTheme(job.company)

  const handleSaveToggle = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const user = AuthService.getUser()
    if (!user) {
      window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname)
      return
    }

    try {
      setSaving(true)
      if (isSaved) {
        await AuthService.unsaveJob(job.id)
        setIsSaved(false)
        onSaveToggle?.(job.id, false)
      } else {
        await AuthService.saveJob(job.id)
        setIsSaved(true)
        onSaveToggle?.(job.id, true)
      }
    } catch (err) {
      console.error('Failed to toggle save:', err)
    } finally {
      setSaving(false)
    }
  }

  // Two letter monogram for fallback logo
  const monogram = (job.company?.name || 'CO').slice(0, 2).toUpperCase()
  const fallbackUrl = job.careers_url || job.company?.careers_url || job.company?.website_url

  return (
    <div 
      className="compact-job-row group p-3 sm:p-3.5 mb-2 rounded-xl transition-all duration-200"
      style={{
        borderLeft: `3.5px solid ${brand.accentColor}`,
        ...(brand.cssVars as React.CSSProperties)
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left Section: Logo & Titles */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Company Logo or Monogram */}
          <Link 
            href={`/companies/${job.company?.slug || ''}`}
            className="flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center font-extrabold text-xs sm:text-sm text-main border transition-all shadow-sm overflow-hidden"
            style={{
              backgroundColor: brand.surfaceTint,
              borderColor: `${brand.accentColor}30`,
              color: brand.primaryColor === '#121212' ? 'inherit' : brand.accentColor
            }}
            title={job.company?.name}
          >
            {job.company?.logo_url ? (
              <img 
                src={job.company.logo_url} 
                alt={job.company.name} 
                className="w-full h-full object-contain p-1"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <span>{monogram}</span>
            )}
          </Link>

          {/* Job Details */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href={`/jobs/${job.id}`}
                className="font-semibold text-sm sm:text-base text-main hover:text-startup-purple transition-colors truncate"
              >
                {job.title}
              </Link>

              {/* Status and Badges */}
              {isFresher && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  <GraduationCap className="w-3 h-3" />
                  <span>Fresher Eligible (0–1 yr)</span>
                </span>
              )}

              <VerificationBadge 
                status={job.verification_status} 
                lastVerified={job.last_verified_at || job.last_successful_verification}
                compact={true}
              />
            </div>

            {/* Meta Row: Company name, Role category, Location, Exp */}
            <div className="flex flex-wrap items-center gap-y-1 gap-x-2 text-xs text-muted mt-1">
              <Link 
                href={`/companies/${job.company?.slug || ''}`}
                className="font-medium text-main hover:underline flex items-center gap-1"
              >
                <Building2 className="w-3 h-3 text-dim" />
                {job.company?.name}
              </Link>

              <span className="text-dim">•</span>

              <span className="flex items-center gap-1 text-dim">
                <MapPin className="w-3 h-3 text-startup-coral" />
                {job.location_text || job.city || job.company?.city || 'India'}
              </span>

              <span className="text-dim">•</span>

              <span className="flex items-center gap-1 text-dim">
                <Clock className="w-3 h-3 text-startup-orange" />
                {formatExperience(job.experience_min, job.experience_max, job.fresher_eligible)}
              </span>

              {job.employment_type && (
                <>
                  <span className="text-dim">•</span>
                  <span className="capitalize text-dim">{job.employment_type}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Section: Salary, Chips & Action Buttons */}
        <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-subtle sm:border-none">
          {/* Salary info */}
          <div className="text-left sm:text-right">
            {job.salary_min ? (
              <div className="text-xs sm:text-sm font-semibold text-startup-emerald">
                {formatSalary(job.salary_min, job.salary_max, job.salary_currency || 'INR', job.salary_period || 'annual')}
              </div>
            ) : (
              <div className="text-[11px] text-dim">
                Competitive Standard
              </div>
            )}
            <div className="text-[10px] text-dim capitalize">
              {job.work_mode || 'Onsite'}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            {/* Bookmark button */}
            <button
              onClick={handleSaveToggle}
              disabled={saving}
              className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                isSaved 
                  ? 'bg-startup-purple/20 text-startup-purple border-startup-purple/40' 
                  : 'bg-secondary text-muted hover:text-main border-subtle hover:border-hover'
              }`}
              title={isSaved ? "Saved Job" : "Save this job"}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-startup-purple' : ''}`} />
            </button>

            <Link
              href={`/jobs/${job.id}`}
              className="px-2.5 py-1.5 rounded-lg border border-subtle text-xs font-semibold text-muted hover:text-main hover:bg-secondary transition-colors"
            >
              View Details
            </Link>

            {/* Live Apply Button */}
            <LiveApplyButton
              jobId={job.id}
              jobTitle={job.title}
              companyName={job.company?.name || 'Company'}
              verificationStatus={job.verification_status}
              applicationUrl={job.application_url}
              variant="card"
            />
          </div>
        </div>
      </div>

      {/* Skills pills row if available */}
      {job.required_skills && job.required_skills.length > 0 && (
        <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-subtle text-[11px] overflow-hidden">
          <span className="text-[10px] text-dim flex-shrink-0">Key Skills:</span>
          <div className="flex items-center gap-1 flex-wrap">
            {job.required_skills.slice(0, 4).map(skill => (
              <span
                key={skill}
                className="px-1.5 py-0.5 rounded text-[10px] bg-secondary text-muted border border-subtle hover:border-startup-purple/30 transition-colors"
              >
                {skill}
              </span>
            ))}
            {job.required_skills.length > 4 && (
              <span className="text-[10px] text-dim">
                +{job.required_skills.length - 4} more
              </span>
            )}
          </div>
        </div>
      )}

    </div>
  )
}
