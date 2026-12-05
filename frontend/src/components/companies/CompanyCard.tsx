'use client'

import Link from 'next/link'
import { CompanyListItem } from '@/types'
import { getCompanyBrandTheme, getDomainMeta } from '@/lib/branding'
import CompanyLogo from '@/components/companies/CompanyLogo'
import { MapPin, Briefcase, ShieldCheck, ArrowRight } from 'lucide-react'

interface CompanyCardProps {
  company: CompanyListItem
}

export default function CompanyCard({ company }: CompanyCardProps) {
  const brand = getCompanyBrandTheme(company)
  const accent = company.brand_primary_color || brand.accentColor
  const primaryIndustry = company.industries[0]?.name || 'Technology'
  const domain = getDomainMeta(company.industries[0]?.slug || company.industries[0]?.name)

  return (
    <div
      className="company-brand-card p-3.5 rounded-xl flex flex-col justify-between group transition-all duration-200 relative overflow-hidden"
      style={{
        borderTop: `3px solid ${accent}`,
        ...(brand.cssVars as React.CSSProperties),
      }}
    >
      <div>
        {/* Top Header: Original Brand Logo + Verification & Stage */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <Link href={`/companies/${company.slug}`} className="flex items-center gap-3 min-w-0">
            <CompanyLogo
              name={company.name}
              logoUrl={company.logo_url}
              websiteUrl={company.website_url}
              accentColor={accent}
              sizeClass="w-12 h-12"
            />
            <div className="min-w-0">
              <span className="font-bold text-sm text-main hover:text-[#4F46E5] transition-colors truncate block font-heading">
                {company.name}
              </span>
              {company.company_stage && (
                <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted border border-subtle">
                  {company.company_stage}
                </span>
              )}
            </div>
          </Link>

          {company.verification_status === 'verified' && (
            <span className="verified-platform-badge flex-shrink-0">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Verified</span>
            </span>
          )}
        </div>

        {/* Industry, HQ City & State */}
        <div className="space-y-1.5">

          <div className="flex items-center gap-2 text-[11px] text-muted flex-wrap">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${domain.chipClass}`}>
              {primaryIndustry}
            </span>
            <span className="flex items-center gap-0.5 truncate">
              <MapPin className="w-3 h-3 text-rose-500 flex-shrink-0" />
              <span>{company.city || 'India'}{company.state ? `, ${company.state}` : ''}</span>
            </span>
          </div>

          {company.short_description && (
            <p className="text-xs text-muted line-clamp-2 pt-0.5 leading-relaxed">
              {company.short_description}
            </p>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3 mt-3 border-t border-subtle flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1 font-semibold text-main">
          <Briefcase className="w-3.5 h-3.5 text-emerald-500" />
          <span>{company.active_jobs_count} live jobs</span>
        </span>
        <div className="flex items-center gap-1.5">
          <Link
            href={`/companies/${company.slug}`}
            className="px-2.5 py-1 rounded-lg border border-subtle text-[11px] font-semibold text-muted hover:text-main hover:bg-secondary transition-colors"
          >
            View Company
          </Link>
          <Link
            href={`/jobs?q=${encodeURIComponent(company.name)}`}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 text-[11px] font-semibold flex items-center gap-1 transition-colors"
          >
            <span>Open Jobs</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  )
}
