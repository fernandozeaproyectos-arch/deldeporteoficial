import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { openCookieSettings } from "@/lib/consent";
import { locale, tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/politica-de-privacidad")({
  head: () => ({
    meta: [
      { title: tr("Política de Privacidad de la app DelDeporte — DelDeporte.com") },
      {
        name: "description",
        content:
          tr("Conoce cómo DelDeporte.com recopila, utiliza y protege tu información personal. Tu privacidad es nuestra prioridad."),
      },
      { property: "og:title", content: tr("Política de Privacidad de la app DelDeporte — DelDeporte.com") },
      {
        property: "og:description",
        content:
          tr("Conoce cómo DelDeporte.com recopila, utiliza y protege tu información personal."),
      },
      { property: "og:url", content: pageUrl("https://deldeporte.com/politica-de-privacidad") },
    ],
    links: pageLinks("https://deldeporte.com/politica-de-privacidad"),
  }),
  component: PoliticaDePrivacidad,
});

function PoliticaDePrivacidad() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl md:text-5xl leading-tight">{tr("Política de Privacidad de la app DelDeporte")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("Última actualización: {0}", [new Date().toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" })])}</p>

        <div className="mt-10 space-y-10 text-foreground/90">
          <section>
            <h2 className="font-display text-2xl mb-3">{tr("1. Introducción")}</h2>
            <p className="leading-relaxed">{tr("DelDeporte.com y la app DelDeporte (en adelante, \"DelDeporte\", \"la App\" o \"el Sitio\") respetan tu privacidad y se comprometen a proteger la información personal que nos proporcionas. Esta Política de Privacidad de la app DelDeporte describe cómo recopilamos, usamos, almacenamos y compartimos tu información cuando utilizas nuestro sitio web, aplicaciones y servicios relacionados.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("2. Información que recopilamos")}</h2>
            <p className="leading-relaxed mb-3">{tr("Podemos recopilar los siguientes tipos de información:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li><strong>{tr("Información de registro:")}</strong>{tr(" nombre, dirección de correo electrónico y contraseña cuando creas una cuenta.")}</li>
              <li><strong>{tr("Información de perfil:")}</strong>{tr(" foto de perfil, preferencias de deportes favoritos y datos opcionales que elijas compartir.")}</li>
              <li><strong>{tr("Información de uso:")}</strong>{tr(" páginas visitadas, tiempo de navegación, interacciones con contenido y marcadores en vivo.")}</li>
              <li><strong>{tr("Información del dispositivo:")}</strong>{tr(" tipo de navegador, sistema operativo, dirección IP y identificadores de dispositivo.")}</li>
              <li><strong>{tr("Información de chat:")}</strong>{tr(" mensajes publicados en nuestro chat en vivo, incluyendo textos, emojis, stickers y GIFs.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("3. Cómo utilizamos tu información")}</h2>
            <p className="leading-relaxed mb-3">{tr("Utilizamos tu información para:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>{tr("Proporcionar, mantener y mejorar nuestros servicios.")}</li>
              <li>{tr("Personalizar tu experiencia y mostrarte contenido relevante.")}</li>
              <li>{tr("Enviarte notificaciones sobre noticias, marcadores y eventos deportivos.")}</li>
              <li>{tr("Procesar tu participación en el chat en vivo y otras funciones comunitarias.")}</li>
              <li>{tr("Analizar tendencias de uso para mejorar nuestro sitio.")}</li>
              <li>{tr("Cumplir con obligaciones legales y proteger nuestros derechos.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("4. Compartición de información")}</h2>
            <p className="leading-relaxed mb-3">{tr("No vendemos tu información personal. Podemos compartirla únicamente en las siguientes circunstancias:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li><strong>{tr("Proveedores de servicios:")}</strong>{tr(" empresas que nos ayudan con alojamiento, análisis y marketing, sujetas a acuerdos de confidencialidad.")}</li>
              <li><strong>{tr("Cumplimiento legal:")}</strong>{tr(" cuando sea requerido por ley o para proteger nuestros derechos legales.")}</li>
              <li><strong>{tr("Con tu consentimiento:")}</strong>{tr(" cuando nos autorices expresamente a compartirla.")}</li>
            </ul>
          </section>

          <section id="cookies">
            <h2 className="font-display text-2xl mb-3">{tr("5. Cookies y tecnologías similares")}</h2>
            <p className="leading-relaxed">{tr("Utilizamos cookies y tecnologías similares para recordar tus preferencias, analizar el tráfico y personalizar el contenido. Puedes configurar tu navegador para rechazar cookies, aunque esto puede afectar la funcionalidad del sitio.")}</p>
            <h3 className="mt-5 mb-2 text-lg font-semibold">{tr("Google Analytics y Google Signals")}</h3>
            <p className="leading-relaxed mb-3">{tr("Medimos la audiencia con Google Analytics 4, un servicio de Google Ireland Ltd. y Google LLC. Nos permite conocer, de forma agregada, cuántas personas visitan DelDeporte, qué páginas leen, desde qué país, región y ciudad aproximados, con qué dispositivo y por qué canal llegan.")}</p>
            <p className="leading-relaxed mb-3">{tr("Tenemos activado Google Signals: si has iniciado sesión en tu cuenta de Google y has permitido la personalización de anuncios, Google puede asociar tu visita a esa cuenta y ofrecernos datos agregados de edad y género. Nunca recibimos datos que te identifiquen personalmente y no usamos esta información para publicidad.")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed mb-3">
              <li>{tr("Conservamos estos datos durante un máximo de 14 meses.")}</li>
              <li>{tr("En el Espacio Económico Europeo, el Reino Unido y Suiza no medimos tu visita hasta que aceptes en el aviso de cookies. En el resto de países puedes rechazarla en cualquier momento.")}</li>
              <li>{tr("Puedes cambiar tu decisión cuando quieras desde «Preferencias de cookies», en el pie de página.")}</li>
              <li>
                {tr("También puedes instalar el complemento de inhabilitación de Google Analytics o revisar y borrar los datos asociados a tu cuenta en Mi actividad de Google:")}{" "}
                <a className="underline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">tools.google.com/dlpage/gaoptout</a> · <a className="underline" href="https://myactivity.google.com/" target="_blank" rel="noopener noreferrer">myactivity.google.com</a>
              </li>
            </ul>
            <button type="button" onClick={openCookieSettings} className="rounded-lg border px-4 py-2 font-semibold hover:bg-secondary">{tr("Preferencias de cookies")}</button>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("6. Seguridad de datos")}</h2>
            <p className="leading-relaxed">{tr("Implementamos medidas de seguridad técnicas y organizativas para proteger tu información contra acceso no autorizado, alteración, divulgación o destrucción. Sin embargo, ningún sistema es completamente seguro y no podemos garantizar la seguridad absoluta.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("7. Tus derechos")}</h2>
            <p className="leading-relaxed mb-3">{tr("Dependiendo de tu ubicación, puedes tener los siguientes derechos:")}</p>
            <ul className="list-disc pl-6 space-y-2 leading-relaxed">
              <li>{tr("Acceder a tu información personal.")}</li>
              <li>{tr("Rectificar información inexacta o incompleta.")}</li>
              <li>{tr("Solicitar la eliminación de tu información.")}</li>
              <li>{tr("Oponerte al procesamiento de tus datos.")}</li>
              <li>{tr("Solicitar la portabilidad de tus datos.")}</li>
            </ul>
            <p className="leading-relaxed mt-3">{tr("Para ejercer estos derechos, contáctanos en ")}<strong>{tr("privacidad@deldeporte.com")}</strong>.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("8. Retención de datos")}</h2>
            <p className="leading-relaxed">{tr("Conservamos tu información personal mientras mantengas una cuenta activa o según sea necesario para cumplir con los propósitos descritos en esta política. Los mensajes del chat se retienen de acuerdo con nuestras políticas de moderación y retención.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("9. Cambios a esta política")}</h2>
            <p className="leading-relaxed">{tr("Podemos actualizar esta Política de Privacidad periódicamente. Te notificaremos sobre cambios significativos a través del sitio o por correo electrónico. El uso continuado de nuestros servicios después de los cambios constituye tu aceptación.")}</p>
          </section>

          <section>
            <h2 className="font-display text-2xl mb-3">{tr("10. Contacto")}</h2>
            <p className="leading-relaxed">{tr("Si tienes preguntas sobre esta Política de Privacidad, contáctanos en:")}</p>
            <p className="mt-2 leading-relaxed">
              <strong>{tr("Correo electrónico:")}</strong>{tr(" privacidad@deldeporte.com")}<br />
              <strong>{tr("Sitio web:")}</strong> <Link to="/" className="text-primary hover:underline">{tr("deldeporte.com")}</Link>
            </p>
          </section>
          <section id="talento">
            <h2 className="font-display text-2xl mb-3">{tr("11. Talento periodístico")}</h2>
            <p>{tr("Si tienes al menos 18 años, con tu consentimiento tratamos los datos de contacto, estudios, intereses, disponibilidad y portafolio que envías para evaluar tu candidatura y contactarte. Solo accede el equipo administrador autorizado. Evita incluir datos sensibles. Conservamos la solicitud y las notas hasta 180 días desde el envío. Puedes solicitar acceso, corrección, eliminación o retirar tu consentimiento en privacidad@deldeporte.com.")}</p>
            <p>{tr("Al enviar, usamos una cookie de seguridad de una hora y registros seudónimos para limitar solicitudes automatizadas. Se depuran en el siguiente envío una vez transcurrida una hora.")}</p>
          </section>

          <section id="youtube" className="scroll-mt-32">
            <h2 className="font-display text-2xl mb-3">{tr("12. Radar Deportivo y servicios de API de YouTube")}</h2>
            <p className="leading-relaxed mb-3">{tr("Radar Deportivo utiliza los servicios de API de YouTube para mostrar el título, la miniatura, el canal, la fecha y la duración de videos públicos. No accedemos a tu cuenta de YouTube ni de Google, y no te pedimos permisos sobre ella. Guardamos esos datos públicos de forma temporal y los actualizamos o eliminamos en un máximo de 30 días.")}</p>
            <p className="leading-relaxed mb-3">{tr("Tu navegador descarga las miniaturas directamente de los servidores de YouTube, que por ello reciben datos técnicos como tu dirección IP. Al pulsar un video sales de DelDeporte.com y se aplican la ")}<a className="text-primary underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{tr("Política de Privacidad de Google")}</a>{tr(" y las ")}<a className="text-primary underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{tr("Condiciones de Servicio de YouTube")}</a>.
            </p>
            <p className="leading-relaxed">{tr("En estas páginas contamos cuántas veces se ve y se pulsa cada tarjeta, con el tipo de dispositivo y el país, siempre como sumas. En ese recuento no guardamos tu dirección IP, identificadores ni cookies, y no se realiza si tu navegador envía la señal «No rastrear» o «Global Privacy Control».")}</p>
          </section>

          <section id="tiktok" className="scroll-mt-32">
            <h2 className="font-display text-2xl mb-3">{tr("13. La app DelDeporte y TikTok")}</h2>
            <p className="leading-relaxed mb-3">{tr("La app DelDeporte permite a la administración de DelDeporte conectar la cuenta de TikTok de DelDeporte para publicar en ella los videos de su equipo editorial y de sus corresponsales, elegir la privacidad y las opciones de cada publicación y consultar sus estadísticas. La conexión solo se hace cuando el titular de la cuenta inicia sesión con TikTok y autoriza a la app DelDeporte.")}</p>
            <p className="leading-relaxed mb-3">{tr("Con esa autorización, la app DelDeporte recibe de TikTok el nombre visible, la foto de perfil y el identificador de la cuenta, los permisos concedidos y los datos públicos y estadísticas de los videos publicados. La app DelDeporte usa estos datos solo para publicar los videos elegidos, mostrar la cuenta antes de publicar y enseñar sus estadísticas en el panel de DelDeporte. No los vende, no los comparte con terceros y no los usa para publicidad.")}</p>
            <p className="leading-relaxed">{tr("Los tokens de acceso de TikTok se guardan en nuestros servidores, en una tabla protegida a la que solo accede el servidor, y nunca se muestran en el navegador. La cuenta puede desconectarse en cualquier momento desde el panel de DelDeporte o desde la configuración de TikTok; al desconectarla, la app DelDeporte borra sus tokens y deja de acceder a ella. Para pedir el borrado de los datos, escribe a privacidad@deldeporte.com.")}</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
