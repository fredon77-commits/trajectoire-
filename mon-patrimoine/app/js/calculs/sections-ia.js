// La baguette, section par section : ce que chaque endroit du site peut recevoir, et le message pour le demander. Module pur : rien ne part d'ici.
//
// SECTIONS[id] -> { nom, titre, zones | table | frais | rang, ex }. zones : des lignes de « MON CAP ». table : un tableau (DCA, relevé). frais : calculs/frais.js.
// pseudos(personnes) -> { cacher(t), devoiler(t) } : les prénoms du foyer deviennent « Personne 1 » avant de partir, et reviennent dans la réponse.
// lireQuestions(texte) -> [{ q, choix }] : ce que l'IA connectée demande avant de remplir, ou [].
import "./demande-ia.js";
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s, n = 120) => String(s ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim().slice(0, n);

const TOUT = ["comptes", "revenus", "charges", "depenses", "matelas"];
/** Remplir son mois avec son IA est ouvert à tout le monde. Lire un relevé ligne à ligne et tout le patrimoine : c'est l'abonnement. */
export const ouverteATous = (x) => (x?.zones || []).length > 0 && x.zones.every((z) => TOUT.includes(z));
export const SECTIONS = {
  mois: { nom: "Mois", titre: "Mon mois", quoi: "tes comptes, tes revenus, tes charges et tes dépenses prévues", zones: TOUT, ex: "Salaire 1 900 le 28, loyer 650 le 5, 400 de courses" },
  patrimoine: { nom: "Patrimoine", titre: "Mon patrimoine", quoi: "tes placements, tes biens et tes crédits", zones: ["placements", "dettes"], ex: "Un livret avec 3 000, un crédit auto, reste 4 200" },
  rangement: { nom: "Ranger", titre: "Ranger mon patrimoine", quoi: "le type et le portefeuille de chaque ligne", rang: true, ex: "" },
  dca: { nom: "DCA", titre: "Mon DCA", quoi: "tes portefeuilles : chaque support, son montant et son compte", table: "dca", ex: "50 par mois sur un ETF, dans mon PEA" },
  frais: { nom: "Frais", titre: "Mes frais", quoi: "ce que coûtent tes contrats et tes supports, avec la source", frais: true, ex: "0,6 % par an sur mon assurance vie, 0,2 % sur mon ETF" },
  tout: { nom: "Tout d’un coup", titre: "Tout mon site", quoi: "ton mois, ton patrimoine et ton DCA", zones: [...TOUT, "placements", "dettes"], dca: true, ex: "Tout ce que tu veux, en vrac" },
  charges: { titre: "Mes charges fixes", quoi: "tes charges fixes, leur montant et leur jour", zones: ["charges"], ex: "Loyer 650 le 5, internet 30 le 12, assurance 45 le 8" },
  releve: { titre: "Mes dépenses", quoi: "tes opérations, une par une, avec leur date et leur montant", table: "releve", ex: "Hier 23,40 au supermarché, lundi 50 d’essence" },
  portefeuille: { titre: "Mes placements", quoi: "tes placements, tes biens et tes crédits, un par un", zones: ["placements", "dettes"], ex: "Un livret avec 3 000, 10 parts d’un ETF dans mon PEA" },
};
/** Pour un crédit, une seule source : la Banque de France. Jamais le lien d'un prêteur ou d'un courtier. */
export const OFFICIEL = /^https:\/\/(?:[a-z0-9-]+\.)*banque-france\.fr(?:\/|$)/i;
/** Un nombre écrit par une IA : « 3,2 % », « 220 000 € », « 25 ans », « 220k ». Deux nombres différents : on ne devine pas. */
export function nombreDit(t) {
  let s = String(t ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/[\u2212\u2013]/g, "-").trim(); const k = /^(-?[\d\s.,]+)\s*k\s*€?$/i.exec(s); s = (k ? k[1] : s).replace(/\s*(?:€|euros?|eur|%|pour cent|ans?|années?)(?:\s*(?:\/|par)\s*(?:an|mois))?\s*$/i, "").replace(/\s+/g, "");
  if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(s) && !/^-?0/.test(s)) s = s.replace(/[.,]/g, ""); if (!/^-?\d+(?:[.,]\d+)?$/.test(s)) return null; const x = +s.replace(",", "."); return Number.isFinite(x) ? (k ? x * 1000 : x) : null;
}
export const lireQuestions = (texte) => String(texte ?? "").split(/\r?\n/).map((l) => propre(l, 400).replace(/^[-•>\d.)\s]+/, "")).filter((l) => /^question\s*[|:]/i.test(l)).map((l) => l.split("|").map((x) => x.trim())).map((c) => (c.length > 1 && /^question$/i.test(c[0]) ? c.slice(1) : [c[0].replace(/^question\s*:\s*/i, ""), ...c.slice(1)])).filter((c) => c[0].length > 3 && !/^ta question \?$/i.test(c[0])).slice(0, 4).map(([q, ...R]) => ({ q: q.slice(0, 160), choix: [...new Set(R.filter((x) => x && !/^réponse possible$/i.test(x)).map((x) => x.slice(0, 60)))].slice(0, 5) }));
/** Les noms des lignes déjà arrivées, pendant qu'elle écrit. */
export const nomsArrives = (texte) => String(texte ?? "").split(/\r?\n/).slice(0, -1).map((l) => /^[\s>*`-]*(?:COMPTE|REVENU|CHARGE|DEPENSE|PLACEMENT|DETTE|DCA)\s*\|.*?nom=([^|]+)/i.exec(l)?.[1] ?? /^[\s>*`-]*LIGNE\s*\|.*?nom=([^|]+)/i.exec(l)?.[1] ?? /^[\s>*`-]*(?:CONTRAT|SUPPORT)\s*\|[^|]*\|\s*([^|]+)\|/i.exec(l)?.[1] ?? /^[\s>*`-]*(?:CASE|ETAPE)\s*\|\s*([^|]+)/i.exec(l)?.[1]).filter(Boolean).map((x) => propre(x, 40));
/** Ses proches ne partent pas chez l'IA connectée : un numéro à la place du prénom, et le prénom revient en lisant la réponse. */
const COMMUNS = new Set(["moi", "nous", "toi", "commun", "joint", "couple", "foyer", "famille", "compte", "compte commun", "personne"]);
export function pseudos(personnes = []) {
  const L = personnes.map((p, i) => ({ nom: String(p.nom || "").trim(), n: i + 1, commun: p.commun })).filter((p) => !p.commun && plat(p.nom).length > 1 && !COMMUNS.has(plat(p.nom))).sort((a, b) => b.nom.length - a.nom.length), sur = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { cacher: (t) => L.reduce((x, p) => x.replace(new RegExp(`(?<![\\p{L}\\d])${sur(p.nom)}(?![\\p{L}\\d])`, "giu"), `Personne ${p.n}`), String(t ?? "")), devoiler: (t) => String(t ?? "").replace(/(?<![\p{L}\d])personne (\d{1,2})(?!\d)/giu, (tout, n) => L.find((p) => p.n === +n)?.nom || tout) };
}
