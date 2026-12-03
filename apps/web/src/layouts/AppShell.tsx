import { useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import * as Dialog from '@radix-ui/react-dialog'
import { Download, LogOut, Menu, Moon, Plus, Search, Settings, Sun, X } from 'lucide-react'
import { useInstallPrompt } from '@/lib/install'
import { useQuery } from '@tanstack/react-query'
import type { Conversation } from '@/lib/chat'
import { AuraMark } from '@/components/brand/AuraMark'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/form'
import { Spinner } from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { MODULES } from '@/lib/modules'
import { usePreferences } from '@/lib/preferences'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

const PRIMARY: [string, string][] = [
  ['Chats', '/app/chat'],
  ['Projects', '/app/projects'],
  ['Research', '/app/research'],
  ['Documents', '/app/documents'],
]

function Recents() {
  const list = useQuery({ queryKey: ['conversations', ''], queryFn: () => api<Conversation[]>('/conversations') })
  if (!list.data?.length) return null
  return (
    <div className="pt-3">
      <p className="px-3 pb-1 text-xs text-muted">Recents</p>
      {list.data.slice(0, 12).map((c) => (
        <NavLink key={c.id} to={`/app/chat/${c.id}`} className={({ isActive }) => cn('block truncate rounded-lg px-3 py-2 text-sm', isActive ? 'bg-surface-2' : 'hover:bg-surface-2')}>
          {c.title}
        </NavLink>
      ))}
    </div>
  )
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { me } = useAuth()
  const items = MODULES.filter((m) => m.status === 'live' && (!m.adminOnly || me?.role === 'admin'))
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map((m) => (
        <NavLink
          key={m.id}
          to={m.path}
          end={m.path === '/app'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              isActive ? 'bg-primary/15 text-fg shadow-[inset_2px_0_0_var(--primary)]' : 'text-muted hover:bg-surface-2 hover:text-fg',
            )
          }
        >
          <m.icon className="h-4 w-4" aria-hidden /> {m.name}
        </NavLink>
      ))}
    </nav>
  )
}

function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const { me } = useAuth()
  const [q, setQ] = useState('')
  const results = useMemo(
    () =>
      MODULES.filter((m) => m.status === 'live' && (!m.adminOnly || me?.role === 'admin')).filter((m) =>
        `${m.name} ${m.summary}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [q, me],
  )
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-24 z-50 w-[min(560px,92vw)] -translate-x-1/2 rounded-xl border border-border bg-bg-elevated p-2 shadow-glow">
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Dialog.Description className="sr-only">Search pages and jump to them.</Dialog.Description>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                nav(results[0].path)
                onOpenChange(false)
              }
            }}
            placeholder="Go to…"
            aria-label="Search pages"
            className="h-11 w-full rounded-lg bg-transparent px-3 text-sm outline-none"
          />
          <ul className="max-h-72 overflow-auto">
            {results.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
                  onClick={() => {
                    nav(m.path)
                    onOpenChange(false)
                  }}
                >
                  <m.icon className="h-4 w-4 text-muted" aria-hidden />
                  <span>{m.name}</span>
                  <span className="ml-auto truncate text-xs text-muted">{m.summary}</span>
                </button>
              </li>
            ))}
            {results.length === 0 ? <li className="px-3 py-4 text-sm text-muted">No matches.</li> : null}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function VerifyBanner() {
  const { me } = useAuth()
  const [sent, setSent] = useState(false)
  if (!me || me.email_verified) return null
  return (
    <div className="px-4 pt-4 md:px-8">
      <Alert tone="info">
        Verify your email to start using AI features.{' '}
        {sent ? (
          'A new link was sent.'
        ) : (
          <button
            type="button"
            className="font-medium text-primary-strong underline"
            onClick={() => void api('/auth/resend-verification', { json: { email: me.email } }).then(() => setSent(true))}
          >
            Resend link
          </button>
        )}
      </Alert>
    </div>
  )
}

export function AppShell() {
  const { canInstall, install } = useInstallPrompt()
  const { me, loading, logout } = useAuth()
  const { theme, setTheme } = usePreferences()
  const [palette, setPalette] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const location = useLocation()
  const nav = useNavigate()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (loading)
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner label="Loading workspace" />
      </div>
    )
  // Visitors without an account can chat as guests; other modules need sign-in.
  if (!me) return <Navigate to={location.pathname === '/app' || location.pathname.startsWith('/app/chat') ? '/chat' : '/login'} replace />

  const sidebarBody = (
    <>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          <NavLink to="/app/chat" end className="mb-2 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
            <Plus className="h-4 w-4" aria-hidden /> New chat
          </NavLink>
          {PRIMARY.map(([label, to]) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn('block rounded-lg px-3 py-2 text-sm', isActive ? 'bg-surface-2' : 'hover:bg-surface-2')}>
              {label}
            </NavLink>
          ))}
          <Recents />
          <details className="pt-2">
            <summary className="cursor-pointer px-3 py-1 text-xs text-muted">More tools</summary>
            <div className="mt-1"><NavItems /></div>
          </details>
        </div>
        <NavLink to="/app/settings" className="mt-3 flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-surface-2" aria-label="Profile and settings">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-fg text-xs font-semibold text-bg">
            {(me.display_name || me.email).slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1 truncate">{me.display_name || me.email}</span>
          <Settings className="h-4 w-4 text-muted" aria-hidden />
        </NavLink>
        <div className="mt-1 flex gap-1 px-1">
          <Button variant="ghost" size="sm" onClick={() => setPalette(true)}><Search className="h-4 w-4" /> Search</Button>
          <Button variant="ghost" size="icon" aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {canInstall ? (
            <Button variant="ghost" size="icon" aria-label="Install AURA as an app" title="Install app" onClick={() => void install()}><Download className="h-4 w-4" /></Button>
          ) : null}
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => void logout().then(() => nav('/login'))}><LogOut className="h-4 w-4" /></Button>
        </div>
        <p className="mt-2 px-2 text-[11px] text-muted">Created by Sheraz Ashraf</p>
    </>
  )

  return (
    <div className="aura-backdrop flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-bg-elevated p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2 font-semibold tracking-wide">
          <AuraMark size={30} /> AURA
        </div>
        {sidebarBody}
      </aside>

      <Dialog.Root open={mobileNav} onOpenChange={setMobileNav}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 md:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-bg-elevated p-4 md:hidden">
            <Dialog.Title className="mb-4 flex items-center justify-between font-semibold">
              <span className="flex items-center gap-2"><AuraMark size={28} /> AURA</span>
              <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close menu"><X className="h-4 w-4" /></Button></Dialog.Close>
            </Dialog.Title>
            <Dialog.Description className="sr-only">Main navigation</Dialog.Description>
            {/* Same sidebar as desktop; following any link closes the menu. */}
            <div className="flex h-[calc(100%-3rem)] flex-col" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setMobileNav(false) }}>
              {sidebarBody}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 px-3 md:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setMobileNav(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <span className="flex flex-1 items-center justify-center gap-2 font-semibold"><AuraMark size={22} /> AURA</span>
          <Button variant="ghost" size="icon" aria-label="New chat" onClick={() => nav('/app/chat')}>
            <Plus className="h-5 w-5" />
          </Button>
        </header>
        <VerifyBanner />
        <main id="main" className="min-h-0 flex-1 overflow-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  )
}
