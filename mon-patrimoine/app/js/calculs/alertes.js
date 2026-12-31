// Les alertes de budget : un seuil par poste (80 % au départ), orange quand il est franchi, rouge quand le budget est dépassé. Montants en centimes.
import { compteDepuis, depenseVue, prevuVu, cleMois, joursRestants } from "./budget.js";
export const SEUIL = 80;
/** Le seuil d'un poste. 0 : la personne ne veut pas d'alerte avant le dépassement. */
export const seuilDe = (d) => (d?.seuil === 0 ? 0 : Number.isInteger(d?.seuil) && d.seuil >= 10 && d.seuil <= 100 ? d.seuil : SEUIL);
// Compté seulement depuis le 11 : au-dessus de cette part, mais pas du budget du mois, ce n'est pas encore un dépassement.
// Un poste sans budget choisi, qui suit ce que montrent les relevés, n'a rien à dépasser : « 16 € sur 16 € » n'est pas une alerte.
const suitSeul = (d, x, b) => !!d?.leger && [0, d.budget].includes(d.leger.de?.budget) && d.leger.a === d.budget && x <= b;
const niveauPour = (d, x) => { const b = prevuVu(d), s = seuilDe(d), m = compteDepuis(d)?.mois; if (suitSeul(d, x, b)) return ""; return x > b && m && x <= m ? (s ? "seuil" : "") : x > b ? "trop" : s && b > 0 && x * 100 >= b * s ? "seuil" : ""; };
/** Où en est un poste : dépensé, reste, part du budget en %, niveau "" | "seuil" | "trop", et la couleur de la barre. */
export function etatPoste(d) {
  const x = depenseVue(d), b = prevuVu(d), niveau = niveauPour(d, x);
  return { x, reste: b - x, part: b ? (x / b) * 100 : x > 0 ? 100 : 0, seuil: seuilDe(d), niveau, cl: niveau === "trop" ? "rouge" : niveau === "seuil" ? "orange" : "" };
}
const RANG = { "": 0, seuil: 1, trop: 2 };
/** Le niveau que cette dépense vient de faire franchir, sinon "". */
export function franchi(d, op) {
  const x = depenseVue(d), apres = niveauPour(d, x), avant = niveauPour(d, x - (op?.montant || 0));
  return RANG[apres] > RANG[avant] ? apres : "";
}
/** Une phrase courte. eur : comment écrire un montant. jours : jours restants dans le mois, 0 si on ne sait pas. */
export function phrase(d, eur, jours = 0) {
  const e = etatPoste(d); if (e.niveau === "trop") return `${eur(-e.reste)} de trop`; if (e.reste < 0) return `Plus vite que prévu : ${eur(e.x)} depuis le ${compteDepuis(d)?.jour}`; if (!e.reste) return "Le budget est utilisé";
  return `${Math.floor(e.part)} % utilisés, reste ${eur(e.reste)}${jours > 1 ? ` pour ${jours} jours` : jours === 1 ? " pour aujourd’hui" : ""}`;
}
const objet = (x) => (x !== null && typeof x === "object" && !Array.isArray(x) ? x : {});
/** Les postes à surveiller dans ce mois, les dépassés d'abord. Un budget utilisé au centime près n'a rien à surveiller : c'était le montant prévu. Ceux que la personne a déjà vus à ce niveau n'y sont plus. */
export const aSurveiller = (m) => (m.depenses || []).map((d) => ({ d, ...etatPoste(d) })).filter((x) => x.niveau && x.reste && objet(m.alertesVues)[x.d.id] !== x.niveau).sort((a, b) => RANG[b.niveau] - RANG[a.niveau] || a.reste - b.reste);
export const vues = (m) => ({ ...m, alertesVues: { ...objet(m.alertesVues), ...Object.fromEntries(aSurveiller(m).map((x) => [x.d.id, x.niveau])) } });
/** Changer le seuil d'un poste, ou de tous. */
export const poserSeuil = (m, id, v, tous = false) => ({ ...m, depenses: m.depenses.map((d) => (tous || d.id === id ? { ...d, seuil: v } : d)) });

/** La notification du lendemain, à 18 h 30, une seule par franchissement. Ni montant, ni nom de poste : l'écran verrouillé se lit par-dessus l'épaule. */
export function prevenir(E, maintenant = new Date()) {
  const m = E.mois?.[cleMois(maintenant)]; if (!E.reglages?.notifBudget || !m?.genere) return [];
  const J = new Set();
  for (const d of m.depenses || []) {
    if (!etatPoste(d).niveau || !(prevuVu(d) > 0)) continue; let t = 0, jour = null;
    for (const o of [...(d.ops || [])].filter((y) => /^\d{4}-\d\d-\d\d$/.test(y.date || "")).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) { t += o.montant || 0; if (!niveauPour(d, t)) jour = null; else jour ??= o.date; }
    if (jour) J.add(jour);
  }
  return [...J].map((j) => { const [a, mo, x] = j.split("-").map(Number); return new Date(a, mo - 1, x + 1, 18, 30); }).filter((q) => q > maintenant && cleMois(q) === m.cle).sort((a, b) => a - b).map((quand) => ({ quand, titre: "Un budget du mois arrive à sa limite, on regarde ?", sujet: "budget" }));
}
export const joursDe = (m, jour = new Date()) => joursRestants(m.cle, jour);
