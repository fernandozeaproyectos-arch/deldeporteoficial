// Pruebas de la puerta de calidad: entidades HTML, frases repetidas y mezcla
// de noticias distintas. Ejecutar con: bun test tests/content-quality.test.ts
import { describe, expect, test } from "bun:test";
import {
  decodeHtmlEntities,
  hasHtmlArtifacts,
  dedupeSentences,
  hasRepeatedSentences,
  findRepeatedSentence,
  detectTopicDrift,
  reviewArticleQuality,
  reviewCaptionQuality,
  sanitizeText,
  hasSocialEmbed,
  hasPhotoCredit,
  hasSourceMeta,
  hasIncompleteTemporalFragment,
} from "../src/lib/content-quality";

describe("entidades HTML", () => {
  test("decodifica nombradas, decimales y hexadecimales", () => {
    const out = decodeHtmlEntities(
      "Zion Suzuki, arquero japon&eacute;s, podr&iacute;a cambiar de club &amp; ma&ntilde;ana &#8220;fichar&#x00e1;&#8221;",
    );
    expect(out).toBe("Zion Suzuki, arquero japonés, podría cambiar de club & mañana “fichará”");
    expect(hasHtmlArtifacts(out)).toBe(false);
  });

  test("detecta texto sin decodificar", () => {
    expect(hasHtmlArtifacts("inter&eacute;s de un grande")).toBe(true);
  });
});

describe("frases repetidas", () => {
  const repetido =
    "Liverpool prepara una oferta por Bradley Barcola del PSG. Liverpool prepara una oferta por Bradley Barcola del PSG. El club francés pide 150 millones de euros.";

  test("las detecta", () => {
    expect(hasRepeatedSentences(repetido)).toBe(true);
  });

  test("no marca frases distintas que repiten nombres", () => {
    const nota =
      "Yan Diomandé, atacante del Real Madrid, vivió un susto en Costa de Marfil durante un concierto en Abiyán. " +
      "La policía de Costa de Marfil sacó a Yan Diomandé del estadio tras la avalancha en el concierto de Abiyán, sin que el atacante del Real Madrid sufriera lesiones. " +
      "El Real Madrid espera a Yan Diomandé en Valdebebas.";
    expect(hasRepeatedSentences(nota)).toBe(false);
  });

  test("no marca una frase corta cuyos datos amplía otra más larga", () => {
    expect(
      hasRepeatedSentences(
        "Yan Diomandé, atacante del Real Madrid, vivió un susto enorme en Abiyán. " +
          "La policía sacó del estadio de Abiyán a Yan Diomandé, atacante del Real Madrid, tras un susto enorme durante el concierto del rapero Himra ante sesenta mil personas.",
      ),
    ).toBe(false);
  });

  test("sigue detectando una frase reescrita casi igual", () => {
    expect(
      hasRepeatedSentences(
        "El Real Madrid confirmó la lesión muscular de Mbappé tras el entrenamiento en Valdebebas. Tras el entrenamiento en Valdebebas, el Real Madrid confirmó la lesión muscular de Mbappé.",
      ),
    ).toBe(true);
  });

  test("dice qué frase está repetida", () => {
    expect(findRepeatedSentence(repetido)?.[1]).toContain("Bradley Barcola");
  });

  test("las elimina", () => {
    const limpio = dedupeSentences(repetido);
    expect(hasRepeatedSentences(limpio)).toBe(false);
    expect(limpio).toContain("150 millones");
  });
});

describe("mezcla de noticias", () => {
  test("detecta teaser de otra nota dentro del cuerpo", () => {
    const drift = detectTopicDrift(
      "CRACK de Francia que la rompió en el Mundial ficharía por Liverpool",
      "Liverpool prepara una oferta de 115 millones por Bradley Barcola, extremo del PSG y de la selección de Francia.\n\nFÚTBOL MUNDIAL Zion Suzuki, arquero japonés de curioso origen, ficharía por GIGANTE de Europa.",
    );
    expect(drift).not.toBeNull();
  });

  test("no marca una nota coherente", () => {
    const drift = detectTopicDrift(
      "Ferrari confirma su paquete de mejoras aerodinámicas. La escudería italiana llevará un nuevo fondo plano al circuito.",
      "La escudería italiana llevará un nuevo fondo plano al circuito.\n\nEl director técnico explicó que la actualización llega antes de lo previsto por el calendario.",
    );
    expect(drift).toBeNull();
  });
});

