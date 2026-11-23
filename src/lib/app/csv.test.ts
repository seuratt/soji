import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("adds a BOM, quotes cells, escapes quotes, uses CRLF", () => {
    expect(toCsv(["a", "b"], [["x \"y\"", "ç"]])).toBe('﻿"a","b"\r\n"x ""y""","ç"\r\n');
  });
  it("neutralises formula injection", () => {
    expect(toCsv(["n"], [["=HYPERLINK(\"x\")"], ["+1"], ["-2"], ["@a"]])).toContain(`"'=HYPERLINK(""x"")"`);
    expect(toCsv(["n"], [["-2"]])).toContain(`"'-2"`);
  });
  it("empty and null cells", () => {
    expect(toCsv(["a"], [[null], [undefined], [""]])).toBe('﻿"a"\r\n""\r\n""\r\n""\r\n');
  });
});
