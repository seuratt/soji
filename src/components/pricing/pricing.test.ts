import { describe, expect, it } from "vitest";
import { acceptParts, contrast, pickerModel } from "./plan-model";
import { legalHrefs, pickerCopy } from "./picker-copy";
import { pickerHref, proPickerHtml, withHeroGrain, withPlanPicker } from "./pro-picker-html";

const pt = pickerCopy("pt");
const model = pickerModel({ locale: "pt", intl: "pt-PT", anchor: true, copy: pt });

describe("plan picker model", () => {
  it("lists the four Onda B periods, each with a free and a paid row", () => {
    expect(model.map((p) => p.id)).toEqual(["month", "quarter", "year", "pass"]);
    expect(model.map((p) => p.label)).toEqual(["Mensal", "Trimestral", "Anual", "Passe 7 dias"]);
    for (const p of model) expect(p.rows.map((r) => r.tier)).toEqual(p.id === "pass" ? ["free", "pass"] : ["free", "paid", "pass"]);
  });

  it("monthly: 29 € struck → 19 €, a 10 € discount line and a 19 € total", () => {
    const m = model[0]!.rows[1];
    expect(m.price).toMatch(/^19\s?€$/);
    expect(m.was).toMatch(/^29\s?€$/);
    expect(m.lines.map((l) => l.value)).toEqual([expect.stringMatching(/29/), expect.stringMatching(/−10\s?€/)]);
    expect(m.total.value).toMatch(/19/);
    expect(m.includes.join(" ")).toMatch(/40 créditos IA por mês/);
  });

  it("Pro AI credits follow the period (Pedro 2026-12-15): monthly 40, quarterly 50, yearly 60 a month; pass 10", () => {
    const credits = (id: string) => model.find((p) => p.id === id)!.rows[1].includes.find((x) => /créditos IA/.test(x));
    expect(credits("month")).toBe("40 créditos IA por mês");
    expect(credits("quarter")).toBe("50 créditos IA por mês");
    expect(credits("year")).toBe("60 créditos IA por mês");
    expect(credits("pass")).toBe("10 créditos IA");
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) {
      const m = pickerModel({ locale: l, intl: "en-GB", anchor: true, copy: pickerCopy(l) });
      for (const p of m) for (const r of p.rows) expect(r.includes.join(" ")).not.toMatch(/[{}]/);
      expect(m.find((p) => p.id === "year")!.rows[1].includes.join(" ")).toMatch(/\b60\b/);
    }
    const html = proPickerHtml(model, pt, { locale: "pt", appPrefix: "/pt/app" });
    for (const n of ["40", "50", "60"]) expect(html).toContain(`${n} créditos IA por mês`);
  });

  it("quarter 45 € (was 87 €), pass 6,90 € with no old price and 10 credits", () => {
    expect(model[1]!.rows[1].price).toMatch(/45/);
    expect(model[1]!.rows[1].was).toMatch(/87/);
    const pass = model[3]!.rows[1];
    expect(pass.price).toMatch(/6,90/);
    expect(pass.was).toBeNull();
    expect(pass.lines).toHaveLength(1);
    expect(pass.includes.join(" ")).toMatch(/10 créditos IA/);
  });

  it("free row: 0 €, 15 jobs + 10 applications a week, 3 AI credits", () => {
    const f = model[0]!.rows[0];
    expect(f.total.value).toMatch(/0\s?€/);
    expect(f.includes).toEqual(["15 vagas por semana na App", "10 candidaturas por semana", "3 créditos IA"]);
  });

  it("anchor off removes every struck price and discount line", () => {
    const off = pickerModel({ locale: "pt", intl: "pt-PT", anchor: false, copy: pt });
    for (const p of off) {
      expect(p.rows[1].was).toBeNull();
      expect(p.rows[1].lines).toHaveLength(1);
    }
  });

  it("only the periods asked for (the App lists what the billing page offers)", () => {
    expect(pickerModel({ locale: "en", intl: "en-GB", anchor: true, copy: pickerCopy("en"), periods: ["month", "pass"] }).map((p) => p.id)).toEqual(["month", "pass"]);
  });

  it("splits the accept sentence around both links in every language", () => {
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) {
      const a = acceptParts(pickerCopy(l).accept);
      expect(`${a.before}${a.between}${a.after}`).not.toMatch(/[{}]/);
    }
    expect(acceptParts(pt.accept)).toMatchObject({ before: "Aceito os ", between: " e a ", after: "", termsFirst: true });
  });

  it("legal links follow the as-needed locale prefix", () => {
    expect(legalHrefs("en")).toEqual({ terms: "/terms", privacy: "/privacy" });
    expect(legalHrefs("pt")).toEqual({ terms: "/pt/terms", privacy: "/pt/privacy" });
  });
});

