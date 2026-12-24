import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api";
import { ApiError } from "./apiErrors";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("conserve le statut et le code métier de l'erreur API", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              error: { code: "OUT_OF_STOCK", message: "Stock insuffisant" },
            }),
            { status: 400, statusText: "Bad Request" },
          ),
        ),
    );

    const err = await apiFetch("/api/v1/orders").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 400,
      code: "OUT_OF_STOCK",
      message: "Stock insuffisant",
    });
  });

  it("reste une ApiError sans code quand le corps n'est pas du JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("<html></html>", {
            status: 502,
            statusText: "Bad Gateway",
          }),
        ),
    );

    const err = await apiFetch("/api/v1/orders").catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 502, code: undefined });
  });
});
