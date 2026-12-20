'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AuthService } from '@/services/auth-service'
import { ApplicationService } from '@/services/application-service'
import { AlertsFeedResponse, NotificationsFeedResponse, User } from '@/types'
import ThemeToggle from '@/components/ui/ThemeToggle'
import {
  Building2,
  Home,
  Briefcase,
  MessageSquare,
  FileUser,
  ClipboardList,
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
  { href: '/companies', label: 'Explore Startups', icon: Building2 },
  { href: '/ai-agent', label: 'AI Career Agent', icon: MessageSquare },
  { href: '/dashboard/resume', label: 'My Resume', icon: FileUser },
  { href: '/dashboard/applications', label: 'Applications', icon: ClipboardList },
]

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [headerSearch, setHeaderSearch] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [alertsFeed, setAlertsFeed] = useState<AlertsFeedResponse | null>(null)
  const [appNotifs, setAppNotifs] = useState<NotificationsFeedResponse | null>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncAuth = () => {
      const u = AuthService.getUser()
      setUser(u)
      if (u && AuthService.getToken()) {
        AuthService.getAlertsFeed().then(setAlertsFeed).catch(() => {})
        ApplicationService.getNotificationsFeed().then(setAppNotifs).catch(() => {})
      } else {
        setAlertsFeed(null)
        setAppNotifs(null)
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

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = headerSearch.trim()
    router.push(q ? `/jobs?q=${encodeURIComponent(q)}` : '/jobs')
  }

  return (
    <header className="sticky top-0 z-50 bg-surface border-b border-subtle">
      {/* Top Bar: Brand + Global Search Bar + User Controls */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-13 py-2 flex items-center justify-between gap-4">
        {/* Left: StartupAtlas Logo */}
        <Link href="/" className="flex items-center gap-2 flex-shrink-0" aria-label="StartupAtlas India Home">
          <div className="w-7 h-7 rounded-md bg-[#0F172A] dark:bg-[#2563EB] flex items-center justify-center font-semibold text-white text-xs">
            S
          </div>
          <div className="flex items-center">
            <span className="font-semibold text-sm tracking-tight text-main">StartupAtlas</span>
            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary text-muted border border-subtle">
              India
            </span>
          </div>
        </Link>

        {/* Center: Search Bar above the navigation line */}
        <form onSubmit={handleHeaderSearch} className="hidden lg:flex flex-1 max-w-xl items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={headerSearch}
              onChange={e => setHeaderSearch(e.target.value)}
              placeholder="Search startups, job titles, skills, or cities..."
              className="w-full h-9 pl-9 pr-3 rounded-md bg-background border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            className="h-9 px-3.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer flex-shrink-0"
          >
            Search
          </button>
        </form>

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
              {(appNotifs?.unread_count || 0) > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold flex items-center justify-center">
                  {appNotifs?.unread_count}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-lg bg-surface border border-subtle shadow-lg p-3 text-xs z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-subtle">
                  <span className="font-semibold text-main">Application Notifications</span>
                  {appNotifs && appNotifs.unread_count > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await ApplicationService.markAllNotificationsRead().catch(() => {})
                        ApplicationService.getNotificationsFeed().then(setAppNotifs).catch(() => {})
                      }}
                      className="text-[11px] text-[#2563EB] hover:underline font-medium cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {appNotifs && appNotifs.items.length > 0 ? (
                    appNotifs.items.slice(0, 5).map(n => (
                      <Link
                        key={n.id}
                        href={`/dashboard/applications?app=${n.application_id}`}
                        onClick={async () => {
                          setNotificationsOpen(false)
                          if (!n.is_read) {
                            await ApplicationService.markNotificationRead(n.id).catch(() => {})
                            ApplicationService.getNotificationsFeed().then(setAppNotifs).catch(() => {})
                          }
                        }}
                        className={`block p-2 rounded-md hover:bg-secondary transition-colors ${
                          !n.is_read ? 'bg-[#2563EB]/5 border border-[#2563EB]/15' : ''
                        }`}
                      >
                        <p className="font-medium text-main truncate">{n.title}</p>
                        <p className="text-[11px] text-muted line-clamp-2">{n.message}</p>
                      </Link>
                    ))
                  ) : (
                    <p className="p-2 text-[11px] text-muted">
                      No application status updates yet.
                    </p>
                  )}
                  <Link
                    href="/dashboard/applications"
                    onClick={() => setNotificationsOpen(false)}
                    className="block p-2 rounded-md hover:bg-secondary transition-colors border-t border-subtle mt-1 pt-2"
                  >
                    <p className="font-medium text-[#2563EB] dark:text-blue-400">
                      Open My Job Applications ({alertsFeed?.saved_jobs_count ?? 0} saved)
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
                className="h-8 px-2.5 rounded-lg bg-secondary border border-subtle hover:border-[#2563EB]/40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <div className="w-5 h-5 rounded-md bg-[#2563EB] flex items-center justify-center text-[10px] font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-main max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-lg bg-surface border border-subtle shadow-lg py-1.5 text-xs z-50">
                  <div className="px-3.5 py-2 border-b border-subtle">
                    <p className="font-semibold text-main truncate">{user.name}</p>
                    <p className="text-[11px] text-muted truncate">{user.email}</p>
                    <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 font-medium capitalize">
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
              className="h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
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

      {/* Desktop Navigation Line (directly below search bar) */}
      <div className="hidden lg:block border-t border-subtle bg-surface">
        <nav
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-1"
          aria-label="Primary Navigation"
        >
          {NAV_LINKS.map(link => {
            const isActive = isRouteActive(link.href)
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 font-semibold'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{link.label}</span>
              </Link>
            )
          })}
        </nav>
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
                    ? 'bg-[#2563EB]/20 text-white font-semibold border border-[#2563EB]/40'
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
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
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
