import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { colorLabel } from "../lib/catalogLabels";
import { Link, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Magnetic } from "../components/Magnetic";
import { PageLoader } from "../components/PageLoader";
import { ProductGallery } from "../components/ProductGallery";
import { ProductRails } from "../components/ProductRails";
import { ProductReviews } from "../components/ProductReviews";
import { ProductStickyBar } from "../components/ProductStickyBar";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { SizeGuideDialog } from "../components/SizeGuideDialog";
import { Stars } from "../components/StarRating";
import { StockAlertForm } from "../components/StockAlertForm";
import { VariantPicker } from "../components/VariantPicker";
import { Button } from "../components/ui";
import { useLocalePath } from "../hooks/useLocalePath";
import { useProduct } from "../hooks/useProducts";
import { recordRecentlyViewed } from "../hooks/useRecentlyViewed";
import { localePath } from "../i18n/routing";
import { toggleFavoriteApi } from "../lib/api";
import { apiErrorMessage } from "../lib/apiErrors";
import { emitCartAdded } from "../lib/cartEvents";
import { formatPrice, formatRating } from "../lib/format";
import { effectivePrice, isOnPromo } from "../lib/price";
import { scrollBehavior } from "../lib/motion";
import { breadcrumbJsonLd, productJsonLd } from "../lib/seo";
import { hasSizeGuide } from "../lib/sizeGuide";
import {
  ONE_SIZE,
  defaultSelection,
  findVariant,
  sizeAfterColorChange,
} from "../lib/variants";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import {
  GENRES,
  PRODUCT_TYPES,
  type Genre,
  type Product,
  type ProductType,
} from "../types";
import NotFoundPage from "./NotFoundPage";

/** Zone basse occupée par la barre d'achat et la navigation mobile */
const STICKY_ZONE = "0px 0px -140px 0px";

// Indépendants de la variante, de la quantité et de l'état d'ajout : pas de re-rendu à chaque clic
const Gallery = memo(ProductGallery);
const Reviews = memo(ProductReviews);
const Rails = memo(ProductRails);

