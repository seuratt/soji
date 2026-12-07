/**
 * Stand-in for "server-only" outside Next (tsx scripts, vitest), where the marker package is not installed: Next itself
 * resolves "server-only" to its own copy and fails the build when a client component imports a module marked with it.
 * Mapped in tsconfig.json "paths" and vitest.config.ts (QA B round 12).
 */
export {};
