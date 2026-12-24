import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Only this folder's tests: worktrees under .claude/ hold copies of them.
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
