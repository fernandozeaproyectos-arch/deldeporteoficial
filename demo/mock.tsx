import { sample } from "../src/lib/bureau.demo";
const data = sample();
export const SiteHeader = () => null,
  SiteFooter = () => null;
export const directory = async () => data;
const state = {
  ...data,
  stories: data.stories.map((s, i) => ({
    ...s,
    status: ["draft", "review", "draft", "review"][i],
    content: "Texto de demostración. Puedes editarlo aquí sin enviar datos al servidor.",
    photos: [],
    category: "futbol",
  })),
  invites: [],
};
export const desk = async ({ data: admin }) => structuredClone({ ...state, admin });
export async function act({ data: v }) {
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
  if (v.op === "review") {
    if (v.decision === "publish") throw Error("Publicación desactivada en la demostración.");
    const s = state.stories.find((x) => x.id === v.item);
    s.status = "draft";
    s.feedback = v.note;
    return;
  }
  throw Error("Los cambios administrativos están desactivados en esta vista.");
}
export function uploadPrivatePhoto() {
  throw Error("Las cargas están desactivadas en esta vista.");
}
export const removePrivatePhoto = uploadPrivatePhoto;
