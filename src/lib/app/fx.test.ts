import { describe, expect, it } from "vitest";
import { pairSeries, parseEcbXml } from "./fx";

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope><Cube>
<Cube time='2026-11-10'><Cube currency='USD' rate='1.0700'/><Cube currency='GBP' rate='0.8500'/></Cube>
<Cube time="2026-11-07"><Cube currency="USD" rate="1.0600"/><Cube currency="GBP" rate="0.8400"/></Cube>
<Cube time='2026-11-06'><Cube currency='GBP' rate='0.8300'/></Cube>
</Cube></gesmes:Envelope>`;

describe("ECB parsing", () => {
  it("reads days, both quote styles, adds EUR=1", () => {
    const days = parseEcbXml(XML);
    expect(days).toHaveLength(3);
    expect(days[0]).toEqual({ date: "2026-11-10", rates: { EUR: 1, USD: 1.07, GBP: 0.85 } });
  });
  it("builds a cross pair oldest first, skipping days without both currencies", () => {
    const s = pairSeries(parseEcbXml(XML), "USD", "EUR");
    expect(s.map((p) => p.date)).toEqual(["2026-11-07", "2026-11-10"]);
    expect(s[1]!.rate).toBeCloseTo(1 / 1.07, 6);
    expect(pairSeries(parseEcbXml(XML), "GBP", "USD")[0]!.rate).toBeCloseTo(1.06 / 0.84, 6);
  });
  it("garbage in, nothing out", () => {
    expect(parseEcbXml("<html>error</html>")).toEqual([]);
  });
});
