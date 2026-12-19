export interface IndustryBrief {
  id: string
  name: string
  slug: string
  is_primary?: boolean
}

export interface CompanyOfficeLocationItem {
  id: string
  company_id: string
  office_name?: string | null
  office_type: 'headquarters' | 'registered_office' | 'branch' | 'operating_office' | string
  address?: string | null
  complete_address?: string | null
  locality?: string | null
  city?: string | null
  district?: string | null
  state?: string | null
  country: string
  latitude?: number | null
  longitude?: number | null
  source_url?: string | null
  verification_status: string
  last_checked_at?: string | null
}

export interface CompanyListItem {
  id: string
  slug: string
  name: string
  logo_url?: string | null
  website_url?: string | null
  short_description?: string | null
  product_name?: string | null
  company_stage?: string | null
  city?: string | null
  state?: string | null
  careers_url?: string | null
  verification_status: string
  dpiit_recognition_status?: string
  job_availability?: 'AVAILABLE' | 'NOT AVAILABLE' | 'VERIFICATION REQUIRED' | string
  hiring_source?: string | null
  last_job_check?: string | null
  founders?: string | null
  last_verified_at?: string | null
  active_jobs_count: number
  industries: IndustryBrief[]
  headquarters_location_id?: string | null
  company_logo_source?: string | null
  company_illustration_url?: string | null
  company_illustration_source?: string | null
  illustration_style?: string | null
  brand_primary_color?: string | null
  brand_color_source?: string | null
  image_verification_status?: string | null
  office_locations?: CompanyOfficeLocationItem[]
}

export interface CompanyDetail extends CompanyListItem {
  description?: string | null
  product_description?: string | null
  business_model?: string | null
  employee_range?: string | null
  founded_year?: number | null
  office_address?: string | null
  latitude?: number | null
  longitude?: number | null
  map_url?: string | null
  contact_page_url?: string | null
  linkedin_url?: string | null
  twitter_url?: string | null
  source_url?: string | null
  created_at: string
  updated_at: string
}

export interface CompanyBrief {
  id: string
  slug: string
  name: string
  logo_url?: string | null
  website_url?: string | null
  careers_url?: string | null
  city?: string | null
  state?: string | null
  verification_status: string
}

export interface JobListItem {
  id: string
  title: string
  department?: string | null
  role_category?: string | null
  experience_min?: number | null
  experience_max?: number | null
  experience_label?: string | null
  fresher_eligible?: boolean | null
  eligibility_label?: string | null
  employment_type?: string | null
  work_mode?: string | null
  city?: string | null
  state?: string | null
  location_text?: string | null
  salary_min?: number | null
  salary_max?: number | null
  salary_currency?: string | null
  salary_period?: string | null
  required_skills: string[]
  company_website_url?: string | null
  company_careers_url?: string | null
  job_details_url?: string | null
  application_url?: string | null
  careers_url?: string | null
  source_platform?: string | null
  status: string
  verification_status?: string | null
  last_verified_at?: string | null
  last_successful_verification?: string | null
  first_seen_at: string
  company: CompanyBrief
}

export interface JobDetail extends JobListItem {
  description?: string | null
  responsibilities?: string | null
  required_qualifications?: string | null
  preferred_qualifications?: string | null
  preferred_skills: string[]
  education_requirements?: string | null
  certifications?: string | null
  work_authorization?: string | null
  verification_error_details?: string | null
  source_url?: string | null
  posted_at?: string | null
  application_deadline?: string | null
  created_at: string
  updated_at: string
}

export interface ApplyCheckResponse {
  can_apply: boolean
  job_id: string
  title: string
  company_name: string
  verification_status: string
  application_url?: string | null
  fallback_careers_url?: string | null
  reason?: string | null
  last_verified_at?: string | null
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  items: T[]
  pagination: PaginationMeta
}

export interface Statistics {
  india_dpiit_recognized_startups?: number
  dpiit_count_as_of?: string
  dpiit_source_url?: string
  total_companies: number
  verified_companies: number
  companies_hiring?: number
  total_open_jobs?: number
  verified_open_jobs?: number
  total_jobs: number
  verified_jobs?: number
  live_verified_jobs?: number
  fresher_jobs: number
  internship_jobs?: number
  fresher_friendly_jobs?: number
  total_cities: number
  states_covered?: number
  total_industries: number
  companies_with_careers_pages?: number
  companies_with_careers_page?: number
  dpiit_national_benchmark?: number
  dpiit_benchmark_label?: string
  dpiit_benchmark_source?: string
  dpiit_benchmark_date?: string
  metric_definitions?: Record<string, string>
  last_updated?: string | null
}

