import type { Metadata } from "next";
import Link from "next/link";
import { ChadsLogo } from "@/components/chads-logo";

export const metadata: Metadata = {
  title: "Términos y Condiciones de Servicio — chads.mx",
  description:
    "Términos y Condiciones de uso de la plataforma SaaS, perfiles digitales, tarjetas físicas NFC y servicios empresariales de chads.mx en México.",
  alternates: {
    canonical: "https://chads.mx/terms",
  },
  openGraph: {
    title: "Términos y Condiciones | chads.mx",
    description:
      "Condiciones de servicio para el uso de tarjetas digitales, hardware NFC y herramientas comerciales de chads.mx.",
    url: "https://chads.mx/terms",
    type: "website",
    siteName: "chads.mx",
    locale: "es_MX",
  },
};

export default function TermsPage() {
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
            <Link
              href="/"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Inicio
            </Link>
            <Link
              href="/#precios"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Precios
            </Link>
            <Link
              href="/blog"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Blog
            </Link>
            <Link
              href="/privacy"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Privacidad
            </Link>
            <Link
              href="/contact"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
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
            Condiciones de Servicio · México
          </p>
          <h1 className="mt-3 text-[32px] font-black tracking-[-0.03em] text-[#111111] sm:text-[42px]">
            Términos y Condiciones de Servicio
          </h1>
          <p className="mt-3 text-[14px] text-slate-500">
            Última actualización: diciembre de 2026 · chads.mx (Monterrey, Nuevo
            León, México)
          </p>

          <div className="mt-8 space-y-7 text-[15px] leading-[1.75] text-slate-700">
            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                1. Aceptación de los términos
              </h2>
              <p className="mt-2">
                Al crear una cuenta, activar una tarjeta física NFC o utilizar
                los servicios de <strong>chads.mx</strong> (incluidos los
                dominios <code>chads.mx</code>, <code>app.chads.mx</code> e{" "}
                <code>id.chads.mx</code>), aceptas estos Términos y Condiciones
                de Servicio y nuestro{" "}
                <Link
                  href="/privacy"
                  className="font-bold text-[#FF5500] underline underline-offset-2"
                >
                  Aviso de Privacidad
                </Link>
                .
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                2. Descripción del servicio
              </h2>
              <p className="mt-2">
                <strong>chads.mx</strong> ofrece perfiles digitales
                compartibles, dispositivos físicos con tecnología NFC (tarjetas,
                llaveros, stickers y tótems), herramientas de gestión de
                contactos (CRM), agenda de citas, gestión de equipos comerciales
                y atribución omnicanal bajo los planes Chad Free, Chad Solo,
                Chad Teams y Chads Enterprise.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                3. Cuentas y tarjetas oficiales NFC
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  Eres responsable de la veracidad de la información publicada
                  en tu perfil digital y de la seguridad de tus credenciales de
                  acceso (correo, contraseña o inicio de sesión con Google).
                </li>
                <li>
                  Solo las tarjetas y dispositivos NFC oficiales emitidos por{" "}
                  <strong>chads.mx</strong> pueden vincularse y configurarse en
                  la plataforma mediante su código serial y PIN de activación.
                </li>
                <li>
                  Queda prohibido utilizar los perfiles o enlaces de chads.mx
                  para actividades ilícitas, suplantación de identidad, fraude o
                  distribución de software malicioso.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                4. Pagos, envíos y facturación
              </h2>
              <p className="mt-2">
                Los precios mostrados en <code>chads.mx/store</code> están
                expresados en Pesos Mexicanos (MXN). Los pagos se procesan de
                forma segura a través de pasarelas certificadas y los envíos
                físicos dentro de México se gestionan mediante paqueterías
                aliadas. Las suscripciones mensuales o add-ons de IA pueden
                cancelarse en cualquier momento antes del siguiente ciclo de
                facturación.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                5. Propiedad intelectual y disponibilidad
              </h2>
              <p className="mt-2">
                El software, diseño, marcas y logotipos de{" "}
                <strong>chads.mx</strong> son propiedad exclusiva de Chads. Cada
                usuario conserva la titularidad de su nombre, fotografía,
                logotipos e información comercial que cargue en su perfil.
                Trabajamos para mantener la plataforma disponible 24/7, aunque
                pueden presentarse ventanas breves de mantenimiento técnico.
              </p>
            </section>

            <section>
              <h2 className="text-[19px] font-black text-[#111111]">
                6. Contacto y jurisdicción
              </h2>
              <p className="mt-2">
                Para cualquier duda, soporte o solicitud relacionada con estos
                términos, escríbenos a{" "}
                <a
                  href="mailto:hola@chads.mx"
                  className="font-bold text-[#FF5500] underline underline-offset-2"
                >
                  hola@chads.mx
                </a>
                . Estos términos se rigen por las leyes vigentes de los Estados
                Unidos Mexicanos, con jurisdicción en Monterrey, Nuevo León.
              </p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
