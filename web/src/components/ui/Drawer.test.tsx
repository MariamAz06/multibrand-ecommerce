import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Drawer } from "./Drawer";

function Harness({ side = "bottom" as const }: { side?: "bottom" | "end" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Filtres"
        side={side}
        closeLabel="Fermer les filtres"
        footer={<button type="button">Appliquer</button>}
      >
        <button type="button">Option</button>
      </Drawer>
    </>
  );
}

function openDrawer(side?: "bottom" | "end") {
  render(<Harness side={side} />);
  const opener = screen.getByRole("button", { name: "Ouvrir" });
  opener.focus();
  fireEvent.click(opener);
  return { opener, dialog: screen.getByRole("dialog", { name: "Filtres" }) };
}

function swipe(el: Element, from: [number, number], to: [number, number]) {
  fireEvent.touchStart(el, {
    touches: [{ clientX: from[0], clientY: from[1] }],
  });
  fireEvent.touchEnd(el, {
    changedTouches: [{ clientX: to[0], clientY: to[1] }],
  });
}

describe("Drawer", () => {
  it("prend le focus, bloque le défilement, se ferme avec Échap et rend le focus", () => {
    const { opener, dialog } = openDrawer();

    expect(dialog).toHaveFocus();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");
    expect(
      screen.getByRole("button", { name: "Appliquer" }).closest("footer"),
    ).toHaveClass("ui-drawer__footer");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(opener).toHaveFocus();
  });

  it("garde le focus à l'intérieur avec Tab", () => {
    openDrawer();
    const close = screen.getByRole("button", { name: "Fermer les filtres" });
    const apply = screen.getByRole("button", { name: "Appliquer" });

    apply.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(apply).toHaveFocus();
  });

  it("se ferme d'un glissement vers le bas, sauf si le contenu est défilé", () => {
    const { dialog } = openDrawer();
    const body = dialog.querySelector(".ui-drawer__body")!;

    body.scrollTop = 120;
    swipe(dialog, [100, 100], [100, 260]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    body.scrollTop = 0;
    swipe(dialog, [100, 100], [110, 260]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("un tiroir latéral se ferme en glissant vers son bord", () => {
    const { dialog } = openDrawer("end");

    swipe(dialog, [200, 100], [120, 105]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    swipe(dialog, [120, 100], [240, 110]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
