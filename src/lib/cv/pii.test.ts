import { describe, expect, it } from "vitest";
import { findPII, findPIIIn, redactPII } from "./pii";
import { FIXTURES } from "../../../scripts/ai-eval/fixtures";

describe("PII guard for everything sent to the AI (APP-556 B2)", () => {
  it("phones: PT 9 digits, spaced, dotted, +351, 00351, international", () => {
    for (const s of ["Liga-me 912345678", "912 345 678", "912.345.678", "+351 912 345 678", "00351912345678", "+44 20 7946 0958", "(+351) 21 123 4567", "tel 21-123-4567 ext"]) expect(findPII(s), s).toBe("phone");
  });
  it("e-mails, also obfuscated", () => {
    for (const s of ["ana@example.com", "joao at gmail dot com", "joao (at) gmail (dot) com", "maria arroba sapo ponto pt", "j.silva [at] mail [dot] es"]) expect(findPII(s), s).toBe("email");
  });
  it("links and handles without http/www, bare domains", () => {
    for (const s of ["linkedin.com/in/joao-silva", "github.com/joaosilva", "see joaosilva.dev", "portfolio: behance.net/ana", "www.ana.pt", "https://x.y/z", "follow @joao_silva"]) expect(findPII(s), s).toBe("link");
  });
  it("addresses as far as is reasonable", () => {
    for (const s of ["Rua das Flores 12, Porto", "Av. da Liberdade 100", "Calle Mayor 5, Madrid", "4000-123 Porto", "221B Baker Street"]) expect(findPII(s), s).toBe("address");
  });
  it("the account's name typed into free text", () => {
    expect(findPII("Sou a Ana Maria Costa, enfermeira.", { names: ["Ana Maria Costa"] })).toBe("name");
    expect(findPII("Ana Costa here", { names: ["Ana Maria Costa"] })).toBe("name");
    expect(findPII("Worked with Ana on reports", { names: ["Ana Maria Costa"] })).toBeNull();
  });
  it("ordinary CV text passes: years, ranges, counts, scores, tools", () => {
    for (const s of ["2019 - 2024", "2016-2018", "Rated 3,000 model answers", "Microsoft PL-300", "English C1", "Node.js, Power BI, C++", "from 2024-01 until now", "e.g. Python", "served 150 covers", "St. James Hospital, 3 years", "Drive 20% more sign-ups"]) expect(findPII(s), s).toBeNull();
    for (const f of FIXTURES) expect(findPIIIn(f.cv), f.id).toBeNull();
  });
  it("checks field by field and can remove what it finds", () => {
    expect(findPIIIn({ a: "2019", b: ["x", { c: "call 912345678" }] })).toBe("phone");
    expect(redactPII("Contact: ana@example.com or 912 345 678.")).not.toMatch(/@|912/);
  });
});