describe("puerta de calidad", () => {
  test("bloquea una nota con HTML, repeticiones y otra noticia dentro", () => {
    const report = reviewArticleQuality({
      title: "CRACK de Francia que la rompió en el Mundial ficharía por Liverpool",
      excerpt:
        "La llegada del franc&eacute;s a la Premier League ser&iacute;a un fichaje r&eacute;cord.",
      content:
        "Inicio » Fútbol Mundial » - Por: Mauro Marcalaya | Foto: Equipe de France\n\nFÚTBOL MUNDIAL Zion Suzuki, arquero japon&eacute;s de curioso origen, ficharía por GIGANTE de Europa.\n\nLiverpool prepara una oferta.",
    });
    expect(report.ok).toBe(false);
    expect(hasHtmlArtifacts(report.clean.content)).toBe(false);
  });

  test("deja pasar una nota limpia y coherente", () => {
    const content = [
      "Liverpool prepara una oferta cercana a los 115 millones de euros por Bradley Barcola, extremo del Paris Saint-Germain, según el estado actual de la negociación entre ambos clubes europeos.",
      "El conjunto parisino mantiene una postura firme y sitúa el precio del internacional francés en 150 millones de euros, cifra con la que ha tasado al futbolista de cara a esta ventana de transferencias.",
      "De concretarse, la operación situaría a Barcola entre los fichajes más caros en la historia de la Premier League y reforzaría el ataque del equipo de Anfield para la próxima temporada del campeonato inglés.",
      "El extremo, formado en la cantera del Olympique de Lyon, disputó esta campaña 34 encuentros oficiales con el conjunto parisino y participó de forma directa en 21 goles entre anotaciones y asistencias.",
    ].join("\n\n");
    const report = reviewArticleQuality({
      title: "Liverpool prepara una oferta de 115 millones por Bradley Barcola",
      excerpt:
        "El conjunto de Anfield negocia con el Paris Saint-Germain por el extremo internacional francés.",
      content,
    });
    expect(report.ok).toBe(true);
  });

  test("bloquea un caption que mezcla otra noticia", () => {
    const check = reviewCaptionQuality(
      "Liverpool prepara una oferta por Barcola.\n\nFÚTBOL MUNDIAL Zion Suzuki, arquero japonés de curioso origen, ficharía por GIGANTE de Europa.\n\n#DelDeporte #Futbol",
      "Liverpool prepara una oferta de 115 millones por Bradley Barcola",
    );
    expect(check.ok).toBe(false);
  });
});

