import type { Page, Route } from "@playwright/test";
import { makeProduct, type MockProduct } from "./mockShop";

/**
 * Faux catalogue paginé par curseur : filtres multi-valeurs, facettes,
 * recherche et marques, avec la même sémantique que l'API Nest.
 */

const SOUS = ["robes", "jeans", "chemises"] as const;
const SOUS_TITRE: Record<string, string> = {
  robes: "Robe",
  jeans: "Jean",
  chemises: "Chemise",
};
const COULEURS = ["Noir", "Blanc", "Rouge"];
const TAILLES = ["S", "M", "L"];
const BRANDS = [
  { _id: "brand-zara", slug: "zara", nom: "Zara" },
  { _id: "brand-mango", slug: "mango", nom: "Mango" },
];

export function makeCatalog(count = 48): MockProduct[] {
  return Array.from({ length: count }, (_, i) => {
    const sous = SOUS[i % SOUS.length];
    const brand = i % 4 === 0 ? BRANDS[0] : BRANDS[1];
    const couleur = COULEURS[Math.floor(i / 3) % COULEURS.length];
    return makeProduct({
      _id: `cat-${i + 1}`,
      titre: `${SOUS_TITRE[sous]} ${brand.nom} ${i + 1}`,
      slug: `article-${i + 1}`,
      prix: 40_000 + i * 1_000,
      prixPromo: undefined,
      images: [`https://images.unsplash.com/photo-cat-${i}?w=1200`],
      variantes: TAILLES.map((taille) => ({
        taille,
        couleur,
        stock: taille === "M" && i % 5 === 0 ? 0 : 4,
        sku: `CAT-${i + 1}-${taille}`,
      })),
      couleurs: [couleur],
      marque: brand.nom,
      brandSlug: brand.slug,
      brandId: brand._id,
      sousCategorie: sous,
      popularite: (i * 37) % 100,
      createdAt: new Date(Date.UTC(2026, 11, 20) - i * 3_600_000).toISOString(),
    });
  });
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

const list = (value: string | null) =>
  value
    ? value
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
    : [];

function inScope(p: MockProduct, params: URLSearchParams) {
  const genre = params.get("genre");
  const type = params.get("type");
  return (!genre || p.genre === genre) && (!type || p.type === type);
}

function effectivePrice(p: MockProduct) {
  return p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prix;
}

function withoutParams(params: URLSearchParams, ...keys: string[]) {
  const copy = new URLSearchParams(params);
  for (const key of keys) copy.delete(key);
  return copy;
}

function matches(p: MockProduct, params: URLSearchParams) {
  if (!inScope(p, params)) return false;
  const sous = list(params.get("sousCategorie")).map((s) => s.toLowerCase());
  const marques = list(params.get("marque")).map((m) => m.toLowerCase());
  const tailles = list(params.get("taille"));
  const couleurs = list(params.get("couleur"));
  const prixMin = params.get("prixMin")
    ? Number(params.get("prixMin"))
    : undefined;
  const prixMax = params.get("prixMax")
    ? Number(params.get("prixMax"))
    : undefined;
  if (sous.length && !sous.includes(String(p.sousCategorie))) return false;
  if (marques.length && !marques.includes(String(p.brandSlug))) return false;
  if (prixMin !== undefined && effectivePrice(p) < prixMin) return false;
  if (prixMax !== undefined && effectivePrice(p) > prixMax) return false;
  if (params.get("promotion") === "true" && p.prixPromo === undefined)
    return false;
  if (
    tailles.length ||
    couleurs.length ||
    params.get("disponible") === "true"
  ) {
    return p.variantes.some(
      (v) =>
        v.stock > 0 &&
        (!tailles.length || tailles.includes(v.taille)) &&
        (!couleurs.length || couleurs.includes(v.couleur)),
    );
  }
  return true;
}

function sortProducts(items: MockProduct[], tri: string | null) {
  const sorted = [...items];
  if (tri === "popularite")
    sorted.sort((a, b) => Number(b.popularite) - Number(a.popularite));
  else if (tri === "prix_asc")
    sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  else if (tri === "prix_desc")
    sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  else
    sorted.sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    );
  return sorted;
}

function count<T extends string>(values: T[]) {
  const map = new Map<T, number>();
  for (const v of values) map.set(v, (map.get(v) ?? 0) + 1);
  return map;
}

