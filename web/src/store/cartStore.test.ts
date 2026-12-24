import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", () => ({
  addCartItemApi: vi.fn(),
  clearCartApi: vi.fn(),
  fetchCart: vi.fn(),
  removeCartItemApi: vi.fn(),
  updateCartItemApi: vi.fn(),
}));

import {
  addCartItemApi,
  fetchCart,
  removeCartItemApi,
  updateCartItemApi,
} from "../lib/api";
import { ApiError } from "../lib/apiErrors";
import type { CartResponse } from "../types";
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

const outOfStock = () => new ApiError("Stock insuffisant", 400, "OUT_OF_STOCK");
const missingLine = () =>
  new ApiError("Article introuvable", 404, "CART_ITEM_NOT_FOUND");

function serverCart(
  lines: Array<Partial<CartResponse["items"][number]> & { _id: string }>,
): CartResponse {
  const items = lines.map((l) => ({
    ...baseItem,
    image: null,
    quantite: 1,
    stock: 10,
    lineTotal: baseItem.prix,
    ...l,
  }));
  return { items, sousTotal: 0, count: items.length };
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useCartStore.setState({
    items: [],
    drawerOpen: false,
    isSyncing: false,
    addError: null,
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

  it("rolls back an add refused by the API and exposes the error", async () => {
    vi.mocked(addCartItemApi).mockRejectedValueOnce(outOfStock());

    await expect(
      useCartStore.getState().addItem(baseItem),
    ).rejects.toBeInstanceOf(ApiError);

    const state = useCartStore.getState();
    expect(state.items).toEqual([]);
    expect(state.addError).toBeInstanceOf(ApiError);
    expect(state.drawerOpen).toBe(true);
  });

  it("keeps the optimistic item when the API is unreachable", async () => {
    vi.mocked(addCartItemApi).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );

    await useCartStore.getState().addItem(baseItem);

    const state = useCartStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.addError).toBeNull();
  });

  it("restores the previous quantity when an update is refused", async () => {
    useCartStore.setState({ items: [{ id: "1", ...baseItem, quantite: 2 }] });
    vi.mocked(updateCartItemApi).mockRejectedValueOnce(outOfStock());

    await expect(
      useCartStore.getState().updateQty("1", 3),
    ).rejects.toBeInstanceOf(ApiError);

    expect(useCartStore.getState().items[0]?.quantite).toBe(2);
  });

  it("puts back an item whose removal is refused", async () => {
    useCartStore.setState({ items: [{ id: "1", ...baseItem, quantite: 1 }] });
    vi.mocked(removeCartItemApi).mockRejectedValueOnce(
      new ApiError("x", 400, "CART_LOCKED"),
    );

    await expect(
      useCartStore.getState().removeItem("1"),
    ).rejects.toBeInstanceOf(ApiError);

    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it("replaces the local cart with the server one (translated titles, ids, stock)", async () => {
    useCartStore.setState({
      items: [{ id: "local", ...baseItem, quantite: 2 }],
    });
    vi.mocked(fetchCart).mockResolvedValueOnce(
      serverCart([{ _id: "srv-1", titre: "فستان", quantite: 2, stock: 3 }]),
    );

    await useCartStore.getState().syncWithServer();

    const [line] = useCartStore.getState().items;
    expect(addCartItemApi).not.toHaveBeenCalled();
    expect(line).toMatchObject({
      id: "srv-1",
      titre: "فستان",
      quantite: 2,
      stock: 3,
    });
  });

  it("pushes local lines the server does not know before syncing", async () => {
    useCartStore.setState({
      items: [{ id: "offline", ...baseItem, quantite: 2 }],
    });
    vi.mocked(fetchCart).mockResolvedValueOnce(serverCart([]));
    vi.mocked(addCartItemApi).mockResolvedValueOnce(
      serverCart([{ _id: "srv-1", quantite: 2 }]),
    );

    await useCartStore.getState().syncWithServer();

    expect(addCartItemApi).toHaveBeenCalledWith({
      productId: "p1",
      variantSku: "sku-1",
      quantite: 2,
    });
    expect(useCartStore.getState().items[0]?.id).toBe("srv-1");
  });

  it("keeps the local cart when the API is unreachable during sync", async () => {
    const items = [{ id: "local", ...baseItem, quantite: 1 }];
    useCartStore.setState({ items });
    vi.mocked(fetchCart).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );

    await useCartStore.getState().syncWithServer();

    expect(useCartStore.getState().items).toEqual(items);
  });

  it("does not overwrite a change made while the sync was running", async () => {
    useCartStore.setState({ items: [] });
    let resolveFetch: (cart: CartResponse) => void = () => {};
    vi.mocked(fetchCart).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    vi.mocked(addCartItemApi).mockResolvedValueOnce(
      serverCart([{ _id: "srv-new" }]),
    );

    const sync = useCartStore.getState().syncWithServer();
    await useCartStore.getState().addItem(baseItem);
    resolveFetch(serverCart([]));
    await sync;

    expect(useCartStore.getState().items.map((i) => i.id)).toEqual(["srv-new"]);
  });

  it("removes a line whose id is stale by finding it again by variant", async () => {
    useCartStore.setState({
      items: [{ id: "stale", ...baseItem, quantite: 1 }],
    });
    vi.mocked(removeCartItemApi)
      .mockRejectedValueOnce(missingLine())
      .mockResolvedValueOnce(serverCart([]));
    vi.mocked(fetchCart).mockResolvedValueOnce(serverCart([{ _id: "fresh" }]));

    await useCartStore.getState().removeItem("stale");

    expect(removeCartItemApi).toHaveBeenLastCalledWith("fresh");
    expect(useCartStore.getState().items).toEqual([]);
  });

  it("updates a line whose id is stale by finding it again by variant", async () => {
    useCartStore.setState({
      items: [{ id: "stale", ...baseItem, quantite: 1 }],
    });
    vi.mocked(updateCartItemApi)
      .mockRejectedValueOnce(missingLine())
      .mockResolvedValueOnce(serverCart([{ _id: "fresh", quantite: 2 }]));
    vi.mocked(fetchCart).mockResolvedValueOnce(serverCart([{ _id: "fresh" }]));

    await useCartStore.getState().updateQty("stale", 2);

    expect(updateCartItemApi).toHaveBeenLastCalledWith("fresh", 2);
    expect(useCartStore.getState().items[0]).toMatchObject({
      id: "fresh",
      quantite: 2,
    });
  });

  it("clears the add error when the drawer closes", () => {
    useCartStore.setState({ drawerOpen: true, addError: outOfStock() });
    useCartStore.getState().closeDrawer();
    expect(useCartStore.getState().addError).toBeNull();
  });
});
