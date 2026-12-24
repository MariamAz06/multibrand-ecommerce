import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { tokenKey, type FilterToken } from '../../lib/catalogFilters'
import { Icon } from '../Icon'

interface Props {
  tokens: FilterToken[]
  label: (token: FilterToken) => string
  onRemove: (token: FilterToken) => void
  onClear: () => void
  /** Reçoit le focus quand la dernière puce disparaît */
  fallbackFocus?: () => void
}

export function ActiveFilters({ tokens, label, onRemove, onClear, fallbackFocus }: Props) {
  const { t } = useTranslation()
  const listRef = useRef<HTMLUListElement>(null)
  const pendingFocus = useRef<number | null>(null)

  // La puce cliquée disparaît (l'URL peut changer en transition) : le focus passe à sa voisine
  // plutôt que de retomber sur <body>
  useEffect(() => {
    const index = pendingFocus.current
    if (index === null) return
    pendingFocus.current = null
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('button')
    const target = buttons?.[Math.min(index, buttons.length - 1)]
    if (target) target.focus()
    else fallbackFocus?.()
  }, [tokens, fallbackFocus])

  if (tokens.length === 0) return null

  return (
    <div className="active-filters">
      <ul ref={listRef} className="active-filters__list" aria-label={t('filters.active')}>
        {tokens.map((token, index) => {
          const text = label(token)
          return (
            <li key={tokenKey(token)}>
              <button
                type="button"
                className="filter-active-chip"
                aria-label={t('filters.remove', { label: text })}
                onClick={() => {
                  pendingFocus.current = index
                  onRemove(token)
                }}
              >
                {text}
                <Icon name="close" size={12} />
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="active-filters__clear"
        onClick={() => {
          onClear()
          fallbackFocus?.()
        }}
      >
        {t('filters.reset')}
      </button>
    </div>
  )
}
