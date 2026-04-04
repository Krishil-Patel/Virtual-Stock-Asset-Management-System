import { ResponsiveContainer, type ResponsiveContainerProps } from 'recharts'

const DEFAULT_DEBOUNCE_MS = 50

/**
 * Recharts ResponsiveContainer with throttled resize handling (default debounce 50ms)
 * to avoid layout thrash when the sidebar or window size changes.
 */
export function TlResponsiveContainer({
  debounce = DEFAULT_DEBOUNCE_MS,
  ...rest
}: ResponsiveContainerProps) {
  return <ResponsiveContainer debounce={debounce} {...rest} />
}

