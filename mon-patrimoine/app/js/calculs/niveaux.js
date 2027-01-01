// Le grade, les quêtes, les clés et les deux mois offerts. Que du calcul : tout se relit dans ce que la personne a déjà fait, rien n'est à cocher.
// Ce qui est gardé dans E.chemin : escales { page: jour }, role, depart (le niveau où la personne a choisi de commencer), cadeau { le, sorte, fin }, badges { badge: jour où il a été annoncé, ou "avant" },
// devine (la devinette du jour, calculs/devinettes.js), justes et ratees { leçon: jour } (la réponse donnée), jours { jour: 1 } (les jours où la personne est venue).
import { relireLivre } from "./livre.js";
import { devineVide, relireDevine } from "./devinettes.js";
import { GRADES, QUETES, ROLES, ESCALES, CLES, MOIS_OFFERTS } from "../contenu/niveaux.js";
import { avancer, LECON } from "./chemin.js"; import { STADES } from "../contenu/lecons.js";

const RANG = { budget: 0, epargne: 1, patrimoine: 2 }, rangDe = (e) => RANG[e.parcours] ?? 0, mois = (e) => Object.values(e.mois || {}), chemin = (e) => e.chemin || {};
/** { fait, n, sur } d'une quête. */
const FAIT = {
  role: (e) => !!chemin(e).role, dates: (e) => ({ n: Math.max(0, ...mois(e).map((m) => (m.charges || []).filter((c) => c.jour).length)), sur: 3 }), sauver: (e) => !!e.sauvegarde,
  quiz: (e) => ({ n: Object.keys(e.vus?.quizFiscal || {}).length, sur: 3 }), abos: (e) => !!chemin(e).escales?.["mes-abos"],
};
const etatQuete = (q, e) => { const x = (FAIT[q.id] || ((y) => !!chemin(y).escales?.[q.id]))(e); return typeof x === "object" ? { fait: x.n >= x.sur, n: Math.min(x.n, x.sur), sur: x.sur } : { fait: x }; };
// Sans IA (sans-ia.js), la quête de la baguette ne se propose plus. Déjà faite, elle compte toujours.
const sansElle = (q, e) => q.id === "baguette" && e.reglages?.sansIA === true;
/** Toutes les quêtes de ce parcours, faites ou non. Une quête faite dans un autre parcours reste gagnée. */
export const quetes = (e) => { const r = rangDe(e); return QUETES.map((q) => ({ ...q, ...etatQuete(q, e) })).filter((q) => q.fait || (!q.cachee && (q.de ?? 0) <= r && !sansElle(q, e))); };
/** Celles à montrer : une quête réussie dans un parcours plus complet reste comptée, sans que ses mots reviennent dans un parcours plus simple. */
export const aVoir = (e) => quetes(e).filter((q) => (q.de ?? 0) <= rangDe(e) && !sansElle(q, e));
/** Les trois à proposer : d'abord celles du rôle choisi. Choisir un rôle vient en dernier : il change seulement l'ordre. */
export function aFaire(e, n = 3) { const L = quetes(e).filter((q) => !q.fait), r = chemin(e).role, poids = (q) => (q.id === "role" ? 3 : r && q.roles.includes(r) ? 1 : 2); return L.map((q, i) => [q, poids(q), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]).slice(0, n); }
/** Le grade que donne un palier (son rang, de 1 à 8). 0 : le grade du départ. */
export const gradeDe = (rang) => GRADES[rang];
/** Le palier où l'on est, et le plus haut grade gagné : { n, sur, grade, prochain, palier, niveau, finis, tout }. Un palier franchi le reste, donc le grade ne redescend jamais. */
export function rang(e) { const A = avancer(e), haut = Math.max(0, ...A.paliers.filter((p) => p.fini).map((p) => p.rang)); return { n: A.ici.rang, sur: A.paliers.length, grade: gradeDe(haut), haut, prochain: gradeDe(A.ici.rang), palier: A.ici, niveau: A.stade, finis: A.finis, faits: A.paliers.filter((p) => p.fini).map((p) => p.id), tout: A.finis === A.paliers.length }; }

