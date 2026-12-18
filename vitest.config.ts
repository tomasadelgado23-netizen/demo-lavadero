import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Sin DOM a propósito: todo lo que decide vive en lib/ y es puro.
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    // Los tests de lib/servidor arrancan cada uno su PGlite (Postgres en WASM).
    // En paralelo se pisan por memoria y el beforeAll pasa los 10 s del hook;
    // en serie hay uno solo vivo, y el techo de 30 s cubre una máquina cargada.
    fileParallelism: false,
    hookTimeout: 30_000,
  },
});
