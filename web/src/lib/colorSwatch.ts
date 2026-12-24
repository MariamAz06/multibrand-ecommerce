const MAP: Record<string, string> = {
  beige: '#d6c3a8',
  blanc: '#f4f4f2',
  white: '#f4f4f2',
  noir: '#1a1a1a',
  black: '#1a1a1a',
  bleu: '#3b5bdb',
  blue: '#3b5bdb',
  marine: '#1e3a5f',
  camel: '#c19a6b',
  kaki: '#7d7a4f',
  khaki: '#7d7a4f',
  cognac: '#9a5b2f',
  marron: '#6b3f24',
  brown: '#6b3f24',
  gris: '#8b9198',
  grey: '#8b9198',
  gray: '#8b9198',
  rose: '#e8a0b0',
  pink: '#e8a0b0',
  rouge: '#c62828',
  red: '#c62828',
  vert: '#2e7d4f',
  green: '#2e7d4f',
}

export function colorToSwatch(name: string): string {
  const key = name.trim().toLowerCase()
  return MAP[key] ?? '#c5ccd4'
}
