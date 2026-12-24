import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ProductVariant } from "../types";
import { VariantPicker } from "./VariantPicker";

const variants: ProductVariant[] = [
  { taille: "S", couleur: "Noir", stock: 0, sku: "N-S" },
  { taille: "M", couleur: "Noir", stock: 2, sku: "N-M" },
  { taille: "L", couleur: "Beige", stock: 0, sku: "B-L" },
];

function renderPicker(props: Partial<Parameters<typeof VariantPicker>[0]> = {}) {
  const onColorChange = vi.fn();
  const onSizeChange = vi.fn();
  const onOpenSizeGuide = vi.fn();
  render(
    <VariantPicker
      variants={variants}
      color="Noir"
      size="M"
      onColorChange={onColorChange}
      onSizeChange={onSizeChange}
      onOpenSizeGuide={onOpenSizeGuide}
      {...props}
    />,
  );
  return { onColorChange, onSizeChange, onOpenSizeGuide };
}

describe("VariantPicker", () => {
  it("expose couleurs et tailles comme groupes de boutons radio", () => {
    renderPicker();
    expect(screen.getByRole("group", { name: /Couleurs/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Noir" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Beige (épuisé)" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "M" })).toBeChecked();
  });

  it("laisse choisir une taille épuisée pour proposer l'alerte", () => {
    const { onSizeChange } = renderPicker();
    const soldOut = screen.getByRole("radio", { name: "S (épuisé)" });
    expect(soldOut).toBeEnabled();
    fireEvent.click(soldOut);
    expect(onSizeChange).toHaveBeenCalledWith("S");
  });

  it("désactive une taille qui n'existe pas dans la couleur", () => {
    renderPicker();
    expect(
      screen.getByRole("radio", { name: "L (indisponible dans cette couleur)" }),
    ).toBeDisabled();
  });

  it("annonce le stock faible puis la rupture", () => {
    const { rerender } = render(
      <VariantPicker
        variants={variants}
        color="Noir"
        size="M"
        onColorChange={() => {}}
        onSizeChange={() => {}}
      />,
    );
    expect(screen.getByText("Plus que 2 articles en stock")).toBeInTheDocument();

    rerender(
      <VariantPicker
        variants={variants}
        color="Noir"
        size="S"
        onColorChange={() => {}}
        onSizeChange={() => {}}
      />,
    );
    expect(screen.getByText(/Épuisé dans cette taille/)).toBeInTheDocument();
  });

  it("ouvre le guide des tailles", () => {
    const { onOpenSizeGuide, onColorChange } = renderPicker();
    fireEvent.click(screen.getByRole("button", { name: "Guide des tailles" }));
    expect(onOpenSizeGuide).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Beige (épuisé)" }));
    expect(onColorChange).toHaveBeenCalledWith("Beige");
  });

  it("affiche « Taille unique » sans sélecteur de taille", () => {
    render(
      <VariantPicker
        variants={[{ taille: "Unique", couleur: "Noir", stock: 5, sku: "U" }]}
        color="Noir"
        size="Unique"
        onColorChange={() => {}}
        onSizeChange={() => {}}
      />,
    );
    expect(screen.getByText("Taille unique")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Unique|Taille unique/ })).toBeNull();
  });
});
