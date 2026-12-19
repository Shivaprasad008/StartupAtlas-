import { apiClient } from './api-client'
import { AuthService } from './auth-service'
import {
  ApplicationsDashboard,
  ApplicationStatusEventItem,
  GmailStatus,
  JobApplicationItem,
  NotificationPreference,
  NotificationsFeedResponse,
} from '@/types'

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

  async getDashboard(params?: {
    q?: string
    status?: string
    sort?: 'newest' | 'oldest'
  }): Promise<ApplicationsDashboard> {
    const qs = new URLSearchParams()
    if (params?.q) qs.set('q', params.q)
    if (params?.status) qs.set('status', params.status)
    if (params?.sort) qs.set('sort', params.sort)
    const query = qs.toString()
    return apiClient<ApplicationsDashboard>(`/applications${query ? `?${query}` : ''}`, {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async confirmExternalSubmission(
    appId: string,
    submitted: boolean,
    notes?: string
  ): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>(`/applications/${appId}/confirm-external`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify({ submitted, notes }),
    })
  },

  async withdrawApplication(appId: string): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>(`/applications/${appId}/withdraw`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async getTimeline(appId: string): Promise<ApplicationStatusEventItem[]> {
    return apiClient<ApplicationStatusEventItem[]>(`/applications/${appId}/timeline`, {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async getNotificationsFeed(): Promise<NotificationsFeedResponse> {
    return apiClient<NotificationsFeedResponse>('/applications/notifications/feed', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async markNotificationRead(notifId: string): Promise<{ success: boolean }> {
    return apiClient(`/applications/notifications/${notifId}/read`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async markAllNotificationsRead(): Promise<{ success: boolean }> {
    return apiClient('/applications/notifications/read-all', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async getNotificationPreferences(): Promise<NotificationPreference> {
    return apiClient<NotificationPreference>('/applications/notifications/preferences', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async updateNotificationPreferences(payload: NotificationPreference): Promise<NotificationPreference> {
    return apiClient<NotificationPreference>('/applications/notifications/preferences', {
      method: 'PUT',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async adminListApplications(adminKey: string, q?: string): Promise<JobApplicationItem[]> {
    const qs = q ? `?q=${encodeURIComponent(q)}` : ''
    return apiClient<JobApplicationItem[]>(`/applications/admin/all${qs}`, {
      headers: {
        ...AuthService.getAuthHeaders(),
        'x-admin-key': adminKey,
      },
    })
  },

  async adminUpdateEmployerStatus(
    appId: string,
    payload: { new_status: string; notes?: string; interview_date?: string; evidence_ref?: string },
    adminKey: string
  ): Promise<JobApplicationItem> {
    return apiClient<JobApplicationItem>(`/applications/${appId}/employer-status`, {
      method: 'POST',
      headers: {
        ...AuthService.getAuthHeaders(),
        'x-admin-key': adminKey,
      },
      body: JSON.stringify(payload),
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
