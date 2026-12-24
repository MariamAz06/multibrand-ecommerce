import { describe, expect, it } from "vitest";
import {
  calcShipping,
  freeShippingProgress,
  SHIPPING_FREE_THRESHOLD,
} from "./shipping";

describe("calcShipping", () => {
  it("ajoute la surcharge du gouvernorat au forfait", () => {
    expect(calcShipping(100_000)).toBe(7_000);
    expect(calcShipping(100_000, "Tunis")).toBe(7_000);
    expect(calcShipping(100_000, "Sfax")).toBe(9_500);
    expect(calcShipping(100_000, "Tataouine")).toBe(11_000);
  });

  it("offre la livraison à partir de 200 TND", () => {
    expect(SHIPPING_FREE_THRESHOLD).toBe(200_000);
    expect(calcShipping(200_000, "Tataouine")).toBe(0);
    expect(calcShipping(199_999, "Tunis")).toBe(7_000);
  });
});

describe("freeShippingProgress", () => {
  it("calcule le reste et le pourcentage", () => {
    expect(freeShippingProgress(150_000)).toEqual({
      remaining: 50_000,
      percent: 75,
    });
    expect(freeShippingProgress(0)).toEqual({ remaining: 200_000, percent: 0 });
  });

  it("plafonne à 100 % une fois le seuil atteint", () => {
    expect(freeShippingProgress(260_000)).toEqual({
      remaining: 0,
      percent: 100,
    });
  });
});
