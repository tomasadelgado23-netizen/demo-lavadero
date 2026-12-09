import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Sin DOM a propósito: todo lo que decide vive en lib/ y es puro.
  test: { environment: "node", include: ["lib/**/*.test.ts"] },
});
