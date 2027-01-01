// Un loyer coché dans « Mon mois » se note aussi sur le bien loué : sa fiche, son rendement et Pépite comptent la même chose.
// suivreLoyers(E, avant, jour) passe après chaque changement (etat.js, maj). Dans l'autre sens, la fiche coche déjà le mois (effets.js, noterMois).
import { estPassee, somme } from "./budget.js";
import { ajouterOp, retirerOp, etatDe, remunere } from "./mouvements.js";
import { seLoue, loyerDe } from "./rapporte.js";

const nu = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), mots = (s) => nu(s).split(" ").filter(Boolean);
const LOYER = /\b(?:loyers?|locataires?|locations?|locatifs?)\b/, VIDES = new Set("loyer loyers locataire locataires location locations locatif locatifs revenu revenus recu recus percu percus rue avenue boulevard place chemin allee impasse quai des les aux par bis ter mois mon mes".split(" "));
const SORTE = /^(?:studio|maison|garage|parking|box|cave|bureaux?|commerce|local|villa|immeuble|terrain|scpi|[tf]\d)$/, LIEN = "coche";
/** Une ligne de revenus qui parle d'un loyer reçu. */
export const estLoyer = (x) => LOYER.test(nu(x.nom)) && !/\b(?:rembours\w*|trop percu|depot|caution|aide|apl|alloc\w*)\b/.test(nu(x.nom));
const parle = (nom) => mots(nom).filter((w) => (w.length > 2 || /^[tf]\d$/.test(w)) && !VIDES.has(w));
const loyer1 = (a) => loyerDe(a)?.montant ?? (a.loyer || 0); // un loyer, tel qu'il tombe
const proche = (a, b) => Math.abs(a - b) <= Math.max(100, b * 0.02);
/** Les biens loués, pas encore vendus. */
export const louesDe = (E) => (E.actifs || []).filter((a) => { if (!seLoue(a)) return false; const e = etatDe(a); return e.valeur > 0 || !(e.recupere > 0); });
/** Les parts de SCPI et d'OPCI qui versent sur un compte. Une ligne suivie ailleurs ou logée dans un contrat reçoit ses revenus toute seule. */
export const partsVersees = (E) => (E.actifs || []).filter((a) => ["scpi", "opci"].includes(a.classe) && !a.lien && !a.enveloppe && a.valeur > 0);
const remuneres = (E) => (E.actifs || []).filter(remunere), suivis = (E) => [...louesDe(E), ...partsVersees(E), ...remuneres(E)];
/** Le compte rémunéré que paie une ligne « Intérêts » : le seul de la personne qui tient ce compte. Jamais une ligne qui mélange intérêts et dividendes. */
function interetsPayes(x, E, cle) {
  const t = nu(x.nom); if (!/\binterets?\b/.test(t) || /\b(?:dividendes?|livrets?|ldds?|lep|cel|pel|credit|pret|retard|debiteurs?)\b/.test(t)) return []; const un = E.personnes?.[0]?.id, c = E.mois[cle]?.comptes.find((y) => y.id === x.compte), L = remuneres(E).filter((a) => c && (a.qui || un) === (c.personne || un));
  return L.length === 1 ? [{ a: L[0], montant: x.montant }] : [];
}
/** Les parts que paie cette ligne : « SCPI » ou « dividende » est écrit, et une seule ligne porte ce nom. « SCPI » tout court suffit quand il n'y en a qu'une. */
export function partPayee(x, S) {
  const t = nu(x.nom); if (!S.length || !(x.montant > 0) || !/\b(?:scpi|opci|dividendes?|acomptes?)\b/.test(t)) return []; const W = parle(x.nom).filter((w) => !/^(?:scpi|opci|dividendes?|acomptes?|trimestre|trimestriels?|mensuels?|janvier|fevrier|mars|avril|juin|juillet|aout|septembre|octobre|novembre|decembre)$/.test(w));
  const N = S.map((a) => ({ a, n: parle(a.nom).filter((w) => !/^(?:scpi|opci)$/.test(w) && W.includes(w)).length })), haut = Math.max(...N.map((y) => y.n)), L = N.filter((y) => y.n === haut); return L.length === 1 && (haut > 0 || (!W.length && /\b(?:scpi|opci)\b/.test(t))) ? [{ a: L[0].a, montant: x.montant }] : [];
}
/** Les biens que paie cette ligne de revenus : [{ a, montant }]. Le nom d'abord, puis la somme exacte. Au moindre doute, aucun. */
export function biensPayes(x, B) {
  if (!B.length || !(x.montant > 0)) return []; const W = parle(x.nom), loyer = estLoyer(x), S = B.map((a) => ({ a, n: parle(a.nom).filter((w) => W.includes(w)).length })), haut = Math.max(...S.map((y) => y.n)), T = S.filter((y) => y.n === haut).map((y) => y.a);
  if (haut > 0) { const L = T.length > 1 ? T.filter((a) => loyer1(a) > 0 && proche(x.montant, loyer1(a))) : T; return L.length === 1 && (loyer || (loyer1(L[0]) > 0 && proche(x.montant, loyer1(L[0])))) ? [{ a: L[0], montant: x.montant }] : []; }
  if (!loyer || W.some((w) => SORTE.test(w))) return []; if (B.length === 1 && !W.length && !(loyer1(B[0]) > 0)) return [{ a: B[0], montant: x.montant }]; const P = B.filter((a) => loyer1(a) > 0), L = P.filter((a) => proche(x.montant, loyer1(a))); if (L.length) return L.length === 1 ? [{ a: L[0], montant: x.montant }] : [];
  return P.length > 1 && P.length === B.length && somme(P, loyer1) === x.montant ? P.map((a) => ({ a, montant: loyer1(a) })) : []; // « Loyers », en une seule ligne pour tous les biens
}
const lienDe = (o) => o.lie?.find((l) => l.t === "marque" && l.par === LIEN), fin = (cle) => new Date(Date.UTC(+cle.slice(0, 4), +cle.slice(5), 0)).getUTCDate();
const cochees = (E, cle) => (E.mois?.[cle]?.revenus || []).filter((x) => estPassee(x) && x.montant > 0 && !x.repris && !x.le); // le : noté sur la fiche, un jour d'après ce mois
/** Ce qui est déjà coché avant un changement : dans un mois passé, seul un loyer coché maintenant est ajouté. */
export function loyersCoches(E) { const s = new Set(), B = suivis(E); if (B.length) for (const cle of Object.keys(E.mois || {})) for (const x of cochees(E, cle)) s.add(`${cle} ${x.id}`); s.liens = B.flatMap((a) => (a.ops || []).filter(lienDe).map((o) => ({ actif: a.id, op: o.id, lien: lienDe(o), ops: new Set(a.ops.map((y) => y.id)) }))); return s; }
const numero = (ops) => { let n = ops.length; const pris = new Set(ops.map((o) => o.id)); while (pris.has(`loyer-${n}`)) n++; return `loyer-${n}`; };
const remettre = (E, a) => { E.actifs = E.actifs.map((y) => (y.id === a.id ? a : y)); };
export function suivreLoyers(E, avant, jour) {
  if (!E?.actifs?.some((a) => seLoue(a) || remunere(a) || ["scpi", "opci"].includes(a.classe))) return; const ici = jour.slice(0, 7);
  // Corrigé sur la fiche, dans le même mois : le loyer reste coché, avec le nouveau montant.
  for (const { actif, op, lien: l, ops } of avant.liens || []) {
    const a = E.actifs.find((y) => y.id === actif), x = E.mois[l.cle]?.revenus.find((y) => y.id === l.id); if (!a || l.part || !x || x.etat !== l.avant || a.ops?.some((o) => o.id === op)) continue;
    const N = (a.ops || []).filter((o) => o.t === "revenu" && o.d?.startsWith(l.cle) && !ops.has(o.id) && !o.lie?.some((y) => y.cle)); if (N.length !== 1) continue; x.etat = "passe"; x.montant = N[0].montant; remettre(E, { ...a, ops: a.ops.map((o) => (o === N[0] ? { ...o, lie: [...(o.lie || []), l] } : o)) });
  }
  // Décoché, changé ou supprimé dans le mois : la fiche suit.
  for (const a of E.actifs) for (const o of (a.ops || []).filter(lienDe)) {
    const l = lienDe(o), m = E.mois[l.cle], x = m?.revenus.find((y) => y.id === l.id); if (!m) continue; const v = x && estPassee(x) ? (l.part ? o.montant : x.montant) : 0; if (v === o.montant) continue;
    const y = E.actifs.find((z) => z.id === a.id); if (v > 0) remettre(E, { ...y, ops: y.ops.map((z) => (z.id === o.id ? { ...z, montant: v } : z)) }); else { const r = retirerOp(y, o.id); if (r.ok) remettre(E, r.a); }
  }
  for (const cle of Object.keys(E.mois).filter((k) => k <= ici)) for (const x of cochees(E, cle)) {
    if (cle < ici && avant.has(`${cle} ${x.id}`)) continue; const B = biensPayes(x, louesDe(E)), S = B.length ? B : partPayee(x, partsVersees(E)), P = S.length ? S : interetsPayes(x, E, cle);
    for (const { a, montant } of P) {
      const y = E.actifs.find((z) => z.id === a.id), R = (y.ops || []).filter((o) => o.t === "revenu" && o.d), dedans = R.filter((o) => o.d.startsWith(cle)); if (y.sansLoyer?.includes(cle) || cle < (etatDe(y).depuis || "").slice(0, 7) || dedans.some((o) => !lienDe(o) || lienDe(o).id === x.id)) continue;
      if (cle < ici && R.some((o) => o.d.startsWith(cle.slice(0, 4)) && y.loyer > 0 && o.montant > y.loyer * 1.5)) continue; // les loyers de l'année sont déjà notés d'un coup
      const j = Math.min(x.jour || (cle === ici ? 31 : fin(cle)), fin(cle)), d = `${cle}-${String(j).padStart(2, "0")}`, n = numero(y.ops || []), r = ajouterOp(y, { id: n, d: d > jour ? jour : d, t: "revenu", montant }, { jour }); if (!r.ok) continue;
      const lien = { t: "marque", cle, liste: "revenus", id: x.id, avant: "avenir", par: LIEN, ...(P.length > 1 ? { part: true } : {}) }; remettre(E, { ...r.a, ops: r.a.ops.map((o) => (o.id === n ? { ...o, lie: [lien] } : o)) });
    }
  }
}
