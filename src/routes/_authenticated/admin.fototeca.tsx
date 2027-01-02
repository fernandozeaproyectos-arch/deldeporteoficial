import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeCoverFile } from "@/lib/cover-normalize";
import { PHOTO_RIGHTS, PRIORITY_CLUBS, photoUrl, type PhotoKind, type PhotoRights } from "@/lib/photo-library";
import { photoLibraryCoverage, photoLibraryList, photoLibraryRemove, photoLibrarySave } from "@/lib/photo-library.functions";
import type { ClubCoverage } from "@/lib/photo-library";

export const Route = createFileRoute("/_authenticated/admin/fototeca")({ component: Fototeca });

const button = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-50";
const main = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50";
const field = "min-h-10 w-full rounded-md border bg-background px-3 text-sm";
const label = "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function Fototeca() {
  const client = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["photo-library"], queryFn: () => photoLibraryList() });
  const [kind, setKind] = useState<PhotoKind>("jugador");
  const [subject, setSubject] = useState("");
  const [club, setClub] = useState("");
  const [credit, setCredit] = useState("");
  const [rights, setRights] = useState<PhotoRights>("propia");
  const [confirmed, setConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [filter, setFilter] = useState("");
  const [coverage, setCoverage] = useState<ClubCoverage[] | null>(null);
  const [checking, setChecking] = useState(false);

  async function check() {
    setChecking(true);
    try {
      setCoverage([]);
      let from: number | null = 0;
      while (from !== null) {
        const page: { rows: ClubCoverage[]; next: number | null } = await photoLibraryCoverage({ data: { from } });
        setCoverage((old) => [...(old ?? []), ...page.rows]);
        from = page.next;
      }
    } catch (error) {
      setMessage({ text: (error as Error).message || "No se pudo revisar", bad: true });
    } finally {
      setChecking(false);
    }
  }
  const startFor = (c: string, k: PhotoKind, name = "") => {
    setClub(c);
    setKind(k);
    setSubject(name);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pick = (f: File | undefined) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return setMessage({ text: "Elige una foto.", bad: true });
    if (!confirmed) return setMessage({ text: "Confirma que DelDeporte tiene derecho a usar la foto.", bad: true });
    setBusy(true);
    setMessage(null);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Tu sesión venció. Vuelve a iniciar sesión.");
      const jpg = await normalizeCoverFile(file);
      if (jpg.size > 20 * 1024 * 1024) throw new Error("La foto supera 20 MB.");
      const path = `${auth.user.id}/${Date.now()}-${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from("article-images").upload(path, jpg, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
      if (up.error) throw new Error(up.error.message);
      await photoLibrarySave({ data: { kind, subject, club, path, credit, rights, confirmed: true } });
      await client.invalidateQueries({ queryKey: ["photo-library"] });
      setFile(null);
      setPreview(null);
      setSubject("");
      setConfirmed(false);
      setMessage({ text: "Foto guardada. Las próximas piezas de este club ya la usan.", bad: false });
    } catch (error) {
      setMessage({ text: (error as Error).message || "No se pudo guardar la foto", bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("¿Retirar esta foto de la fototeca? Las piezas dejarán de usarla.")) return;
    try {
      await photoLibraryRemove({ data: { id } });
      await client.invalidateQueries({ queryKey: ["photo-library"] });
    } catch (error) {
      setMessage({ text: (error as Error).message, bad: true });
    }
  }

  if (isPending) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
  if (isError) return <div className="p-6"><p>No se pudo cargar la fototeca.</p><button className={button + " mt-3"} onClick={() => refetch()}>Reintentar</button></div>;
  if (!data.installed) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-black">Fototeca</h1>
        <p className="mt-2 text-sm text-muted-foreground">Falta crear la tabla. Ejecuta en Lovable el SQL de la migración «fototeca» y recarga esta página.</p>
      </div>
    );
  }

  const shown = data.photos.filter((p) => !filter || `${p.club} ${p.subject}`.toLowerCase().includes(filter.toLowerCase()));
  const clubs = [...new Set(shown.map((p) => p.club))].sort();

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-black">Fototeca</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Fotos con derechos de jugadores y estadios. Las piezas gráficas de redes y de la web las usan antes que las de Wikimedia:
          la figura, con gesto de fuerza o alegría y la camiseta de su club; el estadio, lleno y bien encuadrado.
        </p>
      </header>

      <form onSubmit={submit} className="grid gap-4 rounded-lg border bg-background p-4 sm:grid-cols-[220px_1fr]">
        <label
          className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-md border-2 border-dashed text-center text-sm text-muted-foreground hover:bg-secondary"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
        >
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <><ImagePlus className="h-8 w-8" />Arrastra o elige la foto</>}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>

        <div className="space-y-3">
          <div className="flex gap-2">
            {(["jugador", "estadio"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={kind === k ? main : button}>{k === "jugador" ? "Jugador" : "Estadio"}</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className={label}>{kind === "jugador" ? "Jugador" : "Estadio"}</span>
              <input className={field} required minLength={2} maxLength={80} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={kind === "jugador" ? "Lamine Yamal" : "Estadio Olímpico de Montjuïc"} />
            </div>
            <div>
              <span className={label}>Club</span>
              <input className={field} required minLength={2} maxLength={80} list="fototeca-clubs" value={club} onChange={(e) => setClub(e.target.value)} placeholder="Barcelona" />
              <datalist id="fototeca-clubs">{PRIORITY_CLUBS.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className={label}>Crédito (sale en el pie)</span>
              <input className={field} required minLength={2} maxLength={120} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="Kelbys · DelDeporte" />
            </div>
            <div>
              <span className={label}>Origen y derechos</span>
              <select className={field} value={rights} onChange={(e) => setRights(e.target.value as PhotoRights)}>
                {Object.entries(PHOTO_RIGHTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>Confirmo que DelDeporte tiene derecho a publicar esta foto en la web y en redes. Las fotos de agencias o webs sin licencia no se pueden usar.</span>
          </label>
          <button className={main} disabled={busy}>{busy ? "Guardando…" : "Guardar en la fototeca"}</button>
          {message && <p role="status" className={`text-sm font-medium ${message.bad ? "text-destructive" : "text-primary"}`}>{message.text}</p>}
        </div>
      </form>

      <section className="space-y-3 rounded-lg border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black">Qué falta</h2>
            <p className="text-sm text-muted-foreground">Figura y estadio que usan hoy las piezas de cada club prioritario. Tarda alrededor de un minuto.</p>
          </div>
          <button type="button" className={button} onClick={check} disabled={checking}>{checking ? "Revisando…" : coverage ? "Volver a revisar" : "Revisar clubes prioritarios"}</button>
        </div>
        {coverage && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="py-2 pr-3">Club</th><th className="py-2 pr-3">Figura</th><th className="py-2">Estadio</th></tr>
              </thead>
              <tbody>
                {[...coverage].sort((a, b) => Number(!!a.star && !!a.stadium) - Number(!!b.star && !!b.stadium)).map((c) => (
                  <tr key={c.club} className="border-t align-top">
                    <td className="py-2 pr-3 font-bold">{c.club}</td>
                    {(["star", "stadium"] as const).map((k) => {
                      const v = c[k];
                      const kindOf: PhotoKind = k === "star" ? "jugador" : "estadio";
                      return (
                        <td key={k} className="py-2 pr-3">
                          {v ? (
                            <span>
                              <a href={v.page} target="_blank" rel="noreferrer" className="underline">{v.name}</a>{" "}
                              <span className="text-xs text-muted-foreground">{v.own ? "· fototeca" : "· Wikimedia"}</span>{" "}
                              {!v.own && <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => startFor(c.club, kindOf)}>Subir una mejor</button>}
                            </span>
                          ) : (
                            <button type="button" className="font-semibold text-destructive hover:underline" onClick={() => startFor(c.club, kindOf)}>Falta · subir</button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">{data.photos.length} fotos</h2>
          <input className={field + " max-w-xs"} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar club o jugador" />
        </div>
        {!clubs.length && <p className="text-sm text-muted-foreground">Todavía no hay fotos.</p>}
        {clubs.map((c) => (
          <div key={c}>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">{c}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {shown.filter((p) => p.club === c).map((p) => (
                <figure key={p.id} className="overflow-hidden rounded-md border bg-background">
                  <img src={photoUrl(p.path)} alt={p.subject} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  <figcaption className="space-y-1 p-2 text-xs">
                    <p className="font-bold">{p.subject} <span className="font-normal text-muted-foreground">· {p.kind}</span></p>
                    <p className="text-muted-foreground">{p.credit} · {PHOTO_RIGHTS[p.rights].split(" (")[0]}</p>
                    <button type="button" onClick={() => remove(p.id)} className="inline-flex items-center gap-1 text-destructive hover:underline"><Trash2 className="h-3 w-3" />Retirar</button>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
