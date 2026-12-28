// Local builds on Windows only: @lovable.dev/mcp-js compares "C:/…" with "C:\…" and stops.
// Run once after `npm ci`. It changes node_modules, never the repository.
import fs from "node:fs";
const file = "node_modules/@lovable.dev/mcp-js/dist/stacks/tanstack/vite.js";
const start = "function assertContains(parent, child, label) {\n", fix = "\tparent = resolve(parent); child = resolve(child);\n";
const text = fs.readFileSync(file, "utf8");
if (process.platform !== "win32" || text.includes(fix)) console.log("Nada que corregir");
else if (!text.includes(start) || !/\bresolve\b[^\n]*from "node:path"/.test(text)) throw Error("La dependencia cambió: revisar si la corrección todavía hace falta");
else { fs.writeFileSync(file, text.replace(start, start + fix)); console.log("Corregido"); }
