import { forwardRef, type ReactNode, type SelectHTMLAttributes } from 'react'

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode
  error?: string
  options: Array<{ value: string; label: string; disabled?: boolean }>
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, options, id, className = '', ...rest },
  ref,
) {
  const selectId = id ?? rest.name
  const errorId = error && selectId ? `${selectId}-error` : undefined

  return (
    <label className={`field${error ? ' has-error' : ''}`}>
      {label && <span>{label}</span>}
      <select
        ref={ref}
        id={selectId}
        className={`field-select ${className}`.trim()}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={errorId}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  )
})
