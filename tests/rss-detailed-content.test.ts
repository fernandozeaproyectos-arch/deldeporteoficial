import { rssBlockingReasons } from "../src/lib/rss-publication";
import { expect, test } from "bun:test";
import {
  extractArticleContent,
  fetchAndSummarize,
  serviceContentComplete,
} from "../src/lib/article-extractor.server";
import { writeRssArticle } from "../src/lib/rss-editorial-engine.server";
import {
  articleDetailProblems,
  hasBroadcastInformation,
  expandArticleDetail,
} from "../src/lib/article-details";
import { splitArticleSentences } from "../src/lib/article-sentences";
import { reviewArticleQuality, reviewPublication } from "../src/lib/content-quality";
import {
  extractArticleVideos,
  articleMedia,
  appendArticleVideos,
  articleVideo,
} from "../src/lib/article-video";

// Test fixtures only: the following schedules do not assert actual broadcasts.
const title = "Valencia vs. Real Madrid: dónde ver y horario del partido de LaLiga";
const body = [
  "El Valencia recibe al Real Madrid en Mestalla durante la jornada 11 de LaLiga 2026. El partido de Valencia vs. Real Madrid reúne a dos equipos que buscan sumar puntos en el campeonato.",
  "Valencia registró 12 puntos en sus primeras diez jornadas de la temporada. Su entrenador prepara el encuentro con todos los jugadores convocados para la jornada del campeonato.",
  "Real Madrid sumó 21 puntos durante el torneo y disputó diez partidos antes de esta jornada. El equipo completó 90 minutos de trabajo en su última sesión de entrenamiento.",
  "Valencia y Real Madrid disputarán el encuentro el sábado 7 de noviembre de 2026 en Mestalla. La organización anunció los datos de acceso y transmisión para los seguidores de ambos equipos.",
];
const service =
  "<ul><li>Fecha: sábado 7 de noviembre de 2026</li><li>Hora: 14:00, Ciudad de México</li><li>Estadio: Mestalla</li><li>TV: ESPN</li><li>Streaming: Disney+</li></ul><table><tr><th>País</th><th>Horario</th><th>Canal</th></tr><tr><td>España</td><td>21:00, hora de Madrid</td><td>DAZN</td></tr></table>";
function html(extra = "") {
  return `<html><body><nav>Otras noticias</nav><article>${body.map((p) => `<p>${p}</p>`).join("")}${service}${extra}</article><aside><a href="https://youtu.be/otherVideo123">Otro tema</a></aside></body></html>`;
}
const fetchImpl = (async () => new Response(html())) as typeof fetch;

