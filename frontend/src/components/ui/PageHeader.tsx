import type { ReactNode } from 'react'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <header className="tl-page-header">
      <div>
        {typeof title === 'string' ? <h1 className="tl-page-title">{title}</h1> : title}
        {subtitle ? <p className="tl-page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</div> : null}
    </header>
  )
}
