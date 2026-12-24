import { describe, expect, it } from 'vitest'
import { effectivePrice, isOnPromo } from './price'
import { slugify, slugifyTyping } from './slug'

describe('effectivePrice', () => {
  it('utilise le prix promo lorsqu’il est valide', () => {
    expect(effectivePrice({ prix: 100_000, prixPromo: 80_000 })).toBe(80_000)
    expect(isOnPromo({ prix: 100_000, prixPromo: 80_000 })).toBe(true)
  })

  it('ignore une promo absente, nulle ou supérieure au prix', () => {
    expect(effectivePrice({ prix: 100_000 })).toBe(100_000)
    expect(effectivePrice({ prix: 100_000, prixPromo: 0 })).toBe(100_000)
    expect(effectivePrice({ prix: 100_000, prixPromo: null })).toBe(100_000)
    expect(effectivePrice({ prix: 100_000, prixPromo: 120_000 })).toBe(100_000)
    expect(isOnPromo({ prix: 100_000, prixPromo: 0 })).toBe(false)
  })
})

describe('slug', () => {
  it('slugify retire accents, ponctuation et tirets de bord', () => {
    expect(slugify('  Robe d’été — Édition #1 ')).toBe('robe-d-ete-edition-1')
  })

  it('slugifyTyping conserve le tiret final pendant la saisie', () => {
    expect(slugifyTyping('mon-')).toBe('mon-')
    expect(slugifyTyping('Mon Slug')).toBe('mon-slug')
    expect(slugifyTyping('a--b')).toBe('a-b')
  })
})
