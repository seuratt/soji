import { describe, expect, it } from "vitest";
import { initials } from "./app-shell-v2";

describe("account initials (APP-521 QA M4)", () => {
  it("takes the first letter of the first two words", () => {
    expect(initials("Ana Maria Silva", "a@x.pt")).toBe("AM");
    expect(initials("", "qa.percurso@example.test")).toBe("QP");
  });
  it("never splits an emoji or a combined character", () => {
    expect(initials("Maria 👩‍💻", "m@x.pt")).toBe("M👩‍💻");
    expect(initials("élia Ramos", "e@x.pt")).toBe("ÉR");
    expect(initials("Maria", "m@x.pt")).not.toContain("�");
  });
});
