// Reprendre là où on s'est arrêté : la page, le mois, la hauteur, les volets ouverts. Retenu sur cet appareil seulement, sans aucun montant.
// Un téléphone qui coupe le site en arrière-plan ne prévient pas : on note au fil de l'eau. Un site fermé exprès, lui, prévient quand il est encore à l'écran : il repartira du début.
import { E, enDemo, moisReel } from "../etat.js";
import { nav } from "../ui.js";
import { etagere } from "./coffre.js";

const CLE = "mon-patrimoine:ou", DUREE = 864e5, RELANCE = 15e3, HORS = ["accueil", "intro", "accord", "choix", "abonnement"];
const LS = () => etagere(globalThis.localStorage), simple = (p) => Object.fromEntries(Object.entries(p || {}).filter(([, v]) => /^(string|number|boolean)$/.test(typeof v) && `${v}`.length <= 120)), lieu = ({ page, p, y }) => ({ page, p: simple(p), y: Math.round(y || 0) });
let actif = false, parti = false, T = 0;
/** Note l'endroit. expres : la personne ferme le site. */
export function noter(expres = false) {
  clearTimeout(T); T = 0; if (!actif || enDemo() || !E.parcours || HORS.includes(nav.page)) return;
  try { LS().setItem(CLE, JSON.stringify({ le: Date.now(), ...lieu({ ...nav, y: globalThis.scrollY }), pile: nav.pile.slice(-4).map(lieu), mois: E.courant, ouverts: [...document.querySelectorAll("#app details[open][data-k]")].map((d) => d.dataset.k).slice(0, 12), ...(expres ? { fin: 1 } : {}) })); } catch { /* mémoire pleine : on repartira du début */ }
}
/** À chaque écran et à chaque défilement, pas plus de deux fois par seconde. */
export const suivre = () => { if (actif && !T) T = setTimeout(noter, 450); };
addEventListener("scroll", suivre, { passive: true });
addEventListener("pagehide", () => { parti = true; noter(!document.hidden); }); addEventListener("pageshow", () => { parti = false; });
document.addEventListener("visibilitychange", () => { if (!document.hidden) parti = false; else if (!parti) noter(Date.now() - (nav.sortie || 0) < 1e4); }); // « Refais retour pour quitter le site » vient d'être dit : c'est voulu
/** Remet la page où elle était. connue(page) dit si elle existe. Rend false s'il faut partir du début. */
export function reprendre(connue) {
  actif = true; let x = null; try { x = JSON.parse(LS().getItem(CLE)); } catch { /* illisible : on part du début */ }
  const age = Date.now() - x?.le, bon = (l) => typeof l?.page === "string" && !HORS.includes(l.page) && connue(l.page); if (!(age >= 0 && age < DUREE) || (x.fin && age > RELANCE) || enDemo() || !E.parcours || !bon(x)) return false;
  const d = new Date(x.le); if (`${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, "0")}` !== moisReel()) return false; // un nouveau mois commence : il s'ouvre sur lui
  if (E.mois[x.mois]) E.courant = x.mois; Object.assign(nav, { page: x.page, p: simple(x.p), pile: (Array.isArray(x.pile) ? x.pile : []).filter(bon).map(lieu), sens: "fond" });
  let libre = true; for (const n of ["pointerdown", "wheel", "keydown"]) addEventListener(n, () => { libre = false; }, { once: true, passive: true });
  const placer = () => { if (!libre || nav.page !== x.page) return; for (const k of x.ouverts || []) { const e = document.querySelector(`#app details[data-k="${CSS.escape(k)}"]`); if (e) e.open = true; } if (x.y > 0 && Math.abs(scrollY - x.y) > 4) scrollTo({ top: x.y, behavior: "instant" }); };
  for (const t of [60, 500, 1400]) setTimeout(placer, t); return true; // des morceaux de page arrivent un peu après
}
