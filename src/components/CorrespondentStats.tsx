import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { correspondentStats } from "@/lib/stats.functions";
import { compact, type StatItem, type StatsReport } from "@/lib/stats";
import { SocialVideos } from "./SocialVideos";

const REFRESH_MS = 60_000;

export function CorrespondentStats({ initial, embedded = false }: { initial?: string; embedded?: boolean }) {
  const [bureau, setBureau] = useState(initial);
  const load = useServerFn(correspondentStats);
  const { data, error, isFetching, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["correspondent-stats", bureau ?? ""],
    queryFn: () => load({ data: bureau ? { bureau } : {} }),
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
    retry: false,
    gcTime: 0,
  });
  const Container = embedded ? "section" : "main";
  return (
    <Container className="mx-auto max-w-6xl px-4 py-8 grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Estadísticas</p>
          <h1 className="text-3xl font-black">{data ? data.bureau.name : "Estadísticas de corresponsales"}</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {isFetching
              ? "Actualizando…"
              : dataUpdatedAt
                ? "Actualizado a las " +
                  new Date(dataUpdatedAt).toLocaleTimeString("es") +
                  " · se renueva cada minuto"
                : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data?.options && (
            <select
              aria-label="Corresponsal"
              className="rounded border bg-background px-2 py-1"
              value={bureau ?? data.bureau.slug}
              onChange={(e) => setBureau(e.target.value)}
            >
              {data.options.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="rounded border px-3 py-1 text-sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            Actualizar
          </button>
          <a className="rounded border px-3 py-1 text-sm" href="/admin/corresponsales">
            Volver a colaboradores
          </a>
        </div>
      </header>
      {error && !data && (
        <p role="alert" className="rounded bg-secondary p-4">
          {error instanceof Error && error.message.length < 120 && error.message !== "Forbidden"
            ? error.message
            : "No se pudieron cargar las estadísticas. Comprueba que has entrado con tu cuenta de administrador."}
        </p>
      )}
      {!data && !error && <p>Cargando estadísticas…</p>}
      {data && <SocialVideos bureau={data.options ? data.bureau.slug : undefined} />}
      {data && <Report d={data} />}
    </Container>
  );
}

function Tile({ label, value, hint }: { label: string; value: number | null; hint?: string }) {
  return (
    <div className="rounded-lg bg-secondary p-4">
      <dt className="text-xs">{label}</dt>
      <dd className="text-3xl font-black tabular-nums">{compact(value)}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function Report({ d }: { d: StatsReport }) {
  const t = d.totals;
  const max = Math.max(1, ...d.daily.map((x) => x.views));
  return (
    <>
      <section aria-labelledby="web-h" className="grid gap-3">
        <h2 id="web-h" className="text-lg font-bold">
          En la web de DelDeporte
        </h2>
        <dl className="grid gap-3 sm:grid-cols-4">
          <Tile label="Vistas hoy" value={t.webToday} />
          <Tile label="Últimos 7 días" value={t.webWeek} />
          <Tile label="Vistas totales" value={t.web} />
          <Tile label="Piezas publicadas" value={t.stories} />
        </dl>
        <figure className="rounded-lg border p-4">
          <figcaption className="mb-3 text-sm">Vistas por día · últimas 2 semanas</figcaption>
          <div
            className="flex h-32 items-end gap-1"
            role="img"
            aria-label="Vistas diarias en la web"
          >
            {d.daily.map((x) => (
              <div key={x.day} className="flex flex-1 flex-col items-center justify-end h-full">
                <div
                  className="w-full rounded-t bg-primary"
                  style={{ height: `${(x.views / max) * 100}%`, minHeight: x.views ? 2 : 0 }}
                  title={`${x.day}: ${x.views} vistas`}
                />
                <span className="mt-1 text-[10px] text-muted-foreground">{x.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </figure>
      </section>

      <section aria-labelledby="ig-h" className="grid gap-3">
        <h2 id="ig-h" className="text-lg font-bold">
          En el Instagram de DelDeporte
        </h2>
        {t.igPosts ? (
          <dl className="grid gap-3 sm:grid-cols-4">
            <Tile label="Reproducciones" value={t.igViews} />
            <Tile label="Me gusta" value={t.igLikes} />
            <Tile label="Comentarios" value={t.igComments} />
            <Tile label="Publicaciones medidas" value={t.igPosts} />
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            Aún no hay piezas del corresponsal publicadas en el Instagram de DelDeporte.
          </p>
        )}
      </section>

      <section aria-labelledby="own-h" className="grid gap-2 rounded-lg border p-4 text-sm">
        <h2 id="own-h" className="text-lg font-bold">
          Tus perfiles
        </h2>
        <p>
          Las cifras de las cuentas personales aún no están conectadas. Puedes abrir sus perfiles:
        </p>
        <p className="flex flex-wrap gap-3">
          {[
            ["Instagram", d.bureau.instagram],
            ["TikTok", d.bureau.tiktok],
            ["YouTube", d.bureau.youtube],
          ]
            .filter(([, url]) => url)
            .map(([name, url]) => (
              <a
                key={name}
                className="underline"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {name}
              </a>
            ))}
        </p>
      </section>

      <section aria-labelledby="items-h" className="grid gap-3">
        <h2 id="items-h" className="text-lg font-bold">
          Por pieza
        </h2>
        {d.items.length === 0 ? (
          <p className="text-sm">Todavía no tienes piezas publicadas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-2 pr-3">Pieza</th>
                  <th className="py-2 pr-3 text-right">Web hoy</th>
                  <th className="py-2 pr-3 text-right">Web 7 d</th>
                  <th className="py-2 pr-3 text-right">Web total</th>
                  <th className="py-2 pr-3 text-right">IG reprod.</th>
                  <th className="py-2 pr-3 text-right">IG me gusta</th>
                  <th className="py-2 pr-3 text-right">IG coment.</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((i) => (
                  <Row key={i.id} i={i} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Row({ i }: { i: StatItem }) {
  const ig = i.instagram;
  return (
    <tr className="border-b align-top">
      <td className="py-2 pr-3">
        <a className="font-semibold hover:underline" href={"/noticia/" + i.slug}>
          {i.title}
        </a>
        <small className="block text-muted-foreground">
          {i.kind} · {new Date(i.published_at).toLocaleDateString("es")}
          {i.video && i.video.name !== "DelDeporte" && (
            <>
              {" · "}
              <a className="underline" href={i.video.url} target="_blank" rel="noopener noreferrer">
                Ver en {i.video.name}
              </a>
            </>
          )}
          {ig?.permalink && (
            <>
              {" · "}
              <a
                className="underline"
                href={ig.permalink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver en Instagram
              </a>
            </>
          )}
          {ig?.error === "unavailable" && " · Instagram no respondió; cifras de la última lectura"}
        </small>
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">{compact(i.web.today)}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{compact(i.web.week)}</td>
      <td className="py-2 pr-3 text-right tabular-nums font-bold">{compact(i.web.total)}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{ig ? compact(ig.views) : ""}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{ig ? compact(ig.likes) : ""}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{ig ? compact(ig.comments) : ""}</td>
    </tr>
  );
}
