import { supabase } from "@/integrations/supabase/client";
export async function uploadMedia(file: Blob, progress: (n: number) => void) {
  if (file.type !== "image/jpeg" || file instanceof File) return uploadMovie(file, progress);
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw Error("Inicia sesión");
  return new Promise<string>((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open("POST", "/api/dispatch-upload");
    req.setRequestHeader("Authorization", "Bearer " + data.session!.access_token);
    req.upload.onprogress = (e) => progress(Math.floor((e.loaded * 100) / file.size));
    req.timeout = 180000;
    req.onerror = req.ontimeout = () =>
      reject(Error("Carga interrumpida. Reintenta con el mismo archivo."));
    req.onload = () =>
      req.status === 200
        ? resolve(JSON.parse(req.responseText).id)
        : reject(
            Error(
              req.status === 415
                ? "Usa JPEG o MP4/MOV H.264 compatible."
                : "Carga fallida. Comprueba tu sesión y reintenta.",
            ),
          );
    req.send(file);
  });
}

import { fingerprint, transfer } from "./resumable";
export async function mediaCommand(body: Record<string, unknown>, owner?: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session || (owner && session.user.id !== owner))
    throw Error("Vuelve a iniciar sesión con la misma cuenta.");
  const res = await fetch("/api/dispatch-upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session.access_token,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      res.status === 415
        ? "Comprueba la duración y el formato MP4/MOV H.264."
        : res.status === 413
          ? "El tamaño supera el límite autorizado."
          : "No se pudo confirmar la operación. Reintenta con el mismo archivo.",
    );
  return res.json();
}
async function uploadMovie(file: Blob, progress: (n: number) => void) {
  const owner = (await supabase.auth.getSession()).data.session?.user.id;
  if (!owner) throw Error("Inicia sesión");
  progress(-1);
  const key = "dispatch-tus:" + owner + ":" + (await fingerprint(file));
  const state = JSON.parse(localStorage.getItem(key) || "null") || { id: crypto.randomUUID() };
  const save = () => localStorage.setItem(key, JSON.stringify(state));
  const command = (op: string) => mediaCommand({ op, id: state.id, size: file.size }, owner);
  save();
  progress(0);
  if (!state.complete) await transfer(file, state, () => command("start"), save, progress);
  const { id } = await command("finish");
  localStorage.removeItem(key);
  progress(100);
  return id as string;
}
