import type { Directory } from "./bureau";
export function sample(): Directory {
  const bureau = "el-kelbys",
    slug = "desde-madrid-con-el-kelbys";
  return {
    demo: true,
    people: [
      {
        name: "EL KELBYS",
        city: "Madrid",
        country: "España",
        slug: bureau,
        portrait: "",
        bio: "Biografía pendiente de confirmación.",
        instagram: "https://www.instagram.com/elkelbys/",
        youtube: "https://www.youtube.com/@kelbys7",
        tiktok: "https://www.tiktok.com/@elkelbys",
        visible: true,
      },
    ],
    projects: [
      {
        name: "Desde Madrid con EL KELBYS",
        bureau,
        slug,
        description: "Crónicas, entrevistas y vídeos desde Madrid.",
        topics:
          "Santiago Bernabéu, Valdebebas, Llegadas al entrenamiento, Entrevistas con aficionados, Previa y pospartido, Fútbol español",
        sponsor: "",
        destination: "",
        visible: true,
      },
    ],
    stories: ["Vídeo", "Vídeo", "Directo", "Artículo", "Fotografía", "Cobertura"].map(
      (kind, i) => ({
        kind,
        id: String(i),
        signature: "EL KELBYS",
        slug: "",
        title: [
          "Prueba vertical · 9:16",
          "Prueba horizontal · 16:9",
          "Directo en preparación · TikTok LIVE",
          "A pie de campo",
          "Fotografía pendiente",
          "Ambiente previo al partido",
        ][i],
        excerpt: "Ejemplo de formato editorial",
        image_url: null,
        video_url:
          i === 0
            ? "/assets/360x640.mp4"
            : i === 1
              ? "/assets/640x360.mp4"
              : i === 2
                ? "https://www.tiktok.com/@elkelbys/live"
                : null,
        ...(i === 2
          ? {
              stream: "Programada",
              begins: new Date(Date.now() + 3600000).toISOString(),
              ends_at: new Date(Date.now() + 7200000).toISOString(),
            }
          : {}),
        published_at: "",
        bureau,
        series: slug,
      }),
    ),
  };
}
