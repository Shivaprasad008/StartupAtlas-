'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, MapPin, ArrowRight } from 'lucide-react'

interface SearchBarProps {
  initialQuery?: string
  initialLocation?: string
  placeholder?: string
  className?: string
  onSearch?: (query: string, location: string) => void
}

const POPULAR_LOCATIONS = [
  'All India',
  'Bengaluru',
  'Hyderabad',
  'Delhi NCR',
  'Mumbai',
  'Pune',
  'Chennai',
  'Remote'
]

export default function SearchBar({
  initialQuery = '',
  initialLocation = 'All India',
  placeholder = 'Search companies, jobs, products, or skills...',
  className = '',
  onSearch
}: SearchBarProps) {
  const router = useRouter()
  const [query, setQuery] = useState(initialQuery)
  const [location, setLocation] = useState(initialLocation)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (onSearch) {
      onSearch(query, location)
      return
    }

    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (location && location !== 'All India') params.set('city', location)
    router.push(`/jobs?${params.toString()}`)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`glass-panel p-1.5 sm:p-2 rounded-xl border border-subtle shadow-lg relative flex flex-col sm:flex-row items-center gap-2 ${className}`}
      style={{
        boxShadow: '0 4px 24px -1px rgba(139, 92, 246, 0.08)'
      }}
    >
      {/* Search Input */}
      <div className="relative flex-1 w-full flex items-center">
        <Search className="absolute left-3.5 w-4 h-4 text-dim pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-3 py-2 text-xs sm:text-sm bg-transparent rounded-lg text-main placeholder-dim outline-none border border-transparent focus:border-primary/40"
        />
      </div>

      <div className="hidden sm:block w-px h-6 bg-border mx-1" />

      {/* Location Selector */}
      <div className="relative w-full sm:w-44 flex items-center">
        <MapPin className="absolute left-3 w-4 h-4 text-startup-coral pointer-events-none" />
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-surface/50 border border-subtle sm:border-none rounded-lg text-main outline-none cursor-pointer appearance-none"
        >
          {POPULAR_LOCATIONS.map((loc) => (
            <option key={loc} value={loc} className="bg-surface text-main">
              {loc}
            </option>
          ))}
        </select>
      </div>


      {/* Search Button */}
      <button
        type="submit"
        className="btn-primary w-full sm:w-auto text-xs py-2 px-5 flex items-center justify-center gap-1.5 flex-shrink-0"
      >
        <span>Search</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </form>
  )
}
