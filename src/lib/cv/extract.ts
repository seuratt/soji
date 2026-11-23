import "./node-polyfills";
import { unzipSync, strFromU8 } from "fflate";
import { PDFDocument, PDFName, PDFDict, PDFRawStream, PDFRef, PDFNumber } from "pdf-lib";
import { extractText, getDocumentProxy } from "unpdf";
import { MAX_TEXT_CHARS } from "./constants";

export type ExtractFlag = "scanned_pdf" | "hidden_text_suspected" | "truncated" | "many_images";
export type ExtractResult = {
  text: string;
  pages: number;
  imageCount: number;
  /** Images on page 1 (pixel size). Position is not available, so the photo rule only judges shape and count. */
  firstPageImages: { w: number; h: number }[];
  hasTextLayer: boolean;
  producer: string | null;
  urls: string[];
  flags: ExtractFlag[];
};

export class ExtractError extends Error {
  constructor(public code: "invalid_file_type" | "file_unreadable" | "file_encrypted" | "file_too_large") {
    super(code);
  }
}

const MAX_PAGES = 6;
const TIMEOUT_MS = 15000;

/** Invisible / zero-width characters double as a hiding place for instructions aimed at an AI reader. */
const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿­]/g;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function normalizeText(raw: string): { text: string; invisible: number } {
  const invisible = (raw.match(INVISIBLE) ?? []).length;
  const text = raw
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, "")
    .replace(CONTROL, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, invisible };
}

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new ExtractError("file_unreadable")), ms))]);

