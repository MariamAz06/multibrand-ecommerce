import {
  createContext,
  useContext,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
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

export function TabsList({
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`ui-tabs__list ${className}`.trim()}
      role="tablist"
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