test("las abreviaturas y los decimales no parten ni descartan el rival", () => {
  expect(
    splitArticleSentences(
      "El partido de Valencia vs. Real Madrid empieza a las 14:00. El precio es 12.50 euros.",
    ),
  ).toEqual([
    "El partido de Valencia vs. Real Madrid empieza a las 14:00.",
    "El precio es 12.50 euros.",
  ]);
  expect(
    splitArticleSentences(
      "El técnico dijo: “Ganamos. Seguimos trabajando”. Después habló del equipo.",
    ),
  ).toHaveLength(2);
});
test("conserva horarios, territorios, canales y plataformas desde listas y tablas", async () => {
  const summary = await fetchAndSummarize("https://medio.example/noticia", {
    title,
    complete: true,
    fetchImpl,
  });
  expect(summary?.format).not.toBeNull();
  const source = summary!.paragraphs.join("\n\n");
  for (const detail of ["14:00", "Ciudad de México", "ESPN", "Disney+", "España", "21:00", "DAZN"])
    expect(source).toContain(detail);
  const article = writeRssArticle({
    title,
    extractedParagraphs: summary!.paragraphs,
    sourceName: "Fuente de prueba",
    publishedAt: "2026-11-07T18:00:00Z",
    now: Date.parse("2026-11-07T19:00:00Z"),
  });
  expect(article).not.toBeNull();
  const quality = reviewArticleQuality({ ...article!, editorialMode: "rss" });
  const final = reviewPublication({
    ...quality.clean,
    source: "Fuente de prueba",
    sourceUrl: "https://medio.example/noticia",
    sourceText: source,
    editorialMode: "rss",
  });
  for (const detail of ["14:00", "Ciudad de México", "ESPN", "Disney+", "España", "21:00", "DAZN"])
    expect(final.clean.content).toContain(detail);
  expect(final.clean.content).toContain("Valencia vs. Real Madrid");
  expect(final.clean.content).not.toMatch(/Valencia vs[.]?\s*$/);
  expect(articleDetailProblems(title, final.clean.content, source)).toEqual([]);
});
test("la metadata abreviada no sustituye el cuerpo visible ni sus datos finales", () => {
  const page = html().replace(
    "<body>",
    `<body><script type="application/ld+json">${JSON.stringify({ "@type": "NewsArticle", articleBody: body.join("\n") })}</script>`,
  );
  const result = extractArticleContent(page);
  expect(result.paragraphs.join(" ")).toContain("DAZN");
});
test("no descarta un párrafo extenso ni los últimos hechos", () => {
  const long = Array.from(
    { length: 40 },
    (_, i) => `El jugador de Valencia registró ${100 + i} minutos durante la temporada 2026.`,
  ).join(" ");
  const text = extractArticleContent(
    `<article><p>${long}</p><p>Valencia completó la jornada del campeonato con 139 minutos registrados en la ficha final.</p></article>`,
  ).paragraphs.join(" ");
  expect(text).toContain("100 minutos");
  expect(text).toContain("139 minutos");
});
test("un titular de dónde ver no se satisface con mencionar la palabra canales", () => {
  expect(
    serviceContentComplete(
      "Valencia vs. Real Madrid en LaLiga el 7 de noviembre a las 14:00: conoce los canales de transmisión.",
    ),
  ).toBe(false);
  expect(
    articleDetailProblems(
      title,
      "Valencia vs. Real Madrid jugarán a las 14:00 en LaLiga. Conoce los canales de transmisión.",
    ),
  ).toContain("Falta el canal o la plataforma que promete el titular.");
  expect(
    articleDetailProblems(title, "ESPN emite a las 14:00. El partido de Valencia vs.").length,
  ).toBeGreaterThan(0);
});
test("captura todos los videos del artículo sin adjuntar el de la barra lateral", () => {
  const videos = extractArticleVideos(
    html(
      '<iframe src="https://www.youtube.com/embed/abc12345678"></iframe><video><source src="https://cdn.example/video.mp4"></video><iframe src="https://player.vimeo.com/video/123456"></iframe>',
    ),
    "https://medio.example/noticia",
  );
  expect(videos.map((v) => v.provider)).toEqual(["youtube", "file", "vimeo"]);
  const content = appendArticleVideos("El cuerpo íntegro de la noticia.", videos);
  const display = articleMedia(content, videos[0]!.url);
  expect(display.urls).toHaveLength(3);
  expect(display.content).toBe("El cuerpo íntegro de la noticia.");
  expect(articleVideo("javascript:alert(1)")).toBeNull();
  expect(
    articleVideo("https://youtube.com.evil.example/embed/abc12345678")?.embedUrl,
  ).toBeUndefined();
});
test("conserva los videos declarados en JSON-LD y los proveedores sin iframe seguro como enlace", () => {
  const videos = extractArticleVideos(
    `<script type="application/ld+json">${JSON.stringify({
      "@type": "NewsArticle",
      video: [
        { "@type": "VideoObject", embedUrl: "https://vimeo.com/12345" },
        { "@type": "VideoObject", contentUrl: "https://medio.example/reproductor/nota" },
      ],
    })}</script>`,
    "https://medio.example/noticia",
  );
  expect(videos.map((v) => v.provider)).toEqual(["vimeo", "link"]);
});

