import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useCatalogFacets } from "../../hooks/useProducts";
import {
  TRANCHES_AGE,
  activeFilterCount,
  buildFallbackFacets,
  clearCatalogFilters,
  toProductFilters,
  toggleListValue,
  type CatalogFilters,
  type ListFacet,
} from "../../lib/catalogFilters";
import { ageLabel, colorLabel, subcategoryLabel } from "../../lib/catalogLabels";
import { colorToSwatch } from "../../lib/colorSwatch";
import type {
  CatalogFacets,
  FacetOption,
  Genre,
  ProductCard,
  ProductType,
} from "../../types";
import { Button, Drawer, Skeleton } from "../ui";

interface Props {
  open: boolean;
  onClose: () => void;
  value: CatalogFilters;
  genre: Genre;
  type: ProductType;
  allowAge: boolean;
  fallbackProducts?: ProductCard[];
  facetsUnavailable?: boolean;
  onApply: (next: CatalogFilters) => void;
}

/** Garde visibles les valeurs cochées absentes des facettes (lien partagé, stock épuisé…). */
function withSelected(
  options: FacetOption[],
  selected: string[],
): FacetOption[] {
  const known = new Set(options.map((o) => o.value));
  return [
    ...options,
    ...selected
      .filter((v) => !known.has(v))
      .map((value) => ({ value, count: 0 })),
  ];
}

function FacetGroup({
  legend,
  children,
}: {
  legend: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="facet-group">
      <legend className="facet-group__legend">{legend}</legend>
      {children}
    </fieldset>
  );
}

function FacetCount({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <span className="facet-chip__count">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{t("filters.optionCount", { count })}</span>
    </span>
  );
}

function FacetChoices({
  facet,
  options,
  selected,
  label,
  swatch,
  onToggle,
}: {
  facet: ListFacet;
  options: FacetOption[];
  selected: string[];
  label: (value: string) => string;
  swatch?: boolean;
  onToggle: (facet: ListFacet, value: string) => void;
}) {
  return (
    <div
      className={`facet-choices${facet === "marque" ? " facet-choices--list" : ""}`}
    >
      {withSelected(options, selected).map((option) => {
        const checked = selected.includes(option.value);
        return (
          <label
            key={option.value}
            className={`facet-chip${checked ? " is-checked" : ""}`}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={checked}
              onChange={() => onToggle(facet, option.value)}
            />
            {swatch ? (
              <span
                className="facet-chip__swatch"
                style={{ background: colorToSwatch(option.value) }}
                aria-hidden="true"
              />
            ) : null}
            <span className="facet-chip__label">{label(option.value)}</span>
            <FacetCount count={option.count} />
          </label>
        );
      })}
    </div>
  );
}

function FacetsSkeleton() {
  return (
    <div className="facet-skeleton" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="facet-skeleton__group">
          <Skeleton variant="text" width="30%" height={12} />
          <div className="facet-skeleton__chips">
            {[0, 1, 2, 3].map((j) => (
              <Skeleton key={j} width={72} height={36} radius={999} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function parsePriceInput(raw: string): number | undefined {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return undefined;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100_000) : undefined;
}

function FiltersForm({
  facets,
  draft,
  allowAge,
  onChange,
  brandLabel,
}: {
  facets: CatalogFacets;
  draft: CatalogFilters;
  allowAge: boolean;
  onChange: (next: CatalogFilters) => void;
  brandLabel: (slug: string) => string;
}) {
  const { t } = useTranslation();
  const toggle = (facet: ListFacet, value: string) =>
    onChange(toggleListValue(draft, facet, value));

  const minPlaceholder =
    facets.prixBounds?.min != null
      ? String(Math.floor(facets.prixBounds.min / 1000))
      : "0";
  const maxPlaceholder =
    facets.prixBounds?.max != null
      ? String(Math.ceil(facets.prixBounds.max / 1000))
      : "500";

  return (
    <div className="facet-form">
      {facets.sousCategories.length > 0 || draft.sous.length > 0 ? (
        <FacetGroup legend={t("filters.category")}>
          <FacetChoices
            facet="sous"
            options={facets.sousCategories}
            selected={draft.sous}
            label={(v) => subcategoryLabel(t, v)}
            onToggle={toggle}
          />
        </FacetGroup>
      ) : null}

      {facets.tailles.length > 0 || draft.taille.length > 0 ? (
        <FacetGroup legend={t("filters.size")}>
          <FacetChoices
            facet="taille"
            options={facets.tailles}
            selected={draft.taille}
            label={(v) => v}
            onToggle={toggle}
          />
        </FacetGroup>
      ) : null}

      {facets.couleurs.length > 0 || draft.couleur.length > 0 ? (
        <FacetGroup legend={t("filters.color")}>
          <FacetChoices
            facet="couleur"
            options={facets.couleurs}
            selected={draft.couleur}
            label={(v) => colorLabel(t, v)}
            swatch
            onToggle={toggle}
          />
        </FacetGroup>
      ) : null}

      {facets.marques.length > 0 || draft.marque.length > 0 ? (
        <FacetGroup legend={t("filters.brand")}>
          <FacetChoices
            facet="marque"
            options={facets.marques}
            selected={draft.marque}
            label={brandLabel}
            onToggle={toggle}
          />
        </FacetGroup>
      ) : null}

      <FacetGroup legend={t("filters.price")}>
        <div className="facet-price">
          <label className="facet-price__field">
            <span>{t("filters.priceMin")}</span>
            <div className="facet-price__input-wrap">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder={minPlaceholder}
                value={draft.prixMin ?? ""}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    prixMin: parsePriceInput(e.target.value),
                  })
                }
              />
              <abbr title={t("common.currencyName")}>{t("common.currency")}</abbr>
            </div>
          </label>
          <span className="facet-price__sep" aria-hidden="true">
            –
          </span>
          <label className="facet-price__field">
            <span>{t("filters.priceMax")}</span>
            <div className="facet-price__input-wrap">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder={maxPlaceholder}
                value={draft.prixMax ?? ""}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    prixMax: parsePriceInput(e.target.value),
                  })
                }
              />
              <abbr title={t("common.currencyName")}>{t("common.currency")}</abbr>
            </div>
          </label>
        </div>
      </FacetGroup>

      <FacetGroup legend={t("filters.availability")}>
        <div className="facet-choices">
          <label className={`facet-chip${draft.promo ? " is-checked" : ""}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={draft.promo}
              onChange={() => onChange({ ...draft, promo: !draft.promo })}
            />
            <span className="facet-chip__label">{t("filters.promo")}</span>
            {facets.promoCount !== undefined ? (
              <FacetCount count={facets.promoCount} />
            ) : null}
          </label>
          <label className={`facet-chip${draft.stock ? " is-checked" : ""}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={draft.stock}
              onChange={() => onChange({ ...draft, stock: !draft.stock })}
            />
            <span className="facet-chip__label">{t("filters.inStock")}</span>
            {facets.inStockCount !== undefined ? (
              <FacetCount count={facets.inStockCount} />
            ) : null}
          </label>
        </div>
      </FacetGroup>

      {allowAge ? (
        <FacetGroup legend={t("filters.age")}>
          <div className="facet-choices">
            {[undefined, ...TRANCHES_AGE].map((age) => {
              const count = age
                ? facets.ages
                  ? (facets.ages.find((a) => a.value === age)?.count ?? 0)
                  : undefined
                : facets.agesTotal;
              const checked = draft.age === age;
              const empty = count === 0 && !checked;
              return (
                <label
                  key={age ?? "all"}
                  className={`facet-chip${checked ? " is-checked" : ""}${empty ? " is-empty" : ""}`}
                >
                  <input
                    type="radio"
                    name="facet-age"
                    className="sr-only"
                    checked={checked}
                    disabled={empty}
                    onChange={() => onChange({ ...draft, age })}
                  />
                  <span className="facet-chip__label">
                    {age ? ageLabel(t, age) : t("filters.allAges")}
                  </span>
                  {count !== undefined ? <FacetCount count={count} /> : null}
                </label>
              );
            })}
          </div>
        </FacetGroup>
      ) : null}
    </div>
  );
}

