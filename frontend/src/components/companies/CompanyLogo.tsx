'use client'

import { useState } from 'react'

interface CompanyLogoProps {
  name: string
  logoUrl?: string | null
  websiteUrl?: string | null
  accentColor?: string
  surfaceTint?: string
  sizeClass?: string
}

export function resolveHighResLogo(logoUrl?: string | null, websiteUrl?: string | null): string | null {
  if (logoUrl && !logoUrl.includes('sz=16') && !logoUrl.includes('sz=32')) {
    return logoUrl
  }
  const candidate = websiteUrl || logoUrl
  if (candidate) {
    try {
      const host = new URL(candidate.startsWith('http') ? candidate : `https://${candidate}`).hostname.replace(/^www\./, '')
      if (host) {
        return `https://www.google.com/s2/favicons?domain=${host}&sz=128`
      }
    } catch {}
  }
  return logoUrl || null
}

export default function CompanyLogo({
  name,
  logoUrl,
  websiteUrl,
  accentColor = '#4F46E5',
  sizeClass = 'w-12 h-12',
}: CompanyLogoProps) {
  const [imgError, setImgError] = useState(false)
  const monogram = (name || 'CO').slice(0, 2).toUpperCase()
  const resolvedSrc = resolveHighResLogo(logoUrl, websiteUrl)

  return (
    <div
      className={`${sizeClass} ${sizeClass.includes('rounded-') ? '' : 'rounded-xl'} flex-shrink-0 flex items-center justify-center font-bold border border-subtle shadow-xs overflow-hidden bg-white`}
      title={`${name} brand logo`}
    >
      {resolvedSrc && !imgError ? (
        <img
          src={resolvedSrc}
          alt={`${name} logo`}
          loading="lazy"
          className="w-full h-full object-contain p-1.5"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className="tracking-tight text-xs sm:text-sm" style={{ color: accentColor }}>
          {monogram}
        </span>
      )}
    </div>
  )
}
