// Dessine le logo MP et exporte les images (Chromium de Playwright). Usage : node outils/logo.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export const C = { bleu: "#2A3BEB", nuit: "#14143A", soleil: "#FFCB2E", ambre: "#F2A900", blanc: "#FFFFFF" };
const defs = `<defs><linearGradient id="mf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3344F2"/><stop offset=".5" stop-color="#1F27B8"/><stop offset="1" stop-color="#11125A"/></linearGradient><linearGradient id="mo" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#FFE39A"/><stop offset=".5" stop-color="#F5C04A"/><stop offset="1" stop-color="#D8951B"/></linearGradient><linearGradient id="mp" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#8E9BFF"/><stop offset="1" stop-color="#C9D0FF"/></linearGradient></defs>`;
// Le M est un ruban plié ; sa dernière jambe porte la boucle dorée du P.
export const signe = `<path d="M342 124H356A95 95 0 0 1 356 314H336V256H356A37 37 0 0 0 356 182H336V124Z" fill="url(#mo)"/><path d="M336 124V182H356A37 37 0 0 1 382 193L423 152A95 95 0 0 0 356 124Z" fill="#fff" opacity=".28"/><path d="M72 124H130V388H72Z" fill="#fff"/><path d="M72 124H140L210 230V324L207 320Z" fill="url(#mp)"/><path d="M342 124H274L207 226V320L284 208V388H342Z" fill="#fff"/>`;
export const icone = (rayon = 116) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" rx="${rayon}" fill="url(#mf)"/><g transform="translate(-5 0)">${signe}</g></svg>`;
export const masque = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" fill="url(#mf)"/><g transform="translate(256 256) scale(.72) translate(-261 -256)">${signe}</g></svg>`;
export const signeSeul = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<g transform="translate(256 256) scale(.6) translate(-261 -256)">${signe}</g></svg>`;
if (process.argv[1].endsWith("logo.mjs")) {
  const { chromium } = require("playwright");
  const b = await chromium.launch(), p = await b.newPage();
  mkdirSync("app/img", { recursive: true }); mkdirSync("play-store/images", { recursive: true });
  writeFileSync("app/img/logo.svg", icone());
  const tirer = async (svg, w, h, f, plein) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${w}" height="${h}" style="display:block" `)}`); await p.screenshot({ path: f, omitBackground: !plein }); };
  await tirer(icone(), 192, 192, "app/img/icone-192.png"); await tirer(icone(), 512, 512, "app/img/icone-512.png");
  await tirer(masque, 512, 512, "app/img/icone-masque-512.png", true); await tirer(icone(0), 512, 512, "play-store/images/icone-512.png", true);
  await tirer(icone(), 1024, 1024, process.env.APERCU || "/tmp/logo-1024.png");
  await b.close();
}
