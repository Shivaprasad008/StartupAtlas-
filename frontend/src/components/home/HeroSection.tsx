'use client'

import Link from 'next/link'
import { ArrowRight, Building2 } from 'lucide-react'

export default function HeroSection() {
  return (
    <section className="relative pt-3 pb-0 lg:pt-4 lg:pb-0">
      <div className="w-full mx-auto text-center space-y-3">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface border border-subtle text-[11px] font-medium text-muted">
            INDIA&apos;S DEDICATED STARTUP DISCOVERY &amp; CAREER PLATFORM
          </p>
          <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-tight text-main leading-tight">
            Discover India&apos;s startups.{' '}
            <span className="text-[#2563EB] dark:text-blue-400">Explore real career opportunities.</span>
          </h1>
          <p className="text-sm text-muted max-w-2xl mx-auto leading-relaxed">
            Find the right startup for your future — explore verified Indian startups across all states and UTs,
            browse internships, fresher roles, and experienced openings, and track every application.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/jobs"
            className="h-9 px-4 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span>Find Startup Jobs</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/companies"
            className="h-9 px-4 rounded-md bg-surface hover:bg-secondary border border-subtle text-main text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Building2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
            <span>Explore Startups</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
