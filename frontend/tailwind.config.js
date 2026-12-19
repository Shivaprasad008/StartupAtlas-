/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Standard semantic design tokens
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
          hover: 'var(--card-hover)',
        },
        popover: {
          DEFAULT: 'var(--popover)',
          foreground: 'var(--popover-foreground)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--primary-foreground)',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          foreground: 'var(--secondary-foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--accent-foreground)',
        },
        border: 'var(--border)',
        input: {
          DEFAULT: 'var(--input)',
          foreground: 'var(--input-foreground)',
          border: 'var(--input-border)',
        },
        ring: 'var(--ring)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        destructive: 'var(--destructive)',

        // Project semantic tokens (backward compatible)
        main: 'var(--text-main)',
        dim: 'var(--text-dim)',
        surface: {
          DEFAULT: 'var(--bg-surface)',
          hover: 'var(--bg-surface-hover)',
        },
        page: 'var(--bg-page)',
        subtle: 'var(--border-subtle)',
        'hover-border': 'var(--border-hover)',

        // Curated Brand Accents (Restrained Navy / Blue / Teal SaaS)
        startup: {
          navy: '#0F172A',
          blue: '#2563EB',
          purple: '#2563EB',
          coral: '#DC2626',
          orange: '#D97706',
          emerald: '#15803D',
          yellow: '#D97706',
          pink: '#0F766E',
          teal: '#0F766E',
          indigo: '#2563EB',
          cyan: '#0F766E',
        },
        charcoal: {
          900: 'var(--charcoal-900)',
          800: 'var(--charcoal-800)',
          700: 'var(--charcoal-700)',
          600: 'var(--charcoal-600)',
        },
        warm: {
          50: '#FDFCFA',
          100: '#FAF8F4',
          200: '#F3EFE6',
          300: '#E7E0D3',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        heading: ['Manrope', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Manrope', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float-slow': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        }
      }
    },
  },
  plugins: [],
}
