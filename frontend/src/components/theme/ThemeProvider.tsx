'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'

type Theme = 'dark' | 'light'

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  mounted: boolean
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

const STORAGE_KEY = 'startupjobs_theme'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('dark')
  const [mounted, setMounted] = useState(false)

  // Apply theme to DOM and localStorage
  const applyTheme = (newTheme: Theme) => {
    const root = document.documentElement
    if (newTheme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
      root.setAttribute('data-theme', 'dark')
      root.style.colorScheme = 'dark'
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
      root.setAttribute('data-theme', 'light')
      root.style.colorScheme = 'light'
    }
    try {
      localStorage.setItem(STORAGE_KEY, newTheme)
    } catch (e) {
      // localStorage may fail in private browsing
    }

    // Dispatch custom event for any listeners outside React
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('theme-change', { detail: { theme: newTheme } }))
    }
  }

  useEffect(() => {
    // Determine initial theme on client mount
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEY) as Theme | null
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setThemeState(savedTheme)
        applyTheme(savedTheme)
      } else {
        // Fallback to system preference if no saved preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        const systemTheme: Theme = prefersDark ? 'dark' : 'light'
        // Default to dark for StartupJobs brand if ambiguous
        setThemeState(systemTheme)
        applyTheme(systemTheme)
      }
    } catch (e) {
      setThemeState('dark')
      applyTheme('dark')
    }
    setMounted(true)

    // Listen for storage changes across tabs
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue as Theme)
        applyTheme(e.newValue as Theme)
      }
    }
    window.addEventListener('storage', handleStorage)

    // Listen for system color scheme changes if user hasn't explicitly set a preference
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem(STORAGE_KEY)) {
        const nextTheme: Theme = e.matches ? 'dark' : 'light'
        setThemeState(nextTheme)
        applyTheme(nextTheme)
      }
    }
    mediaQuery.addEventListener?.('change', handleMediaChange)

    return () => {
      window.removeEventListener('storage', handleStorage)
      mediaQuery.removeEventListener?.('change', handleMediaChange)
    }
  }, [])

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme)
    applyTheme(newTheme)
  }

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, mounted }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
