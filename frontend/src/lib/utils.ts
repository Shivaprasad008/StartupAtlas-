export function formatSalary(min?: number | null, max?: number | null, currency = 'INR', period = 'annual'): string {
  if (!min && !max) return 'Not disclosed'
  
  const formatNum = (val: number) => {
    if (currency === 'INR') {
      if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)} Cr`
      if (val >= 100000) return `₹${(val / 100000).toFixed(1)} LPA`
      return `₹${val.toLocaleString('en-IN')}`
    }
    return `$${val.toLocaleString()}`
  }

  if (min && max) {
    if (min === max) return `${formatNum(min)} / ${period === 'monthly' ? 'mo' : 'yr'}`
    return `${formatNum(min)} - ${formatNum(max)} / ${period === 'monthly' ? 'mo' : 'yr'}`
  }
  if (min) return `From ${formatNum(min)}`
  if (max) return `Up to ${formatNum(max)}`
  return 'Not disclosed'
}

export function formatExperience(min?: number | null, max?: number | null, isFresher?: boolean | null): string {
  if (isFresher || min === 0) return 'Fresher Friendly (0 Exp)'
  if (min !== undefined && min !== null && max !== undefined && max !== null) {
    return `${min} - ${max} yrs`
  }
  if (min !== undefined && min !== null) return `${min}+ yrs`
  if (max !== undefined && max !== null) return `Up to ${max} yrs`
  return 'Not specified'
}

export function safeUrl(url?: string | null): string {
  if (!url) return '#'
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  return `https://${url}`
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ',
  j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', q: 'ᑫ', r: 'ʳ',
  s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
  A: 'ᴬ', B: 'ᴮ', C: 'ᶜ', D: 'ᴰ', E: 'ᴱ', F: 'ᶠ', G: 'ᴳ', H: 'ᴴ', I: 'ᴵ',
  J: 'ᴶ', K: 'ᴷ', L: 'ᴸ', M: 'ᴹ', N: 'ᴺ', O: 'ᴼ', P: 'ᴾ', Q: 'ᑫ', R: 'ᴿ',
  S: 'ˢ', T: 'ᵀ', U: 'ᵁ', V: 'ⱽ', W: 'ᵂ', X: 'ˣ', Y: 'ʸ', Z: 'ᶻ',
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', ':': '˸', '.': '·'
}

/**
 * Converts standard text into decorative Unicode superscript
 * Example: "Type something to start" -> "ᵀʸᵖᵉ ˢᵒᵐᵉᵗʰⁱⁿᵍ ᵗᵒ ˢᵗᵃʳᵗ"
 */
export function toSuperscript(text: string): string {
  if (!text) return ''
  return text
    .split('')
    .map(char => SUPERSCRIPT_MAP[char] || char)
    .join('')
}

