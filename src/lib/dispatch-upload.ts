import { supabase } from "@/integrations/supabase/client";
export async function uploadMedia(file: Blob, progress: (n: number) => void) {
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
