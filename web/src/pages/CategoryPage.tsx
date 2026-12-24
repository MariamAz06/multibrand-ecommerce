import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useLocation,
  useNavigationType,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ActiveFilters } from "../components/catalog/ActiveFilters";
import { CatalogEmpty } from "../components/catalog/CatalogEmpty";
import { FiltersDrawer } from "../components/catalog/FiltersDrawer";
import { Icon } from "../components/Icon";
import { MediaReveal } from "../components/MediaReveal";
import { ProductCard } from "../components/ProductCard";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { SmartImage } from "../components/SmartImage";
import { TypeNav } from "../components/TypeNav";
import { Button, ProductCardSkeleton, Skeleton } from "../components/ui";
import { useCatalogFacets, useProducts } from "../hooks/useProducts";
import {
  PRODUCT_SORTS,
  activeFilterCount,
  buildFallbackFacets,
  catalogSearch,
  clearCatalogFilters,
  filterTokens,
  parseCatalogSearch,
  removeToken,
  toProductFilters,
  toggleListValue,
  type CatalogFilters,
  type FilterToken,
} from "../lib/catalogFilters";
import { BRAND } from "../lib/brand";
import { filterTokenLabel, subcategoryLabel } from "../lib/catalogLabels";
import { progressStyle } from "../lib/motion";
import { recallEntry, rememberEntry } from "../lib/scrollMemory";
import {
  GENRES,
  PRODUCT_TYPES,
  type Genre,
  type ProductSort,
  type ProductType,
} from "../types";
import NotFoundPage from "./NotFoundPage";

/** Au-delà, on passe au bouton « Voir plus » pour laisser le pied de page atteignable */
const AUTO_LOAD_PAGES = 3;
const SKELETON_CARDS = 8;
const NEXT_PAGE_SKELETONS = 4;

const masthead: Record<Genre, string> = {
  femme:
    "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1800&q=80",
  homme:
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=1800&q=80",
  enfant:
    "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=1800&q=80",
};

const mastheadPos: Record<Genre, string> = {
  femme: "pos-femme",
  homme: "pos-homme",
  enfant: "pos-enfant",
};

const SORT_LABELS: Record<ProductSort, string> = {
  nouveautes: "filters.newest",
  popularite: "filters.popularity",
  prix_asc: "filters.priceAsc",
  prix_desc: "filters.priceDesc",
};

export default function CategoryPage() {
  const { genre, type } = useParams<{ genre: string; type: string }>();
  const validGenre = GENRES.includes(genre as Genre);
  const validType = PRODUCT_TYPES.includes(type as ProductType);

  if (!validGenre || !validType) {
    return <NotFoundPage />;
  }
  return <Catalog genre={genre as Genre} type={type as ProductType} />;
}

