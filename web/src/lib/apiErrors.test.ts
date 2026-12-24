import { describe, expect, it } from "vitest";
import i18n from "../i18n";
import ar from "../i18n/locales/ar.json";
import en from "../i18n/locales/en.json";
import fr from "../i18n/locales/fr.json";
import {
  ApiError,
  KNOWN_API_ERROR_CODES,
  apiErrorCode,
  apiErrorMessage,
  isCouponError,
} from "./apiErrors";

describe("apiErrorCode", () => {
  it("reconnaît les codes métier de l'API", () => {
    expect(apiErrorCode(new ApiError("x", 400, "OUT_OF_STOCK"))).toBe(
      "OUT_OF_STOCK",
    );
    expect(apiErrorCode(new ApiError("x", 400, "COUPON_MIN"))).toBe(
      "COUPON_MIN",
    );
  });

  it("ignore les codes inconnus et les erreurs génériques", () => {
    expect(apiErrorCode(new ApiError("x", 500, "INTERNAL_ERROR"))).toBeNull();
    expect(apiErrorCode(new Error("boom"))).toBeNull();
    expect(apiErrorCode(null)).toBeNull();
  });

  it("classe un échec réseau de fetch en NETWORK", () => {
    expect(apiErrorCode(new TypeError("Failed to fetch"))).toBe("NETWORK");
  });

  it("détecte les erreurs de coupon", () => {
    expect(isCouponError(new ApiError("x", 400, "COUPON_EXPIRED"))).toBe(true);
    expect(isCouponError(new ApiError("x", 400, "OUT_OF_STOCK"))).toBe(false);
  });
});

describe("apiErrorMessage", () => {
  it("traduit le code au lieu d'afficher le message brut du serveur", () => {
    const err = new ApiError("Code promo expiré", 400, "COUPON_EXPIRED");
    expect(apiErrorMessage(err, i18n.t, "checkout.error")).toBe(
      "Ce code promo a expiré.",
    );
    expect(apiErrorMessage(err, i18n.getFixedT("ar"), "checkout.error")).toBe(
      "انتهت صلاحية رمز الخصم.",
    );
  });

  it("utilise la clé de repli pour une erreur inconnue", () => {
    expect(apiErrorMessage(new Error("boom"), i18n.t, "checkout.error")).toBe(
      "La commande n’a pas pu être créée",
    );
  });

  it("a une traduction FR/EN/AR pour chaque code", () => {
    for (const locale of [fr, en, ar]) {
      for (const code of [...KNOWN_API_ERROR_CODES, "NETWORK"]) {
        expect(
          locale.apiErrors[code as keyof typeof locale.apiErrors],
        ).toBeTruthy();
      }
    }
  });
});