function facets(products: MockProduct[], params: URLSearchParams) {
  const inStock = (p: MockProduct) => p.variantes.filter((v) => v.stock > 0);
  const forSous = products.filter((p) =>
    matches(p, withoutParams(params, "sousCategorie")),
  );
  const forMarque = products.filter((p) =>
    matches(p, withoutParams(params, "marque")),
  );
  const forTaille = products.filter((p) =>
    matches(p, withoutParams(params, "taille")),
  );
  const forCouleur = products.filter((p) =>
    matches(p, withoutParams(params, "couleur")),
  );
  const forPrix = products.filter((p) =>
    matches(p, withoutParams(params, "prixMin", "prixMax")),
  );
  const activeCouleurs = list(params.get("couleur"));
  const activeTailles = list(params.get("taille"));
  const prices = forPrix.map(effectivePrice);

  return {
    total: products.filter((p) => matches(p, params)).length,
    sousCategories: [...count(forSous.map((p) => String(p.sousCategorie)))].map(
      ([value, n]) => ({
        value,
        count: n,
        genre: forSous.find((p) => p.sousCategorie === value)!.genre,
        type: forSous.find((p) => p.sousCategorie === value)!.type,
      }),
    ),
    marques: [...count(forMarque.map((p) => String(p.brandSlug)))]
      .map(([value, n]) => ({
        value,
        label: BRANDS.find((b) => b.slug === value)!.nom,
        count: n,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    tailles: TAILLES.map((value) => ({
      value,
      count: forTaille.filter((p) =>
        inStock(p).some(
          (v) =>
            v.taille === value &&
            (!activeCouleurs.length || activeCouleurs.includes(v.couleur)),
        ),
      ).length,
    })).filter((o) => o.count > 0),
    couleurs: [
      ...count(
        forCouleur.flatMap((p) => [
          ...new Set(
            inStock(p)
              .filter(
                (v) =>
                  !activeTailles.length || activeTailles.includes(v.taille),
              )
              .map((v) => v.couleur),
          ),
        ]),
      ),
    ]
      .map(([value, n]) => ({ value, count: n }))
      .sort((a, b) => b.count - a.count),
    prixBounds: {
      min: prices.length ? Math.min(...prices) : null,
      max: prices.length ? Math.max(...prices) : null,
    },
    promoCount: products.filter((p) => {
      const copy = new URLSearchParams(params);
      copy.set("promotion", "true");
      return matches(p, copy);
    }).length,
    inStockCount: products.filter((p) => {
      const copy = new URLSearchParams(params);
      copy.set("disponible", "true");
      return matches(p, copy);
    }).length,
  };
}

export async function mockCatalogApi(
  page: Page,
  products: MockProduct[] = makeCatalog(),
) {
  const listRequests: URLSearchParams[] = [];

  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const params = url.searchParams;

    if (path === "/api/v1/auth/me") {
      return json(
        route,
        { error: { code: "UNAUTHORIZED", message: "Non connecté" } },
        401,
      );
    }
    if (path === "/api/v1/cart")
      return json(route, { items: [], sousTotal: 0, count: 0 });
    if (path === "/api/v1/brands") return json(route, BRANDS);
    if (path === "/api/v1/products/facets")
      return json(route, facets(products, params));
    if (path === "/api/v1/products/search") {
      const q = (params.get("q") ?? "").toLowerCase();
      const limit = Number(params.get("limit") ?? 20);
      const items = products
        .filter((p) => p.titre.toLowerCase().includes(q))
        .slice(0, limit);
      return json(route, { items, nextCursor: null, hasMore: false });
    }
    if (path === "/api/v1/products") {
      listRequests.push(params);
      const filtered = sortProducts(
        products.filter((p) => matches(p, params)),
        params.get("tri"),
      );
      const offset = Number(params.get("cursor") ?? 0);
      const limit = Number(params.get("limit") ?? 20);
      const items = filtered.slice(offset, offset + limit);
      const hasMore = offset + limit < filtered.length;
      return json(route, {
        items,
        nextCursor: hasMore ? String(offset + limit) : null,
        hasMore,
      });
    }
    if (path === "/api/v1/products/by-ids") {
      const ids = list(params.get("ids"));
      return json(route, {
        items: products.filter((p) => ids.includes(p._id)),
      });
    }
    const slug = path.match(/^\/api\/v1\/products\/([^/]+)(\/related)?$/);
    if (slug) {
      const product = products.find((p) => p.slug === slug[1]);
      if (!product)
        return json(
          route,
          { error: { code: "NOT_FOUND", message: path } },
          404,
        );
      return json(
        route,
        slug[2] ? { similaires: [], completerLook: [] } : product,
      );
    }
    if (path.endsWith("/reviews")) {
      return json(route, {
        summary: {
          moyenne: 0,
          total: 0,
          verifies: 0,
          distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        },
        items: [],
        nextCursor: null,
        hasMore: false,
      });
    }
    return json(route, { error: { code: "NOT_MOCKED", message: path } }, 404);
  });

  return { products, listRequests };
}
