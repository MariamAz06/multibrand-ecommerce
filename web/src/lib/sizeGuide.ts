import type { Genre, ProductType } from '../types'

export type SizeGuideKey =
  | 'femme'
  | 'homme'
  | 'enfant'
  | 'chaussures'
  | 'chaussuresEnfant'

/** Clés i18n `sizeGuide.cols.*` */
export type SizeGuideColumn =
  | 'size'
  | 'fr'
  | 'chest'
  | 'waist'
  | 'hips'
  | 'age'
  | 'height'
  | 'eu'
  | 'foot'

export interface SizeGuideTable {
  columns: SizeGuideColumn[]
  /** Colonnes comparées à la taille de la variante pour surligner la ligne */
  matchColumns: SizeGuideColumn[]
  rows: string[][]
  /** Conseils de mesure affichés sous le tableau (`sizeGuide.howTo.*`) */
  tips: Array<'chest' | 'waist' | 'hips' | 'height' | 'foot'>
}

export const SIZE_GUIDES: Record<SizeGuideKey, SizeGuideTable> = {
  femme: {
    columns: ['size', 'fr', 'chest', 'waist', 'hips'],
    matchColumns: ['size', 'fr'],
    rows: [
      ['XS', '34', '80–84', '60–64', '86–90'],
      ['S', '36', '84–88', '64–68', '90–94'],
      ['M', '38', '88–92', '68–72', '94–98'],
      ['L', '40', '92–96', '72–76', '98–102'],
      ['XL', '42', '96–100', '76–80', '102–106'],
    ],
    tips: ['chest', 'waist', 'hips'],
  },
  homme: {
    columns: ['size', 'fr', 'chest', 'waist'],
    matchColumns: ['size', 'fr'],
    rows: [
      ['XS', '44', '80–88', '68–76'],
      ['S', '46', '88–96', '76–84'],
      ['M', '48', '96–104', '84–92'],
      ['L', '50', '104–112', '92–100'],
      ['XL', '52', '112–120', '100–108'],
      ['XXL', '54', '120–128', '108–116'],
    ],
    tips: ['chest', 'waist'],
  },
  enfant: {
    columns: ['size', 'age', 'height', 'chest'],
    matchColumns: ['size'],
    rows: [
      ['2A', '2', '86–92', '52'],
      ['4A', '4', '98–104', '56'],
      ['6A', '6', '110–116', '60'],
      ['8A', '8', '122–128', '64'],
      ['10A', '10', '134–140', '68'],
      ['12A', '12', '146–152', '72'],
    ],
    tips: ['height', 'chest'],
  },
  chaussures: {
    columns: ['eu', 'foot'],
    matchColumns: ['eu'],
    rows: [
      ['35', '22,5'],
      ['36', '23,2'],
      ['37', '23,8'],
      ['38', '24,5'],
      ['39', '25,2'],
      ['40', '25,8'],
      ['41', '26,5'],
      ['42', '27,2'],
      ['43', '27,8'],
      ['44', '28,5'],
      ['45', '29,2'],
      ['46', '29,8'],
    ],
    tips: ['foot'],
  },
  chaussuresEnfant: {
    columns: ['eu', 'foot'],
    matchColumns: ['eu'],
    rows: [
      ['24', '15,0'],
      ['25', '15,7'],
      ['26', '16,3'],
      ['27', '17,0'],
      ['28', '17,7'],
      ['29', '18,3'],
      ['30', '19,0'],
      ['31', '19,7'],
      ['32', '20,3'],
      ['33', '21,0'],
      ['34', '21,7'],
    ],
    tips: ['foot'],
  },
}

/** Les accessoires n'ont pas de guide (tailles uniques ou ceintures) */
export function hasSizeGuide(type: ProductType): boolean {
  return type !== 'accessoires'
}

export function sizeGuideFor(genre: Genre, type: ProductType): SizeGuideKey {
  if (type === 'chaussures') {
    return genre === 'enfant' ? 'chaussuresEnfant' : 'chaussures'
  }
  return genre
}

/** Onglets proposés : on reste dans la même famille de guides */
export function sizeGuideTabs(type: ProductType): SizeGuideKey[] {
  return type === 'chaussures'
    ? ['chaussures', 'chaussuresEnfant']
    : ['femme', 'homme', 'enfant']
}

export function matchesSizeRow(
  table: SizeGuideTable,
  row: string[],
  taille: string | undefined,
): boolean {
  if (!taille) return false
  const wanted = taille.trim().toUpperCase()
  return table.matchColumns.some(
    (col) => row[table.columns.indexOf(col)]?.toUpperCase() === wanted,
  )
}
