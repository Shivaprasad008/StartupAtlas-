'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ShieldCheck, Sparkles, Compass, Share2, Globe } from 'lucide-react'

export default function Footer() {
  const pathname = usePathname()
  if (pathname === '/ai-agent') return null

  return (
    <footer className="bg-surface border-t border-subtle mt-16 text-muted text-xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Brand */}
        <div className="md:col-span-1 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white text-xs shadow-sm">
              S
            </div>
            <span className="font-bold text-main text-base tracking-tight">StartupAtlas</span>
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-secondary text-muted border border-subtle">
              INDIA
            </span>
          </div>
          <p className="text-xs font-semibold text-main">
            Discover Startups. Find Opportunities. Build Your Future.
          </p>
          <p className="text-xs text-muted leading-relaxed">
            India&apos;s unified startup discovery, verified job marketplace, and conversational AI career assistant.
          </p>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium pt-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Official Career Links</span>
          </div>
        </div>

        {/* Platform */}
        <div>
          <h4 className="text-main font-bold text-xs tracking-wider uppercase mb-3.5 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-indigo-500" />
            <span>Platform</span>
          </h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/jobs" className="hover:text-main transition-colors">Explore Jobs</Link></li>
            <li><Link href="/companies" className="hover:text-main transition-colors">Explore Startups</Link></li>
            <li><Link href="/ai-agent" className="hover:text-main transition-colors">AI Career Agent</Link></li>
            <li><Link href="/map" className="hover:text-main transition-colors">Startup Map</Link></li>
          </ul>
        </div>

        {/* Company & Legal */}
        <div>
          <h4 className="text-main font-bold text-xs tracking-wider uppercase mb-3.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            <span>Company &amp; Legal</span>
          </h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/about" className="hover:text-main transition-colors">About StartupAtlas</Link></li>
            <li><Link href="/about#contact" className="hover:text-main transition-colors">Contact Us</Link></li>
            <li><Link href="/about#privacy" className="hover:text-main transition-colors">Privacy Policy</Link></li>
            <li><Link href="/about#terms" className="hover:text-main transition-colors">Terms and Conditions</Link></li>
          </ul>
        </div>

        {/* Connect */}
        <div>
          <h4 className="text-main font-bold text-xs tracking-wider uppercase mb-3.5">
            Connect
          </h4>
          <ul className="space-y-2.5 text-xs">
            <li>
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-main transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>LinkedIn</span>
              </a>
            </li>
            <li>
              <Link
                href="/map"
                className="inline-flex items-center gap-2 hover:text-main transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-500" />
                <span>All 36 States &amp; UTs Map</span>
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-subtle py-5 bg-background/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-[11px] text-muted gap-2">
          <p>© {new Date().getFullYear()} StartupAtlas India. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-main transition-colors">About</Link>
            <Link href="/about#privacy" className="hover:text-main transition-colors">Privacy Policy</Link>
            <Link href="/about#terms" className="hover:text-main transition-colors">Terms &amp; Conditions</Link>
            <Link href="/about#contact" className="hover:text-main transition-colors">Contact Us</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