function ProductDetail({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const lp = useLocalePath();
  const addItem = useCartStore((s) => s.addItem);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [initial] = useState(() => defaultSelection(product.variantes));
  const [color, setColor] = useState(initial.couleur);
  const [size, setSize] = useState(initial.taille);
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [ctaVisible, setCtaVisible] = useState(true);
  const purchaseRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const alertInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    recordRecentlyViewed(product._id);
  }, [product._id]);

  useEffect(() => {
    const el = purchaseRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setCtaVisible(Boolean(entry?.isIntersecting)),
      { rootMargin: STICKY_ZONE },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const selected = findVariant(product.variantes, color, size);
  const soldOut = !selected || selected.stock < 1;
  const price = effectivePrice(product);
  const images = useMemo(() => product.images.filter(Boolean), [product.images]);
  const sizeLabel = size === ONE_SIZE ? t("product.oneSize") : size;
  const variantLabel = [sizeLabel, colorLabel(t, color)].filter(Boolean).join(" · ");

  const onColorChange = (couleur: string) => {
    setColor(couleur);
    setSize(sizeAfterColorChange(product.variantes, couleur, size));
    setQty(1);
    setMsg(null);
  };

  const onSizeChange = (taille: string) => {
    setSize(taille);
    setQty(1);
    setMsg(null);
  };

  const onAdd = async () => {
    if (!selected || selected.stock < 1) return;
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
      setMsg(apiErrorMessage(e, t, "product.addError"));
      setOk(false);
    } finally {
      setAdding(false);
    }
  };

  const onNotify = () => {
    const input = alertInputRef.current;
    if (!input) return;
    input.scrollIntoView?.({ block: "center", behavior: scrollBehavior() });
    input.focus({ preventScroll: true });
  };

  const onChangeVariant = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    picker.scrollIntoView?.({ block: "center", behavior: scrollBehavior() });
    const checked = picker.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]:checked',
    );
    checked[checked.length - 1]?.focus({ preventScroll: true });
  };

  const isFavorite = user?.favoris.includes(product._id) ?? false;
  const onToggleFavorite = () => {
    if (!user) return;
    void toggleFavoriteApi(product._id).then((res) => {
      setUser({ ...user, favoris: res.favoris });
      const added = res.favoris.includes(product._id);
      setMsg(added ? t("product.favAdded") : t("product.favRemoved"));
      setOk(added);
    });
  };

  const productPath = localePath(
    i18n.language,
    `/${product.genre}/${product.type}/${product.slug}`,
  );
  const jsonLdSku = selected?.sku ?? product.variantes[0]?.sku;
  // Stable entre deux rendus : Seo ne réécrit le <head> que si le contenu change
  const seoJsonLd = useMemo(
    () => [
      productJsonLd({
        name: product.titre,
        description: product.description,
        image: images[0],
        sku: jsonLdSku,
        brand: product.marque,
        priceMillimes: price,
        inStock: product.variantes.some((v) => v.stock > 0),
        url: productPath,
      }),
      breadcrumbJsonLd([
        { name: t("brand"), path: lp("/") },
        {
          name: t(`genres.${product.genre}`),
          path: lp(`/${product.genre}/${product.type}`),
        },
        { name: product.titre, path: productPath },
      ]),
    ],
    [product, images, jsonLdSku, price, productPath, t, lp],
  );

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
          <Gallery images={images} title={product.titre} />
        </div>

        <Reveal className="product-split-body" variant="fade" delay={0.08}>
          <nav className="product-breadcrumb" aria-label={t('common.breadcrumb')}>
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
                {formatRating(product.noteMoyenne ?? 0, i18n.language)} ·{" "}
                {t("reviews.count", { count: product.nbAvis ?? 0 })}
              </span>
            </a>
          ) : null}

          <div className="product-price-row">
            <span className="product-price">{formatPrice(price)}</span>
            {isOnPromo(product) && (
              <span className="text-soft line-through">
                {formatPrice(product.prix)}
              </span>
            )}
          </div>

          <div ref={pickerRef}>
            <VariantPicker
              variants={product.variantes}
              color={color}
              size={size}
              onColorChange={onColorChange}
              onSizeChange={onSizeChange}
              onOpenSizeGuide={
                hasSizeGuide(product.type)
                  ? () => setSizeGuideOpen(true)
                  : undefined
              }
            />
          </div>

          <div ref={purchaseRef} className="product-purchase">
            {soldOut ? (
              selected ? (
                <StockAlertForm
                  key={selected.sku}
                  slug={product.slug}
                  variantSku={selected.sku}
                  variantLabel={variantLabel}
                  inputRef={alertInputRef}
                />
              ) : null
            ) : (
              <>
                <div className="product-option-block">
                  <p className="eyebrow !text-[var(--color-ink)]">
                    {t("product.quantity")}
                  </p>
                  <div className="qty-control">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label={t("cart.decrease", { title: product.titre })}
                      disabled={qty <= 1}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                    >
                      −
                    </button>
                    <span className="qty-value" aria-live="polite">
                      {qty}
                    </span>
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label={t("cart.increase", { title: product.titre })}
                      disabled={qty >= selected.stock}
                      onClick={() =>
                        setQty((q) => Math.min(selected.stock, q + 1))
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="product-actions">
                  <Magnetic strength={0.2}>
                    <Button
                      className="btn-liquid"
                      size="lg"
                      loading={adding}
                      icon={<Icon name="bag" size={16} />}
                      onClick={() => void onAdd()}
                    >
                      {adding ? t("product.adding") : t("product.addToCart")}
                    </Button>
                  </Magnetic>
                </div>
              </>
            )}
            {user ? (
              <Button
                variant="outline"
                className="product-fav-btn"
                aria-pressed={isFavorite}
                icon={<Icon name={isFavorite ? "heartFill" : "heart"} size={14} />}
                onClick={onToggleFavorite}
              >
                {isFavorite ? t("product.unfavorite") : t("product.favorite")}
              </Button>
            ) : null}
            <p
              className={`product-feedback${ok ? " is-ok" : ""}`}
              role="status"
            >
              {msg}
            </p>
          </div>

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
        <Reviews slug={product.slug} />
        <Rails slug={product.slug} productId={product._id} />
      </div>

      <ProductStickyBar
        visible={!ctaVisible}
        title={product.titre}
        image={images[0]}
        price={price}
        variantLabel={variantLabel}
        soldOut={soldOut}
        adding={adding}
        onAdd={() => void onAdd()}
        onNotify={onNotify}
        onChangeVariant={onChangeVariant}
      />

      {hasSizeGuide(product.type) ? (
        <SizeGuideDialog
          open={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          genre={product.genre}
          type={product.type}
          selectedSize={size}
        />
      ) : null}
    </article>
  );
}

export default function ProductPage() {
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

  return <ProductDetail key={product.slug} product={product} />;
}
