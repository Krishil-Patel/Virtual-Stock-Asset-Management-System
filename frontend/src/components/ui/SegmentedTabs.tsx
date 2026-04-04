import type { CSSProperties } from 'react'

export type SegmentedOption<T extends string> = { value: T; label: string }

export function SegmentedTabs<T extends string>({
  'aria-label': ariaLabel,
  options,
  value,
  onChange,
  className,
  style,
}: {
  'aria-label': string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (next: T) => void
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      className={['tl-segmented', className].filter(Boolean).join(' ')}
      role="tablist"
      aria-label={ariaLabel}
      style={style}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={value === opt.value}
          className={`tl-segmented__btn ${value === opt.value ? 'tl-segmented__btn--active' : ''}`.trim()}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
