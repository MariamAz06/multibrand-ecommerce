import { describe, expect, it } from "vitest";
import { bestMatchScore, matchScore, normalizeText } from "./searchText";

describe("normalizeText", () => {
  it("ignore casse, accents et ponctuation", () => {
    expect(normalizeText("  Vêtements — Été ")).toBe("vetements ete");
  });

  it("unifie les formes arabes", () => {
    expect(normalizeText("أحذية نسائية")).toBe(normalizeText("احذيه نسائيه"));
    expect(normalizeText("مَلابِس")).toBe("ملابس");
  });
});

describe("matchScore", () => {
  it("classe début de libellé > début de mot > milieu de mot", () => {
    expect(matchScore("Chaussures femme", "chaus")).toBe(3);
    expect(matchScore("Femme — Chaussures", "chaus")).toBe(2);
    expect(matchScore("Femme vêtements", "vet fem")).toBe(2);
    expect(matchScore("Polo classic", "lo cl")).toBe(1);
    expect(matchScore("Polo classic", "robe")).toBe(0);
    expect(matchScore("Polo", "  ")).toBe(0);
  });

  it("garde le meilleur score parmi plusieurs libellés", () => {
    expect(bestMatchScore(["Women shoes", "femme-chaussures"], "chau")).toBe(2);
  });
});
