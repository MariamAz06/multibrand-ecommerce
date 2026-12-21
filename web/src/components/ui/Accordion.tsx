import {
  createContext,
  useContext,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'

interface AccordionCtx {
  open: Set<string>
  toggle: (id: string) => void
  baseId: string
}

const Ctx = createContext<AccordionCtx | null>(null)

function useAccordion() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('Accordion parts require Accordion root')
  return ctx
}

export function Accordion({
  type = 'single',
  defaultValue,
  children,
  className = '',
}: {
  type?: 'single' | 'multiple'
  defaultValue?: string | string[]
  children: ReactNode
  className?: string
}) {
  const initial = new Set(
    Array.isArray(defaultValue)
      ? defaultValue
      : defaultValue
        ? [defaultValue]
        : [],
  )
  const [open, setOpen] = useState(initial)
  const baseId = useId()

  const toggle = (id: string) => {
    setOpen((prev) => {
      const next = new Set(type === 'multiple' ? prev : [])
      if (prev.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Ctx.Provider value={{ open, toggle, baseId }}>
      <div className={`ui-accordion ${className}`.trim()}>{children}</div>
    </Ctx.Provider>
  )
}

export function AccordionItem({
  value,
  className = '',
  children,
}: {
  value: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`ui-accordion__item ${className}`.trim()} data-value={value}>
      {children}
    </div>
  )
}

export function AccordionTrigger({
  value,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const { open, toggle, baseId } = useAccordion()
  const expanded = open.has(value)
  return (
    <button
      type="button"
      className={`ui-accordion__trigger ${className}`.trim()}
      aria-expanded={expanded}
      aria-controls={`${baseId}-panel-${value}`}
      id={`${baseId}-trigger-${value}`}
      onClick={() => toggle(value)}
      {...rest}
    >
      {children}
      <span className="ui-accordion__chevron" aria-hidden>
        {expanded ? '−' : '+'}
      </span>
    </button>
  )
}

export function AccordionPanel({
  value,
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { value: string }) {
  const { open, baseId } = useAccordion()
  if (!open.has(value)) return null
  return (
    <div
      id={`${baseId}-panel-${value}`}
      role="region"
      aria-labelledby={`${baseId}-trigger-${value}`}
      className={`ui-accordion__panel ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  )
}
