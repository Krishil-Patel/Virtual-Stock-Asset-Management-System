import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import './EmptyState.css'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact,
  inCard,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
  inCard?: boolean
}) {
  return (
    <div
      className={`tl-empty ${compact ? 'tl-empty--compact' : ''} ${inCard ? 'tl-empty--in-card' : ''}`.trim()}
      role="status"
    >
      {Icon ? (
        <div className="tl-empty__icon" aria-hidden>
          <Icon size={compact ? 20 : 26} strokeWidth={1.65} />
        </div>
      ) : null}
      <h3 className="tl-empty__title">{title}</h3>
      {description ? <p className="tl-empty__desc">{description}</p> : null}
      {action ? <div className="tl-empty__action">{action}</div> : null}
    </div>
  )
}
