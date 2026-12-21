import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Icon } from "../components/Icon";
import { MediaReveal } from "../components/MediaReveal";
import { ProductCard } from "../components/ProductCard";
import {
  ProductFiltersBar,
  type FilterState,
} from "../components/ProductFilters";
import { Reveal } from "../components/Reveal";
import { SmartImage } from "../components/SmartImage";
import { TypeNav } from "../components/TypeNav";
import { Seo } from "../components/Seo";
import { ProductCardSkeleton } from "../components/ui";
import { useBrands, useProducts } from "../hooks/useProducts";
import {
  GENRES,
  PRODUCT_TYPES,
  type Genre,
  type ProductSort,
  type ProductType,
  type TrancheAge,
} from "../types";
import NotFoundPage from "./NotFoundPage";

const defaultFilters: FilterState = {
  tri: "nouveautes",
  promotion: false,
  disponible: false,
  marque: undefined,
};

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

const SORTS: ProductSort[] = [
  "nouveautes",
  "prix_asc",
  "prix_desc",
  "popularite",
];
const AGES: TrancheAge[] = ["0-2", "3-6", "7-12"];

function filtersFromSearch(params: URLSearchParams): FilterState {
  const triRaw = params.get("tri");
  const tri = SORTS.includes(triRaw as ProductSort)
    ? (triRaw as ProductSort)
    : defaultFilters.tri;
  const ageRaw = params.get("age");
  return {
    tri,
    promotion: params.get("promo") === "1",
    disponible: params.get("stock") === "1",
    marque: params.get("marque") || undefined,
    trancheAge: AGES.includes(ageRaw as TrancheAge)
      ? (ageRaw as TrancheAge)
      : undefined,
  };
}

function filtersToSearch(f: FilterState): URLSearchParams {
  const next = new URLSearchParams();
  if (f.tri !== "nouveautes") next.set("tri", f.tri);
  if (f.promotion) next.set("promo", "1");
  if (f.disponible) next.set("stock", "1");
  if (f.marque) next.set("marque", f.marque);
  if (f.trancheAge) next.set("age", f.trancheAge);
  return next;
}

export default function CategoryPage() {
  const { t } = useTranslation();
  const { genre, type } = useParams<{ genre: string; type: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<FilterState>(() =>
    filtersFromSearch(searchParams),
  );
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const validGenre = GENRES.includes(genre as Genre);
  const validType = PRODUCT_TYPES.includes(type as ProductType);

  const [syncedParams, setSyncedParams] = useState(searchParams);
  if (searchParams !== syncedParams) {
    setSyncedParams(searchParams);
    setFilters(filtersFromSearch(searchParams));
  }

  const onFiltersChange = useCallback(
    (next: FilterState) => {
      setFilters(next);
      setSearchParams(filtersToSearch(next), { replace: true });
    },
    [setSearchParams],
  );

  const queryFilters = useMemo(
    () => ({
      genre: genre as Genre,
      type: type as ProductType,
      tri: filters.tri,
      promotion: filters.promotion || undefined,
      disponible: filters.disponible || undefined,
      trancheAge: filters.trancheAge,
      marque: filters.marque,
    }),
    [genre, type, filters],
  );

  const {
    data,
    isPending,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts(queryFilters);

  const { data: brands = [] } = useBrands();

  const products = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );

  const { data: recommendationData } = useProducts(
    { genre: genre as Genre, tri: "nouveautes" },
    validGenre && products.length === 1,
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

  const brandGroups = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; slug: string; products: typeof products }
    >();

    for (const product of products) {
      const current = groups.get(product.brandSlug);
      if (current) {
        current.products.push(product);
      } else {
        groups.set(product.brandSlug, {
          name: product.marque,
          slug: product.brandSlug,
          products: [product],
        });
      }
    }

    return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, products.length]);

  if (!validGenre || !validType) {
    return <NotFoundPage />;
  }

  const g = genre as Genre;

  const categoryTitle = `${t(`genres.${genre}`)} — ${t(`types.${type}`)}`;

  return (
    <>
      <Seo
        title={categoryTitle}
        description={categoryTitle}
        image={masthead[g]}
      />
      <header className="category-masthead">
        <MediaReveal className="category-masthead-reveal">
          <SmartImage
            src={masthead[g]}
            alt=""
            className={`category-masthead-media ${mastheadPos[g]}`}
            width={1800}
            height={900}
            aspectRatio="21 / 9"
            priority
            objectPosition={
              g === "femme"
                ? "center 40%"
                : g === "homme"
                  ? "center 35%"
                  : "center 45%"
            }
          />
        </MediaReveal>
        <div className="category-masthead-shade" aria-hidden="true" />
        <Reveal className="category-masthead-inner" variant="fade" delay={0.12}>
          <p className="eyebrow">{t(`genres.${genre}`)} · ss27</p>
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
          <TypeNav genre={g} />
        </Reveal>

        <div className="filters-sticky">
          <p className="category-results" role="status" aria-live="polite">
            {isPending ? (
              t("category.loading")
            ) : (
              <>
                <strong>
                  {t("category.results", { count: products.length })}
                </strong>
                {hasNextPage ? " +" : ""}
              </>
            )}
          </p>
          <ProductFiltersBar
            value={filters}
            brands={brands}
            showAgeFilter={genre === "enfant"}
            onChange={onFiltersChange}
          />
        </div>

        {isPending && (
          <div className="category-skeleton-grid" aria-busy aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        )}

        {isError && (
          <p className="error-state">
            {t("category.error")}
            {error instanceof Error ? ` — ${error.message}` : "."}
          </p>
        )}

        {!isPending && !isError && products.length === 0 && (
          <EmptyState
            icon="package"
            title={t("category.empty")}
            body={t(`home.genreCopy.${genre}`)}
          />
        )}

        {products.length > 0 && (
          <>
            <div className="category-brand-groups">
              {brandGroups.map((group) => (
                <section className="category-brand-group" key={group.slug}>
                  <div className="category-brand-head">
                    <h2>{group.name}</h2>
                  </div>
                  <div className="product-grid">
                    {group.products.map((product, i) => (
                      <ProductCard
                        key={product._id}
                        product={product}
                        index={i}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {products.length > 0 && products.length < 4 ? (
              <p className="category-more-coming" role="status">
                {t("category.moreComing")}
              </p>
            ) : null}

            {products.length === 1 && recommendations.length > 0 && (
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

            {hasNextPage && (
              <div className="load-more-wrap" ref={loadMoreRef}>
                <button
                  type="button"
                  className="btn-outline btn-skew btn-icon btn-liquid"
                  disabled={isFetchingNextPage}
                  onClick={() => fetchNextPage()}
                >
                  {isFetchingNextPage
                    ? t("category.loadingMore")
                    : t("category.loadMore")}
                  {!isFetchingNextPage && (
                    <Icon name="arrowRight" size={14} className="btn-arrow" />
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
