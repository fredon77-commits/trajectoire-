// L'historique des conversations avec Pépite. Il reste sur cet appareil, à part des données : ni sauvegardé, ni envoyé, ni gardé pendant la démo.
// Un moment de détresse ou de danger n'y entre jamais : quelqu'un d'autre pourrait ouvrir cette liste.
import { etagere, suivre } from "./coffre.js";
const LS = () => etagere(globalThis.localStorage), CLE = "mon-patrimoine:pepite", RESTE = "mon-patrimoine:reprise", LONG = 200, TAILLE = 1500;
export const MAX = 40;
const lire = () => { try { const L = JSON.parse(LS().getItem(CLE)); return Array.isArray(L) ? L.filter((c) => c && c.id && Array.isArray(c.fil) && c.fil.length && Number.isFinite(c.maj)) : []; } catch { return []; } };
let L = lire(); suivre(() => { L = lire(); });
function ecrire() {
  L = L.sort((a, b) => b.maj - a.maj).slice(0, MAX);
  while (true) { try { LS().setItem(CLE, JSON.stringify(L)); return true; } catch { if (L.length < 2) return false; L = L.slice(0, Math.ceil(L.length / 2)); } } // plein : les plus anciennes laissent la place
}
// Une carte ou un IBAN dit par erreur ne se garde pas.
const masquer = (t) => String(t ?? "").replace(/\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){3,7}(?:[ -]?[A-Z0-9]{1,3})?\b/gi, "••••").replace(/(?<!\d[.,]?)(?:\d[ -]?){13,19}(?![.,]?\d)/g, "•••• ").slice(0, TAILLE);
const grave = (m) => !!(m.urgence || m.appui || m.secours || m.muet);
const net = (m) => {
  if (m.de === "moi") return { de: "moi", texte: masquer(m.texte), ...(m.ia && { ia: true }) }; const r = { de: "pepite" };
  if (m.texte) r.texte = masquer(m.texte); if (Array.isArray(m.faits)) r.faits = m.faits.map((f) => ({ nom: f.nom, phrase: masquer(f.phrase), ...(typeof f.avant === "string" ? { avant: f.avant } : {}) }));
  for (const k of ["defait", "perso", "ia", "mien", "risque"]) if (m[k]) r[k] = true; for (const k of ["source", "verifie", "nomIA"]) if (typeof m[k] === "string") r[k] = m[k];
  return r;
};
/** Ce qui se garde d'un fil : tout, sauf ce qui est grave et la phrase qui l'a amené. */
export function trier(fil) {
  const R = []; for (const m of fil) { if (grave(m)) { while (R.at(-1)?.de === "moi") R.pop(); continue; } if (m.texte || m.faits) R.push(net(m)); } return R.slice(-LONG);
}
export const toutes = () => [...L].sort((a, b) => b.maj - a.maj);
export const une = (id) => L.find((c) => c.id === id) || null;
/** Le titre : la première chose dite. */
export const titre = (c) => c.fil.find((m) => m.de === "moi")?.texte || "Conversation";
export function garder(id, fil, quand = Date.now()) {
  const F = trier(fil), c = une(id); if (!F.some((m) => m.de === "moi")) { if (c) retirer(id); return; }
  if (c) { if (JSON.stringify(c.fil) === JSON.stringify(F)) return; c.fil = F; c.maj = quand; } else L.push({ id, debut: quand, maj: quand, fil: F }); ecrire();
}
/** Celle qu'on reprend toute seule : la dernière, si elle date d'aujourd'hui et n'a pas été close. */
export const enCours = (maintenant = new Date()) => { const c = toutes()[0]; return c && !c.close && new Date(c.maj).toDateString() === maintenant.toDateString() ? c : null; };
export function clore(id) { const c = une(id); if (c) { c.close = true; ecrire(); } }
export function rouvrir(id) { const c = une(id); if (c) { delete c.close; c.maj = Math.max(Date.now(), ...L.map((x) => x.maj + 1)); ecrire(); } return c; }
export function retirer(id) { L = L.filter((c) => c.id !== id); ecrire(); }
/** Ce qui attend encore un oui ou une réponse : gardé à part, pour le retrouver si l'appli se ferme. null : plus rien n'attend. */
export function mettreDeCote(x) { try { const t = x && JSON.stringify(x); if (!t) { if (LS().getItem(RESTE) !== null) LS().removeItem(RESTE); } else if (LS().getItem(RESTE) !== t) LS().setItem(RESTE, t); } catch { /* plus de place : la carte reste en mémoire */ } }
export const deCote = () => { try { const x = JSON.parse(LS().getItem(RESTE)); return x && typeof x === "object" ? x : null; } catch { return null; } };
export function oublier() { L = []; mettreDeCote(null); try { LS().removeItem(CLE); } catch { /* rien à effacer */ } }
