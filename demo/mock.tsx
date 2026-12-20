import { sample } from "../src/lib/bureau.demo";
const data = sample();
export const SiteHeader = () => null,
  SiteFooter = () => null;
export const directory = async () => data;
const state = {
  ...data,
  stories: data.stories.map((s, i) => ({
    ...s,
    status: ["review", "review", "published", "draft", "draft", "draft"][i],
    content: "Texto de demostración. Puedes editarlo aquí sin enviar datos al servidor.",
    photos: [],
    category: "futbol",
  })),
  invites: [],
};
export const desk = async ({ data: admin }) => {
  const snapshot = structuredClone({ ...state, admin });
  if (typeof admin === "string") {
    snapshot.admin = true;
    snapshot.people = snapshot.people.filter((p) => p.slug === admin);
    snapshot.projects = snapshot.projects.filter((p) => p.bureau === admin);
    snapshot.stories = snapshot.stories.filter((p) => p.bureau === admin);
  }
  window.dispatchEvent(new CustomEvent("demo-live", { detail: snapshot }));
  return snapshot;
};
export async function act({ data: v }) {
  if (v.op === "live-access") {
    state.people.find((p) => p.slug === v.handle).live = v.permission;
    return;
  }
  if (v.op === "withdraw") {
    state.stories.find((x) => x.id === v.item).status = "archived";
    return;
  }
  if (v.op === "review") {
    const s = state.stories.find((x) => x.id === v.item);
    s.status = v.decision === "publish" ? "published" : "draft";
    s.feedback = v.note;
    return;
  }
  if (v.op === "write") {
    const id = v.item || crypto.randomUUID();
    const entry = {
      id,
      title: v.headline,
      excerpt: v.summary,
      content: v.body,
      category: v.section,
      kind: v.format_name,
      series: v.project,
      bureau: "el-kelbys",
      status: v.send ? "review" : "draft",
      photos: [],
      video_url: v.video,
    };
    state.stories = [entry, ...state.stories.filter((s) => s.id !== id)];
    return id;
  }
  if (v.op === "series" || v.op === "profile") {
    if (v.portraitFile) v.value.portrait = "data:image/jpeg;base64," + v.portraitFile;
    if (v.coverFile) v.value.cover_url = "data:image/jpeg;base64," + v.coverFile;
    const list = v.op === "series" ? state.projects : state.people;
    const idx = list.findIndex((row) => row.slug === v.value.slug);
    if (idx < 0) list.push(v.value);
    else list[idx] = v.value;
    return;
  }
  throw Error("Los cambios administrativos están desactivados en esta vista.");
}
export function uploadPrivatePhoto() {
  throw Error("Las cargas están desactivadas en esta vista.");
}
export const removePrivatePhoto = uploadPrivatePhoto;
const files = new Map();
export async function uploadMedia(file, progress) {
  const id = crypto.randomUUID();
  files.set(id, URL.createObjectURL(file));
  for (const n of [20, 60, 100]) {
    progress(n);
    await new Promise((r) => setTimeout(r, 120));
  }
  return id;
}
export async function quick({ data: v }) {
  const id = v.item || crypto.randomUUID();
  const entry = {
    ...v,
    id,
    quick: true,
    updated_at: new Date().toISOString(),
    title: v.title || v.kind,
    gallery: v.gallery?.map((id) => ({ id, url: files.get(id) })),
    scheduled_at: v.scheduledAt,
    status:
      v.mode === "schedule"
        ? "scheduled"
        : v.mode === "direct" || v.mode === "publish"
          ? "published"
          : v.mode,
    excerpt: v.description,
    content: v.body || "",
    photos: [],
    series: v.project,
    preview: files.get(v.asset),
    thumb: files.get(v.poster),
    video_url: v.url,
    signature: state.people.find((p) => p.slug === v.bureau)?.name,
    begins: v.begins || new Date().toISOString(),
    ends_at: v.ends || new Date(Date.now() + 3600000).toISOString(),
  };
  state.stories = [entry, ...state.stories.filter((x) => x.id !== id)];
  return id;
}
export async function changeLive({ data: v }) {
  const x = state.stories.find((x) => x.id === v.item);
  if (v.state === "Ampliar") x.ends_at = new Date(Date.parse(x.ends_at) + 1800000).toISOString();
  else {
    x.stream = v.state;
    x.confirmed = v.verified;
  }
  return true;
}

export const importDetails = async () => null;
export const mediaCommand = async () => {
  throw Error("Ajustes desactivados en la vista previa.");
};
if (document.title.startsWith("Mi redacción · Vista previa")) {
  const test = new URLSearchParams(location.search).has("prueba");
  if (test) {
    state.people = [
      {
        slug: "prueba-privada",
        name: "Corresponsal de prueba",
        city: "Prueba",
        country: "Prueba",
        portrait: "",
        youtube: "",
        instagram: "",
        tiktok: "",
        visible: false,
      },
    ];
    state.projects = [
      {
        slug: "proyecto-prueba-privada",
        bureau: "prueba-privada",
        name: "Proyecto privado de prueba",
      },
    ];
    state.stories = [];
  } else {
    if (new URLSearchParams(location.search).has("admin"))
      state.people.push({
        ...state.people[0],
        slug: "otra-redaccion",
        name: "Perfil de prueba",
        city: "Ciudad de prueba",
        country: "Demo",
        visible: false,
        tiktok: "",
        instagram: "",
        youtube: "",
        portrait: "",
      });
    if (new URLSearchParams(location.search).has("gestion")) {
      state.people[0].portrait = "/retrato.jpg";
      state.people[0].portrait_y = 95;
    }
    state.people[0].linked = true;
    state.people[0].live = {
      enabled: true,
      official_tt: true,
      official_yt: false,
      channel: "",
      minutes: 60,
    };
    state.stories = [
      "A pie de campo en Madrid",
      "La previa del partido",
      "Una pregunta al capitán",
      "Una tarde de fútbol",
    ].map((title, i) => ({
      title,
      id: "example" + i,
      quick: true,
      category: "futbol",
      kind: ["Artículo", "Fotografía", "Vídeo", "Artículo"][i],
      topic: i === 2 ? "Entrevista" : "",
      status: ["draft", "review", "draft", "published"][i],
      feedback: i === 0 ? "Añade una frase de contexto antes de la crónica." : "",
      series: state.projects[0].slug,
      bureau: state.people[0].slug,
      photos: [],
      excerpt: "Ejemplo para la vista previa privada.",
      content: "Contenido de demostración.",
      updated_at: new Date(Date.now() - i * 86400000).toISOString(),
      thumb: "/sample.jpg",
      poster: "sample",
    }));
  }
}
if (
  document.title.startsWith("Mi redacción · Vista previa") &&
  new URLSearchParams(location.search).has("admin")
) {
  if (!new URLSearchParams(location.search).has("gestion"))
    state.stories.unshift({
      ...state.stories[0],
      id: "demo-live",
      kind: "Directo",
      title: "Directo de ejemplo · Madrid",
      status: "published",
      video_url: "https://www.tiktok.com/@elkelbys/live",
      signature: "EL KELBYS",
      stream: "En vivo",
      confirmed: true,
      begins: new Date().toISOString(),
      ends_at: new Date(Date.now() + 3600000).toISOString(),
      feedback: "",
    });
}
export const resolveTikTok = async () => null;

export const recoverThumbnails = async () => ({ checked: 0, stored: 0, unavailable: 0, skipped: 0, failed: 0 });
