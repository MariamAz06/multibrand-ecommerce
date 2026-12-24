import type { HTMLAttributes, ReactNode } from 'react'

export type BadgeTone = 'neutral' | 'signal' | 'ok' | 'danger'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  /** Fond plein plutôt que contour, pour un signal plus appuyé */
  solid?: boolean
  children: ReactNode
}

export function Badge({
  tone = 'neutral',
  solid = false,
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={`ui-badge ui-badge--${tone}${solid ? ' ui-badge--solid' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </span>
  )
}
