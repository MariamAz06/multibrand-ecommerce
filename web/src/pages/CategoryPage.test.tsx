import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  fetchProducts: vi.fn(),
  fetchFacets: vi.fn(),
}));

import { fetchFacets, fetchProducts } from "../lib/api";
import { rememberEntry, resetScrollMemoryForTests } from "../lib/scrollMemory";
import type { CatalogFacets, ProductCard, ProductFilters } from "../types";
import CategoryPage from "./CategoryPage";

function card(id: string, titre: string): ProductCard {
  return {
    _id: id,
    titre,
    slug: id,
    prix: 49_000,
    images: [],
    marque: "Zara",
    brandSlug: "zara",
    brandId: "b1",
    genre: "femme",
    type: "vetements",
    sousCategorie: "robes",
    popularite: 1,
    createdAt: "2026-01-01",
  };
}

function facetsFor(filters: ProductFilters): CatalogFacets {
  return {
    total: filters.sousCategorie ? 3 : filters.taille ? 12 : 40,
    sousCategories: [
      { value: "robes", genre: "femme", type: "vetements", count: 8 },
      { value: "jeans", genre: "femme", type: "vetements", count: 5 },
    ],
    marques: [{ value: "zara", label: "Zara", count: 10 }],
    tailles: [
      { value: "M", count: 12 },
      { value: "L", count: 6 },
    ],
    couleurs: [{ value: "Noir", count: 9 }],
  };
}

function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="search">{location.search}</output>
      <button type="button" onClick={() => navigate(-1)}>
        Précédent (test)
      </button>
    </>
  );
}

