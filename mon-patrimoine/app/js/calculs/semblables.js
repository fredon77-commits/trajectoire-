// Deux noms disent-ils la même chose ? « Loyers » et « Loyer », « Box internet » et « Internet », « Carburant » et « Essence ». Module pur.
//
// semblable(a, b) -> "meme" (le même mot, au pluriel, dans un autre ordre, ou la même famille connue), "proche" (l'un contient l'autre, ou la même grande famille), "" (rien à voir).
// jumelle(nom, montant, L, { ecart, jour }) -> { x, lien: "meme"|"proche"|"montant" } ou null : la ligne de L (nom, montant, jour) que celle-ci répète sans doute.
import { reconnaitre } from "../pepite/mots.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const VIDES = /^(?:de|du|des|la|le|les|l|d|un|une|mon|ma|mes|notre|nos|en|et|a|au|aux|pour|par|mois|mensuel(?:le)?s?|abonnements?|factures?|forfaits?|paiements?|prelevements?|budgets?|depenses?|frais|charges?|cotisations?|fixes?|courantes?)$/;
const mots = (nom) => { const L = plat(nom).split(" ").filter(Boolean), U = L.filter((m) => !VIDES.test(m)); return [...new Set((U.length ? U : L).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m)))].sort(); };
const famille = (nom) => { const r = reconnaitre(nom); return r?.exact && !r.vague && !r.faute ? { sorte: plat(r.sorte), parent: plat(r.parent || r.sorte) } : null; };

export function semblable(a, b) {
  const A = mots(a), B = mots(b); if (!A.length || !B.length) return ""; if (A.join(" ") === B.join(" ")) return "meme";
  const x = famille(a), y = famille(b); if (x && y) return x.sorte === y.sorte ? "meme" : x.parent === y.parent ? "proche" : "";
  const [petit, grand] = A.length <= B.length ? [A, B] : [B, A]; return petit.every((m) => grand.includes(m)) ? "proche" : "";
}
const memeMontant = (a, b, ecart) => a > 0 && b > 0 && Math.abs(a - b) <= Math.max(a, b) * ecart;
export function jumelle(nom, montant, L, { ecart = 0.02, jour = null } = {}) {
  let proche = null; for (const x of L) { const s = semblable(nom, x.nom); if (s === "meme") return { x, lien: s }; if (s) proche ??= { x, lien: s }; }
  if (proche || !ecart || !(montant >= 500)) return proche;
  // Le même montant, au même moment, sous un nom que rien ne rapproche : « Salaire » et « Virement employeur ». Deux familles connues et différentes ne se confondent pas.
  const f = famille(nom), x = L.find((y) => memeMontant(montant, y.montant, ecart) && !(jour && y.jour && ecart < 0.05 && Math.abs(jour - y.jour) > 4) && !(f && famille(y.nom))); return x ? { x, lien: "montant" } : null;
}
