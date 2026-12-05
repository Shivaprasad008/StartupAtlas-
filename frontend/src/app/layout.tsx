import { Suspense } from 'react'
import type { Metadata } from 'next'
import '@/styles/globals.css'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import PageTransition from '@/components/layout/PageTransition'
import FloatingAIAssistant from '@/components/ai/FloatingAIAssistant'
import { ThemeProvider } from '@/components/theme/ThemeProvider'

export const metadata: Metadata = {
  title: 'StartupJobs India — Indian Startup Directory & Verified Jobs Platform',
  description: 'Discover Indian startups across Bengaluru, Hyderabad, Pune, Mumbai, Delhi NCR, and Chennai. Explore company products, industries, career pages, public HR contacts, and verified job openings.',
  keywords: ['India startups', 'startup jobs India', 'fresher startup jobs', 'Bengaluru tech jobs', 'Hyderabad tech jobs', 'Startup India directory'],
}

// Inline script to prevent theme flashing on load
const themeInitScript = `
  (function() {
    try {
      var saved = localStorage.getItem('startupjobs_theme');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var isDark = saved === 'dark' || (!saved && prefersDark) || (!saved && !window.matchMedia);
      if (saved === 'light') {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.style.colorScheme = 'light';
      } else {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.style.colorScheme = 'dark';
      }
    } catch (e) {}
  })();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen flex flex-col antialiased bg-background text-foreground transition-colors duration-200">
        <ThemeProvider>
          <Header />
          <main className="flex-grow">
            <PageTransition>{children}</PageTransition>
          </main>
          <FloatingAIAssistant />
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  )
}

