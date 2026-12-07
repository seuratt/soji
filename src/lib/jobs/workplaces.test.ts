import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WORKPLACES as fromWorkplaces } from "./workplaces";
import { WORKPLACES as fromFacts } from "./facts";
import { WORKPLACES as fromWizard, asWorkplaces } from "@/lib/app/wizard-where";

describe("WORKPLACES in a client-safe module (the wizard must not pull the server-only geo lists)", () => {
  it("the wizard, jobs/facts and the new module give the same values, in the same order", () => {
    expect(fromWorkplaces).toEqual(["REMOTE", "HYBRID", "ONSITE"]);
    expect(fromFacts).toBe(fromWorkplaces);
    expect(fromWizard).toBe(fromWorkplaces);
    expect(asWorkplaces(["ONSITE", "REMOTE", "x"])).toEqual(["REMOTE", "ONSITE"]);
  });
  it("wizard-where and workplaces do not import jobs/facts or the geo lists", () => {
    const src = (f: string) => readFileSync(path.resolve(__dirname, f), "utf8");
    expect(src("../app/wizard-where.ts")).not.toMatch(/from "@\/lib\/jobs\/facts"|lib\/geo\//);
    expect(src("./workplaces.ts")).not.toMatch(/^import /m);
  });
});
