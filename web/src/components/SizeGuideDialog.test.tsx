import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "../i18n";
import { SizeGuideDialog } from "./SizeGuideDialog";

afterEach(async () => {
  await act(() => i18n.changeLanguage("fr"));
});

describe("SizeGuideDialog", () => {
  it("ouvre le guide du produit et surligne la taille choisie", () => {
    render(
      <SizeGuideDialog
        open
        onClose={() => {}}
        genre="femme"
        type="vetements"
        selectedSize="M"
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Guide des tailles" });
    expect(within(dialog).getByRole("tab", { name: "Femme" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const row = within(dialog).getByText(/taille sélectionnée/).closest("tr")!;
    expect(row).toHaveClass("is-selected");
    expect(within(row).getByRole("rowheader")).toHaveTextContent(/^M/);
    expect(within(row).getByText("88–92")).toBeInTheDocument();
    expect(dialog.querySelectorAll("tr.is-selected")).toHaveLength(1);
  });

  it("change d'onglet aux flèches du clavier", () => {
    render(<SizeGuideDialog open onClose={() => {}} genre="femme" type="vetements" />);
    const femme = screen.getByRole("tab", { name: "Femme" });
    femme.focus();
    fireEvent.keyDown(femme, { key: "ArrowRight" });

    const homme = screen.getByRole("tab", { name: "Homme" });
    expect(homme).toHaveFocus();
    expect(homme).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("columnheader", { name: "Tour de poitrine" })).toBeInTheDocument();
    fireEvent.keyDown(homme, { key: "End" });
    expect(screen.getByRole("tab", { name: "Enfant" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("propose les pointures pour les chaussures", () => {
    render(<SizeGuideDialog open onClose={() => {}} genre="enfant" type="chaussures" />);
    expect(screen.getByRole("tab", { name: "Enfant" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("columnheader", { name: "Pointure EU" })).toBeInTheDocument();
  });

  it("est traduit en arabe, y compris le bouton de fermeture", async () => {
    await act(() => i18n.changeLanguage("ar"));
    const onClose = vi.fn();
    render(<SizeGuideDialog open onClose={onClose} genre="enfant" type="vetements" />);
    expect(screen.getByRole("dialog", { name: "دليل المقاسات" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "العمر" })).toBeInTheDocument();
    expect(screen.getByText("سنتان")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إغلاق دليل المقاسات" }));
    expect(onClose).toHaveBeenCalled();
  });
});
