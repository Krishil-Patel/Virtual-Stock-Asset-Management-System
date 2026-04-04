import type { CSSProperties, SelectHTMLAttributes } from 'react'
import './Select.css'

type Option = { value: string; label: string }

export function Select({
  label,
  labelClassName,
  options,
  id,
  className = '',
  disabled,
  style,
  ...rest
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label?: string
  labelClassName?: string
  options: readonly Option[]
  style?: CSSProperties
}) {
  const sid = id ?? rest.name ?? 'tl-select'
  return (
    <div className={`tl-field tl-select-wrap ${className}`.trim()} style={style}>
      {label ? (
        <label className={labelClassName ?? 'tl-field__label'} htmlFor={sid}>
          {label}
        </label>
      ) : null}
      <select id={sid} className="tl-input tl-select" disabled={disabled} {...rest}>
        {options.map((o) => (
          <option key={o.value === '' ? '__empty' : o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}
