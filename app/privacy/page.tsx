import type { Metadata } from "next";
import Link from "next/link";
import { ChadsLogo } from "@/components/chads-logo";

export const metadata: Metadata = {
  title: "Aviso de Privacidad Integral — chads.mx",
  description:
    "Aviso de Privacidad Integral de chads.mx conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) en México.",
  alternates: {
    canonical: "https://chads.mx/privacy",
  },
  openGraph: {
    title: "Aviso de Privacidad | chads.mx",
    description:
      "Conoce cómo recopilamos, protegemos y resguardamos tus datos personales y la información de tus tarjetas digitales NFC en chads.mx.",
    url: "https://chads.mx/privacy",
    type: "website",
    siteName: "chads.mx",
    locale: "es_MX",
  },
};

export default function PrivacyPage() {
  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[14px] md:flex"
          >
            <Link href="/" className="text-slate-600 transition-colors hover:text-[#111111]">
              Inicio
            </Link>
            <Link href="/#precios" className="text-slate-600 transition-colors hover:text-[#111111]">
              Precios
            </Link>
            <Link href="/blog" className="text-slate-600 transition-colors hover:text-[#111111]">
              Blog
            </Link>
            <Link href="/about" className="text-slate-600 transition-colors hover:text-[#111111]">
              Nosotros
            </Link>
            <Link href="/contact" className="text-slate-600 transition-colors hover:text-[#111111]">
              Contacto
            </Link>
          </nav>

          <Link
            href="/store?plan=solo"
            className="inline-flex items-center rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.6)] transition-all hover:bg-[#C2410C]"
          >
            Solicitar Tarjeta
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">
        <article className="rounded-3xl border border-slate-200/90 bg-white p-8 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.08)] sm:p-12">
          <p className="text-[12px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
            Cumplimiento LFPDPPP · México
          </p>
          <h1 className="mt-3 text-[32px] font-black tracking-[-0.03em] text-[#111111] sm:text-[42px]">
            Aviso de Privacidad Integral
          </h1>
          <p className="mt-3 text-[14px] text-slate-500">
            Última actualización: diciembre de 2026 · Responsable: chads.mx (Monterrey, Nuevo León,
            México)
          </p>

          <div className="mt-8 space-y-7 text-[15px] leading-[1.75] text-slate-700">
            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                1. Identidad y domicilio del responsable
              </h2>
              <p className="mt-2">
                <strong>chads.mx</strong>, con domicilio operativo en Monterrey, Nuevo León, México,
                es responsable del tratamiento y protección de los datos personales que recaba a
                través de sus sitios web (<code>chads.mx</code>, <code>app.chads.mx</code> e{" "}
                <code>id.chads.mx</code>), tarjetas físicas NFC, llaveros y Mini Tótems, de
                conformidad con la Ley Federal de Protección de Datos Personales en Posesión de los
                Particulares (LFPDPPP) y su Reglamento.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                2. Datos personales que recopilamos
              </h2>
              <p className="mt-2">
                Dependiendo de los servicios contratados (Chad Free, Chad Solo, Chad Teams o Chads
                Enterprise), podemos recabar las siguientes categorías de datos:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Datos de identificación y contacto:</strong> nombre completo, puesto,
                  empresa, correo electrónico, número telefónico, WhatsApp y enlaces profesionales
                  que decidas publicar en tu perfil digital.
                </li>
                <li>
                  <strong>Datos de envío y facturación:</strong> dirección de entrega en México,
                  RFC, razón social y uso de CFDI 4.0 cuando solicitas hardware NFC o suscripciones.
                </li>
                <li>
                  <strong>Datos de interacción NFC y analítica comercial:</strong> fecha y hora de
                  toques o escaneos QR, clics en botones del perfil, formularios de intercambio de
                  contacto enviados voluntariamente por prospectos y métricas agregadas de atribución
                  para cuentas empresariales.
                </li>
              </ul>
              <p className="mt-2">
                <strong>chads.mx</strong> no almacena números completos de tarjetas bancarias ni
                códigos CVV; los pagos se procesan mediante pasarelas certificadas PCI-DSS.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                3. Finalidades del tratamiento
              </h2>
              <p className="mt-2">Utilizamos tus datos personales para las siguientes finalidades primarias:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>Crear, alojar y mostrar tu tarjeta digital pública y archivo de contacto vCard.</li>
                <li>Fabricar, personalizar y enviar tus tarjetas NFC, llaveros o Mini Tótems.</li>
                <li>
                  Proveer herramientas de CRM personal, CRM compartido para equipos B2B y
                  reportes de atribución en cuentas Chads Enterprise.
                </li>
                <li>Emitir comprobantes fiscales CFDI 4.0 y brindar soporte técnico y comercial.</li>
                <li>Prevenir usos fraudulentos y garantizar la seguridad de nuestra infraestructura.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                4. Transferencias y resguardo de datos
              </h2>
              <p className="mt-2">
                Tus datos personales se resguardan en infraestructura en la nube con cifrado en
                tránsito (HTTPS/TLS) y controles de acceso basados en roles. Solo compartimos datos
                estrictamente necesarios con proveedores de logística para la entrega física de tus
                pedidos, pasarelas de pago y servicios de alojamiento técnico bajo acuerdos de
                confidencialidad. Nunca vendemos ni alquilamos bases de datos de usuarios o leads a
                terceros.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                5. Ejercicio de derechos ARCO y revocación
              </h2>
              <p className="mt-2">
                En cualquier momento puedes ejercer tus derechos de{" "}
                <strong>Acceso, Rectificación, Cancelación y Oposición (ARCO)</strong>, así como
                revocar tu consentimiento o solicitar la eliminación definitiva de tu cuenta,
                enviando un correo electrónico a{" "}
                <a
                  href="mailto:privacidad@chads.mx"
                  className="font-bold text-[#FF5500] hover:underline"
                >
                  privacidad@chads.mx
                </a>{" "}
                indicando tu nombre, correo registrado y la solicitud concreta. Atenderemos tu
                petición en un plazo máximo de 20 días hábiles conforme a la legislación vigente.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                6. Uso de cookies y tecnologías similares
              </h2>
              <p className="mt-2">
                Utilizamos cookies esenciales de autenticación para mantener sesiones seguras en{" "}
                <code>app.chads.mx</code> y tecnologías de atribución de primera parte
                exclusivamente en comercios autorizados bajo el plan Chads Enterprise. Puedes gestionar o
                deshabilitar cookies en cualquier momento desde la configuración de tu navegador.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                7. Cambios al Aviso de Privacidad
              </h2>
              <p className="mt-2">
                Cualquier actualización a este Aviso de Privacidad será publicada en{" "}
                <Link href="/privacy" className="font-bold text-[#FF5500] hover:underline">
                  https://chads.mx/privacy
                </Link>
                . Para consultas adicionales puedes escribirnos a{" "}
                <a
                  href="mailto:hola@chads.mx"
                  className="font-bold text-[#FF5500] hover:underline"
                >
                  hola@chads.mx
                </a>
                .
              </p>
            </section>
          </div>
        </article>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-[13px] text-slate-600 sm:px-8">
          <div className="flex items-center gap-2.5">
            <ChadsLogo variant="lockup" size="xs" />
            <span className="text-slate-300">•</span>
            <span>Simple, sencillo, sin complicaciones.</span>
          </div>
          <nav aria-label="Enlaces legales e institucionales" className="flex flex-wrap items-center gap-5">
            <Link href="/blog" className="hover:text-[#111111]">Blog</Link>
            <Link href="/about" className="hover:text-[#111111]">Nosotros</Link>
            <Link href="/contact" className="hover:text-[#111111]">Contacto</Link>
            <Link href="/privacy" className="font-bold text-[#111111]">Privacidad</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
