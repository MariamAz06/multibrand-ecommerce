import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { Reveal } from './Reveal'

type Props = {
  title: string
  body?: string
  icon?: IconName
  glyph?: string
  action?: ReactNode
}

export function EmptyState({
  title,
  body,
  icon = 'spark',
  glyph,
  action,
}: Props) {
  return (
    <Reveal className="empty-panel empty-panel--advanced" variant="scale">
      <div className="empty-panel-icon" aria-hidden="true">
        {glyph ? (
          <span className="empty-panel-glyph !mb-0 !text-2xl">{glyph}</span>
        ) : (
          <Icon name={icon} size={32} className="ui-icon--draw-slow" />
        )}
      </div>
      <p className="empty-panel-title">{title}</p>
      {body ? <p className="empty-panel-body">{body}</p> : null}
      {action}
    </Reveal>
  )
}
