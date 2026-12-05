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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 pb-12">
      {/* Section A: Asymmetrical Editorial Hero + Interactive India Startup Atlas */}
      <HeroSection stats={stats} />

      {/* Section B: Refined Startup Ecosystem Statistics Strip */}
      <EcosystemStatistics stats={stats} />

      {/* Section C: Live Job Discovery ("Opportunities Worth Exploring") */}
      <LiveJobSection />

      {/* Section D: Startup Discovery ("Explore Companies Building the Future") */}
      <StartupDiscovery />
    </div>
  )
}
