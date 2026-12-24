import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetScrollMemoryForTests } from "../lib/scrollMemory";
import { ScrollManager } from "./ScrollManager";

function Nav() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate("/femme/vetements/robe")}>
        produit
      </button>
      <button
        type="button"
        onClick={() => navigate("/femme/vetements?taille=M")}
      >
        filtre
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        retour
      </button>
    </>
  );
}

function scrollWindowTo(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

const scrollTo = vi.fn();
const originalScrollTo = window.scrollTo;

beforeEach(() => {
  resetScrollMemoryForTests();
  scrollTo.mockReset();
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: 5000,
  });
});

afterEach(() => {
  window.scrollTo = originalScrollTo;
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
});

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <ScrollManager />
      <Nav />
    </MemoryRouter>,
  );
}

describe("ScrollManager", () => {
  it("remonte en haut sur une nouvelle page et retrouve la position au retour", () => {
    renderAt("/femme/vetements");
    scrollWindowTo(1240);

    fireEvent.click(screen.getByRole("button", { name: "produit" }));
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 0,
      left: 0,
      behavior: "instant",
    });

    scrollWindowTo(300);
    fireEvent.click(screen.getByRole("button", { name: "retour" }));
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 1240,
      left: 0,
      behavior: "instant",
    });
  });

  it("ne remonte pas quand seuls les paramètres changent (filtres du catalogue)", () => {
    renderAt("/femme/vetements");
    scrollWindowTo(800);
    scrollTo.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "filtre" }));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("attend que la page ait retrouvé sa hauteur, et s'arrête si l'utilisateur défile", () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    const raf = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        frames.set(++nextFrame, cb);
        return nextFrame;
      });
    const caf = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation((id) => void frames.delete(id));
    const runFrames = () => {
      const pending = [...frames.values()];
      frames.clear();
      for (const cb of pending) cb(performance.now());
    };
    renderAt("/femme/vetements");
    scrollWindowTo(4000);
    fireEvent.click(screen.getByRole("button", { name: "produit" }));

    // La liste n'est pas encore rechargée : la page est trop courte
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 1500,
    });
    fireEvent.click(screen.getByRole("button", { name: "retour" }));
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 1500 - window.innerHeight,
      left: 0,
      behavior: "instant",
    });
    expect(frames.size).toBe(1);

    // La page grandit : l'image suivante atteint la position mémorisée
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 3000,
    });
    runFrames();
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 3000 - window.innerHeight,
      left: 0,
      behavior: "instant",
    });
    expect(frames.size).toBe(1);

    // L'utilisateur reprend la main : plus aucune correction
    window.dispatchEvent(new Event("wheel"));
    expect(frames.size).toBe(0);
    scrollTo.mockClear();
    runFrames();
    expect(scrollTo).not.toHaveBeenCalled();
    raf.mockRestore();
    caf.mockRestore();
  });
});
