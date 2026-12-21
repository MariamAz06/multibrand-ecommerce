# pour L — Design System (2027 editorial / playful)

## Concept
Magazine de mode vivant : typographie XXL, color-blocking franc, matières tactiles (grain, stickers), mouvements fluides. Le nom de marque se change dans `src/lib/brand.ts`.

## Palette
| Token | Light | Usage |
|-------|-------|-------|
| `--color-cream` | `#F4EFE6` | Fond principal |
| `--color-ink` | `#111111` | Texte / aplats |
| `--color-accent-orange` | `#FF5B2E` | Femme, CTA |
| `--color-accent-sage` | `#C9D8B6` | Surfaces douces |
| `--color-accent-blue` | `#3B5BFF` | Homme |
| `--color-accent-yellow` | `#FFE27A` | Enfant, badges |
| Dark bg | `#0E0E0E` | `data-theme="dark"` ou `prefers-color-scheme` |

Genre → couleur : femme = orange, homme = bleu, enfant = jaune.

## Typographie
- **Titres** : Archivo (variable width, semi-condensé) — jusqu’à ~14vw sur l’accueil
- **Accents italiques** : Instrument Serif italic
- **Corps** : Inter (+ Noto Sans Arabic en RTL)
- Échelle fluide via `clamp()`, `font-display: swap`

## Matière
- Grain SVG à ~4 % (`.grain`)
- Contours 1.5px nets
- Boutons en pilules ; images coins nets
- Ombres dures décalées (`.sticker`) — pas de glassmorphism / pas de violet générique

## Mouvement
1. View Transitions API (fiche produit) + repli
2. Scroll-driven CSS (`animation-timeline`) + repli
3. Titre cinétique lettre à lettre (`KineticTitle`)
4. Curseur custom bureau (`.Cursor`) — off tactile / reduced-motion
5. Cards : 2e image + tilt 2° ; swipe mobile
6. Add-to-cart → check + bounce compteur
7. Cart drawer spring (`motion`)
8. Lenis **non** inclus (a11y / perf)

`prefers-reduced-motion` → fondus uniquement.

## Composants clés
`Header`, `MegaMenu`, `ProductCard`, `CartDrawer`, `FilterBar`, `Footer`, `Marquee`, `Cursor`, `KineticTitle`, `BentoGrid`, `ThemeToggle`.

## A11y / perf
WCAG AA, focus visible, zones 44px, RTL logique, lazy images, animations sur `transform`/`opacity` seulement.
