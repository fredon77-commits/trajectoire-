// Ce que mon argent me rapporte : les revenus notés (dividendes, loyers, intérêts), mois par mois et par ligne. Montants en centimes.
// Pour un livret dont le taux est connu, les intérêts de l'année en cours sont estimés au 31 décembre, tant que la personne n'a pas noté les vrais.
import { PLACEMENTS } from "../contenu/taux.js";
import { somme } from "./budget.js";
const PAR = Object.fromEntries(PLACEMENTS.map((p) => [p.id, p])), SANS = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]);
export const tauxValable = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 20;
/** Le livret rapporte des intérêts connus d'avance. */
export const estLivret = (p) => !SANS.has(p.c.id) && (p.groupe === "disponible" || p.c.id === "pel") && !p.parts;
/** Son taux : celui de la personne, sinon celui publié. Un PEL garde le taux de son ouverture : sans date de 2026, on ne devine pas. */
export function tauxDe(p) {
  if (!estLivret(p)) return null; if (tauxValable(p.a.taux)) return { taux: p.a.taux, sien: true }; const t = p.c.taux && PAR[p.c.taux];
  return !t || t.taux === null || (t.id === "pel" && !(p.depuis >= "2026-01-01")) ? null : { taux: t.taux, sien: false, source: t.source, verifie: t.verifie };
}
const GENRE = { immobilier: "Loyers", bourse: "Dividendes", disponible: "Intérêts", assurance: "Intérêts", projets: "Intérêts", crypto: "Récompenses" };
export const genreDe = (p) => (p.c.id === "pel" ? "Intérêts" : GENRE[p.groupe] || "Revenus");
const revenus = (p) => p.ops.filter((o) => o.t === "revenu" && o.montant > 0 && /^\d{4}-\d\d/.test(o.d || ""));
export const anneesDe = (P, annee) => [...new Set([annee, ...P.flatMap((p) => revenus(p).map((o) => +o.d.slice(0, 4)))])].filter((a) => a <= annee).sort((a, b) => b - a);

/** P : les positions (vue « biens »). jour : aujourd'hui, "AAAA-MM-JJ". */
export function rapporte(P, annee, jour) {
  const reel = +jour.slice(0, 4), mois = Array.from({ length: 12 }, (_, i) => ({ i, note: 0, estime: 0 })), sources = [], inconnus = [];
  for (const p of P) {
    const L = revenus(p).filter((o) => +o.d.slice(0, 4) === annee), m = Array(12).fill(0); for (const o of L) m[+o.d.slice(5, 7) - 1] += o.montant;
    let estime = 0, taux = null; if (annee === reel && !L.length && p.valeur > 0 && estLivret(p)) {
      taux = tauxDe(p); if (!taux) inconnus.push(p);
      else { const part = p.depuis > `${annee}-01-01` ? Math.max(0, (Date.UTC(annee + 1, 0, 1) - Date.parse(p.depuis)) / 864e5 / 365) : 1; estime = Math.round(((p.valeur * taux.taux) / 100) * Math.min(1, part)); }
    }
    const note = somme(m); m.forEach((x, i) => { mois[i].note += x; }); mois[11].estime += estime; if (note || estime) sources.push({ id: p.id, nom: p.nom, p, genre: genreDe(p), groupe: p.groupe, note, estime, total: note + estime, taux, mois: m, ops: L });
  }
  const note = somme(sources, (s) => s.note), estime = somme(sources, (s) => s.estime), limite = `${annee - 1}${annee === reel ? jour.slice(4) : "-12-31"}`, avant = somme(P.flatMap((p) => revenus(p).filter((o) => o.d >= `${annee - 1}-01-01` && o.d <= limite)), (o) => o.montant);
  return { annee, mois, sources: sources.sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr")), inconnus, note, estime, total: note + estime, avant, parMois: Math.round(note / (annee === reel ? +jour.slice(5, 7) : 12)) };
}
/** Un mois : ce qui est tombé, ligne par ligne. */
export const duMois = (r, i) => r.sources.flatMap((s) => [...s.ops.filter((o) => +o.d.slice(5, 7) - 1 === i).map((o) => ({ s, o, montant: o.montant })), ...(i === 11 && s.estime ? [{ s, o: null, montant: s.estime }] : [])]).sort((a, b) => (a.o?.d || "9") < (b.o?.d || "9") ? -1 : 1);
/** Les genres (loyers, dividendes…) et leur total. */
export function parGenre(r) { const G = new Map(); for (const s of r.sources) { const g = G.get(s.genre) || { genre: s.genre, groupe: s.groupe, total: 0, estime: 0 }; g.total += s.total; g.estime += s.estime; G.set(s.genre, g); } return [...G.values()].sort((a, b) => b.total - a.total); }
