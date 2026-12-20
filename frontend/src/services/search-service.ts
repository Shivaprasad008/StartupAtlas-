import { API_BASE_URL } from './api-client'
import { CompanyListItem, JobListItem } from '@/types'

export interface SearchLocationItem {
  location_type: 'city' | 'state'
  city?: string | null
  state?: string | null
  label: string
  company_count: number
  job_count: number
}

export interface SearchIndustryItem {
  id: string
  name: string
  slug: string
  company_count: number
}

export interface UnifiedSearchResult {
  query: string
  companies: CompanyListItem[]
  jobs: JobListItem[]
  locations: SearchLocationItem[]
  industries: SearchIndustryItem[]
  total_companies: number
  total_jobs: number
  total_locations: number
  total_industries: number
  page: number
  limit: number
}

export const SearchService = {
  async search(
    q: string,
    limit: number = 10,
    page: number = 1,
    signal?: AbortSignal,
  ): Promise<UnifiedSearchResult> {
    const url = `${API_BASE_URL}/search?q=${encodeURIComponent(q)}&limit=${limit}&page=${page}`
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      signal,
    })
    if (!res.ok) {
      throw new Error(`Search failed (${res.status})`)
    }
    return (await res.json()) as UnifiedSearchResult
  },
}