function Catalog({ genre, type }: { genre: Genre; type: ProductType }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const allowAge = genre === "enfant";
  const filters = useMemo(
    () => parseCatalogSearch(searchParams, { allowAge }),
    [searchParams, allowAge],
  );
  const apiFilters = useMemo(
    () => ({ genre, type, ...toProductFilters(filters) }),
    [genre, type, filters],
  );

  const {
    data,
    isPending,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts(apiFilters);
  const facets = useCatalogFacets(apiFilters);

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );
  const pageCount = data?.pages.length ?? 0;
  const hasFacetFailure = facets.isError || facets.errorUpdateCount > 0;
  const resolvedFacets = useMemo(
    () =>
      facets.data ??
      (hasFacetFailure && products.length
        ? buildFallbackFacets(products)
        : undefined),
    [facets.data, hasFacetFailure, products],
  );
  const total =
    facets.data?.total ??
    (hasNextPage && !hasFacetFailure ? undefined : products.length);
  const subcategories = resolvedFacets?.sousCategories ?? [];

  const tokens = useMemo(() => filterTokens(filters), [filters]);
  const activeCount = activeFilterCount(filters);
  const brandNames = useMemo(
    () => new Map(resolvedFacets?.marques.map((b) => [b.value, b.label]) ?? []),
    [resolvedFacets],
  );
  const tokenLabel = useCallback(
    (token: FilterToken) =>
      filterTokenLabel(t, token, (slug) => brandNames.get(slug)),
    [t, brandNames],
  );

  // Chaque changement crée une entrée d'historique : « précédent » annule le dernier filtre
  const applyFilters = useCallback(
    (next: CatalogFilters) => {
      setSearchParams(catalogSearch(next, searchParams));
      const top = resultsTopRef.current;
      if (top && top.getBoundingClientRect().top < 0) {
        top.scrollIntoView({ block: "start" });
      }
    },
    [searchParams, setSearchParams],
  );
  const focusFiltersButton = useCallback(
    () => filtersButtonRef.current?.focus(),
    [],
  );

  // Retour arrière : recharger autant de pages qu'avant pour retrouver la position
  const restorePages = useMemo(
    () =>
      navigationType === "POP" ? (recallEntry(location.key)?.pages ?? 0) : 0,
    [location.key, navigationType],
  );
  useEffect(() => {
    if (pageCount > 0) rememberEntry(location.key, { pages: pageCount });
  }, [location.key, pageCount]);
  useEffect(() => {
    if (
      pageCount > 0 &&
      pageCount < restorePages &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      void fetchNextPage();
    }
  }, [pageCount, restorePages, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const autoLoad = Boolean(hasNextPage) && pageCount < AUTO_LOAD_PAGES;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !autoLoad || isFetchingNextPage) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [autoLoad, isFetchingNextPage, fetchNextPage, pageCount]);

  const { data: recommendationData } = useProducts(
    { genre, tri: "nouveautes" },
    products.length === 1,
  );
  const recommendations = useMemo(() => {
    if (products.length !== 1) return [];
    const single = products[0];
    return (recommendationData?.pages.flatMap((page) => page.items) ?? [])
      .filter(
        (product) =>
          product._id !== single._id &&
          product.sousCategorie === single.sousCategorie,
      )
      .slice(0, 4);
  }, [products, recommendationData]);

  const categoryTitle = `${t(`genres.${genre}`)} — ${t(`types.${type}`)}`;
  const progress =
    total && total > 0 ? Math.min(100, (products.length / total) * 100) : 0;

  return (
    <>
      <Seo
        title={categoryTitle}
        description={categoryTitle}
        image={masthead[genre]}
      />
      <header className="category-masthead">
        <MediaReveal className="category-masthead-reveal">
          <SmartImage
            src={masthead[genre]}
            alt=""
            className={`category-masthead-media ${mastheadPos[genre]}`}
            width={1800}
            height={900}
            aspectRatio="21 / 9"
            priority
            objectPosition={
              genre === "femme"
                ? "center 40%"
                : genre === "homme"
                  ? "center 35%"
                  : "center 45%"
            }
          />
        </MediaReveal>
        <div className="category-masthead-shade" aria-hidden="true" />
        <Reveal className="category-masthead-inner" variant="fade" delay={0.12}>
          <p className="eyebrow">{t(`genres.${genre}`)} · {BRAND.season}</p>
          <h1 className="type-display mt-3 text-[#f4f6f8]">
            {t(`types.${type}`)}
          </h1>
          <p className="mt-3 max-w-md text-[rgba(244,246,248,0.78)]">
            {t(`home.genreCopy.${genre}`)}
          </p>
        </Reveal>
      </header>

      <section className="page-shell !pt-8 animate-fade">
        <Reveal variant="fade">
          <TypeNav genre={genre} />
        </Reveal>

        {subcategories.length > 1 ? (
          <div
            className="catalog-subcats"
            role="group"
            aria-label={t("filters.category")}
          >
            <button
              type="button"
              className={`catalog-subcat-pill${filters.sous.length === 0 ? " is-active" : ""}`}
              aria-pressed={filters.sous.length === 0}
              onClick={() =>
                filters.sous.length > 0 &&
                applyFilters({ ...filters, sous: [] })
              }
            >
              {t("filters.allCategories")}
            </button>
            {subcategories.map((sub) => {
              const checked = filters.sous.includes(sub.value);
              return (
                <button
                  key={sub.value}
                  type="button"
                  className={`catalog-subcat-pill${checked ? " is-active" : ""}`}
                  aria-pressed={checked}
                  onClick={() =>
                    applyFilters(toggleListValue(filters, "sous", sub.value))
                  }
                >
                  {subcategoryLabel(t, sub.value)}
                  <span
                    className="catalog-subcat-pill__count"
                    aria-hidden="true"
                  >
                    {sub.count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div ref={resultsTopRef} className="catalog-anchor" />
        <div className="catalog-toolbar">
          <div className="catalog-toolbar__row">
            <div className="catalog-count" role="status" aria-live="polite">
              {isPending || total === undefined ? (
                <>
                  <span className="sr-only">{t("category.loading")}</span>
                  <Skeleton variant="text" width="6rem" height={14} />
                </>
              ) : (
                <strong>{t("category.results", { count: total })}</strong>
              )}
            </div>
            <div className="catalog-toolbar__actions">
              <button
                ref={filtersButtonRef}
                type="button"
                className={`catalog-filter-btn${activeCount > 0 ? " has-active" : ""}`}
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <Icon name="filter" size={16} />
                {t("filters.title")}
                {activeCount > 0 ? (
                  <>
                    <span
                      className="catalog-filter-btn__badge"
                      aria-hidden="true"
                    >
                      {activeCount}
                    </span>
                    <span className="sr-only">
                      {`, ${t("filters.activeCount", { count: activeCount })}`}
                    </span>
                  </>
                ) : null}
              </button>
              <label className="catalog-sort">
                <span className="catalog-sort__label">{t("filters.sort")}</span>
                <select
                  className="catalog-sort__select"
                  value={filters.tri}
                  onChange={(e) =>
                    applyFilters({
                      ...filters,
                      tri: e.target.value as ProductSort,
                    })
                  }
                >
                  {PRODUCT_SORTS.map((sort) => (
                    <option key={sort} value={sort}>
                      {t(SORT_LABELS[sort])}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <ActiveFilters
            tokens={tokens}
            label={tokenLabel}
            onRemove={(token) => applyFilters(removeToken(filters, token))}
            onClear={() => applyFilters(clearCatalogFilters(filters))}
            fallbackFocus={focusFiltersButton}
          />
        </div>

        {isPending ? (
          <div className="category-skeleton-grid" aria-hidden="true">
            {Array.from({ length: SKELETON_CARDS }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : isError ? (
          <div className="error-state catalog-error" role="alert">
            <p>{t("category.error")}</p>
            <Button variant="outline" onClick={() => void refetch()}>
              {t("category.retry")}
            </Button>
          </div>
        ) : products.length === 0 ? (
          <CatalogEmpty
            genre={genre}
            type={type}
            tokens={tokens}
            label={tokenLabel}
            onRemove={(token) => applyFilters(removeToken(filters, token))}
            onClear={() => applyFilters(clearCatalogFilters(filters))}
          />
        ) : (
          <>
            <div
              className="product-grid catalog-grid"
              aria-busy={isFetchingNextPage || undefined}
            >
              {products.map((product, i) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  index={i % 20}
                />
              ))}
              {isFetchingNextPage
                ? Array.from({ length: NEXT_PAGE_SKELETONS }, (_, i) => (
                    <div key={`more-${i}`} aria-hidden="true">
                      <ProductCardSkeleton />
                    </div>
                  ))
                : null}
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {total !== undefined && pageCount > 1
                ? t("category.shown", { shown: products.length, total })
                : ""}
            </p>
            <div ref={sentinelRef} className="catalog-sentinel" />

            {hasNextPage ? (
              <div className="load-more-wrap catalog-more">
                {total !== undefined ? (
                  <>
                    <p className="catalog-more__progress">
                      {t("category.shown", { shown: products.length, total })}
                    </p>
                    <span className="catalog-more__bar" aria-hidden="true">
                      <span style={progressStyle(progress / 100)} />
                    </span>
                  </>
                ) : null}
                <Button
                  variant="outline"
                  loading={isFetchingNextPage}
                  onClick={() => void fetchNextPage()}
                >
                  {isFetchingNextPage
                    ? t("category.loadingMore")
                    : t("category.loadMore")}
                </Button>
              </div>
            ) : pageCount > 1 ? (
              <p className="catalog-end">
                {t("category.end", { count: products.length })}
              </p>
            ) : null}

            {products.length < 4 && tokens.length === 0 ? (
              <p className="category-more-coming" role="status">
                {t("category.moreComing")}
              </p>
            ) : null}

            {recommendations.length > 0 && (
              <section
                className="category-discover"
                aria-labelledby="category-discover-title"
              >
                <h2 id="category-discover-title">
                  {t("category.discoverAlso")}
                </h2>
                <div className="product-grid">
                  {recommendations.map((product, index) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      index={index}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>

      <FiltersDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        value={filters}
        genre={genre}
        type={type}
        allowAge={allowAge}
        fallbackProducts={products}
        facetsUnavailable={hasFacetFailure}
        onApply={(next) => {
          setDrawerOpen(false);
          applyFilters(next);
        }}
      />
    </>
  );
}
