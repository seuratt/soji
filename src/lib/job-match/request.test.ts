import { describe, expect, it } from "vitest";
import { pickCvText, sameSite } from "./request";
import { CV } from "./fixtures";
import type { ExtractResult } from "@/lib/cv/extract";

const h = (o: Record<string, string>) => new Headers(o);
const env = { NEXTAUTH_URL: "https://hiring.sojistudio.com" } as unknown as NodeJS.ProcessEnv;

describe("sameSite", () => {
  it("accepts same-origin browser requests and scripts without browser headers", () => {
    expect(sameSite(h({ "sec-fetch-site": "same-origin", origin: "https://hiring.sojistudio.com", host: "127.0.0.1:3000" }), env)).toBe(true);
    expect(sameSite(h({ origin: "http://localhost:3047", host: "localhost:3047" }), env)).toBe(true);
    expect(sameSite(h({}), env)).toBe(true);
  });
  it("refuses cross-site requests", () => {
    expect(sameSite(h({ origin: "https://evil.example", host: "hiring.sojistudio.com" }), env)).toBe(false);
    expect(sameSite(h({ "sec-fetch-site": "cross-site" }), env)).toBe(false);
    expect(sameSite(h({ "sec-fetch-site": "same-site", origin: "https://hiring.sojistudio.com" }), env)).toBe(false);
    expect(sameSite(h({ origin: "null", host: "hiring.sojistudio.com" }), env)).toBe(false);
  });
});

const result = (text: string, flags: ExtractResult["flags"] = []): ExtractResult => ({ text, pages: 1, imageCount: 0, firstPageImages: [], hasTextLayer: !flags.includes("scanned_pdf"), producer: null, urls: [], flags });
const paste = (raw: string) => result(raw.trim());
const file = (size: number) => ({ size, read: async () => new Uint8Array(4) });

describe("pickCvText", () => {
  it("reads the file when it has text", async () => {
    expect(await pickCvText("", file(1000), async () => result(CV), paste)).toEqual({ text: CV });
  });
  it("too big, unreadable or scanned file: says which, unless pasted text can be used", async () => {
    expect(await pickCvText("", file(6 * 1024 * 1024), async () => result(CV), paste)).toEqual({ error: "size" });
    expect(await pickCvText("", file(1000), async () => { throw new Error("bad"); }, paste)).toEqual({ error: "file" });
    expect(await pickCvText("", file(1000), async () => result("", ["scanned_pdf"]), paste)).toEqual({ error: "scanned" });
    expect(await pickCvText(CV, file(1000), async () => { throw new Error("bad"); }, paste)).toEqual({ text: CV });
    expect(await pickCvText(CV, file(6 * 1024 * 1024), async () => result(""), paste)).toEqual({ text: CV });
  });
  it("too little text anywhere is 'short'", async () => {
    expect(await pickCvText("hello", null, async () => result(""), paste)).toEqual({ error: "short" });
  });
});
