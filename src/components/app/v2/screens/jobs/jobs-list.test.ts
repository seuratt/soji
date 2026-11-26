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
    expect(jobsCaption(c, 30, { byFit: true, selectable: true, selected: 3 })).toBe("30 vagas · ordenadas por compatibilidade · 3 de 3 marcadas · desmarca uma para trocar");
  });
  it("with 1–2 ticked (in any view, also hidden ones) it says how many (APP-516 QA I3)", () => {
    expect(jobsCaption(c, 2, { byFit: true, selectable: true, selected: 1 })).toBe("2 vagas · ordenadas por compatibilidade · 1 marcada");
    expect(jobsCaption(c, 0, { byFit: false, selectable: true, selected: 2 })).toBe("0 vagas · mais recentes primeiro · 2 marcadas");
    expect(jobsCaption(JOBS_COPY.en, 5, { byFit: false, selectable: true, selected: 2 })).toBe("5 roles · newest first · 2 ticked");
    expect(jobsCaption(c, 5, { byFit: false, selectable: false, selected: 2 })).toBe("5 vagas · mais recentes primeiro");
  });
});
