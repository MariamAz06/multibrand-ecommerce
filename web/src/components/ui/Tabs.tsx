import {
  createContext,
  useContext,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

interface TabsCtx {
  value: string
  setValue: (v: string) => void
  baseId: string
}

const Ctx = createContext<TabsCtx | null>(null)

function useTabs() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('Tabs components require Tabs root')
  return ctx
}

export function Tabs({
  value: controlled,
  defaultValue,
  onValueChange,
  children,
  className = '',
}: {
  value?: string
  defaultValue: string
  onValueChange?: (v: string) => void
  children: ReactNode
  className?: string
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const value = controlled ?? uncontrolled
  const baseId = useId()
  const setValue = (v: string) => {
    setUncontrolled(v)
    onValueChange?.(v)
  }

  return (
    <Ctx.Provider value={{ value, setValue, baseId }}>
      <div className={`ui-tabs ${className}`.trim()}>{children}</div>
    </Ctx.Provider>
  )
}

const NEXT_KEYS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }

/** Flèches (inversées en RTL), Début et Fin activent l'onglet visé */
function onTablistKeyDown(e: KeyboardEvent<HTMLDivElement>) {
  const tabs = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]:not([disabled])',
    ),
  ]
  const current = tabs.indexOf(document.activeElement as HTMLButtonElement)
  if (current < 0) return
  const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
  let target: number
  if (e.key in NEXT_KEYS) {
    const step = NEXT_KEYS[e.key] * (rtl ? -1 : 1)
    target = (current + step + tabs.length) % tabs.length
  } else if (e.key === 'Home') {
    target = 0
  } else if (e.key === 'End') {
    target = tabs.length - 1
  } else {
    return
  }
  e.preventDefault()
  tabs[target].focus()
  tabs[target].click()
}

export function TabsList({
  className = '',
  onKeyDown,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`ui-tabs__list ${className}`.trim()}
      role="tablist"
      onKeyDown={(e) => {
        onTablistKeyDown(e)
        onKeyDown?.(e)
      }}
      {...rest}
    />
  )
}

export function TabsTrigger({
  value,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const { value: current, setValue, baseId } = useTabs()
  const selected = current === value
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={selected}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={selected ? 0 : -1}
      className={`ui-tabs__trigger${selected ? ' is-active' : ''} ${className}`.trim()}
      onClick={() => setValue(value)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function TabsPanel({
  value,
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { value: string }) {
  const { value: current, baseId } = useTabs()
  if (current !== value) return null
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
      className={`ui-tabs__panel ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  )
}
