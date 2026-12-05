'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import EmptyState from '@/components/ui/EmptyState'
import { JobService } from '@/services/job-service'
import { AuthService } from '@/services/auth-service'
import { JobDetail } from '@/types'
import { formatSalary, formatExperience } from '@/lib/utils'
import { getCompanyBrandTheme } from '@/lib/branding'
import { VerificationBadge } from '@/components/jobs/VerificationBadge'
import { LiveApplyButton } from '@/components/jobs/LiveApplyButton'
import { 
  Building2, 
  MapPin, 
  Clock, 
  Bookmark, 
  GraduationCap, 
  ArrowLeft, 
  ShieldCheck, 
  Share2,
  FileCheck2,
  Globe
} from 'lucide-react'

export default function JobDetailPage() {
  const params = useParams()
  const id = params?.id as string

  const [job, setJob] = useState<JobDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSaved, setIsSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!id) return

    async function loadJob() {
      try {
        const data = await JobService.getJobById(id)
        setJob(data)

        // Check if user has saved this job
        const user = AuthService.getUser()
        if (user) {
          try {
            const savedList = await AuthService.getSavedJobs()
            setIsSaved(savedList.some(s => s.job_id === id))
          } catch {
            // Ignore if saved jobs fetch fails
          }
        }
      } catch (err) {
        console.error('Failed to load job details:', err)
      } finally {
        setLoading(false)
      }
    }
    loadJob()
  }, [id])

  const handleSaveToggle = async () => {
    const user = AuthService.getUser()
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`
      return
    }

    try {
      setSaving(true)
      if (isSaved) {
        await AuthService.unsaveJob(id)
        setIsSaved(false)
      } else {
        await AuthService.saveJob(id)
        setIsSaved(true)
      }
    } catch (err) {
      console.error('Failed to toggle save:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleShare = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading verified job opening...</p>
      </div>
    )
  }

  if (!job) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="Job Posting Not Found"
          description="This opening may have closed or expired upon verification."
          actionLabel="Browse Verified Openings"
          actionHref="/jobs"
        />
      </div>
    )
  }

  const brand = getCompanyBrandTheme(job.company)
  const isFresher = job.fresher_eligible || job.experience_min === 0
  const monogram = (job.company?.name || 'CO').slice(0, 2).toUpperCase()
  const fallbackCareersUrl = job.careers_url || job.company?.careers_url || job.company?.website_url

  return (
    <div 
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
      style={brand.cssVars as React.CSSProperties}
    >
      <Link 
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-main transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to All Jobs</span>
      </Link>

      {/* Main Job Banner */}
      <div 
        className="glass-panel p-6 sm:p-8 rounded-2xl relative overflow-hidden border border-subtle"
        style={{ 
          borderTop: `4px solid ${brand.accentColor}`,
          background: `linear-gradient(180deg, ${brand.surfaceTint} 0%, var(--card) 100%)`
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <Link 
              href={`/companies/${job.company?.slug || ''}`}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-lg border shadow-lg flex-shrink-0 overflow-hidden"
              style={{
                backgroundColor: brand.surfaceTint,
                borderColor: `${brand.accentColor}40`,
                color: brand.primaryColor === '#121212' ? '#D4AF37' : brand.primaryColor
              }}
            >
              {job.company?.logo_url ? (
                <img 
                  src={job.company.logo_url} 
                  alt={job.company.name} 
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <span>{monogram}</span>
              )}
            </Link>

            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-main tracking-tight">{job.title}</h1>
                {isFresher && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <GraduationCap className="w-3 h-3" />
                    Fresher Eligible
                  </span>
                )}
                <VerificationBadge 
                  status={job.verification_status} 
                  lastVerified={job.last_verified_at || job.last_successful_verification} 
                />
              </div>

              <div className="flex flex-wrap items-center gap-y-1 gap-x-2 text-xs text-muted">
                <Link 
                  href={`/companies/${job.company?.slug || ''}`}
                  className="font-semibold text-main hover:underline flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5 text-dim" />
                  {job.company?.name}
                </Link>

                <span className="text-dim">•</span>

                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-startup-coral" />
                  {job.location_text || job.city || job.company?.city || 'India'}
                </span>

                <span className="text-dim">•</span>

                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-startup-orange" />
                  {formatExperience(job.experience_min, job.experience_max, job.fresher_eligible)}
                </span>
              </div>

              {/* Meta badges */}
              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-subtle text-xs">
                {job.salary_min && (
                  <span className="font-bold text-startup-emerald">
                    💰 {formatSalary(job.salary_min, job.salary_max, job.salary_currency || 'INR', job.salary_period || 'annual')}
                  </span>
                )}
                {job.work_mode && (
                  <span className="px-2 py-0.5 rounded bg-secondary border border-subtle text-dim capitalize">
                    {job.work_mode}
                  </span>
                )}
                {job.employment_type && (
                  <span className="px-2 py-0.5 rounded bg-secondary border border-subtle text-dim capitalize">
                    {job.employment_type}
                  </span>
                )}
                {job.eligibility_label && (
                  <span className="px-2 py-0.5 rounded bg-startup-purple/10 border border-startup-purple/30 text-startup-purple font-medium text-[11px]">
                    {job.eligibility_label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:items-end gap-3 self-stretch sm:self-auto flex-shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="btn-secondary text-xs p-2"
                title="Share job link"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <button
                onClick={handleSaveToggle}
                disabled={saving}
                className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  isSaved 
                    ? 'bg-startup-purple/20 text-startup-purple border-startup-purple/40' 
                    : 'btn-secondary'
                }`}
                title={isSaved ? "Saved" : "Save this job"}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-startup-purple' : ''}`} />
              </button>
            </div>

            <LiveApplyButton
              jobId={job.id}
              jobTitle={job.title}
              companyName={job.company?.name || 'Company'}
              verificationStatus={job.verification_status}
              applicationUrl={job.application_url}
              fallbackCareersUrl={fallbackCareersUrl}
              variant="detail"
            />
          </div>
        </div>
      </div>

      {copied && (
        <div className="p-2.5 rounded-xl bg-startup-emerald/20 border border-startup-emerald/30 text-emerald-600 dark:text-emerald-400 text-xs text-center animate-fade-in font-medium">
          Job link copied to clipboard!
        </div>
      )}

      {/* Verified Eligibility & Requirements Card */}
      <div className="glass-panel p-5 rounded-2xl border border-subtle grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
        <div className="p-3 rounded-xl bg-secondary border border-subtle">
          <span className="text-muted block mb-1">Experience Required</span>
          <span className="font-semibold text-main">
            {formatExperience(job.experience_min, job.experience_max, job.fresher_eligible)}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-secondary border border-subtle">
          <span className="text-muted block mb-1">Education Requirements</span>
          <span className="font-semibold text-main">
            {job.education_requirements || 'Not specified'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-secondary border border-subtle">
          <span className="text-muted block mb-1">Work Authorization</span>
          <span className="font-semibold text-main">
            {job.work_authorization || 'Not specified (India standard)'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-secondary border border-subtle">
          <span className="text-muted block mb-1">Fresher Classification</span>
          <span className={`font-semibold ${isFresher ? 'text-emerald-600 dark:text-emerald-400' : 'text-main'}`}>
            {isFresher ? 'Eligible (0 Years Exp)' : (job.eligibility_label || 'Experienced Role')}
          </span>
        </div>
      </div>

      {/* Required Skills & Technologies */}
      {job.required_skills && job.required_skills.length > 0 && (
        <div className="glass-panel p-5 rounded-2xl border border-subtle">
          <h2 className="text-xs font-bold text-main uppercase tracking-wider mb-3">
            Required Skills & Tools
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {job.required_skills.map(skill => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-lg text-xs bg-secondary text-main border border-subtle font-medium"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Job Description & Details */}
      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-subtle space-y-6">
        <div>
          <h2 className="text-sm font-bold text-main uppercase tracking-wider mb-2">
            Role Overview
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed whitespace-pre-line">
            {job.description || 'Detailed job description is available on the official company careers portal.'}
          </p>
        </div>

        {job.responsibilities && (
          <div>
            <h2 className="text-sm font-bold text-main uppercase tracking-wider mb-2">
              Key Responsibilities
            </h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed whitespace-pre-line">
              {job.responsibilities}
            </p>
          </div>
        )}

        {job.required_qualifications && (
          <div>
            <h2 className="text-sm font-bold text-main uppercase tracking-wider mb-2">
              Required Qualifications
            </h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed whitespace-pre-line">
              {job.required_qualifications}
            </p>
          </div>
        )}

        {/* Verification Provenance Footer */}
        <div className="pt-6 border-t border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-dim">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>
              Verified Position via {job.source_platform || 'Official Career Portal'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {job.last_verified_at && (
              <span>Last verified: {new Date(job.last_verified_at).toLocaleDateString('en-IN')}</span>
            )}
            {fallbackCareersUrl && (
              <a 
                href={fallbackCareersUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-startup-purple hover:underline flex items-center gap-1 font-semibold"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Careers Portal ↗</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

