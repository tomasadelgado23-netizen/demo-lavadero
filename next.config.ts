import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sin la "N" de Next en pantalla: tapa la navegación en la reunión.
  devIndicators: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
