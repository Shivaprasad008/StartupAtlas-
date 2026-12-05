'use client'

import Link from 'next/link'
import { JobListItem } from '@/types'
import { FresherBadge, WorkModeBadge } from '@/components/ui/Badge'
import { formatSalary, formatExperience } from '@/lib/utils'
import { getCompanyBrandTheme } from '@/lib/branding'
import { VerificationBadge } from '@/components/jobs/VerificationBadge'
import { LiveApplyButton } from '@/components/jobs/LiveApplyButton'
import { MapPin, Building2, Clock } from 'lucide-react'

export default function JobCard({ job }: { job: JobListItem }) {
  const isFresher = job.fresher_eligible || job.experience_min === 0
  const brand = getCompanyBrandTheme(job.company)
  const monogram = (job.company?.name || 'CO').slice(0, 2).toUpperCase()

  return (
    <div 
      className="glass-card p-4 flex flex-col justify-between group relative overflow-hidden transition-all duration-200"
      style={{
        borderTop: `3px solid ${brand.accentColor}`,
        ...(brand.cssVars as React.CSSProperties)
      }}
    >
      <div>
        {/* Header: Logo, Title, Company Name & Status */}
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex items-start gap-3 min-w-0">
            {/* Company Logo or Monogram with Brand Tint */}
            <Link
              href={`/companies/${job.company?.slug || ''}`}
              className="w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center font-extrabold text-xs border overflow-hidden shadow-sm transition-transform group-hover:scale-105"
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

            <div className="min-w-0">
              <Link href={`/jobs/${job.id}`}>
                <h3 className="font-extrabold text-main text-base tracking-tight group-hover:text-startup-purple transition-colors cursor-pointer truncate">
                  {job.title}
                </h3>
              </Link>
              <div className="flex items-center gap-1.5 text-xs text-muted mt-0.5 flex-wrap">
                <Link
                  href={`/companies/${job.company.slug}`}
                  className="text-main font-semibold hover:underline transition-colors flex items-center gap-1"
                >
                  <span>{job.company.name}</span>
                  {brand.brandColorVerified && (
                    <span 
                      className="w-1.5 h-1.5 rounded-full inline-block"
                      style={{ backgroundColor: brand.accentColor }}
                      title={`Verified ${job.company.name} Brand Signature`}
                    />
                  )}
                </Link>
                <span className="text-dim">•</span>
                <span className="text-dim flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-startup-coral" />
                  {job.location_text || job.city || job.company.city || 'India'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {isFresher && <FresherBadge />}
            {/* Verification Status strictly emerald/mint or amber/red based on verification, independent of brand */}
            <VerificationBadge 
              status={job.verification_status} 
              lastVerified={job.last_verified_at || job.last_successful_verification} 
              compact={true} 
            />
          </div>
        </div>

        {/* Badges / Meta */}
        <div className="flex flex-wrap items-center gap-1.5 my-3">
          <WorkModeBadge mode={job.work_mode} />
          <span className="badge bg-secondary text-main border border-subtle text-xs">
            ⏳ {formatExperience(job.experience_min, job.experience_max, job.fresher_eligible)}
          </span>
          {job.employment_type && (
            <span className="badge bg-secondary text-dim border border-subtle text-xs capitalize">
              {job.employment_type}
            </span>
          )}
          {job.salary_min && (
            <span className="badge badge-indigo text-xs font-semibold">
              💰 {formatSalary(job.salary_min, job.salary_max, job.salary_currency || 'INR', job.salary_period || 'annual')}
            </span>
          )}
        </div>

        {/* Skills */}
        {job.required_skills && job.required_skills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mt-3 mb-4">
            {job.required_skills.slice(0, 5).map(skill => (
              <span
                key={skill}
                className="text-[11px] px-2 py-0.5 rounded bg-secondary border border-subtle text-muted"
              >
                {skill}
              </span>
            ))}
            {job.required_skills.length > 5 && (
              <span className="text-[10px] text-dim">+{job.required_skills.length - 5} more</span>
            )}
          </div>
        )}
      </div>

      {/* Footer / Apply */}
      <div className="pt-3.5 border-t border-subtle flex items-center justify-between text-xs">
        <div className="flex flex-col">
          <span className="text-dim">
            Source: <span className="text-muted capitalize">{job.source_platform || 'Official Careers'}</span>
          </span>
          {job.last_verified_at && (
            <span className="text-[10px] text-dim">
              Verified: {new Date(job.last_verified_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/jobs/${job.id}`}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-subtle text-muted hover:text-main hover:bg-secondary transition-colors"
          >
            View Details
          </Link>
          <LiveApplyButton
            jobId={job.id}
            jobTitle={job.title}
            companyName={job.company.name}
            verificationStatus={job.verification_status}
            applicationUrl={job.application_url}
            variant="card"
          />
        </div>
      </div>
    </div>
  )
}
