// La fraîcheur d'un montant : depuis quand il n'a pas été revu, et s'il peut encore servir. Un prix de crypto vieillit en quelques jours, la valeur d'un logement en une année.
// mesure(date, sorte, jour) -> { date, jours, etat, reste } : etat "frais", "tiede" (à revoir bientôt), "vieux" (à revoir) ou "sans" (jamais daté). reste : 1 tout neuf, 0 trop vieux, pour le cadran.
// lecteurs : des lectures automatiques branchées ailleurs, (a) -> "AAAA-MM-JJ" ou null. Vide dans le site public.
import { aParts, classeDe, enveloppeDe } from "./mouvements.js";
import { vendue } from "./chiffres.js";

const JOUR = 864e5, OK = /^\d{4}-\d\d-\d\d$/, ms = (d) => Date.parse(`${d}T12:00:00Z`);
/** En jours : frais jusqu'au premier, vieux après le second. */
export const DELAIS = { crypto: [3, 14], bourse: [7, 31], metaux: [14, 45], compte: [7, 31], livret: [35, 95], contrat: [35, 95], lent: [95, 200], murs: [190, 400], objets: [400, 800], dette: [35, 95], charge: [190, 400], frais: [400, 800] };
export const lecteurs = [];
const RANG = { frais: 0, tiede: 1, sans: 2, vieux: 3 }, iso = (t) => new Date(t).toLocaleDateString("sv-SE");
const pire = (a, b) => (RANG[b] > RANG[a] ? b : a), dernier = (...D) => D.filter((d) => typeof d === "string" && OK.test(d)).sort().at(-1) || null;

export function mesure(date, sorte, jour) {
  if (!OK.test(date || "")) return { date: null, jours: null, etat: "sans", reste: 0 };
  const [bon, trop] = DELAIS[sorte] || DELAIS.livret, jours = Math.max(0, Math.round((ms(jour) - ms(date)) / JOUR));
  return { date, jours, etat: jours <= bon ? "frais" : jours <= trop ? "tiede" : "vieux", reste: Math.max(0, 1 - jours / trop) };
}
export function sorteDe(a) {
  const c = classeDe(a), g = c.groupe;
  if (c.dette || g === "dettes") return "dette"; if (g === "crypto" || g === "metaux" || g === "objets") return g;
  if (["compte-courant", "neobanque"].includes(c.id)) return "compte"; if (c.id === "especes") return "lent"; if (g === "disponible") return "livret";
  if (g === "projets" || ["scpi", "sci", "opci"].includes(c.id)) return "lent"; if (g === "immobilier") return "murs";
  return g === "bourse" && !["assurance-vie", "per", "retraite"].includes(enveloppeDe(a)) ? "bourse" : "contrat";
}
/** Une ligne du patrimoine. prixJour : le jour du prix qui la compte, quand un cours l'a mis à jour. bon : le jour où la personne a dit « c'est toujours juste ». */
export function fraicheurActif(a, { jour, prixJour = null }) {
  const lu = lecteurs.map((f) => f(a)).find(Boolean) || null, s = sorteDe(a), geste = s === "livret" && !lu ? (a.ops || []).reduce((d, o) => (o && !o.initial && o.d <= jour && o.d > d ? o.d : d), "") : ""; // un livret suit ses versements et ses retraits notés : son montant date du dernier
  return mesure(dernier(a.bon, geste, lu ?? (aParts(a) ? dernier(prixJour, a.maj) : a.vu || a.maj || prixJour)), s, jour);
}
export const fraicheurPosition = (p, jour) => fraicheurActif(p.a, { jour, prixJour: p.prixJour });
/** Un compte du mois : le jour de son dernier solde écrit. Un solde estimé n'est jamais « frais ». */
export function fraicheurCompte(c, jour, genere = null) { const f = mesure(dernier(c.soldeLe) || (typeof genere === "number" && c.solde !== null ? iso(genere) : null), "compte", jour); return c.estime && f.etat === "frais" ? { ...f, etat: "tiede" } : f; }
/** Une charge ou un revenu qui revient : le jour où son montant a été écrit, confirmé ou lu dans un relevé, sinon le premier mois où il apparaît. */
export function fraicheurCharge(mois, l, x, cle, jour) {
  let d = dernier(x.vuLe); const depuis = !d; if (!d) for (const k of Object.keys(mois).filter((k) => k <= cle).sort().reverse()) { const y = (mois[k][l] || []).find((z) => z.id === x.id); if (!y || y.montant !== x.montant) { if (k === cle) continue; break; } d = k === jour.slice(0, 7) ? dernier(typeof mois[k].genere === "number" && iso(mois[k].genere)) || jour : `${k}-01`; }
  const f = mesure(d && d > jour ? jour : d, "charge", jour); return depuis && f.jours > 31 ? { ...f, depuis } : f;
}
/** Plusieurs montants réunis en un total. L'état est celui d'au moins 90 % de l'argent : une petite ligne oubliée ne met pas tout le portefeuille en rouge, elle se compte à part (aRevoir). */
export function reunir(L) {
  const T = L.filter((x) => x.f), total = T.reduce((t, x) => t + Math.abs(x.v || 0), 0) || 1; if (!T.length) return null;
  let vu = 0, etat = "frais", f = null; for (const x of [...T].sort((a, b) => RANG[a.f.etat] - RANG[b.f.etat] || (a.f.date < b.f.date ? 1 : -1))) { if (f && vu >= total * 0.9) break; vu += Math.abs(x.v || 0); etat = pire(etat, x.f.etat); if (!f || (x.f.date && (!f.date || x.f.date < f.date)) || x.f.etat === "sans") f = x.f; }
  return { date: f.date, jours: f.jours, etat, reste: Math.min(...T.filter((x) => x.f.etat === etat).map((x) => x.f.reste)), n: T.length, aRevoir: T.filter((x) => x.f.etat !== "frais").length };
}
/** Tout le site : chaque montant avec son âge, les plus vieux d'abord. P : les lignes du patrimoine déjà mesurées. */
export function toutFraicheur({ positions = [], dettes = [], comptes = [], charges = [] }, jour) {
  const L = [...positions.filter((p) => !vendue(p)).map((p) => ({ genre: "actif", id: p.id, nom: p.nom, v: p.valeur, f: fraicheurPosition(p, jour) })), ...dettes.map((a) => ({ genre: "actif", id: a.id, nom: a.nom, v: a.valeur, f: fraicheurActif(a, { jour }) })), ...comptes.map((c) => ({ genre: "compte", id: c.id, nom: c.nom, v: c.solde, f: c.f })), ...charges.map((c) => ({ genre: "charge", id: c.id, nom: c.nom, v: c.montant, f: c.f }))];
  L.sort((a, b) => RANG[b.f.etat] - RANG[a.f.etat] || (b.f.jours ?? 1e6) - (a.f.jours ?? 1e6)); return { L, ...reunir(L), n: L.length, bons: L.filter((x) => x.f.etat === "frais").length };
}
