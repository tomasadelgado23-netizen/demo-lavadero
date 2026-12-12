import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bricolage_Grotesque, Figtree, Geist_Mono } from "next/font/google";
import { NEGOCIO } from "@/lib/negocio";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-figtree" });
/** Solo para títulos: lo que ordena la pantalla. */
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "600"], variable: "--fuente-bricolage" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--fuente-geist-mono" });
/** Solo para la chapa: la tipografía de las patentes. */
const condensada = Barlow_Condensed({ subsets: ["latin"], weight: ["700"], variable: "--fuente-barlow-condensada" });

export const metadata: Metadata = {
  title: `${NEGOCIO} · Demo`,
  description: "Demo con datos ficticios: aviso de auto listo, recompra y reporte de los dos locales.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${figtree.variable} ${bricolage.variable} ${mono.variable} ${condensada.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
