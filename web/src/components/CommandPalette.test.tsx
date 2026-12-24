import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  searchProducts: vi.fn(),
  fetchBrands: vi.fn(),
  fetchFacets: vi.fn(),
}));

import { fetchBrands, fetchFacets, searchProducts } from "../lib/api";
import { openSearchPalette } from "../lib/cartEvents";
import { addRecentSearch, readRecentSearches } from "../lib/recentSearches";
import type { Brand, CatalogFacets, ProductCard } from "../types";
import { CommandPalette } from "./CommandPalette";

const robe: ProductCard = {
  _id: "p1",
  titre: "Robe Zara lin",
  slug: "robe-zara-lin",
  prix: 89_000,
  images: [],
  marque: "Zara",
  brandSlug: "zara",
  brandId: "b1",
  genre: "femme",
  type: "vetements",
  popularite: 3,
  createdAt: "2026-01-01",
};

const facets: CatalogFacets = {
  total: 40,
  sousCategories: [
    { value: "robes", genre: "femme", type: "vetements", count: 8 },
    { value: "jeans", genre: "homme", type: "vetements", count: 5 },
  ],
  marques: [],
  tailles: [],
  couleurs: [],
};

function PathProbe() {
  const location = useLocation();
  return (
    <output data-testid="path">{location.pathname + location.search}</output>
  );
}

async function renderPalette() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/fr"]}>
        <button type="button" onClick={openSearchPalette}>
          Ouvrir la recherche
        </button>
        <CommandPalette />
        <PathProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const opener = screen.getByRole("button", { name: "Ouvrir la recherche" });
  opener.focus();
  act(() => opener.click());
  return {
    input: await screen.findByRole("combobox", {
      name: "Rechercher un produit, une marque ou une catégorie",
    }),
    opener,
  };
}

const activeOption = (input: HTMLElement) => {
  const id = input.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
};

// Le dialogue est chargé à la demande : module importé d'avance pour que l'ouverture ne dépende
// pas du temps de transformation (suite complète en parallèle)
beforeAll(async () => {
  await import("./CommandPaletteDialog");
});

beforeEach(() => {
  localStorage.clear();
  vi.mocked(searchProducts)
    .mockReset()
    .mockImplementation(async (q) => ({
      items: /zar|rob/i.test(q) ? [robe] : [],
      nextCursor: null,
      hasMore: false,
    }));
  vi.mocked(fetchBrands)
    .mockReset()
    .mockResolvedValue([
      { _id: "b1", slug: "zara", nom: "Zara" },
      { _id: "b2", slug: "mango", nom: "Mango" },
    ] as Brand[]);
  vi.mocked(fetchFacets).mockReset().mockResolvedValue(facets);
});

describe("CommandPalette", () => {
  it("sans saisie, propose les recherches récentes et des raccourcis", async () => {
    addRecentSearch("robe lin");
    addRecentSearch("zara");
    const { input } = await renderPalette();

    expect(
      screen.getByRole("dialog", { name: "Recherche" }),
    ).toBeInTheDocument();
    expect(input).toHaveFocus();
    const recent = screen.getByRole("group", { name: "Recherches récentes" });
    expect(
      within(recent)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["zara", "robe lin", "Effacer l’historique"]);
    expect(screen.getByRole("group", { name: "Explorer" })).toBeInTheDocument();

    // La première option est active ; Entrée sur une récente remplit le champ
    expect(activeOption(input)).toHaveTextContent("zara");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)).toHaveTextContent("robe lin");
    expect(activeOption(input)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveValue("robe lin");
  });

  it("« Effacer l'historique » est atteignable au clavier", async () => {
    addRecentSearch("zara");
    const { input } = await renderPalette();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)).toHaveTextContent("Effacer l’historique");
    fireEvent.keyDown(input, { key: "Enter" });

    expect(
      screen.queryByRole("group", { name: "Recherches récentes" }),
    ).not.toBeInTheDocument();
    expect(readRecentSearches()).toEqual([]);
  });

  it("regroupe produits, marques et catégories, et navigue au clavier avec bouclage", async () => {
    const { input } = await renderPalette();
    fireEvent.change(input, { target: { value: "zar" } });

    const products = await screen.findByRole("group", { name: "Produits" });
    expect(
      within(products).getByRole("option", { name: /Robe Zara lin/ }),
    ).toBeInTheDocument();
    const brands = screen.getByRole("group", { name: "Marques" });
    expect(within(brands).getAllByRole("option")).toHaveLength(1);
    expect(
      screen.queryByRole("group", { name: "Catégories" }),
    ).not.toBeInTheDocument();

    expect(activeOption(input)).toHaveTextContent("Robe Zara lin");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(activeOption(input)).toHaveTextContent("Zara");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)).toHaveTextContent("Robe Zara lin");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByTestId("path")).toHaveTextContent("/fr/marques/zara");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readRecentSearches()).toEqual(["zar"]);
  });

  it("trouve les sous-catégories du catalogue et ouvre le rayon filtré", async () => {
    const { input } = await renderPalette();
    fireEvent.change(input, { target: { value: "robes" } });

    const categories = await screen.findByRole("group", { name: "Catégories" });
    const option = within(categories).getByRole("option", { name: /Robes/ });
    expect(option).toHaveTextContent("Vêtements · Femme");

    fireEvent.click(option);
    expect(screen.getByTestId("path")).toHaveTextContent(
      "/fr/femme/vetements?sous=robes",
    );
  });

  it("garde l'option active quand des résultats arrivent au-dessus", async () => {
    let resolveProducts: (
      value: Awaited<ReturnType<typeof searchProducts>>,
    ) => void = () => {};
    vi.mocked(searchProducts).mockReturnValue(
      new Promise((resolve) => (resolveProducts = resolve)),
    );
    const { input } = await renderPalette();
    fireEvent.change(input, { target: { value: "robes" } });

    await screen.findByRole("group", { name: "Catégories" });
    // Choix explicite au clavier (une seule option : la flèche reboucle dessus)
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)).toHaveTextContent("Robes");

    await act(async () =>
      resolveProducts({ items: [robe], nextCursor: null, hasMore: false }),
    );
    expect(
      await screen.findByRole("group", { name: "Produits" }),
    ).toBeInTheDocument();
    expect(activeOption(input)).toHaveTextContent(/^Robes/);
  });

  it("annonce l'absence de résultat", async () => {
    const { input } = await renderPalette();
    fireEvent.change(input, { target: { value: "xyzw" } });

    expect(
      await screen.findByText("Aucun résultat pour « xyzw »", {
        selector: "p:not([role])",
      }),
    ).toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("Échap vide d'abord le champ, puis ferme et rend le focus", async () => {
    const { input, opener } = await renderPalette();
    fireEvent.change(input, { target: { value: "zar" } });

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("s'ouvre avec Ctrl+K et « / » hors des champs de saisie", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <input aria-label="Champ" />
          <CommandPalette />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Champ" }), {
      key: "/",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "/" });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
