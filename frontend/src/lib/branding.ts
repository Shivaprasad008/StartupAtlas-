/**
 * Brand Atlas â€” StartupAtlas India Brand Identity & Color System
 * 
 * Provides verified official brand colors for recognized Indian startups,
 * deterministic stable fallbacks for unverified entities, and accessible
 * contrast calculations (WCAG 2.1).
 * 
 * Strict rule: Company brand colors are used for identity accents (borders,
 * monograms, logo tints, profile banners). They NEVER indicate job lifecycle
 * or verification status (which remains strictly mint/emerald #10B981 for live/verified).
 */

export interface CompanyBrandTheme {
  companyId: string
  companyName: string
  slug: string
  logoUrl?: string | null
  primaryColor: string
  secondaryColor: string
  accentColor: string
  surfaceTint: string
  textOnBrand: string
  brandColorSource: 'verified_palette' | 'derived_stable'
  brandColorVerified: boolean
  cssVars: Record<string, string>
}

export interface BrandConfig {
  accent: string
  bgLight: string
  textColor: string
  indicatorClass: string
}

interface VerifiedBrandDef {
  name: string
  primary: string
  secondary: string
  accent: string
  border?: string
  surfaceTint?: string
}

/**
 * Curated, verified brand colors for recognized Indian startups.
 * Sourced from official design guidelines, corporate identity manuals, and verified press kits.
 */
