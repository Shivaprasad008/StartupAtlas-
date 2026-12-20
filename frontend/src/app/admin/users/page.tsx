'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { API_BASE_URL, apiClient } from '@/services/api-client'
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'

interface UserRecord {
  id: string
  name: string
  email: string
  role: string
  signup_method: string
  registration_source: string
  email_verified: boolean
  account_status: string
  last_login_at?: string | null
  created_at?: string | null
}

interface AnalyticsData {
  total_users: number
  new_today: number
  new_this_week: number
  new_this_month: number
  email_verified_count: number
  email_unverified_count: number
  active_accounts: number
  suspended_accounts: number
  signup_method_breakdown: {
    email_password: number
    google: number
    linkedin: number
    unknown: number
    other: number
  }
  trends: {
    daily: { period: string; count: number }[]
    weekly: { period: string; count: number }[]
    monthly: { period: string; count: number }[]
  }
}

export default function AdminUsersPage() {
  const [adminKey, setAdminKey] = useState('')
  const [authenticated, setAuthenticated] = useState(false)
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [users, setUsers] = useState<UserRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [trendMode, setTrendMode] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [q, setQ] = useState('')
  const [signupMethod, setSignupMethod] = useState('')
  const [regSource, setRegSource] = useState('')
  const [emailVerified, setEmailVerified] = useState('')
  const [accountStatus, setAccountStatus] = useState('')
  const [role, setRole] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('startupatlas_admin_key')
      if (saved) {
        setAdminKey(saved)
        setAuthenticated(true)
      }
    } catch {}
  }, [])

  const buildFilterParams = (includePaging = true) => {
    const p = new URLSearchParams()
    if (q.trim()) p.set('q', q.trim())
    if (signupMethod) p.set('signup_method', signupMethod)
    if (regSource) p.set('registration_source', regSource)
    if (emailVerified) p.set('email_verified', emailVerified)
    if (accountStatus) p.set('account_status', accountStatus)
    if (role) p.set('role', role)
    if (dateFrom) p.set('date_from', dateFrom)
    if (dateTo) p.set('date_to', dateTo)
    if (includePaging) {
      p.set('page', String(page))
      p.set('limit', '20')
    }
    return p.toString()
  }

  const loadData = async (keyOverride?: string) => {
    const key = keyOverride || adminKey
    if (!key) return
    setLoading(true)
    setError(null)
    try {
      const headers = { 'X-Admin-Key': key }
      const qs = buildFilterParams(true)
      const [ana, listRes] = await Promise.all([
        apiClient<AnalyticsData>('/admin/users/analytics', { headers }),
        apiClient<{ items: UserRecord[]; pagination: { total: number; totalPages: number } }>(
          `/admin/users${qs ? `?${qs}` : ''}`,
          { headers },
        ),
      ])
      setAnalytics(ana)
      setUsers(listRes.items || [])
      setTotal(listRes.pagination?.total || 0)
      setTotalPages(listRes.pagination?.totalPages || 1)
    } catch (e: any) {
      setError(e?.message || 'Failed to load user registrations. Check your Admin Key.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authenticated && adminKey) {
      const timer = setTimeout(() => {
        loadData()
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [authenticated, q, signupMethod, regSource, emailVerified, accountStatus, role, dateFrom, dateTo, page])

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault()
    if (!adminKey.trim()) return
    try {
      localStorage.setItem('startupatlas_admin_key', adminKey.trim())
    } catch {}
    setAuthenticated(true)
    loadData(adminKey.trim())
  }

  const handleExportExcel = async () => {
    if (!adminKey) return
    setExporting(true)
    setError(null)
    try {
      const qs = buildFilterParams(false)
      const res = await fetch(`${API_BASE_URL}/admin/users/export${qs ? `?${qs}` : ''}`, {
        method: 'GET',
        headers: { 'X-Admin-Key': adminKey },
      })
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`)
      }
      const blob = await res.blob()
      const disp = res.headers.get('Content-Disposition') || ''
      const match = disp.match(/filename="?([^"]+)"?/)
      const filename =
        match?.[1] || `StartupAtlas_User_Registrations_${new Date().toISOString().slice(0, 10)}.xlsx`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (e: any) {
      setError(e?.message || 'Excel export failed.')
    } finally {
      setExporting(false)
    }
  }

  const handleToggleStatus = async (user: UserRecord) => {
    const nextStatus = user.account_status === 'suspended' ? 'active' : 'suspended'
    try {
      await apiClient(`/admin/users/${user.id}/status?account_status=${nextStatus}`, {
        method: 'PATCH',
        headers: { 'X-Admin-Key': adminKey },
      })
      await loadData()
    } catch (e: any) {
      setError(e?.message || 'Failed to update account status.')
    }
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="rounded-xl bg-surface border border-subtle p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-main font-semibold">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            <span>Admin User Registrations</span>
          </div>
          <p className="text-xs text-muted">Enter your Admin API Key to view registration analytics and export reports.</p>
          <form onSubmit={handleAuth} className="space-y-3">
            <input
              type="password"
              value={adminKey}
              onChange={e => setAdminKey(e.target.value)}
              placeholder="Admin API Key..."
              className="w-full h-9 px-3 rounded-md bg-background border border-subtle text-xs text-main"
            />
            <button
              type="submit"
              className="w-full h-9 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Authenticate</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  const trendRows = analytics?.trends?.[trendMode] || []

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 text-xs text-[#2563EB] dark:text-blue-400 hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Dashboard
          </Link>
          <h1 className="text-2xl font-semibold text-main tracking-tight">User Registrations &amp; Analytics</h1>
          <p className="text-xs text-muted">
            Monitor account signups, verification status, signup methods, and export sanitized Excel reports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData()}
            className="h-9 px-3 rounded-md bg-surface border border-subtle text-xs font-medium text-main hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportExcel}
            className="h-9 px-3.5 rounded-md bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export to Excel (.xlsx)'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Summary Metrics */}
      {analytics && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              { label: 'Total Users', value: analytics.total_users, icon: Users },
              { label: 'New Today', value: analytics.new_today, icon: Users },
              { label: 'This Week', value: analytics.new_this_week, icon: Users },
              { label: 'This Month', value: analytics.new_this_month, icon: Users },
              { label: 'Verified', value: analytics.email_verified_count, icon: CheckCircle2 },
              { label: 'Unverified', value: analytics.email_unverified_count, icon: UserX },
              { label: 'Active', value: analytics.active_accounts, icon: UserCheck },
              { label: 'Suspended', value: analytics.suspended_accounts, icon: UserX },
            ].map(m => {
              const Icon = m.icon
              return (
                <div key={m.label} className="rounded-lg bg-surface border border-subtle p-3 shadow-sm">
                  <div className="flex items-center justify-between text-muted mb-1">
                    <span className="text-[11px]">{m.label}</span>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-lg font-bold text-main">{m.value}</p>
                </div>
              )
            })}
          </div>

          {/* Signup Method Breakdown & Trends */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg bg-surface border border-subtle p-4 space-y-3 shadow-sm">
              <h2 className="text-sm font-semibold text-main">Signup Method Breakdown</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-md bg-background border border-subtle">
                  <p className="text-muted text-[11px]">Email &amp; Password</p>
                  <p className="text-base font-bold text-main mt-0.5">{analytics.signup_method_breakdown.email_password}</p>
                </div>
                <div className="p-2.5 rounded-md bg-background border border-subtle">
                  <p className="text-muted text-[11px]">Google OAuth</p>
                  <p className="text-base font-bold text-main mt-0.5">{analytics.signup_method_breakdown.google}</p>
                </div>
                <div className="p-2.5 rounded-md bg-background border border-subtle">
                  <p className="text-muted text-[11px]">LinkedIn OAuth</p>
                  <p className="text-base font-bold text-main mt-0.5">{analytics.signup_method_breakdown.linkedin}</p>
                </div>
                <div className="p-2.5 rounded-md bg-background border border-subtle">
                  <p className="text-muted text-[11px]">Unknown (Historical)</p>
                  <p className="text-base font-bold text-main mt-0.5">{analytics.signup_method_breakdown.unknown}</p>
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-surface border border-subtle p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-main">Registration Trends</h2>
                <div className="inline-flex rounded-md border border-subtle bg-background p-0.5 text-[11px]">
                  {(['daily', 'weekly', 'monthly'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTrendMode(mode)}
                      className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                        trendMode === mode ? 'bg-[#2563EB] text-white' : 'text-muted hover:text-main'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              {trendRows.length === 0 ? (
                <p className="text-xs text-muted">No registration trend records yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1 text-xs">
                  {trendRows.map(tr => (
                    <div key={tr.period} className="flex items-center justify-between">
                      <span className="text-muted font-mono text-[11px]">{tr.period}</span>
                      <span className="font-semibold text-main">{tr.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Search & Filters */}
      <div className="rounded-lg bg-surface border border-subtle p-3.5 space-y-2.5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={e => {
                setPage(1)
                setQ(e.target.value)
              }}
              placeholder="Search by name or email..."
              className="w-full h-9 pl-8 pr-3 rounded-md bg-background border border-subtle text-xs text-main"
            />
          </div>

          <select
            value={signupMethod}
            onChange={e => {
              setPage(1)
              setSignupMethod(e.target.value)
            }}
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          >
            <option value="">All Signup Methods</option>
            <option value="email_password">Email &amp; Password</option>
            <option value="google">Google</option>
            <option value="linkedin">LinkedIn</option>
            <option value="Unknown">Unknown</option>
          </select>

          <select
            value={regSource}
            onChange={e => {
              setPage(1)
              setRegSource(e.target.value)
            }}
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          >
            <option value="">All Sources</option>
            <option value="website">Website</option>
            <option value="mobile">Mobile</option>
            <option value="referral">Referral</option>
            <option value="campaign">Campaign</option>
            <option value="direct">Direct</option>
            <option value="Unknown">Unknown</option>
          </select>

          <select
            value={role}
            onChange={e => {
              setPage(1)
              setRole(e.target.value)
            }}
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          >
            <option value="">All Roles</option>
            <option value="candidate">Candidate</option>
            <option value="recruiter">Recruiter</option>
            <option value="founder">Founder</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <select
            value={emailVerified}
            onChange={e => {
              setPage(1)
              setEmailVerified(e.target.value)
            }}
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          >
            <option value="">All Verification States</option>
            <option value="true">Email Verified</option>
            <option value="false">Unverified</option>
          </select>

          <select
            value={accountStatus}
            onChange={e => {
              setPage(1)
              setAccountStatus(e.target.value)
            }}
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          >
            <option value="">All Account Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={e => {
              setPage(1)
              setDateFrom(e.target.value)
            }}
            aria-label="Registration date from"
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          />

          <input
            type="date"
            value={dateTo}
            onChange={e => {
              setPage(1)
              setDateTo(e.target.value)
            }}
            aria-label="Registration date to"
            className="h-9 px-2.5 rounded-md bg-background border border-subtle text-xs text-main"
          />
        </div>
      </div>

      {/* Registration Table */}
      <div className="rounded-lg bg-surface border border-subtle shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-subtle text-[10px] uppercase text-muted bg-secondary/40">
              <th className="py-2.5 px-3">User ID</th>
              <th className="py-2.5 px-3">Full Name</th>
              <th className="py-2.5 px-3">Email ID</th>
              <th className="py-2.5 px-3">Registered</th>
              <th className="py-2.5 px-3">Method</th>
              <th className="py-2.5 px-3">Source</th>
              <th className="py-2.5 px-3">Verified</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3">Last Login</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {users.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-muted">
                  No matching user registrations found.
                </td>
              </tr>
            ) : (
              users.map(u => (
                <tr key={u.id} className="hover:bg-secondary/30">
                  <td className="py-2 px-3 font-mono text-[10px] text-muted max-w-[110px] truncate" title={u.id}>
                    {u.id}
                  </td>
                  <td className="py-2 px-3 font-medium text-main whitespace-nowrap">{u.name}</td>
                  <td className="py-2 px-3 text-muted whitespace-nowrap">{u.email}</td>
                  <td className="py-2 px-3 text-muted whitespace-nowrap">
                    {u.created_at ? new Date(u.created_at).toLocaleDateString('en-IN') : '—'}
                  </td>
                  <td className="py-2 px-3 text-main whitespace-nowrap">{u.signup_method}</td>
                  <td className="py-2 px-3 text-muted whitespace-nowrap">{u.registration_source}</td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        u.email_verified ? 'bg-[#0F766E]/10 text-[#0F766E]' : 'bg-secondary text-muted'
                      }`}
                    >
                      {u.email_verified ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${
                        u.account_status === 'suspended'
                          ? 'bg-rose-500/10 text-rose-600'
                          : 'bg-[#0F766E]/10 text-[#0F766E]'
                      }`}
                    >
                      {u.account_status}
                    </span>
                  </td>
                  <td className="py-2 px-3 capitalize text-main whitespace-nowrap">{u.role}</td>
                  <td className="py-2 px-3 text-muted whitespace-nowrap">
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('en-IN') : 'Never'}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(u)}
                      className="px-2 py-1 rounded border border-subtle text-[10px] font-medium hover:bg-secondary cursor-pointer"
                    >
                      {u.account_status === 'suspended' ? 'Activate' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Showing {users.length} of {total} registered users</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            className="px-2.5 py-1 rounded border border-subtle disabled:opacity-50 cursor-pointer"
          >
            Previous
          </button>
          <span>Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            className="px-2.5 py-1 rounded border border-subtle disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
