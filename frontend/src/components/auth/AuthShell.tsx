import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './AuthShell.css'

export function AuthShell({
  children,
  footer,
}: {
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="tl-auth">
      <div className="tl-auth__ambient" aria-hidden />
      <div className="tl-auth__grid" aria-hidden />
      <div className="tl-auth__center">
        <Link to="/" className="tl-auth__brand-link">
          <span className="tl-auth__logo" aria-hidden>
            TL
          </span>
          <span className="tl-auth__brand-text">TreasuryLens AI</span>
        </Link>
        {children}
        {footer ? <div className="tl-auth__footer">{footer}</div> : null}
      </div>
    </div>
  )
}
