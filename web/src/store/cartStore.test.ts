import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", () => ({
  addCartItemApi: vi.fn(),
  clearCartApi: vi.fn(),
  removeCartItemApi: vi.fn(),
  updateCartItemApi: vi.fn(),
}));

import { useCartStore } from "./cartStore";

const baseItem = {
  productId: "p1",
  variantSku: "sku-1",
  taille: "M",
  couleur: "noir",
  prix: 99_000,
  titre: "Robe",
  slug: "robe-test",
  image: null,
  genre: "femme" as const,
  type: "vetements" as const,
  marque: "PL",
};

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({
    items: [],
    drawerOpen: false,
    isSyncing: false,
  });
});

describe("useCartStore", () => {
  it("counts items by quantity", () => {
    useCartStore.setState({
      items: [
        {
          id: "1",
          ...baseItem,
          quantite: 2,
        },
        {
          id: "2",
          ...baseItem,
          variantSku: "sku-2",
          quantite: 1,
        },
      ],
    });
    expect(useCartStore.getState().count()).toBe(3);
  });

  it("computes sous-total in millimes", () => {
    useCartStore.setState({
      items: [
        { id: "1", ...baseItem, quantite: 2, prix: 50_000 },
        { id: "2", ...baseItem, quantite: 1, prix: 30_000, variantSku: "x" },
      ],
    });
    expect(useCartStore.getState().sousTotal()).toBe(130_000);
  });

  it("opens drawer on addItem optimistic path", async () => {
    await useCartStore.getState().addItem(baseItem);
    const state = useCartStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.drawerOpen).toBe(true);
    expect(state.items[0]?.quantite).toBe(1);
  });
});
