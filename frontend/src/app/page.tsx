'use client'

import { useEffect, useState } from 'react'
import { JobService } from '@/services/job-service'
import { Statistics } from '@/types'
import HeroSection from '@/components/home/HeroSection'
import EcosystemStatistics from '@/components/home/EcosystemStatistics'
import LiveJobSection from '@/components/home/LiveJobSection'
import StartupDiscovery from '@/components/home/StartupDiscovery'
import NationwideDiscoverySections from '@/components/home/NationwideDiscoverySections'

export default function HomePage() {
  const [stats, setStats] = useState<Statistics | null>(null)

  useEffect(() => {
    JobService.getStats()
      .then(setStats)
      .catch(() => setStats(null))
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-12">
      {/* Section A: Centered Editorial Hero */}
      <HeroSection />

      {/* Section B: Compact Startup Ecosystem Statistics Strip */}
      <div className="mt-7 sm:mt-8">
        <EcosystemStatistics stats={stats} />
      </div>

      {/* Section C: Startups Hiring Across India (Diversity-Aware Feed) */}
      <div className="mt-10 sm:mt-11">
        <LiveJobSection />
      </div>

      {/* Section D: Popular Startup Companies */}
      <div className="mt-12 sm:mt-14">
        <StartupDiscovery />
      </div>

      {/* Section E: Cities, Industries, Fresher Opportunities & All 36 States/UTs */}
      <div className="mt-12 sm:mt-14">
        <NationwideDiscoverySections />
      </div>
    </div>
  )
}
