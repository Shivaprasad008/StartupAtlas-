'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { AuthService } from '@/services/auth-service'
import { 
  Eye, 
  EyeOff, 
  Lock, 
  Mail, 
  ArrowRight, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react'

import IndiaHeroMap from '@/components/map/IndiaHeroMap'

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryRedirect = searchParams.get('redirect')
  const storedRedirect = typeof window !== 'undefined' ? sessionStorage.getItem('startupatlas_return_to') : null
  const rawRedirect = queryRedirect || storedRedirect || '/dashboard'
  const redirectPath = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Animated 3D Globe Login Transition state
  const [isTransitioning, setIsTransitioning] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!email.trim() || !password) {
      setError('Please provide both your email address and password.')
      return
    }

    setLoading(true)

    try {
      // Authenticate with real backend API
      const authRes = await AuthService.login({ email, password, remember_me: rememberMe })

      // Successfully authenticated! Trigger the distinctive 3D globe transition
      setIsTransitioning(true)
    } catch (err: any) {
      console.error('Login error:', err)
      setError(err?.message || 'Invalid email or password. Please verify your credentials.')
      setLoading(false)
    }
  }

  const handleTransitionComplete = () => {
    router.push(redirectPath)
  }

  const handleSkipAnimation = () => {
    router.push(redirectPath)
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden glass-panel border border-subtle shadow-sm min-h-[580px]">
        {/* LEFT COLUMN: SIGN IN FORM */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-between bg-surface z-10">
          <div>
            {/* Header Brand */}
            <div className="flex items-center gap-2 mb-8">
              <div className="w-7 h-7 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white text-sm shadow-sm">
                S
              </div>
              <span className="font-bold text-main text-sm tracking-tight">StartupAtlas India</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
              Welcome back
            </h2>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Sign in to access your saved startup opportunities, profile preferences, and application tracking.
            </p>

            {/* Error Message Alert */}
            {error && (
              <div className="mt-4 p-3 rounded-xl bg-startup-coral/15 border border-startup-coral/30 text-startup-coral text-xs flex items-start gap-2 animate-shake">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="email-input">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-dim pointer-events-none" />
                  <input
                    id="email-input"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@startup.in"
                    required
                    className="w-full pl-10 pr-3.5 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple focus:ring-1 focus:ring-startup-purple transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-main" htmlFor="password-input">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-[11px] text-startup-purple hover:underline font-medium"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-dim pointer-events-none" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full pl-10 pr-10 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple focus:ring-1 focus:ring-startup-purple transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-dim hover:text-main transition-colors cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center gap-2">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="rounded border-subtle bg-input text-startup-purple focus:ring-startup-purple cursor-pointer"
                />
                <label htmlFor="remember-me" className="text-xs text-muted select-none cursor-pointer">
                  Remember this device for 30 days
                </label>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={loading || isTransitioning}
                className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-startup-purple/20 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : isTransitioning ? (
                  <>
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer Registration Link */}
          <div className="pt-6 border-t border-subtle text-xs text-center text-muted">
            <span>Don't have an account yet? </span>
            <Link href="/register" className="text-startup-purple font-semibold hover:underline">
              Create an Account
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: INTERACTIVE INDIA MAP */}
        <div className="lg:col-span-6 bg-surface border-l border-subtle relative flex items-center justify-center overflow-hidden min-h-[350px] lg:min-h-full">

          {/* Interactive India Map Visual */}
          <IndiaHeroMap
            interactive={!isTransitioning}
            triggerTransition={isTransitioning}
            onTransitionComplete={handleTransitionComplete}
            onSkip={handleSkipAnimation}
          />


        </div>
      </div>
    </div>

  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-8">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}

