import { memo, type ReactNode } from 'react'
import { Badge } from './Badge'
import { AiRichText } from './AiRichText'
import './InsightCard.css'

function InsightCardInner({
  title,
  summary,
  bullets,
  footer,
}: {
  title: string
  summary: string
  bullets?: string[]
  /** When omitted, no action row is rendered (avoid non-functional placeholder buttons). */
  footer?: ReactNode
}) {
  return (
    <div className="tl-insight tl-animate-in">
      <div className="tl-insight__head">
        <h3 className="tl-insight__title">{title}</h3>
        <Badge tone="ai">AI</Badge>
      </div>
      <div className="tl-insight__body-wrap">
        <AiRichText content={summary} compact />
      </div>
      {bullets && bullets.length > 0 ? (
        <ul className="tl-insight__list">
          {bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
      {footer != null ? <div className="tl-insight__actions">{footer}</div> : null}
    </div>
  )
}

export const InsightCard = memo(InsightCardInner)
