import type { ReactNode } from 'react'
import './Badge.css'

type Tone = 'neutral' | 'accent' | 'ai' | 'success' | 'danger' | 'warning' | 'teal'

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <span className={`tl-badge tl-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  )
}
