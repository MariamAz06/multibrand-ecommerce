import type { Page, Route } from "@playwright/test";

/**
 * Faux backend pour les tests e2e : catalogue d'un produit, panier en mémoire,
 * devis, commandes et alertes de stock. Aucun serveur ni base de données requis.
 */

export interface MockVariant {
  taille: string;
  couleur: string;
  stock: number;
  sku: string;
}

export interface MockProduct {
  _id: string;
  titre: string;
  slug: string;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes: MockVariant[];
  genre: string;
  type: string;
  marque: string;
  [key: string]: unknown;
}

export function makeProduct(overrides: Partial<MockProduct> = {}): MockProduct {
  return {
    _id: "prod-e2e-1",
    titre: "Chemise fluide rayée",
    slug: "stradivarius-chemise-rayee",
    prix: 79_000,
    prixPromo: 59_000,
    images: ["https://images.unsplash.com/photo-e2e?w=1200"],
    variantes: [
      { taille: "S", couleur: "Blanc", stock: 9, sku: "ST-CHR-BL-S" },
      { taille: "M", couleur: "Blanc", stock: 12, sku: "ST-CHR-BL-M" },
    ],
    couleurs: ["Blanc"],
    marque: "Stradivarius",
    brandSlug: "stradivarius",
    brandId: "brand-e2e",
    genre: "femme",
    type: "vetements",
    sousCategorie: "chemises",
    popularite: 68,
    noteMoyenne: 0,
    nbAvis: 0,
    createdAt: "2026-12-17T20:25:03.573Z",
    description: "Chemise oversize en viscose.",
    tags: ["chemise"],
    actif: true,
    ...overrides,
  };
}

export interface MockReview {
  _id: string;
  auteur: string;
  note: number;
  titre: string | null;
  commentaire: string;
  verifie: boolean;
  createdAt: string;
}

const SURCHARGES: Record<string, number> = { Tunis: 0, Sfax: 2_500 };

type CartLine = { variantSku: string; quantite: number };

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function reviewsPage(reviews: MockReview[], sort: string | null) {
  const distribution: Record<string, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of reviews) distribution[String(r.note)] += 1;
  const total = reviews.length;
  const sum = reviews.reduce((n, r) => n + r.note, 0);
  const items = [...reviews].sort((a, b) =>
    sort === "top"
      ? b.note - a.note || b.createdAt.localeCompare(a.createdAt)
      : b.createdAt.localeCompare(a.createdAt),
  );
  return {
    summary: {
      moyenne: total ? Math.round((sum / total) * 10) / 10 : 0,
      total,
      verifies: reviews.filter((r) => r.verifie).length,
      distribution,
    },
    items,
    nextCursor: null,
    hasMore: false,
  };
}