export const VERIFIED_COMPANY_BRANDS: Record<string, VerifiedBrandDef> = {
  // CRED: Distinctive dark monochrome with champagne gold accents
  'cred': {
    name: 'CRED',
    primary: '#121212',
    secondary: '#1F1F1F',
    accent: '#D4AF37', // Champagne Gold
    border: '#D4AF37',
    surfaceTint: 'rgba(212, 175, 55, 0.08)'
  },
  // Freshworks: Fresh vibrant teal with supportive dark teal
  'freshworks': {
    name: 'Freshworks',
    primary: '#00A88F',
    secondary: '#007D6B',
    accent: '#00A88F',
    border: '#00A88F',
    surfaceTint: 'rgba(0, 168, 143, 0.08)'
  },
  // Swiggy: Iconic Swiggy Orange
  'swiggy': {
    name: 'Swiggy',
    primary: '#FC8019',
    secondary: '#E66800',
    accent: '#FC8019',
    border: '#FC8019',
    surfaceTint: 'rgba(252, 128, 25, 0.08)'
  },
  // Razorpay: Deep midnight blue and tech electric blue
  'razorpay': {
    name: 'Razorpay',
    primary: '#0C2340',
    secondary: '#071526',
    accent: '#3395FF',
    border: '#3395FF',
    surfaceTint: 'rgba(51, 149, 255, 0.08)'
  },
  // Zerodha: Kite Blue
  'zerodha': {
    name: 'Zerodha',
    primary: '#387ED1',
    secondary: '#205EAB',
    accent: '#387ED1',
    border: '#387ED1',
    surfaceTint: 'rgba(56, 126, 209, 0.08)'
  },
  // Postman: Postman Orange
  'postman': {
    name: 'Postman',
    primary: '#FF6C37',
    secondary: '#D64E1B',
    accent: '#FF6C37',
    border: '#FF6C37',
    surfaceTint: 'rgba(255, 108, 55, 0.08)'
  },
  // Darwinbox: Crimson Red
  'darwinbox': {
    name: 'Darwinbox',
    primary: '#E53935',
    secondary: '#B71C1C',
    accent: '#E53935',
    border: '#E53935',
    surfaceTint: 'rgba(229, 57, 53, 0.08)'
  },
  // Meesho: Meesho Pink
  'meesho': {
    name: 'Meesho',
    primary: '#F43397',
    secondary: '#C2185B',
    accent: '#F43397',
    border: '#F43397',
    surfaceTint: 'rgba(244, 51, 151, 0.08)'
  },
  // Ola: Electric Neon Green
  'ola': {
    name: 'Ola',
    primary: '#8CC63F',
    secondary: '#6E9E2E',
    accent: '#8CC63F',
    border: '#8CC63F',
    surfaceTint: 'rgba(140, 198, 63, 0.08)'
  },
  // Zomato: Zomato Red
  'zomato': {
    name: 'Zomato',
    primary: '#CB202D',
    secondary: '#A1141F',
    accent: '#CB202D',
    border: '#CB202D',
    surfaceTint: 'rgba(203, 32, 45, 0.08)'
  },
  // PhonePe: Indigo Violet
  'phonepe': {
    name: 'PhonePe',
    primary: '#6739B7',
    secondary: '#4A238A',
    accent: '#6739B7',
    border: '#6739B7',
    surfaceTint: 'rgba(103, 57, 183, 0.08)'
  },
  // Groww: Emerald Mint
  'groww': {
    name: 'Groww',
    primary: '#00D09C',
    secondary: '#009E77',
    accent: '#00D09C',
    border: '#00D09C',
    surfaceTint: 'rgba(0, 208, 156, 0.08)'
  },
  // InMobi: Royal Blue
  'inmobi': {
    name: 'InMobi',
    primary: '#2B5DF5',
    secondary: '#1A3FBD',
    accent: '#2B5DF5',
    border: '#2B5DF5',
    surfaceTint: 'rgba(43, 93, 245, 0.08)'
  },
  // Hasura: Electric Cyan/Blue
  'hasura': {
    name: 'Hasura',
    primary: '#136FFB',
    secondary: '#0A4EB5',
    accent: '#136FFB',
    border: '#136FFB',
    surfaceTint: 'rgba(19, 111, 251, 0.08)'
  },
  // Ather Energy: Clean Cyan / Mint Tech
  'ather-energy': {
    name: 'Ather Energy',
    primary: '#00D1B2',
    secondary: '#009E86',
    accent: '#00D1B2',
    border: '#00D1B2',
    surfaceTint: 'rgba(0, 209, 178, 0.08)'
  },
  'ather': {
    name: 'Ather Energy',
    primary: '#00D1B2',
    secondary: '#009E86',
    accent: '#00D1B2',
    border: '#00D1B2',
    surfaceTint: 'rgba(0, 209, 178, 0.08)'
  },
  // Skyroot Aerospace: Cosmic Deep Navy & Launch Flame Orange
  'skyroot-aerospace': {
    name: 'Skyroot Aerospace',
    primary: '#FF7A00',
    secondary: '#0B132B',
    accent: '#FF7A00',
    border: '#FF7A00',
    surfaceTint: 'rgba(255, 122, 0, 0.08)'
  },
  'skyroot': {
    name: 'Skyroot Aerospace',
    primary: '#FF7A00',
    secondary: '#0B132B',
    accent: '#FF7A00',
    border: '#FF7A00',
    surfaceTint: 'rgba(255, 122, 0, 0.08)'
  },
  // Zepto: Electric Violet & Magenta
  'zepto': {
    name: 'Zepto',
    primary: '#6E2CF3',
    secondary: '#E91E63',
    accent: '#6E2CF3',
    border: '#6E2CF3',
    surfaceTint: 'rgba(110, 44, 243, 0.08)'
  },
  // Keka HR: Keka Blue
  'keka-hr': {
    name: 'Keka HR',
    primary: '#1B74E4',
    secondary: '#0F52A8',
    accent: '#1B74E4',
    border: '#1B74E4',
    surfaceTint: 'rgba(27, 116, 228, 0.08)'
  },
  'keka': {
    name: 'Keka HR',
    primary: '#1B74E4',
    secondary: '#0F52A8',
    accent: '#1B74E4',
    border: '#1B74E4',
    surfaceTint: 'rgba(27, 116, 228, 0.08)'
  },
  // Sarvam AI: Deep Sovereign Indigo & Electric Cyan
  'sarvam-ai': {
    name: 'Sarvam AI',
    primary: '#2563EB',
    secondary: '#06B6D4',
    accent: '#2563EB',
    border: '#2563EB',
    surfaceTint: 'rgba(79, 70, 229, 0.08)'
  },
  'sarvam': {
    name: 'Sarvam AI',
    primary: '#2563EB',
    secondary: '#06B6D4',
    accent: '#2563EB',
    border: '#2563EB',
    surfaceTint: 'rgba(79, 70, 229, 0.08)'
  },
  // Krutrim: Krutrim Flame Orange
  'krutrim': {
    name: 'Krutrim',
    primary: '#FF5722',
    secondary: '#BF360C',
    accent: '#FF5722',
    border: '#FF5722',
    surfaceTint: 'rgba(255, 87, 34, 0.08)'
  },
  // Lenskart: Aqua Turquoise
  'lenskart': {
    name: 'Lenskart',
    primary: '#00BAC6',
    secondary: '#007A82',
    accent: '#00BAC6',
    border: '#00BAC6',
    surfaceTint: 'rgba(0, 186, 198, 0.08)'
  },
  // Urban Company: Urban Amber
  'urban-company': {
    name: 'Urban Company',
    primary: '#F39C12',
    secondary: '#C07804',
    accent: '#F39C12',
    border: '#F39C12',
    surfaceTint: 'rgba(243, 156, 18, 0.08)'
  },
  'urban': {
    name: 'Urban Company',
    primary: '#F39C12',
    secondary: '#C07804',
    accent: '#F39C12',
    border: '#F39C12',
    surfaceTint: 'rgba(243, 156, 18, 0.08)'
  },
  // Pine Labs: Merchant Green
  'pine-labs': {
    name: 'Pine Labs',
    primary: '#00A86B',
    secondary: '#006B44',
    accent: '#00A86B',
    border: '#00A86B',
    surfaceTint: 'rgba(0, 168, 107, 0.08)'
  },
  // Druva: Data Cloud Cyan
  'druva': {
    name: 'Druva',
    primary: '#00A3E0',
    secondary: '#00709B',
    accent: '#00A3E0',
    border: '#00A3E0',
    surfaceTint: 'rgba(0, 163, 224, 0.08)'
  },
  // Icertis: Ocean Deep Blue
  'icertis': {
    name: 'Icertis',
    primary: '#005C8A',
    secondary: '#003957',
    accent: '#007BB8',
    border: '#007BB8',
    surfaceTint: 'rgba(0, 92, 138, 0.08)'
  },
  // Chargebee: Tangerine Coral
  'chargebee': {
    name: 'Chargebee',
    primary: '#FF5E3A',
    secondary: '#CC3A18',
    accent: '#FF5E3A',
    border: '#FF5E3A',
    surfaceTint: 'rgba(255, 94, 58, 0.08)'
  },
  // GreyOrange: Industrial High-Vis Safety Orange
  'greyorange': {
    name: 'GreyOrange',
    primary: '#FF6F00',
    secondary: '#B85000',
    accent: '#FF6F00',
    border: '#FF6F00',
    surfaceTint: 'rgba(255, 111, 0, 0.08)'
  },
  // Ninjacart: Fresh Agricultural Green
  'ninjacart': {
    name: 'Ninjacart',
    primary: '#3BB77E',
    secondary: '#258055',
    accent: '#3BB77E',
    border: '#3BB77E',
    surfaceTint: 'rgba(59, 183, 126, 0.08)'
  },
  // Perfios: Deep Institutional Navy Blue
  'perfios': {
    name: 'Perfios',
    primary: '#1A365D',
    secondary: '#0F223D',
    accent: '#3182CE',
    border: '#3182CE',
    surfaceTint: 'rgba(49, 130, 206, 0.08)'
  },
  // Uniphore: Conversational Violet
  'uniphore': {
    name: 'Uniphore',
    primary: '#6C5CE7',
    secondary: '#4834D4',
    accent: '#6C5CE7',
    border: '#6C5CE7',
    surfaceTint: 'rgba(108, 92, 231, 0.08)'
  },
  // Cult.fit / Curefit: Electric Magenta Pink
  'curefit': {
    name: 'Cult.fit',
    primary: '#FF3278',
    secondary: '#C71050',
    accent: '#FF3278',
    border: '#FF3278',
    surfaceTint: 'rgba(255, 50, 120, 0.08)'
  },
  'cultfit': {
    name: 'Cult.fit',
    primary: '#FF3278',
    secondary: '#C71050',
    accent: '#FF3278',
    border: '#FF3278',
    surfaceTint: 'rgba(255, 50, 120, 0.08)'
  },
  // Unacademy: Unacademy Green
  'unacademy': {
    name: 'Unacademy',
    primary: '#08BD80',
    secondary: '#047C53',
    accent: '#08BD80',
    border: '#08BD80',
    surfaceTint: 'rgba(8, 189, 128, 0.08)'
  },
  // upGrad: upGrad Crimson
  'upgrad': {
    name: 'upGrad',
    primary: '#EE2C3C',
    secondary: '#B51522',
    accent: '#EE2C3C',
    border: '#EE2C3C',
    surfaceTint: 'rgba(238, 44, 60, 0.08)'
  },
  // BrowserStack: Cobalt Cloud Blue
  'browserstack': {
    name: 'BrowserStack',
    primary: '#0066FF',
    secondary: '#0047B3',
    accent: '#0066FF',
    border: '#0066FF',
    surfaceTint: 'rgba(0, 102, 255, 0.08)'
  }
}

