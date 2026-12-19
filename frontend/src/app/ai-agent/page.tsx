'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import { AuthService } from '@/services/auth-service'
import { AIService, ConversationSummaryItem } from '@/services/ai-service'
import { ResumeService } from '@/services/resume-service'
import { ApplicationService } from '@/services/application-service'
import { JobListItem, ResumeDiscoveryResponse, ResumeItem } from '@/types'
import ResumeMatchResults from '@/components/ai/ResumeMatchResults'
import {
  ApplicationTrackerCard,
  GuidedSetupCard,
  InterviewPrepCard,
  JobResultsGrid,
  ResumeAnalysisCard,
} from '@/components/ai/ChatMessageCards'
import {
  AlertCircle,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeftOpen,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react'

function renderInlineMarkdown(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[12px] font-mono">
          {part.slice(1, -1)}
        </code>
      )
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/)
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-[#2563EB] dark:text-blue-400 hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

function renderFormattedMessage(content: string) {
  const lines = content.split('\n')
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (!trimmed) return <div key={i} className="h-1" />
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="opacity-70">•</span>
              <span className="flex-1">{renderInlineMarkdown(trimmed.slice(2))}</span>
            </div>
          )
        }
        return <p key={i}>{renderInlineMarkdown(line)}</p>
      })}
    </div>
  )
}

interface ChatMsg {
  id: string
  role: 'user' | 'assistant'
  content: string
  message_type?: string
  jobs?: JobListItem[]
  skill_gaps?: string[]
  suggested_actions?: string[]
  resume_analysis?: any
  applications?: any[]
  guided_question?: any
  interview_prep?: any
  attachment?: { file_name: string; file_type?: string; resume_id?: string }
}

const PROGRESS_STEPS = [
  'Uploading resume securely...',
  'Extracting text & building candidate profile...',
  'Searching live jobs & calculating match scores...',
]

