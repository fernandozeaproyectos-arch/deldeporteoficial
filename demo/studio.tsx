import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { Newsroom } from "../src/components/Newsroom";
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
      {test ? "Prueba privada" : "Ejemplos"} · Sin envíos reales ·{" "}
      <a style={{ textDecoration: "underline" }} href={test ? "/" : "/?prueba"}>
        {test ? "Ver ejemplos" : "Ver perfil de prueba"}
      </a>
    </div>
    <Newsroom />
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
