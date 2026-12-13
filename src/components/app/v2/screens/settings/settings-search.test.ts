import { describe, expect, it } from "vitest";
import { settingsMatch } from "./settings-search";

describe("settings search (v3)", () => {
  it("matches every word, ignoring accents, case and order", () => {
    expect(settingsMatch("Fuso horário · Idioma", "horario")).toBe(true);
    expect(settingsMatch("E-mails: Lembretes semanais", "semanais LEMBRETES")).toBe(true);
    expect(settingsMatch("Apagar conta", "apagar dados")).toBe(false);
    expect(settingsMatch("Qualquer coisa", "  ")).toBe(true);
  });
});
