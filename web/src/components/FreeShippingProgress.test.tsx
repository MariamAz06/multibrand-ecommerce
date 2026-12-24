import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FreeShippingProgress } from "./FreeShippingProgress";

describe("FreeShippingProgress", () => {
  it("affiche le montant restant et la progression", () => {
    render(<FreeShippingProgress amount={150_000} />);

    expect(
      screen.getByText(/Plus que .*50,000.* pour la livraison offerte/),
    ).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", {
      name: "Progression vers la livraison offerte",
    });
    expect(bar).toHaveAttribute("aria-valuenow", "75");
  });

  it("annonce la livraison offerte une fois le seuil atteint", () => {
    render(<FreeShippingProgress amount={210_000} />);

    expect(screen.getByText("Livraison offerte débloquée")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
  });
});
