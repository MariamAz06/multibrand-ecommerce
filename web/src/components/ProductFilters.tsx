import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Brand, ProductSort, TrancheAge } from '../types'
import { Drawer } from './ui'
import { Icon } from './Icon'

export interface FilterState {
  tri: ProductSort
  promotion: boolean
  disponible: boolean
  trancheAge?: TrancheAge
  marque?: string
}

interface Props {
  value: FilterState
  brands?: Brand[]
  showAgeFilter?: boolean
  onChange: (next: FilterState) => void
}

function FiltersFields({
  value,
  brands,
  showAgeFilter,
  onChange,
}: Props) {
  const { t } = useTranslation()

  return (
    <>
      {brands && brands.length > 0 && (
        <label className="filter-chip filter-chip--select">
          <span>{t('nav.brands', { defaultValue: 'Marques' })}</span>
          <select
            className="field-select"
            value={value.marque ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                marque: e.target.value || undefined,
              })
            }
          >
            <option value="">Toutes les marques</option>
            {brands.map((brand) => (
              <option key={brand.slug} value={brand.slug}>
                {brand.nom}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="filter-chip filter-chip--select">
        <span>{t('filters.sort')}</span>
        <select
          className="field-select"
          value={value.tri}
          onChange={(e) =>
            onChange({ ...value, tri: e.target.value as ProductSort })
          }
        >
          <option value="nouveautes">{t('filters.newest')}</option>
          <option value="prix_asc">{t('filters.priceAsc')}</option>
          <option value="prix_desc">{t('filters.priceDesc')}</option>
          <option value="popularite">{t('filters.popularity')}</option>
        </select>
      </label>

      <button
        type="button"
        className={`filter-chip${value.promotion ? ' is-on' : ''}`}
        onClick={() => onChange({ ...value, promotion: !value.promotion })}
      >
        <Icon name="tag" size={14} />
        {t('filters.promo')}
      </button>

      <button
        type="button"
        className={`filter-chip${value.disponible ? ' is-on' : ''}`}
        onClick={() => onChange({ ...value, disponible: !value.disponible })}
      >
        <Icon name="package" size={14} />
        {t('filters.inStock')}
      </button>

      {showAgeFilter && (
        <label className="filter-chip filter-chip--select">
          <span>{t('filters.age')}</span>
          <select
            className="field-select"
            value={value.trancheAge ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                trancheAge: (e.target.value || undefined) as
                  | TrancheAge
                  | undefined,
              })
            }
          >
            <option value="">{t('filters.allAges')}</option>
            <option value="0-2">0–2</option>
            <option value="3-6">3–6</option>
            <option value="7-12">7–12</option>
          </select>
        </label>
      )}
    </>
  )
}

function ActiveFilterChips({
  value,
  brands,
  showAgeFilter,
  onChange,
}: Props) {
  const { t } = useTranslation()
  const chips = useMemo(() => {
    const list: { key: string; label: string; clear: () => void }[] = []
    if (value.tri !== 'nouveautes') {
      const labels: Record<ProductSort, string> = {
        nouveautes: t('filters.newest'),
        prix_asc: t('filters.priceAsc'),
        prix_desc: t('filters.priceDesc'),
        popularite: t('filters.popularity'),
      }
      list.push({
        key: 'tri',
        label: labels[value.tri],
        clear: () => onChange({ ...value, tri: 'nouveautes' }),
      })
    }
    if (value.promotion) {
      list.push({
        key: 'promo',
        label: t('filters.promo'),
        clear: () => onChange({ ...value, promotion: false }),
      })
    }
    if (value.disponible) {
      list.push({
        key: 'stock',
        label: t('filters.inStock'),
        clear: () => onChange({ ...value, disponible: false }),
      })
    }
    if (value.marque) {
      const brand = brands?.find((b) => b.slug === value.marque)
      list.push({
        key: 'marque',
        label: brand?.nom ?? value.marque,
        clear: () => onChange({ ...value, marque: undefined }),
      })
    }
    if (showAgeFilter && value.trancheAge) {
      list.push({
        key: 'age',
        label: value.trancheAge,
        clear: () => onChange({ ...value, trancheAge: undefined }),
      })
    }
    return list
  }, [value, brands, showAgeFilter, onChange, t])

  if (!chips.length) return null

  return (
    <div className="filter-active-chips" role="list">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className="filter-active-chip"
          role="listitem"
          onClick={chip.clear}
        >
          {chip.label}
          <Icon name="close" size={10} aria-hidden />
        </button>
      ))}
    </div>
  )
}

export function ProductFiltersBar({
  value,
  brands = [],
  showAgeFilter,
  onChange,
}: Props) {
  const { t } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const activeCount =
    (value.tri !== 'nouveautes' ? 1 : 0) +
    (value.promotion ? 1 : 0) +
    (value.disponible ? 1 : 0) +
    (value.marque ? 1 : 0) +
    (showAgeFilter && value.trancheAge ? 1 : 0)

  return (
  <>
    <button
      type="button"
      className="filters-mobile-trigger"
      aria-expanded={drawerOpen}
      onClick={() => setDrawerOpen(true)}
    >
      <Icon name="filter" size={14} />
      {t('filters.title')}
      {activeCount > 0 ? ` (${activeCount})` : ''}
    </button>

    <div className="filters-bar filters-bar--desktop">
      <FiltersFields
        value={value}
        brands={brands}
        showAgeFilter={showAgeFilter}
        onChange={onChange}
      />
    </div>

    <ActiveFilterChips
      value={value}
      brands={brands}
      showAgeFilter={showAgeFilter}
      onChange={onChange}
    />

    <Drawer
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      side="bottom"
      title={t('filters.title')}
    >
      <div className="filter-drawer-body">
        <FiltersFields
          value={value}
          brands={brands}
          showAgeFilter={showAgeFilter}
          onChange={onChange}
        />
        <button
          type="button"
          className="btn-primary w-full mt-2"
          onClick={() => setDrawerOpen(false)}
        >
          {t('filters.apply', { defaultValue: 'Appliquer' })}
        </button>
      </div>
    </Drawer>
  </>
  )
}