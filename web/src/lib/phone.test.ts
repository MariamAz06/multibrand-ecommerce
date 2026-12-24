import { describe, expect, it } from "vitest";
import { formatTunisianPhone, normalizeTunisianPhone } from "./phone";

describe("normalizeTunisianPhone", () => {
  it.each([
    ["20123456", "+21620123456"],
    ["+216 20 123 456", "+21620123456"],
    ["00216 98-765-432", "+21698765432"],
    ["(+216) 55.123.456", "+21655123456"],
    ["216 71 234 567", "+21671234567"],
  ])("accepte %s", (input, expected) => {
    expect(normalizeTunisianPhone(input)).toBe(expected);
  });

  it.each([
    "",
    "2012345",
    "201234567",
    "12345678",
    "01234567",
    "+216 0123 4567",
    "+33 6 12 34 56 78",
    "abcdefgh",
  ])("refuse %s", (input) => {
    expect(normalizeTunisianPhone(input)).toBeNull();
  });
});

describe("formatTunisianPhone", () => {
  it("formate un numéro valide", () => {
    expect(formatTunisianPhone("20123456")).toBe("+216 20 123 456");
    expect(formatTunisianPhone("0021698765432")).toBe("+216 98 765 432");
  });

  it("laisse une saisie invalide intacte", () => {
    expect(formatTunisianPhone("123")).toBe("123");
  });
});
