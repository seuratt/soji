import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "src/lib/server-only-node.ts") } },
  test: { include: ["src/**/*.test.ts", "scripts/ai-worker/**/*.test.ts", "scripts/ai-eval/**/*.test.ts"], testTimeout: 20000 },
});
