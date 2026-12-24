import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../../hooks/useLocalePath'
import { useProducts } from '../../hooks/useProducts'
import { tokenKey, type FilterToken } from '../../lib/catalogFilters'
import { PRODUCT_TYPES, type Genre, type ProductType } from '../../types'
import { EmptyState } from '../EmptyState'
import { Icon } from '../Icon'
import { ProductCard } from '../ProductCard'
import { Button } from '../ui'

const MAX_RELAX_SUGGESTIONS = 6
const SUGGESTED_PRODUCTS = 4

interface Props {
  genre: Genre
  type: ProductType
  tokens: FilterToken[]
  label: (token: FilterToken) => string
  onRemove: (token: FilterToken) => void
  onClear: () => void
}

/**
 * Rien à montrer : on propose d'abord d'assouplir les filtres un par un,
 * puis les autres rayons du même univers et ses articles les plus demandés.
 */
export function CatalogEmpty({ genre, type, tokens, label, onRemove, onClear }: Props) {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const filtered = tokens.length > 0
  const popular = useProducts({ genre, tri: 'popularite' })
  const suggestions = useMemo(
    () => popular.data?.pages[0]?.items.slice(0, SUGGESTED_PRODUCTS) ?? [],
    [popular.data],
  )

  return (
    <div className="catalog-empty">
      <EmptyState
        icon={filtered ? 'filter' : 'package'}
        title={filtered ? t('category.emptyFiltered') : t('category.empty')}
        body={filtered ? t('category.emptyFilteredBody') : t('category.emptyBody')}
        action={
          filtered ? (
            <div className="catalog-empty__relax">
              <ul className="catalog-empty__tokens" aria-label={t('category.relaxFilters')}>
                {tokens.slice(0, MAX_RELAX_SUGGESTIONS).map((token) => (
                  <li key={tokenKey(token)}>
                    <button
                      type="button"
                      className="filter-active-chip"
                      aria-label={t('filters.remove', { label: label(token) })}
                      onClick={() => onRemove(token)}
                    >
                      {label(token)}
                      <Icon name="close" size={12} />
                    </button>
                  </li>
                ))}
              </ul>
              <Button onClick={onClear}>{t('filters.reset')}</Button>
            </div>
          ) : null
        }
      />

      <nav className="catalog-empty__aisles" aria-label={t('category.otherAisles')}>
        <p className="eyebrow">{t('category.otherAisles')}</p>
        <ul>
          {PRODUCT_TYPES.filter((other) => other !== type).map((other) => (
            <li key={other}>
              <Link to={lp(`/${genre}/${other}`)} className="catalog-empty__aisle">
                {t('category.aisle', { type: t(`types.${other}`), genre: t(`genres.${genre}`) })}
                <Icon name="arrowRight" size={14} />
              </Link>
            </li>
          ))}
          <li>
            <Link to={lp('/marques')} className="catalog-empty__aisle">
              {t('nav.brands')}
              <Icon name="arrowRight" size={14} />
            </Link>
          </li>
        </ul>
      </nav>

      {suggestions.length > 0 ? (
        <section className="category-discover" aria-labelledby="catalog-empty-popular">
          <h2 id="catalog-empty-popular">
            {t('category.popularIn', { genre: t(`genres.${genre}`) })}
          </h2>
          <div className="product-grid">
            {suggestions.map((product, index) => (
              <ProductCard key={product._id} product={product} index={index} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
