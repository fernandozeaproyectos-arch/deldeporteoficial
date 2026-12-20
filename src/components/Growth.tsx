import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { growthSnapshot } from "@/lib/growth.functions";
export function Growth({ expanded = false }: { expanded?: boolean }) {
  const [open, set] = useState(false);
  const snapshot = useServerFn(growthSnapshot);
  const { data, isError } = useQuery({
    queryKey: ["admin-growth"],
    queryFn: () => snapshot(),
    enabled: expanded || open,
    retry: false,
    staleTime: 60000,
    gcTime: 0,
  });
  const content = data ? <><GrowthReport data={data}/><MapCheck/></> : <p role="status">{isError ? "No se pudieron verificar las cifras." : "Consultando el portal…"}</p>;
  if (expanded) return <div className="rounded-lg border bg-card p-4">{content}</div>;
  return <details className="rounded-lg border bg-card p-4" onToggle={e => set(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">Posicionamiento y crecimiento</summary>
    {open && content}
  </details>;
}
export function GrowthReport({ data: d }: { data: Awaited<ReturnType<typeof growthSnapshot>> }) {
  return (
    <section className="mt-4 grid gap-4 text-sm">
      <p>
        Inventario editorial · {new Date(d.at).toLocaleString("es-MX")}. Consulta la indexación en
        Search Console.
      </p>
      <dl className="grid gap-2 sm:grid-cols-3">
        {[
          ["Publicaciones", d.total],
          ["Candidatas a News · 48 h", d.recent],
          ["Originales de corresponsales", d.original],
        ].map(([k, n]) => (
          <div key={k} className="rounded bg-muted p-3">
            <dt>{k}</dt>
            <dd className="text-2xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>
      {d.rss > 0 && <p role="status">Revisar {d.rss} ciclos RSS interrumpidos en 24 h.</p>}
      {d.rights > 0 && (
        <p>
          {d.rights} notas automáticas en 48 h sin licencia de imagen consignada. Comprobar
          permisos.
        </p>
      )}
      {d.recent > 1000 && <p>El volumen de News supera las 1.000 URL del mapa actual.</p>}
      <nav className="flex flex-wrap gap-3" aria-label="Consultar mapas XML">
        {["sitemap", "sitemap-pages", "news-sitemap", "video-sitemap"].map((n) => (
          <a key={n} className="underline" target="_blank" rel="noopener" href={"/" + n + ".xml"}>
            {n}.xml
          </a>
        ))}
      </nav>
      <p>
        Configuración detectada · GA4 {d.ga ? "configurado" : "pendiente"} · Etiqueta de Google{" "}
        {d.google ? "presente" : "ausente"} · Etiqueta de Bing {d.bing ? "presente" : "ausente"}. La
        propiedad puede verificarse por otros medios.
      </p>
      <p>
        Falta conectar informes de rendimiento. Consulta clics, impresiones, CTR, posición, páginas,
        países, consultas, News y Discover en{" "}
        <a className="underline" href="https://search.google.com/search-console/">
          Search Console
        </a>
        , referencias de IA identificables en{" "}
        <a className="underline" href="https://analytics.google.com/">
          Analytics
        </a>{" "}
        y rastreo en{" "}
        <a className="underline" href="https://www.bing.com/webmasters/">
          Bing
        </a>
        .
      </p>
    </section>
  );
}

function MapCheck() {
  const [result, setResult] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    const rows = await Promise.all(
      ["sitemap", "sitemap-pages", "news-sitemap", "video-sitemap"].map(async (name) => {
        try {
          const response = await fetch("/" + name + ".xml", {
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(12000),
          });
          if (!response.ok) return name + " · HTTP " + response.status;
          const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
          if (
            doc.documentElement.localName !== (name === "sitemap" ? "sitemapindex" : "urlset") ||
            doc.querySelector("parsererror")
          )
            return name + " · XML inválido";
          const n = doc.documentElement.childElementCount;
          return name + " · " + (n ? n + " entradas" : "sin entradas");
        } catch {
          return name + " · no disponible";
        }
      }),
    );
    setResult(rows);
    setBusy(false);
  }
  return (
    <div className="mt-4">
      <button
        type="button"
        className="rounded bg-primary p-3 text-primary-foreground"
        disabled={busy}
        onClick={check}
      >
        {busy ? "Comprobando…" : "Comprobar mapas del sitio"}
      </button>
      <ul aria-live="polite">
        {result.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}
