import { describe, expect, it } from "vitest";
import { boardList, namesFromCsv, slugsFromCsv, slugsFromJson, worldInputs } from "./ats-runner";

describe("world ATS runner helpers", () => {
  it("reads slugs from the kalil CSV, including names with quoted commas", () => {
    const csv = 'name,slug,url\nAcme,acme,https://job-boards.greenhouse.io/acme\n"Foo, Inc.",foo,https://jobs.lever.co/foo/\nPersonio Co,effzeh,https://effzeh.jobs.personio.com\n\n';
    expect(slugsFromCsv(csv)).toEqual(["acme", "foo", "effzeh"]);
  });
  it("reads slugs from Riley lists of strings or objects", () => {
    expect(slugsFromJson(["a", "b"])).toEqual(["a", "b"]);
    expect(slugsFromJson([{ slug: "c" }, { token: "d" }, {}])).toEqual(["c", "d"]);
    expect(slugsFromJson({})).toEqual([]);
  });
  it("merges lists case-insensitively, drops bad slugs and boards the shared host reads", () => {
    expect(boardList("greenhouse", [["Acme", "beta"], ["acme", "../x", "gamma"]], ["GAMMA"])).toEqual(["acme", "beta"]);
  });
  it("keeps every work mode and leaves talent pools out", () => {
    const job = (id: string, title: string, workplace: "remote" | "hybrid" | "onsite") => ({
      id: `greenhouse:acme:${id}`, source: "greenhouse", title, company: "Acme", url: `https://x/${id}`, location: "Lisbon", remote: workplace === "remote",
      workplace, countries: ["PT"], description: "short", tags: [], attribution: { name: "Acme", url: "https://x" },
    });
    const read = { jobs: [job("1", "Engineer", "remote"), job("2", "Nurse", "onsite"), job("3", "Talent Community", "hybrid")], html: new Map([["acme:2", "<p>Full ad</p>"]]) } as never;
    const out = worldInputs("greenhouse", "acme", read);
    expect(out.map((o) => [o.title, o.workMode, o.board])).toEqual([["Engineer", "remote", "greenhouse:acme"], ["Nurse", "onsite", "greenhouse:acme"]]);
    expect(out[1].description).toContain("Full ad");
  });
  it("keeps the case of SmartRecruiters ids, dedupes case-insensitively, reads names with commas", () => {
    expect(boardList("smartrecruiters", [["Visa", "visa", "01Systems"]], [])).toEqual(["01Systems", "Visa"]);
    expect(namesFromCsv('name,slug,url\n"Foo, Inc.",foo,https://x/foo\nAcme,acme,https://x/acme').get("foo")).toBe("Foo, Inc.");
  });
});
