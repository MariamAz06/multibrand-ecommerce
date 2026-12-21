import type { HTMLAttributes, ReactNode } from 'react'

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section'
  interactive?: boolean
  children: ReactNode
}

export function Card({
  as: Tag = 'div',
  interactive,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={`ui-card${interactive ? ' ui-card--interactive' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  )
}
