import { apiClient } from './api-client'
import { AuthResponse, User, SavedJob, JobAlert, AlertsFeedResponse } from '@/types'

const TOKEN_KEY = 'startupjobs_auth_token'
const USER_KEY = 'startupjobs_auth_user'

export class AuthService {
  static getToken(): string | null {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(TOKEN_KEY)
  }

  static setToken(token: string): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(TOKEN_KEY, token)
  }

  static getUser(): User | null {
    if (typeof window === 'undefined') return null
    const data = localStorage.getItem(USER_KEY)
    if (!data) return null
    try {
      return JSON.parse(data)
    } catch {
      return null
    }
  }

  static setUser(user: User): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  }

  static logout(): void {
    if (typeof window === 'undefined') return
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    window.dispatchEvent(new Event('auth-change'))
  }

  static getAuthHeaders(): HeadersInit {
    const token = this.getToken()
    if (!token) return {}
    return {
      Authorization: `Bearer ${token}`
    }
  }

  static async register(data: {
    name: string
    email: string
    password: string
    role?: string
    preferred_roles?: string
    preferred_cities?: string
  }): Promise<AuthResponse> {
    const res = await apiClient<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    })
    this.setToken(res.access_token)
    this.setUser(res.user)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-change'))
    }
    return res
  }

  static async login(creds: { email: string; password: string; remember_me?: boolean }): Promise<AuthResponse> {
    const res = await apiClient<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(creds)
    })
    this.setToken(res.access_token)
    this.setUser(res.user)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-change'))
    }
    return res
  }

  static async getProfile(): Promise<User> {
    const user = await apiClient<User>('/auth/me', {
      headers: this.getAuthHeaders()
    })
    this.setUser(user)
    return user
  }

  static async updateProfile(data: {
    name?: string
    preferred_roles?: string
    preferred_cities?: string
    skills?: string
  }): Promise<User> {
    const updated = await apiClient<User>('/auth/me', {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data)
    })
    this.setUser(updated)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-change'))
    }
    return updated
  }

  static async forgotPassword(email: string): Promise<{ message: string }> {
    return apiClient('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    })
  }

  static async resetPassword(data: { token: string; new_password: string }): Promise<{ message: string }> {
    return apiClient('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data)
    })
  }

  static async getSavedJobs(): Promise<SavedJob[]> {
    return apiClient<SavedJob[]>('/auth/saved-jobs', {
      headers: this.getAuthHeaders()
    })
  }

  static async saveJob(jobId: string): Promise<SavedJob> {
    return apiClient<SavedJob>(`/auth/saved-jobs/${jobId}`, {
      method: 'POST',
      headers: this.getAuthHeaders()
    })
  }

  static async unsaveJob(jobId: string): Promise<{ message: string }> {
    return apiClient<{ message: string }>(`/auth/saved-jobs/${jobId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders()
    })
  }

  static async getAlerts(): Promise<JobAlert[]> {
    return apiClient<JobAlert[]>('/auth/alerts', {
      headers: this.getAuthHeaders()
    })
  }

  static async createAlert(payload: {
    title: string
    query?: string
    city?: string
    work_mode?: string
    fresher_only?: boolean
    frequency?: string
  }): Promise<JobAlert> {
    return apiClient<JobAlert>('/auth/alerts', {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    })
  }

  static async updateAlert(alertId: string, payload: { is_active?: boolean; frequency?: string }): Promise<JobAlert> {
    return apiClient<JobAlert>(`/auth/alerts/${alertId}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    })
  }

  static async deleteAlert(alertId: string): Promise<{ message: string }> {
    return apiClient<{ message: string }>(`/auth/alerts/${alertId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders()
    })
  }

  static async getAlertsFeed(): Promise<AlertsFeedResponse> {
    return apiClient<AlertsFeedResponse>('/auth/alerts/feed', {
      headers: this.getAuthHeaders()
    })
  }
}
