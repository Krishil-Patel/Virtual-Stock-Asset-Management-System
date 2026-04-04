import type { InputHTMLAttributes } from 'react'
import './Input.css'

export function Input({
  label,
  id,
  className = '',
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const inputId = id ?? props.name ?? 'tl-input'
  return (
    <div className={`tl-field ${className}`.trim()}>
      {label ? (
        <label className="tl-field__label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`tl-input ${error ? 'tl-input--error' : ''}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-err` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-err`} className="tl-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
