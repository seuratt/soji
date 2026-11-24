import { describe, expect, it } from "vitest";
import { HELP_ARTICLES, helpArticle, searchHelp } from "./help-articles";

const first = (locale: "pt" | "en" | "es", q: string) => searchHelp(locale, q)[0]?.slug;

describe("help centre (APP-144)", () => {
  it("answers the four reference questions in every language", () => {
    expect([first("pt", "esqueci a password"), first("en", "forgot password"), first("es", "olvidé contraseña")]).toEqual(["sign-in", "sign-in", "sign-in"]);
    expect([first("pt", "fatura do cartão"), first("en", "invoice card"), first("es", "factura tarjeta")]).toEqual(["payments", "payments", "payments"]);
    expect([first("pt", "market match atrasado"), first("en", "market match late"), first("es", "market match retraso")]).toEqual(["market-match", "market-match", "market-match"]);
    expect([first("pt", "apagar conta"), first("en", "export data"), first("es", "eliminar cuenta")]).toEqual(["your-data", "your-data", "your-data"]);
  });

  it("ignores accents and case, says when nothing matches, and keeps App-only articles off the public channel", () => {
    expect(first("pt", "FATURA")).toBe("payments");
    expect(first("es", "contrasena")).toBe("sign-in");
    expect(searchHelp("pt", "xyzzy inexistente")).toEqual([]);
    expect(searchHelp("en", "").length).toBe(HELP_ARTICLES.length);
    expect(searchHelp("en", "market match", { publicOnly: true })).toEqual([]);
    expect(helpArticle("market-match", { publicOnly: true })).toBeUndefined();
    expect(helpArticle("sign-in", { publicOnly: true })?.slug).toBe("sign-in");
  });

  it("has an owner, a review date and the same steps in every translation", () => {
    expect(new Set(HELP_ARTICLES.map((a) => a.slug)).size).toBe(HELP_ARTICLES.length);
    for (const a of HELP_ARTICLES) {
      expect(a.owner).toBeTruthy();
      expect(Number.isNaN(new Date(a.reviewedAt).getTime())).toBe(false);
      const counts = (["pt", "en", "es"] as const).map((l) => a.body[l].steps.length);
      expect(new Set(counts).size, a.slug).toBe(1);
    }
  });
});
