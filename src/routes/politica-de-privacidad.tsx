import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/politica-de-privacidad")({
  head: () => ({
    meta: [
      { title: "Política de Privacidad — DelDeporte.com" },
      {
        name: "description",
        content:
          "Conoce cómo DelDeporte.com recopila, utiliza y protege tu información personal. Tu privacidad es nuestra prioridad.",
      },
      { property: "og:title", content: "Política de Privacidad — DelDeporte.com" },
      {
        property: "og:description",
        content:
          "Conoce cómo DelDeporte.com recopila, utiliza y protege tu información personal.",
      },
      { property: "og:url", content: "https://deldeporte.com/politica-de-privacidad" },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.com/politica-de-privacidad" }],
  }),
  component: PoliticaDePrivacidad,
});

function PoliticaDePrivacidad() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl md:text-5xl leading-tight">
          Política de Privacidad
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Última actualización: {new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}
        </p>

        <div className="mt-10 space-y-10 text-foreground/90">
          <section>
            <h2 className="font-display text-2xl mb-3">1. Introducción</h2>
            <p className="leading-relaxed">
              DelDeporte.com (en adelante, "el Sitio") respeta tu privacidad y se compromete a proteger la información personal que nos proporcionas. Esta Política de Privacidad describe cómo recopilamos, usamos, almacenamos y compartimos tu información cuando utilizas nuestro sitio web, aplicaciones y servicios relacionados.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">2. Información que recopilamos</h2>
            <p className="leading-relaxed mb-3">
              Podemos recopilar los siguientes tipos de información:
            </p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li><strong>Información de registro:</strong> nombre, dirección de correo electrónico y contraseña cuando creas una cuenta.</li>
              <li><strong>Información de perfil:</strong> foto de perfil, preferencias de deportes favoritos y datos opcionales que elijas compartir.</li>
              <li><strong>Información de uso:</strong> páginas visitadas, tiempo de navegación, interacciones con contenido y marcadores en vivo.</li>
              <li><strong>Información del dispositivo:</strong> tipo de navegador, sistema operativo, dirección IP y identificadores de dispositivo.</li>
              <li><strong>Información de chat:</strong> mensajes publicados en nuestro chat en vivo, incluyendo textos, emojis, stickers y GIFs.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">3. Cómo utilizamos tu información</h2>
            <p className="leading-relaxed mb-3">
              Utilizamos tu información para:
            </p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>Proporcionar, mantener y mejorar nuestros servicios.</li>
              <li>Personalizar tu experiencia y mostrarte contenido relevante.</li>
              <li>Enviarte notificaciones sobre noticias, marcadores y eventos deportivos.</li>
              <li>Procesar tu participación en el chat en vivo y otras funciones comunitarias.</li>
              <li>Analizar tendencias de uso para mejorar nuestro sitio.</li>
              <li>Cumplir con obligaciones legales y proteger nuestros derechos.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">4. Compartición de información</h2>
            <p className="leading-relaxed mb-3">
              No vendemos tu información personal. Podemos compartirla únicamente en las siguientes circunstancias:
            </p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li><strong>Proveedores de servicios:</strong> empresas que nos ayudan con alojamiento, análisis y marketing, sujetas a acuerdos de confidencialidad.</li>
              <li><strong>Cumplimiento legal:</strong> cuando sea requerido por ley o para proteger nuestros derechos legales.</li>
              <li><strong>Con tu consentimiento:</strong> cuando nos autorices expresamente a compartirla.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">5. Cookies y tecnologías similares</h2>
            <p className="leading-relaxed">
              Utilizamos cookies y tecnologías similares para recordar tus preferencias, analizar el tráfico y personalizar el contenido. Puedes configurar tu navegador para rechazar cookies, aunque esto puede afectar la funcionalidad del sitio.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">6. Seguridad de datos</h2>
            <p className="leading-relaxed">
              Implementamos medidas de seguridad técnicas y organizativas para proteger tu información contra acceso no autorizado, alteración, divulgación o destrucción. Sin embargo, ningún sistema es completamente seguro y no podemos garantizar la seguridad absoluta.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">7. Tus derechos</h2>
            <p className="leading-relaxed mb-3">
              Dependiendo de tu ubicación, puedes tener los siguientes derechos:
            </p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>Acceder a tu información personal.</li>
              <li>Rectificar información inexacta o incompleta.</li>
              <li>Solicitar la eliminación de tu información.</li>
              <li>Oponerte al procesamiento de tus datos.</li>
              <li>Solicitar la portabilidad de tus datos.</li>
            </ul>
            <p className="leading-relaxed mt-3">
              Para ejercer estos derechos, contáctanos en <strong>privacidad@deldeporte.com</strong>.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">8. Retención de datos</h2>
            <p className="leading-relaxed">
              Conservamos tu información personal mientras mantengas una cuenta activa o según sea necesario para cumplir con los propósitos descritos en esta política. Los mensajes del chat se retienen de acuerdo con nuestras políticas de moderación y retención.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">9. Cambios a esta política</h2>
            <p className="leading-relaxed">
              Podemos actualizar esta Política de Privacidad periódicamente. Te notificaremos sobre cambios significativos a través del sitio o por correo electrónico. El uso continuado de nuestros servicios después de los cambios constituye tu aceptación.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">10. Contacto</h2>
            <p className="leading-relaxed">
              Si tienes preguntas sobre esta Política de Privacidad, contáctanos en:
            </p>
            <p className="mt-2 leading-relaxed">
              <strong>Correo electrónico:</strong> privacidad@deldeporte.com<br />
              <strong>Sitio web:</strong> <Link to="/" className="text-primary hover:underline">deldeporte.com</Link>
            </p>
          </section>
          <section id="talento">
            <h2 className="font-display text-2xl mb-3">11. Talento periodístico</h2>
            <p>Si tienes al menos 18 años, con tu consentimiento tratamos los datos de contacto, estudios, intereses, disponibilidad y portafolio que envías para evaluar tu candidatura y contactarte. Solo accede el equipo administrador autorizado. Evita incluir datos sensibles. Conservamos la solicitud y las notas hasta 180 días desde el envío. Puedes solicitar acceso, corrección, eliminación o retirar tu consentimiento en privacidad@deldeporte.com.</p>
            <p>Al enviar, usamos una cookie de seguridad de una hora y registros seudónimos para limitar solicitudes automatizadas. Se depuran en el siguiente envío una vez transcurrida una hora.</p>
          </section>

          <section id="youtube" className="scroll-mt-32">
            <h2 className="font-display text-2xl mb-3">12. Radar Deportivo y servicios de API de YouTube</h2>
            <p className="leading-relaxed mb-3">
              Radar Deportivo utiliza los servicios de API de YouTube para mostrar el título, la miniatura, el canal, la fecha y la duración de videos públicos. No accedemos a tu cuenta de YouTube ni de Google, y no te pedimos permisos sobre ella. Guardamos esos datos públicos de forma temporal y los actualizamos o eliminamos en un máximo de 30 días.
            </p>
            <p className="leading-relaxed mb-3">
              Tu navegador descarga las miniaturas directamente de los servidores de YouTube, que por ello reciben datos técnicos como tu dirección IP. Al pulsar un video sales de DelDeporte.com y se aplican la{" "}
              <a className="text-primary underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Política de Privacidad de Google</a> y las{" "}
              <a className="text-primary underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Condiciones de Servicio de YouTube</a>.
            </p>
            <p className="leading-relaxed">
              En estas páginas contamos cuántas veces se ve y se pulsa cada tarjeta, con el tipo de dispositivo y el país, siempre como sumas. En ese recuento no guardamos tu dirección IP, identificadores ni cookies, y no se realiza si tu navegador envía la señal «No rastrear» o «Global Privacy Control».
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
