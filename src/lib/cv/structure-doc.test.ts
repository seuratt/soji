import { describe, expect, it } from "vitest";
import { structureToDoc, toPdfOrder } from "./structure-doc";
import { parseCvStructure } from "./structure";
import { buildCvPdf } from "./pdf";
import { extractFile } from "./extract";
import { docToText } from "./render";
import * as T from "./__fixtures__/texts";

describe("working CV as a document", () => {
  const s = parseCvStructure(T.CLEAN_EN);
  it("keeps roles, education, skills, contact and links", () => {
    const { doc, contact } = structureToDoc(s);
    expect(doc.experience).toHaveLength(2);
    expect(doc.education[0].institution).toBe("University of Example");
    expect(contact.email).toBe("alex.morgan@example.com");
    expect(doc.links.join(" ")).toMatch(/linkedin/);
    expect(doc.languages[0]).toMatchObject({ language: "English", level: "native" });
  });

  it("follows the chosen section order in the text and in the PDF", async () => {
    const { doc, contact } = structureToDoc(s);
    const order = toPdfOrder(["education", "experience", "summary", "skills"]);
    const text = docToText(doc, contact, order);
    expect(text.indexOf("EDUCATION")).toBeLessThan(text.indexOf("EXPERIENCE"));
    expect(text.indexOf("EXPERIENCE")).toBeLessThan(text.indexOf("SUMMARY"));
    const pdf = await buildCvPdf(doc, contact, { mode: "final", country: "GB", order });
    const read = (await extractFile(pdf)).result.text;
    expect(read.indexOf("EDUCATION")).toBeLessThan(read.indexOf("EXPERIENCE"));
    expect(read.indexOf("EXPERIENCE")).toBeLessThan(read.indexOf("SUMMARY"));
  });

  it("ignores unknown section names", () => {
    expect(toPdfOrder(["skills", "hack", "summary"])).toEqual(["skills", "summary"]);
  });
});