function renderCatalog(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="/:lang/:genre/:type"
            element={
              <>
                <CategoryPage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const search = () => screen.getByTestId("search").textContent;

beforeEach(() => {
  sessionStorage.clear();
  resetScrollMemoryForTests();
  vi.mocked(fetchFacets)
    .mockReset()
    .mockImplementation(async (f = {}) => facetsFor(f));
  vi.mocked(fetchProducts)
    .mockReset()
    .mockImplementation(async (f = {}) => {
      if (f.couleur === "Rose")
        return { items: [], nextCursor: null, hasMore: false };
      if (f.cursor === "c1") {
        return {
          items: [card("p3", "Robe midi")],
          nextCursor: null,
          hasMore: false,
        };
      }
      return {
        items: [card("p1", "Robe lin"), card("p2", "Robe satin")],
        nextCursor: "c1",
        hasMore: true,
      };
    });
});

describe("CategoryPage", () => {
  it("lit les filtres dans l'URL et affiche le compteur de filtres actifs", async () => {
    renderCatalog("/fr/femme/vetements?taille=M&tri=prix_asc");

    expect(await screen.findByText("Robe lin")).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        genre: "femme",
        type: "vetements",
        taille: "M",
        tri: "prix_asc",
      }),
    );
    expect(await screen.findByText("12 articles")).toBeInTheDocument();
    const filtersButton = screen.getByRole("button", { name: /^Filtres/ });
    expect(filtersButton).toHaveAccessibleName("Filtres, 1 filtre actif");
    expect(screen.getByRole("combobox", { name: "Tri" })).toHaveValue(
      "prix_asc",
    );
    expect(
      screen.getByRole("button", { name: "Retirer le filtre Taille M" }),
    ).toBeInTheDocument();
  });

  it("applique le brouillon du tiroir en une seule entrée d'historique", async () => {
    renderCatalog("/fr/femme/vetements?taille=M");
    fireEvent.click(await screen.findByRole("button", { name: /^Filtres/ }));

    const drawer = screen.getByRole("dialog", { name: "Filtres" });
    fireEvent.click(
      await within(drawer).findByRole("checkbox", { name: /^Robes/ }),
    );
    fireEvent.click(within(drawer).getByRole("checkbox", { name: /^Noir/ }));
    // Rien n'est appliqué tant que le tiroir n'est pas validé
    expect(search()).toBe("?taille=M");

    fireEvent.click(
      await within(drawer).findByRole("button", { name: "Voir 3 articles" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(search()).toBe("?sous=robes&taille=M&couleur=Noir");
    expect(
      screen.getByRole("button", { name: /^Filtres/ }),
    ).toHaveAccessibleName("Filtres, 3 filtres actifs");

    fireEvent.click(screen.getByRole("button", { name: "Précédent (test)" }));
    expect(search()).toBe("?taille=M");
    expect(
      screen.queryByRole("button", { name: "Retirer le filtre Robes" }),
    ).not.toBeInTheDocument();
  });

  it("« Réinitialiser » vide le brouillon sans toucher à l'URL, et repart des filtres appliqués à la réouverture", async () => {
    renderCatalog("/fr/femme/vetements?taille=M&tri=popularite");
    fireEvent.click(await screen.findByRole("button", { name: /^Filtres/ }));

    const drawer = screen.getByRole("dialog", { name: "Filtres" });
    const reset = within(drawer).getByRole("button", { name: "Réinitialiser" });
    expect(
      await within(drawer).findByRole("checkbox", { name: /^M/ }),
    ).toBeChecked();
    fireEvent.click(reset);

    expect(
      within(drawer).getByRole("checkbox", { name: /^M/ }),
    ).not.toBeChecked();
    expect(reset).toBeDisabled();
    expect(search()).toBe("?taille=M&tri=popularite");

    fireEvent.click(
      within(drawer).getByRole("button", { name: "Fermer les filtres" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /^Filtres/ }));
    expect(
      within(screen.getByRole("dialog", { name: "Filtres" })).getByRole(
        "checkbox",
        { name: /^M/ },
      ),
    ).toBeChecked();
  });

  it("retirer une puce déplace le focus vers la voisine, puis vers le bouton Filtres", async () => {
    renderCatalog("/fr/femme/vetements?taille=M,L");

    fireEvent.click(
      await screen.findByRole("button", { name: "Retirer le filtre Taille M" }),
    );
    expect(search()).toBe("?taille=L");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Retirer le filtre Taille L" }),
      ).toHaveFocus(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Retirer le filtre Taille L" }),
    );
    expect(search()).toBe("");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Filtres/ })).toHaveFocus(),
    );
  });

  it("propose des pistes quand les filtres ne donnent rien", async () => {
    renderCatalog("/fr/femme/vetements?couleur=Rose");

    expect(
      await screen.findByText("Aucun article ne correspond à ces filtres"),
    ).toBeInTheDocument();
    const relax = screen.getByRole("list", { name: "Retirer un filtre" });
    expect(
      within(relax).getByRole("button", { name: "Retirer le filtre Rose" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Chaussures · Femme" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Accessoires · Femme" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Populaires · Femme" }),
    ).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledWith(
      expect.objectContaining({ genre: "femme", tri: "popularite" }),
    );

    fireEvent.click(
      within(relax).getByRole("button", { name: "Retirer le filtre Rose" }),
    );
    expect(search()).toBe("");
  });

  it("charge la page suivante avec le curseur de l'API", async () => {
    renderCatalog("/fr/femme/vetements");

    fireEvent.click(await screen.findByRole("button", { name: "Voir plus" }));

    expect(await screen.findByText("Robe midi")).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: "c1" }),
    );
    expect(
      screen.queryByRole("button", { name: "Voir plus" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Vous avez tout vu : 3 articles"),
    ).toBeInTheDocument();
  });

  it("au retour arrière, recharge autant de pages qu'avant le départ", async () => {
    // MemoryRouter démarre sur une navigation POP avec la clé « default »
    rememberEntry("default", { pages: 2 });
    renderCatalog("/fr/femme/vetements");

    expect(await screen.findByText("Robe midi")).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: "c1" }),
    );
  });

  it("garde les filtres utilisables à partir des produits chargés si /facets échoue", async () => {
    vi.mocked(fetchFacets).mockRejectedValue(new Error("404"));
    renderCatalog("/fr/femme/vetements");

    expect(await screen.findByText("Robe lin")).toBeInTheDocument();
    expect(await screen.findByText("2 articles")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Filtres/ }));
    const drawer = screen.getByRole("dialog", { name: "Filtres" });
    expect(
      within(drawer).getByRole("checkbox", { name: /^Robes/ }),
    ).toBeInTheDocument();
    fireEvent.change(within(drawer).getByLabelText(/^Max/), {
      target: { value: "120" },
    });
    fireEvent.click(within(drawer).getByRole("button", { name: "Appliquer" }));

    expect(search()).toBe("?max=120");
    expect(fetchProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ prixMax: 120_000 }),
    );
  });
});
