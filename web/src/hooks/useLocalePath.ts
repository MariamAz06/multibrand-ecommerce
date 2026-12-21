import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { localePath } from '../i18n/routing'

/** Génère des liens préfixés par la langue active */
export function useLocalePath() {
  const { i18n } = useTranslation()
  return useCallback((path = '/') => localePath(i18n.language, path), [i18n.language])
}
