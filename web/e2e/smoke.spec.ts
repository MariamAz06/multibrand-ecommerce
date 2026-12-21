import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";

const axePath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "node_modules",
  "axe-core",
  "axe.min.js",
);

test.describe("smoke", () => {
  test("home loads in French", async ({ page }) => {
    await page.goto("/fr", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/Pour L Ameni/i);
    const main = page.locator("main");
    await expect(main).toBeVisible({ timeout: 15_000 });
  });

  test("can reach womens catalog from home", async ({ page }) => {
    await page.goto("/fr", { waitUntil: "domcontentloaded" });
    const link = page
      .getByRole("link", { name: /femme|collection|découvrir/i })
      .first();
    await expect(link).toBeVisible({ timeout: 15_000 });
    await link.click();
    await expect(page).toHaveURL(/\/fr\/femme\/vetements/);
    await expect(page.locator("main")).toBeVisible();
  });

  test("home has no critical a11y violations", async ({ page }) => {
    await page.goto("/fr", { waitUntil: "networkidle" });
    await page.addScriptTag({ content: readFileSync(axePath, "utf8") });
    const critical = await page.evaluate(async () => {
      const axe = (
        window as Window & {
          axe?: {
            run: (
              ctx: Document,
              opts?: object,
            ) => Promise<{ violations: { impact?: string }[] }>;
          };
        }
      ).axe;
      if (!axe) return [];
      const results = await axe.run(document, {
        rules: { "color-contrast": { enabled: false } },
      });
      return results.violations.filter((v) => v.impact === "critical");
    });
    expect(critical).toEqual([]);
  });
});
