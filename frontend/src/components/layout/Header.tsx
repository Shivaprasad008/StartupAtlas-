'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AuthService } from '@/services/auth-service'
import { AlertsFeedResponse, User } from '@/types'
import ThemeToggle from '@/components/ui/ThemeToggle'
import {
  Building2,
  Home,
  Briefcase,
  MessageSquare,
  Target,
  FileUser,
  ClipboardList,
  MapPin,
  Search,
  Bell,
  UserRound,
  LogOut,
  Bookmark,
  Menu,
  X,
  ShieldCheck,
  LayoutDashboard,
} from 'lucide-react'

const NAV_LINKS = [
  { href: '/', label: 'Overview', icon: Home },
  { href: '/jobs', label: 'Find Jobs', icon: Briefcase },
  { href: '/ai-agent', label: 'AI Agent', icon: MessageSquare },
  { href: '/ai-agent/recommendations', label: 'Matches', icon: Target },
  { href: '/dashboard/resume', label: 'Resume', icon: FileUser },
  { href: '/dashboard/applications', label: 'Applications', icon: ClipboardList },
  { href: '/companies', label: 'Companies', icon: Building2 },
  { href: '/map', label: 'Map', icon: MapPin },
]

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [alertsFeed, setAlertsFeed] = useState<AlertsFeedResponse | null>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncAuth = () => {
      const u = AuthService.getUser()
      setUser(u)
      if (u && AuthService.getToken()) {
        AuthService.getAlertsFeed().then(setAlertsFeed).catch(() => {})
      } else {
        setAlertsFeed(null)
      }
    }
    syncAuth()
    window.addEventListener('auth-change', syncAuth)
    return () => {
      window.removeEventListener('auth-change', syncAuth)
    }
  }, [])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    AuthService.logout()
    setUser(null)
    setUserDropdownOpen(false)
    router.push('/')
  }

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/'
    if (href === '/ai-agent') return pathname === '/ai-agent'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <header className="sticky top-0 z-50 bg-surface border-b border-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Left: StartupAtlas Logo */}
        <Link href="/" className="flex items-center gap-2 flex-shrink-0" aria-label="StartupAtlas India Home">
          <div className="w-7 h-7 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white text-xs">
            S
          </div>
          <div className="flex items-center">
            <span className="font-semibold text-sm tracking-tight text-main">StartupAtlas</span>
            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-secondary text-muted border border-subtle tracking-wider">
              INDIA
            </span>
          </div>
        </Link>

        {/* Center: Clean SaaS Navigation with Text Labels */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
          {NAV_LINKS.map(link => {
            const isActive = isRouteActive(link.href)
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-indigo-400 font-semibold'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{link.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Right: Theme, Notifications, Profile */}
        <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
          <ThemeToggle className="!w-8 !h-8 !p-0 !rounded-lg !bg-secondary !border-subtle !text-muted hover:!text-main" />

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              aria-label="Notifications"
              className="relative w-8 h-8 rounded-lg bg-secondary border border-subtle text-muted hover:text-main flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-lg bg-surface border border-subtle shadow-lg p-3 text-xs z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-subtle">
                  <span className="font-semibold text-main">Saved Jobs &amp; Alerts</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                    {alertsFeed ? `${alertsFeed.total_matched_jobs} matches` : 'Live'}
                  </span>
                </div>
                <div className="space-y-1">
                  {alertsFeed && alertsFeed.alerts.length > 0 ? (
                    alertsFeed.alerts.slice(0, 3).map(a => {
                      const qs = new URLSearchParams()
                      if (a.query) qs.set('q', a.query)
                      if (a.city) qs.set('city', a.city)
                      if (a.work_mode) qs.set('work_mode', a.work_mode)
                      if (a.fresher_only) qs.set('fresher_only', 'true')
                      return (
                        <Link
                          key={a.id}
                          href={`/jobs?${qs.toString()}`}
                          onClick={() => setNotificationsOpen(false)}
                          className="block p-2 rounded-md hover:bg-secondary transition-colors"
                        >
                          <p className="font-medium text-main truncate">{a.title}</p>
                          <p className="text-[11px] text-muted">
                            {a.matched_jobs_count} matching roles • {a.frequency}
                          </p>
                        </Link>
                      )
                    })
                  ) : (
                    <Link
                      href="/ai-agent/recommendations"
                      onClick={() => setNotificationsOpen(false)}
                      className="block p-2 rounded-md hover:bg-secondary transition-colors"
                    >
                      <p className="font-medium text-main">Job Matches Ready</p>
                      <p className="text-[11px] text-muted">View personalized startup roles</p>
                    </Link>
                  )}
                  <Link
                    href="/profile#alerts"
                    onClick={() => setNotificationsOpen(false)}
                    className="block p-2 rounded-md hover:bg-secondary transition-colors border-t border-subtle mt-1 pt-2"
                  >
                    <p className="font-medium text-[#4F46E5] dark:text-indigo-400">
                      Manage Saved Jobs ({alertsFeed?.saved_jobs_count ?? 0}) &amp; Alerts
                    </p>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* My Profile / Account */}
          {user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-label="My Profile"
                className="h-8 px-2.5 rounded-lg bg-secondary border border-subtle hover:border-[#4F46E5]/40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <div className="w-5 h-5 rounded-md bg-[#4F46E5] flex items-center justify-center text-[10px] font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-main max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-lg bg-surface border border-subtle shadow-lg py-1.5 text-xs z-50">
                  <div className="px-3.5 py-2 border-b border-subtle">
                    <p className="font-semibold text-main truncate">{user.name}</p>
                    <p className="text-[11px] text-muted truncate">{user.email}</p>
                    <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-[#4F46E5]/10 text-[#4F46E5] dark:text-indigo-400 font-medium capitalize">
                      {user.role} Account
                    </span>
                  </div>

                  <Link
                    href="/dashboard"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-muted hover:text-main hover:bg-secondary transition-colors"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-startup-purple" />
                    <span>My Dashboard</span>
                  </Link>

                  <Link
                    href="/profile"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-muted hover:text-main hover:bg-secondary transition-colors"
                  >
                    <UserRound className="w-3.5 h-3.5 text-startup-teal" />
                    <span>Profile & Preferences</span>
                  </Link>

                  <Link
                    href="/dashboard?tab=saved"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-muted hover:text-main hover:bg-secondary transition-colors"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-startup-orange" />
                    <span>Saved Opportunities</span>
                  </Link>

                  {user.role === 'admin' && (
                    <Link
                      href="/admin"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-muted hover:text-main hover:bg-secondary transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-startup-emerald" />
                      <span>Admin Portal</span>
                    </Link>
                  )}

                  <div className="border-t border-subtle mt-1 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-startup-coral hover:bg-startup-coral/10 transition-colors text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="h-8 px-3 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {/* Mobile/Tablet Compact Right Controls */}
        <div className="flex lg:hidden items-center gap-1.5">
          <Link
            href="/jobs"
            aria-label="Search Jobs"
            className="w-8 h-8 rounded-lg bg-secondary border border-subtle text-muted hover:text-main flex items-center justify-center"
          >
            <Search className="w-4 h-4" />
          </Link>
          <ThemeToggle className="!w-8 !h-8 !p-0 !rounded-lg !bg-secondary !border-subtle !text-muted" />
          <Link
            href={user ? '/profile' : '/login'}
            aria-label="My Profile"
            className="w-8 h-8 rounded-lg bg-secondary border border-subtle text-main flex items-center justify-center"
          >
            <UserRound className="w-4 h-4" />
          </Link>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="w-8 h-8 rounded-lg text-main hover:bg-secondary flex items-center justify-center transition-colors"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile/Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-subtle bg-surface px-4 pt-3 pb-4 space-y-1 shadow-md">
          {NAV_LINKS.map(link => {
            const isActive = isRouteActive(link.href)
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#4F46E5]/20 text-white font-semibold border border-[#4F46E5]/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </div>
              </Link>
            )
          })}

          <div className="pt-3 border-t border-subtle space-y-2">
            <Link
              href="/jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors"
            >
              <Briefcase className="w-4 h-4" />
              <span>Explore Live Jobs</span>
            </Link>

            {user ? (
              <div className="space-y-1 pt-1">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-1.5 text-xs text-muted hover:text-main"
                >
                  My Dashboard ({user.name})
                </Link>
                <button
                  onClick={() => {
                    handleLogout()
                    setMobileMenuOpen(false)
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-rose-400 hover:underline"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center py-2 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/15"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