/**
 * Validates a 3 or 6 digit hex color string.
 */
function isValidHex(hex: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)
}

/**
 * Calculates WCAG 2.1 relative luminance and returns high-contrast text color (#FFFFFF or #0F172A).
 */
export function getContrastTextColor(hexColor: string): string {
  if (!isValidHex(hexColor)) return '#FFFFFF'
  
  let hex = hexColor.replace('#', '')
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('')
  }
  
  const r = parseInt(hex.substring(0, 2), 16) / 255
  const g = parseInt(hex.substring(2, 4), 16) / 255
  const b = parseInt(hex.substring(4, 6), 16) / 255
  
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  
  // Return dark text for light backgrounds, white for darker backgrounds
  return luminance > 0.42 ? '#0F172A' : '#FFFFFF'
}

/**
 * Deterministically derives an accessible, pleasant brand color from a string seed.
 * Ensures the color stays stable across re-renders and page refreshes.
 * Calibrated for restrained saturation (55-65%) and accessible lightness (44-50%).
 */
export function deriveStableFallbackColor(seed: string): { primary: string; secondary: string; accent: string; surfaceTint: string } {
  let hash = 0
  const str = seed.toLowerCase().trim()
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i)
    hash |= 0 // 32bit integer
  }
  
  const hue = Math.abs(hash) % 360
  const sat = 58
  const light = 46
  
  // Convert HSL to Hex
  const h = hue / 360
  const s = sat / 100
  const l = light / 100
  
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1/6) return p + (q - p) * 6 * t
    if (t < 1/2) return q
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6
    return p
  }
  
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  
  const r = Math.round(hue2rgb(p, q, h + 1/3) * 255)
  const g = Math.round(hue2rgb(p, q, h) * 255)
  const b = Math.round(hue2rgb(p, q, h - 1/3) * 255)
  
  const toHex = (c: number) => c.toString(16).padStart(2, '0')
  const primaryHex = `#${toHex(r)}${toHex(g)}${toHex(b)}`
  
  // Secondary is darker shade (-12% lightness)
  const lDark = Math.max(0.18, l - 0.12)
  const qD = lDark < 0.5 ? lDark * (1 + s) : lDark + s - lDark * s
  const pD = 2 * lDark - qD
  const rD = Math.round(hue2rgb(pD, qD, h + 1/3) * 255)
  const gD = Math.round(hue2rgb(pD, qD, h) * 255)
  const bD = Math.round(hue2rgb(pD, qD, h - 1/3) * 255)
  const secondaryHex = `#${toHex(rD)}${toHex(gD)}${toHex(bD)}`

  return {
    primary: primaryHex,
    secondary: secondaryHex,
    accent: primaryHex,
    surfaceTint: `rgba(${r}, ${g}, ${b}, 0.08)`
  }
}

