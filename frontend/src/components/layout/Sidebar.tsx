import {
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Settings,
  Shield,
  Sparkles,
  ArrowLeftRight,
  X,
  Swords,
} from 'lucide-react'
import { forwardRef, useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import './Sidebar.css'

const NAV = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/portfolios', label: 'Portfolios', icon: Briefcase },
  { to: '/app/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/app/leagues', label: 'Leagues', icon: Swords },
  { to: '/app/alerts', label: 'Alerts', icon: Bell },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/app/admin', label: 'Admin', icon: Shield, adminOnly: true },
  { to: '/app/settings', label: 'Settings', icon: Settings },
] as const

export const Sidebar = forwardRef<
  HTMLElement,
  {
    collapsed: boolean
    isMobile: boolean
    mobileNavOpen: boolean
    onToggleCollapse: () => void
    onCloseMobile: () => void
  }
>(function Sidebar(
  { collapsed, isMobile, mobileNavOpen, onToggleCollapse, onCloseMobile },
  ref,
) {
  const { user } = useAuth()
  const navItems = useMemo(
    () =>
      NAV.filter((item) => {
        if ('adminOnly' in item && item.adminOnly) return user?.role === 'ADMIN'
        return true
      }),
    [user?.role],
  )

  const asideClass = [
    'tl-sidebar',
    isMobile ? 'tl-sidebar--drawer' : '',
    isMobile && mobileNavOpen ? 'tl-sidebar--drawer-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <aside ref={ref} className={asideClass} aria-label="Main navigation">
      <div className="tl-sidebar__brand">
        <div className="tl-sidebar__logo" aria-hidden>
          TL
        </div>
        <div>
          <div className="tl-sidebar__name">TreasuryLens</div>
          <div className="tl-sidebar__tag">AI</div>
        </div>
      </div>
      <nav className="tl-sidebar__nav" aria-label="Primary">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `tl-sidebar__link ${isActive ? 'tl-sidebar__link--active' : ''}`.trim()
            }
            end={to === '/app/dashboard'}
            onClick={() => {
              if (isMobile) onCloseMobile()
            }}
          >
            <Icon size={18} strokeWidth={1.75} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="tl-sidebar__foot">
        {isMobile ? (
          <button
            type="button"
            className="tl-sidebar__collapse"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} strokeWidth={1.75} />
            <span>Close menu</span>
          </button>
        ) : (
          <button
            type="button"
            className="tl-sidebar__collapse"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            <span>Collapse</span>
          </button>
        )}
      </div>
    </aside>
  )
})
