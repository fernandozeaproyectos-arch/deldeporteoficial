import { useState, useEffect } from "react";
import { Radio } from "lucide-react";
import { act, changeLive, quick } from "@/lib/bureau.functions";
import { projectFor, tikLive } from "@/lib/creator";
import { activeLive, social } from "@/lib/dispatch-media";
import type { Desk } from "@/lib/bureau";
type Run = (fn: () => Promise<unknown>, message: string) => void;
type Item = Desk["stories"][number];
type Account = "tt" | "tt-team" | "yt" | "yt-team";
const official = "https://www.tiktok.com/@deldeporte/live";
export function LivePermissions({ p, run }: { p: Desk["people"][number]; run: Run }) {
  const g = p.live;
  return (
    <details>
      <summary>Permisos de transmisión · {p.name}</summary>
      <form
        key={p.slug}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const permission = {
            enabled: f.has("enabled"),
            official_tt: f.has("official_tt"),
            official_yt: f.has("official_yt"),
            channel: String(f.get("channel") || "")
              .trim()
              .replace(/\/$/, ""),
            minutes: Number(f.get("minutes")),
          };
          run(
            () => act({ data: { op: "live-access", handle: p.slug, permission } }),
            "Permisos de transmisión guardados",
          );
        }}
      >
        <label>
          <input name="enabled" type="checkbox" defaultChecked={g?.enabled} /> Autorizado para
          activar transmisiones en vivo
        </label>
        <label>
          Duración inicial en minutos
          <input
            type="number"
            min="15"
            max="360"
            required
            name="minutes"
            defaultValue={g?.minutes || 60}
          />
        </label>
        <p>
          Estas opciones solo muestran coberturas en DelDeporte. Actívalas tras verificar el acceso
          del corresponsal en cada plataforma.
        </p>
        <label>
          <input name="official_tt" type="checkbox" defaultChecked={g?.official_tt} /> TikTok
          oficial · @deldeporte
        </label>
        <label>
          Canal oficial de YouTube · URL del canal
          <input
            type="url"
            placeholder="https://www.youtube.com/@…"
            name="channel"
            defaultValue={g?.channel}
          />
        </label>
        <label>
          <input name="official_yt" type="checkbox" defaultChecked={g?.official_yt} /> YouTube
          oficial
        </label>
        <button>Guardar permisos de transmisión</button>
      </form>
    </details>
  );
}
export function LiveActions({
  item,
  run,
  done,
  extend = true,
}: {
  item: Item;
  run: Run;
  done?: () => void;
  extend?: boolean;
}) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), 3000);
    return () => clearInterval(id);
  }, []);
  if (!activeLive(item, now))
    return (
      <p>
        {item.stream === "Cancelada"
          ? "Cobertura suspendida"
          : item.stream === "Programada"
            ? "Cobertura programada"
            : "Cobertura finalizada"}
      </p>
    );
  function update(state: "Ampliar" | "Finalizada") {
    run(
      async () => {
        await changeLive({ data: { item: item.id, state, verified: false } });
        if (state === "Finalizada") done?.();
      },
      state === "Ampliar" ? "Vigencia ampliada 30 minutos" : "Cobertura finalizada en DelDeporte",
    );
  }
  return (
    <section className="my-3 rounded-xl border border-red-200 bg-red-50 p-4 text-foreground">
      <strong>🔴 EN VIVO · {item.title}</strong>
      <p>
        Hasta las{" "}
        {new Date(item.ends_at!).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })} ·
        hora local
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-lg bg-red-700 text-white p-3 font-bold"
          onClick={() => update("Finalizada")}
        >
          Finalizar cobertura
        </button>
        {extend && (
          <button type="button" className="rounded-lg border p-3" onClick={() => update("Ampliar")}>
            Ampliar 30 min
          </button>
        )}
      </div>
      <small>Finalizar aquí retira la tarjeta. Cierra también la emisión en la plataforma.</small>
    </section>
  );
}
export function LiveForm({ d, run, done }: { d: Desk; run: Run; done: () => void }) {
  const p = d.people[0],
    g = d.delegated
      ? {
          official_tt: false,
          official_yt: false,
          minutes: 60,
          channel: "",
          ...p.live,
          enabled: true,
        }
      : p.live,
    personal = tikLive(p.tiktok);
  const [requestId] = useState(() => crypto.randomUUID());
  const [src, pick] = useState<Account>(
    personal
      ? "tt"
      : g?.official_tt
        ? "tt-team"
        : p.youtube
          ? "yt"
          : g?.official_yt
            ? "yt-team"
            : "yt",
  );
  const choices = d.projects.filter((x) => x.visible && x.bureau === p.slug);
  const [project, choose] = useState(projectFor({ ...d, projects: choices }, p.slug));
  const current = d.stories.find((x) => x.status === "published" && activeLive(x));
  if (current) return <LiveActions item={current} run={run} done={done} extend={!!g?.enabled} />;
  if (!g?.enabled || !p.visible)
    return (
      <p>Tu perfil necesita autorización para activar directos. Contacta con administración.</p>
    );
  const tt = src.startsWith("tt");
  const options: [Account, string, boolean][] = [
    ["tt", "TikTok personal", !!personal],
    ["tt-team", "TikTok DelDeporte", g.official_tt],
    ["yt", "YouTube personal", !!p.youtube],
    ["yt-team", "YouTube DelDeporte", g.official_yt && !!g.channel],
  ];
  const url = src === "tt" ? personal : official;
  return (
    <form
      className="live-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          yt = String(f.get("youtube") || "").trim(),
          title = String(f.get("headline") || "").trim();
        run(async () => {
          if (!title || !f.has("started") || !options.find(([k]) => k === src)?.[2])
            throw Error("Elige una cuenta autorizada, escribe un título y confirma el inicio.");
          if (!tt || yt) {
            const link = social(yt);
            if (link?.name !== "YouTube" || link.vertical)
              throw Error("Pega el enlace de la emisión de YouTube, no el del canal.");
          }
          await quick({
            data: {
              item: null,
              version: null,
              bureau: p.slug,
              project,
              topic: "",
              title,
              description: "",
              kind: "Directo",
              category: "futbol",
              body: "",
              recorded: null,
              asset: null,
              poster: null,
              url: tt ? url : yt,
              stream: "En vivo",
              begins: null,
              ends: null,
              confirmed: true,
              mode: d.delegated ? "publish" : "direct",
              ...(d.delegated ? { delegated: true, requestId, authorized: f.has("started") } : {}),
              liveSource: src,
              simulcast: tt ? yt : "",
              teamMirror: f.has("teamMirror"),
            },
          });
          done();
        }, "Cobertura activa en DelDeporte");
      }}
    >
      <label>
        Plataforma y cuenta
        <select value={src} onChange={(e) => pick(e.target.value as Account)}>
          {options.map(([k, n, ok]) => (
            <option key={k} value={k} disabled={!ok}>
              {n}
              {!ok ? " · Sin autorización o perfil" : ""}
            </option>
          ))}
        </select>
      </label>
      {tt ? (
        <div className="rounded-lg border bg-secondary p-3 text-foreground">
          <a
            className="block py-2 font-semibold underline"
            target="_blank"
            rel="noopener noreferrer"
            href={url}
          >
            Abrir TikTok LIVE · {url.split("/")[3]} ↗
          </a>
          <p className="text-sm">
            Primero inicia el LIVE en TikTok. Después activa aquí la cobertura para que los lectores
            puedan abrir tu directo en TikTok.
          </p>
        </div>
      ) : (
        <>
          <a href={src === "yt" ? p.youtube : g.channel} target="_blank" rel="noreferrer">
            Abrir canal ↗
          </a>
          <label>
            Enlace de la emisión de YouTube
            <input
              key={src}
              type="url"
              name="youtube"
              required
              placeholder="https://www.youtube.com/live/…"
            />
          </label>
        </>
      )}
      <label>
        Título de la cobertura
        <input name="headline" required maxLength={220} placeholder="¿Qué estás cubriendo?" />
      </label>
      {choices.length > 1 && (
        <label>
          Proyecto
          <select value={project} onChange={(e) => choose(e.target.value)}>
            {choices.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {tt && (p.youtube || g.official_yt) && (
        <details>
          <summary>También estoy emitiendo en YouTube</summary>
          <p>
            Opcional. Permite ver el directo en DelDeporte si ambas emisiones ya están en marcha.
          </p>
          <label>
            Enlace de la emisión simultánea
            <input type="url" key={src} name="youtube" />
          </label>
          {g.official_yt && (
            <label>
              <input type="checkbox" key={src} name="teamMirror" /> Usar el canal oficial de YouTube
            </label>
          )}
        </details>
      )}
      <p>Duración inicial de {g.minutes} minutos. Podrás ampliarla o terminar antes.</p>
      <label>
        <input type="checkbox" key={src} name="started" required />{" "}
        {d.delegated
          ? "Confirmo que el corresponsal ya está transmitiendo en esta cuenta y tengo autorización para mostrar la cobertura. Esto no inicia la emisión externa."
          : "Ya he iniciado la transmisión en la plataforma"}
      </label>
      <button className="flex w-full justify-center items-center gap-2">
        <Radio size={18} /> Activar cobertura en vivo
      </button>
    </form>
  );
}
