import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { NEGOCIO } from "@/lib/negocio";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--fuente-barlow",
});
const condensada = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--fuente-barlow-condensada",
});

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
    <html lang="es-AR" className={`${barlow.variable} ${condensada.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
