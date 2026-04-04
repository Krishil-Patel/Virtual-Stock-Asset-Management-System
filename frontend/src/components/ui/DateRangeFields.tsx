export function DateRangeFields({
  fromLabel,
  toLabel,
  fromId = 'tl-date-from',
  toId = 'tl-date-to',
  fromValue,
  toValue,
  onFromChange,
  onToChange,
  fromDisabled,
  toDisabled,
  compactLabels,
  inputType = 'date',
  className,
  min,
  max,
}: {
  fromLabel: string
  toLabel: string
  fromId?: string
  toId?: string
  fromValue: string
  toValue: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
  fromDisabled?: boolean
  toDisabled?: boolean
  compactLabels?: boolean
  inputType?: 'date' | 'datetime-local'
  className?: string
  min?: string
  max?: string
}) {
  const labelCls = compactLabels ? 'tl-micro' : 'tl-field__label'

  return (
    <div
      className={`tl-date-range-fields ${className ?? ''}`.trim()}
      style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem 1rem', alignItems: 'flex-end' }}
    >
      <div className="tl-field" style={{ margin: 0, minWidth: compactLabels ? undefined : 140 }}>
        <label className={labelCls} htmlFor={fromId}>
          {fromLabel}
        </label>
        <input
          id={fromId}
          className="tl-input"
          type={inputType}
          value={fromValue}
          min={min}
          max={max}
          onChange={(e) => onFromChange(e.target.value)}
          disabled={fromDisabled}
          aria-label={fromLabel}
        />
      </div>
      <div className="tl-field" style={{ margin: 0, minWidth: compactLabels ? undefined : 140 }}>
        <label className={labelCls} htmlFor={toId}>
          {toLabel}
        </label>
        <input
          id={toId}
          className="tl-input"
          type={inputType}
          value={toValue}
          min={min}
          max={max}
          onChange={(e) => onToChange(e.target.value)}
          disabled={toDisabled}
          aria-label={toLabel}
        />
      </div>
    </div>
  )
}
