import { describe, expect, it } from "vitest";
import { CITIES, cityBySlug, cityHubPath, cityName, citiesOf } from "./cities";
import { cityHubContent } from "./city-copy";
import { techCopy } from "./copy";
import { groupOf } from "@/lib/sitemap-groups";

describe("Tech & Startups city hubs (SEO-24)", () => {
  it("finds the city in real location lines, whole words only, and checks the country", () => {
    expect(citiesOf("London, UK", ["GB"])).toEqual(["london"]);
    expect(citiesOf("Remote - London", [])).toEqual(["london"]);
    expect(citiesOf("London, Ontario, Canada", ["CA"])).toEqual([]);
    expect(citiesOf("London, ON", [])).toEqual([]);
    expect(citiesOf("New York, NY · San Francisco, CA", ["US"])).toEqual(["san-francisco", "new-york"]);
    expect(citiesOf("NYC", ["US"])).toEqual(["new-york"]);
    expect(citiesOf("Bengaluru, Karnataka, India", ["IN"])).toEqual(["bangalore"]);
    expect(citiesOf("Porto Alegre, Brazil", ["BR"])).toEqual([]);
    expect(citiesOf("Porto, Portugal", ["PT"])).toEqual(["porto"]);
    expect(citiesOf("Lisboa", ["PT"])).toEqual(["lisbon"]);
    expect(citiesOf("Parisian Office, Dallas", ["US"])).toEqual([]);
    expect(citiesOf("Paris, TX", ["US"])).toEqual([]);
    expect(citiesOf("München, Germany", ["DE"])).toEqual(["munich"]);
    expect(citiesOf("Berlin", ["worldwide"])).toEqual(["berlin"]);
  });

  it("covers the initial cities of the ticket, each with a unique slug", () => {
    for (const s of ["london", "berlin", "lisbon", "new-york", "bangalore", "san-francisco", "paris", "amsterdam"]) expect(cityBySlug(s)).not.toBeNull();
    expect(new Set(CITIES.map((c) => c.slug)).size).toBe(CITIES.length);
    expect(cityBySlug("atlantis")).toBeNull();
    expect(cityHubPath("london")).toBe("/jobs/tech-startups/city/london");
  });

  it("titles follow the searched form and the answer uses the hub's own numbers", () => {
    const f = { total: 42, modes: { remote: 10, hybrid: 20, onsite: 12 }, areas: { engineering: 25, other: 9, sales: 8 }, updatedAt: new Date("2026-11-28T00:00:00Z") };
    const en = cityHubContent("en", "London", f, techCopy("en").areas);
    expect(en.title).toBe("Startup jobs in London — remote, hybrid and on-site");
    expect(en.answer).toContain("42 open roles at startups and tech companies in London: 10 remote, 20 hybrid and 12 on-site, mostly in Engineering and Sales & Marketing.");
    const words = en.answer.split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(40);
    expect(words).toBeLessThanOrEqual(60);
    const lisbon = cityBySlug("lisbon")!;
    expect(cityHubContent("pt", cityName(lisbon, "pt"), f, techCopy("pt").areas).title).toBe("Vagas em startups em Lisboa — remotas, híbridas e presenciais");
    expect(cityHubContent("es", cityName(cityBySlug("london")!, "es"), f, techCopy("es").areas).title).toBe("Empleos en startups en Londres: remotos, híbridos y presenciales");
    expect(cityHubContent("de", cityName(cityBySlug("munich")!, "de"), f, techCopy("de").areas).title).toBe("Startup-Jobs in München — remote, hybrid und vor Ort");
  });

  it("puts city hubs in the lists sitemap group", () => {
    expect(groupOf("https://hiring.sojistudio.com/pt/jobs/tech-startups/city/lisbon")).toBe("lists-pt");
    expect(groupOf("https://hiring.sojistudio.com/jobs/tech-startups/some-role")).toBe("tech-en");
  });
});
