import type { MetadataRoute } from "next";
import { NEGOCIO } from "@/lib/negocio";

/** Para instalar la app en las tablets, las PC de los locales y el celular del dueño (S8). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NEGOCIO,
    short_name: NEGOCIO,
    description: "Mostrador, caja y clientes de los dos locales.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // El --fondo de app/estilos/tema.css: la app es oscura.
    background_color: "#141415",
    theme_color: "#141415",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
