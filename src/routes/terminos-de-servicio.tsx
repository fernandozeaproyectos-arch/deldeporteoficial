import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { locale, tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/terminos-de-servicio")({
  head: () => ({
    meta: [
      { title: tr("Términos de Servicio de la app DelDeporte — DelDeporte.com") },
      {
        name: "description",
        content:
          tr("Lee los términos y condiciones de uso de DelDeporte.com. Al usar nuestro sitio aceptas estas normas."),
      },
      { property: "og:title", content: tr("Términos de Servicio de la app DelDeporte — DelDeporte.com") },
      {
        property: "og:description",
        content:
          tr("Lee los términos y condiciones de uso de DelDeporte.com."),
      },
      { property: "og:url", content: pageUrl("https://deldeporte.com/terminos-de-servicio") },
    ],
    links: pageLinks("https://deldeporte.com/terminos-de-servicio"),
  }),
  component: TerminosDeServicio,
});

function TerminosDeServicio() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl md:text-5xl leading-tight">{tr("Términos de Servicio de la app DelDeporte")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("Última actualización: {0}", [new Date().toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" })])}</p>

        <div className="mt-10 space-y-10 text-foreground/90">
          <section>
            <h2 className="font-display text-2xl mb-3">{tr("1. Aceptación de los términos")}</h2>
            <p className="leading-relaxed">{tr("Al acceder y utilizar DelDeporte.com y la app DelDeporte (en adelante, \"DelDeporte\", \"la App\" o \"el Sitio\"), aceptas quedar vinculado por estos Términos de Servicio de la app DelDeporte. Si no estás de acuerdo con alguna parte de estos términos, no debes utilizar nuestros servicios. Estos términos se aplican a todos los visitantes, usuarios y personas que accedan al sitio.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("2. Descripción del servicio")}</h2>
            <p className="leading-relaxed">{tr("DelDeporte.com es un portal de noticias deportivas que proporciona cobertura de eventos deportivos, resultados en vivo, análisis, comunidad de chat y contenido multimedia. El sitio puede incluir contenido generado por usuarios a través de comentarios, chat en vivo y otras funciones interactivas.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("3. Registro y cuentas de usuario")}</h2>
            <p className="leading-relaxed mb-3">{tr("Para acceder a ciertas funciones, como el chat en vivo, puedes necesitar crear una cuenta. Al registrarte, te comprometes a:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>{tr("Proporcionar información veraz, exacta, actual y completa.")}</li>
              <li>{tr("Mantener la confidencialidad de tu contraseña y no compartir tu cuenta.")}</li>
              <li>{tr("Notificar inmediatamente cualquier uso no autorizado de tu cuenta.")}</li>
              <li>{tr("No crear múltiples cuentas para eludir restricciones o sanciones.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("4. Conducta del usuario")}</h2>
            <p className="leading-relaxed mb-3">{tr("Al utilizar el Sitio, aceptas no:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>{tr("Publicar contenido ilegal, ofensivo, difamatorio, obsceno o que incite al odio.")}</li>
              <li>{tr("Acosar, intimidar o amenazar a otros usuarios.")}</li>
              <li>{tr("Distribuir spam, malware, virus o cualquier código dañino.")}</li>
              <li>{tr("Violar derechos de autor, marcas registradas u otros derechos de propiedad intelectual.")}</li>
              <li>{tr("Interferir con el funcionamiento normal del Sitio o sus servidores.")}</li>
              <li>{tr("Utilizar bots, scrapers o herramientas automatizadas no autorizadas.")}</li>
              <li>{tr("Suplantar la identidad de otra persona o entidad.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("5. Contenido generado por usuarios")}</h2>
            <p className="leading-relaxed mb-3">{tr("Al publicar contenido en el Sitio (mensajes de chat, comentarios, etc.):")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>{tr("Garantizas que tienes derecho a publicar dicho contenido.")}</li>
              <li>{tr("Concedes a DelDeporte.com una licencia no exclusiva, gratuita y mundial para usar, reproducir y distribuir tu contenido en relación con el funcionamiento del Sitio.")}</li>
              <li>{tr("Aceptas que podemos moderar, eliminar o editar contenido que viole estos términos.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("6. Propiedad intelectual")}</h2>
            <p className="leading-relaxed">{tr("Todo el contenido original de DelDeporte.com, incluyendo textos, gráficos, logos, imágenes y software, está protegido por derechos de autor y otras leyes de propiedad intelectual. No puedes reproducir, distribuir, modificar o crear obras derivadas de nuestro contenido sin autorización expresa.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("7. Enlaces a terceros")}</h2>
            <p className="leading-relaxed">{tr("El Sitio puede contener enlaces a sitios web de terceros. No somos responsables del contenido, políticas de privacidad o prácticas de estos sitios. El acceso a sitios de terceros es bajo tu propio riesgo.")}</p>
            <p className="leading-relaxed mt-3">{tr("La sección Radar Deportivo enlaza videos publicados en YouTube por sus propios canales. Al usarla aceptas quedar vinculado por las ")}<a className="text-primary underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{tr("Condiciones de Servicio de YouTube")}</a>{tr(". Los titulares de derechos pueden pedir la retirada de un enlace en contacto@deldeporte.com.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("8. Limitación de responsabilidad")}</h2>
            <p className="leading-relaxed">{tr("DelDeporte.com se proporciona \"tal cual\" y \"según disponibilidad\". No garantizamos que el Sitio sea ininterrumpido, seguro o libre de errores. En la máxima medida permitida por la ley, no seremos responsables por daños directos, indirectos, incidentales o consecuenciales derivados del uso o la imposibilidad de usar el Sitio.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("9. Modificaciones del servicio")}</h2>
            <p className="leading-relaxed">{tr("Nos reservamos el derecho de modificar, suspender o discontinuar cualquier parte del Sitio en cualquier momento, con o sin previo aviso. No seremos responsables ante ti o terceros por dichas modificaciones.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("10. Terminación")}</h2>
            <p className="leading-relaxed">{tr("Podemos suspender o terminar tu acceso al Sitio de inmediato, sin previo aviso, por cualquier violación de estos Términos. También puedes cerrar tu cuenta en cualquier momento. Tras la terminación, todos los derechos otorgados cesarán inmediatamente.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("11. Ley aplicable")}</h2>
            <p className="leading-relaxed">{tr("Estos términos se regirán e interpretarán de acuerdo con las leyes aplicables. Cualquier disputa relacionada con estos términos estará sujeta a la jurisdicción exclusiva de los tribunales competentes.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("12. Cambios a los términos")}</h2>
            <p className="leading-relaxed">{tr("Podemos actualizar estos Términos de Servicio ocasionalmente. Los cambios entrarán en vigor inmediatamente después de su publicación en el Sitio. El uso continuado del Sitio después de dichos cambios constituye tu aceptación de los nuevos términos.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("13. Contacto")}</h2>
            <p className="leading-relaxed">{tr("Si tienes preguntas sobre estos Términos de Servicio, contáctanos en:")}</p>
            <p className="mt-2 leading-relaxed">
              <strong>{tr("Correo electrónico:")}</strong>{tr(" legal@deldeporte.com")}<br />
              <strong>{tr("Sitio web:")}</strong> <Link to="/" className="text-primary hover:underline">{tr("deldeporte.com")}</Link>
            </p>
          </section>

          <section id="tiktok" className="scroll-mt-32">
            <h2 className="font-display text-2xl mb-3">{tr("14. Uso de la app DelDeporte con TikTok")}</h2>
            <p className="leading-relaxed mb-3">{tr("La app DelDeporte permite a la administración de DelDeporte conectar la cuenta de TikTok de DelDeporte para publicar en ella videos de su equipo editorial y de sus corresponsales y consultar sus estadísticas. Quien conecta la cuenta confirma que la administra, que DelDeporte tiene derecho a publicar el contenido que sube y que se cumplen las Condiciones de Servicio, las Normas de la Comunidad y la Confirmación de uso de música de TikTok.")}</p>
            <p className="leading-relaxed">{tr("La app DelDeporte solo publica en TikTok cuando alguien autorizado lo pide, con la privacidad y las opciones elegidas en cada publicación. DelDeporte no está afiliada a TikTok ni cuenta con su patrocinio. La cuenta de TikTok puede desconectarse de la app DelDeporte en cualquier momento.")}</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
