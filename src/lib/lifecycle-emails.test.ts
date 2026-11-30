import { describe, expect, it } from "vitest";
import { renderLifecycle } from "./lifecycle-emails";

const base = { locale: "pt", jobs: [{ slug: "a", title: "A", company: "C", pay: null, where: "" }], unsubscribeUrl: "https://x/u", manageUrl: "https://x/m" };

describe("day-3 email asks for preferences (T4)", () => {
  it("links to the alert page with set-prefs when the reader has none", () => {
    const m = renderLifecycle({ ...base, kind: "day3", askPrefs: true });
    expect(m.html).toContain("Recebe só vagas da tua área e do teu país");
    expect(m.text).toContain("utm_campaign=day3&utm_content=set-prefs");
  });
  it("stays quiet when the reader has preferences", () => {
    const m = renderLifecycle({ ...base, kind: "day3" });
    expect(m.html).not.toContain("set-prefs");
  });
});
