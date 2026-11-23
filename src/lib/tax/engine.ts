/** Marginal brackets: [upper bound of the slice, rate]. The last bound is Infinity. */
export type Brackets = ReadonlyArray<readonly [number, number]>;

export function progressive(x: number, brackets: Brackets): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of brackets) {
    if (x <= lower) break;
    tax += (Math.min(x, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);
export const pos = (x: number) => Math.max(0, x);
