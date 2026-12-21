import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Icon } from "../components/Icon";
import { MediaReveal } from "../components/MediaReveal";
import { PageLoader } from "../components/PageLoader";
import { PageMasthead } from "../components/PageMasthead";
import { Seo } from "../components/Seo";
import { Reveal } from "../components/Reveal";
import { SmartImage } from "../components/SmartImage";
import { useLocalePath } from "../hooks/useLocalePath";
import { useBrands } from "../hooks/useProducts";

export default function BrandsPage() {
  const { t } = useTranslation();
  const lp = useLocalePath();
  const { data: brands, isPending, isError } = useBrands();

  return (
    <section className="page-shell animate-fade">
      <Seo title={t("brands.title")} description={t("brands.subtitle")} />
      <PageMasthead
        eyebrow={t("nav.brands")}
        title={t("brands.title")}
        lead={t("brands.subtitle")}
        stamp="ss27"
        meta={
          brands && brands.length > 0 ? (
            <span className="pill pill-ink">{brands.length}</span>
          ) : null
        }
      />

      {isPending && <PageLoader />}
      {isError && <p className="error-state">{t("category.error")}</p>}
      {!isPending && brands?.length === 0 && (
        <EmptyState icon="spark" title={t("brands.empty")} />
      )}

      {brands && brands.length > 0 && (
        <div className="brand-grid">
          {brands.map((brand, i) => (
            <Reveal
              key={brand._id}
              as="article"
              className="brand-tile-wrap"
              variant="fade"
              delay={Math.min(i, 8) * 0.05}
            >
              <Link
                to={lp(`/marques/${brand.slug}`)}
                className="brand-tile"
                viewTransition
              >
                <MediaReveal delay={Math.min(i, 6) * 0.04}>
                  <div className="brand-tile-media">
                    <SmartImage
                      src={brand.coverImage || brand.logo}
                      alt={brand.nom}
                      aspectRatio="4 / 5"
                    />
                    <span className="brand-tile-index">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                </MediaReveal>
                <div className="brand-tile-body">
                  <h2 className="brand-tile-title">{brand.nom}</h2>
                  <p className="brand-tile-desc">{brand.description}</p>
                  <span className="brand-tile-cta btn-icon">
                    {t("home.explore")}
                    <Icon name="arrowRight" size={14} className="btn-arrow" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}
