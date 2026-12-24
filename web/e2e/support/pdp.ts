import { expect, type Page } from "@playwright/test";

/** Les radios taille/couleur sont visuellement masqués : on clique leur étiquette, comme un utilisateur. */
export async function pickOption(page: Page, name: string) {
  const radio = page.getByRole("radio", { name, exact: true });
  await page.locator("label").filter({ has: radio }).click();
  await expect(radio).toBeChecked();
}
