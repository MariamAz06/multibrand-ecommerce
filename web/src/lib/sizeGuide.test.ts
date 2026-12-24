import { describe, expect, it } from "vitest";
import ar from "../i18n/locales/ar.json";
import en from "../i18n/locales/en.json";
import fr from "../i18n/locales/fr.json";
import {
  SIZE_GUIDES,
  hasSizeGuide,
  matchesSizeRow,
  sizeGuideFor,
  sizeGuideTabs,
  type SizeGuideKey,
} from "./sizeGuide";

describe("guide des tailles", () => {
  it("choisit le guide selon le genre et le type", () => {
    expect(sizeGuideFor("femme", "vetements")).toBe("femme");
    expect(sizeGuideFor("enfant", "vetements")).toBe("enfant");
    expect(sizeGuideFor("homme", "chaussures")).toBe("chaussures");
    expect(sizeGuideFor("enfant", "chaussures")).toBe("chaussuresEnfant");
    expect(hasSizeGuide("accessoires")).toBe(false);
    expect(sizeGuideTabs("chaussures")).toEqual(["chaussures", "chaussuresEnfant"]);
  });

  it("surligne la ligne par taille lettre ou équivalent FR", () => {
    const table = SIZE_GUIDES.femme;
    const rowM = table.rows[2];
    expect(matchesSizeRow(table, rowM, "M")).toBe(true);
    expect(matchesSizeRow(table, rowM, "38")).toBe(true);
    expect(matchesSizeRow(table, rowM, "m")).toBe(true);
    expect(matchesSizeRow(table, rowM, "L")).toBe(false);
    expect(matchesSizeRow(table, rowM, undefined)).toBe(false);
  });

  it("a des lignes complètes et des libellés FR/EN/AR pour chaque guide", () => {
    for (const [key, table] of Object.entries(SIZE_GUIDES)) {
      for (const row of table.rows) {
        expect(row).toHaveLength(table.columns.length);
      }
      for (const locale of [fr, en, ar]) {
        expect(locale.sizeGuide.tabs[key as SizeGuideKey]).toBeTruthy();
        for (const col of table.columns) {
          expect(locale.sizeGuide.cols[col]).toBeTruthy();
        }
        for (const tip of table.tips) {
          expect(locale.sizeGuide.howTo[tip]).toBeTruthy();
        }
      }
    }
  });
});
