// Ce que la personne a dit pour ses impôts : sa situation, ses enfants, ses revenus. Rien d'obligatoire. Jamais demandé : santé, handicap, dons, syndicat, numéro fiscal, prénoms des enfants.
// E.fiscal.profil = { situation, enfants, alternes, isole, chez (qui compte les enfants, sans mariage ni pacs), depuis (l'année du mariage ou du pacs), naissances: [{ qui, annee }], aDeux: [les paies et retraites de l'autre personne, quand tout arrive sur un seul compte], revenus: [{ annee, qui, salaires, pensions, frais }] }. Montants en centimes.
import { ensemble, SITUATIONS } from "./impot-revenu.js";
import { jourDe } from "./mouvements.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), entier = (x, max) => Math.min(max, Math.max(0, Math.floor(nb(x) ?? 0))), liste = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);
/** La deuxième personne d'une déclaration commune, quand le site ne connaît qu'une personne. Son prénom n'est jamais demandé. */
export const SECOND = "p2";
/** Les personnes du foyer, sans le compte commun, qui n'en est pas une. */
const lesGens = (E) => { const communs = new Set((E.personnes || []).filter((p) => p.commun).map((p) => p.id)); return [...new Set([...(E.personnes || []).map((p) => p.id), ...(E.actifs || []).map((a) => a.qui).filter(Boolean)])].filter((q) => !communs.has(q)); };
/** Noté pour « l'autre personne » avant qu'elle ait un prénom ici : une fois ajoutée, ses revenus la suivent. Ce qui est déjà noté à son nom passe devant. */
export function suivreSecond(L, E) { const b = lesGens(E)[1]; return !b || b === SECOND ? L : L.flatMap((r) => (r.qui !== SECOND ? [r] : L.some((x) => x.qui === b && x.annee === r.annee) ? [] : [{ ...r, qui: b }])); }
/** annee : l'année des revenus. Avant le mariage ou le pacs, chacun déclarait de son côté. */
export function profilDe(E, annee = +jourDe().slice(0, 4)) {
  const p = E.fiscal?.profil && typeof E.fiscal.profil === "object" ? E.fiscal.profil : {}, dite = SITUATIONS.some((s) => s.id === p.situation) ? p.situation : null, depuis = ensemble(dite) && nb(p.depuis) > 1900 ? p.depuis : null, situation = depuis && annee < depuis ? "celibataire" : dite;
  return { situation, dite, depuis, joint: ensemble(situation), enfants: entier(p.enfants, 15), alternes: entier(p.alternes, 15), isole: p.isole === true, chez: typeof p.chez === "string" ? p.chez : null, naissances: liste(p.naissances).filter((n) => nb(n.annee) > 1900), revenus: suivreSecond(liste(p.revenus), E), aDeux: Array.isArray(p.aDeux) ? p.aDeux.filter((x) => typeof x === "string") : null };
}
/** Écrit une partie du profil. À appeler dans maj(). */
export function noterProfil(E, x) { E.fiscal = { ...(E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}), profil: { ...(E.fiscal?.profil || {}), ...x } }; }
/** Qui déclare avec qui. -> [{ id, gens: [ids], couple, sur }] : sur faux quand la personne ne l'a pas dit. Sans réponse, chacun déclare de son côté, sauf si un contrat dit « en couple ». */
export function foyers(E, annee) {
  // Le compte commun n'est pas une personne : ce qui est à deux compte dans la première déclaration.
  const communs = new Set((E.personnes || []).filter((p) => p.commun).map((p) => p.id)), gens = lesGens(E), P = profilDe(E, annee), dit = !P.depuis && liste(E.contrats).some((c) => c.foyer === 2), couple = P.situation ? P.joint : dit, sur = !!P.situation || dit || gens.length < 2; if (!gens.length) gens.push("");
  const avec = (f, i) => (i || !communs.size ? f : { ...f, tous: [...f.gens, ...communs] }); if (!couple) return gens.map((g, i) => avec({ id: g, gens: [g], couple: false, sur }, i)); const [a, b, ...reste] = gens; return [avec({ id: a, gens: [a, b || SECOND], couple: true, sur }, 0), ...reste.map((g) => ({ id: g, gens: [g], couple: false, sur }))];
}
/** Ce que le barème doit savoir d'un foyer. Les enfants comptent dans une seule déclaration : celle du couple marié ou pacsé, sinon celle de la personne choisie (la première, sans réponse). */
export function foyerFiscal(E, foyer, annee) {
  const P = profilDe(E, annee), F = foyers(E, annee), chez = F.length < 2 || foyer.couple || foyer.id === (F.some((f) => f.id === P.chez) ? P.chez : F[0].id);
  return { situation: foyer.couple ? (P.joint ? P.situation : "marie") : P.joint || !P.situation ? "celibataire" : P.situation, enfants: chez ? P.enfants : 0, alternes: chez ? P.alternes : 0, isole: chez && P.isole && P.situation !== "couple" };
}
/** Efface tout ce que la personne a dit pour ses impôts, pas ses contrats ni ses charges. */
export function effacerProfil(E) { if (!E.fiscal) return; const { profil, plus, etranger, source, op2, ...reste } = E.fiscal; if (Object.keys(reste).length) E.fiscal = reste; else delete E.fiscal; }
