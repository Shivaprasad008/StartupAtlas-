'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import CompactJobRow from '@/components/jobs/CompactJobRow'
import EmptyState from '@/components/ui/EmptyState'
import CompanyLogo from '@/components/companies/CompanyLogo'
import { CompanyService } from '@/services/company-service'
import { safeUrl } from '@/lib/utils'
import { getCompanyBrandTheme, getDomainMeta } from '@/lib/branding'
import { CompanyDetail, JobListItem, RecruitmentContact } from '@/types'
import { 
  Building2, 
  MapPin, 
  Globe, 
  ExternalLink, 
  ShieldCheck, 
  Briefcase, 
  Mail, 
  Calendar, 
  Users, 
  Sparkles,
  ArrowLeft,
  Compass
} from 'lucide-react'

export default function CompanyProfilePage() {
  const params = useParams()
  const slug = params?.slug as string

  const [company, setCompany] = useState<CompanyDetail | null>(null)
  const [jobs, setJobs] = useState<JobListItem[]>([])
  const [contacts, setContacts] = useState<RecruitmentContact[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return

    async function loadProfile() {
      try {
        const [compData, jobsData, contactsData] = await Promise.allSettled([
          CompanyService.getCompanyBySlug(slug),
          CompanyService.getCompanyJobs(slug),
          CompanyService.getCompanyContacts(slug)
        ])

        if (compData.status === 'fulfilled') setCompany(compData.value)
        if (jobsData.status === 'fulfilled') setJobs(jobsData.value)
        if (contactsData.status === 'fulfilled') setContacts(contactsData.value)
      } catch (err) {
        console.error('Failed to load profile:', err)
      } finally {
        setLoading(false)
      }
    }
    loadProfile()
  }, [slug])

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-20 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading verified startup profile...</p>
      </div>
    )
  }

  if (!company) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <EmptyState
          title="Startup Not Found"
          description={`No startup directory profile exists with identifier: ${slug}`}
          actionLabel="Return to Directory"
          actionHref="/companies"
        />
      </div>
    )
  }

  const brand = getCompanyBrandTheme(company)
  const primaryIndustry = company.industries[0]?.name || 'Technology'
  const domain = getDomainMeta(company.industries[0]?.slug || company.industries[0]?.name)
  const monogram = company.name.slice(0, 2).toUpperCase()

  const mapSearchUrl = company.office_address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.name} ${company.office_address}`)}`
    : company.city
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.name} ${company.city} India`)}`
    : null

  return (
    <div 
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8"
      style={brand.cssVars as React.CSSProperties}
    >
      {/* Back Link */}
      <Link 
        href="/companies"
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-main transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Startup Directory</span>
      </Link>

      {/* Profile Header Hero with Brand Atlas Accent */}
      <div 
        className="glass-panel p-6 sm:p-8 rounded-2xl relative overflow-hidden border border-subtle"
        style={{ 
          borderTop: `4px solid ${brand.accentColor}`,
          background: `linear-gradient(180deg, ${brand.surfaceTint} 0%, var(--card) 100%)`
        }}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <CompanyLogo
              name={company.name}
              logoUrl={company.logo_url}
              accentColor={company.brand_primary_color || brand.accentColor}
              surfaceTint={brand.surfaceTint}
              sizeClass="w-16 h-16 sm:w-20 sm:h-20"
            />

            {/* Details */}
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight flex items-center gap-2">
                  <span>{company.name}</span>
                  {brand.brandColorVerified && (
                    <span 
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                      style={{
                        backgroundColor: brand.surfaceTint,
                        color: brand.primaryColor === '#121212' ? 'inherit' : brand.accentColor,
                        border: `1px solid ${brand.accentColor}30`
                      }}
                    >
                      Verified Brand
                    </span>
                  )}
                </h1>
                
                {company.verification_status === 'verified' && (
                  <span className="verified-platform-badge">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Startup
                  </span>
                )}

                {company.company_stage && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-secondary border border-subtle text-muted">
                    {company.company_stage} Stage
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-muted mt-2">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-startup-coral" />
                  <span>{company.city || 'India'}{company.state ? `, ${company.state}` : ''}</span>
                </span>

                {company.founded_year && (
                  <>
                    <span className="text-dim">•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-startup-orange" />
                      <span>Founded {company.founded_year}</span>
                    </span>
                  </>
                )}

                {company.founders && (
                  <>
                    <span className="text-dim">•</span>
                    <span className="text-xs text-muted">
                      Founders: <strong className="text-main">{company.founders}</strong>
                    </span>
                  </>
                )}

                {company.employee_range && (
                  <>
                    <span className="text-dim">•</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-startup-teal" />
                      <span>{company.employee_range} Team</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto">
            {company.website_url && (
              <a
                href={safeUrl(company.website_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs px-3.5 py-2 flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Website</span>
                <ExternalLink className="w-3 h-3 text-dim" />
              </a>
            )}

            {company.careers_url && (
              <a
                href={safeUrl(company.careers_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs px-4 py-2 flex items-center gap-1.5"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Careers Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Product & Available Verified Jobs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product & Services Section */}
          <div className="glass-panel p-5 sm:p-6 rounded-2xl border border-subtle">
            <h2 className="text-base font-bold text-main mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-startup-purple" />
              <span>Product & Core Innovation</span>
            </h2>

            {company.product_name && (
              <div className="text-xs font-semibold text-main mb-2">
                Flagship Product: <span className="text-startup-purple font-bold">{company.product_name}</span>
              </div>
            )}

            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              {company.product_description || company.description || company.short_description || 'Product intelligence not publicly summarized.'}
            </p>

            <div className="mt-4 pt-4 border-t border-subtle flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-dim">Core Domain:</span>
              <span className={`domain-chip ${domain.chipClass}`}>
                <span>{domain.icon}</span>
                <span>{primaryIndustry}</span>
              </span>
            </div>
          </div>

          {/* Company Locations Across India */}
          <div className="glass-panel p-5 sm:p-6 rounded-2xl border border-subtle space-y-4">
            <h2 className="text-base font-bold text-main flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-500" />
              <span>Company Locations Across India</span>
            </h2>
            {company.office_locations && company.office_locations.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {company.office_locations.map(loc => (
                  <div key={loc.id} className="p-3 rounded-xl bg-secondary/40 border border-subtle text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-main capitalize">
                        {loc.office_type === 'headquarters' ? 'Headquarters' : loc.office_type}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        loc.verification_status === 'verified' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                      }`}>
                        {loc.verification_status}
                      </span>
                    </div>
                    <div className="text-main font-semibold">
                      {loc.city || 'India'}{loc.state ? `, ${loc.state}` : ''}
                    </div>
                    {loc.address && <div className="text-[11px] text-muted">{loc.address}</div>}
                    {loc.latitude && loc.longitude && (
                      <div className="text-[10px] text-dim">
                        Coords: {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">
                Headquarters: {company.city || 'India'}{company.state ? `, ${company.state}` : ''}
              </p>
            )}
          </div>

          {/* Verified Jobs Listings */}
          <div id="jobs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-main flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-startup-emerald" />
                <span>Verified Open Positions ({jobs.length})</span>
              </h2>
              <div className="flex items-center gap-2 text-xs">
                {company.job_availability === 'AVAILABLE' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 font-semibold">
                    AVAILABLE
                  </span>
                ) : company.job_availability === 'NOT AVAILABLE' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary text-muted border border-subtle font-medium">
                    NOT AVAILABLE – No open positions currently.
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-medium">
                    VERIFICATION REQUIRED
                  </span>
                )}
                {company.dpiit_recognition_status && (
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-muted text-[10px]">
                    DPIIT: {company.dpiit_recognition_status}
                  </span>
                )}
              </div>
            </div>

            {jobs.length === 0 ? (
              <div className="glass-panel p-6 text-center text-muted text-xs rounded-xl border border-subtle">
                <p>No verified open positions currently found in this startup's career feed.</p>
                {company.careers_url && (
                  <a
                    href={safeUrl(company.careers_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-startup-purple hover:underline mt-2 font-medium"
                  >
                    <span>Check directly on official careers page</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {jobs.map(j => (
                  <CompactJobRow key={j.id} job={j} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Location, Public Contacts & Provenance */}
        <div className="space-y-5">
          {/* Office Address & Map Link */}
          <div className="glass-panel p-5 rounded-2xl border border-subtle">
            <h3 className="text-xs font-bold text-main uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-startup-coral" />
              <span>Office Location</span>
            </h3>
            <p className="text-xs text-muted leading-relaxed mb-3">
              {company.office_address || `${company.city || 'Headquarters'}, ${company.state || ''}, India`}
            </p>
            {mapSearchUrl && (
              <a
                href={mapSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs w-full justify-center flex items-center gap-1.5"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3 h-3 text-dim" />
              </a>
            )}

            <Link
              href={`/map?area=${encodeURIComponent(company.city || 'Bengaluru')}`}
              className="btn-primary text-xs w-full justify-center flex items-center gap-1.5 mt-2"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Explore {company.city || 'Regional'} Startups Map →</span>
            </Link>
          </div>

          {/* Public Recruitment Contacts */}
          <div className="glass-panel p-5 rounded-2xl border border-subtle">
            <h3 className="text-xs font-bold text-main uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-startup-teal" />
              <span>Public Recruitment Contacts</span>
            </h3>
            {contacts.length > 0 ? (
              <div className="space-y-2.5">
                {contacts.map(c => (
                  <div key={c.id} className="p-2.5 rounded-lg bg-secondary border border-subtle text-xs">
                    <p className="font-semibold text-main">{c.name || 'Talent Acquisition'}</p>
                    <p className="text-startup-teal font-mono mt-0.5 text-[11px] select-all">{c.value}</p>
                    <span className="text-[10px] text-dim">Verified recruitment contact</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-muted">
                <p>Recruiting contact email not publicly indexed.</p>
                {company.contact_page_url && (
                  <a
                    href={safeUrl(company.contact_page_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-startup-purple hover:underline mt-2"
                  >
                    <span>Official Contact Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Provenance & Verification Metadata */}
          <div className="glass-panel p-4 rounded-xl text-xs text-muted space-y-1.5 border border-subtle">
            <div className="text-[11px] font-bold text-main uppercase tracking-wider mb-1">
              Data Integrity & Source
            </div>
            <div>
              Status: <span className="text-emerald-600 dark:text-emerald-400 font-semibold capitalize">{company.verification_status}</span>
            </div>
            {company.last_verified_at && (
              <div className="text-[11px] text-dim">
                Last Verified: {new Date(company.last_verified_at).toLocaleDateString()}
              </div>
            )}
            <p className="text-[10px] text-dim pt-2 border-t border-subtle leading-relaxed">
              Records are verified against official company registries and ATS integrations. No mock records.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

