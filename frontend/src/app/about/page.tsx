import { ShieldCheck, Lock, FileText, Mail, Sparkles, Building2 } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-startup-purple/15 text-startup-purple text-xs font-semibold mb-2 border border-startup-purple/30">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ecosystem Mission & Governance</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-main tracking-tight">About StartupJobs India</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed max-w-2xl">
          The centralized startup discovery and employment intelligence platform built specifically for India's high-velocity technology ecosystem.
        </p>
      </div>

      <div className="glass-panel p-6 sm:p-8 space-y-4 text-sm text-muted leading-relaxed">
        <h2 className="text-base sm:text-lg font-bold text-main flex items-center gap-2">
          <Building2 className="w-5 h-5 text-startup-purple" />
          <span>Our Mission</span>
        </h2>
        <p>
          Unlike generic job portals filled with duplicate agency reposts or stale listings, StartupJobs India tightly couples startup intelligence with verified career discovery.
        </p>
        <p>
          Candidates can research what an Indian startup actually builds, explore its verified stage, city hubs, and technology stack, and apply directly via its official career portal—with complete transparency on source provenance and verification timestamps.
        </p>
      </div>

      <div className="glass-panel p-6 sm:p-8 space-y-4 text-sm text-muted leading-relaxed">
        <h2 className="text-base sm:text-lg font-bold text-main flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-startup-emerald" />
          <span>Data Ethics & Verification Guarantee</span>
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
          <li><strong>Zero Synthetic or Hallucinated Jobs:</strong> Every single listing originates from official company applicant tracking systems (Greenhouse, Lever, Ashby, Darwinbox) or directly checked official careers pages.</li>
          <li><strong>No Arbitrary Contact Scraping:</strong> We only index publicly disclosed talent acquisition inboxes (e.g., <code>careers@startup.com</code>) or verified recruitment handles.</li>
          <li><strong>Authentic Fresher Tagging:</strong> The &ldquo;Fresher Eligible&rdquo; badge is exclusively assigned to roles explicitly open to 0 years of experience or recent campus graduates.</li>
          <li><strong>Zero Middlemen:</strong> All application buttons direct users immediately to the startup's canonical career URL.</li>
        </ul>
      </div>

      {/* Privacy Section */}
      <div id="privacy" className="glass-panel p-6 sm:p-8 space-y-4 text-sm text-muted leading-relaxed scroll-mt-20">
        <h2 className="text-base sm:text-lg font-bold text-main flex items-center gap-2">
          <Lock className="w-5 h-5 text-startup-teal" />
          <span>Privacy Policy</span>
        </h2>
        <p className="text-xs sm:text-sm">
          StartupJobs India respects candidate confidentiality. When you create an account, your profile preferences, bookmarks, and search history remain strictly private. We never sell your personal data or email to third-party telemarketers or external recruiters without your explicit permission.
        </p>
      </div>

      {/* Terms Section */}
      <div id="terms" className="glass-panel p-6 sm:p-8 space-y-4 text-sm text-muted leading-relaxed scroll-mt-20">
        <h2 className="text-base sm:text-lg font-bold text-main flex items-center gap-2">
          <FileText className="w-5 h-5 text-startup-orange" />
          <span>Terms of Service</span>
        </h2>
        <p className="text-xs sm:text-sm">
          By utilizing StartupJobs India, you acknowledge that all job postings reflect verified openings at the time of synchronization. Startup employers retain full discretion over their hiring decisions, interviews, and candidate evaluations.
        </p>
      </div>

      {/* Contact Section */}
      <div id="contact" className="glass-panel p-6 sm:p-8 space-y-4 text-sm text-muted leading-relaxed scroll-mt-20">
        <h2 className="text-base sm:text-lg font-bold text-main flex items-center gap-2">
          <Mail className="w-5 h-5 text-startup-coral" />
          <span>Contact & Startup Submissions</span>
        </h2>
        <p className="text-xs sm:text-sm">
          Are you a founder, engineering lead, or recruiter wanting to verify your startup profile or update hiring feeds? Reach out to our data integrity desk:
        </p>
        <div className="p-3 rounded-lg bg-surface border border-subtle inline-flex items-center gap-2 text-xs font-mono text-startup-purple">
          <Mail className="w-4 h-4" />
          <span>hello@startupjobsindia.in</span>
        </div>
      </div>
    </div>
  )
}
