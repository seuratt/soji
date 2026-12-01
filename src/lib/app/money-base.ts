/**
 * Dinheiro › Resumo › "Moeda base" (APP-539 B1): the options of the base-currency Select ("EUR · euro"), the account's
 * currency first, the rest in the order of FX_CURRENCIES. Pure, tested in money-base.test.ts.
 */
export type BaseCurrencyOption = { value: string; label: string };

export function baseCurrencyOptions(currencies: readonly string[], current: string, locale: string): BaseCurrencyOption[] {
  let names: Intl.DisplayNames | null = null;
  try {
    // The App's "pt" is European Portuguese ("Dólar canadiano", not "canadense").
    names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "currency" });
  } catch {
    names = null;
  }
  const label = (code: string) => {
    const n = names?.of(code);
    return n && n !== code ? `${code} · ${n}` : code;
  };
  const list = currencies.includes(current) ? [current, ...currencies.filter((c) => c !== current)] : [...currencies];
  return list.map((code) => ({ value: code, label: label(code) }));
}

/** Why the confirm button is unavailable, or null when the choice is a real change to a known currency. */
export function baseCurrencyBlock(currencies: readonly string[], current: string, next: string): "same" | "unknown" | null {
  if (!currencies.includes(next)) return "unknown";
  if (next === current) return "same";
  return null;
}
