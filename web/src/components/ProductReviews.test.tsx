import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  fetchReviews: vi.fn(),
  fetchMyReview: vi.fn(),
}));

import { fetchReviews } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import type { Review, ReviewsPage } from "../types";
import { ProductReviews } from "./ProductReviews";

const review = (id: string, note: number, verifie: boolean): Review => ({
  _id: id,
  auteur: `Client ${id}`,
  note,
  titre: null,
  commentaire: `Commentaire ${id}`,
  verifie,
  createdAt: "2026-12-01T10:00:00.000Z",
});

const page = (items: Review[]): ReviewsPage => ({
  summary: {
    moyenne: 4.2,
    total: 10,
    verifies: 7,
    distribution: { 5: 6, 4: 2, 3: 1, 2: 0, 1: 1 },
  },
  items,
  nextCursor: null,
  hasMore: false,
});

function renderReviews() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProductReviews slug="chemise" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(fetchReviews).mockReset();
  useAuthStore.setState({ user: null });
});

describe("ProductReviews", () => {
  it("affiche la répartition des notes de façon accessible", async () => {
    vi.mocked(fetchReviews).mockResolvedValue(page([review("a", 5, true)]));
    renderReviews();

    const list = await screen.findByRole("list", { name: "Répartition des notes" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent("5 étoiles : 6 avis (60 %)");
    expect(rows[4]).toHaveTextContent("1 étoiles : 1 avis (10 %)");
    expect(screen.getByText("7 achats vérifiés sur 10 avis")).toBeInTheDocument();
  });

  it("met en avant le badge « Achat vérifié » sur les avis concernés", async () => {
    vi.mocked(fetchReviews).mockResolvedValue(
      page([review("a", 5, true), review("b", 3, false)]),
    );
    renderReviews();

    const items = await screen.findAllByRole("listitem");
    const first = items.find((li) => li.textContent?.includes("Client a"))!;
    const second = items.find((li) => li.textContent?.includes("Client b"))!;
    expect(within(first).getByText("Achat vérifié")).toHaveClass("ui-badge--solid");
    expect(within(second).queryByText("Achat vérifié")).toBeNull();
  });

  it("recharge les avis triés par meilleure note", async () => {
    vi.mocked(fetchReviews).mockImplementation(async (_slug, _cursor, sort) =>
      sort === "top"
        ? page([review("top", 5, true), review("low", 1, false)])
        : page([review("low", 1, false), review("top", 5, true)]),
    );
    renderReviews();
    await screen.findByText("Commentaire low");

    fireEvent.change(screen.getByLabelText("Trier par"), {
      target: { value: "top" },
    });

    await waitFor(() =>
      expect(fetchReviews).toHaveBeenLastCalledWith("chemise", undefined, "top"),
    );
    await waitFor(() => {
      const texts = screen
        .getAllByText(/^Commentaire /)
        .map((el) => el.textContent);
      expect(texts).toEqual(["Commentaire top", "Commentaire low"]);
    });
  });
});
