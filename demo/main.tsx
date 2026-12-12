import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "../src/styles.css";
import { BureauHome, BureauPage } from "../src/components/Bureau";
import { Newsroom } from "../src/components/Newsroom";
import { sample } from "../src/lib/bureau.demo";
const data = sample(),
  path = location.pathname;
const links = [
  ["/", "Portada"],
  ["/corresponsales", "Red"],
  ["/corresponsales/el-kelbys", "EL KELBYS"],
  ["/proyectos/desde-madrid-con-el-kelbys", "Desde Madrid"],
  ["/mi-redaccion", "Mi redacción"],
  ["/admin/corresponsales", "Administración"],
];
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <header style={{ background: "#091b2f", color: "white", padding: "18px 5%" }}>
      <nav
        style={{
          display: "flex",
          gap: 18,
          flexWrap: "wrap",
          alignItems: "center",
          fontSize: 14,
          fontWeight: 700,
        }}
      >
        <strong style={{ fontSize: 23, fontStyle: "italic" }}>
          DEL<span style={{ color: "#ffce69" }}>DEPORTE</span>
        </strong>
        {links.map(([url, text]) => (
          <a key={url} style={{ color: path === url ? "#ffce69" : "white" }} href={url}>
            {text}
          </a>
        ))}
      </nav>
    </header>
    <div style={{ background: "#f1f5fa", color: "#13253c", fontSize: 13, padding: "10px 5%" }}>
      Vista previa privada · {path === "/" ? "Módulo de portada · " : ""}Datos simulados. No
      introduzcas información real. Los cambios se pierden al salir.{" "}
      <a href="/" style={{ textDecoration: "underline" }}>
        Reiniciar
      </a>
    </div>
    {path === "/" ? (
      <BureauHome />
    ) : path === "/mi-redaccion" ? (
      <Newsroom />
    ) : path === "/admin/corresponsales" ? (
      <Newsroom staff />
    ) : path === "/media-kit" ? (
      <p>Media Kit disponible en el sitio principal.</p>
    ) : (
      <BureauPage
        data={data}
        p={path === "/corresponsales" ? undefined : data.people[0]}
        s={path.startsWith("/proyectos/") ? data.projects[0] : undefined}
      />
    )}
  </QueryClientProvider>,
);
