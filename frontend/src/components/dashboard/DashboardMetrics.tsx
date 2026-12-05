'use client'

import { Statistics } from '@/types'
import { Building2, Briefcase, MapPin, GraduationCap } from 'lucide-react'
import { MetricSkeleton } from '@/components/ui/LoadingSkeleton'

interface DashboardMetricsProps {
  stats: Statistics | null
  loading?: boolean
}

export default function DashboardMetrics({ stats, loading = false }: DashboardMetricsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
      </div>
    )
  }

  const metricItems = [
    {
      label: 'Verified Startups',
      value: stats?.total_companies ?? '25+',
      subtext: 'Official career page sources',
      icon: Building2,
      color: '#8B5CF6',
      bg: 'rgba(139, 92, 246, 0.12)'
    },
    {
      label: 'Confirmed Open Jobs',
      value: stats?.total_jobs ?? '30+',
      subtext: 'Direct apply URLs',
      icon: Briefcase,
      color: '#10B981',
      bg: 'rgba(16, 185, 129, 0.12)'
    },
    {
      label: 'Cities Covered',
      value: stats?.total_cities ?? '6+',
      subtext: 'Indian startup corridors',
      icon: MapPin,
      color: '#FF9F43',
      bg: 'rgba(255, 159, 67, 0.12)'
    },
    {
      label: 'Fresher-Friendly Jobs',
      value: stats?.fresher_friendly_jobs ?? stats?.fresher_jobs ?? '12+',
      subtext: '0 exp / graduate roles',
      icon: GraduationCap,
      color: '#EC4899',
      bg: 'rgba(236, 72, 153, 0.12)'
    }
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {metricItems.map((item, idx) => {
        const Icon = item.icon
        return (
          <div
            key={idx}
            className="glass-panel p-4 rounded-xl border border-white/10 hover:border-white/20 transition-all duration-200 relative overflow-hidden group"
          >
            {/* Subtle glow accent */}
            <div
              className="absolute -top-6 -right-6 w-16 h-16 rounded-full blur-xl pointer-events-none opacity-40 group-hover:opacity-75 transition-opacity"
              style={{ backgroundColor: item.color }}
            />

            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-medium text-dim uppercase tracking-wider mb-1">
                  {item.label}
                </p>
                <p className="text-xl sm:text-2xl font-black text-main tracking-tight">
                  {item.value}
                </p>
                <p className="text-[10px] text-muted mt-0.5 truncate">
                  {item.subtext}
                </p>
              </div>

              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
