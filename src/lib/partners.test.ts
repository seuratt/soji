import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { BANNERS, PARTNERS, PARTNER_ARTICLES, activeBanner, partnerBoxFor } from "./partners";

const SLUG = "remote-work-account-security-scams-passwords";
const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];
const at = (iso: string) => new Date(iso);

describe("partner banners: language and campaign window", () => {
  it("Black Friday banner first, Cyber Monday from 30 Nov, nothing after 9 Dec", () => {
    expect(activeBanner("nordvpn", "pt", at("2026-11-05T12:00:00Z"))?.id).toBe("nordvpn-bf26-1200x628");
    expect(activeBanner("nordvpn", "pt", at("2026-11-29T23:59:59Z"))?.id).toBe("nordvpn-bf26-1200x628");
    expect(activeBanner("nordvpn", "pt", at("2026-11-30T00:00:00Z"))?.id).toBe("nordvpn-cm26-1200x628");
    expect(activeBanner("nordvpn", "pt", at("2026-12-09T23:59:59Z"))?.id).toBe("nordvpn-cm26-1200x628");
    expect(activeBanner("nordvpn", "pt", at("2026-12-10T00:00:00Z"))).toBeNull();
    expect(activeBanner("nordvpn", "pt", at("2026-10-20T23:59:59Z"))).toBeNull();
  });
  it("only PT, ES and EN have a banner; the file name carries the language", () => {
    for (const l of ["pt", "es", "en"]) expect(activeBanner("nordvpn", l, at("2026-11-10T00:00:00Z"))?.src).toBe(`/partners/nord/nordvpn-bf26-${l}.webp`);
    for (const l of ["fr", "de", "it", "hi"]) expect(activeBanner("nordvpn", l, at("2026-11-10T00:00:00Z"))).toBeNull();
  });
  it("has alt text for every language it is shown in", () => {
    for (const b of BANNERS) for (const l of b.locales) expect(b.alt[l]?.length).toBeGreaterThan(10);
  });
  it("banner files exist and stay within 150 KB", () => {
    for (const b of BANNERS) for (const l of b.locales) {
      const f = join(process.cwd(), "public", b.src.replace("{l}", l));
      expect(existsSync(f), f).toBe(true);
      expect(statSync(f).size).toBeLessThanOrEqual(150 * 1024);
    }
  });
});

describe("which articles carry the partner box", () => {
  it("only the listed article, with both partners and the banner in the VPN card", () => {
    const box = partnerBoxFor(SLUG, "pt", at("2026-11-10T00:00:00Z"));
    expect(box?.partners).toEqual(["nordpass", "nordvpn"]);
    expect(box?.banner?.partner).toBe("nordvpn");
    expect(Object.keys(PARTNER_ARTICLES)).toEqual([SLUG]);
  });
  it("any other article, and inherited object keys, get nothing", () => {
    for (const s of ["how-to-spot-a-job-scam", "constructor", "__proto__", "toString", ""]) expect(partnerBoxFor(s, "en")).toBeNull();
  });
  it("outside the window or language the box keeps its text cards and drops the banner", () => {
    expect(partnerBoxFor(SLUG, "pt", at("2027-01-05T00:00:00Z"))).toEqual({ partners: ["nordpass", "nordvpn"], banner: null });
    expect(partnerBoxFor(SLUG, "de", at("2026-11-10T00:00:00Z"))?.banner).toBeNull();
  });
});

describe("partner links and texts", () => {
  it("links are the partner's own, over https, from the config only", () => {
    expect(PARTNERS.nordpass.url).toMatch(/^https:\/\/go\.nordpass\.io\/aff_c\?/);
    expect(PARTNERS.nordvpn.url).toMatch(/^https:\/\/go\.nordvpn\.net\/aff_c\?/);
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|json|md)$/.test(n) && !p.endsWith("partners.ts") && !p.endsWith("partners.test.ts") && /go\.nord(vpn\.net|pass\.io)/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(join(process.cwd(), "src"));
    expect(hits).toEqual([]);
  });
  it("the box exists only on the article page", () => {
    const users: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(n) && /partner-box|lib\/partners/.test(readFileSync(p, "utf8"))) users.push(p.replace(process.cwd() + "/", ""));
      }
    };
    walk(join(process.cwd(), "src"));
    expect(users.filter((u) => !u.includes("partner")).sort()).toEqual(["src/app/(site)/[locale]/blog/[slug]/page.tsx"]);
  });
  it("every language has all the texts, a disclosure, and none of the banned claims", () => {
    const keys = ["badge", "disclosure", "nordpassTitle", "nordpassBody", "nordpassCta", "nordvpnTitle", "nordvpnBody", "nordvpnCta"];
    const banned = /100\s?%|anónim|anonim|anonym|hacker|garantid|garantiz|guarant|garanti[et]|garanzia|गारंटी|à prova|unblock|desbloque|restrictive/i;
    for (const l of LOCALES) {
      const m = JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).partner as Record<string, string>;
      for (const k of keys) {
        expect(m[k]?.trim().length, `${l}.${k}`).toBeGreaterThan(2);
        expect(banned.test(m[k]), `${l}.${k}`).toBe(false);
      }
      expect(Object.keys(m).sort()).toEqual([...keys].sort());
    }
  });
  it("the VPN text says it does not change the country and tells readers to read the platform rules", () => {
    const en = JSON.parse(readFileSync(join(process.cwd(), "src/messages/en.json"), "utf8")).partner.nordvpnBody as string;
    expect(en).toMatch(/does not change which country/);
    expect(en).toMatch(/Read their rules/);
  });
});
