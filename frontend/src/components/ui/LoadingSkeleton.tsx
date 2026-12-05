interface SkeletonProps {
  className?: string
}

export function SkeletonBox({ className = '' }: SkeletonProps) {
  return (
    <div className={`animate-pulse bg-white/5 rounded-lg ${className}`} />
  )
}

export function MetricSkeleton() {
  return (
    <div className="glass-panel p-4 rounded-xl border border-white/10 space-y-2 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-3 w-20 bg-white/10 rounded" />
        <div className="w-8 h-8 rounded-lg bg-white/5" />
      </div>
      <div className="h-7 w-16 bg-white/10 rounded mt-2" />
      <div className="h-2.5 w-24 bg-white/5 rounded mt-1" />
    </div>
  )
}

export function JobRowSkeleton() {
  return (
    <div className="compact-job-row p-3.5 mb-2.5 border border-white/5 animate-pulse flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-white/10 flex-shrink-0" />
        <div className="space-y-1.5 flex-1">
          <div className="h-4 w-48 bg-white/10 rounded" />
          <div className="h-3 w-64 bg-white/5 rounded" />
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="h-4 w-20 bg-white/10 rounded hidden sm:block" />
        <div className="h-7 w-16 bg-white/10 rounded" />
      </div>
    </div>
  )
}

export function CompanyCardSkeleton() {
  return (
    <div className="glass-panel p-4 rounded-xl border border-white/10 animate-pulse space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-lg bg-white/10 flex-shrink-0" />
        <div className="space-y-1 flex-1">
          <div className="h-4 w-32 bg-white/10 rounded" />
          <div className="h-3 w-24 bg-white/5 rounded" />
        </div>
      </div>
      <div className="h-3 w-full bg-white/5 rounded" />
      <div className="h-3 w-3/4 bg-white/5 rounded" />
      <div className="pt-2 border-t border-white/5 flex justify-between items-center">
        <div className="h-3 w-16 bg-white/10 rounded" />
        <div className="h-6 w-16 bg-white/10 rounded" />
      </div>
    </div>
  )
}
