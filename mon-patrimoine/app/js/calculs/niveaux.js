// Les milles, le niveau, les quêtes et les deux mois offerts. Que du calcul : tout se relit dans ce que la personne a déjà fait, rien n'est à cocher.
// Ce qui est gardé dans E.chemin : escales { page: jour }, role, niveau (le plus haut déjà fêté, il ne redescend jamais), cadeau { le, sorte, fin },
// badges { badge: jour où il a été annoncé, ou "avant" }, devine (la devinette du jour, calculs/devinettes.js),
// justes et ratees { leçon: jour } (la réponse donnée), jours { jour: 1 } (les jours où la personne est venue).
import { relireLivre } from "./livre.js";
import { devineVide, relireDevine } from "./devinettes.js";
import { GRADES, MILLES, QUETES, ROLES, ESCALES, JOURS_PAR_MOIS, CLES, MOIS_OFFERTS } from "../contenu/niveaux.js";
import { avancer, LECON } from "./chemin.js";
import { cleMois } from "./budget.js";

const RANG = { budget: 0, epargne: 1, patrimoine: 2 }, rangDe = (e) => RANG[e.parcours] ?? 0, mois = (e) => Object.values(e.mois || {}), chemin = (e) => e.chemin || {};
/** Les jours où la personne a noté elle-même une dépense. Les lignes d'un relevé ne comptent pas, et dix jours par mois suffisent. */
export function joursNotes(e) { const M = new Map(); for (const m of mois(e)) for (const d of m.depenses || []) for (const o of d.ops || []) if (o.date && !o.sig && !(o.avant && o.inclus)) { const k = o.date.slice(0, 7); M.set(k, (M.get(k) || new Set()).add(o.date)); } return [...M.values()].reduce((t, S) => t + Math.min(S.size, JOURS_PAR_MOIS), 0); }
// Un mois passé rempli après coup (un vieux relevé) ne rapporte rien : seul compte un mois généré avant sa fin.
const moisGeneres = (e) => mois(e).filter((m) => m.genere && cleMois(new Date(m.genere)) <= m.cle).length;
const quizFaits = (e) => Object.keys(e.vus?.quizFiscal || {}).length;

/** { fait, n, sur } d'une quête. */
const FAIT = {
  mois: (e) => mois(e).some((m) => m.genere), role: (e) => !!chemin(e).role, dates: (e) => ({ n: Math.max(0, ...mois(e).map((m) => (m.charges || []).filter((c) => c.jour).length)), sur: 3 }), cinq: (e) => ({ n: joursNotes(e), sur: 5 }),
  lecons: (e) => ({ n: Object.keys(chemin(e).lues || {}).length, sur: 3 }), geste: (e) => Object.keys(chemin(e).faits || {}).length > 0, gestes: (e) => ({ n: Object.keys(chemin(e).faits || {}).length, sur: 3 }), sauver: (e) => !!e.sauvegarde,
  matelas: (e) => mois(e).some((m) => m.etapes?.matelas || m.matelas > 0), palier: (e) => avancer(e).paliers.some((p) => p.n === p.lecons.length), demo: (e) => !!e.vus?.demo, quiz: (e) => ({ n: quizFaits(e), sur: 3 }), abos: (e) => !!chemin(e).escales?.["mes-abos"],
};
const etatQuete = (q, e) => { const x = (FAIT[q.id] || ((y) => !!chemin(y).escales?.[q.id]))(e); return typeof x === "object" ? { fait: x.n >= x.sur, n: Math.min(x.n, x.sur), sur: x.sur } : { fait: x }; };
/** Toutes les quêtes de ce parcours, faites ou non. Une quête faite dans un autre parcours reste gagnée. */
export const quetes = (e) => { const r = rangDe(e); return QUETES.map((q) => ({ ...q, ...etatQuete(q, e) })).filter((q) => q.fait || (!q.cachee && (q.de ?? 0) <= r && r <= (q.jusqu ?? 2))); };
/** Celles à montrer : une quête réussie dans un parcours plus complet garde ses milles, sans que ses mots reviennent dans un parcours plus simple. */
export const aVoir = (e) => quetes(e).filter((q) => (q.de ?? 0) <= rangDe(e));
/** Les trois à proposer : d'abord le mois, puis celles du rôle choisi, puis les autres. Choisir un rôle vient en dernier : il change seulement l'ordre. */
export function aFaire(e, n = 3) { const L = quetes(e).filter((q) => !q.fait), r = chemin(e).role, poids = (q) => (q.id === "mois" ? 0 : q.id === "role" ? 3 : r && q.roles.includes(r) ? 1 : 2); return L.map((q, i) => [q, poids(q), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]).slice(0, n); }

