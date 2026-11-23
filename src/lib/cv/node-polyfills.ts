/**
 * pdf.js (inside unpdf) needs Node 22+ (Iterator helpers, process.getBuiltinModule). package.json "engines" asks for >=22 and
 * Hostinger must build and run on Node 22: on Node 20 every PDF failed with "Iterator is not defined" (2026-11-11).
 * These two small polyfills only cover older 22.x releases. Harmless where they already exist.
 */
const P = Promise as unknown as Record<string, unknown>;
if (typeof P.withResolvers !== "function") {
  P.withResolvers = function withResolvers<T>() {
    let resolve!: (v: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((a, b) => {
      resolve = a;
      reject = b;
    });
    return { promise, resolve, reject };
  };
}
if (typeof P.try !== "function") {
  P.try = (fn: (...a: unknown[]) => unknown, ...args: unknown[]) => new Promise((r) => r(fn(...args)));
}
export {};
