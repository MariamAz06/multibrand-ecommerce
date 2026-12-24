import type { ProductVariant } from '../types'

/** En dessous de ce stock, on affiche « Plus que N » */
export const LOW_STOCK_THRESHOLD = 3

export const ONE_SIZE = 'Unique'

/** `missing` : la combinaison n'existe pas ; `soldOut` : elle existe mais stock 0 */
export type VariantState = 'available' | 'soldOut' | 'missing'

const unique = (values: string[]) => [...new Set(values)]

export function variantColors(variants: ProductVariant[]): string[] {
  return unique(variants.map((v) => v.couleur))
}

export function variantSizes(variants: ProductVariant[]): string[] {
  return unique(variants.map((v) => v.taille))
}

export function findVariant(
  variants: ProductVariant[],
  couleur: string,
  taille: string,
): ProductVariant | undefined {
  return variants.find((v) => v.couleur === couleur && v.taille === taille)
}

export function variantState(
  variants: ProductVariant[],
  couleur: string,
  taille: string,
): VariantState {
  const variant = findVariant(variants, couleur, taille)
  if (!variant) return 'missing'
  return variant.stock > 0 ? 'available' : 'soldOut'
}

export function colorSoldOut(variants: ProductVariant[], couleur: string): boolean {
  return !variants.some((v) => v.couleur === couleur && v.stock > 0)
}

/** Première variante en stock, sinon la première tout court */
export function defaultSelection(variants: ProductVariant[]): {
  couleur: string
  taille: string
} {
  const pick = variants.find((v) => v.stock > 0) ?? variants[0]
  return { couleur: pick?.couleur ?? '', taille: pick?.taille ?? '' }
}

/**
 * Taille à retenir après un changement de couleur : on garde la taille
 * courante si elle est en stock dans la nouvelle couleur, sinon la première
 * taille en stock, sinon la taille courante si elle existe (pour proposer
 * l'alerte), sinon la première taille déclinée dans cette couleur.
 */
export function sizeAfterColorChange(
  variants: ProductVariant[],
  couleur: string,
  currentSize: string,
): string {
  const forColor = variants.filter((v) => v.couleur === couleur)
  const current = forColor.find((v) => v.taille === currentSize)
  if (current && current.stock > 0) return currentSize
  return (
    forColor.find((v) => v.stock > 0)?.taille ??
    current?.taille ??
    forColor[0]?.taille ??
    currentSize
  )
}
