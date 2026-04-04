import './Switch.css'

export function Switch({
  id,
  checked,
  onCheckedChange,
  disabled,
  label,
  description,
  'aria-label': ariaLabel,
  variant = 'row',
  className,
}: {
  id?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  label: string
  description?: string
  'aria-label'?: string
  /** `inline` — no dividers; for toolbars */
  variant?: 'row' | 'inline'
  className?: string
}) {
  return (
    <div
      className={`tl-switch-row ${variant === 'inline' ? 'tl-switch-row--inline' : ''} ${className ?? ''}`.trim()}
    >
      <span className="tl-switch-row__text">
        <span className="tl-body" style={{ fontSize: '0.875rem', display: 'block' }}>
          {label}
        </span>
        {description ? <span className="tl-micro">{description}</span> : null}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel ?? label}
        disabled={disabled}
        className={`tl-switch ${checked ? 'tl-switch--on' : ''}`.trim()}
        onClick={() => !disabled && onCheckedChange(!checked)}
      >
        <span className="tl-switch__thumb" aria-hidden />
      </button>
    </div>
  )
}
