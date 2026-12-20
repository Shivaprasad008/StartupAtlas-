'use client'

export default function HeroSection() {
  return (
    <section className="relative pt-3 pb-0 lg:pt-4 lg:pb-0">
      <div className="w-full mx-auto text-center space-y-2">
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
    </section>
  )
}
