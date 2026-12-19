'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { ResumeService } from '@/services/resume-service'
import { CandidateProfile, ResumeItem } from '@/types'
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Plus,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Save,
} from 'lucide-react'

export default function ResumeCenterPage() {
  const router = useRouter()
  const [resumes, setResumes] = useState<ResumeItem[]>([])
  const [profile, setProfile] = useState<CandidateProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Editable form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [github, setGithub] = useState('')
  const [expYears, setExpYears] = useState(0)
  const [expLevel, setExpLevel] = useState('fresher')

  const [languagesText, setLanguagesText] = useState('')
  const [frameworksText, setFrameworksText] = useState('')
  const [toolsText, setToolsText] = useState('')
  const [techSkillsText, setTechSkillsText] = useState('')
  const [certificationsText, setCertificationsText] = useState('')
  const [achievementsText, setAchievementsText] = useState('')

  const [education, setEducation] = useState<{ degree: string; institution: string; graduation_year?: string | null }[]>([])
  const [experience, setExperience] = useState<{ title: string; company: string; duration?: string | null; type: string; description?: string | null }[]>([])
  const [projects, setProjects] = useState<{ name: string; description?: string | null; tech_stack: string[] }[]>([])

  const syncFormFromProfile = (p: CandidateProfile) => {
    setProfile(p)
    setFullName(p.full_name || '')
    setEmail(p.email || '')
    setPhone(p.phone || '')
    setCity(p.location_city || '')
    setStateName(p.location_state || '')
    setLinkedin(p.linkedin_url || '')
    setGithub(p.github_url || '')
    setExpYears(p.experience_years || 0)
    setExpLevel(p.experience_level || 'fresher')
    setLanguagesText((p.skills?.languages || []).join(', '))
    setFrameworksText((p.skills?.frameworks || []).join(', '))
    setToolsText((p.skills?.tools || []).join(', '))
    setTechSkillsText((p.skills?.technical_skills || []).join(', '))
    setCertificationsText((p.certifications || []).join('\n'))
    setAchievementsText((p.achievements || []).join('\n'))
    setEducation(p.education || [])
    setExperience(p.experience || [])
    setProjects(p.projects || [])
  }

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [resumeList, prof] = await Promise.all([
        ResumeService.listResumes(),
        ResumeService.getProfile(),
      ])
      setResumes(resumeList)
      syncFormFromProfile(prof)
    } catch (err: any) {
      setError(err.message || 'Failed to load Resume Center.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!AuthService.getUser()) {
      router.push('/login?redirect=/dashboard/resume')
      return
    }
    loadData()
  }, [router])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const uploaded = await ResumeService.uploadResume(file)
      const [resumeList, prof] = await Promise.all([
        ResumeService.listResumes(),
        ResumeService.getProfile(),
      ])
      setResumes(resumeList)
      // Populate form with newly extracted data so user can review & confirm
      if (uploaded.extracted_data) {
        const ext = uploaded.extracted_data
        syncFormFromProfile({
          ...prof,
          active_resume_id: uploaded.id,
          full_name: ext.full_name || prof.full_name,
          email: ext.email || prof.email,
          phone: ext.phone || prof.phone,
          location_city: ext.location_city || prof.location_city,
          location_state: ext.location_state || prof.location_state,
          linkedin_url: ext.linkedin_url || prof.linkedin_url,
          github_url: ext.github_url || prof.github_url,
          education: ext.education || [],
          skills: ext.skills || { languages: [], frameworks: [], tools: [], technical_skills: [] },
          experience: ext.experience || [],
          projects: ext.projects || [],
          certifications: ext.certifications || [],
          achievements: ext.achievements || [],
          experience_years: ext.experience_years || 0,
          experience_level: ext.experience_level || 'fresher',
          is_confirmed: false,
        })
      }
      setSuccessMsg(`Uploaded "${uploaded.filename}" (v${uploaded.version}). Please review extracted details and confirm below.`)
    } catch (err: any) {
      setError(err.message || 'Resume upload failed.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const splitCsv = (val: string) => val.split(',').map(s => s.trim()).filter(Boolean)
  const splitLines = (val: string) => val.split('\n').map(s => s.trim()).filter(Boolean)

  const handleSaveAndConfirm = async (confirm: boolean) => {
    setSaving(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const updated = await ResumeService.updateAndConfirmProfile({
        active_resume_id: profile?.active_resume_id || resumes.find(r => r.is_active)?.id || null,
        full_name: fullName,
        email,
        phone,
        location_city: city,
        location_state: stateName,
        linkedin_url: linkedin,
        github_url: github,
        education,
        skills: {
          languages: splitCsv(languagesText),
          frameworks: splitCsv(frameworksText),
          tools: splitCsv(toolsText),
          technical_skills: splitCsv(techSkillsText),
        },
        experience,
        projects,
        certifications: splitLines(certificationsText),
        achievements: splitLines(achievementsText),
        experience_years: Number(expYears) || 0,
        experience_level: expLevel,
        confirm_profile: confirm,
      })
      syncFormFromProfile(updated)
      const resumeList = await ResumeService.listResumes()
      setResumes(resumeList)
      setSuccessMsg(
        confirm
          ? 'Candidate profile confirmed and saved! Ready for AI job matching.'
          : 'Draft profile saved.'
      )
    } catch (err: any) {
      setError(err.message || 'Failed to save profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteResume = async (id: string) => {
    setError(null)
    try {
      await ResumeService.deleteResume(id)
      await loadData()
      setSuccessMsg('Resume deleted.')
    } catch (err: any) {
      setError(err.message || 'Failed to delete resume.')
    }
  }

  const handleDeleteAll = async () => {
    if (!confirm('Delete all uploaded resumes and extracted profile data?')) return
    setError(null)
    try {
      await ResumeService.deleteProfileAndResumes()
      await loadData()
      setSuccessMsg('All resumes and extracted profile data deleted.')
    } catch (err: any) {
      setError(err.message || 'Failed to delete profile data.')
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="glass-panel p-6 rounded-xl animate-pulse h-48" />
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            <FileText className="w-3.5 h-3.5" />
            <span>Resume Center & Profile Review</span>
          </div>
          <h1 className="text-2xl font-bold text-main font-heading">My Resume & Extracted Profile</h1>
          <p className="text-xs text-muted">
            Upload a PDF or DOCX resume. Review and confirm every extracted field before matching or applying.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="btn-secondary text-xs h-9 px-3 flex items-center gap-1.5">
            <span>Dashboard</span>
          </Link>
          <button
            onClick={handleDeleteAll}
            className="h-9 px-3 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete All Data</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Upload & Saved Versions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 glass-panel p-4 rounded-xl border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-main font-heading flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#2563EB]" />
            <span>Upload Resume (PDF / DOCX)</span>
          </h2>
          <label className="block border-2 border-dashed border-border hover:border-[#2563EB] rounded-xl p-5 text-center cursor-pointer transition-colors">
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
            <Upload className="w-6 h-6 text-[#2563EB] mx-auto mb-2" />
            <div className="text-xs font-semibold text-main">
              {uploading ? 'Analyzing resume...' : 'Click to upload PDF or DOCX (max 5 MB)'}
            </div>
            <div className="text-[11px] text-muted mt-1">
              Stored privately with SHA-256 verification. Never invents missing skills.
            </div>
          </label>
        </div>

        <div className="lg:col-span-7 glass-panel p-4 rounded-xl border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-main font-heading">Saved Resume Versions ({resumes.length})</h2>
          {resumes.length === 0 ? (
            <p className="text-xs text-muted py-4">No resumes uploaded yet.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {resumes.map(r => (
                <div
                  key={r.id}
                  className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                    r.is_active ? 'border-[#2563EB]/50 bg-indigo-500/5' : 'border-subtle bg-secondary/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-main truncate">
                      {r.filename} <span className="text-[10px] text-muted">v{r.version}</span>
                    </div>
                    <div className="text-[11px] text-muted flex items-center gap-2">
                      <span>{(r.file_size_bytes / 1024).toFixed(1)} KB</span>
                      <span>â€¢</span>
                      <span className={r.review_status === 'confirmed' ? 'text-emerald-500 font-medium' : 'text-amber-500 font-medium'}>
                        {r.review_status === 'confirmed' ? 'Confirmed' : 'Pending Review'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {!r.is_active && (
                      <button
                        onClick={async () => {
                          await ResumeService.activateResume(r.id)
                          await loadData()
                        }}
                        className="px-2 py-1 rounded bg-secondary hover:bg-secondary/80 text-[11px] font-medium text-main"
                      >
                        Set Active
                      </button>
                    )}
                    {r.is_active && (
                      <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-[#2563EB] text-[10px] font-bold">
                        ACTIVE
                      </span>
                    )}
                    <button
                      onClick={() => handleDeleteResume(r.id)}
                      className="p-1 text-muted hover:text-rose-500"
                      title="Delete resume"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Candidate Review & Edit Form */}
      <div className="glass-panel p-5 rounded-xl border border-subtle space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-subtle pb-3">
          <div>
            <h2 className="text-base font-bold text-main font-heading flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Review & Confirm Extracted Information</span>
            </h2>
            <p className="text-[11px] text-muted">
              Unconfirmed information is never used in job application emails.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              profile?.is_confirmed
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
            }`}
          >
            {profile?.is_confirmed ? 'Profile Confirmed' : 'Review Required'}
          </span>
        </div>

        {/* Contact & Basic Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Full Name</label>
            <input value={fullName} onChange={e => setFullName(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Email</label>
            <input value={email} onChange={e => setEmail(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Phone</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">City</label>
            <input value={city} onChange={e => setCity(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Experience Years</label>
            <input type="number" step="0.5" min="0" value={expYears} onChange={e => setExpYears(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Experience Level</label>
            <select value={expLevel} onChange={e => setExpLevel(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main">
              <option value="fresher">Fresher</option>
              <option value="internship">Internship Experience</option>
              <option value="0-1">0â€“1 years</option>
              <option value="1-3">1â€“3 years</option>
              <option value="3-5">3â€“5 years</option>
              <option value="5-10">5â€“10 years</option>
              <option value="10+">10+ years</option>
            </select>
          </div>
        </div>

        {/* Skills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Programming Languages (comma-separated)</label>
            <input value={languagesText} onChange={e => setLanguagesText(e.target.value)} placeholder="Python, SQL, TypeScript" className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Frameworks & Libraries</label>
            <input value={frameworksText} onChange={e => setFrameworksText(e.target.value)} placeholder="FastAPI, Django, React" className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Tools & Platforms</label>
            <input value={toolsText} onChange={e => setToolsText(e.target.value)} placeholder="Git, Docker, PostgreSQL" className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Technical Skills</label>
            <input value={techSkillsText} onChange={e => setTechSkillsText(e.target.value)} placeholder="Data Analysis, REST APIs" className="w-full h-10 px-3 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
        </div>

        {/* Education */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-main">Education</label>
            <button
              type="button"
              onClick={() => setEducation([...education, { degree: '', institution: '', graduation_year: '' }])}
              className="text-[11px] text-[#2563EB] font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Education
            </button>
          </div>
          {education.map((edu, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input placeholder="Degree (e.g. B.Tech CSE)" value={edu.degree} onChange={e => {
                const copy = [...education]; copy[idx].degree = e.target.value; setEducation(copy)
              }} className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main" />
              <input placeholder="College / Institution" value={edu.institution} onChange={e => {
                const copy = [...education]; copy[idx].institution = e.target.value; setEducation(copy)
              }} className="h-9 px-3 rounded-lg bg-input border border-border text-xs text-main" />
              <div className="flex gap-2">
                <input placeholder="Graduation Year" value={edu.graduation_year || ''} onChange={e => {
                  const copy = [...education]; copy[idx].graduation_year = e.target.value; setEducation(copy)
                }} className="flex-1 h-9 px-3 rounded-lg bg-input border border-border text-xs text-main" />
                <button type="button" onClick={() => setEducation(education.filter((_, i) => i !== idx))} className="px-2 text-rose-500">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Projects */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-main">Projects</label>
            <button
              type="button"
              onClick={() => setProjects([...projects, { name: '', description: '', tech_stack: [] }])}
              className="text-[11px] text-[#2563EB] font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Project
            </button>
          </div>
          {projects.map((proj, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input placeholder="Project Name" value={proj.name} onChange={e => {
                const copy = [...projects]; copy[idx].name = e.target.value; setProjects(copy)
              }} className="sm:col-span-4 h-9 px-3 rounded-lg bg-input border border-border text-xs text-main" />
              <input placeholder="Description" value={proj.description || ''} onChange={e => {
                const copy = [...projects]; copy[idx].description = e.target.value; setProjects(copy)
              }} className="sm:col-span-7 h-9 px-3 rounded-lg bg-input border border-border text-xs text-main" />
              <button type="button" onClick={() => setProjects(projects.filter((_, i) => i !== idx))} className="sm:col-span-1 text-rose-500 flex items-center justify-center">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Certifications & Achievements */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Certifications (one per line)</label>
            <textarea rows={3} value={certificationsText} onChange={e => setCertificationsText(e.target.value)} className="w-full p-2.5 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Achievements (one per line)</label>
            <textarea rows={3} value={achievementsText} onChange={e => setAchievementsText(e.target.value)} className="w-full p-2.5 rounded-lg bg-input border border-border text-xs text-main" />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-subtle">
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSaveAndConfirm(false)}
              disabled={saving}
              className="btn-secondary h-10 px-4 text-xs font-semibold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>
            <button
              onClick={() => handleSaveAndConfirm(true)}
              disabled={saving}
              className="btn-primary h-10 px-5 text-xs font-semibold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Confirm & Save Profile'}</span>
            </button>
          </div>
          <Link href="/dashboard" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Continue to AI Job Assistant & Recommendations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  )
}
