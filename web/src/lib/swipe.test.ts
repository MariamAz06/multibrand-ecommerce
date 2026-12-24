import { describe, expect, it } from "vitest";
import { swipeStep, wrapIndex } from "./swipe";

describe("swipeStep", () => {
  it("avance en glissant vers la gauche en LTR", () => {
    expect(swipeStep(-80, 5, "ltr")).toBe(1);
    expect(swipeStep(80, 5, "ltr")).toBe(-1);
  });

  it("inverse le sens en RTL", () => {
    expect(swipeStep(80, 5, "rtl")).toBe(1);
    expect(swipeStep(-80, 5, "rtl")).toBe(-1);
  });

  it("ignore les gestes courts ou plutôt verticaux (défilement)", () => {
    expect(swipeStep(-20, 0, "ltr")).toBe(0);
    expect(swipeStep(-60, 90, "ltr")).toBe(0);
  });
});

describe("wrapIndex", () => {
  it("boucle aux deux extrémités", () => {
    expect(wrapIndex(3, 3)).toBe(0);
    expect(wrapIndex(-1, 3)).toBe(2);
    expect(wrapIndex(1, 0)).toBe(0);
  });
});
