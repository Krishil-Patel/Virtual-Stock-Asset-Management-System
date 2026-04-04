import type { ReactNode } from 'react'
import { Card } from './Card'

export function ChartCard({
  title,
  actions,
  subtitle,
  children,
}: {
  title: string
  actions?: ReactNode
  subtitle?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <div className="tl-card__head" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <h2 className="tl-card__title">{title}</h2>
        {actions}
      </div>
      {subtitle ? (
        <p className="tl-micro" style={{ margin: '0 0 0.75rem' }}>
          {subtitle}
        </p>
      ) : null}
      {children}
    </Card>
  )
}
