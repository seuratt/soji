import { describe, expect, it } from "vitest";
import { ownHosts, pickCvText, requestSite, sameSite } from "./request";
import { CV } from "./fixtures";
import type { ExtractResult } from "@/lib/cv/extract";

const h = (o: Record<string, string>) => new Headers(o);
const env = { NEXTAUTH_URL: "https://hiring.sojistudio.com" } as unknown as NodeJS.ProcessEnv;

describe("requestSite / sameSite", () => {
  it("same-origin browser requests pass, whatever Host the proxy passes on", () => {
    expect(requestSite(h({ "sec-fetch-site": "same-origin", origin: "https://hiring.sojistudio.com", host: "127.0.0.1:3000" }), env)).toBe("same");
    expect(requestSite(h({ "sec-fetch-site": "same-origin" }), env)).toBe("same");
    expect(sameSite(h({ origin: "http://localhost:3047", host: "localhost:3047" }), env)).toBe(true);
  });
  it("older browsers without Sec-Fetch-Site: Origin is checked against the canonical site URL, not only Host or NEXTAUTH_URL", () => {
    const noAuth = {} as unknown as NodeJS.ProcessEnv;
    expect(requestSite(h({ origin: "https://hiring.sojistudio.com", host: "internal-app:3000", "x-forwarded-host": "10.0.0.5" }), noAuth)).toBe("same");
    expect(requestSite(h({ origin: "https://www.example.org", host: "internal-app:3000" }), { NEXT_PUBLIC_SITE_URL: "https://www.example.org" } as unknown as NodeJS.ProcessEnv)).toBe("same");
    expect(requestSite(h({ origin: "https://preview.test", host: "x", "x-forwarded-host": "preview.test, x" }), noAuth)).toBe("same");
  });
  it("refuses cross-site requests", () => {
    expect(requestSite(h({ origin: "https://evil.example", host: "hiring.sojistudio.com" }), env)).toBe("cross");
    expect(requestSite(h({ "sec-fetch-site": "cross-site", origin: "https://hiring.sojistudio.com" }), env)).toBe("cross");
    expect(requestSite(h({ "sec-fetch-site": "same-site", origin: "https://hiring.sojistudio.com" }), env)).toBe("cross");
    expect(requestSite(h({ origin: "null", host: "hiring.sojistudio.com" }), env)).toBe("cross");
  });
  it("requests with neither header (scripts) are not served", () => {
    expect(requestSite(h({ host: "hiring.sojistudio.com" }), env)).toBe("none");
    expect(sameSite(h({}), env)).toBe(false);
  });
  it("ownHosts lists the canonical site host", () => {
    expect(ownHosts(h({}), {} as unknown as NodeJS.ProcessEnv).has("hiring.sojistudio.com")).toBe(true);
  });
});

const result = (text: string, flags: ExtractResult["flags"] = []): ExtractResult => ({ text, pages: 1, imageCount: 0, firstPageImages: [], hasTextLayer: !flags.includes("scanned_pdf"), producer: null, urls: [], flags });
const paste = (raw: string) => result(raw.trim());
const file = (size: number) => ({ size, read: async () => new Uint8Array(4) });

describe("pickCvText", () => {
  it("reads the file when it has text", async () => {
    expect(await pickCvText("", file(1000), async () => result(CV), paste)).toEqual({ text: CV, from: "file" });
  });
  it("too big, unreadable or scanned file: says which, unless pasted text can be used", async () => {
    expect(await pickCvText("", file(6 * 1024 * 1024), async () => result(CV), paste)).toEqual({ error: "size" });
    expect(await pickCvText("", file(1000), async () => { throw new Error("bad"); }, paste)).toEqual({ error: "file" });
    expect(await pickCvText("", file(1000), async () => result("", ["scanned_pdf"]), paste)).toEqual({ error: "scanned" });
    expect(await pickCvText(CV, file(1000), async () => { throw new Error("bad"); }, paste)).toEqual({ text: CV, from: "paste" });
    expect(await pickCvText(CV, file(6 * 1024 * 1024), async () => result(""), paste)).toEqual({ text: CV, from: "paste" });
  });
  it("too little text anywhere is 'short'", async () => {
    expect(await pickCvText("hello", null, async () => result(""), paste)).toEqual({ error: "short" });
  });
});
