import type { CSSProperties, ReactNode } from 'react'
import './Card.css'

export function Card({
  children,
  className = '',
  hover = false,
  style,
}: {
  children: ReactNode
  className?: string
  hover?: boolean
  style?: CSSProperties
}) {
  return (
    <div
      className={`tl-card ${hover ? 'tl-card--hover' : ''} ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  )
}
