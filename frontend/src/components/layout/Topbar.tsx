import {
  ArrowLeftRight,
  Bell,
  Briefcase,
  ChevronDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  PanelRight,
  Shield,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import type { AlertEventResponse, SpringPage } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { useRightPanel } from '@/context/RightPanelContext'
import { apiFetch, readJson } from '@/lib/http'
import { Button } from '@/components/ui/Button'
import './Topbar.css'

type PaletteCommand = {
  id: string
  label: string
  hint: string
  keywords: string
  icon: LucideIcon
  action: () => void
}

function useModKLabel(): string {
  return useMemo(() => {
    if (typeof navigator === 'undefined') return '⌘K'
    return /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? '⌘K' : 'Ctrl+K'
  }, [])
}

export function Topbar({
  theme,
  onToggleTheme,
  isMobile = false,
  mobileNavOpen = false,
  onMobileNavToggle,
}: {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  isMobile?: boolean
  mobileNavOpen?: boolean
  onMobileNavToggle?: () => void
}) {
  const { user, logout, token } = useAuth()
  const { slot: rightPanelSlot, open: rightPanelOpen, toggle: toggleRightPanel } = useRightPanel()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const modK = useModKLabel()

  const initials = useMemo(() => {
    const name = user?.fullName?.trim() || user?.email?.trim()
    if (!name) return 'TL'
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
  }, [user])

  const [menuOpen, setMenuOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const paletteInputRef = useRef<HTMLInputElement>(null)

  const [notifOpen, setNotifOpen] = useState(false)
  const notifWrapRef = useRef<HTMLDivElement>(null)
  const [openAlertCount, setOpenAlertCount] = useState<number | null>(null)

  const [accountOpen, setAccountOpen] = useState(false)
  const accountWrapRef = useRef<HTMLDivElement>(null)

  const loadOpenAlerts = useCallback(async () => {
    if (!token) {
      setOpenAlertCount(null)
      return
    }
    try {
      const res = await apiFetch('/api/v1/alerts?status=OPEN&page=0&size=1&sort=triggeredAt,desc', { token })
      const body = await readJson<SpringPage<AlertEventResponse>>(res)
      setOpenAlertCount(body.totalElements)
    } catch {
      setOpenAlertCount(null)
    }
  }, [token])

  useEffect(() => {
    void loadOpenAlerts()
  }, [loadOpenAlerts, pathname])

  useEffect(() => {
    function onAlertsChanged() {
      void loadOpenAlerts()
    }
    window.addEventListener('tl-alerts-changed', onAlertsChanged)
    return () => window.removeEventListener('tl-alerts-changed', onAlertsChanged)
  }, [loadOpenAlerts])

  useEffect(() => {
    if (!notifOpen) return
    function onDoc(e: MouseEvent) {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [notifOpen])

  useEffect(() => {
    if (!accountOpen) return
    function onDoc(e: MouseEvent) {
      if (accountWrapRef.current && !accountWrapRef.current.contains(e.target as Node)) {
        setAccountOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAccountOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [accountOpen])

  const openPalette = useCallback(() => {
    setAccountOpen(false)
    setPaletteOpen(true)
  }, [])

  const closePalette = useCallback(() => {
    setPaletteOpen(false)
    setPaletteQuery('')
    setHighlight(0)
  }, [])

  const runAndClose = useCallback(
    (fn: () => void) => {
      fn()
      closePalette()
    },
    [closePalette],
  )

  const commands = useMemo<PaletteCommand[]>(() => {
    const nav: PaletteCommand[] = [
      {
        id: 'go-dashboard',
        label: 'Dashboard',
        hint: 'Navigate',
        keywords: 'home overview summary',
        icon: LayoutDashboard,
        action: () => runAndClose(() => navigate('/app/dashboard')),
      },
      {
        id: 'go-portfolios',
        label: 'Portfolios',
        hint: 'Navigate',
        keywords: 'holdings accounts book',
        icon: Briefcase,
        action: () => runAndClose(() => navigate('/app/portfolios')),
      },
      {
        id: 'go-transactions',
        label: 'Transactions',
        hint: 'Navigate',
        keywords: 'ledger trades history',
        icon: ArrowLeftRight,
        action: () => runAndClose(() => navigate('/app/transactions')),
      },
      {
        id: 'go-alerts',
        label: 'Alerts',
        hint: 'Navigate',
        keywords: 'notifications risk',
        icon: Bell,
        action: () => runAndClose(() => navigate('/app/alerts')),
      },
      {
        id: 'go-reports',
        label: 'Reports',
        hint: 'Navigate',
        keywords: 'export pdf excel',
        icon: FileText,
        action: () => runAndClose(() => navigate('/app/reports')),
      },
      {
        id: 'go-ai',
        label: 'AI Assistant',
        hint: 'Navigate',
        keywords: 'copilot chat ask',
        icon: Sparkles,
        action: () => runAndClose(() => navigate('/app/ai')),
      },
      {
        id: 'go-settings',
        label: 'Settings',
        hint: 'Navigate',
        keywords: 'preferences profile',
        icon: Settings,
        action: () => runAndClose(() => navigate('/app/settings')),
      },
    ]

    if (user?.role === 'ADMIN') {
      nav.push({
        id: 'go-admin',
        label: 'Admin',
        hint: 'Navigate',
        keywords: 'system users configuration',
        icon: Shield,
        action: () => runAndClose(() => navigate('/app/admin')),
      })
    }

    const quick: PaletteCommand[] = [
      {
        id: 'new-portfolio',
        label: 'New portfolio',
        hint: 'Quick action',
        keywords: 'create add',
        icon: Plus,
        action: () => runAndClose(() => navigate('/app/portfolios?action=new-portfolio')),
      },
      {
        id: 'new-transaction',
        label: 'Add transaction',
        hint: 'Quick action',
        keywords: 'ledger buy sell',
        icon: ArrowLeftRight,
        action: () => runAndClose(() => navigate('/app/transactions?action=new')),
      },
      {
        id: 'new-report',
        label: 'Generate report',
        hint: 'Quick action',
        keywords: 'create export',
        icon: FileText,
        action: () => runAndClose(() => navigate('/app/reports?action=create')),
      },
      {
        id: 'ask-ai',
        label: 'Ask AI',
        hint: 'Quick action',
        keywords: 'copilot question',
        icon: Sparkles,
        action: () => runAndClose(() => navigate('/app/ai')),
      },
      {
        id: 'new-alert',
        label: 'Create alert rule',
        hint: 'Quick action',
        keywords: 'risk notify',
        icon: Bell,
        action: () => runAndClose(() => navigate('/app/alerts?action=new-rule')),
      },
    ]

    return [...nav, ...quick]
  }, [navigate, runAndClose, user?.role])

  const filteredCommands = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => {
      const hay = `${c.label} ${c.hint} ${c.keywords}`.toLowerCase()
      return hay.includes(q)
    })
  }, [commands, paletteQuery])

  useEffect(() => {
    setHighlight(0)
  }, [paletteQuery])

  useEffect(() => {
    if (highlight >= filteredCommands.length) {
      setHighlight(Math.max(0, filteredCommands.length - 1))
    }
  }, [filteredCommands.length, highlight])

  useEffect(() => {
    function onGlobalKey(e: KeyboardEvent) {
      if (!((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        return
      }
      const t = e.target
      if (t instanceof HTMLElement && !t.closest('.tl-cmd-panel')) {
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t.isContentEditable) {
          return
        }
      }
      e.preventDefault()
      setPaletteOpen((open) => {
        if (open) {
          setPaletteQuery('')
          setHighlight(0)
          return false
        }
        return true
      })
    }
    window.addEventListener('keydown', onGlobalKey)
    return () => window.removeEventListener('keydown', onGlobalKey)
  }, [])

  useEffect(() => {
    if (!paletteOpen) return
    paletteInputRef.current?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        closePalette()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlight((i) => Math.min(i + 1, Math.max(0, filteredCommands.length - 1)))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlight((i) => Math.max(0, i - 1))
        return
      }
      if (e.key === 'Enter' && filteredCommands.length > 0) {
        e.preventDefault()
        filteredCommands[highlight]?.action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, closePalette, filteredCommands, highlight])

  const openMenu = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setMenuOpen(true)
  }

  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => setMenuOpen(false), 120)
  }

  const palette =
    paletteOpen &&
    createPortal(
      <div
        className="tl-cmd-backdrop"
        role="presentation"
        onClick={() => closePalette()}
      >
        <div
          className="tl-cmd-panel tl-animate-in"
          role="dialog"
          aria-modal="true"
          aria-label="Search and navigation"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="tl-cmd-search-wrap">
            <Search size={18} strokeWidth={1.75} aria-hidden />
            <input
              ref={paletteInputRef}
              className="tl-cmd-input"
              type="search"
              placeholder="Jump to a page or run a quick action…"
              aria-label="Command palette filter"
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <ul className="tl-cmd-list" role="listbox" aria-label="Results">
            {filteredCommands.length === 0 ? (
              <li className="tl-micro" style={{ padding: '1rem', textAlign: 'center', color: 'var(--tl-text-muted)' }}>
                No matches — try another term.
              </li>
            ) : (
              filteredCommands.map((c, i) => {
                const Icon = c.icon
                const active = i === highlight
                return (
                  <li key={c.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`tl-cmd-item ${active ? 'tl-cmd-item--active' : ''}`.trim()}
                      onMouseEnter={() => setHighlight(i)}
                      onClick={() => c.action()}
                    >
                      <span className="tl-cmd-item__icon">
                        <Icon size={16} strokeWidth={1.75} />
                      </span>
                      <span className="tl-cmd-item__text">
                        <span className="tl-cmd-item__label">{c.label}</span>
                        <span className="tl-cmd-item__hint">{c.hint}</span>
                      </span>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
          <div className="tl-cmd-footer">
            <span>Esc close · ↑↓ select · ↵ open · {modK} toggle</span>
          </div>
        </div>
      </div>,
      document.body,
    )

  return (
    <header className="tl-topbar">
      {isMobile && onMobileNavToggle ? (
        <button
          type="button"
          className="tl-topbar__menu-btn"
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileNavOpen}
          onClick={onMobileNavToggle}
        >
          {mobileNavOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
        </button>
      ) : null}
      <div className="tl-topbar__search">
        <span className="tl-topbar__search-icon">
          <Search size={16} strokeWidth={1.75} />
        </span>
        <input
          type="search"
          readOnly
          placeholder="Search or jump…"
          aria-label="Open command palette"
          title={`Open command palette (${modK})`}
          onFocus={(e) => {
            e.target.blur()
            openPalette()
          }}
          onClick={() => openPalette()}
        />
        <span className="tl-topbar__kbd" aria-hidden>
          {modK}
        </span>
      </div>
      <div className="tl-topbar__actions">
        <button
          type="button"
          className="tl-topbar__icon-btn tl-topbar__cmd-mobile-only"
          aria-label="Open search and navigation"
          onClick={() => openPalette()}
        >
          <Search size={18} strokeWidth={1.75} />
        </button>
        {rightPanelSlot ? (
          <button
            type="button"
            className={`tl-topbar__icon-btn ${rightPanelOpen ? 'tl-topbar__icon-btn--active' : ''}`.trim()}
            aria-label={rightPanelOpen ? 'Hide context panel' : 'Show context panel'}
            aria-pressed={rightPanelOpen}
            onClick={() => toggleRightPanel()}
          >
            <PanelRight size={18} strokeWidth={1.75} />
          </button>
        ) : null}
        <div
          className="tl-dropdown"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
        >
          <Button size="sm" onFocus={openMenu} onBlur={scheduleClose}>
            <Plus size={16} strokeWidth={2} />
            New
            <ChevronDown size={14} />
          </Button>
          {menuOpen ? (
            <div className="tl-dropdown__panel" role="menu">
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/app/portfolios?action=new-portfolio')
                }}
              >
                New portfolio
              </button>
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/app/transactions?action=new')
                }}
              >
                Add transaction
              </button>
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/app/reports?action=create')
                }}
              >
                Generate report
              </button>
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/app/ai')
                }}
              >
                Ask AI
              </button>
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/app/alerts?action=new-rule')
                }}
              >
                Create alert rule
              </button>
            </div>
          ) : null}
        </div>
        <div className="tl-dropdown" ref={notifWrapRef}>
          <button
            type="button"
            className="tl-topbar__icon-btn tl-topbar__icon-btn--notif"
            aria-label={
              openAlertCount != null && openAlertCount > 0
                ? `${openAlertCount} open alerts`
                : 'Notifications'
            }
            aria-expanded={notifOpen}
            aria-haspopup="menu"
            onClick={() => {
              setAccountOpen(false)
              setNotifOpen((o) => !o)
            }}
          >
            <Bell size={18} strokeWidth={1.75} />
            {openAlertCount != null && openAlertCount > 0 ? (
              <span className="tl-topbar__notif-badge">
                {openAlertCount > 99 ? '99+' : openAlertCount}
              </span>
            ) : null}
          </button>
          {notifOpen ? (
            <div className="tl-dropdown__panel tl-dropdown__panel--notif" role="menu">
              <p className="tl-micro tl-dropdown__notif-summary">
                {!token
                  ? 'Sign in to see alerts.'
                  : openAlertCount === null
                    ? 'Could not load alerts.'
                    : openAlertCount === 0
                      ? 'No open alerts.'
                      : `${openAlertCount} open alert${openAlertCount === 1 ? '' : 's'}.`}
              </p>
              <button
                type="button"
                className="tl-dropdown__item"
                role="menuitem"
                onClick={() => {
                  setNotifOpen(false)
                  navigate('/app/alerts')
                }}
              >
                View alerts
              </button>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="tl-topbar__icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? (
            <Sun size={18} strokeWidth={1.75} />
          ) : (
            <Moon size={18} strokeWidth={1.75} />
          )}
        </button>
        <div className="tl-dropdown tl-dropdown--account" ref={accountWrapRef}>
          <button
            type="button"
            className="tl-topbar__avatar-btn"
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
            onClick={() => {
              setNotifOpen(false)
              setAccountOpen((o) => !o)
            }}
          >
            <span aria-hidden>{initials}</span>
            <ChevronDown size={14} strokeWidth={2} className="tl-topbar__avatar-btn__chev" aria-hidden />
          </button>
          {accountOpen ? (
            <div className="tl-dropdown__panel tl-dropdown__panel--account" role="menu">
              <div className="tl-account-menu__header">
                <div className="tl-account-menu__name">
                  {user?.fullName?.trim() || user?.email?.split('@')[0] || 'Account'}
                </div>
                {user?.email ? (
                  <div className="tl-account-menu__email" title={user.email}>
                    {user.email}
                  </div>
                ) : null}
                {user?.role ? (
                  <div className="tl-account-menu__role">{user.role}</div>
                ) : null}
              </div>
              <button
                type="button"
                className="tl-dropdown__item tl-dropdown__item--with-icon"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false)
                  navigate('/app/settings')
                }}
              >
                <Settings size={16} strokeWidth={1.75} aria-hidden />
                Settings
              </button>
              {user?.role === 'ADMIN' ? (
                <button
                  type="button"
                  className="tl-dropdown__item tl-dropdown__item--with-icon"
                  role="menuitem"
                  onClick={() => {
                    setAccountOpen(false)
                    navigate('/app/admin')
                  }}
                >
                  <Shield size={16} strokeWidth={1.75} aria-hidden />
                  Admin
                </button>
              ) : null}
              <div className="tl-account-menu__sep" role="separator" />
              <button
                type="button"
                className="tl-dropdown__item tl-dropdown__item--with-icon tl-dropdown__item--danger"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false)
                  logout()
                  navigate('/login', { replace: true })
                }}
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden />
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {palette}
    </header>
  )
}