/** D'où viennent les milles : { total, lignes: [{ id, n, milles }] }. */
export function carnet(e) {
  const lues = Object.values(chemin(e).lues || {}), jours = new Set(lues).size, L = [["lecon", jours], ["encore", lues.length - jours], ["palier", avancer(e).paliers.filter((p) => p.n === p.lecons.length).length], ["geste", Object.keys(chemin(e).faits || {}).length], ["quete", quetes(e).filter((q) => q.fait).length], ["mois", moisGeneres(e)], ["jour", joursNotes(e)], ["quiz", quizFaits(e)]];
  const lignes = L.map(([id, n]) => ({ id, n, milles: n * MILLES[id].n })); return { lignes, total: lignes.reduce((t, x) => t + x.milles, 0) };
}
/** { n, grade, milles, suivant, reste, part, monte } : le niveau. monte : un niveau gagné, pas encore fêté. */
export function niveau(e) {
  const { total } = carnet(e), garde = Math.min(GRADES.length, Math.max(1, chemin(e).niveau || 1)), ici = GRADES.filter((g) => total >= g.des).length, n = Math.max(ici, garde), grade = GRADES[n - 1], suivant = GRADES[n] || null, milles = Math.max(total, grade.des);
  return { n, sur: GRADES.length, grade, milles, suivant, reste: suivant ? suivant.des - milles : 0, part: suivant ? Math.round(((milles - grade.des) / (suivant.des - grade.des)) * 100) : 100, monte: n > garde };
}

// --- les deux mois offerts ---
/** Le même jour, n mois plus tard. Le 31 devient le dernier jour du mois. */
export function plusMois(t, n = MOIS_OFFERTS) { const d = new Date(t), j = d.getDate(), r = new Date(d); r.setDate(1); r.setMonth(r.getMonth() + n); r.setDate(Math.min(j, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r.getTime(); }
const vivant = (abo, t) => !!abo?.actif && Date.parse(abo.expire || "") > t;
/** Ce que ferait le cadeau : { sorte, fin }. seul : pas d'abonnement, il démarre tout de suite. annee : il s'ajoute à la fin. mois : deux prélèvements à 0 €. */
export const cadeauPrevu = (abo, t) => { const sorte = !vivant(abo, t) || abo.base === "offert" ? "seul" : abo.base === "annuel" ? "annee" : "mois"; return { sorte, fin: plusMois(sorte === "seul" ? t : Date.parse(abo.expire)) }; };
/** Une réponse donnée à une leçon. Juste, elle compte pour la clé du savoir, sauf si la leçon a déjà été ratée le même jour : la bonne réponse vient d'être montrée. */
export function repondre(c, id, juste, jour) { if (!juste) return c.justes[id] ? c : { ...c, ratees: { ...c.ratees, [id]: jour } }; return c.justes[id] || c.ratees[id] === jour ? c : { ...c, justes: { ...c.justes, [id]: jour } }; }
/** Les jours où la personne est venue, ou a fait quelque chose dans le jeu. */
export const joursABord = (e) => { const c = chemin(e); return new Set([...Object.keys(c.jours || {}), ...[c.lues, c.faits, c.escales, c.justes].flatMap((x) => Object.values(x || {}))]).size; };
/** Les trois clés du coffre : { id, nom, dit, icone, n, sur, fait }. */
export function cles(e) { const N = { savoir: Object.keys(chemin(e).justes || {}).length, constance: joursABord(e), grade: niveau(e).n }; return CLES.map((k) => ({ ...k, n: Math.min(N[k.id], k.sur), fait: N[k.id] >= k.sur })); }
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
export const jeuVide = () => ({ escales: {}, justes: {}, ratees: {}, jours: {}, role: null, niveau: 1, cadeau: null, livre: null, devine: devineVide(), badges: null });
/** Une sauvegarde abîmée ou d'avant les niveaux : on garde ce qui se lit. */
export function relireJeu(c) {
  const k = objet(c?.cadeau) && Number.isFinite(Date.parse(c.cadeau.le)) && Number.isFinite(Date.parse(c.cadeau.fin)) && ["seul", "annee", "mois"].includes(c.cadeau.sorte) ? { le: c.cadeau.le, sorte: c.cadeau.sorte, fin: c.cadeau.fin } : null;
  const lecons = (x) => Object.fromEntries(Object.entries(objet(x) ? x : {}).filter(([id, d]) => LECON[id] && JOUR.test(d))), jours = Object.fromEntries(Object.keys(objet(c?.jours) ? c.jours : {}).filter((d) => JOUR.test(d)).sort().slice(-JOURS_GARDES).map((d) => [d, 1]));
  return { escales: Object.fromEntries(Object.entries(objet(c?.escales) ? c.escales : {}).filter(([p, d]) => ESCALES.includes(p) && JOUR.test(d))), justes: lecons(c?.justes), ratees: lecons(c?.ratees), jours, role: ROLES.some((r) => r.id === c?.role) ? c.role : null, niveau: Number.isInteger(c?.niveau) && c.niveau >= 1 && c.niveau <= GRADES.length ? c.niveau : 1, cadeau: k, livre: relireLivre(c?.livre), devine: relireDevine(c?.devine), badges: objet(c?.badges) ? Object.fromEntries(Object.entries(c.badges).filter(([k, d]) => /^[a-z-]{2,20}$/.test(k) && (d === "avant" || JOUR.test(d)))) : null };
}
