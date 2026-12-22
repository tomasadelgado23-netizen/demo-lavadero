import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bricolage_Grotesque, Figtree, Geist_Mono } from "next/font/google";
import { RegistrarSW } from "@/components/RegistrarSW";
import { ReportarErrores } from "@/components/ReportarErrores";
import { NEGOCIO } from "@/lib/negocio";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-figtree" });
/** Solo para títulos: lo que ordena la pantalla. */
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "600"], variable: "--fuente-bricolage" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--fuente-geist-mono" });
/** Solo para la chapa: la tipografía de las patentes. */
const condensada = Barlow_Condensed({ subsets: ["latin"], weight: ["700"], variable: "--fuente-barlow-condensada" });

export const metadata: Metadata = {
  title: NEGOCIO,
  description: "Mostrador, caja y clientes de los dos locales.",
  robots: { index: false, follow: false },
  // Instalada en el iPad/iPhone: a pantalla completa, con su nombre y la barra de arriba oscura.
  appleWebApp: { capable: true, title: NEGOCIO, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
  // El --fondo de app/estilos/tema.css: la barra del navegador y de la app instalada.
  themeColor: "#141415",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${figtree.variable} ${bricolage.variable} ${mono.variable} ${condensada.variable} antialiased`}>
      <body>
        {children}
        <RegistrarSW />
        <ReportarErrores />
      </body>
    </html>
  );
}
