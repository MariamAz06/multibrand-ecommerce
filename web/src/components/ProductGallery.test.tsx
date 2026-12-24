import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { ProductGallery } from "./ProductGallery";

const images = [
  "https://img.test/a.jpg?w=1200",
  "https://img.test/b.jpg?w=1200",
  "https://img.test/c.jpg?w=1200",
];

const mainImage = () =>
  document.querySelector<HTMLImageElement>(".pdp-gallery__stage img")!;

function renderGallery() {
  render(<ProductGallery images={images} title="Chemise rayée" />);
}

afterEach(async () => {
  await act(() => i18n.changeLanguage("fr"));
});

describe("ProductGallery", () => {
  it("change de photo via les miniatures et annonce la position", () => {
    renderGallery();
    expect(mainImage()).toHaveAttribute("alt", "Chemise rayée — photo 1 sur 3");

    const thumb = screen.getByRole("button", {
      name: "Afficher la photo 3 sur 3",
    });
    fireEvent.click(thumb);

    expect(mainImage()).toHaveAttribute("alt", "Chemise rayée — photo 3 sur 3");
    expect(thumb).toHaveAttribute("aria-current", "true");
    expect(screen.getByText("Photo 3 sur 3")).toBeInTheDocument();
  });

  it("boucle avec les boutons précédent / suivant", () => {
    renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Photo précédente" }));
    expect(mainImage()).toHaveAttribute("alt", "Chemise rayée — photo 3 sur 3");
    fireEvent.click(screen.getByRole("button", { name: "Photo suivante" }));
    expect(mainImage()).toHaveAttribute("alt", "Chemise rayée — photo 1 sur 3");
  });

  it("se pilote aux flèches du clavier, inversées en arabe", async () => {
    renderGallery();
    const stage = screen.getByRole("button", { name: "Agrandir la photo" });
    fireEvent.keyDown(stage, { key: "ArrowRight" });
    expect(mainImage().alt).toContain("2");

    await act(() => i18n.changeLanguage("ar"));
    fireEvent.keyDown(mainImage(), { key: "ArrowLeft" });
    expect(mainImage().alt).toContain("3");
  });

  it("change de photo au glissement tactile sans déclencher le zoom", () => {
    renderGallery();
    const stage = screen.getByRole("button", { name: "Agrandir la photo" });
    fireEvent.pointerDown(stage, { pointerType: "touch", clientX: 200, clientY: 100 });
    fireEvent.pointerUp(stage, { pointerType: "touch", clientX: 100, clientY: 110 });
    fireEvent.click(stage, { detail: 1 });

    expect(mainImage()).toHaveAttribute("alt", "Chemise rayée — photo 2 sur 3");
    expect(stage).toHaveAttribute("aria-pressed", "false");
  });

  it("zoome et dézoome au clic, Échap ferme le zoom", () => {
    renderGallery();
    const stage = screen.getByRole("button", { name: "Agrandir la photo" });
    fireEvent.click(stage, { detail: 1, clientX: 10, clientY: 10 });
    expect(stage).toHaveAttribute("aria-pressed", "true");
    expect(stage).toHaveAccessibleName("Réduire la photo");

    fireEvent.keyDown(stage, { key: "Escape" });
    expect(stage).toHaveAttribute("aria-pressed", "false");
  });

  it("affiche un visuel de remplacement sans photo", () => {
    render(<ProductGallery images={[]} title="Chemise" />);
    expect(
      screen.getByRole("img", { name: "Photo du produit à venir" }),
    ).toBeInTheDocument();
  });
});