// --- les deux mois offerts ---
/** Le même jour, n mois plus tard. Le 31 devient le dernier jour du mois. */
export function plusMois(t, n = MOIS_OFFERTS) { const d = new Date(t), j = d.getDate(), r = new Date(d); r.setDate(1); r.setMonth(r.getMonth() + n); r.setDate(Math.min(j, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r.getTime(); }
const vivant = (abo, t) => !!abo?.actif && Date.parse(abo.expire || "") > t;
/** Ce que ferait le cadeau : { sorte, fin }. seul : pas d'abonnement, il démarre tout de suite. annee : il s'ajoute à la fin. mois : deux prélèvements à 0 €. */
export const cadeauPrevu = (abo, t) => { const sorte = !vivant(abo, t) || abo.base === "offert" ? "seul" : abo.base === "annuel" ? "annee" : "mois"; return { sorte, fin: plusMois(sorte === "seul" ? t : Date.parse(abo.expire)) }; };
/** Une réponse donnée à une leçon. Juste, elle compte pour son palier, sauf si la leçon a déjà été ratée le même jour : la bonne réponse vient d'être montrée. */
export function repondre(c, id, juste, jour) { if (!juste) return c.justes[id] ? c : { ...c, ratees: { ...c.ratees, [id]: jour } }; return c.justes[id] || c.ratees[id] === jour ? c : { ...c, justes: { ...c.justes, [id]: jour } }; }
/** Les jours où la personne est venue, ou a fait quelque chose dans le jeu. */
export const joursABord = (e) => { const c = chemin(e); return new Set([...Object.keys(c.jours || {}), ...[c.lues, c.faits, c.escales, c.justes].flatMap((x) => Object.values(x || {}))]).size; };
/** Les trois clés du coffre : { id, nom, dit, icone, n, sur, fait }. */
export function cles(e) { const N = { savoir: avancer(e).finis, curiosite: quetes(e).filter((q) => q.fait).length, constance: joursABord(e) }; return CLES.map((k) => ({ ...k, n: Math.min(N[k.id], k.sur), fait: N[k.id] >= k.sur })); }
/** pris : le coffre est déjà ouvert. libre : les trois clés sont là, il reste à l'ouvrir. */
export const cadeau = (e) => { const pris = chemin(e).cadeau || null, L = cles(e); return { cles: L, pris, libre: !pris && L.every((k) => k.fait) }; };
/** Où en sont les mois offerts : { etat: "avant" | "encours" | "fini", debut, fin, jours, part }. jours : ceux qui restent. part : ce qu'il en reste, sur 100. null : pas de cadeau. */
export function resteCadeau(c, t) {
  if (!c) return null; const fin = Date.parse(c.fin), debut = Math.min(fin - 864e5, Math.max(Date.parse(c.le), plusMois(fin, -MOIS_OFFERTS))), reste = fin - Math.max(t, debut);
  return { etat: reste <= 0 ? "fini" : t < debut ? "avant" : "encours", debut, fin, jours: Math.max(0, Math.ceil(reste / 864e5)), part: Math.max(0, Math.round((reste / (fin - debut)) * 100)) };
}
const offert = (fin, t, x = {}) => ({ actif: true, source: "cadeau", base: "offert", expire: new Date(fin).toISOString(), achat: null, commande: null, vu: t, ...x });
/** L'abonnement et la trace du cadeau, une fois activé. */
export function activer(abo, t) { const { sorte, fin } = cadeauPrevu(abo, t), iso = new Date(fin).toISOString(); return { cadeau: { le: new Date(t).toISOString(), sorte, fin: iso }, abo: sorte === "seul" ? offert(fin, t) : { ...abo, expire: iso } }; }
/** L'abonnement payé s'arrête avant l'heure : les deux mois offerts ne se perdent pas. null : il n'y a rien à garder. */
export function resteDuCadeau(c, abo, t) {
  if (!c || abo?.base === "offert") return null; if (c.sorte === "seul") return Date.parse(c.fin) > t ? { cadeau: c, abo: offert(Date.parse(c.fin), t) } : null;
  const fin = plusMois(t); return { cadeau: { le: c.le, sorte: "seul", fin: new Date(fin).toISOString() }, abo: offert(fin, t) };
}

// --- ce qui se garde ---
const JOURS_GARDES = 60, JOUR = /^\d{4}-\d\d-\d\d$/, objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
export const jeuVide = () => ({ escales: {}, justes: {}, ratees: {}, jours: {}, role: null, depart: null, cadeau: null, livre: null, devine: devineVide(), epreuves: {}, badges: null });
/** Une sauvegarde abîmée ou d'avant les niveaux : on garde ce qui se lit. */
export function relireJeu(c) {
  const k = objet(c?.cadeau) && Number.isFinite(Date.parse(c.cadeau.le)) && Number.isFinite(Date.parse(c.cadeau.fin)) && ["seul", "annee", "mois"].includes(c.cadeau.sorte) ? { le: c.cadeau.le, sorte: c.cadeau.sorte, fin: c.cadeau.fin } : null;
  const lecons = (x) => Object.fromEntries(Object.entries(objet(x) ? x : {}).filter(([id, d]) => LECON[id] && JOUR.test(d))), jours = Object.fromEntries(Object.keys(objet(c?.jours) ? c.jours : {}).filter((d) => JOUR.test(d)).sort().slice(-JOURS_GARDES).map((d) => [d, 1]));
  return { escales: Object.fromEntries(Object.entries(objet(c?.escales) ? c.escales : {}).filter(([p, d]) => ESCALES.includes(p) && JOUR.test(d))), justes: lecons(c?.justes), ratees: lecons(c?.ratees), jours, role: ROLES.some((r) => r.id === c?.role) ? c.role : null, depart: STADES.some((s) => s.id === c?.depart) ? c.depart : null, cadeau: k, livre: relireLivre(c?.livre), devine: relireDevine(c?.devine), epreuves: Object.fromEntries(Object.entries(objet(c?.epreuves) ? c.epreuves : {}).filter(([k, d]) => ["grandir", "suivre", "net"].includes(k) && JOUR.test(d))), badges: objet(c?.badges) ? Object.fromEntries(Object.entries(c.badges).filter(([k, d]) => /^[a-z-]{2,20}$/.test(k) && (d === "avant" || JOUR.test(d)))) : null };
}
