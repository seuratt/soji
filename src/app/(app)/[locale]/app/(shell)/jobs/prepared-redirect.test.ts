import { describe, expect, it } from "vitest";
import { preparedViewRedirect } from "./prepared-redirect";

const J = "/pt/app/jobs";
const A = "/pt/app/applications";

describe("Vagas › old ?view=prepared links (distill 2026-12-13)", () => {
  it("go to Candidaturas", () => {
    expect(preparedViewRedirect({ view: "prepared" }, J, A)).toBe(A);
  });
  it("with a job, open that job's panel in Vagas (other parameters kept, view dropped)", () => {
    expect(preparedViewRedirect({ view: "prepared", job: "abc", q: "dev" }, J, A)).toBe(`${J}?job=abc&q=dev`);
  });
  it("leave every other view alone (ai / remote map to Todas + toggle in the bar)", () => {
    for (const view of [undefined, "all", "ai", "remote", "saved", "foryou"]) expect(preparedViewRedirect({ view }, J, A)).toBeNull();
  });
});