// ── Residuos reales de scraping reportados en producción ─────────────────────
describe("residuos de scraping", () => {
  test("elimina embeds crudos de Twitter", () => {
    const t = sanitizeText(
      "Marc Márquez acabó noveno. 👀 @alexmarquez73 gets to P4 as @marcmarquez93 now is in P8 #BritishGP 🇬🇧 pic.twitter.com/pbGCb1aOA3 En cabeza, Bezzecchi completaba otra carrera.",
    );
    expect(t).not.toMatch(/@alexmarquez73|pic\.twitter\.com|#BritishGP/);
    expect(t).toContain("Bezzecchi");
    expect(hasSocialEmbed(t)).toBe(false);
  });

  test("elimina créditos de foto pegados al texto", () => {
    const t = sanitizeText(
      "Ai Ogura y Marco Bezzecchi completaron el podio / Gold & Goose Photography Jorge Martín volvió a imponer su ley en Silverstone.",
    );
    expect(t).not.toMatch(/Photography/);
    expect(hasPhotoCredit(t)).toBe(false);
    expect(t).toContain("Silverstone");
  });

  test("elimina la barra de metadata del medio de origen", () => {
    const t = sanitizeText(
      '"Si hubiese querido no se le escapa este fichaje" 08 de agosto de 2026 08:00 CET 6 min lectura Sin comentarios Rodri Hernández está siendo el gran nombre del mercado.',
    );
    expect(t).not.toMatch(/min lectura|Sin comentarios|CET/);
    expect(hasSourceMeta(t)).toBe(false);
    expect(t).toContain("Rodri Hernández");
  });

  test("el caption de IG conserva sus hashtags propios", () => {
    const r = reviewCaptionQuality(
      "Jorge Martín ganó la carrera esprint del Gran Premio de Gran Bretaña de MotoGP en Silverstone y recorta distancia en el campeonato del mundo tras una prueba de supervivencia.\n\n#MotoGP #Silverstone #JorgeMartin",
      "Jorge Martín impone su ley en Silverstone en una esprint de supervivencia",
    );
    expect(r.clean).toContain("#MotoGP");
    expect(r.ok).toBe(true);
  });
});

import { reviewPublication } from "../src/lib/content-quality";

const BODY_OK = [
  "Jalen Brunson confirmó su participación en un episodio de la próxima temporada de Law & Order: SVU. El base de los Knicks grabó sus escenas esta semana en Nueva York.",
  "La franquicia de la NBA compartió imágenes del rodaje en sus canales oficiales. Brunson aparecerá como invitado especial interpretando un papel breve dentro de la trama del episodio.",
  "No es la primera vez que un jugador de la NBA participa en televisión. La serie de NBC ha contado antes con figuras del deporte y el episodio con Brunson se emitirá en 2026.",
].join("\n\n");

describe("reviewPublication — puerta única de publicación", () => {
  test("aprueba una noticia con titular y contenido válidos", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: BODY_OK,
    });
    expect(r.ok).toBe(true);
    expect(r.reasons).toHaveLength(0);
  });

  test("bloquea un título repetido", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá en Law Order SVU mientras Brunson aparecerá en Law Order",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: BODY_OK,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/Título repetido/);
  });

  test("bloquea un título demasiado corto", () => {
    const r = reviewPublication({
      title: "Brunson sale en televisión",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: BODY_OK,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/Título demasiado corto/);
  });

  test("elimina automáticamente la introducción duplicada", () => {
    const excerpt =
      "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.";
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt,
      content: `${excerpt}\n\n${BODY_OK}`,
    });
    expect(r.clean.content.startsWith(excerpt)).toBe(false);
    expect(r.ok).toBe(true);
  });

  test("elimina créditos fotográficos incrustados como párrafo", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: `Foto de: Agencia AP\n\n${BODY_OK}`,
    });
    expect(r.clean.content).not.toMatch(/Foto de:/i);
    expect(r.ok).toBe(true);
  });

  test("bloquea comillas claramente incompletas", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: `${BODY_OK}\n\nEl jugador dijo: "fue una experiencia increíble y repetiría sin dudarlo.`,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/Comillas claramente incompletas/);
  });

  test("bloquea menciones crudas de redes sociales en el contenido", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: `${BODY_OK}\n\nLa cuenta @brunson confirmó la noticia en sus redes sociales.`,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/Texto residual de redes sociales/);
  });

  test("elimina automáticamente botones residuales (Compartir, Whatsapp)", () => {
    const r = reviewPublication({
      title: "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU",
      excerpt: "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC.",
      content: `${BODY_OK}\n\nCompartir en Whatsapp y comentar la noticia con otros lectores.`,
    });
    expect(r.clean.content).not.toMatch(/whatsapp|compartir/i);
    expect(r.ok).toBe(true);
  });
});

