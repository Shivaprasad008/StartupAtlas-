'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AuthService } from '@/services/auth-service'
import { AIService, ConversationSummaryItem } from '@/services/ai-service'
import { ApplicationService } from '@/services/application-service'
import { JobListItem } from '@/types'
import ChatSidebar from '@/components/ai/ChatSidebar'
import {
  ApplicationTrackerCard,
  GuidedSetupCard,
  InterviewPrepCard,
  JobResultsGrid,
  ResumeAnalysisCard,
} from '@/components/ai/ChatMessageCards'
import {
  Sparkles,
  Send,
  Paperclip,
  Mic,
  MicOff,
  PanelLeftOpen,
  FileText,
  X,
  Plus,
  Copy,
  Check,
  RotateCcw,
  Square,
  RefreshCw,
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
              <span className="opacity-70">â€¢</span>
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

export default function AIAgentPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [activeTitle, setActiveTitle] = useState('New Career Chat')
  const [activeResumeId, setActiveResumeId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)
  const [connStatus, setConnStatus] = useState<'checking' | 'connected' | 'offline'>('checking')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const checkHealth = useCallback(() => {
    setConnStatus('checking')
    AIService.checkHealth()
      .then(res => setConnStatus(res.status === 'connected' && res.ai_available !== false ? 'connected' : 'offline'))
      .catch(() => setConnStatus('offline'))
  }, [])

  const refreshConversations = useCallback(async () => {
    if (!AuthService.getUser()) return
    try {
      const list = await AIService.listConversations({
        include_archived: showArchived,
        q: searchQuery || undefined,
      })
      setConversations(list)
    } catch {
      // ignore transient errors
    }
  }, [showArchived, searchQuery])

  useEffect(() => {
    const u = AuthService.getUser()
    setUser(u)
    if (u) {
      refreshConversations()
    }
    checkHealth()
  }, [refreshConversations, checkHealth])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const startNewChat = () => {
    setActiveConvId(null)
    setActiveTitle('New Career Chat')
    setActiveResumeId(null)
    setMessages([])
    setPendingFile(null)
  }

  const openConversation = async (id: string) => {
    try {
      const detail = await AIService.getConversation(id)
      setActiveConvId(detail.id)
      setActiveTitle(detail.title)
      setActiveResumeId(detail.resume_id || null)
      setMessages(
        detail.messages.map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          message_type: m.message_type,
          jobs: m.jobs,
          skill_gaps: m.skill_gaps,
          suggested_actions: m.suggested_actions,
          resume_analysis: m.resume_analysis,
          applications: m.applications,
          guided_question: m.guided_question,
          interview_prep: m.interview_prep,
          attachment: m.attachment,
        }))
      )
    } catch {
      // ignore
    }
  }

  const handleRenameConversation = async (id: string, newTitle: string) => {
    await AIService.updateConversation(id, { title: newTitle })
    if (id === activeConvId) setActiveTitle(newTitle)
    refreshConversations()
  }

  const handleArchiveConversation = async (id: string, archive: boolean) => {
    await AIService.updateConversation(id, { is_archived: archive })
    if (id === activeConvId && archive) startNewChat()
    refreshConversations()
  }

  const handleDeleteConversation = async (id: string) => {
    await AIService.deleteConversation(id)
    if (id === activeConvId) startNewChat()
    refreshConversations()
  }

  const sendMessage = async (
    text: string,
    options?: { guided_step_key?: string; guided_answer?: string }
  ) => {
    if (sending) return
    const clean = text.trim()

    // If a file is staged in the composer, upload it into the conversation first
    if (pendingFile) {
      if (!user) {
        router.push('/login')
        return
      }
      const fileToUpload = pendingFile
      setPendingFile(null)
      setSending(true)
      setMessages(prev => [
        ...prev,
        {
          id: `u-file-${Date.now()}`,
          role: 'user',
          content: clean || `Uploaded resume: ${fileToUpload.name}`,
          attachment: { file_name: fileToUpload.name },
        },
      ])
      try {
        const res = await AIService.uploadAttachment(activeConvId, fileToUpload)
        if (res.conversation_id && res.conversation_id !== 'guest') {
          setActiveConvId(res.conversation_id)
          if (res.title) setActiveTitle(res.title)
          if (res.attachment?.resume_id) setActiveResumeId(res.attachment.resume_id)
        }
        setMessages(prev => [
          ...prev,
          {
            id: `a-file-${Date.now()}`,
            role: 'assistant',
            content: res.assistant_message,
            message_type: res.message_type,
            resume_analysis: res.resume_analysis,
            suggested_actions: res.suggested_actions,
          },
        ])
        refreshConversations()
        if (clean) {
          setInput('')
          const followRes = await AIService.chat(clean, res.conversation_id)
          setMessages(prev => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              content: followRes.assistant_message,
              message_type: followRes.message_type,
              jobs: followRes.jobs,
              skill_gaps: followRes.skill_gaps,
              suggested_actions: followRes.suggested_actions,
              resume_analysis: followRes.resume_analysis,
              applications: followRes.applications,
              guided_question: followRes.guided_question,
              interview_prep: followRes.interview_prep,
            },
          ])
        }
      } catch (err: any) {
        setMessages(prev => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'assistant', content: err.message || 'Could not upload resume.' },
        ])
      } finally {
        setSending(false)
      }
      return
    }

    if (!clean) return
    setErrorMsg(null)
    setInput('')
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', content: clean }])
    setSending(true)

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const res = await AIService.chat(clean, activeConvId, { ...options, signal: controller.signal })
      setConnStatus('connected')
      if (res.conversation_id && res.conversation_id !== 'guest') {
        setActiveConvId(res.conversation_id)
        if (res.title) setActiveTitle(res.title)
        if (user) refreshConversations()
      }
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.assistant_message,
          message_type: res.message_type,
          jobs: res.jobs,
          skill_gaps: res.skill_gaps,
          suggested_actions: res.suggested_actions,
          resume_analysis: res.resume_analysis,
          applications: res.applications,
          guided_question: res.guided_question,
          interview_prep: res.interview_prep,
        },
      ])
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setMessages(prev => [
          ...prev,
          { id: `a-stop-${Date.now()}`, role: 'assistant', content: 'Generation stopped.' },
        ])
      } else {
        setInput(clean)
        setConnStatus('offline')
        setErrorMsg('Connection lost or AI backend unavailable. Your message has been preserved. Please retry.')
      }
    } finally {
      abortControllerRef.current = null
      setSending(false)
    }
  }

  const stopGeneration = () => {
    abortControllerRef.current?.abort()
  }

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleRegenerateLast = () => {
    if (sending) return
    const lastUser = [...messages].reverse().find(m => m.role === 'user')
    if (lastUser?.content) {
      sendMessage(lastUser.content)
    }
  }

  const handleApplyJob = async (job: JobListItem) => {
    if (!user) {
      router.push('/login')
      return
    }
    try {
      await ApplicationService.prepareApplication({ job_id: job.id })
      setMessages(prev => [
        ...prev,
        {
          id: `a-app-${Date.now()}`,
          role: 'assistant',
          content: `Prepared an application for **${job.title}** at **${job.company?.name || 'Startup'}** and added it to your Application Tracker.`,
          suggested_actions: ['Track Applications', 'Prepare for Interview'],
        },
      ])
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        { id: `a-app-err-${Date.now()}`, role: 'assistant', content: err.message || 'Could not prepare application.' },
      ])
    }
  }

  const handleSaveJob = async (job: JobListItem) => {
    if (!user) {
      router.push('/login')
      return
    }
    try {
      const app = await ApplicationService.prepareApplication({ job_id: job.id })
      await ApplicationService.updateStatus(app.id, { user_status: 'Saved' })
      setMessages(prev => [
        ...prev,
        {
          id: `a-save-${Date.now()}`,
          role: 'assistant',
          content: `Saved **${job.title}** at **${job.company?.name || 'Startup'}** to your tracked jobs.`,
          suggested_actions: ['Track Applications'],
        },
      ])
    } catch {
      // ignore
    }
  }

  const handleUpdateApplicationStatus = async (
    appId: string,
    payload: { user_status?: string; interview_date?: string; follow_up_date?: string }
  ) => {
    await ApplicationService.updateStatus(appId, payload)
    setMessages(prev =>
      prev.map(m =>
        m.applications
          ? {
              ...m,
              applications: m.applications.map(a =>
                a.id === appId
                  ? {
                      ...a,
                      current_status: payload.user_status ?? a.current_status,
                      interview_date: payload.interview_date ?? a.interview_date,
                      follow_up_date: payload.follow_up_date ?? a.follow_up_date,
                    }
                  : a
              ),
            }
          : m
      )
    )
  }

  const handleDeleteApplication = async (appId: string) => {
    await ApplicationService.deleteApplication(appId)
    setMessages(prev =>
      prev.map(m =>
        m.applications
          ? { ...m, applications: m.applications.filter(a => a.id !== appId) }
          : m
      )
    )
  }

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRec) return
    if (listening) {
      setListening(false)
      return
    }
    const recognition = new SpeechRec()
    recognition.lang = 'en-IN'
    recognition.interimResults = false
    setListening(true)
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      if (transcript) setInput(prev => (prev ? `${prev} ${transcript}` : transcript))
      setListening(false)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)
    recognition.start()
  }

  return (
    <div className="h-[calc(100vh-66px)] flex bg-background overflow-hidden">
      {/* Left Collapsible Chat History Sidebar */}
      <ChatSidebar
        conversations={conversations}
        activeConvId={activeConvId}
        searchQuery={searchQuery}
        showArchived={showArchived}
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onCollapseDesktop={() => setSidebarOpen(false)}
        onSearchChange={setSearchQuery}
        onToggleArchived={() => setShowArchived(!showArchived)}
        onNewChat={startNewChat}
        onSelectConversation={openConversation}
        onRenameConversation={handleRenameConversation}
        onArchiveConversation={handleArchiveConversation}
        onDeleteConversation={handleDeleteConversation}
      />

      {/* Main Unified AI Chat Workspace */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Compact Top Chat Bar */}
        <div className="h-12 px-4 border-b border-subtle bg-surface flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg text-muted hover:text-main hover:bg-secondary transition-colors cursor-pointer"
                title="Open chat history"
                aria-label="Open chat history"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <Sparkles className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold text-main truncate">{activeTitle}</h1>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border flex-shrink-0 ${
                connStatus === 'connected'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                  : connStatus === 'checking'
                  ? 'bg-amber-500/10 text-amber-600 border-amber-500/25'
                  : 'bg-rose-500/10 text-rose-600 border-rose-500/25'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connStatus === 'connected'
                    ? 'bg-emerald-500'
                    : connStatus === 'checking'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
              {connStatus === 'connected' ? 'Connected' : connStatus === 'checking' ? 'Connecting...' : 'Disconnected'}
            </span>
            {connStatus === 'offline' && (
              <button
                type="button"
                onClick={checkHealth}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 cursor-pointer"
                title="Retry AI backend connection"
              >
                <RefreshCw className="w-2.5 h-2.5" /> Retry
              </button>
            )}
            {activeResumeId && (
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/25">
                <FileText className="w-3 h-3" /> Resume Attached
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold transition-colors cursor-pointer flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Central Conversation Thread */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          <div className={`max-w-3xl mx-auto ${messages.length === 0 ? 'min-h-full flex flex-col justify-end pb-4' : 'space-y-4'}`}>
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center gap-3 py-6">
                <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="space-y-1 max-w-md">
                  <p className="text-base sm:text-lg font-semibold text-main tracking-tight">
                    Hi! How can I help you today?
                  </p>
                  <p className="text-xs text-muted">
                    I can help you discover startup jobs, analyze your resume, improve your skills, track applications and prepare for interviews.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 max-w-lg pt-1">
                  {['Find Jobs', 'Analyze My Resume', 'Improve My Skills', 'Track Applications', 'Interview Preparation'].map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => sendMessage(s)}
                      className="px-3 py-1.5 rounded-full bg-surface border border-subtle hover:border-[#2563EB] hover:text-[#2563EB] text-xs font-medium text-main transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, msgIdx) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed select-text ${
                      msg.role === 'user'
                        ? 'bg-[#6346ED] text-white shadow-sm'
                        : 'bg-[#F2F0FA] dark:bg-surface border border-[#E7E6EA] dark:border-subtle text-[#172033] dark:text-main shadow-sm'
                    }`}
                  >
                    {msg.attachment && (
                      <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 text-xs font-medium">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{msg.attachment.file_name}</span>
                      </div>
                    )}

                    {msg.role === 'assistant' ? (
                      renderFormattedMessage(msg.content)
                    ) : (
                      <p className="whitespace-pre-line">{msg.content}</p>
                    )}

                    {/* Inline Resume Analysis */}
                    {msg.resume_analysis && <ResumeAnalysisCard analysis={msg.resume_analysis} />}

                    {/* Inline Job Search / Recommendation Cards */}
                    {msg.jobs && msg.jobs.length > 0 && (
                      <JobResultsGrid
                        jobs={msg.jobs}
                        onApplyJob={handleApplyJob}
                        onSaveJob={handleSaveJob}
                        onAskAboutJob={job =>
                          sendMessage(`Tell me if I am a good fit for ${job.title} at ${job.company?.name || 'this startup'}`)
                        }
                      />
                    )}

                    {/* Inline Application Tracker Cards */}
                    {msg.applications && msg.applications.length > 0 && (
                      <ApplicationTrackerCard
                        applications={msg.applications}
                        onUpdateStatus={handleUpdateApplicationStatus}
                        onPrepareFollowUp={app =>
                          sendMessage(`Prepare a follow-up email for my ${app.job_title} application at ${app.company_name}`)
                        }
                        onDeleteApplication={handleDeleteApplication}
                      />
                    )}

                    {/* Inline Guided Setup Question */}
                    {msg.guided_question && (
                      <GuidedSetupCard
                        question={msg.guided_question}
                        onSelectOption={(stepKey, option) =>
                          sendMessage(option === 'skip' ? 'Skipped this question' : option, {
                            guided_step_key: stepKey,
                            guided_answer: option,
                          })
                        }
                      />
                    )}

                    {/* Inline Interview Prep */}
                    {msg.interview_prep && <InterviewPrepCard prep={msg.interview_prep} />}

                    {/* Skill Gaps */}
                    {msg.skill_gaps && msg.skill_gaps.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.skill_gaps.map(g => (
                          <span
                            key={g}
                            className="px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-500 font-medium"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Next-Step Suggested Action Chips */}
                    {msg.suggested_actions && msg.suggested_actions.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-subtle/60 flex flex-wrap gap-1.5">
                        {msg.suggested_actions.map(act => (
                          <button
                            key={act}
                            type="button"
                            onClick={() => sendMessage(act)}
                            className="px-2.5 py-1 rounded-full bg-secondary hover:bg-purple-500/15 hover:text-purple-500 border border-subtle text-[11px] font-medium text-main transition-colors cursor-pointer"
                          >
                            {act}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.role === 'assistant' && (
                      <div className="mt-2 pt-1.5 border-t border-subtle/40 flex items-center gap-2 text-[11px] text-muted">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-main transition-colors cursor-pointer"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        {msgIdx === messages.length - 1 && (
                          <button
                            type="button"
                            onClick={handleRegenerateLast}
                            disabled={sending}
                            className="inline-flex items-center gap-1 hover:text-main transition-colors cursor-pointer disabled:opacity-40"
                            title="Regenerate response"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-lg px-3.5 py-2.5 bg-surface border border-subtle text-xs text-muted flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-[#2563EB] animate-spin" />
                  <span>Generating response...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Fixed Bottom Chat Composer */}
        <div className="border-t border-subtle bg-surface px-4 sm:px-6 py-3 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            {errorMsg && (
              <div className="mb-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                {input.trim() && (
                  <button
                    type="button"
                    onClick={() => sendMessage(input)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}
            {pendingFile && (
              <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs text-main">
                <FileText className="w-3.5 h-3.5 text-purple-500" />
                <span className="font-medium truncate max-w-[220px]">{pendingFile.name}</span>
                <button
                  type="button"
                  onClick={() => setPendingFile(null)}
                  className="text-muted hover:text-rose-500 cursor-pointer"
                  aria-label="Remove attachment"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={e => {
                e.preventDefault()
                sendMessage(input)
              }}
              className="flex items-center gap-2 rounded-2xl border border-subtle bg-background px-2.5 py-1.5 shadow-sm focus-within:border-[#2563EB] transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) setPendingFile(f)
                  e.target.value = ''
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-xl text-muted hover:text-main hover:bg-secondary transition-colors cursor-pointer flex-shrink-0"
                title="Upload Resume (PDF, DOCX, TXT)"
                aria-label="Upload Resume"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Ask anything about jobs, resumes or your career..."
                className="flex-1 bg-transparent py-2 px-1 text-sm text-main placeholder:text-muted focus:outline-none"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`p-2 rounded-xl transition-colors cursor-pointer flex-shrink-0 ${
                  listening
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'text-muted hover:text-main hover:bg-secondary'
                }`}
                title="Voice input"
                aria-label="Voice input"
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {sending ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="p-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer flex-shrink-0"
                  title="Stop generation"
                  aria-label="Stop generation"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && !pendingFile}
                  className="p-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 transition-colors cursor-pointer flex-shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
        </div>
      </main>
    </div>
  )
}