/**
 * Les choix restent un brouillon jusqu'à « Voir N articles » : une seule entrée
 * d'historique par application, et le compteur annonce le résultat avant de valider.
 */
function FiltersDrawerContent({
  onClose,
  value,
  genre,
  type,
  allowAge,
  fallbackProducts,
  facetsUnavailable,
  onApply,
}: Omit<Props, "open">) {
  const { t } = useTranslation();
  const desktop = useMediaQuery("(min-width: 960px)");
  const [draft, setDraft] = useState(value);
  const facets = useCatalogFacets({ genre, type, ...toProductFilters(draft) });
  const draftCount = activeFilterCount(draft);

  const hasFacetFailure =
    Boolean(facetsUnavailable) || facets.isError || facets.errorUpdateCount > 0;
  const resolvedFacets = useMemo(() => {
    if (facets.data) return facets.data;
    if (hasFacetFailure && fallbackProducts?.length) {
      return buildFallbackFacets(fallbackProducts);
    }
    return undefined;
  }, [facets.data, hasFacetFailure, fallbackProducts]);

  const brandNames = useMemo(
    () => new Map(resolvedFacets?.marques.map((b) => [b.value, b.label]) ?? []),
    [resolvedFacets],
  );

  const total = facets.data?.total;
  const applyLabel =
    total === undefined
      ? t("filters.apply")
      : total === 0
        ? t("filters.showNone")
        : t("filters.show", { count: total });

  return (
    <Drawer
      open
      onClose={onClose}
      side={desktop ? "end" : "bottom"}
      title={t("filters.title")}
      closeLabel={t("filters.close")}
      className="filters-drawer"
      footer={
        <>
          <Button
            variant="outline"
            disabled={draftCount === 0}
            onClick={() => setDraft(clearCatalogFilters(draft))}
          >
            {t("filters.reset")}
          </Button>
          <Button onClick={() => onApply(draft)}>{applyLabel}</Button>
        </>
      }
    >
      <p className="sr-only" role="status" aria-live="polite">
        {total === undefined ? "" : t("category.results", { count: total })}
      </p>
      {resolvedFacets ? (
        <FiltersForm
          facets={resolvedFacets}
          draft={draft}
          allowAge={allowAge}
          onChange={setDraft}
          brandLabel={(slug) => brandNames.get(slug) ?? slug}
        />
      ) : facets.isError ? (
        <p className="error-state">{t("filters.loadError")}</p>
      ) : (
        <FacetsSkeleton />
      )}
    </Drawer>
  );
}

export function FiltersDrawer({ open, ...rest }: Props) {
  // Remonté à chaque ouverture : le brouillon repart des filtres appliqués
  return open ? <FiltersDrawerContent {...rest} /> : null;
}
