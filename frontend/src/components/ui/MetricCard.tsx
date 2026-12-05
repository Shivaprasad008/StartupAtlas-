interface MetricCardProps {
  value: number | string
  label: string
  icon: string
  subtext?: string
}

export default function MetricCard({ value, label, icon, subtext }: MetricCardProps) {
  return (
    <div className="glass-card p-5 relative overflow-hidden border border-subtle">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted mb-1">{label}</p>
          <p className="text-2xl font-extrabold text-main tracking-tight">{value}</p>
          {subtext && <p className="text-[11px] text-dim mt-1">{subtext}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl bg-secondary border border-subtle flex items-center justify-center text-lg">
          {icon}
        </div>
      </div>
      <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-startup-purple/5 rounded-full blur-xl pointer-events-none"></div>
    </div>

  )
}
