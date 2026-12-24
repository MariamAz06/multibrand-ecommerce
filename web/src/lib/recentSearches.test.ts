import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_RECENT_SEARCHES,
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
} from "./recentSearches";

describe("recherches récentes", () => {
  beforeEach(() => localStorage.clear());

  it("ajoute en tête sans doublon à la casse près", () => {
    addRecentSearch("robe");
    addRecentSearch("Jean");
    expect(addRecentSearch("  ROBE ")).toEqual(["ROBE", "Jean"]);
  });

  it("ignore les recherches trop courtes et plafonne la liste", () => {
    addRecentSearch("a");
    expect(readRecentSearches()).toEqual([]);
    for (let i = 0; i < 10; i++) addRecentSearch(`terme ${i}`);
    expect(readRecentSearches()).toHaveLength(MAX_RECENT_SEARCHES);
    expect(readRecentSearches()[0]).toBe("terme 9");
  });

  it("retire une entrée ou vide tout", () => {
    addRecentSearch("robe");
    addRecentSearch("jean");
    expect(removeRecentSearch("robe")).toEqual(["jean"]);
    expect(clearRecentSearches()).toEqual([]);
    expect(readRecentSearches()).toEqual([]);
  });

  it("résiste à un stockage corrompu", () => {
    localStorage.setItem("pourl_search_recent", "{oops");
    expect(readRecentSearches()).toEqual([]);
    localStorage.setItem("pourl_search_recent", JSON.stringify(["ok", 3, ""]));
    expect(readRecentSearches()).toEqual(["ok"]);
  });
});
