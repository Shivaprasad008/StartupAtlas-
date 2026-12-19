import { apiClient } from './api-client'
import { 
  JobListItem, 
  JobDetail, 
  PaginatedResponse, 
  FeaturedJobsResponse,
  DpiitBenchmarksResponse,
  Statistics, 
  IndustryCount, 
  LocationCount,
  ApplyCheckResponse 
} from '@/types'

export const JobService = {
  async getFeaturedJobs(params: {
    limit?: number
    max_per_company?: number
    q?: string
    role_category?: string
    fresher_only?: boolean
    employment_type?: string
    work_mode?: string
    city?: string
    state?: string
  } = {}): Promise<FeaturedJobsResponse> {
    const query = new URLSearchParams()
    if (params.limit) query.set('limit', String(params.limit))
    if (params.max_per_company) query.set('max_per_company', String(params.max_per_company))
    if (params.q) query.set('q', params.q)
    if (params.role_category) query.set('role_category', params.role_category)
    if (params.fresher_only) query.set('fresher_only', 'true')
    if (params.employment_type) query.set('employment_type', params.employment_type)
    if (params.work_mode) query.set('work_mode', params.work_mode)
    if (params.city) query.set('city', params.city)
    if (params.state) query.set('state', params.state)
    const qs = query.toString()
    return apiClient<FeaturedJobsResponse>(`/jobs/featured${qs ? `?${qs}` : ''}`)
  },

  async getStateBenchmarks(): Promise<DpiitBenchmarksResponse> {
    return apiClient<DpiitBenchmarksResponse>('/locations/dpiit-benchmarks')
  },
  async getJobs(params: {
    q?: string
    role_category?: string
    experience_level?: string
    fresher_only?: boolean
    employment_type?: string
    work_mode?: string
    city?: string
    state?: string
    skill?: string
    verified_only?: boolean
    page?: number
    limit?: number
  } = {}): Promise<PaginatedResponse<JobListItem>> {
    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.role_category) query.set('role_category', params.role_category)
    if (params.experience_level) query.set('experience_level', params.experience_level)
    if (params.fresher_only) query.set('fresher_only', 'true')
    if (params.employment_type) query.set('employment_type', params.employment_type)
    if (params.work_mode) query.set('work_mode', params.work_mode)
    if (params.city) query.set('city', params.city)
    if (params.state) query.set('state', params.state)
    if (params.skill) query.set('skill', params.skill)
    if (params.verified_only) query.set('verified_only', 'true')
    if (params.page) query.set('page', String(params.page))
    if (params.limit) query.set('limit', String(params.limit))

    const qs = query.toString()
    return apiClient<PaginatedResponse<JobListItem>>(`/jobs${qs ? `?${qs}` : ''}`)
  },

  async getJobById(id: string): Promise<JobDetail> {
    return apiClient<JobDetail>(`/jobs/${id}`)
  },

  async checkApply(id: string): Promise<ApplyCheckResponse> {
    return apiClient<ApplyCheckResponse>(`/jobs/${id}/apply`)
  },

  async reportBrokenLink(id: string, note?: string): Promise<{ success: boolean; message: string }> {
    const qs = note ? `?note=${encodeURIComponent(note)}` : ''
    return apiClient<{ success: boolean; message: string }>(`/jobs/${id}/report-broken${qs}`, {
      method: 'POST'
    })
  },

  async verifyJob(id: string): Promise<{ success: boolean; verification_status: string; http_status?: number }> {
    return apiClient<{ success: boolean; verification_status: string; http_status?: number }>(`/jobs/${id}/verify`, {
      method: 'POST'
    })
  },

  async getStats(): Promise<Statistics> {
    return apiClient<Statistics>('/stats')
  },

  async getIndustries(): Promise<IndustryCount[]> {
    return apiClient<IndustryCount[]>('/industries')
  },

  async getLocations(): Promise<LocationCount[]> {
    return apiClient<LocationCount[]>('/locations')
  },

  async getPanIndiaSummary(): Promise<any> {
    return apiClient<any>('/locations/summary')
  },

  async getCompanyOfficesMap(params?: {
    city?: string
    state?: string
    locality?: string
    industry?: string
    hiring_only?: boolean
  }): Promise<any> {
    const qs = new URLSearchParams()
    if (params?.city) qs.set('city', params.city)
    if (params?.state) qs.set('state', params.state)
    if (params?.locality) qs.set('locality', params.locality)
    if (params?.industry) qs.set('industry', params.industry)
    if (params?.hiring_only) qs.set('hiring_only', 'true')
    const query = qs.toString()
    return apiClient<any>(`/locations/company-offices${query ? `?${query}` : ''}`)
  },

  async getLocalities(params?: { city?: string; state?: string }): Promise<any[]> {
    const qs = new URLSearchParams()
    if (params?.city) qs.set('city', params.city)
    if (params?.state) qs.set('state', params.state)
    const query = qs.toString()
    return apiClient<any[]>(`/locations/localities${query ? `?${query}` : ''}`)
  }
}
