import { apiClient } from './api-client'
import { CompanyListItem, JobListItem } from '@/types'

export interface UnifiedSearchResult {
  query: string
  companies: CompanyListItem[]
  jobs: JobListItem[]
  total_companies: number
  total_jobs: number
}

export const SearchService = {
  async search(q: string, limit: number = 10): Promise<UnifiedSearchResult> {
    return apiClient<UnifiedSearchResult>(`/search?q=${encodeURIComponent(q)}&limit=${limit}`)
  }
}
