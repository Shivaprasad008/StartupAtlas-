'use client'

import { useTheme } from '@/components/theme/ThemeProvider'
import { Sun, Moon } from 'lucide-react'

interface ThemeToggleProps {
  className?: string
}

export default function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme, mounted } = useTheme()

  if (!mounted) {
    return (
      <div 
        className={`w-8 h-8 rounded-lg bg-secondary/50 border border-subtle ${className}`} 
        aria-hidden="true"
      />
    )
  }

  const isDark = theme === 'dark'

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className={`p-2 rounded-lg text-muted hover:text-main hover:bg-secondary border border-subtle transition-all duration-150 flex items-center justify-center cursor-pointer ${className}`}
      title={isDark ? 'Switch to Warm Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Warm Light Mode' : 'Switch to Dark Mode'}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-startup-yellow hover:rotate-45 transition-transform" />
      ) : (
        <Moon className="w-4 h-4 text-startup-purple hover:-rotate-12 transition-transform" />
      )}
    </button>
  )
}

