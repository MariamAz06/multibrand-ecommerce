import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  fetchProductBySlug: vi.fn(),
  subscribeStockAlert: vi.fn(),
}));
vi.mock("../components/ProductReviews", () => ({ ProductReviews: () => null }));
vi.mock("../components/ProductRails", () => ({ ProductRails: () => null }));

import { fetchProductBySlug, subscribeStockAlert } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import type { Product } from "../types";
import ProductPage from "./ProductPage";

const product: Product = {
  _id: "p1",
  titre: "Chemise rayée",
  slug: "chemise",
  prix: 79_000,
  prixPromo: 59_000,
  images: ["https://img.test/a.jpg?w=1200", "https://img.test/b.jpg?w=1200"],
  variantes: [
    { taille: "S", couleur: "Noir", stock: 0, sku: "N-S" },
    { taille: "M", couleur: "Noir", stock: 5, sku: "N-M" },
    { taille: "L", couleur: "Noir", stock: 2, sku: "N-L" },
  ],
  couleurs: ["Noir"],
  marque: "Stradivarius",
  brandSlug: "stradivarius",
  genre: "femme",
  type: "vetements",
  description: "Chemise en viscose.",
  tags: [],
  actif: true,
} as unknown as Product;

let observerCallback: IntersectionObserverCallback | null = null;
class ControlledObserver {
  constructor(cb: IntersectionObserverCallback) {
    observerCallback = cb;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
const originalObserver = window.IntersectionObserver;

/** Simule le défilement : le bouton principal sort (ou revient dans) l'écran */
function setMainCtaVisible(visible: boolean) {
  act(() => {
    observerCallback?.(
      [{ isIntersecting: visible } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
  });
}

const addItem = vi.fn();

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/fr/femme/vetements/chemise"]}>
        <Routes>
          <Route path="/:lang/:genre/:type/:slug" element={<ProductPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.IntersectionObserver =
    ControlledObserver as unknown as typeof IntersectionObserver;
  vi.mocked(fetchProductBySlug).mockResolvedValue(product);
  vi.mocked(subscribeStockAlert).mockReset();
  addItem.mockReset().mockResolvedValue(undefined);
  useCartStore.setState({ items: [], addItem });
  useAuthStore.setState({ user: null });
});

afterEach(() => {
  window.IntersectionObserver = originalObserver;
  observerCallback = null;
});

describe("ProductPage", () => {
  it("présélectionne la première variante en stock et l'ajoute au panier", async () => {
    renderPage();
    expect(await screen.findByRole("radio", { name: "M" })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Augmenter la quantité de Chemise rayée" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter au panier" }));

    await waitFor(() =>
      expect(addItem).toHaveBeenCalledWith(
        expect.objectContaining({ variantSku: "N-M", quantite: 2, prix: 59_000 }),
      ),
    );
    expect(await screen.findByText("Ajouté au panier")).toBeInTheDocument();
  });

  it("propose directement l'alerte retour en stock sur une taille épuisée", async () => {
    vi.mocked(subscribeStockAlert).mockResolvedValue({ ok: true, alreadyInStock: false });
    renderPage();
    fireEvent.click(await screen.findByRole("radio", { name: "S (épuisé)" }));

    expect(screen.queryByRole("button", { name: "Ajouter au panier" })).toBeNull();
    const form = screen.getByRole("form", { name: "Prévenez-moi du retour en stock" });
    expect(form).toHaveTextContent("S · Noir");

    const email = within(form).getByPlaceholderText("Votre email");
    fireEvent.change(email, { target: { value: "pas-un-email" } });
    fireEvent.click(within(form).getByRole("button", { name: "Me prévenir" }));
    expect(
      await within(form).findByText("Adresse email invalide."),
    ).toBeInTheDocument();

    fireEvent.change(email, { target: { value: "amira@example.tn" } });
    fireEvent.click(within(form).getByRole("button", { name: "Me prévenir" }));
    await waitFor(() =>
      expect(subscribeStockAlert).toHaveBeenCalledWith("chemise", {
        variantSku: "N-S",
        email: "amira@example.tn",
      }),
    );
    expect(await screen.findByText(/C’est noté/)).toBeInTheDocument();
  });

  it("affiche la barre d'achat fixe quand le bouton principal sort de l'écran", async () => {
    renderPage();
    await screen.findByRole("radio", { name: "M" });
    expect(screen.queryByRole("region", { name: "Achat rapide" })).toBeNull();
    const bar = document.querySelector<HTMLElement>(".pdp-sticky-cta")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar).toHaveAttribute("inert");

    setMainCtaVisible(false);
    expect(screen.getByRole("region", { name: "Achat rapide" })).toBe(bar);
    expect(bar).not.toHaveAttribute("inert");
    fireEvent.click(within(bar).getByRole("button", { name: "Ajouter" }));
    await waitFor(() =>
      expect(addItem).toHaveBeenCalledWith(expect.objectContaining({ variantSku: "N-M" })),
    );

    setMainCtaVisible(true);
    expect(bar).toHaveAttribute("aria-hidden", "true");
  });

  it("dans la barre fixe, « M'alerter » mène au champ email sur une variante épuisée", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("radio", { name: "S (épuisé)" }));
    setMainCtaVisible(false);

    const bar = screen.getByRole("region", { name: "Achat rapide" });
    expect(within(bar).getByRole("button", { name: "Variante choisie : S · Noir. Modifier" })).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: "M’alerter" }));
    expect(screen.getByPlaceholderText("Votre email")).toHaveFocus();
  });

  it("ouvre le guide des tailles sur la taille sélectionnée", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("radio", { name: "L" }));
    const guideButton = screen.getByRole("button", { name: "Guide des tailles" });
    guideButton.focus();
    fireEvent.click(guideButton);

    const dialog = screen.getByRole("dialog", { name: "Guide des tailles" });
    const row = within(dialog).getByText(/taille sélectionnée/).closest("tr")!;
    expect(within(row).getByRole("rowheader")).toHaveTextContent(/^L/);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(guideButton).toHaveFocus();
  });
});
