import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: unknown; scroll?: boolean }) => {
    delete rest.scroll;
    return h("a", { href, ...rest }, children as never);
  },
}));

import { Segmented } from "./segmented";
import { PageTabs } from "./page-tabs";
import { Field, Input } from "./field";
import { Select, radixSelectValue } from "./select";
import { Checkbox } from "./checkbox";
import { fadeFor, measureIndicator } from "./sliding-indicator";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = () => {};

describe("Segmented (APP-506)", () => {
  const opts = [
    { value: "a", label: "Para ti" },
    { value: "b", label: "Todas" },
  ];
  it("is a single-choice radio group with the label and the selected item checked", () => {
    const out = html(h(Segmented, { options: opts, value: "b", onChange: noop, ariaLabel: "Vista" }));
    expect(out).toContain('role="radiogroup"');
    expect(out).toContain('aria-label="Vista"');
    expect(out).toMatch(/data-state="on" role="radio" aria-checked="true"[^>]*><span>Todas/);
    expect(out).toMatch(/data-state="off" role="radio" aria-checked="false"[^>]*><span>Para ti/);
  });
  it("renders the indicator hidden from assistive tech and is not ready before measuring (no first-paint transition)", () => {
    const out = html(h(Segmented, { options: opts, value: "a", onChange: noop, ariaLabel: "Vista" }));
    expect(out).toContain('<span class="v2-seg-ind" aria-hidden="true">');
    expect(out).not.toContain("data-ready");
  });
});

describe("PageTabs (APP-506)", () => {
  it("is a nav of links with aria-current on the current tab", () => {
    const out = html(
      h(PageTabs, {
        ariaLabel: "Secções",
        value: "mov",
        hrefFor: (v: string) => `?tab=${v}`,
        tabs: [
          { value: "sum", label: "Resumo" },
          { value: "mov", label: "Movimentos" },
        ],
      }),
    );
    expect(out).toMatch(/^<nav aria-label="Secções"/);
    expect(out).toMatch(/<a href="\?tab=mov"[^>]*aria-current="page"/);
    expect(out).toMatch(/<a href="\?tab=sum"(?![^>]*aria-current)/);
    expect(out).not.toContain('role="tab"');
  });
});

describe("Field + Input (APP-506)", () => {
  it("wires label, hint and error to the input", () => {
    const out = html(h(Field, { id: "v", label: "Valor", hint: "Em euros", error: "Obrigatório", children: h(Input, {}) }));
    expect(out).toContain('<label class="v2-field-label" id="v-label" for="v">Valor</label>');
    expect(out).toMatch(/<input id="v"[^>]*aria-invalid="true"[^>]*aria-describedby="v-error v-hint"/);
    expect(out).toContain('id="v-error"');
    expect(out).toMatch(/<svg[^>]*aria-hidden="true"/); // error icon, not colour alone
    expect(out).toContain("data-invalid");
  });
  it("without error has no aria-invalid; disabled reaches the input", () => {
    const out = html(h(Field, { id: "d", label: "Data", disabled: true, children: h(Input, {}) }));
    expect(out).not.toContain("aria-invalid");
    expect(out).toMatch(/<input id="d" disabled=""/);
  });
});

describe("Select (APP-506)", () => {
  const options = [
    { value: "EUR", label: "Euro" },
    { value: "USD", label: "Dólar" },
  ];
  it("server HTML is one native select (mobile-first) with the field id, name and required", () => {
    const out = html(h(Field, { id: "cur", label: "Moeda", required: true, children: h(Select, { options, value: "USD", onValueChange: noop, name: "currency" }) }));
    expect(out).toContain('data-mode="native"');
    expect(out).toMatch(/<select id="cur" name="currency" required=""/);
    expect(out).toMatch(/<option value="USD" selected="">Dólar<\/option>/);
    expect(out.match(/<select/g)?.length).toBe(1);
    expect(out).not.toContain("v2-select-trigger");
  });
  it("empty value shows the placeholder option", () => {
    const out = html(h(Select, { options, value: "", onValueChange: noop, placeholder: "Escolher…", "aria-label": "Moeda" }));
    expect(out).toContain('<option value="" disabled="" selected="">Escolher…</option>');
    expect(out).toContain('aria-label="Moeda"');
  });
});

describe("Field required (APP-506)", () => {
  it("passes required and aria-required to the Input", () => {
    const out = html(h(Field, { id: "n", label: "Nome", required: true, children: h(Input, {}) }));
    expect(out).toMatch(/<input id="n" required="" aria-required="true"/);
  });
  it("passes required to the Checkbox", () => {
    const out = html(h(Field, { id: "t", label: "Termos", required: true, children: h(Checkbox, { label: "Aceito" }) }));
    expect(out).toMatch(/role="checkbox"[^>]*aria-required="true"/);
  });
});

describe("Checkbox unavailable with a reason (APP-515)", () => {
  it("stays focusable: aria-disabled, no native disabled, described by the visible reason", () => {
    const out = html(h(Checkbox, { "aria-label": "Comparar", unavailableReasonId: "why" }));
    expect(out).toMatch(/role="checkbox"[^>]*aria-describedby="why"/);
    expect(out).toMatch(/role="checkbox"[^>]*aria-disabled="true"/);
    expect(out).toMatch(/data-unavailable=""/);
    expect(out).not.toMatch(/role="checkbox"[^>]*\sdisabled=""/);
  });
  it("native disabled wins over the reason", () => {
    const out = html(h(Checkbox, { "aria-label": "Comparar", unavailableReasonId: "why", disabled: true }));
    expect(out).not.toMatch(/aria-disabled="true"/);
    expect(out).toMatch(/disabled=""/);
  });
});

describe("Checkbox (APP-506)", () => {
  it("is a Radix checkbox; with label the text is a label for it", () => {
    const out = html(h(Checkbox, { label: "Só as que posso", defaultChecked: true }));
    expect(out).toMatch(/<button type="button" role="checkbox" aria-checked="true"[^>]*id="([^"]+)"/);
    const id = out.match(/role="checkbox"[^>]*id="([^"]+)"/)?.[1];
    expect(out).toContain(`<label for="${id}" class="v2-check-label">Só as que posso</label>`);
  });
});

describe("measureIndicator (APP-506)", () => {
  it("reads offsetLeft/offsetWidth of the selected element, null when missing", () => {
    const el = { offsetLeft: 42, offsetWidth: 90 } as HTMLElement;
    const root = { querySelector: () => el } as unknown as HTMLElement;
    expect(measureIndicator(root, "x")).toEqual({ x: 42, w: 90 });
    expect(measureIndicator({ querySelector: () => null } as unknown as HTMLElement, "x")).toBeNull();
    expect(measureIndicator(null, "x")).toBeNull();
  });
});

describe("fadeFor (APP-506)", () => {
  it("fades only the side with hidden content", () => {
    expect(fadeFor(0, 300, 300)).toBeUndefined();
    expect(fadeFor(0, 300, 500)).toBe("end");
    expect(fadeFor(100, 300, 500)).toBe("both");
    expect(fadeFor(200, 300, 500)).toBe("start");
  });
});

describe("Select stays controlled (APP-507 fix of APP-506)", () => {
  it("hands Radix a string from the first render, empty for no choice", () => {
    expect(radixSelectValue("")).toBe("");
    expect(radixSelectValue(undefined)).toBe("");
    expect(radixSelectValue(null)).toBe("");
    expect(radixSelectValue("usd")).toBe("usd");
  });
});
