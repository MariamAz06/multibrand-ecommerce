import { describe, expect, it } from "vitest";
import { formatNumber, formatPrice, resolveLocale } from "./format";

describe("resolveLocale", () => {
  it("maps fr/en/ar to regional tags", () => {
    expect(resolveLocale("fr")).toBe("fr-TN");
    expect(resolveLocale("en")).toBe("en-TN");
    expect(resolveLocale("ar")).toBe("ar-TN");
  });

  it("falls back for unknown languages", () => {
    expect(resolveLocale("de")).toBe("fr-TN");
  });
});

describe("formatPrice", () => {
  it("formats millimes as TND", () => {
    const out = formatPrice(125_000, "fr");
    expect(out).toMatch(/125/);
    expect(out.toLowerCase()).toMatch(/tnd|dt/);
  });
});

describe("formatNumber", () => {
  it("formats integers per locale", () => {
    expect(formatNumber(1200, "en")).toBe("1,200");
  });
});
