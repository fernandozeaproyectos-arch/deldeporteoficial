import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { Newsroom } from "../src/components/Newsroom";
import { LiveCard } from "../src/components/LiveCard";
import { useState, useEffect } from "react";
import { activeLive } from "../src/lib/dispatch-media";
const params = new URLSearchParams(location.search);
function DemoLive() {
  const [data, set] = useState<any>(null);
  useEffect(() => {
    const cb = (e: any) => set(e.detail);
    window.addEventListener("demo-live", cb);
    return () => window.removeEventListener("demo-live", cb);
  }, []);
  if (!data) return null;
  const story = data.stories.find((x) => x.status === "published" && activeLive(x));
  return story ? (
    <div className="max-w-3xl mx-auto p-3">
      <b>Así se verá en el portal · Simulación privada</b>
      <LiveCard story={story} data={data} />
    </div>
  ) : null;
}
const test = new URLSearchParams(location.search).has("prueba");
createRoot(document.getElementById("root")!).render(
  <>
    <div
      style={{
        background: "#112748",
        color: "white",
        fontSize: 12,
        textAlign: "center",
        padding: "7px 10px",
      }}
    >
      {params.has("gestion")
        ? "Simulación privada · Los cambios se pierden al recargar"
        : test
          ? "Prueba privada"
          : "Ejemplos"}{" "}
      · Sin envíos reales{" "}
      {!params.has("gestion") && (
        <a style={{ textDecoration: "underline" }} href={test ? "/" : "/?prueba"}>
          {test ? "Ver ejemplos" : "Ver perfil de prueba"}
        </a>
      )}
    </div>
    {!params.has("gestion") && <DemoLive />}
    <Newsroom staff={params.has("admin")} />
  </>,
);

// Private demo deep links. Navigate through the same controls as the dashboard.
const view = new URLSearchParams(location.search).get("form");
const watcher = new MutationObserver(() => {
  const header = document.querySelector<HTMLAnchorElement>(".creator header a:last-child");
  if (!header) return;
  header.href = "https://deldeporte.com/corresponsales";
  header.target = "_blank";
  header.rel = "noreferrer";
  watcher.disconnect();
  if (view)
    Array.from(document.querySelectorAll<HTMLButtonElement>(".studio-grid button"))
      .find((button) => button.textContent?.trim() === view)
      ?.click();
});
watcher.observe(document.getElementById("root")!, { childList: true, subtree: true });
