import { apiClient } from './api-client'
import { AuthService } from './auth-service'
import { CandidateProfile, ResumeItem } from '@/types'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1'

export const ResumeService = {
  async uploadResume(file: File): Promise<ResumeItem> {
    const formData = new FormData()
    formData.append('file', file)

    const token = AuthService.getToken()
    const res = await fetch(`${API_BASE_URL}/resumes/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })

    if (!res.ok) {
      let msg = 'Failed to upload resume'
      try {
        const err = await res.json()
        if (err.detail) msg = err.detail
      } catch {}
      throw new Error(msg)
    }
    return res.json()
  },

  async listResumes(): Promise<ResumeItem[]> {
    return apiClient<ResumeItem[]>('/resumes', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async activateResume(resumeId: string): Promise<ResumeItem> {
    return apiClient<ResumeItem>(`/resumes/${resumeId}/activate`, {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async deleteResume(resumeId: string): Promise<{ success: boolean }> {
    return apiClient<{ success: boolean }>(`/resumes/${resumeId}`, {
      method: 'DELETE',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async getProfile(): Promise<CandidateProfile> {
    return apiClient<CandidateProfile>('/profile', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async updateAndConfirmProfile(payload: Partial<CandidateProfile> & { confirm_profile: boolean }): Promise<CandidateProfile> {
    return apiClient<CandidateProfile>('/profile', {
      method: 'PUT',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async deleteProfileAndResumes(): Promise<{ success: boolean }> {
    return apiClient<{ success: boolean }>('/profile', {
      method: 'DELETE',
      headers: AuthService.getAuthHeaders(),
    })
  },
}
