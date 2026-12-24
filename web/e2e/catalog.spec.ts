import { expect, test, type Page } from "@playwright/test";
import { makeCatalog, mockCatalogApi } from "./support/mockCatalog";
import { blockExternalAssets } from "./support/mockShop";

// 90 articles : 3 pages chargées au défilement, puis « Voir plus »
const catalog = makeCatalog(90);
const cards = (page: Page) => page.locator(".catalog-grid .product-card");

async function scrollToBottom(page: Page) {
  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
}

/** Le site défile en douceur par défaut : on fige la position avant de la mesurer */
async function scrollCardIntoView(page: Page, index: number) {
  await cards(page)
    .nth(index)
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );
  return page.evaluate(() => Math.round(window.scrollY));
}

test.describe("catalogue — mobile", () => {
  test.use({
    serviceWorkers: "block",
    viewport: { width: 393, height: 851 },
    hasTouch: true,
    isMobile: true,
  });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
    await mockCatalogApi(page, catalog);
  });

  test("filtres dans un tiroir, synchronisés avec l'URL et l'historique", async ({
    page,
  }) => {
    await page.goto("/fr/femme/vetements");
    await expect(page.getByText("90 articles", { exact: true })).toBeVisible();
    await expect(cards(page)).toHaveCount(20);

    await page.getByRole("button", { name: /^Filtres/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await expect(drawer).toBeVisible();
    // Tiroir du bas sur mobile, au-dessus de la barre de navigation
    await expect
      .poll(async () => {
        const box = await drawer.boundingBox();
        return box && Math.round(box.y + box.height);
      })
      .toBe(851);

    await drawer
      .getByRole("group", { name: "Catégorie" })
      .locator("label", { hasText: "Robes" })
      .click();
    await drawer
      .getByRole("group", { name: "Taille" })
      .locator("label", { hasText: /^M\d/ })
      .click();
    await expect(
      drawer.getByRole("button", { name: "Voir 24 articles" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements$/);

    await drawer.getByRole("button", { name: "Voir 24 articles" }).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL(/\?sous=robes&taille=M$/);
    await expect(
      page.getByRole("button", { name: /^Filtres/ }),
    ).toHaveAccessibleName(/^Filtres ?, 2 filtres actifs$/);
    await expect(page.getByText("24 articles", { exact: true })).toBeVisible();
    await expect(cards(page).first()).toContainText("Robe");

    await page
      .getByRole("button", { name: "Retirer le filtre Taille M" })
      .click();
    await expect(page).toHaveURL(/\?sous=robes$/);

    await page.goBack();
    await expect(page).toHaveURL(/\?sous=robes&taille=M$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements$/);
    await expect(page.getByText("90 articles", { exact: true })).toBeVisible();
  });

  test("« Réinitialiser » vide la sélection du tiroir", async ({ page }) => {
    await page.goto("/fr/femme/vetements?marque=zara&promo=1");
    await page.getByRole("button", { name: /^Filtres/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });

    const reset = drawer.getByRole("button", { name: "Réinitialiser" });
    await expect(reset).toBeEnabled();
    await reset.click();
    await expect(reset).toBeDisabled();
    await drawer.getByRole("button", { name: "Voir 90 articles" }).click();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements$/);
  });
});

test.describe("catalogue — bureau", () => {
  test.use({ serviceWorkers: "block" });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
  });

  test("un lien partagé restaure les filtres", async ({ page }) => {
    await mockCatalogApi(page, catalog);
    await page.goto("/fr/femme/vetements?marque=zara&tri=prix_desc");

    await expect(page.getByText("23 articles", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Retirer le filtre Zara" }),
    ).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Tri" })).toHaveValue(
      "prix_desc",
    );
    await expect(cards(page).first()).toContainText("Zara 89");
  });

  test("le tiroir latéral garde ses boutons à l'écran quel que soit le nombre de filtres", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 640 });
    await mockCatalogApi(page, catalog);
    await page.goto("/fr/femme/vetements");

    await page.getByRole("button", { name: /^Filtres/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await expect(drawer).toBeVisible();
    const box = await drawer.boundingBox();
    expect(box && Math.round(box.y + box.height)).toBeLessThanOrEqual(640);

    await drawer
      .getByRole("group", { name: "Taille" })
      .locator("label", { hasText: /^M\d/ })
      .click();
    const apply = drawer.getByRole("button", { name: /^Voir \d+ articles$/ });
    await expect(apply).toBeInViewport();
    await apply.click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL(/\?taille=M$/);
  });

  test("défilement infini puis « Voir plus », position retrouvée au retour", async ({
    page,
  }) => {
    const { listRequests } = await mockCatalogApi(page, catalog);
    await page.goto("/fr/femme/vetements");
    await expect(cards(page)).toHaveCount(20);

    // Les pages s'enchaînent au défilement, puis le chargement automatique s'arrête
    await expect(async () => {
      await scrollToBottom(page);
      await expect(cards(page)).toHaveCount(60, { timeout: 1_000 });
    }).toPass();
    await scrollToBottom(page);
    const more = page.getByRole("button", { name: "Voir plus" });
    await expect(more).toBeVisible();
    await expect(page.locator(".catalog-more__progress")).toHaveText(
      "60 sur 90 articles affichés",
    );
    await page.waitForTimeout(500);
    await expect(cards(page)).toHaveCount(60);

    await more.click();
    await expect(cards(page)).toHaveCount(80);
    expect(listRequests.map((p) => [p.get("cursor"), p.get("lang")])).toEqual([
      [null, "fr"],
      ["20", "fr"],
      ["40", "fr"],
      ["60", "fr"],
    ]);

    const savedY = await scrollCardIntoView(page, 70);
    await cards(page).nth(70).locator("a").first().click();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements\/article-/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.goBack();
    await expect(cards(page)).toHaveCount(80);
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBeGreaterThan(savedY - 4);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBeLessThan(
      savedY + 4,
    );
  });

  test("après un rechargement de la fiche, le retour recharge les pages vues", async ({
    page,
  }) => {
    const { listRequests } = await mockCatalogApi(page, catalog);
    await page.goto("/fr/femme/vetements");
    await expect(cards(page)).toHaveCount(20);
    await scrollToBottom(page);
    await expect(cards(page)).not.toHaveCount(20);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(300);
    const loaded = await cards(page).count();
    const cursors = Array.from({ length: loaded / 20 }, (_, i) =>
      i ? String(i * 20) : null,
    );

    // Assez haut pour ne pas déclencher la page suivante pendant la mesure
    const savedY = await scrollCardIntoView(page, 10);
    await cards(page).nth(10).locator("a").first().click();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements\/article-/);
    await page.reload();
    listRequests.length = 0;

    await page.goBack();
    await expect(cards(page)).toHaveCount(loaded);
    expect(listRequests.map((p) => p.get("cursor"))).toEqual(cursors);
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBeGreaterThan(savedY - 4);
  });
});

