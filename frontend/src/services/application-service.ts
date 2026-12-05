import { apiClient } from './api-client'
import { AuthService } from './auth-service'
import { ApplicationsDashboard, GmailStatus, JobApplicationItem } from '@/types'

export const ApplicationService = {
  async getGmailStatus(): Promise<GmailStatus> {
    return apiClient<GmailStatus>('/gmail/status', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async getGmailConnectUrl(): Promise<{ auth_url: string }> {
    return apiClient<{ auth_url: string }>('/gmail/connect', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async disconnectGmail(): Promise<{ success: boolean }> {
    return apiClient<{ success: boolean }>('/gmail/disconnect', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async prepareApplication(payload: {
    job_id: string
    resume_id?: string
    custom_hr_email?: string
    cover_letter?: string
  }): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>('/applications/prepare', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async updateDraft(
    appId: string,
    payload: {
      email_subject?: string
      email_body?: string
      cover_letter?: string
      recipient_email?: string
    }
  ): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>(`/applications/${appId}/draft`, {
      method: 'PUT',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async requestConfirmation(appId: string): Promise<{
    application_id: string
    sending_status: string
    confirmation_sent_to: string
    message: string
  }> {
    return apiClient(`/applications/${appId}/request-confirmation`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async submitDecision(
    appId: string,
    decision: 'approve' | 'reject',
    token?: string
  ): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>(`/applications/${appId}/decision`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify({ decision, token }),
    })
  },

  async getDashboard(): Promise<ApplicationsDashboard> {
    return apiClient<ApplicationsDashboard>('/applications', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async updateStatus(
    appId: string,
    payload: {
      user_status?: string
      interview_date?: string
      follow_up_date?: string
      notes?: string
    }
  ): Promise<{ id: string; user_status?: string; interview_date?: string; follow_up_date?: string; notes?: string }> {
    return apiClient(`/applications/${appId}/status`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async deleteApplication(appId: string): Promise<{ success: boolean }> {
    return apiClient(`/applications/${appId}`, {
      method: 'DELETE',
      headers: AuthService.getAuthHeaders(),
    })
  },
}
