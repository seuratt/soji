import { describe, expect, it } from "vitest";
import { whatsappCopy, whatsappHref, whereText } from "./whatsapp-share";

const decode = (href: string) => decodeURIComponent(href.replace("https://wa.me/?text=", ""));

describe("WhatsApp share (P2)", () => {
  it("writes the role, pay and who can apply in the page's language", () => {
    const t = decode(whatsappHref({ locale: "pt", url: "https://hiring.sojistudio.com/pt/jobs/x", title: "Enfermeiro", pay: "$40–60/h", where: { remote: true, worldwide: false, label: "Brasil, México" }, content: "job-page" }));
    expect(t).toMatch(/^Vaga remota: Enfermeiro, \$40–60\/h, aberta a candidatos de: Brasil, México\. https:\/\/hiring/);
    expect(t).toContain("utm_source=whatsapp&utm_medium=share&utm_campaign=job-whatsapp&utm_content=job-page");
  });
  it("says any country for worldwide roles and leaves out missing pay", () => {
    expect(whereText("es", { remote: true, worldwide: true, label: "Todo el mundo" })).toBe("abierta a candidatos de cualquier país");
    const t = decode(whatsappHref({ locale: "en", url: "https://hiring.sojistudio.com/jobs/x", title: "Tutor", pay: null, where: { remote: true, worldwide: true, label: "Worldwide" }, content: "apply-page" }));
    expect(t.startsWith("Remote job: Tutor, open to applicants in any country.")).toBe(true);
  });
  it("has copy for every site language and falls back to English", () => {
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) expect(whatsappCopy(l).button).toBeTruthy();
    expect(whatsappCopy("xx").button).toBe("Send on WhatsApp");
  });
});
