import { describe, expect, it } from "vitest";
import ar from "../i18n/locales/ar.json";
import en from "../i18n/locales/en.json";
import fr from "../i18n/locales/fr.json";
import { checkoutSchema, type CheckoutValues } from "./schemas";

const valid: CheckoutValues = {
  nom: "Amira Ben Ali",
  telephone: "+216 20 123 456",
  email: "",
  adresse: "12 rue de Marseille",
  gouvernorat: "Sfax",
  notes: "",
  couponCode: "",
  paiement: "cod",
};

/** Premier message d'erreur par champ, comme le résolveur react-hook-form */
function firstErrors(values: CheckoutValues): Record<string, string> {
  const result = checkoutSchema.safeParse(values);
  if (result.success) return {};
  const out: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    out[key] ??= issue.message;
  }
  return out;
}

describe("checkoutSchema", () => {
  it("accepte une commande invitée valide", () => {
    expect(firstErrors(valid)).toEqual({});
  });

  it("exige un téléphone", () => {
    expect(firstErrors({ ...valid, telephone: "  " })).toEqual({
      telephone: "validation.phoneRequired",
    });
  });

  it.each(["0612345678", "2012345", "+33 6 12 34 56 78"])(
    "refuse le numéro non tunisien %s",
    (telephone) => {
      expect(firstErrors({ ...valid, telephone })).toEqual({
        telephone: "validation.phoneInvalid",
      });
    },
  );

  it.each(["", "Paris"])(
    "exige un gouvernorat de la liste (%s)",
    (gouvernorat) => {
      expect(firstErrors({ ...valid, gouvernorat })).toEqual({
        gouvernorat: "validation.governorateRequired",
      });
    },
  );

  it("valide l'email seulement s'il est renseigné", () => {
    expect(firstErrors({ ...valid, email: "amira@example.tn" })).toEqual({});
    expect(firstErrors({ ...valid, email: "amira@" })).toEqual({
      email: "validation.emailInvalid",
    });
  });

  it("signale nom et adresse trop courts", () => {
    expect(firstErrors({ ...valid, nom: "A", adresse: "rue" })).toEqual({
      nom: "validation.nameRequired",
      adresse: "validation.addressMin",
    });
  });

  it("a une traduction FR/EN/AR pour chaque message", () => {
    const keys = [
      "nameRequired",
      "phoneRequired",
      "phoneInvalid",
      "emailInvalid",
      "addressMin",
      "governorateRequired",
    ];
    for (const locale of [fr, en, ar]) {
      for (const key of keys) {
        expect(
          locale.validation[key as keyof typeof locale.validation],
        ).toBeTruthy();
      }
    }
  });
});
