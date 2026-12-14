import type { Metadata } from "next";
import { LandingPage } from "@/components/landing-page";

export const metadata: Metadata = {
  title: "chads.mx — Tarjetas NFC y Tarjetas Digitales en México",
  description:
    "Una tarjeta inició la era digital. Esta la simplifica. Convierte una tarjeta NFC, llavero o Mini Tótem en tu perfil digital, CRM y atribución de ventas en México.",
  keywords: [
    "tarjetas NFC México",
    "tarjeta de presentación digital",
    "tarjetas NFC para empresas",
    "Mini Tótem NFC",
    "CRM equipos comerciales",
    "chads.mx",
  ],
  alternates: {
    canonical: "https://chads.mx",
    types: {
      "text/markdown": "https://chads.mx/llms.txt",
      "application/rss+xml": "https://chads.mx/feed.xml",
    },
  },
  openGraph: {
    type: "website",
    url: "https://chads.mx",
    siteName: "chads.mx",
    locale: "es_MX",
    title: "chads.mx — Tarjetas NFC y Tarjetas Digitales en México",
    description:
      "Chads: simple, sencillo, sin complicaciones. Tarjetas digitales, hardware NFC, Mini CRM y atribución retail para Shopify y Tiendanube.",
    images: [{ url: "/chads-og.jpg", width: 1024, height: 571, alt: "chads.mx" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "chads.mx — Tarjetas NFC y Tarjetas Digitales en México",
    description:
      "Una tarjeta inició la era digital. Esta la simplifica. Chads: simple, sencillo, sin complicaciones.",
    images: ["/chads-og.jpg"],
  },
};

const HOMEPAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://chads.mx/#organization",
      name: "chads.mx",
      legalName: "Chads México",
      url: "https://chads.mx",
      logo: {
        "@type": "ImageObject",
        url: "https://chads.mx/chads-logo.png",
      },
      description:
        "Plataforma mexicana de tarjetas de presentación digitales, hardware NFC (tarjetas, llaveros y Mini Tótem), Mini CRM y atribución de ventas entre tienda física y e-commerce.",
      email: "hola@chads.mx",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Monterrey",
        addressRegion: "Nuevo León",
        postalCode: "64000",
        addressCountry: "MX",
      },
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer service",
          email: "hola@chads.mx",
          areaServed: "MX",
          availableLanguage: ["Spanish", "English"],
        },
        {
          "@type": "ContactPoint",
          contactType: "sales",
          email: "ventas@chads.mx",
          areaServed: "MX",
          availableLanguage: ["Spanish", "English"],
        },
      ],
      knowsAbout: [
        "Tarjetas de presentación NFC",
        "Tarjetas digitales con QR",
        "Mini CRM comercial",
        "Equipos de ventas B2B",
        "Atribución omnicanal Shopify y Tiendanube",
        "Mini Tótem NFC de mostrador",
      ],
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://chads.mx/#product",
      name: "Chads — Plataforma de Tarjetas NFC y CRM",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      url: "https://chads.mx",
      publisher: { "@id": "https://chads.mx/#organization" },
      description:
        "Tarjetas digitales, tarjetas NFC, llaveros y Mini Tótems con Mini CRM, reasignación B2B en 1 clic y atribución de ventas en Shopify y Tiendanube.",
      offers: [
        {
          "@type": "Offer",
          name: "Chad Free",
          price: "0",
          priceCurrency: "MXN",
          url: "https://chads.mx/register?plan=free",
          availability: "https://schema.org/InStock",
        },
        {
          "@type": "Offer",
          name: "Chad Solo",
          price: "199",
          priceCurrency: "MXN",
          url: "https://chads.mx/store?plan=solo",
          availability: "https://schema.org/InStock",
        },
        {
          "@type": "Offer",
          name: "Chad Teams",
          price: "890",
          priceCurrency: "MXN",
          url: "https://chads.mx/store?plan=teams",
          availability: "https://schema.org/InStock",
        },
        {
          "@type": "Offer",
          name: "Omni Chad",
          price: "2490",
          priceCurrency: "MXN",
          url: "https://chads.mx/store?plan=omni",
          availability: "https://schema.org/InStock",
        },
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://chads.mx/#website",
      url: "https://chads.mx",
      name: "chads.mx",
      publisher: { "@id": "https://chads.mx/#organization" },
      inLanguage: "es-MX",
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_JSON_LD) }}
      />
      <LandingPage />
    </>
  );
}
