import { apiClient } from './api-client'
import { AuthService } from './auth-service'
import { AISearchResponse, OnboardingState, RecommendationsResponse } from '@/types'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1'

export interface ConversationSummaryItem {
  id: string
  title: string
  category: string
  is_archived: boolean
  resume_id?: string | null
  last_message_preview?: string | null
  created_at: string
  updated_at: string
}

export interface ChatResponsePayload {
  conversation_id: string
  title?: string | null
  category?: string
  assistant_message: string
  message_type?: string
  jobs: any[]
  skill_gaps: string[]
  suggested_actions: string[]
  resume_analysis?: any
  applications?: any[]
  guided_question?: any
  interview_prep?: any
  attachment?: any
}

export const AIService = {
  async checkHealth(): Promise<{
    status: string
    ai_available?: boolean
    provider: string
    model?: string | null
    gemini_configured: boolean
    live_jobs_count: number
  }> {
    return apiClient('/ai/health')
  },

  async getOnboardingState(): Promise<OnboardingState> {
    return apiClient<OnboardingState>('/ai/onboarding', {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async saveOnboardingAnswers(payload: {
    target_roles?: string[]
    preferred_cities?: string[]
    all_india?: boolean
    experience_level?: string
    work_modes?: string[]
    employment_types?: string[]
    mark_completed?: boolean
  }): Promise<OnboardingState> {
    return apiClient<OnboardingState>('/ai/onboarding', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async searchJobs(query: string, onlyResumeMatches = false): Promise<AISearchResponse> {
    return apiClient<AISearchResponse>('/ai/search', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify({ query, only_resume_matches: onlyResumeMatches, limit: 12 }),
    })
  },

  async getRecommendations(params: {
    category?: string
    fresher_only?: boolean
    city?: string
    work_mode?: string
    sort_by?: string
  } = {}): Promise<RecommendationsResponse> {
    const qs = new URLSearchParams()
    if (params.category) qs.set('category', params.category)
    if (params.fresher_only) qs.set('fresher_only', 'true')
    if (params.city) qs.set('city', params.city)
    if (params.work_mode) qs.set('work_mode', params.work_mode)
    if (params.sort_by) qs.set('sort_by', params.sort_by)
    const query = qs.toString()
    return apiClient<RecommendationsResponse>(`/recommendations${query ? `?${query}` : ''}`, {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async refreshRecommendations(): Promise<RecommendationsResponse> {
    return apiClient<RecommendationsResponse>('/recommendations/refresh', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async chat(
    message: string,
    conversationId?: string | null,
    options?: { category?: string; guided_step_key?: string; guided_answer?: string; signal?: AbortSignal }
  ): Promise<ChatResponsePayload> {
    return apiClient('/ai/chat', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      signal: options?.signal,
      body: JSON.stringify({
        message,
        conversation_id: conversationId || null,
        category: options?.category,
        guided_step_key: options?.guided_step_key,
        guided_answer: options?.guided_answer,
      }),
    })
  },

  async uploadAttachment(conversationId: string | null, file: File): Promise<ChatResponsePayload> {
    const formData = new FormData()
    formData.append('file', file)
    const token = AuthService.getToken()
    const targetId = conversationId || 'new'
    const res = await fetch(`${API_BASE_URL}/ai/conversations/${targetId}/attachments`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
    if (!res.ok) {
      let msg = 'Failed to upload resume into conversation'
      try {
        const err = await res.json()
        if (err.detail) msg = err.detail
      } catch {}
      throw new Error(msg)
    }
    return res.json()
  },

  async listConversations(params?: {
    category?: string
    include_archived?: boolean
    q?: string
  }): Promise<ConversationSummaryItem[]> {
    const qs = new URLSearchParams()
    if (params?.category && params.category !== 'all') qs.set('category', params.category)
    if (params?.include_archived) qs.set('include_archived', 'true')
    if (params?.q) qs.set('q', params.q)
    const query = qs.toString()
    return apiClient(`/ai/conversations${query ? `?${query}` : ''}`, {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async createConversation(title = 'New Career Chat', category = 'all'): Promise<ConversationSummaryItem> {
    return apiClient('/ai/conversations', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify({ title, category }),
    })
  },

  async updateConversation(
    id: string,
    payload: { title?: string; category?: string; is_archived?: boolean }
  ): Promise<ConversationSummaryItem> {
    return apiClient(`/ai/conversations/${id}`, {
      method: 'PATCH',
      headers: AuthService.getAuthHeaders(),
      body: JSON.stringify(payload),
    })
  },

  async getConversation(id: string): Promise<{
    id: string
    title: string
    category: string
    is_archived: boolean
    resume_id?: string | null
    attachments: any[]
    messages: any[]
  }> {
    return apiClient(`/ai/conversations/${id}`, {
      headers: AuthService.getAuthHeaders(),
    })
  },

  async deleteConversation(id: string): Promise<{ success: boolean }> {
    return apiClient(`/ai/conversations/${id}`, {
      method: 'DELETE',
      headers: AuthService.getAuthHeaders(),
    })
  },

  async resetPreferences(): Promise<OnboardingState> {
    return apiClient<OnboardingState>('/ai/preferences/reset', {
      method: 'POST',
      headers: AuthService.getAuthHeaders(),
    })
  },
}