describe("filtro editorial determinista", () => {
  const TITLE_OK = "Jalen Brunson aparecerá como invitado especial en Law & Order: SVU";
  const EXCERPT_OK =
    "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC y aparecerá en un episodio que se emitirá durante 2026.";

  test("bloquea complementos temporales incompletos", () => {
    expect(
      hasIncompleteTemporalFragment(
        "Mediante un comunicado oficial emitido el pasado, el club respondió.",
      ),
    ).toBe(true);
    expect(
      hasIncompleteTemporalFragment("La decisión fue anunciada este martes por el club."),
    ).toBe(false);
    const r = reviewPublication({
      title: TITLE_OK,
      excerpt: EXCERPT_OK,
      content: `${BODY_OK}\n\nMediante un comunicado oficial emitido el pasado, el club explicó su postura.`,
    });
    expect(r.reasons.join(" ")).toMatch(/Fragmento temporal incompleto/);
  });

  test("reserva Crónica para eventos terminados con resultado y desarrollo", () => {
    const r = reviewPublication({
      title: TITLE_OK,
      excerpt: EXCERPT_OK,
      content: BODY_OK,
      articleType: "cronica",
    });
    expect(r.reasons.join(" ")).toMatch(/Crónica requiere/);
  });

  test("bloquea residuos de navegación tipo 'Google en en en Telegram en por Mail'", () => {
    const r = reviewPublication({
      title: TITLE_OK,
      excerpt: EXCERPT_OK,
      content: `${BODY_OK}\n\nGoogle en en en Telegram en por Mail 0 comentarios`,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/navegaci[oó]n|redes sociales/i);
  });

  test("bloquea una entradilla rota que termina en 'por. tras'", () => {
    const r = reviewPublication({
      title: TITLE_OK,
      excerpt:
        "El base de los Knicks grabó un cameo para la próxima temporada de la serie de NBC por. tras",
      content: BODY_OK,
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/entradilla/i);
  });

  test("una noticia de futbol no puede publicarse en la categoría NFL", () => {
    const r = reviewPublication({
      title: "El América venció a Chivas en el clásico nacional de la Liga MX",
      excerpt:
        "El conjunto azulcrema se impuso en el estadio con goles en la segunda parte y se mantiene en la parte alta de la tabla general del torneo.",
      content: [
        "El América venció a Chivas en el clásico nacional disputado en la Liga MX. El equipo azulcrema controló el balón durante buena parte del encuentro.",
        "El primer gol llegó tras una jugada por la banda derecha. El portero rival no alcanzó a desviar el remate dentro del área.",
        "Con este resultado el conjunto local suma tres puntos y se mantiene en zona de clasificación directa a la siguiente fase del torneo.",
      ].join("\n\n"),
      category: "nfl",
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/futbol|categor[ií]a/i);
  });

  test("una nota limpia con categoría correcta sí se publica", () => {
    const r = reviewPublication({
      title: TITLE_OK,
      excerpt: EXCERPT_OK,
      content: BODY_OK,
      category: "nba",
      source: "ESPN",
      sourceUrl: "https://espn.com/nba/story/brunson",
      automatic: true,
    });
    expect(r.reasons).toEqual([]);
    expect(r.ok).toBe(true);
  });
});

// ── Clasificación por deporte, residuos de agencia y originalidad ────────────
import {
  detectSportCategory,
  hasAgencyResidue,
  sourceCopyReasons,
} from "../src/lib/content-quality";

describe("clasificación por deporte", () => {
  test("una nota de MotoGP nunca se clasifica como Fórmula 1", () => {
    const title = "MotoGP estudia poner una clasificación más para la carrera sprint";
    const body =
      "MotoGP analiza añadir una clasificación propia para la carrera sprint del sábado. La idea, que recuerda al formato de la Fórmula 1, se discutió con los equipos.";
    expect(detectSportCategory(`${title} ${body}`)).toBe("motogp");
  });

  test("el filtro bloquea una nota de MotoGP guardada en formula-1", () => {
    const r = reviewPublication({
      title: "MotoGP estudia poner una clasificación más para la carrera sprint",
      excerpt:
        "El campeonato analiza una sesión de clasificación propia para la carrera sprint del sábado, un cambio que afectaría al orden de la parrilla de MotoGP.",
      content: [
        "MotoGP analiza añadir una sesión de clasificación exclusiva para la carrera sprint del sábado. La propuesta se discutió con los equipos durante el fin de semana.",
        "El formato actual reparte la parrilla del sprint y de la carrera larga con una única clasificación. Los pilotos de Moto2 y Moto3 no se verían afectados por el cambio.",
        "La decisión final dependerá de la comisión del campeonato, que volverá a reunirse antes del inicio de la próxima temporada de motociclismo.",
      ].join("\n\n"),
      category: "formula-1",
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/motogp/i);
  });
});

describe("residuos de agencia", () => {
  test("IMAGO suelto impide publicar", () => {
    expect(hasAgencyResidue("IMAGO\n\nEl piloto celebró la victoria en el circuito.")).toBe(true);
  });

  test("una atribución periodística válida no bloquea", () => {
    expect(hasAgencyResidue("Según informó la agencia EFE, el club cerró el fichaje.")).toBe(false);
  });
});

describe("originalidad frente a la fuente", () => {
  const fuente = [
    "El Estadio Deportivo informó que el conjunto sevillano cerró la incorporación del delantero tras varias semanas de negociación con el club de origen.",
    "El futbolista firmará por tres temporadas y se incorporará a los entrenamientos del grupo la próxima semana en la ciudad deportiva del club.",
  ].join("\n\n");

  test("un párrafo copiado queda bloqueado", () => {
    const reasons = sourceCopyReasons(fuente, fuente);
    expect(reasons.length).toBeGreaterThan(0);
  });

  test("una redacción propia no se bloquea", () => {
    const propio = [
      "El delantero jugará en Sevilla las tres próximas campañas, según confirmó el club en un comunicado difundido este domingo por la mañana.",
      "Su presentación está prevista para los próximos días y comenzará a ejercitarse con sus nuevos compañeros cuando complete el reconocimiento médico.",
    ].join("\n\n");
    expect(sourceCopyReasons(propio, fuente)).toEqual([]);
  });
});
