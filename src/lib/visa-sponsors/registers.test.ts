import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { normalizeCompany, parseCaLmia, parseNlRegister, parseUkRegister, parseUsH1b } from "./registers";
import { readFirstSheet } from "./xlsx";

describe("APP-553 · company names, exact normalised only", () => {
  it.each([
    ["Google LLC", "google"],
    ["Google, Inc.", "google"],
    ["The Boston Consulting Group, Inc.", "boston consulting group"],
    ["Booking.com B.V.", "booking com"],
    ["Société Générale S.A.", "societe generale"],
    ["Ernst & Young LLP", "ernst and young"],
    ["Acme Holdings Ltd", "acme holdings"],
    ["Acme Co., Ltd.", "acme"],
    ["Inc", "inc"],
    ["Polska Sp. z o.o.", "polska"],
  ])("%s → %s", (raw, want) => expect(normalizeCompany(raw)).toBe(want));
  it("keeps distinct employers distinct (no fuzzy rules)", () => {
    expect(normalizeCompany("Acme Holdings")).not.toBe(normalizeCompany("Acme"));
    expect(normalizeCompany("Meta Platforms, Inc.")).not.toBe(normalizeCompany("Meta"));
  });
});

describe("APP-553 · register parsers", () => {
  it("UK CSV: one row per organisation (several routes)", () => {
    const csv = '﻿Organisation Name,Town/City,County,Type & Rating,Route\n"Deliveroo Ltd",London,,Worker (A rating),Skilled Worker\nDeliveroo Limited,London,,Worker (A rating),Global Business Mobility\n"Monzo Bank Limited",London,,Worker (A rating),Skilled Worker\n';
    const rows = parseUkRegister(csv, "2026-11-30");
    expect(rows.map((r) => [r.nameNorm, r.country, r.date, r.city])).toEqual([["deliveroo", "GB", "2026-11-30", "London"], ["monzo bank", "GB", "2026-11-30", "London"]]);
  });
  it("US H-1B export: approvals summed per employer and year", () => {
    const csv = "Fiscal Year,Employer,Initial Approval,Initial Denial,Continuing Approval,Continuing Denial,NAICS,Tax ID,State,City,ZIP\n2023,GOOGLE LLC,1000,5,2000,3,54,1,CA,MOUNTAIN VIEW,94043\n2023,Google LLC,10,0,20,0,54,1,NY,NEW YORK,10011\n2023,NOBODY INC,0,1,0,0,54,1,TX,AUSTIN,73301\n";
    expect(parseUsH1b(csv).map((r) => [r.nameNorm, r.count, r.date])).toEqual([["google", 3030, "2023"]]);
  });
  it("NL IND table: name + KvK rows only", () => {
    // The real page: the name is a row header (fixed in the fix round), the date is in the text.
    const html = '<p>The register is updated on 3 November 2026.</p><table><thead><tr><th scope="col">Organisation</th><th scope="col">KVK (Chamber of Commerce) number</th></tr></thead><tbody><tr><th scope="row">ASML Netherlands B.V.</th><td>17085815</td></tr><tr><th scope="row">Booking.com B.V.</th><td> 31047344 </td></tr><tr><th scope="row">Note</th><td>see above</td></tr></tbody></table>';
    const rows = parseNlRegister(html, "2026-12-01");
    expect(rows.map((r) => r.nameNorm)).toEqual(["asml netherlands", "booking com"]);
    expect(rows[0].date).toBe("2026-11-03");
  });
  it("CA LMIA rows: header found below the title rows, positions summed", () => {
    const rows = [["Positive LMIA Employers List, 2026Q2"], [], ["Province/Territory", "Program Stream", "Employer", "Address", "Occupation", "Approved LMIAs", "Approved Positions"], ["Ontario", "High-wage", "Shopify Inc.", "Ottawa, ON K2P 1L4", "2174", "1", "3"], ["Ontario", "High-wage", "SHOPIFY INC", "Ottawa, ON", "2173", "1", "2"]];
    expect(parseCaLmia(rows, "2026Q2").map((r) => [r.nameNorm, r.count, r.city, r.country])).toEqual([["shopify", 5, "Ottawa", "CA"]]);
  });
});

/** A minimal .xlsx (zip of deflated XML parts) for the reader. */
function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const dirs: Buffer[] = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text));
    const n = Buffer.from(name);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, data);
    dirs.push(ch, n);
    off += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(dirs);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, dir, end]);
}

describe("APP-553 · xlsx reader (no dependency)", () => {
  it("shared strings, inline strings, numbers and gaps", () => {
    const buf = zip({
      "xl/sharedStrings.xml": "<sst><si><t>Employer</t></si><si><t>Shopify &amp; Co</t></si></sst>",
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Approved Positions</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>4</v></c></row></sheetData></worksheet>',
    });
    expect(readFirstSheet(buf)).toEqual([["Employer", "", "Approved Positions"], ["Shopify & Co", "", "4"]]);
  });
});

import { matchKey, sameEmployer } from "./registers";
describe("APP-553 round 2 · ordinary one-word names need the same city; distinctive ones do not", () => {
  it("Klaviyo matches without a city; New York Mills is not New York", () => {
    expect(matchKey("Klaviyo")!.oneWord).toBe(false);
    expect(sameEmployer(matchKey("Klaviyo")!, null, "Boston")).toBe(true);
    expect(sameEmployer(matchKey("Engine")!, "New York Mills", "New York")).toBe(false);
  });
  it("Ramp (UK, London) does not match a role of Ramp in New York; multi-word names match anywhere", () => {
    const k = matchKey("Ramp")!;
    expect(k.oneWord).toBe(true);
    expect(sameEmployer(k, "London", "New York")).toBe(false);
    expect(sameEmployer(k, "London", "London")).toBe(true);
    expect(sameEmployer(k, null, "London")).toBe(false);
    expect(sameEmployer(matchKey("Monzo Bank Ltd")!, null, null)).toBe(true);
  });
  it("Estonian OÜ and 'T/A' trading names are stripped", () => {
    expect(normalizeCompany("Wise OÜ")).toBe("wise");
    expect(normalizeCompany("Everest Kitchen Ltd T/A Gurkha Swindon")).toBe("everest kitchen");
  });
});
