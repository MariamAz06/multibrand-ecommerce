import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useLocalePath } from '../hooks/useLocalePath'
import { useBrands, useCatalogFacets } from '../hooks/useProducts'
import { isAppLang } from '../i18n'
import { searchProducts } from '../lib/api'
import { catalogQueryString } from '../lib/catalogFilters'
import { subcategoryLabel } from '../lib/catalogLabels'
import { formatPrice } from '../lib/format'
import { effectivePrice } from '../lib/price'
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
} from '../lib/recentSearches'
import { bestMatchScore } from '../lib/searchText'
import {
  GENRES,
  PRODUCT_TYPES,
  type CatalogFacets,
  type ProductCard as ProductCardType,
} from '../types'
import { Icon, type IconName } from './Icon'
import { SmartImage } from './SmartImage'
import { Skeleton } from './ui'
import { useModalFocus } from './ui/useModalFocus'

const MIN_QUERY = 2
const MAX_PRODUCTS = 6
const MAX_BRANDS = 4
const MAX_CATEGORIES = 5

type PaletteOption =
  | { kind: 'recent'; key: string; term: string }
  | { kind: 'clearRecent'; key: string }
  | { kind: 'product'; key: string; product: ProductCardType }
  | { kind: 'link'; key: string; path: string; label: string; meta?: string; icon: IconName }

interface PaletteGroup {
  id: string
  label: string
  options: PaletteOption[]
}

interface CategoryEntry {
  key: string
  path: string
  label: string
  meta?: string
  keywords: string[]
  weight: number
}

/** Rayons (genre × type) et sous-catégories réellement présentes dans le catalogue. */
function categoryEntries(t: TFunction, facets: CatalogFacets | undefined): CategoryEntry[] {
  const aisles = GENRES.flatMap((genre) =>
    PRODUCT_TYPES.map((type) => ({
      key: `aisle:${genre}-${type}`,
      path: `/${genre}/${type}`,
      label: t('search.aisle', { type: t(`types.${type}`), genre: t(`genres.${genre}`) }),
      keywords: [`${type} ${genre}`, t(`genres.${genre}`)],
      weight: 1000,
    })),
  )
  const subcategories = (facets?.sousCategories ?? []).map((s) => ({
    key: `sous:${s.genre}-${s.type}-${s.value}`,
    path: `/${s.genre}/${s.type}${catalogQueryString({ sous: [s.value] })}`,
    label: subcategoryLabel(t, s.value),
    meta: t('search.aisle', { type: t(`types.${s.type}`), genre: t(`genres.${s.genre}`) }),
    keywords: [s.value],
    weight: s.count,
  }))
  return [...aisles, ...subcategories]
}

