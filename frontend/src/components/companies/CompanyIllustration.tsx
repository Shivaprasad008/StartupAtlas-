'use client'

import { useState } from 'react'

interface CompanyIllustrationProps {
  name: string
  illustrationUrl?: string | null
  accentColor?: string
  heightClass?: string
}

export default function CompanyIllustration({
  name,
  illustrationUrl,
  accentColor = '#6366F1',
  heightClass = 'h-28',
}: CompanyIllustrationProps) {
  const [failed, setFailed] = useState(false)

  if (!illustrationUrl || failed) {
    return (
      <div
        className={`w-full ${heightClass} rounded-lg flex items-center justify-center border border-subtle overflow-hidden`}
        style={{
          background: `linear-gradient(135deg, ${accentColor}18 0%, rgba(16,185,129,0.10) 100%)`,
        }}
      >
        <span className="text-xs font-semibold text-muted">{name}</span>
      </div>
    )
  }

  return (
    <div className={`w-full ${heightClass} rounded-lg overflow-hidden border border-subtle bg-secondary/20`}>
      <img
        src={illustrationUrl}
        alt={`${name} cartoon illustration`}
        loading="lazy"
        className="w-full h-full object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  )
}
