'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { JobAlert, SavedJob, User } from '@/types'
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
  ArrowRight,
  Bell,
  Bookmark,
  Plus,
  Trash2,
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
  const [loadError, setLoadError] = useState<string | null>(null)

  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [alerts, setAlerts] = useState<JobAlert[]>([])
  const [alertTitle, setAlertTitle] = useState('')
  const [alertQuery, setAlertQuery] = useState('')
  const [alertCity, setAlertCity] = useState('')
  const [alertWorkMode, setAlertWorkMode] = useState('')
  const [alertFresher, setAlertFresher] = useState(false)
  const [alertFrequency, setAlertFrequency] = useState<'instant' | 'daily' | 'weekly'>('daily')
  const [creatingAlert, setCreatingAlert] = useState(false)

  const loadUser = useCallback(async () => {
    const token = AuthService.getToken()
    if (!token) {
      router.push('/login?redirect=/profile')
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const [freshUser, savedRes, alertsRes] = await Promise.all([
        AuthService.getProfile(),
        AuthService.getSavedJobs().catch(() => []),
        AuthService.getAlerts().catch(() => []),
      ])
      setUser(freshUser)
      setName(freshUser.name || '')
      setPreferredCities(freshUser.preferred_cities || '')
      setPreferredRoles(freshUser.preferred_roles || '')
      setSkills(freshUser.skills || '')
      setSavedJobs(savedRes)
      setAlerts(alertsRes)
    } catch (err: any) {
      const status = err?.status || err?.response?.status
      const msg = String(err?.message || '')
      if (status === 401 || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('credentials')) {
        AuthService.logout()
        router.push('/login?redirect=/profile')
        return
      }
      setLoadError(msg || 'Unable to load your profile from the server.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadUser()
  }, [loadUser])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('Display name cannot be empty.')
      return
    }
    setError(null)
    setSuccess(false)
    setSaving(true)

    try {
      const updated = await AuthService.updateProfile({
        name: name.trim(),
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

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!alertTitle.trim() || creatingAlert) return
    setCreatingAlert(true)
    try {
      const created = await AuthService.createAlert({
        title: alertTitle.trim(),
        query: alertQuery.trim() || undefined,
        city: alertCity.trim() || undefined,
        work_mode: alertWorkMode || undefined,
        fresher_only: alertFresher,
        frequency: alertFrequency,
      })
      setAlerts(prev => [created, ...prev])
      setAlertTitle('')
      setAlertQuery('')
      setAlertCity('')
      setAlertWorkMode('')
      setAlertFresher(false)
      window.dispatchEvent(new Event('auth-change'))
    } catch (err: any) {
      setError(err?.message || 'Could not create job alert.')
    } finally {
      setCreatingAlert(false)
    }
  }

  const handleToggleAlert = async (alert: JobAlert) => {
    try {
      const updated = await AuthService.updateAlert(alert.id, { is_active: !alert.is_active })
      setAlerts(prev => prev.map(a => (a.id === alert.id ? updated : a)))
      window.dispatchEvent(new Event('auth-change'))
    } catch { }
  }

  const handleDeleteAlert = async (alertId: string) => {
    try {
      await AuthService.deleteAlert(alertId)
      setAlerts(prev => prev.filter(a => a.id !== alertId))
      window.dispatchEvent(new Event('auth-change'))
    } catch { }
  }

  const handleRemoveSavedJob = async (jobId: string) => {
    try {
      await AuthService.unsaveJob(jobId)
      setSavedJobs(prev => prev.filter(s => s.job_id !== jobId))
      window.dispatchEvent(new Event('auth-change'))
    } catch { }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Loading profile settings...</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="glass-panel p-6 rounded-xl border border-rose-500/30 text-center space-y-3">
          <AlertCircle className="w-7 h-7 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-main">Could not load profile</h2>
          <p className="text-xs text-muted">{loadError}</p>
          <button
            type="button"
            onClick={loadUser}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner & Header */}
      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#2563EB] flex items-center justify-center font-bold text-lg text-white flex-shrink-0">
            {(user.name || 'U').charAt(0).toUpperCase()}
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
              <span className="text-dim">â€¢</span>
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

      {/* Job Alerts Section */}
      <div id="alerts" className="glass-panel p-6 sm:p-8 rounded-xl border border-subtle space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-subtle">
          <div>
            <h2 className="text-base font-bold text-main flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#2563EB]" />
              <span>Job Alerts</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Track open startup roles matching your target keywords, city, and work mode.
            </p>
          </div>
          <span className="text-xs font-medium text-muted">
            {alerts.filter(a => a.is_active).length} active
          </span>
        </div>

        <form onSubmit={handleCreateAlert} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-main mb-1" htmlFor="alert-title">
              Alert Name
            </label>
            <input
              id="alert-title"
              type="text"
              value={alertTitle}
              onChange={e => setAlertTitle(e.target.value)}
              placeholder="e.g. Python Roles in Bengaluru"
              required
              className="w-full px-3 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-main mb-1" htmlFor="alert-query">
              Keyword
            </label>
            <input
              id="alert-query"
              type="text"
              value={alertQuery}
              onChange={e => setAlertQuery(e.target.value)}
              placeholder="Python, React"
              className="w-full px-3 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-main mb-1" htmlFor="alert-city">
              City
            </label>
            <input
              id="alert-city"
              type="text"
              value={alertCity}
              onChange={e => setAlertCity(e.target.value)}
              placeholder="Bengaluru"
              className="w-full px-3 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-main mb-1" htmlFor="alert-freq">
              Frequency
            </label>
            <select
              id="alert-freq"
              value={alertFrequency}
              onChange={e => setAlertFrequency(e.target.value as 'instant' | 'daily' | 'weekly')}
              className="w-full px-3 py-2 text-xs bg-input border border-border rounded-lg text-main focus:outline-none focus:border-primary"
            >
              <option value="instant">Instant</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              disabled={creatingAlert || !alertTitle.trim()}
              className="w-full h-[34px] px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{creatingAlert ? 'Adding...' : 'Create Alert'}</span>
            </button>
          </div>
          <div className="sm:col-span-6 flex flex-wrap items-center gap-4 text-xs text-muted">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={alertFresher}
                onChange={e => setAlertFresher(e.target.checked)}
                className="rounded border-subtle"
              />
              <span>Fresher-friendly only</span>
            </label>
            <select
              value={alertWorkMode}
              onChange={e => setAlertWorkMode(e.target.value)}
              aria-label="Work mode filter"
              className="px-2.5 py-1 text-xs bg-input border border-border rounded-lg text-main"
            >
              <option value="">Any Work Mode</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
            </select>
          </div>
        </form>

        {alerts.length > 0 ? (
          <div className="divide-y divide-subtle border border-subtle rounded-lg">
            {alerts.map(a => {
              const qs = new URLSearchParams()
              if (a.query) qs.set('q', a.query)
              if (a.city) qs.set('city', a.city)
              if (a.work_mode) qs.set('work_mode', a.work_mode)
              if (a.fresher_only) qs.set('fresher_only', 'true')
              return (
                <div key={a.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-main">{a.title}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-medium ${a.is_active
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-secondary text-muted'
                          }`}
                      >
                        {a.is_active ? 'Active' : 'Paused'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-secondary text-muted capitalize">
                        {a.frequency}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted mt-0.5">
                      {a.matched_jobs_count} matching open jobs
                      {a.city ? ` â€¢ ${a.city}` : ''}
                      {a.work_mode ? ` â€¢ ${a.work_mode}` : ''}
                      {a.fresher_only ? ' â€¢ Fresher' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Link
                      href={`/jobs?${qs.toString()}`}
                      className="px-2.5 py-1 rounded-md bg-secondary hover:bg-secondary/80 text-[11px] font-medium text-main"
                    >
                      View Matches
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleToggleAlert(a)}
                      className="px-2.5 py-1 rounded-md border border-subtle text-[11px] text-muted hover:text-main cursor-pointer"
                    >
                      {a.is_active ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAlert(a.id)}
                      className="p-1.5 rounded-md text-muted hover:text-rose-500 cursor-pointer"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-muted">No job alerts configured yet. Create one above to monitor matching roles.</p>
        )}
      </div>

      {/* Saved Jobs Section */}
      <div className="glass-panel p-6 sm:p-8 rounded-xl border border-subtle space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-subtle">
          <h2 className="text-base font-bold text-main flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#2563EB]" />
            <span>Saved Jobs ({savedJobs.length})</span>
          </h2>
          <Link href="/jobs" className="text-xs text-[#2563EB] hover:underline font-medium">
            Browse Jobs
          </Link>
        </div>

        {savedJobs.length > 0 ? (
          <div className="divide-y divide-subtle border border-subtle rounded-lg">
            {savedJobs.map(s => (
              <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/jobs/${s.job_id}`} className="text-xs font-semibold text-main hover:text-[#2563EB] truncate block">
                    {s.job.title}
                  </Link>
                  <p className="text-[11px] text-muted truncate">
                    {s.job.company?.name || 'Startup'} â€¢ {s.job.city || 'India'} â€¢ {s.job.work_mode || 'Onsite'}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Link
                    href={`/jobs/${s.job_id}`}
                    className="px-2.5 py-1 rounded-md bg-[#2563EB] text-white text-[11px] font-medium"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemoveSavedJob(s.job_id)}
                    className="p-1.5 rounded-md text-muted hover:text-rose-500 cursor-pointer"
                    aria-label="Remove saved job"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">You have not saved any jobs yet.</p>
        )}
      </div>
    </div>
  )
}
