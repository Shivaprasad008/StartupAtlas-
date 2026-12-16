'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AIService, ConversationSummaryItem } from '@/services/ai-service'
import { AuthService } from '@/services/auth-service'
import {
  MessageSquare,
  X,
  Send,
  ArrowUpRight,
  Paperclip,
  Plus,
  History,
  FileText,
  Mic,
  MicOff,
  AlertCircle,
} from 'lucide-react'

interface FloatMsg {
  role: 'user' | 'assistant'
  content: string
  jobs?: any[]
  resume_analysis?: any
  suggested_actions?: string[]
}

const INITIAL_SUGGESTIONS = [
  'Find Jobs',
  'Analyze My Resume',
  'Improve My Skills',
  'Track Applications',
  'Interview Preparation',
]

export default function FloatingAIAssistant() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)
  const [convId, setConvId] = useState<string | null>(null)
  const [connStatus, setConnStatus] = useState<'checking' | 'connected' | 'offline'>('checking')
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [lastFailedMsg, setLastFailedMsg] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<FloatMsg[]>([
    {
      role: 'assistant',
      content:
        'Hi! How can I help you today?\nI can help you discover startup jobs, analyze your resume, improve your skills, track applications and prepare for interviews.',
      suggested_actions: INITIAL_SUGGESTIONS,
    },
  ])
  const fileRef = useRef<HTMLInputElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    setConnStatus('checking')
    AIService.checkHealth()
      .then(res => setConnStatus(res.status === 'connected' ? 'connected' : 'offline'))
      .catch(() => setConnStatus('offline'))

    if (AuthService.getUser()) {
      AIService.listConversations().then(setConversations).catch(() => {})
    }
  }, [open])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, sending])

  if (pathname === '/ai-agent') return null

  const startNewChat = () => {
    setConvId(null)
    setShowHistory(false)
    setErrorBanner(null)
    setMsgs([
      {
        role: 'assistant',
        content: 'New conversation started! Upload your resume or ask me anything about jobs, skills, or applications.',
      },
    ])
  }

  const loadConv = async (id: string) => {
    try {
      const detail = await AIService.getConversation(id)
      setConvId(detail.id)
      setMsgs(
        detail.messages.map((m: any) => ({
          role: m.role,
          content: m.content,
          jobs: m.jobs,
          resume_analysis: m.resume_analysis,
        }))
      )
      setShowHistory(false)
      setErrorBanner(null)
    } catch {
      setErrorBanner('Could not load conversation history.')
    }
  }

  const handleUpload = async (file: File) => {
    if (!AuthService.getUser()) {
      setMsgs(prev => [...prev, { role: 'assistant', content: 'Please sign in first to upload and analyze your resume.' }])
      return
    }
    setErrorBanner(null)
    setSending(true)
    setMsgs(prev => [...prev, { role: 'user', content: `Uploaded resume: ${file.name}` }])
    try {
      const res = await AIService.uploadAttachment(convId, file)
      if (res.conversation_id && res.conversation_id !== 'guest') setConvId(res.conversation_id)
      setMsgs(prev => [
        ...prev,
        { role: 'assistant', content: res.assistant_message, resume_analysis: res.resume_analysis },
      ])
    } catch (err: any) {
      setErrorBanner(err.message || 'We could not read this document. Please upload a valid PDF, DOCX, or TXT file.')
    } finally {
      setSending(false)
    }
  }

  const handleSend = async (text: string) => {
    const clean = text.trim()
    if (!clean || sending) return
    setErrorBanner(null)
    setInput('')
    setMsgs(prev => [...prev, { role: 'user', content: clean }])
    setSending(true)
    try {
      const res = await AIService.chat(clean, convId)
      if (res.conversation_id && res.conversation_id !== 'guest') setConvId(res.conversation_id)
      setConnStatus('connected')
      setMsgs(prev => [
        ...prev,
        {
          role: 'assistant',
          content: res.assistant_message,
          jobs: res.jobs,
          resume_analysis: res.resume_analysis,
          suggested_actions: res.suggested_actions,
        },
      ])
      setLastFailedMsg(null)
    } catch {
      setInput(clean)
      setLastFailedMsg(clean)
      setConnStatus('offline')
      setErrorBanner('Connection lost. Your message has been preserved.')
    } finally {
      setSending(false)
    }
  }

  const toggleVoice = () => {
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
    <div className="fixed bottom-5 right-5 z-50 select-none">
      {open ? (
        <div className="w-[350px] sm:w-[400px] h-[520px] rounded-xl bg-[#F8F7F4] dark:bg-surface border border-[#E7E6EA] dark:border-subtle shadow-lg flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-[#171B34] text-white flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 flex-shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-bold truncate block">StartupAtlas AI Career Agent</span>
                <span className="inline-flex items-center gap-1 text-[10px] text-white/90">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      connStatus === 'connected'
                        ? 'bg-emerald-300'
                        : connStatus === 'checking'
                        ? 'bg-amber-300 animate-pulse'
                        : 'bg-rose-300'
                    }`}
                  />
                  <span>
                    {connStatus === 'connected'
                      ? 'Connected'
                      : connStatus === 'checking'
                      ? 'Connecting...'
                      : 'Offline'}
                  </span>
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                title="Conversation history"
                aria-label="Conversation history"
              >
                <History className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={startNewChat}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                title="New Chat"
                aria-label="New Chat"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <Link
                href="/ai-agent"
                onClick={() => setOpen(false)}
                className="text-[11px] px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 flex items-center gap-0.5"
              >
                <span>Expand</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                aria-label="Close AI Agent"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs select-text">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#687386] dark:text-muted mb-2">
                Recent Conversations
              </p>
              {conversations.length === 0 ? (
                <p className="text-[#687386] dark:text-muted text-center py-6">No saved conversations yet.</p>
              ) : (
                conversations.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => loadConv(c.id)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-secondary border border-[#E7E6EA] dark:border-subtle hover:border-[#6346ED] text-[#172033] dark:text-main truncate cursor-pointer"
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs select-text">
              {msgs.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 space-y-1.5 leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#6346ED] text-white'
                        : 'bg-[#F2F0FA] dark:bg-secondary text-[#172033] dark:text-main border border-[#E7E6EA] dark:border-subtle'
                    }`}
                  >
                    <p className="whitespace-pre-line">{m.content}</p>
                    {m.resume_analysis && (
                      <div className="p-2 rounded-xl bg-white dark:bg-surface border border-[#E7E6EA] dark:border-subtle text-[11px] space-y-1">
                        <p className="font-bold flex items-center gap-1 text-[#16A779]">
                          <FileText className="w-3 h-3" /> ATS Score: {m.resume_analysis.ats_score}%
                        </p>
                        <p className="text-[#687386] dark:text-muted">
                          Skills: {m.resume_analysis.technical_skills?.slice(0, 6).join(', ')}
                        </p>
                      </div>
                    )}
                    {m.jobs && m.jobs.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {m.jobs.slice(0, 3).map(j => (
                          <Link
                            key={j.id}
                            href={`/jobs/${j.id}`}
                            onClick={() => setOpen(false)}
                            className="block p-2 rounded-xl bg-white dark:bg-surface border border-[#E7E6EA] dark:border-subtle hover:border-[#4F46E5] text-[11px] font-semibold text-[#172033] dark:text-main truncate"
                          >
                            {j.title} — {j.company?.name}
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.suggested_actions && m.suggested_actions.length > 0 && (
                      <div className="pt-1.5 flex flex-wrap gap-1.5">
                        {m.suggested_actions.slice(0, 4).map(act => (
                          <button
                            key={act}
                            type="button"
                            onClick={() => handleSend(act)}
                            className="px-2 py-1 rounded-full bg-white dark:bg-surface border border-[#E7E6EA] dark:border-subtle hover:border-[#4F46E5] hover:text-[#4F46E5] text-[10px] font-medium text-[#172033] dark:text-main transition-colors cursor-pointer"
                          >
                            {act}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-lg px-3.5 py-2 bg-[#F2F0FA] dark:bg-secondary border border-[#E7E6EA] dark:border-subtle text-[11px] text-[#687386] dark:text-muted flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#4F46E5] animate-pulse" />
                    <span>Generating response...</span>
                  </div>
                </div>
              )}

              {errorBanner && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-600 dark:text-rose-300">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{errorBanner}</span>
                  </div>
                  {lastFailedMsg && (
                    <button
                      type="button"
                      onClick={() => handleSend(lastFailedMsg)}
                      className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={e => {
              e.preventDefault()
              handleSend(input)
            }}
            className="p-2.5 border-t border-[#E7E6EA] dark:border-subtle flex items-center gap-1.5 bg-white dark:bg-background flex-shrink-0"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0]
                if (f) handleUpload(f)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="p-2 rounded-xl text-[#687386] hover:text-[#172033] dark:hover:text-main hover:bg-[#F8F7F4] dark:hover:bg-secondary cursor-pointer flex-shrink-0"
              title="Upload Resume (PDF, DOCX, TXT)"
              aria-label="Upload Resume"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask AI about jobs, resume, or skills..."
              className="flex-1 h-9 px-3 rounded-xl bg-[#F8F7F4] dark:bg-surface border border-[#E7E6EA] dark:border-subtle text-xs text-[#172033] dark:text-main placeholder:text-[#687386] focus:outline-none focus:border-[#6346ED]"
            />
            <button
              type="button"
              onClick={toggleVoice}
              className={`p-2 rounded-xl cursor-pointer flex-shrink-0 ${
                listening ? 'text-rose-500 bg-rose-500/10' : 'text-[#687386] hover:text-[#172033]'
              }`}
              title="Voice input"
              aria-label="Voice input"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="p-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white disabled:opacity-40 cursor-pointer flex-shrink-0 transition-colors"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-11 px-4 rounded-full bg-[#171B34] hover:bg-[#23294d] text-white text-xs font-semibold shadow-lg border border-white/10 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-indigo-400" />
          <span>Career Assistant</span>
        </button>
      )}
    </div>
  )
}
