import type { TFunction } from 'i18next'
import type { FilterToken } from './catalogFilters'

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase() + value.slice(1)
}

/** Sous-catégories : slugs de l'API (`robes`, `tshirts`…) traduits côté client. */
export function subcategoryLabel(t: TFunction, value: string): string {
  return t(`subcategories.${value}`, { defaultValue: capitalize(value) })
}

/** Couleurs : libellés français de l'API (`Noir`, `Bleu`…) traduits côté client. */
export function colorLabel(t: TFunction, value: string): string {
  return t(`colors.${value.trim().toLowerCase()}`, { defaultValue: value })
}

export function ageLabel(t: TFunction, value: string): string {
  return t('filters.ageRange', { range: value.replace('-', '–') })
}

/** Libellé court d'un filtre actif, pour les puces et les suggestions. */
export function filterTokenLabel(
  t: TFunction,
  token: FilterToken,
  brandName: (slug: string) => string | undefined,
): string {
  switch (token.facet) {
    case 'sous':
      return subcategoryLabel(t, token.value)
    case 'taille':
      return t('filters.sizeValue', { size: token.value })
    case 'couleur':
      return colorLabel(t, token.value)
    case 'marque':
      return brandName(token.value) ?? capitalize(token.value)
    case 'prix':
      if (token.min !== undefined && token.max !== undefined) {
        return t('filters.priceRange', { min: token.min, max: token.max })
      }
      if (token.min !== undefined) {
        return t('filters.priceFrom', { min: token.min })
      }
      return t('filters.priceUpTo', { max: token.max ?? 0 })
    case 'promo':
      return t('filters.promo')
    case 'stock':
      return t('filters.inStock')
    case 'age':
      return ageLabel(t, token.value)
  }
}
