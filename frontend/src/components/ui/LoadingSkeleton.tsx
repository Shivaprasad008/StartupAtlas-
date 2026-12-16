interface SkeletonProps {
  className?: string
}

export function SkeletonBox({ className = '' }: SkeletonProps) {
  return (
    <div className={`animate-pulse bg-secondary rounded-md ${className}`} />
  )
}

export function MetricSkeleton() {
  return (
    <div className="glass-panel p-4 rounded-xl border border-subtle space-y-2 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-3 w-20 bg-secondary rounded" />
        <div className="w-8 h-8 rounded-lg bg-secondary" />
      </div>
      <div className="h-7 w-16 bg-secondary rounded mt-2" />
      <div className="h-2.5 w-24 bg-secondary rounded mt-1" />
    </div>
  )
}

export function JobRowSkeleton() {
  return (
    <div className="compact-job-row p-3.5 mb-2.5 border border-subtle animate-pulse flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-secondary flex-shrink-0" />
        <div className="space-y-1.5 flex-1">
          <div className="h-4 w-48 bg-secondary rounded" />
          <div className="h-3 w-64 bg-secondary rounded" />
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="h-4 w-20 bg-secondary rounded hidden sm:block" />
        <div className="h-7 w-16 bg-secondary rounded" />
      </div>
    </div>
  )
}

export function CompanyCardSkeleton() {
  return (
    <div className="glass-panel p-4 rounded-xl border border-subtle animate-pulse space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-lg bg-secondary flex-shrink-0" />
        <div className="space-y-1 flex-1">
          <div className="h-4 w-32 bg-secondary rounded" />
          <div className="h-3 w-24 bg-secondary rounded" />
        </div>
      </div>
      <div className="h-3 w-full bg-secondary rounded" />
      <div className="h-3 w-3/4 bg-secondary rounded" />
      <div className="pt-2 border-t border-subtle flex justify-between items-center">
        <div className="h-3 w-16 bg-secondary rounded" />
        <div className="h-3 w-20 bg-secondary rounded" />
      </div>
    </div>
  )
}
