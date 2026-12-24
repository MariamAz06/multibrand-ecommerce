import { forwardRef, type ReactNode, type TextareaHTMLAttributes } from 'react'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, className = '', ...rest },
  ref,
) {
  const textareaId = id ?? rest.name
  const errorId = error && textareaId ? `${textareaId}-error` : undefined

  return (
    <label className={`field${error ? ' has-error' : ''}`}>
      {label && <span>{label}</span>}
      <textarea
        ref={ref}
        id={textareaId}
        className={className}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={errorId}
        {...rest}
      />
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  )
})
