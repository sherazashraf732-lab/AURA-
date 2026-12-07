import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { ArrowUpRight, Library, MessageSquarePlus, PanelLeft, Search, Sparkles, FolderKanban } from 'lucide-react'
import { AuraMark } from '@/components/brand/AuraMark'
import { cn } from '@/lib/utils'

export type HistoryItem = { id: string; title: string; to?: string; active?: boolean; onClick?: () => void }

const pill = 'aura-pill flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-fg transition hover:bg-white hover:shadow-sm'

/** Sidebar from the approved design: brand, search, main links, chat history. Same look for guests and members. */
export function DesignSidebar({
  onNewChat,
  newChatTo,
  history,
  historyTo,
  guest,
  footer,
  onCollapse,
  disabled,
}: {
  onNewChat?: () => void
  newChatTo?: string
  history: HistoryItem[]
  historyTo?: string
  guest?: boolean
  footer?: ReactNode
  onCollapse?: () => void
  disabled?: boolean
}) {
  const [q, setQ] = useState('')
  const shown = q.trim() ? history.filter((h) => h.title.toLowerCase().includes(q.trim().toLowerCase())) : history
  const links: [string, string, typeof Library][] = [
    ['Library', guest ? '/login' : '/app/tools', Library],
    ['Assistants', guest ? '/login' : '/app/assistants', Sparkles],
    ['Projects', guest ? '/login' : '/app/projects', FolderKanban],
  ]
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="mb-3 flex items-center justify-between px-1 pt-1">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-wide text-fg">
          <AuraMark size={28} /> AURA
        </Link>
        {onCollapse ? (
          <button type="button" aria-label="Hide sidebar" title="Hide sidebar" onClick={onCollapse} className="rounded-lg p-1.5 text-muted hover:bg-white/70 hover:text-fg">
            <PanelLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <label className={cn(pill, 'cursor-text')}>
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search chats" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
      </label>
      {newChatTo ? (
        <NavLink to={newChatTo} end onClick={onNewChat} className={pill}>
          <MessageSquarePlus className="h-4 w-4" aria-hidden /> New Chat
        </NavLink>
      ) : (
        <button type="button" onClick={onNewChat} disabled={disabled} className={pill}>
          <MessageSquarePlus className="h-4 w-4" aria-hidden /> New Chat
        </button>
      )}
      <nav aria-label="Main" className="flex flex-col gap-2">
      {links.map(([label, to, Icon]) => (
        <NavLink key={label} to={to} className={({ isActive }) => cn(pill, isActive && !guest && 'bg-white ring-1 ring-primary/25')}>
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </NavLink>
      ))}
      </nav>
      <div className="mt-4 flex items-center justify-between px-1">
        <p className="text-sm font-semibold text-fg">Chat History</p>
        {historyTo ? (
          <Link to={historyTo} aria-label="All chats" className="text-muted hover:text-fg"><ArrowUpRight className="h-4 w-4" /></Link>
        ) : (
          <ArrowUpRight className="h-4 w-4 text-muted" aria-hidden />
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {shown.length === 0 ? <p className="px-1 py-2 text-xs text-muted">{q ? 'No chats match.' : 'Your chats will show here.'}</p> : null}
        {shown.map((h) => {
          const cls = cn('flex w-full items-center gap-2 truncate rounded-lg px-1 py-1.5 text-left text-sm', h.active ? 'font-medium text-fg' : 'text-fg/80 hover:text-fg')
          const body = <><ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden /><span className="truncate">{h.title}</span></>
          return h.to ? (
            <NavLink key={h.id} to={h.to} className={cls}>{body}</NavLink>
          ) : (
            <button key={h.id} type="button" disabled={disabled} onClick={h.onClick} className={cls}>{body}</button>
          )
        })}
      </div>
      {footer}
    </div>
  )
}
