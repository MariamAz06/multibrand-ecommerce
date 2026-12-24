import { describe, expect, it } from "vitest";
import type { ProductVariant } from "../types";
import {
  colorSoldOut,
  defaultSelection,
  sizeAfterColorChange,
  variantColors,
  variantSizes,
  variantState,
} from "./variants";

const v = (taille: string, couleur: string, stock: number): ProductVariant => ({
  taille,
  couleur,
  stock,
  sku: `${couleur}-${taille}`,
});

const variants = [
  v("S", "Noir", 0),
  v("M", "Noir", 4),
  v("L", "Noir", 0),
  v("S", "Beige", 0),
  v("M", "Beige", 0),
  v("XL", "Rouge", 2),
];

describe("variantes taille × couleur", () => {
  it("liste couleurs et tailles sans doublon, dans l'ordre", () => {
    expect(variantColors(variants)).toEqual(["Noir", "Beige", "Rouge"]);
    expect(variantSizes(variants)).toEqual(["S", "M", "L", "XL"]);
  });

  it("distingue disponible, épuisé et combinaison inexistante", () => {
    expect(variantState(variants, "Noir", "M")).toBe("available");
    expect(variantState(variants, "Noir", "S")).toBe("soldOut");
    expect(variantState(variants, "Noir", "XL")).toBe("missing");
  });

  it("repère une couleur épuisée dans toutes ses tailles", () => {
    expect(colorSoldOut(variants, "Beige")).toBe(true);
    expect(colorSoldOut(variants, "Noir")).toBe(false);
  });

  it("présélectionne la première variante en stock", () => {
    expect(defaultSelection(variants)).toEqual({ couleur: "Noir", taille: "M" });
    expect(defaultSelection([v("S", "Noir", 0)])).toEqual({
      couleur: "Noir",
      taille: "S",
    });
    expect(defaultSelection([])).toEqual({ couleur: "", taille: "" });
  });
});

describe("sizeAfterColorChange", () => {
  it("garde la taille si elle est en stock dans la nouvelle couleur", () => {
    const list = [v("M", "Noir", 4), v("M", "Rouge", 1)];
    expect(sizeAfterColorChange(list, "Rouge", "M")).toBe("M");
  });

  it("bascule sur la première taille en stock sinon", () => {
    expect(sizeAfterColorChange(variants, "Rouge", "M")).toBe("XL");
  });

  it("garde une taille épuisée existante pour proposer l'alerte", () => {
    expect(sizeAfterColorChange(variants, "Beige", "M")).toBe("M");
    expect(sizeAfterColorChange(variants, "Beige", "XL")).toBe("S");
  });
});
