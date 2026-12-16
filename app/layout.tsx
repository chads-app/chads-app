import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Lato } from "next/font/google";
import "./globals.css";

const lato = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  variable: "--font-lato",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    `https://${process.env.NEXT_PUBLIC_SITE_DOMAIN ?? "chads.mx"}`
  ),
  title: "chads.mx — Una tarjeta inició la era digital. Esta la simplifica.",
  description:
    "Un chad era el diminuto recorte que encendía las primeras computadoras. Hoy, Chads convierte una sola tarjeta NFC en tu perfil digital, tu CRM y tus ventas — sin volver a reimprimir jamás.",
  openGraph: {
    title: "chads.mx — Una tarjeta inició la era digital. Esta la simplifica.",
    description:
      "Chads: simple, sencillo, sin complicaciones. Tarjetas NFC, CRM y ventas en tiempo real.",
    images: [{ url: "/chads-og.jpg", width: 1200, height: 630, alt: "chads.mx" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "chads.mx — Simple, sencillo, sin complicaciones.",
    images: ["/chads-og.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${lato.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#111111] antialiased">
        {children}
      </body>
    </html>
  );
}