export async function mockShopApi(
  page: Page,
  options: { product?: MockProduct; reviews?: MockReview[] } = {},
) {
  const product = options.product ?? makeProduct();
  const reviews = options.reviews ?? [];
  const price = product.prixPromo ?? product.prix;
  const cart: CartLine[] = [];
  const orders: Array<Record<string, any>> = [];
  const stockAlerts: Array<Record<string, any>> = [];
  const reviewSorts: string[] = [];

  const cartResponse = () => {
    const items = cart.map((l, i) => {
      const variant = product.variantes.find((v) => v.sku === l.variantSku)!;
      return {
        _id: `line-${i + 1}`,
        productId: product._id,
        variantSku: l.variantSku,
        quantite: l.quantite,
        taille: variant.taille,
        couleur: variant.couleur,
        stock: variant.stock,
        prix: price,
        titre: product.titre,
        slug: product.slug,
        image: product.images[0] ?? null,
        genre: product.genre,
        type: product.type,
        marque: product.marque,
        lineTotal: price * l.quantite,
      };
    });
    const sousTotal = items.reduce((n, i) => n + i.lineTotal, 0);
    return { items, sousTotal, count: items.length };
  };

  const quote = (gouvernorat?: string) => {
    const sousTotal = cart.reduce((n, l) => n + price * l.quantite, 0);
    const fraisLivraison =
      sousTotal >= 200_000
        ? 0
        : 7_000 + (gouvernorat ? (SURCHARGES[gouvernorat] ?? 2_000) : 0);
    return {
      sousTotal,
      remise: 0,
      couponCode: null,
      pointsUtilises: 0,
      remiseFidelite: 0,
      fraisLivraison,
      total: sousTotal + fraisLivraison,
      pointsGagnes: 0,
      soldePoints: 0,
    };
  };

  const order = (invite: Record<string, unknown>, paiement: string) => {
    const q = quote(invite?.gouvernorat as string | undefined);
    return {
      _id: "order-e2e-1",
      numero: "PL-E2E-0001",
      invite,
      items: cart.map((l) => {
        const variant = product.variantes.find((v) => v.sku === l.variantSku)!;
        return {
          titre: product.titre,
          slug: product.slug,
          variantSku: l.variantSku,
          taille: variant.taille,
          couleur: variant.couleur,
          prix: price,
          quantite: l.quantite,
        };
      }),
      sousTotal: q.sousTotal,
      fraisLivraison: q.fraisLivraison,
      total: q.total,
      paiement,
      statut: "en_attente",
      historiqueStatuts: [],
      annulable: true,
    };
  };

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const productPath = `/api/v1/products/${product.slug}`;

    if (path === "/api/v1/auth/me") {
      return json(
        route,
        { error: { code: "UNAUTHORIZED", message: "Non connecté" } },
        401,
      );
    }
    if (path === productPath) return json(route, product);
    if (path === `${productPath}/related`) {
      return json(route, { similaires: [], completerLook: [] });
    }
    if (path === `${productPath}/reviews`) {
      const sort = url.searchParams.get("sort");
      reviewSorts.push(sort ?? "recent");
      return json(route, reviewsPage(reviews, sort));
    }
    if (path === `${productPath}/stock-alert` && method === "POST") {
      stockAlerts.push(request.postDataJSON());
      return json(route, { ok: true, alreadyInStock: false });
    }
    if (path === "/api/v1/cart/items" && method === "POST") {
      const body = request.postDataJSON() as CartLine;
      const existing = cart.find((l) => l.variantSku === body.variantSku);
      if (existing) existing.quantite += body.quantite;
      else cart.push({ variantSku: body.variantSku, quantite: body.quantite });
      return json(route, cartResponse());
    }
    if (path === "/api/v1/cart") {
      if (method === "DELETE") cart.length = 0;
      return json(route, cartResponse());
    }
    if (path === "/api/v1/orders/quote" && method === "POST") {
      const body = request.postDataJSON() as { gouvernorat?: string };
      return json(route, quote(body.gouvernorat));
    }
    if (path === "/api/v1/orders" && method === "POST") {
      const body = request.postDataJSON() as Record<string, any>;
      orders.push(body);
      return json(route, order(body.invite, body.paiement));
    }
    if (path === "/api/v1/orders/PL-E2E-0001" && method === "GET") {
      const last = orders.at(-1);
      return json(route, order(last?.invite ?? {}, last?.paiement ?? "cod"));
    }
    if (path.startsWith("/api/v1/products")) {
      return json(route, { items: [], nextCursor: null, hasMore: false });
    }
    if (path.startsWith("/api/v1/brands")) return json(route, []);
    return json(route, { error: { code: "NOT_MOCKED", message: path } }, 404);
  });

  return { product, orders, stockAlerts, reviewSorts };
}

const PHOTO_TINTS = ["#c9b8a6", "#8a9a8c", "#b08a7a", "#6f7c91"];

/**
 * Coupe les polices distantes et remplace les photos par des aplats SVG :
 * tests rapides, indépendants du réseau, mais avec de vraies <img> chargées.
 */
export async function blockExternalAssets(page: Page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) =>
    route.abort(),
  );
  await page.route(/images\.unsplash\.com/, (route) => {
    const digit = Number(
      new URL(route.request().url()).pathname.match(/\d+$/)?.[0] ?? 0,
    );
    const tint = PHOTO_TINTS[digit % PHOTO_TINTS.length];
    return route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><rect width="100%" height="100%" fill="${tint}"/><circle cx="600" cy="640" r="260" fill="#fff" fill-opacity=".35"/></svg>`,
    });
  });
}