export default function AIAgentPage() {
  const [user, setUser] = useState<any>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [workspaceMode, setWorkspaceMode] = useState<'discovery' | 'chat'>('discovery')

  // Resume discovery state
  const [resumes, setResumes] = useState<ResumeItem[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [discovering, setDiscovering] = useState(false)
  const [progressIdx, setProgressIdx] = useState(0)
  const [discoveryError, setDiscoveryError] = useState<string | null>(null)
  const [discoveryResult, setDiscoveryResult] = useState<ResumeDiscoveryResponse | null>(null)

  // Chat state
  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [activeTitle, setActiveTitle] = useState('New Career Chat')
  const [activeResumeId, setActiveResumeId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)
  const [connStatus, setConnStatus] = useState<'checking' | 'connected' | 'offline'>('checking')
  const [chatError, setChatError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const discoveryFileRef = useRef<HTMLInputElement>(null)
  const chatFileRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const checkHealth = useCallback(async () => {
    setConnStatus('checking')
    try {
      const res = await AIService.checkHealth()
      setConnStatus(res?.status === 'ok' || res?.live_jobs_count >= 0 ? 'connected' : 'offline')
    } catch {
      setConnStatus('offline')
    }
  }, [])

  const loadSidebarData = useCallback(async () => {
    if (!AuthService.getToken()) return
    try {
      const [resumeList, convList] = await Promise.all([
        ResumeService.listResumes().catch(() => []),
        AIService.listConversations({ include_archived: false }).catch(() => []),
      ])
      setResumes(resumeList)
      setConversations(convList)
      const active = resumeList.find(r => r.is_active) || resumeList[0]
      if (active) setActiveResumeId(active.id)
    } catch {}
  }, [])

  useEffect(() => {
    setUser(AuthService.getUser())
    checkHealth()
    loadSidebarData()
    const onAuth = () => {
      setUser(AuthService.getUser())
      loadSidebarData()
    }
    window.addEventListener('auth-change', onAuth)
    return () => window.removeEventListener('auth-change', onAuth)
  }, [checkHealth, loadSidebarData])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  useEffect(() => {
    if (!discovering) return
    setProgressIdx(0)
    const t1 = setTimeout(() => setProgressIdx(1), 900)
    const t2 = setTimeout(() => setProgressIdx(2), 2000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [discovering])

  const validateFile = (file: File): string | null => {
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    if (!['pdf', 'docx', 'txt'].includes(ext)) {
      return 'Unsupported file format. Please upload a PDF, DOCX, or TXT resume.'
    }
    if (file.size > 5 * 1024 * 1024) {
      return 'File exceeds the 5 MB maximum limit. Please upload a smaller file.'
    }
    if (file.size === 0) {
      return 'The selected file is empty.'
    }
    return null
  }

  const handleFileChosen = (file: File | null) => {
    setDiscoveryError(null)
    if (!file) {
      setSelectedFile(null)
      return
    }
    const err = validateFile(file)
    if (err) {
      setDiscoveryError(err)
      return
    }
    setSelectedFile(file)
  }

  const handleRunDiscovery = async (fileToUse?: File) => {
    const targetFile = fileToUse || selectedFile
    if (!targetFile) return
    if (!AuthService.getToken()) {
      setDiscoveryError('Please sign in or create a free account to analyze your resume and match jobs.')
      return
    }
    setDiscoveryError(null)
    setDiscovering(true)
    try {
      const result = await ResumeService.discoverJobs(targetFile)
      setDiscoveryResult(result)
      setActiveResumeId(result.resume.id)
      setWorkspaceMode('discovery')
      await loadSidebarData()
    } catch (err: any) {
      setDiscoveryError(err?.message || 'Failed to analyze resume. Please verify your file and try again.')
    } finally {
      setDiscovering(false)
    }
  }

  const handleUseExistingResume = async (resumeId: string) => {
    if (!resumeId) return
    setDiscoveryError(null)
    setDiscovering(true)
    try {
      const result = await ResumeService.discoverForResume(resumeId)
      setDiscoveryResult(result)
      setActiveResumeId(result.resume.id)
      setWorkspaceMode('discovery')
      await loadSidebarData()
    } catch (err: any) {
      setDiscoveryError(err?.message || 'Could not load matches for this resume.')
    } finally {
      setDiscovering(false)
    }
  }

  const handleNewResumeSearch = () => {
    setDiscoveryResult(null)
    setSelectedFile(null)
    setDiscoveryError(null)
    setWorkspaceMode('discovery')
  }

  const openConversation = async (id: string) => {
    try {
      const detail = await AIService.getConversation(id)
      setActiveConvId(detail.id)
      setActiveTitle(detail.title)
      setActiveResumeId(detail.resume_id || activeResumeId)
      setMessages(
        (detail.messages || []).map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          message_type: m.message_type,
          jobs: m.jobs || [],
          skill_gaps: m.skill_gaps || [],
          suggested_actions: m.suggested_actions || [],
          resume_analysis: m.resume_analysis || undefined,
          applications: m.applications || [],
          guided_question: m.guided_question || undefined,
          interview_prep: m.interview_prep || undefined,
        }))
      )
      setWorkspaceMode('chat')
    } catch (err: any) {
      setChatError(err?.message || 'Failed to load conversation.')
    }
  }

  const handleSendChat = async (
    textOverride?: string,
    options?: { guidedStepKey?: string; guidedAnswer?: string }
  ) => {
    const clean = (textOverride ?? input).trim()
    if ((!clean && !pendingFile) || sending) return
    setChatError(null)
    setSending(true)

    const fileToUpload = pendingFile
    if (!textOverride) setInput('')
    setPendingFile(null)

    const tempUserId = `u-${Date.now()}`
    setMessages(prev => [
      ...prev,
      {
        id: tempUserId,
        role: 'user',
        content: clean || `Uploaded resume: ${fileToUpload?.name}`,
        attachment: fileToUpload ? { file_name: fileToUpload.name } : undefined,
      },
    ])

    try {
      if (fileToUpload) {
        const res = await AIService.uploadAttachment(activeConvId, fileToUpload)
        setActiveConvId(res.conversation_id)
        if (res.attachment?.resume_id) setActiveResumeId(res.attachment.resume_id)
        setMessages(prev => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: res.assistant_message,
            message_type: res.message_type,
            jobs: res.jobs || [],
            skill_gaps: res.skill_gaps || [],
            suggested_actions: res.suggested_actions || [],
            resume_analysis: res.resume_analysis || undefined,
          },
        ])
        if (clean) {
          const followRes = await AIService.chat(clean, res.conversation_id)
          setMessages(prev => [
            ...prev,
            {
              id: `a-${Date.now() + 1}`,
              role: 'assistant',
              content: followRes.assistant_message,
              message_type: followRes.message_type,
              jobs: followRes.jobs || [],
              skill_gaps: followRes.skill_gaps || [],
              suggested_actions: followRes.suggested_actions || [],
              applications: followRes.applications || [],
              interview_prep: followRes.interview_prep || undefined,
            },
          ])
        }
        await loadSidebarData()
        return
      }

      const controller = new AbortController()
      abortControllerRef.current = controller
      const res = await AIService.chat(clean, activeConvId, { ...options, signal: controller.signal })
      setActiveConvId(res.conversation_id)
      if (res.title) setActiveTitle(res.title)
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.assistant_message,
          message_type: res.message_type,
          jobs: res.jobs || [],
          skill_gaps: res.skill_gaps || [],
          suggested_actions: res.suggested_actions || [],
          resume_analysis: res.resume_analysis || undefined,
          applications: res.applications || [],
          guided_question: res.guided_question || undefined,
          interview_prep: res.interview_prep || undefined,
        },
      ])
      await loadSidebarData()
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setChatError(err?.message || 'AI assistant request failed. Please retry.')
      }
    } finally {
      abortControllerRef.current = null
      setSending(false)
    }
  }

  const handleOpenChatWithPrompt = (prompt?: string) => {
    setWorkspaceMode('chat')
    if (prompt) {
      setTimeout(() => handleSendChat(prompt), 50)
    }
  }

  const handleVoiceInput = () => {
    if (typeof window === 'undefined') return
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRec) return
    const rec = new SpeechRec()
    rec.lang = 'en-IN'
    rec.interimResults = false
    setListening(true)
    rec.onresult = (e: any) => {
      const t = e.results?.[0]?.[0]?.transcript || ''
      if (t) setInput(prev => (prev ? `${prev} ${t}` : t))
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    rec.start()
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex bg-background text-foreground">
      {/* Left Sidebar */}
      {sidebarOpen && (
        <aside className="w-64 lg:w-72 border-r border-subtle bg-surface flex-shrink-0 flex flex-col justify-between p-4 hidden md:flex">
          <div className="space-y-5 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-[#0F172A] dark:bg-[#2563EB] text-white text-[11px] font-semibold flex items-center justify-center">
                  S
                </div>
                <div>
                  <p className="text-xs font-semibold text-main leading-none">AI Job Discovery</p>
                  <p className="text-[11px] text-muted mt-0.5">Resume-to-Job Matching</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1 rounded hover:bg-secondary text-muted cursor-pointer"
                aria-label="Collapse sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewResumeSearch}
              className="w-full py-2 px-3 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Resume Search</span>
            </button>

            {/* Mode Switch */}
            <div className="space-y-1 text-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode('discovery')}
                className={`w-full px-2.5 py-2 rounded-md flex items-center gap-2 font-medium cursor-pointer ${
                  workspaceMode === 'discovery'
                    ? 'bg-[#2563EB]/10 text-[#2563EB]'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Job Discovery</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('chat')}
                className={`w-full px-2.5 py-2 rounded-md flex items-center gap-2 font-medium cursor-pointer ${
                  workspaceMode === 'chat'
                    ? 'bg-[#2563EB]/10 text-[#2563EB]'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>AI Career Chat</span>
              </button>
            </div>

            {/* Recent Resume Analyses */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted px-1">
                Recent Resume Analyses
              </p>
              {resumes.length === 0 ? (
                <p className="text-xs text-muted px-1">No resumes uploaded yet.</p>
              ) : (
                <div className="space-y-1">
                  {resumes.slice(0, 5).map(r => (
                    <div
                      key={r.id}
                      className={`group flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                        activeResumeId === r.id
                          ? 'bg-secondary text-main font-medium'
                          : 'text-muted hover:text-main hover:bg-secondary/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleUseExistingResume(r.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                        <span className="truncate">{r.filename}</span>
                      </button>
                      <span className="text-[10px] text-muted flex-shrink-0">v{r.version}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Previous AI Searches */}
            {conversations.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted px-1">
                  Previous AI Chats
                </p>
                <div className="space-y-1">
                  {conversations.slice(0, 6).map(c => (
                    <div
                      key={c.id}
                      className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-md text-xs ${
                        activeConvId === c.id && workspaceMode === 'chat'
                          ? 'bg-secondary text-main font-medium'
                          : 'text-muted hover:text-main hover:bg-secondary/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openConversation(c.id)}
                        className="truncate text-left flex-1 cursor-pointer"
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await AIService.deleteConversation(c.id)
                          if (activeConvId === c.id) {
                            setActiveConvId(null)
                            setMessages([])
                          }
                          loadSidebarData()
                        }}
                        className="opacity-0 group-hover:opacity-100 text-muted hover:text-[#DC2626] cursor-pointer"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Platform Links */}
          <div className="pt-4 border-t border-subtle space-y-1 text-xs">
            <Link
              href="/ai-agent/recommendations"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-muted hover:text-main hover:bg-secondary"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved Matches</span>
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-muted hover:text-main hover:bg-secondary"
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>Candidate Profile</span>
            </Link>
            <Link
              href="/jobs"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-muted hover:text-main hover:bg-secondary"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Browse All Jobs</span>
            </Link>
            <Link
              href="/companies"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-muted hover:text-main hover:bg-secondary"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Startup Directory</span>
            </Link>
          </div>
        </aside>
      )}

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar */}
        <div className="h-12 border-b border-subtle bg-surface px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-md hover:bg-secondary text-muted cursor-pointer"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-1 rounded-md bg-background border border-subtle p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode('discovery')}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  workspaceMode === 'discovery' ? 'bg-[#2563EB] text-white' : 'text-muted hover:text-main'
                }`}
              >
                Job Discovery
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('chat')}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  workspaceMode === 'chat' ? 'bg-[#2563EB] text-white' : 'text-muted hover:text-main'
                }`}
              >
                AI Career Chat
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium ${
                connStatus === 'connected'
                  ? 'bg-[#0F766E]/10 text-[#0F766E]'
                  : connStatus === 'offline'
                  ? 'bg-red-500/10 text-[#DC2626]'
                  : 'bg-secondary text-muted'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connStatus === 'connected'
                    ? 'bg-[#0F766E]'
                    : connStatus === 'offline'
                    ? 'bg-[#DC2626]'
                    : 'bg-amber-500'
                }`}
              />
              {connStatus === 'connected' ? 'AI Connected' : connStatus === 'offline' ? 'Disconnected' : 'Checking...'}
            </span>
          </div>
        </div>

        {/* Discovery View */}
        {workspaceMode === 'discovery' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="max-w-5xl mx-auto">
              {discoveryResult ? (
                <ResumeMatchResults
                  resume={discoveryResult.resume}
                  profile={discoveryResult.profile}
                  recommendations={discoveryResult.recommendations}
                  jobsAnalyzed={discoveryResult.jobs_analyzed}
                  provisional={discoveryResult.provisional}
                  onReplaceResume={handleNewResumeSearch}
                  onOpenChat={handleOpenChatWithPrompt}
                  onProfileUpdated={(nextProfile, nextRecs) =>
                    setDiscoveryResult(prev =>
                      prev
                        ? {
                            ...prev,
                            profile: nextProfile,
                            recommendations: nextRecs,
                            provisional: !nextProfile.is_confirmed,
                          }
                        : prev
                    )
                  }
                />
              ) : (
                <div className="space-y-6">
                  {/* Header */}
                  <div className="space-y-1.5">
                    <h1 className="text-[28px] sm:text-[32px] font-semibold text-main tracking-tight">
                      Discover jobs matched to your resume
                    </h1>
                    <p className="text-sm text-muted max-w-2xl">
                      Upload your resume. Our AI analyzes your experience and finds relevant job opportunities across India&apos;s startup ecosystem.
                    </p>
                  </div>

                  {/* Auth notice for unauthenticated visitors */}
                  {!user && (
                    <div className="rounded-lg bg-surface border border-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs text-muted">
                        <Lock className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                        <span>Sign in or create a free account to keep your resume private and save matched jobs.</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Link
                          href="/login?redirect=/ai-agent"
                          className="px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium"
                        >
                          Sign In
                        </Link>
                        <Link
                          href="/register?redirect=/ai-agent"
                          className="px-3 py-1.5 rounded-md border border-subtle bg-background hover:bg-secondary text-main text-xs font-medium"
                        >
                          Create Account
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Rezi/Jev-inspired Two-Column Upload + What Happens Next */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: Resume Upload Card */}
                    <div className="lg:col-span-8 rounded-xl bg-surface border border-subtle shadow-sm p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-main">Resume</span>
                        {resumes.length > 0 && (
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted hidden sm:inline">Or use existing:</span>
                            <select
                              value=""
                              onChange={e => handleUseExistingResume(e.target.value)}
                              aria-label="Use existing resume"
                              className="px-2.5 py-1 rounded-md border border-subtle bg-background text-main text-xs"
                            >
                              <option value="">Select uploaded resume...</option>
                              {resumes.map(r => (
                                <option key={r.id} value={r.id}>
                                  {r.filename} (v{r.version})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <input
                        ref={discoveryFileRef}
                        type="file"
                        accept=".pdf,.docx,.txt"
                        className="hidden"
                        onChange={e => handleFileChosen(e.target.files?.[0] || null)}
                      />

                      <div
                        onDragOver={e => {
                          e.preventDefault()
                          setDragActive(true)
                        }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={e => {
                          e.preventDefault()
                          setDragActive(false)
                          handleFileChosen(e.dataTransfer.files?.[0] || null)
                        }}
                        className={`rounded-lg border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
                          dragActive
                            ? 'border-[#2563EB] bg-[#2563EB]/5'
                            : 'border-subtle bg-background/60'
                        }`}
                      >
                        {discovering ? (
                          <div className="space-y-3 py-4">
                            <RefreshCw className="w-7 h-7 text-[#2563EB] animate-spin mx-auto" />
                            <p className="text-sm font-semibold text-main">{PROGRESS_STEPS[progressIdx]}</p>
                            <p className="text-xs text-muted">
                              Analyzing your skills, projects, experience, and live startup job descriptions...
                            </p>
                          </div>
                        ) : selectedFile ? (
                          <div className="space-y-3">
                            <div className="w-10 h-10 rounded-lg bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center mx-auto">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-main">{selectedFile.name}</p>
                              <p className="text-xs text-muted">
                                {(selectedFile.size / 1024).toFixed(1)} KB · Ready for analysis
                              </p>
                            </div>
                            <div className="flex items-center justify-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => discoveryFileRef.current?.click()}
                                className="px-3 py-1.5 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-main cursor-pointer"
                              >
                                Replace file
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedFile(null)}
                                className="px-3 py-1.5 rounded-md border border-subtle bg-surface hover:bg-secondary text-xs font-medium text-muted cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="w-10 h-10 rounded-lg bg-surface border border-subtle text-[#2563EB] flex items-center justify-center mx-auto shadow-sm">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-main">
                                Drop your resume here, or browse files
                              </p>
                              <p className="text-xs text-muted mt-1">PDF, DOCX, or TXT · Maximum 5 MB</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => discoveryFileRef.current?.click()}
                              className="px-4 py-2 rounded-md bg-[#0F172A] dark:bg-[#2563EB] hover:opacity-90 text-white text-xs font-medium cursor-pointer"
                            >
                              Import Resume
                            </button>
                          </div>
                        )}
                      </div>

                      {discoveryError && (
                        <div className="p-3 rounded-md bg-red-500/10 border border-red-500/25 text-xs text-[#DC2626] flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          <span>{discoveryError}</span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-subtle">
                        <span className="text-xs text-muted inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                          Private upload — never shared publicly
                        </span>
                        <button
                          type="button"
                          disabled={!selectedFile || discovering}
                          onClick={() => handleRunDiscovery()}
                          className="px-4 py-2 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>{discovering ? 'Analyzing & Matching...' : 'Find Matching Jobs'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Right: What Happens Next */}
                    <div className="lg:col-span-4 rounded-xl bg-surface border border-subtle shadow-sm p-5 space-y-4">
                      <h2 className="text-sm font-semibold text-main">What happens next?</h2>
                      <ol className="space-y-3.5 text-xs">
                        {[
                          {
                            title: 'We analyze your resume',
                            desc: 'Extracts education, skills, projects, internships, and work history.',
                          },
                          {
                            title: 'We build your career profile',
                            desc: 'Identifies suitable roles, career level, and strengths.',
                          },
                          {
                            title: 'We search live openings',
                            desc: 'Scans verified open roles across StartupAtlas India.',
                          },
                          {
                            title: 'We compare every job description',
                            desc: 'Evaluates skills, experience, education, projects, and location.',
                          },
                          {
                            title: 'We rank by match score',
                            desc: 'Shows explainable scores, skill gaps, and direct apply links.',
                          },
                        ].map((step, idx) => (
                          <li key={step.title} className="flex items-start gap-2.5">
                            <span className="w-5 h-5 rounded-full bg-[#2563EB]/10 text-[#2563EB] text-[11px] font-semibold flex items-center justify-center flex-shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <div>
                              <p className="font-medium text-main">{step.title}</p>
                              <p className="text-muted mt-0.5 leading-relaxed">{step.desc}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Conversational AI Chat Tab (Preserved & Connected to Active Resume) */
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 sm:px-6 py-2.5 border-b border-subtle bg-surface/60 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 truncate">
                <span className="font-medium text-main truncate">{activeTitle}</span>
                {activeResumeId && (
                  <span className="px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] text-[11px] font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Resume context active
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveConvId(null)
                  setActiveTitle('New Career Chat')
                  setMessages([])
                }}
                className="text-xs text-[#2563EB] hover:underline font-medium cursor-pointer"
              >
                + New Chat
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-4">
                {messages.length === 0 ? (
                  <div className="py-12 text-center space-y-4">
                    <h2 className="text-lg font-semibold text-main">Ask about your matches, skills, or jobs</h2>
                    <p className="text-xs text-muted max-w-md mx-auto">
                      Your active resume profile is connected automatically. Ask any career, job search, or interview preparation question.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                      {[
                        'Show remote jobs matching my resume',
                        'Which skills am I missing for Python roles?',
                        'Find fresher jobs in Hyderabad',
                        'Prepare interview questions for my top match',
                      ].map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSendChat(q)}
                          className="px-3 py-1.5 rounded-md bg-surface border border-subtle hover:border-[#2563EB] text-xs text-main cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map(msg => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-surface border border-subtle text-main shadow-sm'
                        }`}
                      >
                        {msg.attachment && (
                          <div className="mb-2 text-xs opacity-90 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            <span>{msg.attachment.file_name}</span>
                          </div>
                        )}
                        {renderFormattedMessage(msg.content)}

                        {msg.resume_analysis && (
                          <div className="mt-3">
                            <ResumeAnalysisCard analysis={msg.resume_analysis} />
                          </div>
                        )}
                        {msg.jobs && msg.jobs.length > 0 && (
                          <div className="mt-3">
                            <JobResultsGrid
                              jobs={msg.jobs}
                              onApplyJob={(job: JobListItem) => {
                                if (job.application_url) window.open(job.application_url, '_blank', 'noopener,noreferrer')
                              }}
                              onSaveJob={async (job: JobListItem) => {
                                await AuthService.saveJob(job.id).catch(() => {})
                              }}
                              onAskAboutJob={(job: JobListItem) => {
                                handleSendChat(`Compare my resume with "${job.title}" at ${job.company?.name || 'this company'}`)
                              }}
                            />
                          </div>
                        )}
                        {msg.applications && msg.applications.length > 0 && (
                          <div className="mt-3">
                            <ApplicationTrackerCard
                              applications={msg.applications}
                              onUpdateStatus={async (appId, payload) => {
                                await ApplicationService.updateStatus(appId, payload)
                              }}
                              onPrepareFollowUp={app => {
                                handleSendChat(`Write a polite follow-up email for my application to ${app.job_title} at ${app.company_name}`)
                              }}
                              onDeleteApplication={async appId => {
                                await ApplicationService.deleteApplication(appId)
                              }}
                            />
                          </div>
                        )}
                        {msg.interview_prep && (
                          <div className="mt-3">
                            <InterviewPrepCard prep={msg.interview_prep} />
                          </div>
                        )}
                        {msg.guided_question && (
                          <div className="mt-3">
                            <GuidedSetupCard
                              question={msg.guided_question}
                              onSelectOption={(stepKey: string, option: string) =>
                                handleSendChat(option, {
                                  guidedStepKey: stepKey,
                                  guidedAnswer: option,
                                })
                              }
                            />
                          </div>
                        )}

                        {msg.role === 'assistant' && (
                          <div className="mt-2.5 pt-2 border-t border-subtle flex items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                              {(msg.suggested_actions || []).slice(0, 3).map(act => (
                                <button
                                  key={act}
                                  type="button"
                                  onClick={() => handleSendChat(act)}
                                  className="px-2 py-1 rounded bg-background border border-subtle hover:border-[#2563EB] text-[11px] text-main cursor-pointer"
                                >
                                  {act}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(msg.content)
                                setCopiedId(msg.id)
                                setTimeout(() => setCopiedId(null), 1500)
                              }}
                              className="p-1 text-muted hover:text-main cursor-pointer"
                              aria-label="Copy response"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {sending && (
                  <div className="flex justify-start">
                    <div className="px-4 py-2.5 rounded-lg bg-surface border border-subtle text-xs text-muted flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                )}

                {chatError && (
                  <div className="p-3 rounded-md bg-red-500/10 border border-red-500/25 text-xs text-[#DC2626] flex items-center justify-between gap-2">
                    <span>{chatError}</span>
                    <button
                      type="button"
                      onClick={() => setChatError(null)}
                      className="text-xs underline cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Composer */}
            <div className="border-t border-subtle bg-surface p-3 sm:p-4">
              <div className="max-w-3xl mx-auto space-y-2">
                {pendingFile && (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-background border border-subtle text-xs text-main">
                    <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>{pendingFile.name}</span>
                    <button type="button" onClick={() => setPendingFile(null)} className="text-muted hover:text-main">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <form
                  onSubmit={e => {
                    e.preventDefault()
                    handleSendChat()
                  }}
                  className="flex items-center gap-2 rounded-lg border border-subtle bg-background px-3 py-2"
                >
                  <input
                    ref={chatFileRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    className="hidden"
                    onChange={e => setPendingFile(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => chatFileRef.current?.click()}
                    className="p-1.5 text-muted hover:text-main cursor-pointer"
                    aria-label="Attach resume"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    placeholder="Ask anything about jobs, matches, or your resume..."
                    className="flex-1 bg-transparent text-sm text-main placeholder:text-muted focus:outline-none border-none"
                  />
                  <button
                    type="button"
                    onClick={handleVoiceInput}
                    className="p-1.5 text-muted hover:text-main cursor-pointer"
                    aria-label="Voice input"
                  >
                    {listening ? <MicOff className="w-4 h-4 text-[#DC2626]" /> : <Mic className="w-4 h-4" />}
                  </button>
                  {sending ? (
                    <button
                      type="button"
                      onClick={() => abortControllerRef.current?.abort()}
                      className="p-1.5 rounded-md bg-secondary text-main cursor-pointer"
                      aria-label="Stop generation"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim() && !pendingFile}
                      className="p-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 cursor-pointer"
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  )}
                </form>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