describe("/pro picker markup", () => {
  const html = proPickerHtml(model, pt, { locale: "pt", appPrefix: "/pt/app" });

  it("keeps every price in the server HTML (SEO) and the same sign-up links as the old cards", () => {
    for (const s of ["19", "29", "45", "87", "190", "290", "6,90"]) expect(html).toContain(s);
    expect(pickerHref("/pt/app", "month")).toBe("/pt/app/register?src=pro_monthly");
    expect(pickerHref("/pt/app", "year")).toBe("/pt/app/register?src=pro_yearly&plan=yearly");
    expect(html).toContain('data-href="/pt/app/register?src=pro_quarterly"');
    expect(html).toContain('data-href="/pt/app/register?src=pro_pass"');
    expect(html).toContain('data-href="/pt/app/register?src=pro_free"');
  });

  it("the main button starts disabled behind the terms box, with links to the legal pages", () => {
    expect(html).toMatch(/class="btn btn-p pp-cta" href="\/pt\/app\/register\?src=pro_monthly" aria-disabled="true"/);
    expect(html).toContain('id="pp-accept"');
    expect(html).toContain('href="/pt/terms"');
    expect(html).toContain('href="/pt/privacy"');
    expect(html).toContain("Continuar para pagamento");
  });

  it("only the chosen period and summary are visible at first", () => {
    expect(html.match(/<fieldset class="pp-rowset"[^>]*>/g)!.filter((t) => !t.includes("hidden"))).toHaveLength(1);
    expect(html.match(/<div class="pp-sum-body"[^>]*>/g)!.filter((t) => !t.includes("hidden"))).toEqual(['<div class="pp-sum-body" data-pp-for="month">']);
  });

  it("replaces the toggle and the cards, keeping the terms line", () => {
    const tpl = '<h2>x</h2>\n  <div style="text-align:center"><div class="seg" role="group"></div></div>\n  <div class="plans b3"><div class="plan">old</div></div>\n  <p class="terms">t</p>';
    const out = withPlanPicker(tpl, "<PICKER>");
    expect(out).toContain("<PICKER>");
    expect(out).not.toContain('class="seg"');
    expect(out).not.toContain("old");
    expect(out).toContain('<p class="terms">t</p>');
    expect(withPlanPicker("<p>no block</p>", "<PICKER>")).toBe("<p>no block</p>");
  });

  it("adds the grain layer to the hero once", () => {
    const once = withHeroGrain('<section class="hero"><div class="wrap"></div></section>');
    expect(once).toContain('<section class="hero pp-hero"><div class="pp-grain" aria-hidden="true">');
    expect(withHeroGrain(once)).toBe(once);
  });
});

describe("hero gradient contrast", () => {
  // Worst case: the two strongest blobs of pricing.css (.22 indigo, .14 violet, .06 conic) stacked on the page background.
  const over = (bg: number[], c: number[], a: number) => bg.map((v, i) => Math.round(c[i]! * a + v * (1 - a)));
  const hex = (c: number[]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  const peak = hex(over(over(over([13, 14, 20], [84, 87, 229], 0.22), [139, 92, 246], 0.14), [84, 87, 229], 0.06));

  it("muted and body text stay ≥ 4.5:1 on the brightest spot", () => {
    expect(contrast("#9ba0b4", peak)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#f3f4f7", peak)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("7-day pass in every period (Pedro 2026-12-14)", () => {
  it("month, 3 months and year show free, the plan and the pass; the pass row links to the pass sign-up", () => {
    for (const p of model.slice(0, 3)) expect(p.rows.map((r) => r.name)).toEqual([pt.free.name, pt.proName, pt.passName]);
    const html = proPickerHtml(model, pt, { locale: "pt", appPrefix: "/pt/app" });
    expect(html.match(/name="pp-row-month" value="pass" data-href="\/pt\/app\/register\?src=pro_pass"/g)).toHaveLength(1);
    expect(html.match(/data-pp-for="pass"/g)).toHaveLength(1);
  });
});
