const SITE_ORIGIN =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ??
  (typeof window !== "undefined" ? window.location.origin : "https://pourl.tn");

export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export type ProductJsonLdInput = {
  name: string;
  description?: string;
  image?: string | null;
  sku?: string;
  brand?: string;
  priceMillimes: number;
  inStock: boolean;
  url: string;
};

export function productJsonLd(
  input: ProductJsonLdInput,
): Record<string, unknown> {
  const price = (input.priceMillimes / 1000).toFixed(3);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    image: input.image ? absoluteUrl(input.image) : undefined,
    sku: input.sku,
    brand: input.brand ? { "@type": "Brand", name: input.brand } : undefined,
    offers: {
      "@type": "Offer",
      url: absoluteUrl(input.url),
      priceCurrency: "TND",
      price,
      availability: input.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };
}

export type BreadcrumbItem = { name: string; path?: string };

export function breadcrumbJsonLd(
  items: BreadcrumbItem[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path ? absoluteUrl(item.path) : undefined,
    })),
  };
}
