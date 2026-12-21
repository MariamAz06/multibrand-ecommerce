import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("renders children and handles click", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Acheter</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Acheter" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disables when loading", () => {
    render(<Button loading>Envoi</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });
});
