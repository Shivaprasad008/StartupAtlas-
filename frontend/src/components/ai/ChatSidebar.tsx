'use client'

import { useState } from 'react'
import { ConversationSummaryItem } from '@/services/ai-service'
import {
  Plus,
  Search,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Archive,
  Trash2,
  Sparkles,
  PanelLeftClose,
} from 'lucide-react'

interface ChatSidebarProps {
  conversations: ConversationSummaryItem[]
  activeConvId: string | null
  searchQuery: string
  showArchived: boolean
  isOpen: boolean
  onCloseMobile: () => void
  onCollapseDesktop: () => void
  onSearchChange: (q: string) => void
  onToggleArchived: () => void
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onRenameConversation: (id: string, newTitle: string) => void
  onArchiveConversation: (id: string, archive: boolean) => void
  onDeleteConversation: (id: string) => void
}

function groupByDate(items: ConversationSummaryItem[]) {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86400000
  const startOf7Days = startOfToday - 7 * 86400000

  const groups: Record<string, ConversationSummaryItem[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  }

  for (const item of items) {
    const ts = new Date(item.updated_at).getTime()
    if (ts >= startOfToday) groups.Today.push(item)
    else if (ts >= startOfYesterday) groups.Yesterday.push(item)
    else if (ts >= startOf7Days) groups['Previous 7 Days'].push(item)
    else groups.Older.push(item)
  }
  return groups
}

function formatShortTime(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function ChatSidebar({
  conversations,
  activeConvId,
  searchQuery,
  showArchived,
  isOpen,
  onCloseMobile,
  onCollapseDesktop,
  onSearchChange,
  onToggleArchived,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onArchiveConversation,
  onDeleteConversation,
}: ChatSidebarProps) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const grouped = groupByDate(conversations)

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/35 z-30 md:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`${
          isOpen ? 'flex fixed md:static inset-y-0 left-0' : 'hidden'
        } flex-col w-68 sm:w-72 flex-shrink-0 bg-surface border-r border-subtle h-full select-none z-40`}
      >
        {/* Top Header: Brand + Collapse + New Chat + Search */}
        <div className="p-3.5 border-b border-subtle space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-xs font-bold text-main leading-tight">StartupAtlas</p>
                <p className="text-[10px] text-muted">Career Assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onCollapseDesktop()
                onCloseMobile()
              }}
              className="p-1.5 rounded-lg text-muted hover:text-main hover:bg-secondary transition-colors cursor-pointer"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onNewChat()
              onCloseMobile()
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-background border border-subtle text-xs text-main placeholder:text-muted focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        {/* Date-grouped Chat History */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
          {Object.entries(grouped).map(([label, items]) => {
            if (!items.length) return null
            return (
              <div key={label} className="space-y-1">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted">{label}</p>
                {items.map(conv => {
                  const isActive = conv.id === activeConvId
                  const isRenaming = renamingId === conv.id
                  return (
                    <div
                      key={conv.id}
                      className={`group relative flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                        isActive
                          ? 'bg-[#2563EB]/10 text-main border border-[#2563EB]/25 font-semibold'
                          : 'text-muted hover:text-main hover:bg-secondary/70 border border-transparent'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                      {isRenaming ? (
                        <form
                          className="flex-1"
                          onSubmit={e => {
                            e.preventDefault()
                            if (renameValue.trim()) {
                              onRenameConversation(conv.id, renameValue.trim())
                            }
                            setRenamingId(null)
                          }}
                        >
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={e => setRenameValue(e.target.value)}
                            onBlur={() => setRenamingId(null)}
                            className="w-full px-1.5 py-0.5 rounded bg-background border border-[#2563EB] text-xs text-main focus:outline-none"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id)
                            onCloseMobile()
                          }}
                          className="flex-1 text-left truncate cursor-pointer"
                        >
                          <span className="block truncate">{conv.title}</span>
                          <span className="block text-[10px] text-muted/80 font-normal">
                            {formatShortTime(conv.updated_at)}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          setMenuOpenId(menuOpenId === conv.id ? null : conv.id)
                        }}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-secondary text-muted hover:text-main transition-opacity cursor-pointer"
                        aria-label="Conversation options"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>

                      {menuOpenId === conv.id && (
                        <div
                          className="absolute right-1 top-9 w-36 rounded-xl bg-surface border border-subtle shadow-xl py-1 z-50 text-[11px]"
                          onMouseLeave={() => setMenuOpenId(null)}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(conv.id)
                              setRenameValue(conv.title)
                              setMenuOpenId(null)
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-main hover:bg-secondary text-left"
                          >
                            <Pencil className="w-3 h-3" /> Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onArchiveConversation(conv.id, !conv.is_archived)
                              setMenuOpenId(null)
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-main hover:bg-secondary text-left"
                          >
                            <Archive className="w-3 h-3" /> {conv.is_archived ? 'Unarchive' : 'Archive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteConversation(conv.id)
                              setMenuOpenId(null)
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-rose-500 hover:bg-rose-500/10 text-left"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}

          {conversations.length === 0 && (
            <div className="px-3 py-8 text-center text-xs text-muted">
              No conversations yet. Start a new chat or ask a question!
            </div>
          )}
        </div>

        {/* Footer: Toggle Archived */}
        <div className="p-2.5 border-t border-subtle flex items-center justify-between text-[11px] text-muted">
          <button
            type="button"
            onClick={onToggleArchived}
            className="flex items-center gap-1.5 hover:text-main transition-colors cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{showArchived ? 'Hide Archived' : 'Show Archived'}</span>
          </button>
          <span className="text-[10px] opacity-75">{conversations.length} chats</span>
        </div>
      </aside>
    </>
  )
}
