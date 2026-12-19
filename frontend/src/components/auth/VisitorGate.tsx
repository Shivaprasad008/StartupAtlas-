'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { AuthService } from '@/services/auth-service'
import { Lock, LogIn, UserPlus, Clock } from 'lucide-react'

const PREVIEW_DURATION_MS = 60_000
const STORAGE_KEY = 'startupatlas_preview_started_at'
const RETURN_KEY = 'startupatlas_return_to'
const AUTH_EXEMPT_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password', '/about']

export default function VisitorGate() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true)
  const [expired, setExpired] = useState<boolean>(false)
  const [secondsLeft, setSecondsLeft] = useState<number>(60)

  const isExemptRoute = AUTH_EXEMPT_PREFIXES.some(prefix => pathname?.startsWith(prefix))

  useEffect(() => {
    const syncAuth = () => {
      const hasUser = Boolean(AuthService.getUser() && AuthService.getToken())
      setIsAuthenticated(hasUser)
      if (hasUser) {
        setExpired(false)
      }
    }
    syncAuth()
    window.addEventListener('auth-change', syncAuth)
    return () => window.removeEventListener('auth-change', syncAuth)
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      document.body.style.overflow = ''
      return
    }

    let startedAt = Number(localStorage.getItem(STORAGE_KEY) || '0')
    if (!startedAt || Number.isNaN(startedAt)) {
      startedAt = Date.now()
      localStorage.setItem(STORAGE_KEY, String(startedAt))
    }

    const evaluate = () => {
      const elapsed = Date.now() - startedAt
      const remaining = Math.max(0, Math.ceil((PREVIEW_DURATION_MS - elapsed) / 1000))
      setSecondsLeft(remaining)
      if (remaining <= 0) {
        setExpired(true)
      }
    }

    evaluate()
    const timer = setInterval(evaluate, 1000)
    return () => clearInterval(timer)
  }, [isAuthenticated])

  const shouldLock = !isAuthenticated && expired && !isExemptRoute

  useEffect(() => {
    if (shouldLock) {
      document.body.style.overflow = 'hidden'
      const qs = searchParams?.toString()
      const currentUrl = qs ? `${pathname}?${qs}` : pathname || '/'
      try {
        sessionStorage.setItem(RETURN_KEY, currentUrl)
      } catch {}
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [shouldLock, pathname, searchParams])

  if (isAuthenticated || isExemptRoute) return null

  const qs = searchParams?.toString()
  const returnTarget = encodeURIComponent(qs ? `${pathname}?${qs}` : pathname || '/')

  return (
    <>
      {/* Subtle visitor preview countdown pill while within 60 seconds */}
      {!expired && (
        <div className="fixed bottom-5 left-5 z-40 px-3 py-1.5 rounded-full bg-surface/95 border border-subtle shadow-sm text-[11px] font-medium text-muted flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Preview: {secondsLeft}s remaining</span>
        </div>
      )}

      {/* Mandatory Login Modal after 60 seconds */}
      {shouldLock && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="visitor-gate-title"
        >
          <div className="max-w-md w-full rounded-2xl bg-surface border border-subtle shadow-2xl p-6 sm:p-7 space-y-5 text-center">
            <div className="w-11 h-11 mx-auto rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>

            <div className="space-y-2">
              <h2 id="visitor-gate-title" className="text-xl font-bold text-main tracking-tight">
                Welcome to StartupAtlas!
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Your preview time is over. Please sign in or create a free account to continue exploring startup jobs, companies and career opportunities.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Link
                href={`/login?redirect=${returnTarget}`}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
              <Link
                href={`/register?redirect=${returnTarget}`}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-subtle bg-background hover:bg-secondary text-main text-sm font-semibold transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Account</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
