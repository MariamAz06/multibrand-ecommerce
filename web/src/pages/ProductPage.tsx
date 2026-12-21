import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Magnetic } from "../components/Magnetic";
import { MediaReveal } from "../components/MediaReveal";
import { PageLoader } from "../components/PageLoader";
import { Reveal } from "../components/Reveal";
import { SmartImage } from "../components/SmartImage";
import { ProductRails } from "../components/ProductRails";
import { ProductReviews } from "../components/ProductReviews";
import { Stars } from "../components/StarRating";
import { StockAlertForm } from "../components/StockAlertForm";
import { recordRecentlyViewed } from "../hooks/useRecentlyViewed";
import { useLocalePath } from "../hooks/useLocalePath";
import { Dialog } from "../components/ui";
import { useProduct } from "../hooks/useProducts";
import { emitCartAdded } from "../lib/cartEvents";
import { toggleFavoriteApi } from "../lib/api";
import { colorToSwatch } from "../lib/colorSwatch";
import { Seo } from "../components/Seo";
import { breadcrumbJsonLd, productJsonLd } from "../lib/seo";
import { formatPrice } from "../lib/format";
import { localePath } from "../i18n/routing";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { GENRES, PRODUCT_TYPES, type Genre, type ProductType } from "../types";
import NotFoundPage from "./NotFoundPage";

function sourceWidthHint(src: string): number {
  try {
    const w = new URL(src).searchParams.get("w");
    if (w) return Number(w);
  } catch {
    /* ignore */
  }
  return 1200;
}

function GalleryImage({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const [fit, setFit] = useState<"cover" | "contain">(() =>
    sourceWidthHint(src) >= 1200 ? "cover" : "contain",
  );

  return (
    <SmartImage
      key={src}
      src={src}
      alt={alt}
      width={1200}
      height={1600}
      aspectRatio="3 / 4"
      priority={priority}
      maxWidth={1600}
      sizes="(max-width: 1024px) 100vw, 50vw"
      objectFit={fit}
      className={`product-split-smart product-gallery-main is-fit-${fit}`}
      imgClassName={`product-gallery-photo is-fit-${fit}`}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (img.naturalWidth > 0 && img.naturalWidth < 1200) {
          setFit("contain");
        }
      }}
    />
  );
}

