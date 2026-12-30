// Tirer la page vers le bas, tout en haut, puis lâcher : le site se remet à jour. Au doigt seulement ; ailleurs, le même geste est un bouton (« Actualiser » dans la loupe).
import { alaDate, enDemo, auj } from "./etat.js";
import { nav, ico, agir, vibrer, dire, rendre, calme } from "./ui.js";
import { ailleurs } from "./services/ailleurs.js";

/** Le doigt descend de 2, la pastille de 1. Au-delà de SEUIL, lâcher met à jour. */
export const SEUIL = 74, COURSE = 104, DECIDE = 8;
export const course = (dy) => Math.max(0, Math.min(COURSE, dy * 0.55));
/** Où en est le geste : "" (rien), "tire" ou "lache". On ne prend que ce qui descend franchement. */
export const sens = (dx, dy) => (Math.hypot(dx, dy) < DECIDE ? "attend" : dy > 0 && dy > Math.abs(dx) * 1.4 ? "oui" : "non");
const MOTS = { tire: "Tire encore", lache: "Lâche pour mettre à jour", court: "Mise à jour…" };

let g = null, court = false, el = null;
const page = () => document.scrollingElement?.scrollTop ?? globalThis.scrollY ?? 0;
const ferme = () => court || nav.feuilles.some((f) => !f.sort) || document.documentElement.hasAttribute("data-verrou") || document.querySelector(".scene");
// Un champ, une courbe ou une bande qui défile gardent leur propre geste.
const aLui = (t) => !!t?.closest?.("input, textarea, select, [contenteditable], .graphe, [data-suivi], [data-libre-geste]");
function montrer(etat, y = 0) {
  if (!el) { el = document.createElement("div"); el.className = "tirer"; el.setAttribute("aria-hidden", "true"); el.innerHTML = `<i>${ico("refresh-cw", 20)}</i><span></span>`; document.body.append(el); }
  el.dataset.etat = etat; el.lastChild.textContent = MOTS[etat] || ""; el.style.setProperty("--y", `${Math.round(y)}px`); el.style.setProperty("--tour", `${Math.round((y / SEUIL) * 270)}deg`);
}
const ranger = () => { if (!el) return; const x = el; el = null; x.dataset.etat = "part"; setTimeout(() => x.remove(), 260); };

/** Tout relire : la date du jour, puis ce que cette version du site lit ailleurs. Rend ce qui a été dit. */
export async function mettreAJour() {
  if (court) return ""; court = true; montrer("court", SEUIL); vibrer(12); const debut = Date.now(); let dit = "", rate = false;
  try { alaDate(); if (!enDemo()) dit = (await ailleurs.relire?.()) || ""; } catch (e) { rate = true; console.warn("mise à jour", e?.code || e?.message); }
  const reste = 650 - (Date.now() - debut); if (reste > 0 && !calme()) await new Promise((ok) => setTimeout(ok, reste)); // trop vite, on ne verrait pas qu'il s'est passé quelque chose
  court = false; ranger(); rendre(); const h = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (rate) dire("Je n’ai pas tout pu relire. Réessaie dans une minute.", { ton: "non" }); else if (typeof dit === "object") dire(dit.texte, { ton: dit.ton }); else dire(dit || `Tout est à jour, ${h}`); return dit || auj();
}
export const enCours = () => court;

const bouger = (ev) => {
  if (!g) return; const t = [...ev.touches].find((x) => x.identifier === g.doigt); if (!t || ev.touches.length > 1 || document.documentElement.classList.contains("glisse")) return lacher(true);
  const dx = t.clientX - g.x, dy = t.clientY - g.y; if (!g.pris) { const s = sens(dx, dy); if (s === "attend") return; if (s === "non" || page() > 0) return lacher(true); g.pris = true; g.y = t.clientY; g.d = 0; }
  if (ev.cancelable) ev.preventDefault(); const d = course(t.clientY - g.y), avant = g.d >= SEUIL; g.d = d; if (d >= SEUIL && !avant) vibrer(10); montrer(d >= SEUIL ? "lache" : "tire", d);
};
function lacher(coupe) {
  if (!g) return; const { pris, d } = g; g = null; document.removeEventListener("touchmove", bouger, { passive: false }); if (!pris) return;
  if (!coupe && d >= SEUIL) mettreAJour(); else ranger();
}
export function brancherTirer() {
  if (typeof document === "undefined" || !document.addEventListener) return;
  document.addEventListener("touchstart", (ev) => {
    if (g) return lacher(true); if (ev.touches.length !== 1 || page() > 0 || ferme() || aLui(ev.target)) return; const t = ev.touches[0];
    g = { doigt: t.identifier, x: t.clientX, y: t.clientY, d: 0, pris: false }; document.addEventListener("touchmove", bouger, { passive: false }); // écouté seulement ici : ailleurs, la page défile sans attendre
  }, { passive: true });
  document.addEventListener("touchend", () => lacher(false), { passive: true }); document.addEventListener("touchcancel", () => lacher(true), { passive: true });
}
agir({ "tout-relire": () => { mettreAJour(); } });
