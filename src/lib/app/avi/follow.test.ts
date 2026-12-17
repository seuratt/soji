import { describe, expect, it } from "vitest";
import { buildFollowMail, newRoles } from "./follow";
import type { WorldInput } from "@/lib/world/store";

const role = (id: string, title: string): WorldInput => ({ id, title, company: "Acme", location: "Lisbon", countries: ["PT"], url: "https://x.test", applyUrl: null, postedAt: null, source: "greenhouse", board: "greenhouse:acme", workMode: "onsite", description: "" });

describe("follow", () => {
  it("new roles are the ids not known before, talent pools left out", () => {
    const r = newRoles(["greenhouse:acme:1"], [role("greenhouse:acme:1", "Designer"), role("greenhouse:acme:2", "Engineer"), role("greenhouse:acme:3", "Join our talent community")]);
    expect(r.map((x) => x.id)).toEqual(["greenhouse:acme:2"]);
  });
  it("e-mail: one role names it, several count them and say how many more", () => {
    expect(buildFollowMail("pt", "Acme", [{ title: "Designer", location: "Lisboa" }], 1).subject).toBe("Nova vaga na Acme: Designer");
    const many = buildFollowMail("en", "Acme", [{ title: "A", location: "" }, { title: "B", location: "" }], 7);
    expect(many.subject).toBe("7 new roles at Acme");
    expect(many.text).toContain("and 5 more");
  });
});
