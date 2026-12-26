// Ce qui a changé dans l'appli entre deux moments, en une ligne lisible : pour les phrases dites (corpus-oral.js).
const eur = (c) => (c === null || c === undefined ? "?" : `${c / 100}`), propre = (s) => String(s).replace(/[\u00a0\u202f]/g, " ");
/** Tout ce qui compte dans le mois et dans le patrimoine, à plat : { clé: texte }. */
export function photo(E, m) {
  const P = {}, mettre = (k, v) => { P[k] = propre(v); };
  for (const [l, mot] of [["charges", "charge"], ["revenus", "revenu"]]) for (const x of m[l]) mettre(`${l} ${x.id}`, `${mot} ${x.nom} ${eur(x.montant)}${x.jour ? ` le ${x.jour}` : ""}|${x.etat}`);
  for (const d of m.depenses) { mettre(`budget ${d.id}`, `budget ${d.nom} ${eur(d.budget)}`); for (const o of d.ops || []) mettre(`op ${o.id}`, `dépense ${d.nom} ${eur(o.montant)}`); }
  for (const c of m.comptes) mettre(`compte ${c.id}`, `solde ${c.nom} ${eur(c.solde)}`); if (m.matelas !== null) mettre("matelas", `matelas ${eur(m.matelas)}`);
  for (const a of E.actifs) mettre(`actif ${a.id}`, `actif ${a.nom} ${a.quantite === null || a.quantite === undefined ? eur(a.valeur) : `x${+a.quantite.toFixed(8)}`}`); return P;
}
/** La différence, dans l'ordre alphabétique : « charge Loyer 650 + dépense Courses 42 ». Une ligne partie prend un « - ». */
export function ecart(avant, apres) {
  const L = [], auj = ` le ${new Date().getDate()}`, nue = (t) => t.split("|")[0], etat = (t) => t.split("|")[1];
  for (const [k, v] of Object.entries(apres)) { const a = avant[k]; if (a === v) continue; if (a && nue(a) === nue(v)) { if (["inclus", "passe"].includes(etat(v))) L.push(`${nue(v)} arrivé`); continue; } const jour = a && / le \d+$/.exec(nue(a))?.[0]; L.push(!a && k.startsWith("compte ") ? nue(v).replace(/^solde/, "compte") : jour && nue(v).endsWith(jour) ? nue(v).slice(0, -jour.length) : !a && nue(v).endsWith(auj) ? nue(v).slice(0, -auj.length) : nue(v)); }
  for (const [k, v] of Object.entries(avant)) if (!(k in apres)) L.push(`-${nue(v).replace(/ (?:le \d+)$/, "").replace(/ [-\d.?]+$/, "")}`);
  return L.sort((x, y) => x.localeCompare(y, "fr")).join(" + ");
}