/**
 * Returns the comprehensive company brand theme configuration.
 * Safely validates inputs and generates isolated CSS custom properties.
 */
export function getCompanyBrandTheme(input?: string | { id?: string; slug?: string; name?: string; logo_url?: string | null }): CompanyBrandTheme {
  let slug = ''
  let name = ''
  let id = ''
  let logoUrl: string | null = null

  if (typeof input === 'string') {
    slug = input.toLowerCase().trim()
    name = input
    id = slug
  } else if (input && typeof input === 'object') {
    slug = (input.slug || input.name || '').toLowerCase().trim()
    name = input.name || slug
    id = input.id || slug
    logoUrl = input.logo_url || null
  }

  // Normalize slug for lookup (remove hyphens, spaces, special chars)
  const lookupKey = slug.toLowerCase().replace(/[^a-z0-9]/g, '')
  
  // Find match in verified dictionary
  let matchedDef: VerifiedBrandDef | undefined
  for (const [key, def] of Object.entries(VERIFIED_COMPANY_BRANDS)) {
    const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (lookupKey === cleanKey || slug === key) {
      matchedDef = def
      break
    }
  }

  if (matchedDef) {
    const primary = isValidHex(matchedDef.primary) ? matchedDef.primary : '#8B5CF6'
    const secondary = isValidHex(matchedDef.secondary) ? matchedDef.secondary : '#6D28D9'
    const accent = isValidHex(matchedDef.accent) ? matchedDef.accent : primary
    const textOnBrand = getContrastTextColor(primary)
    const surfaceTint = matchedDef.surfaceTint || `${primary}15`

    return {
      companyId: id || slug,
      companyName: name || matchedDef.name,
      slug,
      logoUrl,
      primaryColor: primary,
      secondaryColor: secondary,
      accentColor: accent,
      surfaceTint,
      textOnBrand,
      brandColorSource: 'verified_palette',
      brandColorVerified: true,
      cssVars: {
        '--company-primary': primary,
        '--company-secondary': secondary,
        '--company-accent': accent,
        '--company-surface-tint': surfaceTint,
        '--company-text': textOnBrand,
        '--company-border': matchedDef.border || accent
      }
    }
  }

  // Fallback to stable derived color for unverified startups
  const fallback = deriveStableFallbackColor(slug || name || 'startup')
  const textOnBrand = getContrastTextColor(fallback.primary)

  return {
    companyId: id || slug,
    companyName: name || 'Indian Startup',
    slug,
    logoUrl,
    primaryColor: fallback.primary,
    secondaryColor: fallback.secondary,
    accentColor: fallback.accent,
    surfaceTint: fallback.surfaceTint,
    textOnBrand,
    brandColorSource: 'derived_stable',
    brandColorVerified: false,
    cssVars: {
      '--company-primary': fallback.primary,
      '--company-secondary': fallback.secondary,
      '--company-accent': fallback.accent,
      '--company-surface-tint': fallback.surfaceTint,
      '--company-text': textOnBrand,
      '--company-border': fallback.accent
    }
  }
}

