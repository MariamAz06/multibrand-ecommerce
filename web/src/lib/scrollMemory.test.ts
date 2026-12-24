import { beforeEach, describe, expect, it } from "vitest";
import {
  recallEntry,
  rememberEntry,
  resetScrollMemoryForTests,
} from "./scrollMemory";

describe("scrollMemory", () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetScrollMemoryForTests();
  });

  it("fusionne les informations d'une même entrée", () => {
    rememberEntry("a", { y: 800 });
    rememberEntry("a", { pages: 3 });
    expect(recallEntry("a")).toEqual({ y: 800, pages: 3 });
  });

  it("survit à un rechargement via sessionStorage", () => {
    rememberEntry("a", { y: 120 });
    resetScrollMemoryForTests();
    expect(recallEntry("a")).toEqual({ y: 120 });
  });

  it("n'écrit pas tout de suite quand on le demande", () => {
    rememberEntry("a", { y: 50 }, { persist: false });
    resetScrollMemoryForTests();
    expect(recallEntry("a")).toBeUndefined();
  });

  it("évince les entrées les plus anciennes", () => {
    for (let i = 0; i < 45; i++) rememberEntry(`k${i}`, { y: i });
    expect(recallEntry("k0")).toBeUndefined();
    expect(recallEntry("k44")).toEqual({ y: 44 });
  });
});
