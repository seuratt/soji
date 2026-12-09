import { describe, expect, it } from "vitest";
import { placeOnly } from "./text";

describe("placeOnly", () => {
  it("drops the remote word and any separator left behind", () => {
    expect(placeOnly("Remote · Argentina")).toBe("Argentina");
    expect(placeOnly("Remote • Argentina")).toBe("Argentina");
    expect(placeOnly("Argentina · Remote")).toBe("Argentina");
    expect(placeOnly("Remote - Spain")).toBe("Spain");
    expect(placeOnly("Remote (EU)")).toBe("EU");
    expect(placeOnly("Remote")).toBe("Global");
    expect(placeOnly("Lisbon, Portugal")).toBe("Lisbon, Portugal");
  });
});
