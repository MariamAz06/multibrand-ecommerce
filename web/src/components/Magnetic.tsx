import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  className?: string
  strength?: number
}

/** Wrapper léger (ex-magnetic) — CSS only, no motion dependency. */
export function Magnetic({ children, className = '' }: Props) {
  return (
    <div className={`magnetic${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  )
}
