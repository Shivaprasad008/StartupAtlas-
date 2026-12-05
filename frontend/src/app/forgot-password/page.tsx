'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AuthService } from '@/services/auth-service'
import { Mail, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [resetToken, setResetToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!email.trim()) {
      setError('Please provide your account email.')
      return
    }

    setLoading(true)

    try {
      const res = await AuthService.forgotPassword(email)
      setSuccessMsg(res.message || 'Password reset instructions have been generated.')
      if (res.reset_token) {
        setResetToken(res.reset_token)
      }
    } catch (err: any) {
      setError(err?.message || 'Could not process request. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full glass-panel p-8 rounded-3xl border border-subtle shadow-2xl">
        <Link 
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-main mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>

        <h2 className="text-2xl font-extrabold text-main tracking-tight">
          Reset Your Password
        </h2>
        <p className="text-xs text-muted mt-1 leading-relaxed">
          Enter the email address associated with your account and we'll help you securely reset your credentials.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-startup-coral/15 border border-startup-coral/30 text-startup-coral text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg ? (
          <div className="mt-6 space-y-4">
            <div className="p-4 rounded-xl bg-startup-emerald/15 border border-startup-emerald/30 text-xs text-emerald-400">
              <div className="flex items-center gap-2 font-bold text-main mb-1">
                <CheckCircle2 className="w-4 h-4 text-startup-emerald" />
                <span>Reset Token Generated</span>
              </div>
              <p>{successMsg}</p>
            </div>

            {resetToken && (
              <div className="p-3 bg-secondary rounded-xl border border-subtle text-xs">
                <p className="text-[11px] text-muted mb-2">Simulated email reset link for local testing:</p>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(resetToken)}`}
                  className="btn-primary text-xs py-2 w-full justify-center"
                >
                  Proceed to Reset Password →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="email-field">
                Account Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-muted pointer-events-none" />
                <input
                  id="email-field"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@startup.in"
                  required
                  className="w-full pl-10 pr-3.5 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-startup-purple/20"
            >
              {loading ? (
                <span>Generating Instructions...</span>
              ) : (
                <>
                  <span>Send Reset Link</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
