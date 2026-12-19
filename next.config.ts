import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sin la "N" de Next en pantalla: tapa la navegación en la reunión.
  devIndicators: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  // El service worker nunca se guarda en caché: cada deploy llega al equipo en la próxima carga.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
