import { expect, test } from "@playwright/test";
import { blockExternalAssets, mockShopApi } from "./support/mockShop";
import { pickOption } from "./support/pdp";

/**
 * Parcours invité complet : fiche produit → panier → checkout → confirmation.
 * L'API est simulée (aucun backend ni base de données requis, aucune vraie commande créée).
 */

test.describe("checkout invité", () => {
  // Le service worker intercepterait les navigations et les requêtes simulées
  test.use({ serviceWorkers: "block" });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
  });

  test("ajout au panier puis commande invité", async ({ page }) => {
    const { orders, product } = await mockShopApi(page);

    await page.goto(`/fr/femme/vetements/${product.slug}`, {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("heading", { name: product.titre }),
    ).toBeVisible({
      timeout: 15_000,
    });

    await pickOption(page, "M");
    await page.getByRole("button", { name: "Ajouter au panier" }).click();

    const drawer = page.getByRole("dialog", { name: "Panier" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(product.titre)).toBeVisible();
    await expect(
      drawer.getByText(/Plus que .*141,000.* pour la livraison offerte/),
    ).toBeVisible();
    await drawer.getByRole("link", { name: "Commander" }).click();

    await expect(page).toHaveURL(/\/fr\/checkout$/);

    // Étape 1 : la validation du téléphone est immédiate et traduite
    const phone = page.getByRole("textbox", { name: /^Téléphone/ });
    await page
      .getByRole("textbox", { name: /^Nom complet/ })
      .fill("Amira Ben Ali");
    await phone.fill("12345");
    await phone.blur();
    await expect(
      page.getByText(
        "Numéro tunisien invalide : 8 chiffres, avec ou sans +216.",
      ),
    ).toBeVisible();
    await expect(phone).toHaveAttribute("aria-invalid", "true");
    await phone.fill("20 123 456");
    await expect(phone).not.toHaveAttribute("aria-invalid", "true");
    await phone.press("Enter");

    // Étape 2 : gouvernorat obligatoire, frais recalculés dès le choix
    await expect(page.locator("legend:focus")).toHaveText("Livraison");
    await page
      .getByRole("textbox", { name: /^Adresse/ })
      .fill("12 rue de Marseille");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Choisissez votre gouvernorat.")).toBeVisible();

    await page
      .getByRole("combobox", { name: /^Gouvernorat/ })
      .selectOption("Sfax");
    await expect(page.getByText("Choisissez votre gouvernorat.")).toBeHidden();
    await expect(page.getByTestId("summary-shipping")).toContainText("Sfax");
    await expect(page.getByTestId("summary-shipping")).toContainText("9,500");
    await expect(page.getByTestId("summary-total")).toContainText("68,500");
    await page.getByRole("button", { name: "Continuer" }).click();

    // Étape 3 : un double-clic ne crée qu'une commande
    await page
      .getByRole("button", { name: "Confirmer la commande" })
      .dblclick();

    await expect(page).toHaveURL(
      /\/fr\/commande\/PL-E2E-0001\?tel=%2B21620123456$/,
    );
    await expect(
      page.getByText(/Votre commande PL-E2E-0001 est enregistrée/),
    ).toBeVisible();

    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      invite: {
        nom: "Amira Ben Ali",
        telephone: "+21620123456",
        adresse: "12 rue de Marseille",
        gouvernorat: "Sfax",
      },
      items: [
        { productId: product._id, variantSku: "ST-CHR-BL-M", quantite: 1 },
      ],
      paiement: "cod",
    });
  });
});