test.describe("palette de recherche", () => {
  test.use({ serviceWorkers: "block" });

  test.beforeEach(async ({ page }) => {
    await blockExternalAssets(page);
    await mockCatalogApi(page, catalog);
  });

  test("résultats groupés, clavier et recherches récentes", async ({
    page,
  }) => {
    await page.goto("/fr");
    await page.locator("main").waitFor();
    await page.keyboard.press("Control+k");

    const dialog = page.getByRole("dialog", { name: "Recherche" });
    const input = dialog.getByRole("combobox");
    await expect(input).toBeFocused();
    await input.fill("robe");

    await expect(
      dialog.getByRole("group", { name: "Produits" }).getByRole("option"),
    ).toHaveCount(6);
    const categories = dialog.getByRole("group", { name: "Catégories" });
    await expect(
      categories.getByRole("option", { name: /Robes/ }),
    ).toBeVisible();

    // Page suivante : premier élément du groupe suivant
    await input.press("PageDown");
    await expect(
      categories.getByRole("option", { name: /Robes/ }),
    ).toHaveAttribute("aria-selected", "true");
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements\?sous=robes$/);
    await expect(
      page.getByRole("button", { name: "Retirer le filtre Robes" }),
    ).toBeVisible();

    await page.keyboard.press("Control+k");
    const recent = dialog.getByRole("group", { name: "Recherches récentes" });
    await expect(recent.getByRole("option", { name: "robe" })).toBeVisible();

    await input.fill("zara");
    await expect(
      dialog.getByRole("group", { name: "Marques" }).getByRole("option"),
    ).toHaveText([/Zara/]);
    await input.press("Escape");
    await expect(input).toHaveValue("");
    await input.press("Escape");
    await expect(dialog).toBeHidden();
  });
});
