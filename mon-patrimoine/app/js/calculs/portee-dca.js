// Retirer, ajouter ou changer un support du DCA : pour ce mois-ci, pour les prochains mois, ou pour les deux. Ici, seulement ce que la personne a décidé : aucun support, aucun montant ne vient du site.
//
// Ce que le plan d'un mois retient :
//   l.habituel : le montant des prochains mois, quand il diffère de celui-ci. l.seul : une ligne ajoutée pour ce mois seulement. l.fin : elle s'arrête après ce mois.
//   l.toujours : montant gelé, ce mois-ci et les suivants. l.cemois : gelé ce mois-ci seulement. Voir gelDe (repartition.js).
//   p.absents : les lignes retirées pour ce mois seulement, avec leur montant ; elles reviennent le mois d'après.
//   p.caches : les supports du patrimoine que le DCA ne montre plus. p.cachesSuite : la même liste pour les prochains mois, si elle est différente.
//   p.otes : les lignes retirées exprès : la page ne les rappelle plus à côté du mois dernier.
// reporterPlan (budget.js) lit tout cela au moment d'ouvrir le mois suivant. Un mois déjà préparé est changé tout de suite.
import { ligneMienne, suivi } from "./lieux-dca.js";

export const PORTEES = ["ici", "apres", "tous"];
/** La même ligne d'un mois à l'autre : son identifiant, sans le mois. */
export const racineDe = (l) => String(l?.id ?? l).replace(/-\d{4}-\d\d$/, "");
export const moisApres = (cle) => { const [a, m] = cle.split("-").map(Number); return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`; };
const unique = (L) => [...new Set(L)], cents = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
const siens = (E, l) => E.actifs.filter((a) => suivi(a, [l])).map((a) => a.id);
/** Une ligne du DCA, une ligne gardée à 0 €, ou un support de son patrimoine (« m-… ») pas encore écrit dans le plan. */
export function laLigne(E, p, id) {
  const l = p?.lignes.find((x) => x.id === id) || p?.garde?.find((x) => x.id === id); if (l) return l;
  const a = String(id).startsWith("m-") && E.actifs.find((x) => `m-${x.id}` === id); return a ? ligneMienne(a) : null;
}
// Les mois déjà préparés après celui-ci.
const suivants = (E, cle) => Object.keys(E.mois).filter((k) => k > cle && E.mois[k].plan).sort().map((k) => [k, E.mois[k].plan]);
const pareille = (p, l) => { const T = [...p.lignes, ...(p.garde || [])]; return T.find((x) => racineDe(x) === racineDe(l)) || T.find((x) => (l.vers || l.actif) && [x.vers, x.actif].includes(l.vers || l.actif)) || null; };
const cacher = (p, A, quand) => {
  if (!A.length) return; const avant = p.caches || [];
  if (quand === "ici") p.cachesSuite ??= [...avant]; if (quand === "apres" || (quand === "tous" && p.cachesSuite)) p.cachesSuite = unique([...(p.cachesSuite ?? avant), ...A]);
  if (quand !== "apres") p.caches = unique([...avant, ...A]);
};
const montrer = (p, A) => { for (const k of ["caches", "cachesSuite"]) if (p[k]) { p[k] = p[k].filter((x) => !A.includes(x)); if (!p[k].length && k === "caches") delete p[k]; } if (p.cachesSuite && String(p.cachesSuite) === String(p.caches || [])) delete p.cachesSuite; };
const oter = (p, l) => { p.lignes = p.lignes.filter((x) => x !== l); if (p.garde) { p.garde = p.garde.filter((x) => x !== l); if (!p.garde.length) delete p.garde; } };
// Un plan validé reste juste : son total suit la ligne qui part, arrive ou change.
const total = (p, ecart) => { p.montant = Math.max(0, p.montant + ecart); if (p.valide && !p.lignes.length) p.valide = false; };

/** Retire des supports. ids : des lignes, ou « m-… ». Rend { faits: [noms], verses: [noms de ceux déjà versés, gardés ce mois-ci] }. */
export function retirer(E, cle, ids, quand) {
  const p = E.mois[cle]?.plan, R = { faits: [], verses: [] }; if (!p || !PORTEES.includes(quand)) return R;
  for (const id of ids) {
    const l = laLigne(E, p, id); if (!l) continue; const A = siens(E, l), ecrite = p.lignes.includes(l) || !!p.garde?.includes(l), ici = l.fait && quand !== "apres" ? (R.verses.push(l.nom), quand === "ici" ? null : "apres") : quand; if (!ici) continue;
    if (ici === "apres") { if (ecrite) { l.fin = true; delete l.habituel; } }
    else if (ecrite) { oter(p, l); p.otes = unique([...(p.otes || []), racineDe(l)]); if (ici === "ici" && !l.seul && !l.fin) { const { fixe, base, habituel, ...x } = l, m = habituel ?? l.montant; p.absents = [...(p.absents || []), { ...x, montant: m }]; } if (p.valide) total(p, -l.montant); }
    cacher(p, A, ici); R.faits.push(l.nom); p.perso = true;
    if (quand !== "ici") for (const [, q] of suivants(E, cle)) { const y = pareille(q, l); if (y?.fait) continue; if (y) { oter(q, y); total(q, -y.montant); } cacher(q, A, "tous"); }
  }
  return R;
}
/** Ce qu'une ligne valait avant qu'on y touche : { montant, usuel, suite: { mois: montant } }. */
export const avantDe = (E, cle, id) => { const l = laLigne(E, E.mois[cle]?.plan, id); return l && { montant: l.montant || 0, usuel: l.habituel ?? (l.montant || 0), suite: Object.fromEntries(suivants(E, cle).map(([k, q]) => [k, pareille(q, l)?.montant ?? 0])) }; };
/** Change le montant d'un support. base : avantDe(), pris à l'ouverture, pour passer d'un choix à l'autre sans rien perdre. */
export function changer(E, cle, id, montant, quand, base = avantDe(E, cle, id)) {
  const p = E.mois[cle]?.plan; let l = laLigne(E, p, id); if (!l || !base || !PORTEES.includes(quand)) return false; const v = cents(montant), seul = l.fait ? "apres" : quand;
  if (!p.lignes.includes(l)) { if (p.garde?.includes(l)) { if (seul !== "apres") { oter(p, l); p.lignes.push(l); } } else if (p.valide && seul === "apres") p.garde = [...(p.garde || []), l]; else p.lignes.push(l); montrer(p, siens(E, l)); }
  const avant = l.montant || 0, mois = seul === "apres" ? (l.fait ? avant : base.montant) : v, apres = seul === "ici" ? base.usuel : v;
  l.montant = mois; if (mois !== avant) { l.fixe = true; delete l.base; } if (mois) delete l.veille; else if (!l.fait) l.veille = true; if (apres === mois || l.seul) delete l.habituel; else l.habituel = apres; if (quand !== "ici") { delete l.fin; delete l.seul; }
  if (p.valide) total(p, mois - avant); p.perso = true;
  for (const [k, q] of suivants(E, cle)) {
    let y = pareille(q, l); if (y?.fait) continue; const w = quand === "ici" ? base.suite[k] ?? 0 : v; if (!y) { if (!w) continue; y = copie(l, k); y.montant = 0; q.lignes.push(y); }
    if (!q.lignes.includes(y)) { if (!w) continue; oter(q, y); q.lignes.push(y); } const d = w - (y.montant || 0); y.montant = w; if (w) delete y.veille; else y.veille = true; total(q, d); montrer(q, siens(E, y));
  }
  return true;
}
/** Gèle un montant, pour ce mois-ci (« ici ») ou pour ce mois et les suivants (« tous »), ou le dégèle (« »). montant : le montant à geler, s'il change en même temps ; base : avantDe(), pour rendre aux prochains mois ce qu'ils avaient. */
export function geler(E, cle, id, quand, montant = null, base = avantDe(E, cle, id)) {
  const p = E.mois[cle]?.plan, l0 = laLigne(E, p, id); if (!l0 || !["ici", "tous", ""].includes(quand)) return false; const v = (montant ?? (l0.fait && quand === "tous" ? l0.habituel ?? l0.montant : l0.montant)) || 0;
  if (quand && !changer(E, cle, id, v, quand, base)) return false; const l = laLigne(E, p, id); delete l.toujours; delete l.cemois; if (v > 0 && quand === "tous") l.toujours = true; else if (v > 0 && quand === "ici") l.cemois = true; p.perso = true;
  for (const [, q] of suivants(E, cle)) { const y = pareille(q, l); if (!y || y.fait) continue; delete y.cemois; if (quand === "tous" && y.montant > 0) y.toujours = true; else delete y.toujours; }
  return true;
}
const copie = (l, k) => { const { fait, actif, inclus, cree, pris, avant, apres, parts, habituel, fin, seul, base, voulu, cemois, ...x } = l; return { ...x, id: `${racineDe(l)}-${k}`, fait: false, actif: null }; };
/** Ajoute un support, pour ce mois-ci, pour les prochains mois ou pour les deux. l : la ligne telle que la personne l'a écrite. */
export function ajouter(E, cle, l, quand) {
  const p = E.mois[cle]?.plan; if (!p || !PORTEES.includes(quand)) return null; const v = cents(l.montant), y = quand === "apres" ? { ...l, montant: 0, veille: true, ...(v ? { habituel: v } : {}) } : { ...l, montant: v, ...(quand === "ici" ? { seul: true } : {}) }; if (quand === "apres") delete y.fixe;
  if (p.valide && !y.montant) p.garde = [...(p.garde || []), y]; else { p.lignes.push(y); if (p.valide) total(p, y.montant); } p.perso = true; montrer(p, siens(E, y));
  if (quand !== "ici") for (const [k, q] of suivants(E, cle)) if (!pareille(q, y)) { q.lignes.push({ ...copie(l, k), montant: v, ...(v ? {} : { veille: true }) }); total(q, v); montrer(q, siens(E, y)); }
  return y;
}
/** Un support tout juste ajouté change de portée : il est repris là où il vient d'être mis, puis ajouté de nouveau. */
export function deplacer(E, cle, id, montant, quand) {
  const p = E.mois[cle]?.plan, l = laLigne(E, p, id); if (!l || l.fait || !PORTEES.includes(quand)) return null; oter(p, l); if (p.valide) total(p, -l.montant);
  for (const [, q] of suivants(E, cle)) { const y = [...q.lignes, ...(q.garde || [])].find((x) => racineDe(x) === racineDe(l)); if (y && !y.fait) { oter(q, y); total(q, -y.montant); } }
  const { habituel, seul, fin, veille, ...x } = l; return ajouter(E, cle, { ...x, montant, ...(cents(montant) ? { fixe: true } : { veille: true }) }, quand);
}
/** Ce que la personne a retiré et peut remettre -> [{ id, nom, montant, retour }]. retour : il revient tout seul le mois prochain. partis : les lignes du mois dernier qui n'y sont plus. */
export function retires(E, p, partis = []) {
  if (!p) return []; const L = (p.absents || []).map((l) => ({ id: l.id, nom: l.nom, montant: l.montant || 0, retour: true })), O = partis.filter((l) => p.otes?.includes(racineDe(l)) && !L.some((x) => racineDe(x) === racineDe(l))).map((l) => ({ id: l.id, nom: l.nom, montant: l.montant || 0, retour: false, parti: true })), vus = [...(p.absents || []), ...partis.filter((l) => p.otes?.includes(racineDe(l)))];
  return [...L, ...O, ...E.actifs.filter((a) => p.caches?.includes(a.id) && !suivi(a, vus) && !suivi(a, [...p.lignes, ...(p.garde || [])])).map((a) => ({ id: `m-${a.id}`, nom: a.nom, montant: 0, retour: !!p.cachesSuite && !p.cachesSuite.includes(a.id) }))];
}
/** Remet un support retiré : une ligne avec son montant, ou un support du patrimoine, de nouveau montré. */
export function remettre(E, cle, id, partis = []) {
  const p = E.mois[cle]?.plan; if (!p) return false; const l = p.absents?.find((x) => x.id === id) || partis.find((x) => x.id === id);
  if (!l) { const a = E.actifs.find((x) => `m-${x.id}` === id); if (!a) return false; montrer(p, [a.id]); return true; }
  p.absents = (p.absents || []).filter((x) => x !== l); if (!p.absents.length) delete p.absents; p.otes = (p.otes || []).filter((x) => x !== racineDe(l)); if (!p.otes.length) delete p.otes; const y = { ...copie(l, cle), montant: l.montant || 0 }; if (y.montant) delete y.veille; else y.veille = true;
  if (p.valide && !y.montant) p.garde = [...(p.garde || []), y]; else p.lignes.push(y); if (p.valide) total(p, y.montant); montrer(p, siens(E, l)); p.perso = true; return true;
}
