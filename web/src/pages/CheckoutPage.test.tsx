import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  quoteOrder: vi.fn(),
  createOrder: vi.fn(),
  clearCartApi: vi.fn(),
}));

import { createOrder, quoteOrder } from "../lib/api";
import { ApiError } from "../lib/apiErrors";
import { calcShipping } from "../lib/shipping";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import type { Order, Quote, QuotePayload } from "../types";
import CheckoutPage from "./CheckoutPage";

const SUBTOTAL = 120_000;

function quoteFor(payload: QuotePayload): Quote {
  const fraisLivraison = calcShipping(SUBTOTAL, payload.gouvernorat);
  return {
    sousTotal: SUBTOTAL,
    remise: 0,
    couponCode: null,
    pointsUtilises: 0,
    remiseFidelite: 0,
    fraisLivraison,
    total: SUBTOTAL + fraisLivraison,
    pointsGagnes: 0,
    soldePoints: 0,
  };
}

function renderCheckout() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/fr/checkout"]}>
        <Routes>
          <Route path="/:lang/checkout" element={<CheckoutPage />} />
          <Route
            path="/:lang/commande/:numero"
            element={<p>Page de confirmation</p>}
          />
          <Route path="/:lang/panier" element={<p>Page panier</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const field = (label: RegExp) => screen.getByLabelText(label);
const nextButton = () => screen.getByRole("button", { name: "Continuer" });

async function completeContactStep() {
  fireEvent.change(field(/^Nom complet/), {
    target: { value: "Amira Ben Ali" },
  });
  fireEvent.change(field(/^Téléphone/), { target: { value: "20 123 456" } });
  fireEvent.click(nextButton());
  await screen.findByLabelText(/^Adresse/);
}

async function completeDeliveryStep(gouvernorat = "Sfax") {
  fireEvent.change(field(/^Adresse/), {
    target: { value: "12 rue de Marseille" },
  });
  fireEvent.change(field(/^Gouvernorat/), { target: { value: gouvernorat } });
  fireEvent.click(nextButton());
  await screen.findByRole("button", { name: "Confirmer la commande" });
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useAuthStore.setState({ user: null, hydrated: true });
  useCartStore.setState({
    items: [
      {
        id: "line-1",
        productId: "p1",
        variantSku: "sku-1",
        quantite: 1,
        taille: "M",
        couleur: "Noir",
        prix: SUBTOTAL,
        titre: "Robe lin",
        slug: "robe-lin",
        image: null,
        genre: "femme",
        type: "vetements",
        marque: "PL",
      },
    ],
    drawerOpen: false,
    isSyncing: false,
    addError: null,
  });
  vi.mocked(quoteOrder).mockImplementation(async (payload) =>
    quoteFor(payload),
  );
});

