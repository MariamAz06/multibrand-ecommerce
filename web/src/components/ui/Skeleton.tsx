import type { HTMLAttributes } from 'react'

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  width?: string | number
  height?: string | number
  radius?: string | number
  variant?: 'block' | 'text' | 'circle' | 'card'
}

export function Skeleton({
  width,
  height,
  radius,
  variant = 'block',
  className = '',
  style,
  ...rest
}: SkeletonProps) {
  return (
    <div
      className={`ui-skeleton ui-skeleton--${variant} ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
      aria-hidden
      {...rest}
    />
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="ui-skeleton-card">
      <Skeleton variant="block" className="ui-skeleton-card__media" />
      <Skeleton variant="text" width="40%" height={10} />
      <Skeleton variant="text" width="75%" height={14} />
      <Skeleton variant="text" width="35%" height={12} />
    </div>
  )
}
