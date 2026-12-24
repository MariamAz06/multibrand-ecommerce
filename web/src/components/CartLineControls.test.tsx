import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", () => ({
  addCartItemApi: vi.fn(),
  clearCartApi: vi.fn(),
  removeCartItemApi: vi.fn(),
  updateCartItemApi: vi.fn(),
}));

import { updateCartItemApi } from "../lib/api";
import { ApiError } from "../lib/apiErrors";
import { useCartStore } from "../store/cartStore";
import type { CartItem, CartResponse } from "../types";
import { CartLineControls } from "./CartLineControls";

const item: CartItem = {
  id: "line-1",
  productId: "p1",
  variantSku: "sku-1",
  quantite: 1,
  taille: "M",
  couleur: "Noir",
  prix: 99_000,
  titre: "Robe lin",
  slug: "robe-lin",
  image: null,
  genre: "femme",
  type: "vetements",
  marque: "PL",
};

function Line() {
  const current = useCartStore((s) => s.items[0]);
  return current ? <CartLineControls item={current} /> : null;
}

beforeEach(() => {
  vi.clearAllMocks();
  useCartStore.setState({
    items: [item],
    drawerOpen: false,
    isSyncing: false,
    addError: null,
  });
});

describe("CartLineControls", () => {
  it("bloque les boutons pendant la mise à jour", async () => {
    let resolve!: (cart: CartResponse) => void;
    vi.mocked(updateCartItemApi).mockReturnValueOnce(
      new Promise<CartResponse>((r) => {
        resolve = r;
      }),
    );
    render(<Line />);

    const plus = screen.getByRole("button", {
      name: "Augmenter la quantité de Robe lin",
    });
    fireEvent.click(plus);

    expect(plus).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Retirer Robe lin du panier" }),
    ).toBeDisabled();

    resolve({
      items: [{ ...item, _id: "line-1", quantite: 2 }],
    } as unknown as CartResponse);
    await waitFor(() => expect(plus).toBeEnabled());
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("annonce un stock insuffisant et rétablit la quantité", async () => {
    vi.mocked(updateCartItemApi).mockRejectedValueOnce(
      new ApiError("Stock insuffisant", 400, "OUT_OF_STOCK"),
    );
    render(<Line />);

    fireEvent.click(
      screen.getByRole("button", { name: "Augmenter la quantité de Robe lin" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Un article n’est plus disponible dans la quantité demandée.",
    );
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("bloque l'augmentation au stock disponible", () => {
    useCartStore.setState({ items: [{ ...item, quantite: 2, stock: 2 }] });
    render(<Line />);
    expect(
      screen.getByRole("button", { name: "Augmenter la quantité de Robe lin" }),
    ).toBeDisabled();
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("signale une quantité supérieure au stock restant", () => {
    useCartStore.setState({ items: [{ ...item, quantite: 3, stock: 1 }] });
    render(<Line />);
    expect(screen.getByRole("alert")).toHaveTextContent("Plus qu’un article en stock");
  });

  it("désactive la diminution à une seule pièce", () => {
    render(<Line />);
    expect(
      screen.getByRole("button", { name: "Diminuer la quantité de Robe lin" }),
    ).toBeDisabled();
  });
});