/** The first bytes decide the type, never the file name or MIME type the browser sent. */
export function sniffType(buf: Uint8Array): "pdf" | "docx" | "ole" | null {
  if (buf.length < 8) return null;
  const head = Buffer.from(buf.subarray(0, 8));
  if (head.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return "docx";
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) return "ole";
  return null;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"')\]]+/gi;
function findUrls(text: string, extra: string[] = []) {
  const found = [...(text.match(URL_RE) ?? []), ...extra].map((u) => u.replace(/[.,;]+$/, ""));
  return [...new Set(found)].slice(0, 30);
}

async function pdfImages(data: Uint8Array) {
  const doc = await PDFDocument.load(data, { ignoreEncryption: false, updateMetadata: false, throwOnInvalidObject: false });
  const out: { page: number; w: number; h: number }[] = [];
  const pages = doc.getPages().slice(0, MAX_PAGES);
  pages.forEach((page, idx) => {
    const res = page.node.Resources();
    const xo = res?.lookup(PDFName.of("XObject"));
    if (!(xo instanceof PDFDict)) return;
    for (const [, ref] of xo.entries()) {
      const obj = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
      const dict = obj instanceof PDFRawStream ? obj.dict : (obj as { dict?: PDFDict } | undefined)?.dict;
      if (!dict || dict.get(PDFName.of("Subtype")) !== PDFName.of("Image")) continue;
      const w = dict.lookup(PDFName.of("Width"));
      const h = dict.lookup(PDFName.of("Height"));
      out.push({ page: idx, w: w instanceof PDFNumber ? w.asNumber() : 0, h: h instanceof PDFNumber ? h.asNumber() : 0 });
    }
  });
  return { images: out, producer: doc.getProducer() ?? doc.getCreator() ?? null, pageCount: doc.getPageCount() };
}

async function extractPdf(data: Uint8Array): Promise<ExtractResult> {
  // pdf-lib only supplies metadata (images, producer, page count). Many readable PDFs trip it (owner-password PDFs that open without a
  // password, slightly broken files from phone scanners or exporters), so a failure here must not stop the reading of the text.
  let meta: Awaited<ReturnType<typeof pdfImages>> | null = null;
  let metaError = "";
  try {
    meta = await pdfImages(data);
  } catch (e) {
    metaError = e instanceof Error ? e.message : "unknown";
  }
  let pageTexts: string[] = [];
  let totalPages = meta?.pageCount ?? 0;
  try {
    const pdf = await withTimeout(getDocumentProxy(new Uint8Array(data)), TIMEOUT_MS);
    totalPages = totalPages || pdf.numPages;
    const res = await withTimeout(extractText(pdf, { mergePages: false }), TIMEOUT_MS);
    pageTexts = (Array.isArray(res.text) ? res.text : [res.text]).slice(0, MAX_PAGES);
  } catch (e) {
    if (e instanceof ExtractError) {
      console.error("cv-review: pdf text extraction timed out", { bytes: data.length, metaError });
      throw e;
    }
    const msg = e instanceof Error ? e.message : String(e);
    // Only a real "needs a password to open" counts as encrypted; pdf.js opens owner-password files on its own.
    if (/password/i.test(msg) || /encrypt/i.test(metaError)) throw new ExtractError("file_encrypted");
    console.error("cv-review: pdf read failed", { bytes: data.length, msg, metaError });
    throw new ExtractError("file_unreadable");
  }
  if (!meta) meta = { images: [], producer: null, pageCount: totalPages || pageTexts.length || 1 };
  const { text, invisible } = normalizeText(pageTexts.join("\n\n"));
  const perPage = pageTexts.length ? pageTexts.map((t) => t.trim().length) : [0];
  const hasTextLayer = perPage.reduce((a, b) => a + b, 0) / perPage.length >= 200;
  const flags: ExtractFlag[] = [];
  if (!hasTextLayer) flags.push("scanned_pdf");
  if (invisible > 20) flags.push("hidden_text_suspected");
  if (meta.images.length > 6) flags.push("many_images");
  if (meta.pageCount > MAX_PAGES) flags.push("truncated");
  return {
    text: text.slice(0, MAX_TEXT_CHARS),
    pages: meta.pageCount,
    imageCount: meta.images.length,
    firstPageImages: meta.images.filter((i) => i.page === 0).map(({ w, h }) => ({ w, h })),
    hasTextLayer,
    producer: meta.producer,
    urls: findUrls(text),
    flags: text.length > MAX_TEXT_CHARS ? [...flags, "truncated"] : flags,
  };
}

const xmlDecode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

function extractDocx(data: Uint8Array): ExtractResult {
  const MAX_XML = 8 * 1024 * 1024;
  let files: Record<string, Uint8Array>;
  try {
    // Only unpack what we read, and refuse anything that claims to expand beyond a sane size (zip bombs).
    files = unzipSync(data, {
      filter: (f) => (f.name === "word/document.xml" || f.name === "word/_rels/document.xml.rels") && f.originalSize <= MAX_XML,
    });
  } catch {
    throw new ExtractError("file_unreadable");
  }
  const names = (() => {
    try {
      const all: string[] = [];
      unzipSync(data, { filter: (f) => (all.push(f.name), false) });
      return all;
    } catch {
      return [];
    }
  })();
  if (names.some((n) => /vbaProject\.bin$/i.test(n))) throw new ExtractError("invalid_file_type");
  if (names.some((n) => /encryptedpackage/i.test(n))) throw new ExtractError("file_encrypted");
  const doc = files["word/document.xml"];
  if (!doc) throw new ExtractError("file_unreadable");
  const xml = strFromU8(doc);
  const raw = xmlDecode(
    xml
      .replace(/<w:tab\/>/g, "\t")
      .replace(/<w:(br|cr)[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  );
  const rels = files["word/_rels/document.xml.rels"] ? strFromU8(files["word/_rels/document.xml.rels"]) : "";
  const linked = [...rels.matchAll(/Target="(https?:\/\/[^"]+)"[^>]*TargetMode="External"/g)].map((m) => xmlDecode(m[1]));
  const { text, invisible } = normalizeText(raw);
  const media = names.filter((n) => /^word\/media\//.test(n));
  const flags: ExtractFlag[] = [];
  if (invisible > 20) flags.push("hidden_text_suspected");
  if (/<w:vanish\/>/.test(xml)) flags.push("hidden_text_suspected");
  if (text.length > MAX_TEXT_CHARS) flags.push("truncated");
  return {
    text: text.slice(0, MAX_TEXT_CHARS),
    pages: Math.max(1, Math.round(text.split(/\s+/).length / 500)), // no page layout in DOCX: estimate from length
    imageCount: media.length,
    firstPageImages: media.slice(0, 2).map(() => ({ w: 0, h: 0 })),
    hasTextLayer: true,
    producer: "docx",
    urls: findUrls(text, linked),
    flags: [...new Set(flags)],
  };
}

export async function extractFile(data: Uint8Array): Promise<{ type: "pdf" | "docx"; result: ExtractResult }> {
  const type = sniffType(data);
  if (type === "pdf") return { type, result: await extractPdf(data) };
  if (type === "docx") return { type, result: extractDocx(data) };
  throw new ExtractError("invalid_file_type"); // includes legacy .doc (OLE) and anything renamed
}

export function extractPasted(raw: string): ExtractResult {
  const { text, invisible } = normalizeText(raw);
  const words = text.split(/\s+/).length;
  return {
    text: text.slice(0, MAX_TEXT_CHARS),
    pages: Math.max(1, Math.round(words / 500)),
    imageCount: 0,
    firstPageImages: [],
    hasTextLayer: true,
    producer: null,
    urls: findUrls(text),
    flags: [...(invisible > 20 ? ["hidden_text_suspected" as const] : []), ...(text.length > MAX_TEXT_CHARS ? ["truncated" as const] : [])],
  };
}
