import type { CSSProperties } from 'react'
import { Button } from '@/components/ui/Button'

export type PillTabOption<T extends string> = { value: T; label: string }

export function PillTabs<T extends string>({
  'aria-label': ariaLabel,
  options,
  value,
  onChange,
  className,
  style,
}: {
  'aria-label': string
  options: readonly PillTabOption<T>[]
  value: T
  onChange: (next: T) => void
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={className}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: '1.25rem',
        ...style,
      }}
    >
      {options.map((opt) => (
        <Button
          key={opt.value}
          role="tab"
          aria-selected={value === opt.value}
          variant={value === opt.value ? 'primary' : 'secondary'}
          size="sm"
          type="button"
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </Button>
      ))}
    </div>
  )
}
