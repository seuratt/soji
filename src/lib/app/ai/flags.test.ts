import { describe, expect, it } from "vitest";
import { confirmFlagIn, flagId, flagViews, notVerifiedIn, splitFlagged, unconfirmed } from "./flags";

const flags = [
  { text: "Deloitte", reason: "unknown_org" },
  { text: "Joana Silva", reason: "unknown_name" },
  { text: "deloitte", reason: "unknown_org" },
  { text: 3, reason: "x" },
];

describe("names to confirm (APP-557/558)", () => {
  it("stable ids per item, deduplicated, unknown shapes dropped, confirmations applied", () => {
    expect(flagId("prep", "Deloitte")).toBe(flagId("prep", " deloitte "));
    expect(flagId("prep", "Deloitte")).not.toBe(flagId("letter", "Deloitte"));
    const v = flagViews("prep", flags, [flagId("prep", "Joana Silva"), 7]);
    expect(v.map((f) => [f.text, f.confirmed])).toEqual([
      ["Deloitte", false],
      ["Joana Silva", true],
    ]);
    expect(unconfirmed(v).map((f) => f.text)).toEqual(["Deloitte"]);
  });
  it("confirming only accepts the item's own flags", () => {
    const id = flagId("prep", "Deloitte");
    expect(confirmFlagIn("prep", flags, [], id)).toEqual([id]);
    expect(confirmFlagIn("prep", flags, [id], id)).toEqual([id]);
    expect(confirmFlagIn("prep", flags, [], flagId("letter", "Deloitte"))).toBeNull();
  });
  it("marks the unconfirmed names inside a text", () => {
    const v = flagViews("prep", flags, []);
    const parts = splitFlagged("Trabalhei com a Deloitte e a joana silva.", v);
    expect(parts.filter((p) => p.flag).map((p) => p.text)).toEqual(["Deloitte", "joana silva"]);
    expect(parts.map((p) => p.text).join("")).toBe("Trabalhei com a Deloitte e a joana silva.");
  });
  it("verifier flags are names to confirm; not_verified is a line, never a name", () => {
    const v = flagViews("prep", [{ text: "Acme Labs", reason: "verifier" }, { text: "not verified", reason: "not_verified" }], []);
    expect(v.map((f) => f.text)).toEqual(["Acme Labs"]);
    expect(notVerifiedIn([{ text: "not verified", reason: "not_verified" }])).toBe(true);
    expect(notVerifiedIn([{ text: "Acme", reason: "verifier" }])).toBe(false);
  });
});
