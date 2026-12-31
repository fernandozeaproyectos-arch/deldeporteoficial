import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { reviewPublication } from "../src/lib/content-quality";
import { articleHtmlToText, isArticleHtml, sanitizeArticleHtml } from "../src/lib/article-html";

const editorHtml =
  "<h2>Subtítulo</h2><p>Primer <strong>párrafo</strong>.</p>" +
  '<img src="https://www.deldeporte.com/api/public/article-image?path=abc">' +
  '<video src="https://xyz.supabase.co/storage/v1/object/public/article-videos/u/v.mp4" controls="controls" preload="metadata" playsinline="playsinline"></video>' +
  "<p>Segundo párrafo.</p><script>alert(1)</script>";

describe("Imágenes y vídeos en el cuerpo de la noticia", () => {
  it("el HTML del editor se reconoce como HTML", () => {
    expect(isArticleHtml(editorHtml)).toBe(true);
    expect(isArticleHtml("Texto plano de una nota automática.")).toBe(false);
  });
  it("el saneado conserva formato, imágenes y vídeos y quita scripts", () => {
    const clean = sanitizeArticleHtml(editorHtml);
    expect(clean).toContain("<h2>Subtítulo</h2>");
    expect(clean).toContain("<strong>párrafo</strong>");
    expect(clean).toContain(
      '<img src="https://www.deldeporte.com/api/public/article-image?path=abc"',
    );
    expect(clean).toMatch(
      /<video src="https:\/\/xyz\.supabase\.co\/storage\/v1\/object\/public\/article-videos\/u\/v\.mp4#t=0\.1"[^>]*controls/,
    );
    expect(clean).not.toContain("<script");
  });
  it("un vídeo con dirección que no es https se descarta", () => {
    expect(sanitizeArticleHtml('<video src="javascript:alert(1)"></video>')).not.toContain(
      "javascript",
    );
  });
  it("la revisión editorial lee el texto por párrafos", () => {
    const text = articleHtmlToText(sanitizeArticleHtml(editorHtml));
    expect(text.split(/\n\n+/)).toEqual(["Subtítulo", "Primer párrafo.", "Segundo párrafo."]);
  });
  it("al guardar se guarda el HTML saneado, no el texto plano", () => {
    const src = readFileSync("src/lib/admin.functions.ts", "utf8");
    expect(src).toContain(
      "content: html ? sanitizeArticleHtml(data.content) : review.clean.content || data.content,",
    );
    expect(src).toContain(
      "content: html ? articleHtmlToText(sanitizeArticleHtml(data.content)) : data.content,",
    );
  });
  it("la firma de subida de vídeos exige permiso para guardar noticias", () => {
    const src = readFileSync("src/lib/article-media.functions.ts", "utf8");
    expect(src).toContain('await requireAction(context as any, "save");');
    expect(src).toContain("const prefix = `${context.userId}/`;");
  });
  it("la comprobación del panel antes de publicar también revisa por párrafos", () => {
    const src = readFileSync("src/components/admin/ArticleEditor.tsx", "utf8");
    expect(src).toContain("content: isArticleHtml(raw) ? articleHtmlToText(raw) : text,");
  });
  it("cinco párrafos del editor cuentan como cinco párrafos", async () => {
    const html = [
      "El atacante del Real Madrid vivió un episodio angustioso durante sus vacaciones en Abiyán, donde acudió como invitado al concierto del rapero Himra ante unos 60.000 espectadores.",
      "Tras subir al escenario para saludar, decenas de asistentes superaron los controles e invadieron la zona VIP. Le rasgaron la camiseta e intentaron arrebatarle la cadena.",
      "Los organizadores habían avisado de que el estadio había alcanzado su aforo máximo de seguridad y pidieron a quienes seguían fuera que no intentaran entrar al recinto.",
      "El episodio abre el debate sobre la seguridad en los grandes eventos y sobre la exposición de los futbolistas de élite cuando regresan a casa durante las vacaciones.",
      "Se espera que el jugador vuelva a Madrid alrededor del 30 de diciembre para preparar el partido ante el Getafe del 3 de enero en el estadio Santiago Bernabéu.",
    ]
      .map((t) => `<p>${t}</p>`)
      .join("");
    const review = reviewPublication({
      title:
        "Susto para Yan Diomandé: atrapado en una avalancha en un concierto en Costa de Marfil",
      excerpt: "Entradilla de prueba con una frase completa.",
      content: articleHtmlToText(html),
    });
    expect(review.reasons.join(" ")).not.toContain("mínimo tres párrafos");
  });

  it("una nota del panel con una frase repetida no queda bloqueada", () => {
    const frase =
      "Yan Diomandé vivió un susto enorme en el concierto de Himra en el estadio de Ébimpé.";
    const review = reviewPublication({
      title:
        "Susto para Yan Diomandé: atrapado en una avalancha en un concierto en Costa de Marfil",
      excerpt: "El atacante del Real Madrid tuvo que ser evacuado.",
      content: [
        frase,
        "La policía abrió paso al futbolista entre la multitud y lo sacó del recinto sin lesiones.",
        "El club sigue de cerca su estado antes de volver a los entrenamientos en Valdebebas.",
        frase,
      ].join("\n\n"),
      newsroom: true,
    });
    expect(review.reasons.join(" ")).not.toContain("repetidos");
  });
});

describe("Historias tras corregir una nota", () => {
  const save = readFileSync("src/lib/admin.functions.ts", "utf8");
  it("al guardar una nota que ya pasa la revisión se borran los avisos antiguos", () => {
    expect(save).toContain("if (isEditor && !blocked) {");
    expect(save).toContain("payload.review_reason = null;");
    expect(save).toContain("payload.needs_source_review = false;");
  });
  it("si la nota sigue con avisos, Historias continúa bloqueada", () => {
    expect(save).toContain("if (storyNeedsCleanReview && blocked) {");
  });
});
