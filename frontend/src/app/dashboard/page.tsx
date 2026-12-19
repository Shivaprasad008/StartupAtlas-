'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import CompactJobRow from '@/components/jobs/CompactJobRow'
import CompanyCard from '@/components/companies/CompanyCard'
import SearchBar from '@/components/ui/SearchBar'
import DashboardMetrics from '@/components/dashboard/DashboardMetrics'
import AICareerHub from '@/components/dashboard/AICareerHub'
import LocationCard from '@/components/ui/LocationCard'
import SectionHeader from '@/components/ui/SectionHeader'
import ErrorState from '@/components/ui/ErrorState'
import EmptyState from '@/components/ui/EmptyState'
import { JobRowSkeleton, CompanyCardSkeleton } from '@/components/ui/LoadingSkeleton'
import { AuthService } from '@/services/auth-service'
import { JobService } from '@/services/job-service'
import { CompanyService } from '@/services/company-service'
import { User, JobListItem, CompanyListItem, SavedJob, Statistics, LocationCount } from '@/types'
import { DOMAIN_METAS } from '@/lib/branding'
import { 
  Sparkles, 
  MapPin, 
  Layers, 
  Briefcase, 
  Building2, 
  ShieldCheck, 
  Bookmark, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  UserCheck,
  TrendingUp,
  FileCheck
} from 'lucide-react'

// Defined Startup Hubs with curated colors
const STARTUP_HUBS = [
  { city: 'Bengaluru', state: 'Karnataka', color: '#8B5CF6' },
  { city: 'Hyderabad', state: 'Telangana', color: '#10B981' },
  { city: 'Pune', state: 'Maharashtra', color: '#EC4899' },
  { city: 'Mumbai', state: 'Maharashtra', color: '#06B6D4' },
  { city: 'Delhi NCR', state: 'National Capital Region', color: '#FF9F43' },
  { city: 'Chennai', state: 'Tamil Nadu', color: '#FACC15' },
]

// Defined Top Domains mapped to functional queries
const TOP_DOMAINS = [
  {
    name: 'AI & Machine Learning',
    icon: 'ðŸ¤–',
    colorClass: 'text-purple-400',
    chipClass: 'domain-chip-ai',
    href: '/jobs?role_category=AI+%26+Machine+Learning',
    queryKey: 'ai'
  },
  {
    name: 'Backend & Full Stack',
    icon: 'ðŸ’»',
    colorClass: 'text-blue-400',
    chipClass: 'domain-chip-backend',
    href: '/jobs?role_category=Software+%26+Backend',
    queryKey: 'backend'
  },
  {
    name: 'Fintech & Payments',
    icon: 'ðŸ’³',
    colorClass: 'text-emerald-400',
    chipClass: 'domain-chip-fintech',
    href: '/companies?industry=fintech',
    queryKey: 'fintech'
  },
  {
    name: 'B2B SaaS',
    icon: 'â˜ï¸',
    colorClass: 'text-teal-400',
    chipClass: 'domain-chip-saas',
    href: '/companies?industry=saas',
    queryKey: 'saas'
  },
  {
    name: 'Data Analytics',
    icon: 'ðŸ“Š',
    colorClass: 'text-cyan-400',
    chipClass: 'domain-chip-data',
    href: '/jobs?role_category=Data+%26+Analytics',
    queryKey: 'data'
  },
  {
    name: 'Product Management',
    icon: 'ðŸŽ¯',
    colorClass: 'text-amber-400',
    chipClass: 'domain-chip-product',
    href: '/jobs?role_category=Product+%26+Design',
    queryKey: 'product'
  },
  {
    name: 'Marketing & Growth',
    icon: 'ðŸš€',
    colorClass: 'text-pink-400',
    chipClass: 'domain-chip-growth',
    href: '/jobs?role_category=Marketing+%26+Sales',
    queryKey: 'marketing'
  },
  {
    name: 'Fresher Graduate Roles',
    icon: 'ðŸŽ“',
    colorClass: 'text-emerald-400',
    chipClass: 'domain-chip-fresher',
    href: '/jobs?fresher_only=true',
    queryKey: 'fresher'
  }
]

function DashboardInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialTab = searchParams.get('tab') || 'all'

  const [user, setUser] = useState<User | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'recommended' | 'saved'>(initialTab as any)
  const [stats, setStats] = useState<Statistics | null>(null)
  const [locationsData, setLocationsData] = useState<Record<string, number>>({})
  
  const [recentJobs, setRecentJobs] = useState<JobListItem[]>([])
  const [recommendedJobs, setRecommendedJobs] = useState<JobListItem[]>([])
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [featuredCompanies, setFeaturedCompanies] = useState<CompanyListItem[]>([])

  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      setApiError(false)

      const currentUser = AuthService.getUser()
      setUser(currentUser)

      const [statsRes, jobsRes, companiesRes, locationsRes, savedRes] = await Promise.allSettled([
        JobService.getStats(),
        JobService.getJobs({ limit: 10 }),
        CompanyService.getCompanies({ limit: 6, has_active_jobs: true }),
        JobService.getLocations(),
        currentUser ? AuthService.getSavedJobs() : Promise.resolve([])
      ])

      if (statsRes.status === 'fulfilled') setStats(statsRes.value)
      if (companiesRes.status === 'fulfilled') setFeaturedCompanies(companiesRes.value.items)
      if (savedRes.status === 'fulfilled') setSavedJobs(savedRes.value)

      if (locationsRes.status === 'fulfilled') {
        const counts: Record<string, number> = {}
        locationsRes.value.forEach(loc => {
          counts[loc.city.toLowerCase()] = loc.open_jobs_count ?? loc.job_count
        })
        setLocationsData(counts)
      }

      if (jobsRes.status === 'fulfilled') {
        const jobs = jobsRes.value.items
        setRecentJobs(jobs)

        // Personalized recommendation computation if logged in
        if (currentUser && (currentUser.preferred_roles || currentUser.preferred_cities || currentUser.skills)) {
          const rolePref = (currentUser.preferred_roles || '').toLowerCase()
          const cityPref = (currentUser.preferred_cities || '').toLowerCase()
          const skillsPref = (currentUser.skills || '').toLowerCase()

          const matches = jobs.filter(job => {
            const matchesRole = rolePref && job.role_category?.toLowerCase().includes(rolePref)
            const matchesCity = cityPref && (job.city?.toLowerCase().includes(cityPref) || job.company?.city?.toLowerCase().includes(cityPref))
            const matchesSkill = skillsPref && job.required_skills?.some(s => skillsPref.includes(s.toLowerCase()))
            return matchesRole || matchesCity || matchesSkill
          })

          setRecommendedJobs(matches.length > 0 ? matches : jobs.slice(0, 5))
        } else {
          setRecommendedJobs(jobs.slice(0, 5))
        }
      } else {
        // If critical jobs endpoint failed
        setApiError(true)
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
      setApiError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSavedToggle = (jobId: string, saved: boolean) => {
    if (!saved) {
      setSavedJobs(prev => prev.filter(s => s.job_id !== jobId))
    }
  }

  // Profile completion score
  const calculateProfileScore = () => {
    if (!user) return 0
    let score = 25
    if (user.preferred_roles) score += 25
    if (user.preferred_cities) score += 25
    if (user.skills) score += 25
    return score
  }

  const profileScore = calculateProfileScore()

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      
      {/* SECTION 4.A: WELCOME SECTION */}
      <section className="rounded-xl glass-panel p-5 sm:p-6 border border-subtle">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-secondary border border-subtle text-[11px] font-medium mb-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-muted">Overview</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight">
              {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'StartupAtlas Overview'}
            </h1>

            <p className="text-xs sm:text-sm text-muted mt-1.5 leading-relaxed">
              Search verified Indian startups, review open roles, and track your applications.
            </p>

            {/* Compact Search Bar with Query, Location Selector and Search Button */}
            <div className="mt-4">
              <SearchBar placeholder="Search companies, jobs, products, or skills..." />
            </div>
          </div>

          {/* User Profile completion widget if logged in, or Quick Sign In Callout if guest */}
          {user ? (
            <div className="p-4 rounded-lg bg-surface border border-subtle w-full lg:w-72 flex-shrink-0">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-main flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Profile Strength</span>
                </span>
                <span className="font-bold text-[#2563EB] dark:text-blue-400">{profileScore}%</span>
              </div>
              <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#2563EB] rounded-full transition-all duration-300"
                  style={{ width: `${profileScore}%` }}
                />
              </div>
              {profileScore < 100 && (
                <Link
                  href="/profile"
                  className="inline-block mt-2 text-[11px] text-startup-purple hover:underline font-medium"
                >
                  + Add preferences to improve match accuracy â†’
                </Link>
              )}
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/5 text-center">
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="font-bold text-sm text-startup-purple">{savedJobs.length}</div>
                  <div className="text-[10px] text-dim">Saved Roles</div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="font-bold text-sm text-startup-emerald">{recommendedJobs.length}</div>
                  <div className="text-[10px] text-dim">Stack Matches</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-surface/60 border border-white/10 w-full lg:w-64 flex-shrink-0 text-center">
              <div className="w-8 h-8 rounded-full bg-startup-purple/15 text-startup-purple flex items-center justify-center mx-auto mb-2">
                <Sparkles className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold text-main mb-1">Personalized Feed</h3>
              <p className="text-[11px] text-muted mb-3">Sign in to save jobs, track applications, and set target roles.</p>
              <div className="flex items-center justify-center gap-2">
                <Link href="/login?redirect=/dashboard" className="btn-secondary text-[11px] py-1 px-3">
                  Sign In
                </Link>
                <Link href="/register" className="btn-primary text-[11px] py-1 px-3">
                  Join Free
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4.B: METRICS ROW */}
      <section>
        <DashboardMetrics stats={stats} loading={loading} />
      </section>

      {/* AI CAREER HUB: Resume Center, AI Search, Recommendations & Applications */}
      {user && (
        <section>
          <AICareerHub />
        </section>
      )}

      {/* SECTION 4.C: STARTUP DISCOVERY SECTION (EXPLORE STARTUP HUBS) */}
      <section className="space-y-4">
        <SectionHeader
          title="Explore Startup Hubs"
          subtitle="Top Indian tech corridors with confirmed openings directly from official talent pages"
          icon={<MapPin className="w-4 h-4 text-startup-coral" />}
          actionLabel="Explore Companies"
          actionHref="/companies"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {STARTUP_HUBS.map(hub => {
            const count = locationsData[hub.city.toLowerCase()]
            const countDisplay = count !== undefined ? `${count} ${count === 1 ? 'Job' : 'Jobs'}` : 'Active Hub'
            return (
              <LocationCard
                key={hub.city}
                city={hub.city}
                state={hub.state}
                color={hub.color}
                jobCount={countDisplay}
                href={`/jobs?city=${encodeURIComponent(hub.city)}`}
              />
            )
          })}
        </div>
      </section>

      {/* SECTION 4.D: TOP DOMAINS */}
      <section className="space-y-4">
        <SectionHeader
          title="Top Tech Domains"
          subtitle="Filter by high-growth industry sectors and target technical domains"
          icon={<Layers className="w-4 h-4 text-startup-purple" />}
          actionLabel="Explore All Industries"
          actionHref="/industries"
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
          {TOP_DOMAINS.map(domain => (
            <Link
              key={domain.name}
              href={domain.href}
              className={`domain-chip ${domain.chipClass} p-3 rounded-xl flex items-center justify-between gap-3 group transition-transform hover:-translate-y-0.5 no-underline`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-base flex-shrink-0">{domain.icon}</span>
                <span className="font-bold text-xs truncate">{domain.name}</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 4.E: RECENTLY VERIFIED JOBS */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-startup-emerald" />
              <h2 className="text-base sm:text-lg font-bold text-main tracking-tight">
                Recently Verified Jobs
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Live Openings
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Direct application URLs with verified source provenance (approx. 90â€“120px compact rows)
            </p>
          </div>

          {/* Filtering tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'all'
                  ? 'bg-startup-purple text-white shadow-sm'
                  : 'text-muted hover:text-main hover:bg-white/5'
              }`}
            >
              All Openings ({recentJobs.length})
            </button>

            {user && (
              <>
                <button
                  onClick={() => setActiveTab('recommended')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    activeTab === 'recommended'
                      ? 'bg-startup-purple text-white shadow-sm'
                      : 'text-muted hover:text-main hover:bg-white/5'
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-startup-yellow" />
                  <span>Matches ({recommendedJobs.length})</span>
                </button>

                <button
                  onClick={() => setActiveTab('saved')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    activeTab === 'saved'
                      ? 'bg-startup-purple text-white shadow-sm'
                      : 'text-muted hover:text-main hover:bg-white/5'
                  }`}
                >
                  <Bookmark className="w-3 h-3 text-startup-orange" />
                  <span>Saved ({savedJobs.length})</span>
                </button>
              </>
            )}

            <Link
              href="/jobs"
              className="text-xs text-startup-purple hover:underline flex items-center gap-1 font-semibold pl-2"
            >
              <span>Full Feed â†’</span>
            </Link>
          </div>
        </div>

        {/* Content list */}
        {apiError ? (
          <ErrorState onRetry={loadData} />
        ) : loading ? (
          <div className="space-y-2">
            <JobRowSkeleton />
            <JobRowSkeleton />
            <JobRowSkeleton />
            <JobRowSkeleton />
          </div>
        ) : (
          <div>
            {activeTab === 'all' && (
              recentJobs.length > 0 ? (
                <div className="space-y-2">
                  {recentJobs.map(job => (
                    <CompactJobRow 
                      key={job.id} 
                      job={job}
                      isSavedInitial={savedJobs.some(s => s.job_id === job.id)}
                      onSaveToggle={handleSavedToggle}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No listings found"
                  description="Database synchronization is in progress. Check back shortly."
                />
              )
            )}

            {activeTab === 'recommended' && (
              recommendedJobs.length > 0 ? (
                <div className="space-y-2">
                  {recommendedJobs.map(job => (
                    <CompactJobRow 
                      key={job.id} 
                      job={job}
                      isSavedInitial={savedJobs.some(s => s.job_id === job.id)}
                      onSaveToggle={handleSavedToggle}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No targeted recommendations yet"
                  description="Update your preferred roles and city hubs in your profile to tune matching recommendations."
                  actionLabel="Edit Profile"
                  actionHref="/profile"
                />
              )
            )}

            {activeTab === 'saved' && (
              savedJobs.length > 0 ? (
                <div className="space-y-2">
                  {savedJobs.map(saved => (
                    <CompactJobRow 
                      key={saved.id} 
                      job={saved.job}
                      isSavedInitial={true}
                      onSaveToggle={handleSavedToggle}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No saved opportunities yet"
                  description="Bookmark any position using the heart/bookmark icon to pin it to your personal watchlist."
                  actionLabel="Browse Verified Jobs"
                  actionHref="/jobs"
                />
              )
            )}
          </div>
        )}
      </section>

      {/* SECTION 4.F: FEATURED COMPANIES */}
      <section className="space-y-4">
        <SectionHeader
          title="Featured Indian Startups"
          subtitle="Explore product descriptions, verified stages, official career portals, and open headcount"
          icon={<Building2 className="w-4 h-4 text-startup-orange" />}
          actionLabel="View All 25+ Companies"
          actionHref="/companies"
        />

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <CompanyCardSkeleton />
            <CompanyCardSkeleton />
            <CompanyCardSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredCompanies.map(company => (
              <CompanyCard key={company.id} company={company} />
            ))}
          </div>
        )}
      </section>

      {/* SECTION 4.G: DATA INTEGRITY SECTION */}
      <section className="rounded-xl glass-panel p-6 border border-white/10 bg-surface/50">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center flex-shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-main flex items-center gap-2">
                <span>Verified Data Integrity Protocol</span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white/5 text-dim border border-white/10">
                  Transparency Notice
                </span>
              </h3>
              <p className="text-xs text-muted mt-1 leading-relaxed max-w-2xl">
                Every listing on StartupJobs India is tied to canonical applicant tracking systems (Greenhouse, Lever, Ashby, Darwinbox) or official startup careers pages. Listings are verified with periodic health checks. We never claim a job is live merely because it exists in our indexâ€”all postings link directly to source portals.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 text-xs">
            <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/5 text-center">
              <div className="text-[10px] text-dim">Last Audit</div>
              <div className="font-semibold text-main">Hourly Sync</div>
            </div>
            <Link
              href="/about"
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1"
            >
              <span>Audit Policy</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </section>

    </div>
  )
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-muted">
        <div className="w-8 h-8 rounded-full border-2 border-startup-purple/30 border-t-startup-purple animate-spin mx-auto mb-3" />
        <p className="text-xs">Connecting to verified startup intelligence feed...</p>
      </div>
    }>
      <DashboardInner />
    </Suspense>
  )
}