/**
 * Backwards compatible helper for existing component references.
 */
export function getCompanyBrandAccent(slug?: string): { color: string; border: string; isVerifiedBrand: boolean } {
  if (!slug) {
    return { color: '#64748B', border: '#64748B', isVerifiedBrand: false }
  }
  const theme = getCompanyBrandTheme(slug)
  return {
    color: theme.primaryColor,
    border: theme.accentColor,
    isVerifiedBrand: theme.brandColorVerified
  }
}

export interface DomainMeta {
  name: string
  slug: string
  icon: string
  colorClass: string
  chipClass: string
  description?: string
  queryUrl?: string
}

export const DOMAIN_METAS: Record<string, DomainMeta> = {
  'ai-ml': {
    name: 'AI & Machine Learning',
    slug: 'ai-ml',
    icon: 'ðŸ¤–',
    colorClass: 'text-purple-400',
    chipClass: 'domain-chip-ai',
    description: 'Generative AI, Computer Vision, Indic LLMs & Automation',
    queryUrl: '/jobs?role_category=AI+%26+Machine+Learning'
  },
  'backend': {
    name: 'Backend & Full Stack',
    slug: 'backend',
    icon: 'ðŸ’»',
    colorClass: 'text-blue-400',
    chipClass: 'domain-chip-backend',
    description: 'APIs, Distributed Systems, Cloud & Full Stack',
    queryUrl: '/jobs?role_category=Software+%26+Backend'
  },
  'fintech': {
    name: 'Fintech & Payments',
    slug: 'fintech',
    icon: 'ðŸ’³',
    colorClass: 'text-emerald-400',
    chipClass: 'domain-chip-fintech',
    description: 'Payments, Neobanking, Lending & Wealth Management',
    queryUrl: '/jobs?industry=fintech'
  },
  'saas': {
    name: 'B2B SaaS',
    slug: 'saas',
    icon: 'â˜ï¸',
    colorClass: 'text-teal-400',
    chipClass: 'domain-chip-saas',
    description: 'Enterprise workflows, Developer Tools & Cloud Software',
    queryUrl: '/jobs?industry=saas'
  },
  'data': {
    name: 'Data Analytics',
    slug: 'data',
    icon: 'ðŸ“Š',
    colorClass: 'text-cyan-400',
    chipClass: 'domain-chip-data',
    description: 'Data Engineering, BI, Analytics & Pipelines',
    queryUrl: '/jobs?role_category=Data+%26+Analytics'
  },
  'product': {
    name: 'Product Management',
    slug: 'product',
    icon: 'ðŸŽ¯',
    colorClass: 'text-amber-400',
    chipClass: 'domain-chip-product',
    description: 'Product Strategy, UX Roadmap & Technical PM',
    queryUrl: '/jobs?role_category=Product+%26+Design'
  },
  'marketing': {
    name: 'Marketing & Growth',
    slug: 'marketing',
    icon: 'ðŸš€',
    colorClass: 'text-pink-400',
    chipClass: 'domain-chip-growth',
    description: 'Performance Marketing, Developer Relations & Growth',
    queryUrl: '/jobs?role_category=Marketing+%26+Sales'
  },
  'fresher': {
    name: 'Fresher Graduate Roles',
    slug: 'fresher',
    icon: 'ðŸŽ“',
    colorClass: 'text-emerald-400',
    chipClass: 'domain-chip-fresher',
    description: '0 Years / Early Career / Campus Graduate Openings',
    queryUrl: '/jobs?fresher_only=true'
  },
  'edtech': {
    name: 'EdTech & Upskilling',
    slug: 'edtech',
    icon: 'ðŸ“š',
    colorClass: 'text-orange-400',
    chipClass: 'domain-chip-edtech',
    description: 'Online Learning, Higher Education & Career Acceleration',
    queryUrl: '/jobs?industry=edtech'
  },
  'healthtech': {
    name: 'HealthTech & Bio',
    slug: 'healthtech',
    icon: 'ðŸ©º',
    colorClass: 'text-rose-400',
    chipClass: 'domain-chip-healthtech',
    description: 'Digital Health, Diagnostics, Telemedicine & Wellness',
    queryUrl: '/jobs?industry=healthtech'
  },
  'hrtech': {
    name: 'HRTech & Payroll',
    slug: 'hrtech',
    icon: 'ðŸ‘¥',
    colorClass: 'text-pink-400',
    chipClass: 'domain-chip-hrtech',
    description: 'Talent Acquisition, People Operations & Global Payroll',
    queryUrl: '/jobs?industry=hrtech'
  }
}

export function getDomainMeta(slugOrName?: string): DomainMeta {
  if (!slugOrName) {
    return {
      name: 'Technology',
      slug: 'tech',
      icon: 'ðŸš€',
      colorClass: 'text-blue-400',
      chipClass: 'domain-chip-saas'
    }
  }
  const key = slugOrName.toLowerCase().replace(/[\s&/]+/g, '-')
  for (const [k, meta] of Object.entries(DOMAIN_METAS)) {
    if (k === key || meta.slug === key || meta.name.toLowerCase().includes(key)) {
      return meta
    }
  }
  return {
    name: slugOrName,
    slug: key,
    icon: 'âš¡',
    colorClass: 'text-blue-400',
    chipClass: 'domain-chip-saas'
  }
}
