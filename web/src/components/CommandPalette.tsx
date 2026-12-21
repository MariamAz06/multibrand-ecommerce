import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { OPEN_SEARCH_EVENT } from '../lib/cartEvents'
import { fetchProducts, searchProducts } from '../lib/api'
import { formatPrice } from '../lib/format'
import type { ProductCard as ProductCardType } from '../types'
import { Icon } from './Icon'
import { SmartImage } from './SmartImage'

const RECENT_KEY = 'pourl_search_recent'

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8)
      : []
  } catch {
    return []
  }
}

function pushRecent(q: string) {
  const trimmed = q.trim()
  if (!trimmed) return
  const next = [trimmed, ...readRecent().filter((r) => r !== trimmed)].slice(0, 8)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

function fuzzyScore(hay: string, needle: string): number {
  const h = hay.toLocaleLowerCase()
  const n = needle.toLocaleLowerCase().trim()
  if (!n) return 0
  if (h.includes(n)) return n.length + (h.startsWith(n) ? 10 : 0)
  let hi = 0
  let score = 0
  for (const ch of n) {
    const idx = h.indexOf(ch, hi)
    if (idx === -1) return 0
    score += 1
    hi = idx + 1
  }
  return score
}

function clientFilter(items: ProductCardType[], q: string): ProductCardType[] {
  const n = q.trim()
  if (!n) return []
  return items
    .map((p) => ({
      p,
      s:
        fuzzyScore(p.titre, n) +
        fuzzyScore(p.marque, n) * 0.8 +
        fuzzyScore(p.slug, n) * 0.5,
    }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 12)
    .map((x) => x.p)
}

export function CommandPalette() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<string[]>(() => readRecent())
  const [results, setResults] = useState<ProductCardType[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)

  const close = useCallback(() => {
    setOpen(false)
    setQ('')
    setResults([])
    setActive(0)
  }, [])

  const openPalette = useCallback(() => {
    setRecent(readRecent())
    setOpen(true)
    window.setTimeout(() => inputRef.current?.focus(), 40)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (open) close()
        else openPalette()
      }
    }
    const onCustom = () => openPalette()
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onCustom)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onCustom)
    }
  }, [open, close, openPalette])

  useEffect(() => {
    if (!open) return
    const trimmed = q.trim()
    if (trimmed.length < 2) return
    const ctrl = new AbortController()
    const tmr = window.setTimeout(() => {
      setLoading(true)
      void searchProducts(trimmed, { limit: 12 })
        .then((res) => {
          if (ctrl.signal.aborted) return
          if (res.items.length > 0) {
            setResults(res.items)
          } else {
            return fetchProducts({ limit: 40 }).then((all) =>
              setResults(clientFilter(all.items, trimmed)),
            )
          }
        })
        .catch(() =>
          fetchProducts({ limit: 40 })
            .then((all) => setResults(clientFilter(all.items, trimmed)))
            .catch(() => setResults([])),
        )
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false)
        })
    }, 220)
    return () => {
      ctrl.abort()
      window.clearTimeout(tmr)
    }
  }, [q, open])

  const goProduct = useCallback(
    (p: ProductCardType, query?: string) => {
      if (query) pushRecent(query)
      close()
      navigate(lp(`/${p.genre}/${p.type}/${p.slug}`))
    },
    [close, lp, navigate],
  )

  const listItems = useMemo(() => {
    if (q.trim().length < 2) {
      return recent.map((term) => ({ kind: 'recent' as const, term }))
    }
    return results.map((p) => ({ kind: 'product' as const, p }))
  }, [q, recent, results])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const item = listItems[active]
    if (item?.kind === 'product') goProduct(item.p, q)
    else if (item?.kind === 'recent') {
      setQ(item.term)
      inputRef.current?.focus()
    }
  }

  if (!open) return null

  return (
    <div
      className="command-palette-root"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="command-palette" role="dialog" aria-modal="true">
        <form className="command-palette__input-wrap" onSubmit={onSubmit}>
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            type="search"
            className="command-palette__input"
            placeholder={t('search.placeholder', {
              defaultValue: 'Rechercher un produit…',
            })}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                close()
                return
              }
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((i) => Math.min(listItems.length - 1, i + 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((i) => Math.max(0, i - 1))
              }
            }}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="text-xs text-soft">esc</kbd>
        </form>

        <ul className="command-palette__list" role="listbox">
          {q.trim().length < 2 && recent.length > 0 ? (
            <li className="command-palette__section" aria-hidden>
              {t('search.recent', { defaultValue: 'Récentes' })}
            </li>
          ) : null}
          {loading && q.trim().length >= 2 ? (
            <li className="command-palette__section">
              {t('search.loading', { defaultValue: 'Recherche…' })}
            </li>
          ) : null}
          {!loading && q.trim().length >= 2 && results.length === 0 ? (
            <li className="command-palette__section">
              {t('search.empty', { defaultValue: 'Aucun résultat' })}
            </li>
          ) : null}
          {listItems.map((item, index) =>
            item.kind === 'recent' ? (
              <li key={item.term}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active === index}
                  className={`command-palette__item${active === index ? ' is-active' : ''}`}
                  onClick={() => setQ(item.term)}
                >
                  <Icon name="search" size={16} />
                  <span className="command-palette__meta">
                    <strong>{item.term}</strong>
                  </span>
                </button>
              </li>
            ) : (
              <li key={item.p._id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active === index}
                  className={`command-palette__item${active === index ? ' is-active' : ''}`}
                  onClick={() => goProduct(item.p, q)}
                >
                  <div className="command-palette__thumb">
                    {item.p.images[0] ? (
                      <SmartImage
                        src={item.p.images[0]}
                        alt=""
                        aspectRatio="3 / 4"
                        maxWidth={80}
                        sizes="40px"
                      />
                    ) : null}
                  </div>
                  <span className="command-palette__meta">
                    <strong>{item.p.titre}</strong>
                    <span>
                      {item.p.marque} · {formatPrice(item.p.prixPromo ?? item.p.prix)}
                    </span>
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      </div>
    </div>
  )
}