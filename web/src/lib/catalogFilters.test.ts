import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  activeFilterCount,
  catalogQueryString,
  catalogSearch,
  clearCatalogFilters,
  filterTokens,
  parseCatalogSearch,
  removeToken,
  toProductFilters,
  toggleListValue,
} from "./catalogFilters";

describe("parseCatalogSearch", () => {
  it("lit listes, booléens et tri, en ignorant les valeurs invalides", () => {
    const f = parseCatalogSearch(
      new URLSearchParams(
        "sous=robes,jupes&taille=M&taille=L&marque=Zara,zara&promo=1&stock=0&tri=hack&age=3-6",
      ),
    );
    expect(f).toEqual({
      ...EMPTY_FILTERS,
      sous: ["robes", "jupes"],
      taille: ["M", "L"],
      marque: ["zara"],
      promo: true,
    });
  });

  it("n'accepte la tranche d'âge que pour les rayons enfant", () => {
    const params = new URLSearchParams("age=3-6");
    expect(parseCatalogSearch(params, { allowAge: true }).age).toBe("3-6");
    expect(parseCatalogSearch(new URLSearchParams("age=99"), { allowAge: true }).age).toBeUndefined();
  });
});

describe("catalogSearch", () => {
  it("sérialise dans un ordre stable et conserve les paramètres étrangers", () => {
    const params = catalogSearch(
      { ...EMPTY_FILTERS, tri: "prix_asc", marque: ["zara"], sous: ["robes"], stock: true },
      new URLSearchParams("utm_source=ig&tri=popularite&marque=old"),
    );
    expect(params.toString()).toBe("utm_source=ig&sous=robes&marque=zara&stock=1&tri=prix_asc");
  });

  it("fait l'aller-retour URL → filtres → URL", () => {
    const qs = "sous=robes&taille=S%2CM&couleur=Noir&promo=1&tri=popularite";
    expect(catalogSearch(parseCatalogSearch(new URLSearchParams(qs))).toString()).toBe(qs);
  });

  it("produit une chaîne vide sans filtre", () => {
    expect(catalogQueryString({})).toBe("");
    expect(catalogQueryString({ sous: ["robes"] })).toBe("?sous=robes");
  });
});

describe("compteur, jetons et réinitialisation", () => {
  const filters = {
    ...EMPTY_FILTERS,
    tri: "prix_desc" as const,
    taille: ["S", "M"],
    marque: ["zara"],
    promo: true,
  };

  it("compte chaque valeur active, sans le tri", () => {
    expect(activeFilterCount(filters)).toBe(4);
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
  });

  it("liste un jeton par filtre et sait en retirer un", () => {
    const tokens = filterTokens(filters);
    expect(tokens).toEqual([
      { facet: "taille", value: "S" },
      { facet: "taille", value: "M" },
      { facet: "marque", value: "zara" },
      { facet: "promo" },
    ]);
    expect(removeToken(filters, tokens[0]).taille).toEqual(["M"]);
    expect(removeToken(filters, tokens[3]).promo).toBe(false);
  });

  it("réinitialise les filtres en gardant le tri", () => {
    expect(clearCatalogFilters(filters)).toEqual({ ...EMPTY_FILTERS, tri: "prix_desc" });
  });

  it("coche et décoche une valeur", () => {
    const on = toggleListValue(EMPTY_FILTERS, "couleur", "Noir");
    expect(on.couleur).toEqual(["Noir"]);
    expect(toggleListValue(on, "couleur", "Noir").couleur).toEqual([]);
  });

  it("traduit en paramètres d'API", () => {
    expect(toProductFilters(filters)).toEqual({
      tri: "prix_desc",
      sousCategorie: undefined,
      taille: "S,M",
      couleur: undefined,
      marque: "zara",
      prixMin: undefined,
      prixMax: undefined,
      promotion: true,
      disponible: undefined,
      trancheAge: undefined,
    });
  });

  it("gère la fourchette de prix (inversion min/max, conversion en millimes, suppression)", () => {
    const parsed = parseCatalogSearch(new URLSearchParams("min=250&max=80"));
    expect(parsed).toMatchObject({ prixMin: 80, prixMax: 250 });
    expect(activeFilterCount(parsed)).toBe(1);
    expect(catalogSearch(parsed).toString()).toBe("min=80&max=250");
    expect(toProductFilters(parsed)).toMatchObject({
      prixMin: 80_000,
      prixMax: 250_000,
    });
    const tokens = filterTokens(parsed);
    expect(tokens).toEqual([{ facet: "prix", min: 80, max: 250 }]);
    expect(removeToken(parsed, tokens[0])).toEqual(EMPTY_FILTERS);
  });
});
