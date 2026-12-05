'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { AuthService } from '@/services/auth-service'
import { 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  Building2, 
  GraduationCap 
} from 'lucide-react'

import IndiaHeroMap from '@/components/map/IndiaHeroMap'

function RegisterContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryRedirect = searchParams.get('redirect')
  const storedRedirect = typeof window !== 'undefined' ? sessionStorage.getItem('startupatlas_return_to') : null
  const redirectPath = queryRedirect || storedRedirect || '/dashboard'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'candidate' | 'recruiter'>('candidate')
  const [preferredCities, setPreferredCities] = useState('')
  const [preferredRoles, setPreferredRoles] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill in your full name, email, and password.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setLoading(true)

    try {
      await AuthService.register({
        name,
        email,
        password,
        role,
        preferred_cities: preferredCities || undefined,
        preferred_roles: preferredRoles || undefined
      })

      router.push(redirectPath)
    } catch (err: any) {
      console.error('Registration error:', err)
      setError(err?.message || 'Registration failed. An account with this email may already exist.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden glass-panel border border-subtle shadow-2xl min-h-[620px]">
        {/* LEFT COLUMN: REGISTRATION FORM */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-between bg-surface z-10">
          <div>
            {/* Header Brand */}
            <div className="flex items-center gap-2 mb-6">
              <div className="w-7 h-7 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white text-sm shadow-sm">
                S
              </div>
              <span className="font-bold text-main text-sm tracking-tight">StartupAtlas India</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
              Create your account
            </h2>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Join thousands of engineers, designers, founders, and recruiters in India's startup ecosystem.
            </p>

            {/* Error Message Alert */}
            {error && (
              <div className="mt-4 p-3 rounded-xl bg-startup-coral/15 border border-startup-coral/30 text-startup-coral text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Role Switcher Pill */}
            <div className="grid grid-cols-2 gap-2 mt-5 p-1 rounded-xl bg-secondary border border-subtle">
              <button
                type="button"
                onClick={() => setRole('candidate')}
                className={`py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  role === 'candidate'
                    ? 'bg-startup-purple text-white shadow-sm'
                    : 'text-muted hover:text-main'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Candidate / Job Seeker</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('recruiter')}
                className={`py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  role === 'recruiter'
                    ? 'bg-startup-purple text-white shadow-sm'
                    : 'text-muted hover:text-main'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Recruiter / Founder</span>
              </button>
            </div>


            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-main mb-1" htmlFor="reg-name">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-2.5 w-4 h-4 text-dim pointer-events-none" />
                  <input
                    id="reg-name"
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Aditi Sharma"
                    required
                    className="w-full pl-10 pr-3.5 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple"
                  />
                </div>
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-main mb-1" htmlFor="reg-email">
                  Work / Personal Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-dim pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="aditi@example.com"
                    required
                    className="w-full pl-10 pr-3.5 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-main mb-1" htmlFor="reg-pass">
                  Password (min 6 characters)
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-dim pointer-events-none" />
                  <input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-10 pr-10 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-startup-purple"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-dim hover:text-main cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Preferences for candidate */}
              {role === 'candidate' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-dim mb-1">
                      Preferred City
                    </label>
                    <select
                      value={preferredCities}
                      onChange={e => setPreferredCities(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-input border border-border rounded-xl text-main focus:outline-none focus:border-startup-purple"
                    >
                      <option value="">Any City</option>
                      <option value="Bengaluru">Bengaluru</option>
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Delhi NCR">Delhi NCR</option>
                      <option value="Mumbai">Mumbai</option>
                      <option value="Pune">Pune</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-dim mb-1">
                      Target Role
                    </label>
                    <select
                      value={preferredRoles}
                      onChange={e => setPreferredRoles(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-input border border-border rounded-xl text-main focus:outline-none focus:border-startup-purple"
                    >
                      <option value="">Any Role</option>
                      <option value="Software & Backend">Backend Engineering</option>
                      <option value="Frontend Development">Frontend Development</option>
                      <option value="AI & Machine Learning">AI & ML</option>
                      <option value="Product & Analytics">Product Management</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-startup-purple/20 mt-4 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Creating Profile...</span>
                  </>
                ) : (
                  <>
                    <span>Complete Registration</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer Link */}
          <div className="pt-4 border-t border-subtle text-xs text-center text-muted">
            <span>Already registered? </span>
            <Link href="/login" className="text-startup-purple font-semibold hover:underline">
              Sign In Instead
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: INDIA STARTUP MAP VISUAL */}
        <div className="lg:col-span-6 bg-surface/50 border-l border-subtle relative flex items-center justify-center overflow-hidden min-h-[350px] lg:min-h-full">
          <IndiaHeroMap interactive={true} isHeroMode={false} />
        </div>
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterContent />
    </Suspense>
  )
}
