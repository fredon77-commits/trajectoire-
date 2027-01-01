// Deux outils sans affichage : rendre inoffensif un fichier venu d'ailleurs, et annuler un geste sans perdre les suivants.

import { devirer } from "./budget.js";

// Seuls ces champs contiennent du texte libre. L'affichage les échappe toujours.
const LIBRES = new Set(["nom", "note", "prenom", "plateforme", "pourquoi", "sujet", "titre", "texte", "pseudo", "sig", "phrase", "libelle"]);
const CLE = /^[\w.:-]{1,64}$/, SUR = /[^\w.:+\- ]/g, INTERDITES = new Set(["__proto__", "constructor", "prototype"]);
export function assainir(x, cle = "", profondeur = 0) {
  if (profondeur > 14) return null;
  if (typeof x === "string") return cle === "genre" ? x.replace(/[^\p{L}\p{N} .,’'()+:-]/gu, "").slice(0, 80) : LIBRES.has(cle) ? x.slice(0, 4000) : x.replace(SUR, "").slice(0, 80);
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "boolean" || x === null) return x;
  if (Array.isArray(x)) return x.slice(0, 20000).map((y) => assainir(y, cle, profondeur + 1));
  if (typeof x !== "object") return null;
  const r = {};
  for (const k of Object.keys(x)) if (CLE.test(k) && !INTERDITES.has(k)) r[k] = assainir(x[k], k, profondeur + 1);
  return r;
}

const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const liste = (x) => Array.isArray(x) && x.every((y) => objet(y) && y.id !== undefined);
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Ce qui diffère entre deux états, et rien d'autre : la même paire, en bien plus petit, que defaire sait encore lire.
export function elaguer(avant, apres) {
  if (objet(avant) && objet(apres)) { const a = {}, b = {}; for (const k of new Set([...Object.keys(avant), ...Object.keys(apres)])) { if (k in avant && k in apres) { if (egal(avant[k], apres[k])) continue; [a[k], b[k]] = elaguer(avant[k], apres[k]); } else if (k in avant) a[k] = avant[k]; else b[k] = apres[k]; } return [a, b]; }
  if (liste(avant) && liste(apres)) {
    const A = new Map(avant.map((x) => [x.id, x])), P = new Map(apres.map((x) => [x.id, x])), deux = new Map(); for (const [id, x] of A) if (P.has(id)) { const [a, b] = elaguer(x, P.get(id)); deux.set(id, [{ id, ...a }, { id, ...b }]); }
    return [avant.map((x) => deux.get(x.id)?.[0] ?? x), apres.map((x) => deux.get(x.id)?.[1] ?? x)]; // ce qui n'a pas bougé garde sa place, par son nom seul
  }
  return [avant, apres];
}
// Ce qui va ensemble : un solde et le jour où il a été lu, un budget et la façon dont il a été dit. Retapé depuis, tout le groupe reste tel que la personne l'a laissé.
const GROUPES = [["solde", "soldeLe"], ["mois", "budget", "prorata", "parts", "comptes", "compte"]];
const retouches = (apres, actuel) => { const S = new Set(); if ("solde" in apres && !egal(apres.solde, actuel.solde)) GROUPES[0].forEach((k) => S.add(k)); if ("budget" in apres && ("mois" in apres ? !egal(apres.mois, actuel.mois) : !egal(apres.budget, actuel.budget))) GROUPES[1].forEach((k) => S.add(k)); return S; };
// Un solde retapé depuis contient déjà ce qui était passé ce jour-là : les lignes de ce compte gardent leur état.
function etatsDe(r, apres, actuel) {
  const C = new Set((actuel.comptes || []).filter((c) => { const p = (apres.comptes || []).find((x) => x.id === c.id); return p && "solde" in p && !egal(p.solde, c.solde); }).map((c) => c.id)); if (!C.size) return r;
  const x = { ...r }; for (const l of ["revenus", "charges"]) { const L = new Map((actuel[l] || []).map((y) => [y.id, y])); if (x[l]) x[l] = x[l].map((y) => { const z = L.get(y.id); return z && C.has(y.compte) && !egal(z.etat, y.etat) ? { ...y, etat: z.etat } : y; }); } return x;
}
// Remet ce que le geste (avant → apres) avait changé, en gardant tout ce qui a bougé depuis (actuel). Un chiffre que la personne a retapé ensuite est le sien : il reste.
export function defaire(avant, apres, actuel) {
  if (objet(actuel?.mois) && objet(apres?.mois) && objet(avant?.mois)) actuel = { ...actuel, mois: Object.fromEntries(Object.entries(actuel.mois).map(([k, m]) => [k, avant.mois[k] && apres.mois[k] ? sansVirements(avant.mois[k], apres.mois[k], m) : m])) };
  return remettre(avant, apres, actuel);
}
// Un virement noté depuis a déplacé de l'argent entre deux soldes que le retour va changer : il est défait d'abord, sinon l'argent quitte un compte sans arriver sur l'autre.
function sansVirements(avant, apres, m) {
  const C = new Set((apres.comptes || []).filter((c) => { const a = (avant.comptes || []).find((x) => x.id === c.id); return !a || !egal(a.solde, c.solde); }).map((c) => c.id)), V = new Set((apres.virementsFaits || []).map((v) => v.id)); if (!C.size) return m;
  return (m.virementsFaits || []).filter((v) => !V.has(v.id) && (C.has(v.de) || C.has(v.vers))).reduce((x, v) => devirer(x, v.id), m);
}
function remettre(avant, apres, actuel) {
  if (egal(avant, apres)) return actuel;
  if (objet(avant) && objet(apres) && objet(actuel)) {
    const garde = retouches(apres, actuel), fin = (x) => (liste(actuel.comptes) && liste(apres.comptes) ? etatsDe(x, apres, actuel) : x), r = { ...actuel };
    for (const k of new Set([...Object.keys(avant), ...Object.keys(apres)])) {
      if (garde.has(k)) continue; if (!(k in avant)) { if (egal(actuel[k], apres[k])) delete r[k]; } else if (!(k in apres)) r[k] = k in actuel ? actuel[k] : avant[k]; else { const v = remettre(avant[k], apres[k], actuel[k]); if (v === undefined) delete r[k]; else r[k] = v; }
    }
    return fin(r);
  }
  if (liste(avant) && liste(apres) && liste(actuel)) {
    const A = new Map(avant.map((x) => [x.id, x])), P = new Map(apres.map((x) => [x.id, x]));
    const r = actuel.filter((x) => A.has(x.id) || !P.has(x.id)).map((x) => (A.has(x.id) && P.has(x.id) ? remettre(A.get(x.id), P.get(x.id), x) : x));
    avant.forEach((x, i) => {
      if (P.has(x.id) || r.some((y) => y.id === x.id)) return;
      let j = -1; for (let k = i - 1; k >= 0 && j < 0; k--) j = r.findIndex((y) => y.id === avant[k].id);
      r.splice(j + 1, 0, x);
    });
    return r;
  }
  return egal(actuel, apres) ? avant : actuel;
}