test("una ficha muy breve al final no pierde la hora ni el canal", () => {
  const result = extractArticleContent(
    `<article>${body.map((p) => `<p>${p}</p>`).join("")}<ul><li>Hora: 14:00</li><li>TV: ESPN</li></ul></article>`,
  );
  expect(result.paragraphs.join(" ")).toContain("14:00");
  expect(result.paragraphs.join(" ")).toContain("ESPN");
  expect(
    serviceContentComplete("Valencia vs. Real Madrid, LaLiga, 14:00. Canal: por confirmar."),
  ).toBe(false);
});
test("la descarga devuelve los videos junto con el texto para guardarlos en la misma nota", async () => {
  const result = await fetchAndSummarize("https://medio.example/noticia", {
    title,
    complete: true,
    fetchImpl: (async () =>
      new Response(
        html(
          '<iframe src="https://www.youtube.com/embed/abc12345678"></iframe><iframe src="https://player.vimeo.com/video/123456"></iframe>',
        ),
      )) as typeof fetch,
  });
  expect(result?.videos?.length).toBe(2);
  const display = articleMedia(
    appendArticleVideos(result!.paragraphs.join("\n\n"), result!.videos!),
    result!.videos![0]!.url,
  );
  expect(display.urls).toHaveLength(2);
  expect(display.content).toContain("21:00");
});
test("la ficha de una carrera también puede incluir horario y transmisión", () => {
  expect(
    serviceContentComplete(
      "Gran Premio de México de Fórmula 1: carrera del campeonato a las 14:00 por ESPN.",
    ),
  ).toBe(true);
});

test("la limpieza RSS no recorta titulares completos al llegar a 110 caracteres", () => {
  const longTitle =
    "Valencia vs. Real Madrid: dónde ver el partido de LaLiga y todos los detalles de la transmisión para los aficionados en México y España";
  const final = reviewPublication({
    title: longTitle,
    excerpt: body[0]!,
    content: body.join("\n\n"),
    source: "Fuente de prueba",
    sourceUrl: "https://medio.example/noticia",
    editorialMode: "rss",
  });
  expect(final.clean.title).toBe(longTitle);
});

test("si sólo queda un resumen recortado del feed, no inventa el final", async () => {
  const result = await fetchAndSummarize("https://medio.example/no-disponible", {
    title,
    complete: true,
    feedDescription: `${body.join(" ")} El partido de Valencia vs...`,
    fetchImpl: (async () => new Response("", { status: 404 })) as typeof fetch,
  });
  expect(result?.format).toBeNull();
  expect(result?.reason).toContain("resumen recortado");
});

test("los canales regionales conservan su identidad aunque no estén en una lista de proveedores", () => {
  expect(hasBroadcastInformation(expandArticleDetail("TV: Canal Regional del Deporte"))).toBe(true);
});

test("los datos ausentes y las citas falsas se corrigen antes de publicar, sin frenar por advertencias de estilo autorizadas", () => {
  const reasons = [
    "El texto reproduce una oración larga del medio de origen.",
    "La cita textual excede 25 palabras.",
    "Falta el canal o la plataforma que promete el titular.",
    "La cita no aparece en el material de origen.",
  ];
  expect(rssBlockingReasons(reasons)).toEqual(reasons.slice(2));
});

test("una tabla con encabezados de fila y otra tabla sin encabezado no heredan etiquetas de otra ficha", () => {
  const source = extractArticleContent(
    `<article>${body.map((p) => `<p>${p}</p>`).join("")}${service}<h2>¿Dónde ver Valencia vs. Real Madrid?</h2><table><tr><th>Estadio</th><td>Mestalla</td></tr><tr><th>TV</th><td>Canal Regional del Deporte</td></tr></table></article>`,
  ).paragraphs.join(" ");
  expect(source).toContain("Estadio: Mestalla");
  expect(source).toContain("TV: Canal Regional del Deporte");
  expect(source).not.toContain("País: Estadio");
});
