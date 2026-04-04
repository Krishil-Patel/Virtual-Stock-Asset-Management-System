import { Outlet, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { useTheme } from '@/context/ThemeContext'
import { RightPanelProvider, useRightPanel } from '@/context/RightPanelContext'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useCallback, useEffect, useRef, useState } from 'react'
import './AppShell.css'

const MOBILE_NAV_QUERY = '(max-width: 768px)'
const RIGHT_OVERLAY_QUERY = '(max-width: 1100px)'

function AppShellInner() {
  const location = useLocation()
  const isMobile = useMediaQuery(MOBILE_NAV_QUERY)
  const rightOverlay = useMediaQuery(RIGHT_OVERLAY_QUERY)
  const [collapsed, setCollapsed] = useLocalStorageState('tl-sidebar-collapsed', false)
  const { theme, toggleTheme } = useTheme()
  const { slot, open, setOpen } = useRightPanel()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const rightPanelRef = useRef<HTMLElement>(null)
  const showRight = Boolean(slot && open)

  useFocusTrap(isMobile && mobileNavOpen, sidebarRef)
  useFocusTrap(showRight && rightOverlay, rightPanelRef)

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), [])
  const toggleMobileNav = useCallback(() => setMobileNavOpen((o) => !o), [])

  /** Context panel as overlay on tablet; keep it closed by default on phones to save space. */
  useEffect(() => {
    if (isMobile) setOpen(false)
  }, [isMobile, setOpen])

  useEffect(() => {
    closeMobileNav()
  }, [location.pathname, closeMobileNav])

  useEffect(() => {
    if (!isMobile) setMobileNavOpen(false)
  }, [isMobile])

  useEffect(() => {
    if (!mobileNavOpen || !isMobile) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobileNav()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileNavOpen, isMobile, closeMobileNav])

  useEffect(() => {
    if (!slot || !open || !rightOverlay) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [slot, open, rightOverlay, setOpen])

  useEffect(() => {
    if (!isMobile || !mobileNavOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [isMobile, mobileNavOpen])

  const rightTitle = slot?.title
  const rightBody = slot?.children

  const desktopCollapsed = collapsed && !isMobile

  return (
    <div
      className={`tl-app ${desktopCollapsed ? 'tl-app--collapsed' : ''} ${showRight ? 'tl-app--right-open' : ''} ${isMobile ? 'tl-app--mobile' : ''} ${isMobile && mobileNavOpen ? 'tl-app--mobile-nav-open' : ''}`.trim()}
    >
      {isMobile && mobileNavOpen ? (
        <button
          type="button"
          className="tl-mobile-nav-backdrop"
          aria-label="Close navigation menu"
          onClick={closeMobileNav}
        />
      ) : null}
      <Sidebar
        ref={sidebarRef}
        collapsed={desktopCollapsed}
        isMobile={isMobile}
        mobileNavOpen={mobileNavOpen}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        onCloseMobile={closeMobileNav}
      />
      <div className="tl-app__main">
        <Topbar
          theme={theme}
          onToggleTheme={toggleTheme}
          isMobile={isMobile}
          mobileNavOpen={mobileNavOpen}
          onMobileNavToggle={toggleMobileNav}
        />
        <div className="tl-app__body">
          <div className="tl-app__content">
            <Outlet />
          </div>
          {slot && showRight ? (
            <button
              type="button"
              className="tl-right-panel-backdrop"
              aria-label="Close context panel"
              onClick={() => setOpen(false)}
            />
          ) : null}
          {slot ? (
            <aside
              ref={rightPanelRef}
              className={`tl-app__right ${showRight ? '' : 'tl-app__right--hidden'}`.trim()}
              aria-hidden={!showRight}
            >
              <div className="tl-app__right-head">
                <h2 className="tl-app__right-title">{rightTitle}</h2>
                <button
                  type="button"
                  className="tl-app__right-close"
                  aria-label="Close context panel"
                  onClick={() => setOpen(false)}
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>
              <div className="tl-app__right-body">{rightBody}</div>
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  return (
    <RightPanelProvider>
      <AppShellInner />
    </RightPanelProvider>
  )
}