function topMatches<T>(
  items: T[],
  query: string,
  labels: (item: T) => string[],
  max: number,
  weight: (item: T) => number = () => 0,
): T[] {
  return items
    .map((item) => ({ item, score: bestMatchScore(labels(item), query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || weight(b.item) - weight(a.item))
    .slice(0, max)
    .map((x) => x.item)
}

/** Dialogue de recherche : chunk séparé, chargé à la première ouverture */
export default function PaletteDialog({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const baseId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState(readRecentSearches)
  // Suivi par clé : un groupe qui arrive en retard ne déplace pas la sélection
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  useModalFocus(true, panelRef, onClose, inputRef)

  const trimmed = query.trim()
  const debounced = useDebouncedValue(trimmed, 200)
  const searching = debounced.length >= MIN_QUERY

  const productsQuery = useQuery({
    queryKey: ['search', debounced, lang],
    queryFn: () => searchProducts(debounced, { limit: MAX_PRODUCTS, lang }),
    enabled: searching,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
  const { data: brands = [] } = useBrands()
  const { data: allFacets } = useCatalogFacets({})
  const categories = useMemo(() => categoryEntries(t, allFacets), [t, allFacets])

  const groups = useMemo<PaletteGroup[]>(() => {
    if (trimmed.length < MIN_QUERY) {
      const list: PaletteGroup[] = []
      if (recent.length) {
        list.push({
          id: 'recent',
          label: t('search.recent'),
          options: [
            ...recent.map((term) => ({ kind: 'recent' as const, key: `recent:${term}`, term })),
            { kind: 'clearRecent' as const, key: 'clear-recent' },
          ],
        })
      }
      list.push({
        id: 'explore',
        label: t('search.explore'),
        options: [
          ...GENRES.map((genre) => ({
            kind: 'link' as const,
            key: `explore:${genre}`,
            path: `/${genre}/vetements`,
            label: t(`genres.${genre}`),
            meta: t('types.vetements'),
            icon: 'layers' as const,
          })),
          {
            kind: 'link' as const,
            key: 'explore:brands',
            path: '/marques',
            label: t('nav.brands'),
            icon: 'tag' as const,
          },
        ],
      })
      return list
    }

    const products = productsQuery.data?.items.slice(0, MAX_PRODUCTS) ?? []
    const matchedBrands = topMatches(brands, trimmed, (b) => [b.nom, b.slug], MAX_BRANDS)
    const matchedCategories = topMatches(
      categories,
      trimmed,
      (c) => [c.label, ...c.keywords],
      MAX_CATEGORIES,
      (c) => c.weight,
    )
    return [
      {
        id: 'products',
        label: t('search.products'),
        options: products.map((product) => ({
          kind: 'product' as const,
          key: `product:${product._id}`,
          product,
        })),
      },
      {
        id: 'brands',
        label: t('search.brands'),
        options: matchedBrands.map((brand) => ({
          kind: 'link' as const,
          key: `brand:${brand.slug}`,
          path: `/marques/${brand.slug}`,
          label: brand.nom,
          meta: brand.paysOrigine,
          icon: 'tag' as const,
        })),
      },
      {
        id: 'categories',
        label: t('search.categories'),
        options: matchedCategories.map((c) => ({
          kind: 'link' as const,
          key: c.key,
          path: c.path,
          label: c.label,
          meta: c.meta,
          icon: 'layers' as const,
        })),
      },
    ].filter((group) => group.options.length > 0)
  }, [trimmed, recent, t, productsQuery.data, brands, categories])

  const options = useMemo(() => groups.flatMap((g) => g.options), [groups])
  const activeIndex = options.length
    ? Math.max(0, options.findIndex((o) => o.key === activeKey))
    : -1
  const setActive = (index: number) => setActiveKey(options[index]?.key ?? null)
  const optionId = (index: number) => `${baseId}-option-${index}`
  const loadingProducts =
    searching && productsQuery.isFetching && (!productsQuery.data || productsQuery.isPlaceholderData)
  const noResults = trimmed.length >= MIN_QUERY && !loadingProducts && options.length === 0

  useEffect(() => {
    if (activeIndex < 0) return
    document
      .getElementById(`${baseId}-option-${activeIndex}`)
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex, baseId])

  const choose = useCallback(
    (option: PaletteOption) => {
      switch (option.kind) {
        case 'recent':
          setQuery(option.term)
          setActiveKey(null)
          inputRef.current?.focus()
          return
        case 'clearRecent':
          setRecent(clearRecentSearches())
          setActiveKey(null)
          inputRef.current?.focus()
          return
        default: {
          if (trimmed.length >= MIN_QUERY) addRecentSearch(trimmed)
          onClose()
          navigate(
            lp(
              option.kind === 'product'
                ? `/${option.product.genre}/${option.product.type}/${option.product.slug}`
                : option.path,
            ),
          )
        }
      }
    },
    [trimmed, onClose, navigate, lp],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = options.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActive(activeIndex >= last ? 0 : activeIndex + 1)
        break
      case 'ArrowUp':
        e.preventDefault()
        setActive(activeIndex <= 0 ? last : activeIndex - 1)
        break
      case 'PageDown':
      case 'PageUp': {
        e.preventDefault()
        // Saute au premier élément du groupe suivant / précédent
        const starts = groups.reduce<number[]>((acc, _group, i) => {
          acc.push(i === 0 ? 0 : acc[i - 1] + groups[i - 1].options.length)
          return acc
        }, [])
        const current = starts.findLastIndex((s) => s <= activeIndex)
        const target = e.key === 'PageDown' ? starts[current + 1] : starts[Math.max(0, current - 1)]
        if (target !== undefined) setActive(target)
        break
      }
      case 'Enter':
        e.preventDefault()
        if (activeIndex >= 0) choose(options[activeIndex])
        break
      case 'Escape':
        if (query) {
          // Premier Échap : vider le champ ; le suivant ferme (géré par useModalFocus)
          e.preventDefault()
          e.stopPropagation()
          setQuery('')
          setActiveKey(null)
        }
        break
    }
  }

  const announcement = noResults
    ? t('search.noResults', { query: trimmed })
    : trimmed.length >= MIN_QUERY && !loadingProducts
      ? groups.map((g) => `${g.label} : ${g.options.length}`).join(', ')
      : ''

  let index = -1

  return createPortal(
    <div
      className="command-palette-root"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label={t('search.title')}
        tabIndex={-1}
      >
        <div className="command-palette__input-wrap">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={`${baseId}-listbox`}
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            aria-autocomplete="list"
            aria-label={t('search.label')}
            className="command-palette__input"
            placeholder={t('search.placeholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveKey(null)
            }}
            onKeyDown={onKeyDown}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {loadingProducts ? <Icon name="loader" size={16} className="command-palette__spinner" /> : null}
          <button type="button" className="command-palette__close" onClick={onClose}>
            <kbd>esc</kbd>
            <span className="sr-only">{t('search.close')}</span>
          </button>
        </div>

        <div className="command-palette__list">
          {/* Le listbox ne contient que des options groupées : chargement et « aucun résultat » restent hors rôle */}
          <div
            id={`${baseId}-listbox`}
            role="listbox"
            aria-label={t('search.results')}
          >
          {groups.map((group) => (
            <div key={group.id} role="group" aria-labelledby={`${baseId}-${group.id}`}>
              <div id={`${baseId}-${group.id}`} className="command-palette__section">
                {group.label}
              </div>
              {group.options.map((option) => {
                index += 1
                const i = index
                const selected = i === activeIndex
                return (
                  <div
                    key={option.key}
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    className={`command-palette__item command-palette__item--${option.kind}${selected ? ' is-active' : ''}`}
                    onMouseMove={() => {
                      if (!selected) setActive(i)
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(option)}
                  >
                    {option.kind === 'product' ? (
                      <>
                        <span className="command-palette__thumb">
                          {option.product.images[0] ? (
                            <SmartImage
                              src={option.product.images[0]}
                              alt=""
                              aspectRatio="3 / 4"
                              maxWidth={80}
                              sizes="40px"
                            />
                          ) : null}
                        </span>
                        <span className="command-palette__meta">
                          <strong>{option.product.titre}</strong>
                          <span>
                            {option.product.marque} ·{' '}
                            {formatPrice(effectivePrice(option.product))}
                          </span>
                        </span>
                      </>
                    ) : option.kind === 'link' ? (
                      <>
                        <span className="command-palette__icon">
                          <Icon name={option.icon} size={16} />
                        </span>
                        <span className="command-palette__meta">
                          <strong>{option.label}</strong>
                          {option.meta ? <span>{option.meta}</span> : null}
                        </span>
                      </>
                    ) : option.kind === 'recent' ? (
                      <>
                        <span className="command-palette__icon">
                          <Icon name="clock" size={16} />
                        </span>
                        <span className="command-palette__meta">
                          <strong>{option.term}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="command-palette__icon">
                          <Icon name="close" size={14} />
                        </span>
                        <span className="command-palette__meta command-palette__meta--muted">
                          {t('search.clearRecent')}
                        </span>
                      </>
                    )}
                    {option.kind !== 'clearRecent' && option.kind !== 'recent' ? (
                      <Icon name="arrowRight" size={14} className="command-palette__go" />
                    ) : null}
                  </div>
                )
              })}
            </div>
          ))}
          </div>

          {loadingProducts && !productsQuery.data ? (
            <div className="command-palette__loading" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="command-palette__item">
                  <Skeleton width={40} height={50} radius={4} />
                  <div className="command-palette__meta">
                    <Skeleton variant="text" width="70%" height={12} />
                    <Skeleton variant="text" width="40%" height={10} />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {noResults ? (
            <p className="command-palette__empty">{t('search.noResults', { query: trimmed })}</p>
          ) : null}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {loadingProducts ? t('search.loading') : announcement}
        </p>

        <footer className="command-palette__footer" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {t('search.hintNavigate')}
          </span>
          <span>
            <kbd>↵</kbd> {t('search.hintOpen')}
          </span>
          <span>
            <kbd>esc</kbd> {t('search.hintClose')}
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