export default function ProductPage() {
  const { t, i18n } = useTranslation();
  const lp = useLocalePath();
  const addItem = useCartStore((s) => s.addItem);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const { genre, type, slug } = useParams<{
    genre: string;
    type: string;
    slug: string;
  }>();

  const valid =
    GENRES.includes(genre as Genre) &&
    PRODUCT_TYPES.includes(type as ProductType) &&
    Boolean(slug);

  const {
    data: product,
    isPending,
    isError,
    error,
  } = useProduct(valid ? slug : undefined);

  const colors = useMemo(
    () => [...new Set(product?.variantes.map((v) => v.couleur) ?? [])],
    [product],
  );
  const sizes = useMemo(
    () => [...new Set(product?.variantes.map((v) => v.taille) ?? [])],
    [product],
  );

  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);

  const productId = product?._id;
  useEffect(() => {
    if (productId) recordRecentlyViewed(productId);
  }, [productId]);

  const selectedColor = color || colors[0] || "";
  const selectedSize = size || sizes[0] || "";
  const selected = product?.variantes.find(
    (v) => v.couleur === selectedColor && v.taille === selectedSize,
  );

  const sizeAvailable = (taille: string) =>
    (product?.variantes ?? []).some(
      (v) => v.taille === taille && v.couleur === selectedColor && v.stock > 0,
    );

  if (!valid) {
    return <NotFoundPage />;
  }

  if (isPending) {
    return <PageLoader />;
  }

  if (isError || !product) {
    return (
      <p className="page-shell error-state">
        {error instanceof Error ? error.message : "…"}
      </p>
    );
  }

  const price = product.prixPromo ?? product.prix;
  const images = product.images.filter(Boolean);
  const image = images[activeImg] ?? images[0];

  const onAdd = async () => {
    if (!selected || selected.stock < 1) {
      setMsg(t("product.soldOut"));
      setOk(false);
      return;
    }
    setAdding(true);
    setMsg(null);
    try {
      await addItem({
        productId: product._id,
        variantSku: selected.sku,
        taille: selected.taille,
        couleur: selected.couleur,
        prix: price,
        titre: product.titre,
        slug: product.slug,
        image: images[0],
        genre: product.genre,
        type: product.type,
        marque: product.marque,
        quantite: Math.max(1, Math.min(qty, selected.stock)),
      });
      setMsg(t("product.added"));
      setOk(true);
      emitCartAdded({ titre: product.titre });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : t("product.addError"));
      setOk(false);
    } finally {
      setAdding(false);
    }
  };

  const onGalleryMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!zoomed || !galleryRef.current) return;
    const rect = galleryRef.current.getBoundingClientRect();
    const ox = ((e.clientX - rect.left) / rect.width) * 100;
    const oy = ((e.clientY - rect.top) / rect.height) * 100;
    galleryRef.current.style.setProperty("--gallery-ox", `${ox}%`);
    galleryRef.current.style.setProperty("--gallery-oy", `${oy}%`);
  };

  const productPath = localePath(
    i18n.language,
    `/${product.genre}/${product.type}/${product.slug}`,
  );
  const crumbs = breadcrumbJsonLd([
    { name: t("brand"), path: lp("/") },
    {
      name: t(`genres.${product.genre}`),
      path: lp(`/${product.genre}/${product.type}`),
    },
    { name: product.titre, path: productPath },
  ]);
  const structured = productJsonLd({
    name: product.titre,
    description: product.description,
    image: images[0],
    sku: selected?.sku ?? product.variantes[0]?.sku,
    brand: product.marque,
    priceMillimes: price,
    inStock: product.variantes.some((v) => v.stock > 0),
    url: productPath,
  });
  const seoJsonLd = [structured, crumbs];

  return (
    <article className="animate-fade product-page">
      <Seo
        title={product.titre}
        description={product.description}
        image={images[0]}
        type="product"
        jsonLd={seoJsonLd}
      />
      <div className="product-split">
        <div className="product-split-media">
          {image ? (
            <div
              ref={galleryRef}
              className={`product-gallery-frame is-zoomable${zoomed ? " is-zoomed" : ""}`}
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={onGalleryMove}
              onMouseLeave={() => setZoomed(false)}
              role="button"
              tabIndex={0}
              aria-label={t("product.view")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setZoomed((z) => !z);
                }
              }}
            >
              <MediaReveal>
                <GalleryImage src={image} alt={product.titre} priority />
              </MediaReveal>
            </div>
          ) : (
            <div className="product-gallery-placeholder" aria-hidden="true">
              <span>PL</span>
            </div>
          )}
          {images.length > 1 ? (
            <ul className="product-gallery-thumbs" aria-label={product.titre}>
              {images.map((src, i) => (
                <li key={`${src}-${i}`}>
                  <button
                    type="button"
                    className={`product-gallery-thumb${activeImg === i ? " is-active" : ""}`}
                    onClick={() => setActiveImg(i)}
                    aria-label={`${i + 1}`}
                    aria-current={activeImg === i}
                  >
                    <SmartImage
                      src={src}
                      alt=""
                      aspectRatio="3 / 4"
                      maxWidth={240}
                      sizes="72px"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <Reveal className="product-split-body" variant="fade" delay={0.08}>
          <nav className="product-breadcrumb" aria-label="breadcrumb">
            <Link to={lp(`/${product.genre}/${product.type}`)}>
              {t(`genres.${product.genre}`)}
            </Link>
            <span aria-hidden="true">/</span>
            <Link to={lp(`/${product.genre}/${product.type}`)}>
              {t(`types.${product.type}`)}
            </Link>
            <span aria-hidden="true">/</span>
            <span>{product.titre}</span>
          </nav>

          <p className="product-brand-label">
            <Link to={lp(`/marques/${product.brandSlug}`)}>
              {product.marque}
            </Link>
          </p>
          <h1 className="product-title">{product.titre}</h1>

          {(product.nbAvis ?? 0) > 0 ? (
            <a href="#avis" className="product-rating-link">
              <Stars value={product.noteMoyenne ?? 0} size={15} />
              <span className="text-soft text-xs">
                {(product.noteMoyenne ?? 0).toFixed(1)} ·{" "}
                {t("reviews.count", { count: product.nbAvis ?? 0 })}
              </span>
            </a>
          ) : null}

          <div className="product-price-row">
            <span className="product-price">{formatPrice(price)}</span>
            {product.prixPromo != null && (
              <span className="text-soft line-through">
                {formatPrice(product.prix)}
              </span>
            )}
          </div>

          <div className="product-option-block">
            <h2 className="eyebrow !text-[var(--color-ink)]">
              {t("product.colors")}
            </h2>
            <div className="product-color-swatches" role="list">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="listitem"
                  className={`product-color-swatch${selectedColor === c ? " is-active" : ""}`}
                  style={{ background: colorToSwatch(c) }}
                  aria-label={t("product.colorName", { name: c })}
                  aria-pressed={selectedColor === c}
                  onClick={() => {
                    setColor(c);
                    const firstSize = sizes.find((s) =>
                      product.variantes.some(
                        (v) => v.couleur === c && v.taille === s && v.stock > 0,
                      ),
                    );
                    if (firstSize) setSize(firstSize);
                  }}
                  title={c}
                />
              ))}
            </div>
          </div>

          <div className="product-option-block">
            <h2 className="eyebrow !text-[var(--color-ink)]">
              {t("admin.size")}
            </h2>
            <div className="product-size-head">
              <div className="product-size-row" role="list">
                {sizes.map((s) => {
                  const available = sizeAvailable(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      role="listitem"
                      disabled={!available}
                      className={`product-size-btn${selectedSize === s ? " is-active" : ""}${!available ? " is-unavailable" : ""}`}
                      onClick={() => setSize(s)}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="product-size-guide-link text-xs underline text-soft"
                onClick={() => setSizeGuideOpen(true)}
              >
                {t("footer.sizes")}
              </button>
            </div>
          </div>

          <div className="product-option-block">
            <h2 className="eyebrow !text-[var(--color-ink)]">
              {t("product.quantity")}
            </h2>
            <div className="qty-control">
              <button
                type="button"
                className="qty-btn"
                aria-label="-"
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="qty-value">{qty}</span>
              <button
                type="button"
                className="qty-btn"
                aria-label="+"
                disabled={!selected || qty >= selected.stock}
                onClick={() =>
                  setQty((q) =>
                    selected ? Math.min(selected.stock, q + 1) : q + 1,
                  )
                }
              >
                +
              </button>
            </div>
          </div>

          <div className="product-actions">
            <Magnetic strength={0.2}>
              <button
                type="button"
                className="btn-primary btn-icon btn-liquid"
                disabled={adding || !selected || selected.stock < 1}
                onClick={() => void onAdd()}
              >
                <Icon name="bag" size={16} />
                {adding ? t("product.adding") : t("product.addToCart")}
              </button>
            </Magnetic>
            {user && (
              <button
                type="button"
                className="btn-outline btn-icon"
                onClick={() => {
                  void toggleFavoriteApi(product._id).then((res) => {
                    setUser({ ...user, favoris: res.favoris });
                    const added = res.favoris.includes(product._id);
                    setMsg(
                      added ? t("product.favAdded") : t("product.favRemoved"),
                    );
                    setOk(added);
                  });
                }}
              >
                <Icon
                  name={
                    user.favoris.includes(product._id) ? "heartFill" : "heart"
                  }
                  size={14}
                />
                {user.favoris.includes(product._id)
                  ? t("product.unfavorite")
                  : t("product.favorite")}
              </button>
            )}
          </div>
          <p className={`product-feedback${ok ? " is-ok" : ""}`}>{msg}</p>

          {selected && selected.stock < 1 ? (
            <StockAlertForm
              key={selected.sku}
              slug={product.slug}
              variantSku={selected.sku}
            />
          ) : null}

          <ul className="product-trust-notes">
            <li>
              <Icon name="truck" size={15} />
              {t("trust.shipping")}
            </li>
            <li>
              <Icon name="refresh" size={15} />
              {t("trust.returns")}
            </li>
          </ul>
        </Reveal>
      </div>

      <div className="page-shell product-extras">
        <ProductReviews key={product.slug} slug={product.slug} />
        <ProductRails slug={product.slug} productId={product._id} />
      </div>

      <div className="pdp-sticky-cta">
        <span className="pdp-sticky-cta__price">{formatPrice(price)}</span>
        <button
          type="button"
          className="btn-primary btn-icon"
          disabled={adding || !selected || selected.stock < 1}
          onClick={() => void onAdd()}
        >
          <Icon name="bag" size={16} />
          {adding ? t("product.adding") : t("product.addToCart")}
        </button>
      </div>

      <Dialog
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        title={t("footer.sizes")}
      >
        <p className="text-sm text-soft mb-4">
          {t("product.sizeGuideHint", {
            defaultValue:
              "Mesures en cm — entre deux tailles, prenez la plus grande.",
          })}
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-start py-2">{t("admin.size")}</th>
              <th className="text-start py-2">Poitrine</th>
              <th className="text-start py-2">Taille</th>
              <th className="text-start py-2">Hanche</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["XS", "80–84", "60–64", "86–90"],
              ["S", "84–88", "64–68", "90–94"],
              ["M", "88–92", "68–72", "94–98"],
              ["L", "92–96", "72–76", "98–102"],
              ["XL", "96–100", "76–80", "102–106"],
            ].map((row) => (
              <tr key={row[0]}>
                <td className="py-1.5 font-semibold">{row[0]}</td>
                <td className="py-1.5">{row[1]}</td>
                <td className="py-1.5">{row[2]}</td>
                <td className="py-1.5">{row[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Dialog>
    </article>
  );
}
