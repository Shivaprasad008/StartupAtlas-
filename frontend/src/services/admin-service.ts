import { apiClient } from './api-client'

export const AdminService = {
  async importCompaniesCsv(file: File, dryRun: boolean, adminKey: string): Promise<any> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('dry_run', String(dryRun))

    return apiClient<any>('/admin/import/companies', {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      },
      body: formData
    })
  },

  async importJobsCsv(file: File, dryRun: boolean, adminKey: string): Promise<any> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('dry_run', String(dryRun))

    return apiClient<any>('/admin/import/jobs', {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      },
      body: formData
    })
  },

  async getSyncRuns(adminKey: string): Promise<any[]> {
    return apiClient<any[]>('/admin/sync-runs', {
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async getSources(adminKey: string): Promise<any[]> {
    return apiClient<any[]>('/admin/sources', {
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async triggerSync(sourceId: string, adminKey: string): Promise<any> {
    return apiClient<any>(`/admin/sync/${sourceId}`, {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async syncAllCompanies(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/sync/all', {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async verifyAllJobs(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/verify/all', {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async verifyJob(jobId: string, adminKey: string): Promise<any> {
    return apiClient<any>(`/admin/verify/job/${jobId}`, {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async getBrokenLinks(adminKey: string): Promise<any[]> {
    return apiClient<any[]>('/admin/broken-links', {
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  async getVerificationSummary(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/verification-summary', {
      headers: {
        'x-admin-key': adminKey
      }
    })
  },

  getExportCsvUrl(adminKey: string): string {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1'
    return `${apiBase}/admin/export/verified-jobs-csv`
  },

  async getCoverage(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/coverage', {
      headers: { 'x-admin-key': adminKey }
    })
  },

  async syncStateCoverage(stateName: string, adminKey: string): Promise<any> {
    return apiClient<any>(`/admin/coverage/sync/${encodeURIComponent(stateName)}`, {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async syncAllCoverage(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/coverage/sync-all', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async getCompanyLocationsMonitor(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/company-locations', {
      headers: { 'x-admin-key': adminKey }
    })
  },

  async syncCompanyLocations(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/company-locations/sync', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async verifyCompanyOffice(officeId: string, adminKey: string): Promise<any> {
    return apiClient<any>(`/admin/company-locations/${officeId}/verify`, {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async generateCompanyAssets(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/company-assets/generate', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async getHiringSummary(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/hiring-summary', {
      headers: { 'x-admin-key': adminKey }
    })
  },

  async runHiringCheck(adminKey: string): Promise<any> {
    return apiClient<any>('/admin/hiring-check', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey }
    })
  },

  async importResearchFeed(records: any[], adminKey: string): Promise<any> {
    return apiClient<any>('/admin/import-research-data', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
      body: JSON.stringify(records)
    })
  }
}
