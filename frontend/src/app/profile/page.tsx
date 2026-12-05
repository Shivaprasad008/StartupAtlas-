'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { User } from '@/types'
import { 
  User as UserIcon, 
  Mail, 
  MapPin, 
  Briefcase, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  LogOut, 
  ShieldCheck, 
  LayoutDashboard,
  ArrowRight
} from 'lucide-react'

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [name, setName] = useState('')
  const [preferredCities, setPreferredCities] = useState('')
  const [preferredRoles, setPreferredRoles] = useState('')
  const [skills, setSkills] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadUser() {
      const cached = AuthService.getUser()
      if (!cached) {
        router.push('/login?redirect=/profile')
        return
      }

      try {
        const freshUser = await AuthService.getProfile()
        setUser(freshUser)
        setName(freshUser.name || '')
        setPreferredCities(freshUser.preferred_cities || '')
        setPreferredRoles(freshUser.preferred_roles || '')
        setSkills(freshUser.skills || '')
      } catch (err) {
        // Use cached user if network fails
        setUser(cached)
        setName(cached.name || '')
        setPreferredCities(cached.preferred_cities || '')
        setPreferredRoles(cached.preferred_roles || '')
        setSkills(cached.skills || '')
      } finally {
        setLoading(false)
      }
    }
    loadUser()
  }, [router])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(false)
    setSaving(true)

    try {
      const updated = await AuthService.updateProfile({
        name,
        preferred_cities: preferredCities,
        preferred_roles: preferredRoles,
        skills
      })
      setUser(updated)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile settings.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = () => {
    AuthService.logout()
    router.push('/')
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading profile settings...</p>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner & Header */}
      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#4F46E5] flex items-center justify-center font-bold text-lg text-white flex-shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-main tracking-tight">{user.name}</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-startup-purple/20 text-startup-purple uppercase border border-startup-purple/30">
                {user.role}
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-dim" />
              <span>{user.email}</span>
              <span className="text-dim">•</span>
              <span>Member since {new Date(user.created_at).toLocaleDateString()}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="btn-secondary text-xs px-3.5 py-2 flex items-center gap-1.5"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-startup-purple" />
            <span>Dashboard</span>
          </Link>
          <button
            onClick={handleLogout}
            className="text-xs text-startup-coral hover:bg-startup-coral/10 px-3 py-2 rounded-lg border border-startup-coral/20 flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Profile Form */}
      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-subtle">
        <div className="mb-6">
          <h2 className="text-base font-bold text-main tracking-tight">Job Search & Ecosystem Preferences</h2>
          <p className="text-xs text-muted mt-0.5">
            Your preferences customize your personalized recommendations on your StartupJobs India dashboard.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-startup-coral/15 border border-startup-coral/30 text-startup-coral text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-startup-emerald/15 border border-startup-emerald/30 text-startup-emerald text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>Preferences successfully updated!</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="name-input">
                Display Name
              </label>
              <input
                id="name-input"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-input border border-border rounded-xl text-main focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="email-input">
                Email Address
              </label>
              <input
                id="email-input"
                type="email"
                value={user.email}
                disabled
                className="w-full px-3 py-2 text-xs bg-secondary border border-subtle rounded-xl text-dim cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="pref-roles">
                Preferred Roles & Categories
              </label>
              <input
                id="pref-roles"
                type="text"
                value={preferredRoles}
                onChange={e => setPreferredRoles(e.target.value)}
                placeholder="e.g. Software & Backend, Frontend Development"
                className="w-full px-3 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-primary"
              />
              <span className="text-[10px] text-dim mt-1 block">Comma-separated target role categories</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="pref-cities">
                Preferred Startup Hubs
              </label>
              <input
                id="pref-cities"
                type="text"
                value={preferredCities}
                onChange={e => setPreferredCities(e.target.value)}
                placeholder="e.g. Bengaluru, Hyderabad, Pune"
                className="w-full px-3 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-primary"
              />
              <span className="text-[10px] text-dim mt-1 block">Cities you are targeting for employment</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-main mb-1.5" htmlFor="skills-input">
              Technical Skills & Tech Stack
            </label>
            <input
              id="skills-input"
              type="text"
              value={skills}
              onChange={e => setSkills(e.target.value)}
              placeholder="e.g. Python, React, TypeScript, Go, PostgreSQL, AWS"
              className="w-full px-3 py-2 text-xs bg-input border border-border rounded-xl text-main placeholder-muted focus:outline-none focus:border-primary"
            />
            <span className="text-[10px] text-dim mt-1 block">Used to compute match scores for opportunities</span>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs px-5 py-2 font-bold flex items-center gap-2 shadow-md"
            >
              {saving ? (
                <span>Saving Changes...</span>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Preferences</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
