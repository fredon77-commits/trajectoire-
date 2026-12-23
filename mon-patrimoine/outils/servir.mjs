// Petit serveur local pour essayer l'appli : npm run dev
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join, normalize } from "node:path"; import { fileURLToPath } from "node:url";
const racine = fileURLToPath(new URL("../app/", import.meta.url)), port = +process.env.PORT || 4173;
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, ""), f = join(racine, p.endsWith("/") ? p + "index.html" : p);
  try { if (!f.startsWith(racine)) throw 0; const b = await readFile(f); r.writeHead(200, { "Content-Type": T[extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); r.end(b); } catch { r.writeHead(404); r.end("introuvable"); }
}).listen(port, () => console.log(`http://localhost:${port}`));
