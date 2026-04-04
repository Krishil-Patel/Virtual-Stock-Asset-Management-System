import type { CSSProperties } from 'react'

/** Recharts `<Tooltip contentStyle={...} />` — uses theme tokens for light/dark. */
export const chartTooltipContentStyle: CSSProperties = {
  background: 'var(--tl-bg-elevated)',
  border: '1px solid var(--tl-border-strong)',
  borderRadius: 12,
  fontSize: 12,
  color: 'var(--tl-text-primary)',
}

/** Default tick styling for `<XAxis tick={...} />` / `<YAxis tick={...} />`. */
export const chartAxisTickProps = {
  fill: 'var(--tl-text-muted)',
  fontSize: 11,
} as const

/**
 * Horizontal-only grid (common for time series). Merges with Recharts defaults.
 * Stroke reads from theme so grid lines match light/dark surfaces.
 */
export const chartCartesianGridHorizontal = {
  strokeDasharray: '3 3' as const,
  vertical: false,
  stroke: 'var(--tl-border)',
  strokeOpacity: 0.75,
}

/** Vertical bar charts: vertical grid lines only */
export const chartCartesianGridVertical = {
  strokeDasharray: '3 3' as const,
  horizontal: false,
  stroke: 'var(--tl-border)',
  strokeOpacity: 0.75,
}

/** Sparkline / mini charts — stroke and gradient stops track theme tokens. */
export const chartSparklineStroke = 'var(--tl-accent)'
export const chartSparklineGradient = {
  topOpacity: 0.35,
  bottomOpacity: 0,
} as const
