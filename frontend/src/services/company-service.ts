import { apiClient } from './api-client'
import { CompanyListItem, CompanyDetail, JobListItem, PaginatedResponse, RecruitmentContact } from '@/types'

export const CompanyService = {
  async getCompanies(params: {
    q?: string
    industry?: string
    city?: string
    state?: string
    stage?: string
    verification_status?: string
    job_availability?: string
    has_active_jobs?: boolean
    page?: number
    limit?: number
  } = {}): Promise<PaginatedResponse<CompanyListItem>> {
    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.industry) query.set('industry', params.industry)
    if (params.city) query.set('city', params.city)
    if (params.state) query.set('state', params.state)
    if (params.stage) query.set('stage', params.stage)
    if (params.verification_status) query.set('verification_status', params.verification_status)
    if (params.job_availability) query.set('job_availability', params.job_availability)
    if (params.has_active_jobs !== undefined) query.set('has_active_jobs', String(params.has_active_jobs))
    if (params.page) query.set('page', String(params.page))
    if (params.limit) query.set('limit', String(params.limit))

    const qs = query.toString()
    return apiClient<PaginatedResponse<CompanyListItem>>(`/companies${qs ? `?${qs}` : ''}`)
  },

  async getCompanyBySlug(slug: string): Promise<CompanyDetail> {
    return apiClient<CompanyDetail>(`/companies/${slug}`)
  },

  async getCompanyJobs(slug: string): Promise<JobListItem[]> {
    return apiClient<JobListItem[]>(`/companies/${slug}/jobs`)
  },

  async getCompanyContacts(slug: string): Promise<RecruitmentContact[]> {
    return apiClient<RecruitmentContact[]>(`/contacts/companies/${slug}/contacts`)
  }
}
