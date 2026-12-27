// « Ranger toujours comme ça » : les règles de la personne, réutilisées à chaque import. Rangées dans E.appris.marchands, sur le téléphone.
import { classer, retenir, plat } from "./classement.js";
const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const GENRES = new Set(["depense", "charge", "revenu", "virement-interne", "epargne", "retrait", "remboursement", "a-ignorer"]);
const titreDe = (cle) => cle.replace(/-+/g, " ").trim().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase());
/** Les règles, par ordre alphabétique : { cle, titre, genre, nom, icone }. */
export const regles = (e) => Object.entries(objet(e.appris?.marchands) ? e.appris.marchands : {}).map(([cle, v]) => { const x = typeof v === "string" ? { nom: v } : objet(v) ? v : {}; return { cle, titre: typeof x.titre === "string" && x.titre ? x.titre : titreDe(cle), genre: GENRES.has(x.genre) ? x.genre : "depense", nom: typeof x.nom === "string" ? x.nom : null, icone: typeof x.icone === "string" ? x.icone : null }; }).sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
/** Le commerçant d'une opération déjà rangée dans un poste. null : saisie à la main, ou nom de personne. */
export function commercant(op) {
  const p = typeof op?.sig === "string" ? op.sig.split("|") : []; if (p.length < 3) return null;
  const [o] = classer([{ id: "x", date: p[0], montant: -op.montant, libelle: p.slice(2).join("|").replace(/#\d+$/, "") }], {}); return o?.apprenable && o.cle ? { cle: o.cle, nom: o.nom, apprenable: true } : null;
}
/** Faut-il proposer une règle ? Non si elle existe déjà à l'identique. */
export function aProposer(e, op, poste) { const c = commercant(op); if (!c || !poste) return null; const r = regles(e).find((x) => x.cle === c.cle); return r && r.genre === "depense" && plat(r.nom || "") === plat(poste.nom) ? null : c; }
/** Les autres lignes importées du même commerçant, rangées ailleurs dans ce mois. */
export const autresLignes = (m, cle, posteId, sauf) => (m.depenses || []).filter((d) => d.id !== posteId).flatMap((d) => (d.ops || []).filter((o) => o.id !== sauf && o.montant > 0 && commercant(o)?.cle === cle).map((o) => ({ d, o })));
/** La note choisie pour un commerçant, reprise aux prochains imports. Vide : on l’oublie. Vrai si une note est retenue. */
export function retenirNote(e, op, note) {
  const c = commercant(op); if (!c) return false; const texte = String(note || "").trim().slice(0, 40), { [c.cle]: _, ...N } = e.appris?.notes || {};
  if (!texte && !Object.hasOwn(e.appris?.notes || {}, c.cle)) return false;
  e.appris = { marchands: {}, formats: {}, ...e.appris, notes: texte ? { ...N, [c.cle]: texte } : N }; return !!texte;
}
/** Les opérations lues d’un relevé, avec la note que la personne a choisie pour ce commerçant. */
export const avecNotes = (e, ops) => { const N = e.appris?.notes; return N ? ops.map((o) => (o.apprenable && Object.hasOwn(N, o.cle) ? { ...o, note: N[o.cle] } : o)) : ops; };
export function apprendre(e, c, { genre = "depense", nom = null, icone = null }) { e.appris = retenir(e.appris || { marchands: {}, formats: {} }, { ...c, apprenable: true }, { genre, nom, icone }); }
export function changer(e, cle, { genre, nom = null, icone = null }) {
  const M = e.appris?.marchands; if (!M || !Object.hasOwn(M, cle) || !GENRES.has(genre)) return false; const { titre } = regles(e).find((x) => x.cle === cle);
  M[cle] = { genre, titre, ...(nom ? { nom } : {}), ...(icone ? { icone } : {}) }; return true;
}
export function oublier(e, cle) { const M = e.appris?.marchands; if (!M || !Object.hasOwn(M, cle)) return false; delete M[cle]; if (!Object.keys(M).length && !Object.keys(e.appris.formats || {}).length && !Object.keys(e.appris.notes || {}).length) delete e.appris; return true; }
/** Range d'autres lignes dans le poste choisi. */
export function deplacer(m, posteId, ids) { const S = new Set(ids), cible = m.depenses.find((d) => d.id === posteId), L = []; if (!cible) return; for (const d of m.depenses) if (d !== cible) d.ops = (d.ops || []).filter((o) => !S.has(o.id) || !L.push(o)); (cible.ops ??= []).push(...L); }
