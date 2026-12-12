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
        instagram: "",
        youtube: "",
        tiktok: "",
        visible: true,
      },
    ],
    projects: [
      {
        name: "Desde Madrid con EL KELBYS",
        bureau,
        slug,
        description: "Crónicas, entrevistas y vídeos desde Madrid.",
        sponsor: "",
        destination: "",
        visible: true,
      },
    ],
    stories: ["Artículo", "Vídeo", "Short", "Cobertura"].map((kind, i) => ({
      kind,
      id: String(i),
      signature: "EL KELBYS",
      slug: "",
      title: [
        "Madrid en día de partido",
        "La jornada en imágenes",
        "Un minuto desde la grada",
        "A pie de campo",
      ][i],
      excerpt: "Ejemplo de formato editorial",
      image_url: null,
      video_url: null,
      published_at: "",
      bureau,
      series: slug,
    })),
  };
}
