/**
 * Makes the /pro plan picker (`pro-picker-html.ts`) interactive: the period switch shows that period's rows (keeping the
 * free/paid choice), the selected row gets its corner brackets and its summary, and the main button only works once the
 * terms box is ticked. The button keeps the sign-up link of the chosen option. Returns a cleanup.
 */
export function mountPlanPicker(root: HTMLElement): () => void {
  const pp = root.querySelector<HTMLElement>("[data-pp]");
  if (!pp) return () => {};
  const cta = pp.querySelector<HTMLAnchorElement>("[data-pp-cta]");
  const box = pp.querySelector<HTMLInputElement>("#pp-accept");
  const hint = pp.querySelector<HTMLElement>("#pp-hint");
  const label = cta?.querySelector("span");

  const state = { period: pp.dataset.period ?? "month", tier: pp.dataset.tier ?? "paid" };

  const sync = () => {
    pp.dataset.period = state.period;
    pp.dataset.tier = state.tier;
    pp.querySelectorAll<HTMLElement>(".pp-seg-item").forEach((el) => {
      const on = el.querySelector("input")?.value === state.period;
      el.toggleAttribute("data-on", on);
    });
    let href: string | null = null;
    pp.querySelectorAll<HTMLFieldSetElement>(".pp-rowset").forEach((set) => {
      const active = set.dataset.ppPeriod === state.period;
      set.hidden = !active;
      // The pass tab has no "paid" row: there the plan choice is the pass.
      const tier = set.dataset.ppPeriod === "pass" && state.tier === "paid" ? "pass" : state.tier;
      set.querySelectorAll<HTMLLabelElement>(".pp-row").forEach((row) => {
        const input = row.querySelector("input");
        const on = input?.value === tier;
        if (input) input.checked = on;
        row.toggleAttribute("data-on", on);
        if (on && active) href = input?.dataset.href ?? null;
      });
    });
    const key = state.tier === "free" ? "free" : state.tier === "pass" || state.period === "pass" ? "pass" : state.period;
    pp.querySelectorAll<HTMLElement>("[data-pp-for]").forEach((el) => {
      el.hidden = el.dataset.ppFor !== key;
    });
    if (cta) {
      if (href) cta.href = href;
      if (label) label.textContent = (state.tier === "free" ? pp.dataset.ctaFree : pp.dataset.cta) ?? label.textContent;
    }
    gate();
  };

  const gate = () => {
    const ok = !!box?.checked;
    if (cta) cta.setAttribute("aria-disabled", ok ? "false" : "true");
    if (hint) hint.hidden = ok;
  };

  const onChange = (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.name === "pp-period") state.period = t.value;
    else if (t.name.startsWith("pp-row-")) state.tier = t.value;
    else if (t === box) return gate();
    else return;
    sync();
  };
  const onClick = (e: MouseEvent) => {
    if (cta?.getAttribute("aria-disabled") === "true") {
      e.preventDefault();
      box?.focus();
    }
  };

  pp.addEventListener("change", onChange);
  cta?.addEventListener("click", onClick);
  sync();
  return () => {
    pp.removeEventListener("change", onChange);
    cta?.removeEventListener("click", onClick);
  };
}
