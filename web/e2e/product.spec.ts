import { expect, test, type Page } from "@playwright/test";
import {
  blockExternalAssets,
  makeProduct,
  mockShopApi,
  type MockReview,
} from "./support/mockShop";
import { pickOption } from "./support/pdp";

const product = makeProduct({
  images: [
    "https://images.unsplash.com/photo-e2e-1?w=1200",
    "https://images.unsplash.com/photo-e2e-2?w=1200",
    "https://images.unsplash.com/photo-e2e-3?w=1200",
  ],
  variantes: [
    { taille: "S", couleur: "Noir", stock: 0, sku: "NO-S" },
    { taille: "M", couleur: "Noir", stock: 5, sku: "NO-M" },
    { taille: "L", couleur: "Noir", stock: 2, sku: "NO-L" },
    { taille: "M", couleur: "Beige", stock: 0, sku: "BE-M" },
  ],
  couleurs: ["Noir", "Beige"],
});

const reviews: MockReview[] = [
  {
    _id: "r1",
    auteur: "Sana B.",
    note: 2,
    titre: null,
    commentaire: "Taille petit.",
    verifie: false,
    createdAt: "2026-12-20T10:00:00Z",
  },
  {
    _id: "r2",
    auteur: "Amira K.",
    note: 5,
    titre: "Parfaite",
    commentaire: "Tissu superbe.",
    verifie: true,
    createdAt: "2026-12-10T10:00:00Z",
  },
  {
    _id: "r3",
    auteur: "Ines T.",
    note: 4,
    titre: null,
    commentaire: "Jolie coupe.",
    verifie: true,
    createdAt: "2026-12-15T10:00:00Z",
  },
];

const mainImage = (page: Page) =>
  page.locator(".pdp-gallery__stage").locator("img, [role=img]");

async function openProduct(page: Page, lang = "fr") {
  const api = await mockShopApi(page, { product, reviews });
  await page.goto(`/${lang}/femme/vetements/${product.slug}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByRole("heading", { name: product.titre })).toBeVisible({
    timeout: 15_000,
  });
  return api;
}

test.describe("fiche produit", () => {
  test.use({ serviceWorkers: "block" });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
  });

  test("galerie, variante épuisée avec alerte, guide des tailles et avis", async ({
    page,
  }) => {
    const { stockAlerts, reviewSorts } = await openProduct(page);

    // Galerie : miniatures puis flèches du clavier
    await page
      .getByRole("button", { name: "Afficher la photo 2 sur 3" })
      .click();
    await expect(mainImage(page)).toHaveAccessibleName(/photo 2 sur 3/);
    await page
      .getByRole("button", { name: "Agrandir la photo" })
      .press("ArrowRight");
    await expect(mainImage(page)).toHaveAccessibleName(/photo 3 sur 3/);

    // Variantes : la première taille en stock est présélectionnée
    await expect(
      page.getByRole("radio", { name: "M", exact: true }),
    ).toBeChecked();
    await expect(page.getByText("Plus que 2 articles en stock")).toBeHidden();
    await pickOption(page, "L");
    await expect(page.getByText("Plus que 2 articles en stock")).toBeVisible();

    // Une taille épuisée reste sélectionnable et propose l'alerte à la place de l'ajout
    await pickOption(page, "S (épuisé)");
    await expect(
      page.getByRole("button", { name: "Ajouter au panier" }),
    ).toHaveCount(0);
    const alert = page.getByRole("form", {
      name: "Prévenez-moi du retour en stock",
    });
    await expect(alert).toContainText("S · Noir");
    await alert.getByPlaceholder("Votre email").fill("amira@example.tn");
    await alert.getByRole("button", { name: "Me prévenir" }).click();
    await expect(page.getByText(/C’est noté/)).toBeVisible();
    expect(stockAlerts[0]).toMatchObject({
      variantSku: "NO-S",
      email: "amira@example.tn",
    });

    // Guide des tailles en modale, taille courante surlignée, Échap rend le focus
    const guideButton = page.getByRole("button", {
      name: "Guide des tailles",
      exact: true,
    });
    await guideButton.click();
    const dialog = page.getByRole("dialog", { name: "Guide des tailles" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("tr.is-selected th")).toHaveText(/^S/);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(guideButton).toBeFocused();

    // Avis : badge « Achat vérifié » et tri par meilleure note
    const list = page.locator("ul.reviews-list");
    await expect(list.locator(".reviews-item").first()).toContainText(
      "Taille petit.",
    );
    await expect(list.getByText("Achat vérifié")).toHaveCount(2);
    await page.getByLabel("Trier par").selectOption("top");
    await expect(list.locator(".reviews-item").first()).toContainText(
      "Tissu superbe.",
    );
    expect(reviewSorts).toContain("top");
  });
});

test.describe("fiche produit mobile", () => {
  test.use({
    serviceWorkers: "block",
    viewport: { width: 393, height: 851 },
    hasTouch: true,
    isMobile: true,
  });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
  });

  test("swipe dans la galerie et ajout depuis la barre fixe", async ({
    page,
  }) => {
    await openProduct(page);

    // Glissement tactile réel (événements touch du navigateur)
    const box = (await page.locator(".pdp-gallery__stage").boundingBox())!;
    const y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width * 0.8, y }],
    });
    for (const ratio of [0.6, 0.4, 0.2]) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: box.x + box.width * ratio, y }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(mainImage(page)).toHaveAccessibleName(/photo 2 sur 3/);
    await expect(
      page.getByRole("button", { name: "Agrandir la photo" }),
    ).toHaveAttribute("aria-pressed", "false");

    // Le bouton principal est sous la ligne de flottaison : la barre fixe est proposée
    const bar = page.getByRole("region", { name: "Achat rapide" });
    await expect(bar).toBeVisible();
    await expect(bar).toContainText("M · Noir");
    await bar.getByRole("button", { name: "Ajouter", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Panier" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(product.titre)).toBeVisible();
  });

  test("en arabe : barre fixe, alerte et guide des tailles en RTL", async ({
    page,
  }) => {
    await openProduct(page, "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

    const bar = page.getByRole("region", { name: "شراء سريع" });
    await expect(bar).toBeVisible();
    await pickOption(page, "S (نفد)");
    // Remonter en haut de page fait sortir le bloc d'achat de l'écran : la barre revient
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(bar).toContainText("S · أسود");
    await bar.getByRole("button", { name: "نبّهني" }).click();
    await expect(
      page
        .getByRole("form", { name: "أبلغني عند توفره من جديد" })
        .getByRole("textbox"),
    ).toBeFocused();
    await expect(bar).toBeHidden();

    await page.getByRole("button", { name: "دليل المقاسات" }).click();
    const dialog = page.getByRole("dialog", { name: "دليل المقاسات" });
    await expect(dialog.getByRole("tab", { name: "نساء" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      dialog.getByRole("columnheader", { name: "محيط الصدر" }),
    ).toBeVisible();
  });
});
