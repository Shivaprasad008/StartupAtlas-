'use client'

import { useEffect, useState } from 'react'
import { JobService } from '@/services/job-service'
import { Statistics } from '@/types'
import HeroSection from '@/components/home/HeroSection'
import EcosystemStatistics from '@/components/home/EcosystemStatistics'
import LiveJobSection from '@/components/home/LiveJobSection'
import StartupDiscovery from '@/components/home/StartupDiscovery'

export default function HomePage() {
  const [stats, setStats] = useState<Statistics | null>(null)

  useEffect(() => {
    JobService.getStats()
      .then(setStats)
      .catch(() => setStats(null))
  }, [])

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12 pb-12">
      {/* Section A: Editorial Hero */}
      <HeroSection />

      {/* Section B: Refined Startup Ecosystem Statistics Strip */}
      <EcosystemStatistics stats={stats} />

      {/* Section C: Live Job Discovery ("Opportunities Worth Exploring") */}
      <LiveJobSection />

      {/* Section D: Startup Discovery ("Explore Companies Building the Future") */}
      <StartupDiscovery />
    </div>
  )
}
