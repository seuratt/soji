import { describe, expect, it } from "vitest";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { jobsCaption } from "./jobs-list";

describe("jobsCaption", () => {
  const c = JOBS_COPY.pt;
  it("count, order and the compare hint only when rows can be ticked", () => {
    expect(jobsCaption(c, 30, { byFit: true, selectable: true })).toBe("30 vagas · ordenadas por compatibilidade · marca até 3 para comparar");
    expect(jobsCaption(c, 1, { byFit: false, selectable: false })).toBe("1 vaga · mais recentes primeiro");
    expect(jobsCaption(JOBS_COPY.en, 2, { byFit: false, selectable: true })).toBe("2 roles · newest first · tick up to 3 to compare");
  });
  it("at 3 of 3 the hint becomes the reason the other boxes are unavailable", () => {
    expect(jobsCaption(c, 30, { byFit: true, selectable: true, full: true })).toBe("30 vagas · ordenadas por compatibilidade · 3 de 3 marcadas · desmarca uma para trocar");
  });
});
