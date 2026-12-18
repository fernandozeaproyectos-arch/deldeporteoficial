import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "../src/styles.css";
import { BureauHome, BureauPage } from "../src/components/Bureau";
import { Newsroom } from "../src/components/Newsroom";
import { sample } from "../src/lib/bureau.demo";
const data = sample(),
  path = location.pathname;
const root = document.getElementById("root")!;
const snapshot = (window as any).edition;
const before = location.search === "?antes";
const shell = snapshot?.pages[path === "/media-kit" ? "/mediakit" : path];
if (shell) root.innerHTML = shell;
else
  root.innerHTML =
    (snapshot?.header || "") + '<div id="bureau-root"></div>' + (snapshot?.footer || "");
const pos = root.querySelector('a[href="/posiciones"]');
if (pos && !before) {
  const a = pos.cloneNode() as HTMLAnchorElement;
  a.href = "/corresponsales";
  a.textContent = "Corresponsales";
  pos.after(a);
}
const spot = document.getElementById("bureau-root");
if (spot && !before)
  createRoot(spot).render(
    <QueryClientProvider client={new QueryClient()}>
      {path === "/" ? (
        <BureauHome />
      ) : path === "/mi-redaccion" ? (
        <Newsroom />
      ) : path === "/admin/corresponsales" ? (
        <Newsroom staff />
      ) : (
        <BureauPage
          data={data}
          p={path === "/corresponsales" ? undefined : data.people[0]}
          s={path.startsWith("/proyectos/") ? data.projects[0] : undefined}
        />
      )}
    </QueryClientProvider>,
  );
if (!before) {
  const note = document.createElement("div");
  note.className = "mx-auto max-w-7xl text-sm border-t py-4 px-4";
  note.innerHTML =
    '<strong>Vista privada · Copia de lectura con ejemplos locales</strong> · <a href="/corresponsales">Corresponsales</a> · <a href="/mi-redaccion">Mi redacción</a> · <a href="/admin/corresponsales">Administración</a> · <a href="/?antes">Ver portada anterior</a>';
  root.append(note);
  if (path.startsWith("/admin") || path === "/mi-redaccion") {
    const banner = document.createElement("p");
    banner.className = "bg-secondary p-3 text-sm text-center";
    banner.textContent =
      "Simulación privada. Los archivos y cambios permanecen solo en esta pestaña. No introduzcas información personal.";
    spot?.before(banner);
  }
}

// Operate on the captured DOM only. No requests to the production application.
const track = root.querySelector<HTMLElement>('main [style*="translateX"]');
if (track) {
  let index = 0;
  const dots = Array.from(
    root.querySelectorAll<HTMLButtonElement>('button[aria-label^="Ir al slide"]'),
  );
  const show = (n: number) => {
    index = (n + dots.length) % dots.length;
    track.style.transform = "translateX(-" + index * 100 + "%)";
    dots.forEach((d, i) => (d.style.opacity = i === index ? "1" : "0.55"));
  };
  if (dots.length) {
    dots.forEach((d, i) => (d.onclick = () => show(i)));
    root
      .querySelector('[aria-label="Siguiente"]')
      ?.addEventListener("click", () => show(index + 1));
    root.querySelector('[aria-label="Anterior"]')?.addEventListener("click", () => show(index - 1));
  }
}
const search = root.querySelector('header button[aria-label="Buscar"]');
search?.addEventListener("click", () => {
  const menu = document.createElement("dialog");
  menu.className =
    "mx-auto mt-20 w-full max-w-xl rounded bg-background text-foreground p-5 shadow-xl";
  const input = document.createElement("input"),
    close = document.createElement("button"),
    results = document.createElement("div");
  input.placeholder = "Buscar en la copia de lectura";
  input.className = "w-full border p-2 my-3";
  close.textContent = "Cerrar";
  close.onclick = () => menu.close();
  const scratch = document.createElement("div");
  scratch.innerHTML = snapshot.pages["/"];
  const links = Array.from(scratch.querySelectorAll<HTMLAnchorElement>('a[href*="/noticia/"]'));
  input.oninput = () => {
    results.replaceChildren();
    for (const a of links
      .filter((x) => x.textContent?.toLowerCase().includes(input.value.toLowerCase()))
      .slice(0, 6)) {
      const hit = document.createElement("a");
      hit.href = a.href;
      hit.textContent = a.querySelector("h2,h3,h4")?.textContent || a.textContent;
      hit.className = "block p-2 border-b";
      results.append(hit);
    }
  };
  menu.append(close, input, results);
  root.append(menu);
  menu.onclose = () => menu.remove();
  menu.showModal();
  input.focus();
});