export interface FeaturedJobsResponse {
  items: JobListItem[]
  distinct_companies: number
  total_eligible: number
}

export interface StateBenchmarkItem {
  state: string
  code: string
  region_type: string
  dpiit_recognised_count: number
  startupatlas_verified_companies: number
  startupatlas_register_records: number
  open_verified_jobs: number
}

export interface DpiitBenchmarksResponse {
  snapshot_date: string
  source: string
  national_dpiit_total_june_2026: number
  total_states_and_uts: number
  regions: StateBenchmarkItem[]
}

export interface IndustryCount {
  id: string
  name: string
  slug: string
  description?: string | null
  company_count: number
}

export interface LocationCount {
  city: string
  state: string
  company_count: number
  job_count: number
  open_jobs_count?: number
}

export interface RecruitmentContact {
  id: string
  company_id: string
  contact_type: string
  name?: string | null
  title?: string | null
  value: string
  source_url?: string | null
  verification_status: string
  last_verified_at?: string | null
  created_at: string
}

export interface User {
  id: string
  name: string
  email: string
  role: string
  preferred_roles?: string | null
  preferred_cities?: string | null
  skills?: string | null
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface SavedJob {
  id: string
  job_id: string
  created_at: string
  job: JobListItem
}

export interface JobAlert {
  id: string
  title: string
  query?: string | null
  city?: string | null
  work_mode?: string | null
  fresher_only: boolean
  frequency: 'instant' | 'daily' | 'weekly' | string
  is_active: boolean
  matched_jobs_count: number
  created_at: string
}

export interface AlertsFeedResponse {
  saved_jobs_count: number
  active_alerts_count: number
  total_matched_jobs: number
  alerts: JobAlert[]
}

export interface EducationEntry {
  degree: string
  field_of_study?: string | null
  institution: string
  graduation_year?: string | null
}

export interface SkillsData {
  languages: string[]
  frameworks: string[]
  tools: string[]
  technical_skills: string[]
}

export interface ExperienceEntry {
  title: string
  company: string
  duration?: string | null
  type: 'work' | 'internship' | string
  description?: string | null
}

export interface ProjectEntry {
  name: string
  description?: string | null
  tech_stack: string[]
  url?: string | null
}

export interface JobPreferences {
  target_roles: string[]
  preferred_cities: string[]
  preferred_states: string[]
  all_india: boolean
  work_modes: string[]
  employment_types: string[]
}

export interface ExtractedResumeData {
  full_name?: string | null
  email?: string | null
  phone?: string | null
  location_city?: string | null
  location_state?: string | null
  linkedin_url?: string | null
  github_url?: string | null
  portfolio_url?: string | null
  education: EducationEntry[]
  skills: SkillsData
  experience: ExperienceEntry[]
  projects: ProjectEntry[]
  certifications: string[]
  achievements: string[]
  experience_years: number
  experience_level: string
  extraction_method: string
}

export interface ResumeItem {
  id: string
  user_id: string
  filename: string
  content_type: string
  file_size_bytes: number
  file_hash: string
  version: number
  review_status: 'pending_review' | 'confirmed' | string
  is_active: boolean
  extracted_data?: ExtractedResumeData | null
  created_at: string
  updated_at: string
}

export interface CandidateProfile {
  id: string
  user_id: string
  active_resume_id?: string | null
  full_name?: string | null
  email?: string | null
  phone?: string | null
  location_city?: string | null
  location_state?: string | null
  linkedin_url?: string | null
  github_url?: string | null
  portfolio_url?: string | null
  education: EducationEntry[]
  skills: SkillsData
  experience: ExperienceEntry[]
  projects: ProjectEntry[]
  certifications: string[]
  achievements: string[]
  experience_years: number
  experience_level?: string | null
  preferences: JobPreferences
  is_confirmed: boolean
  onboarding_completed: boolean
  confirmed_at?: string | null
  updated_at: string
}

export interface OnboardingQuestion {
  id: string
  question: string
  options: string[]
  allow_custom: boolean
  multi_select: boolean
  prefilled_value?: any
}

export interface OnboardingState {
  onboarding_completed: boolean
  profile_confirmed: boolean
  missing_questions: OnboardingQuestion[]
  current_preferences: JobPreferences
}

export interface AISearchResponse {
  assistant_message: string
  follow_up_question?: string | null
  total_found: number
  jobs: JobListItem[]
}

export interface ScoreBreakdown {
  skills_score: number
  role_score: number
  experience_score: number
  education_score: number
  projects_score: number
  location_score: number
}

export interface SkillGapDetail {
  skills_matched: string[]
  skills_missing_required: string[]
  skills_missing_preferred: string[]
  experience_compatibility: string
  education_compatibility: string
  location_compatibility: string
  learning_suggestions: string[]
}

export interface JobRecommendationItem {
  id: string
  job_id: string
  match_score: number
  match_category: 'excellent' | 'good' | 'potential' | string
  mandatory_eligible: boolean
  mandatory_gaps: string[]
  score_breakdown: ScoreBreakdown
  skill_gap: SkillGapDetail
  reasons: string[]
  alternative_role_reason?: string | null
  recommended_at: string
  job: JobListItem
}

export interface RecommendationsResponse {
  last_updated_at?: string | null
  total: number
  excellent_count: number
  good_count: number
  potential_count: number
  items: JobRecommendationItem[]
}

export interface ResumeDiscoveryResponse {
  resume: ResumeItem
  profile: CandidateProfile
  recommendations: RecommendationsResponse
  jobs_analyzed: number
  provisional: boolean
  is_guest?: boolean
}

export interface GuestResumeDiscoveryResponse {
  filename: string
  file_size_bytes: number
  is_guest: boolean
  provisional: boolean
  profile: CandidateProfile
  recommendations: RecommendationsResponse
  jobs_analyzed: number
}

export interface GmailStatus {
  connected: boolean
  oauth_configured: boolean
  gmail_address?: string | null
  status: string
  scopes?: string | null
  last_authorized_at?: string | null
  last_error?: string | null
}

export interface ApplicationAuditItem {
  id: string
  event_type: string
  result: string
  details?: string | null
  error_info?: string | null
  created_at: string
}

export interface JobApplicationItem {
  id: string
  user_id: string
  job_id: string
  resume_id?: string | null
  company_name: string
  job_title: string
  location_text?: string | null
  recipient_email?: string | null
  hr_source_page?: string | null
  hr_verification_status?: string | null
  application_method: 'email_application' | 'official_ats_application' | string
  application_url?: string | null
  email_subject?: string | null
  email_body?: string | null
  cover_letter?: string | null
  attachment_hash?: string | null
  ai_match_score?: number | null
  approval_status: string
  sending_status: string
  application_status?: string
  status_updated_at?: string | null
  status_source?: string | null
  external_confirmed_at?: string | null
  employer_viewed_at?: string | null
  user_status?: string | null
  interview_date?: string | null
  follow_up_date?: string | null
  notes?: string | null
  gmail_message_id?: string | null
  error_message?: string | null
  submitted_at?: string | null
  created_at: string
  updated_at: string
  audits: ApplicationAuditItem[]
  status_events?: ApplicationStatusEventItem[]
  notifications?: ApplicationNotificationItem[]
}

export interface ApplicationStatusEventItem {
  id: string
  application_id: string
  previous_status?: string | null
  new_status: string
  event_type: string
  update_source: string
  updated_by_user_id?: string | null
  updated_by_role: string
  notes?: string | null
  evidence_ref?: string | null
  created_at: string
}

export interface ApplicationNotificationItem {
  id: string
  user_id: string
  application_id: string
  status_event_id?: string | null
  recipient_email: string
  notification_type: string
  title: string
  message: string
  is_read: boolean
  delivery_status: string
  provider_message_id?: string | null
  retry_count: number
  error_details?: string | null
  sent_at?: string | null
  created_at: string
}

export interface NotificationPreference {
  email_enabled: boolean
  in_app_enabled: boolean
  notify_on_submitted: boolean
  notify_on_under_review: boolean
  notify_on_shortlisted: boolean
  notify_on_interview: boolean
  notify_on_decision: boolean
}

export interface NotificationsFeedResponse {
  unread_count: number
  total: number
  items: ApplicationNotificationItem[]
}

export interface ApplicationsDashboard {
  total_applications: number
  draft_count: number
  awaiting_confirmation_count: number
  approved_count: number
  sent_count: number
  failed_count: number
  rejected_count: number
  ats_opened_count: number
  saved_count?: number
  ready_to_apply_count?: number
  submitted_count?: number
  viewed_count?: number
  under_review_count?: number
  shortlisted_count?: number
  interview_count?: number
  offer_count?: number
  selected_count?: number
  withdrawn_count?: number
  unread_notifications_count?: number
  items: JobApplicationItem[]
}
