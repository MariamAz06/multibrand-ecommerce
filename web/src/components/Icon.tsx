import type { ReactNode, SVGProps } from 'react'

export type IconName =
  | 'bag'
  | 'user'
  | 'heart'
  | 'heartFill'
  | 'close'
  | 'filter'
  | 'truck'
  | 'shield'
  | 'refresh'
  | 'arrowRight'
  | 'arrowLeft'
  | 'check'
  | 'plus'
  | 'minus'
  | 'tag'
  | 'package'
  | 'mail'
  | 'eye'
  | 'spark'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'search'
  | 'chevronDown'
  | 'star'
  | 'loader'
  | 'clock'
  | 'layers'

type Props = {
  name: IconName
  size?: number
  className?: string
  title?: string
} & Omit<SVGProps<SVGSVGElement>, 'name'>

const paths: Record<IconName, ReactNode> = {
  bag: (
    <>
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19.5c1.4-3.2 3.6-4.8 6.5-4.8s5.1 1.6 6.5 4.8" />
    </>
  ),
  heart: (
    <path d="M12 19.2s-6.8-4.1-8.4-8A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8.4 4c-1.6 3.9-8.4 8-8.4 8Z" />
  ),
  heartFill: (
    <path
      d="M12 19.2s-6.8-4.1-8.4-8A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8.4 4c-1.6 3.9-8.4 8-8.4 8Z"
      fill="currentColor"
      stroke="none"
    />
  ),
  close: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </>
  ),
  filter: (
    <>
      <path d="M4 6h16" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </>
  ),
  truck: (
    <>
      <path d="M3 7h11v10H3z" />
      <path d="M14 10h4l3 3v4h-7" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 19 6v5.2c0 4.4-2.9 7.4-7 8.8-4.1-1.4-7-4.4-7-8.8V6l7-2.5Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  refresh: (
    <>
      <path d="M19 12a7 7 0 1 1-1.8-4.7" />
      <path d="M19 5v4.5h-4.5" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M5 12h13" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M19 12H6" />
      <path d="m11 6-6 6 6 6" />
    </>
  ),
  check: <path d="m5 12 4.5 4.5L19 7" />,
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  tag: (
    <>
      <path d="M3.5 12.5 12 4h6.5V10.5L10.5 18.5 3.5 12.5Z" />
      <circle cx="15.2" cy="8.8" r="1.1" />
    </>
  ),
  package: (
    <>
      <path d="M3.5 8.5 12 4l8.5 4.5v9L12 22l-8.5-4.5v-9Z" />
      <path d="M12 12v10" />
      <path d="M3.5 8.5 12 12l8.5-3.5" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="1.2" />
      <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3.5v3.2" />
      <path d="M12 17.3v3.2" />
      <path d="M3.5 12h3.2" />
      <path d="M17.3 12h3.2" />
      <path d="m6.4 6.4 2.2 2.2" />
      <path d="m15.4 15.4 2.2 2.2" />
      <path d="m17.6 6.4-2.2 2.2" />
      <path d="m8.6 15.4-2.2 2.2" />
    </>
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="12" cy="12" r="3.4" />
      <circle cx="16.6" cy="7.4" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: (
    <path d="M14 8h2.5V5.2A18 18 0 0 0 13.3 5C10.7 5 9 6.6 9 9.5V12H6.5v3H9v7h3.2v-7H15l.5-3h-3.3V9.7c0-.9.3-1.7 1.6-1.7Z" />
  ),
  tiktok: (
    <path d="M14.5 4c.6 2.4 2.2 4 4.5 4.4v3.1c-1.6-.1-3-.6-4.2-1.5v5.7a5.4 5.4 0 1 1-5.4-5.4c.3 0 .6 0 .9.1v3.1a2.3 2.3 0 1 0 1.6 2.2V4h2.6Z" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="5.5" />
      <path d="m16 16 3.5 3.5" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  star: (
    <path d="m12 3.5 2.2 4.6 5.1.7-3.7 3.6.9 5.1L12 15.4l-4.5 2.4.9-5.1-3.7-3.6 5.1-.7L12 3.5Z" />
  ),
  loader: (
    <path d="M12 4a8 8 0 1 1-7.2 4.5" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 8v4.2l2.8 1.8" />
    </>
  ),
  layers: (
    <>
      <path d="m12 4 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4" />
      <path d="m4 16 8 4 8-4" />
    </>
  ),
}

/** Icônes qui indiquent un sens de lecture : retournées automatiquement en RTL */
const DIRECTIONAL: ReadonlySet<IconName> = new Set(['arrowRight', 'arrowLeft'])

export function Icon({
  name,
  size = 18,
  className = '',
  title,
  ...rest
}: Props) {
  const mirror = DIRECTIONAL.has(name) ? ' ui-icon--mirror' : ''
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ui-icon ui-icon--${name}${mirror}${className ? ` ${className}` : ''}`}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {paths[name]}
    </svg>
  )
}