describe("CheckoutPage", () => {
  it("valide le téléphone tunisien en temps réel avec un message traduit", async () => {
    renderCheckout();
    const phone = field(/^Téléphone/);

    fireEvent.change(phone, { target: { value: "0612345678" } });
    fireEvent.blur(phone);

    expect(
      await screen.findByText(
        "Numéro tunisien invalide : 8 chiffres, avec ou sans +216.",
      ),
    ).toBeInTheDocument();
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAccessibleDescription(
      "Numéro tunisien invalide : 8 chiffres, avec ou sans +216.",
    );

    fireEvent.change(phone, { target: { value: "98765432" } });
    await waitFor(() => expect(phone).not.toHaveAttribute("aria-invalid"));

    fireEvent.blur(phone);
    await waitFor(() => expect(phone).toHaveValue("+216 98 765 432"));
  });

  it("exige un gouvernorat, focalise le champ et efface l'erreur dès la sélection", async () => {
    renderCheckout();
    await completeContactStep();
    expect(screen.getByText("Livraison", { selector: "legend" })).toHaveFocus();

    fireEvent.change(field(/^Adresse/), {
      target: { value: "12 rue de Marseille" },
    });
    fireEvent.click(nextButton());

    const governorate = field(/^Gouvernorat/);
    expect(
      await screen.findByText("Choisissez votre gouvernorat."),
    ).toBeInTheDocument();
    await waitFor(() => expect(governorate).toHaveFocus());

    fireEvent.change(governorate, { target: { value: "Sousse" } });
    await waitFor(() =>
      expect(
        screen.queryByText("Choisissez votre gouvernorat."),
      ).not.toBeInTheDocument(),
    );
  });

  it("met à jour les frais du récapitulatif dès le choix du gouvernorat", async () => {
    // Le devis serveur du gouvernorat ne répond pas : l'estimation locale doit s'afficher
    vi.mocked(quoteOrder).mockImplementation((payload) =>
      payload.gouvernorat
        ? new Promise<Quote>(() => {})
        : Promise.resolve(quoteFor(payload)),
    );
    renderCheckout();
    await completeContactStep();

    const shipping = screen.getByTestId("summary-shipping");
    expect(shipping).toHaveTextContent(/dès 7,000/);

    fireEvent.change(field(/^Gouvernorat/), { target: { value: "Tataouine" } });

    await waitFor(() =>
      expect(shipping).toHaveTextContent(/Tataouine.*11,000/),
    );
    expect(screen.getByTestId("summary-total")).toHaveTextContent(/131,000/);
    expect(
      screen.getByRole("progressbar", {
        name: "Progression vers la livraison offerte",
      }),
    ).toHaveAttribute("aria-valuenow", "60");
  });

  it("n'envoie qu'une seule commande malgré les clics répétés", async () => {
    let resolveOrder!: (order: Order) => void;
    vi.mocked(createOrder).mockReturnValue(
      new Promise<Order>((r) => {
        resolveOrder = r;
      }),
    );
    renderCheckout();
    await completeContactStep();
    await completeDeliveryStep();

    const submit = screen.getByRole("button", {
      name: "Confirmer la commande",
    });
    fireEvent.click(submit);
    fireEvent.click(submit);
    fireEvent.submit(submit.closest("form")!);

    await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: /Envoi…/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Retour" })).toBeDisabled();
    expect(vi.mocked(createOrder).mock.calls[0]?.[0].invite).toMatchObject({
      telephone: "+21620123456",
      gouvernorat: "Sfax",
    });

    resolveOrder({
      numero: "PL-2026-0001",
      invite: { telephone: "+21620123456" },
    } as Order);
    expect(await screen.findByText("Page de confirmation")).toBeInTheDocument();
    expect(createOrder).toHaveBeenCalledTimes(1);
  });

  it("affiche et focalise un message clair pour un code promo expiré", async () => {
    vi.mocked(createOrder).mockRejectedValue(
      new ApiError("Code promo expiré", 400, "COUPON_EXPIRED"),
    );
    renderCheckout();
    await completeContactStep();
    await completeDeliveryStep();

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmer la commande" }),
    );

    const alert = await screen.findByText("Ce code promo a expiré.");
    await waitFor(() => expect(alert.closest('[role="alert"]')).toHaveFocus());
    expect(
      screen.getByRole("button", { name: "Confirmer la commande" }),
    ).toBeEnabled();
  });

  it("propose de revenir au panier en cas de rupture de stock", async () => {
    vi.mocked(createOrder).mockRejectedValue(
      new ApiError("Stock insuffisant pour sku-1", 400, "OUT_OF_STOCK"),
    );
    renderCheckout();
    await completeContactStep();
    await completeDeliveryStep();

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmer la commande" }),
    );

    expect(
      await screen.findByText(
        "Un article n’est plus disponible dans la quantité demandée. Ajustez votre panier.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Modifier le panier" }),
    ).toHaveAttribute("href", "/fr/panier");
  });

  it("affiche l'erreur de coupon renvoyée par le devis sous le champ", async () => {
    sessionStorage.setItem("pourl_coupon", "VIEUX10");
    vi.mocked(quoteOrder).mockImplementation(async (payload) => {
      if (payload.couponCode)
        throw new ApiError("Code promo invalide", 400, "COUPON_INVALID");
      return quoteFor(payload);
    });
    renderCheckout();
    await completeContactStep();
    await completeDeliveryStep();

    const coupon = field(/^Code promo/);
    await waitFor(() =>
      expect(coupon).toHaveAccessibleDescription(
        "Ce code promo n’existe pas ou n’est plus actif.",
      ),
    );
  });

  it("passe à l'étape suivante avec Entrée au lieu de commander", async () => {
    renderCheckout();
    fireEvent.change(field(/^Nom complet/), {
      target: { value: "Amira Ben Ali" },
    });
    fireEvent.change(field(/^Téléphone/), { target: { value: "20123456" } });

    // Sans bouton submit, le navigateur ignore Entrée dans un formulaire à plusieurs champs
    const form = field(/^Nom complet/).closest("form")!;
    expect(form.querySelector('button[type="submit"]')).toBe(
      screen.getByRole("button", { name: "Continuer" }),
    );
    fireEvent.submit(form);

    expect(await screen.findByLabelText(/^Adresse/)).toBeInTheDocument();
    expect(createOrder).not.toHaveBeenCalled();
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent(
      "Livraison",
    );
  });
});
