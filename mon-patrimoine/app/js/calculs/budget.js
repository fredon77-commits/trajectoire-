// Calculs du mois. Tout est en centimes entiers, sans arrondi caché.
//
// Le solde saisi est une photo : ce qui est déjà passé dessus ne doit pas être compté une deuxième fois.
// Chaque charge et chaque revenu a donc un état :
//   "inclus"   déjà dans le solde saisi
//   "avenir"   pas encore passé
//   "passe"    passé depuis la saisie du solde (compte encore dans le calcul, jusqu'à la prochaine mise à jour)
//   null       un revenu dont on n'a pas encore dit s'il est arrivé : compté comme à venir, et l'étape reste à compléter

import { creuxDe, etalerComptes, fondDe } from "./repartir-comptes.js";
import { avecDort, changerDort, dansLAn, enAvance, endormir, parMois as partDuMois, tombe, trier } from "./rythme.js";
export const somme = (liste, f = (x) => x) => liste.reduce((t, x) => t + (f(x) || 0), 0);
// Une dépense d'avant le jour où la personne a dit ce qu'elle dépenserait encore (o.avant, voir avantBudget) ne prend rien sur ce budget-là.
export const depense = (enveloppe) => somme((enveloppe.ops || []).filter((o) => !o.avant), (o) => o.montant);

// Ce qui se montre : tout ce qui est noté dans le poste, et le prévu qui va avec. Un budget rempli en cours de mois dit ce qui reste à dépenser : ce qui était déjà parti s'ajoute donc des deux côtés, et le reste ne bouge pas.
// Compté à partir d'un jour (prorata), le budget ne parle que des jours d'après : ce qui est noté d'avant se dit à part (partiAvant), sinon la somme ne ressemble plus à rien.
const dejaParti = (d) => Math.max(0, somme((d.ops || []).filter((o) => o.avant), (o) => o.montant)), aMontrer = (d) => (d.prorata ? 0 : dejaParti(d));
export const partiAvant = (d) => (d.prorata ? dejaParti(d) : 0);
export const depenseVue = (d) => depense(d) + aMontrer(d);
export const prevuVu = (d) => (Number.isFinite(d.mois) && !d.prorata && dejaParti(d) > 0 ? d.mois : (d.budget || 0) + aMontrer(d));

// Chaque dépense notée sait si elle est déjà dans le solde saisi (o.inclus).
export const dejaSorti = (enveloppe) => somme((enveloppe.ops || []).filter((o) => o.inclus && !o.avant), (o) => o.montant);
// Ce qui sortira encore d'une enveloppe, vu depuis le solde saisi. Un dépassement compte en entier.
// Une fois le mois fini, le budget non dépensé ne sortira plus : seul le noté compte.
export const resteASortir = (e, fini = false) => (fini ? depense(e) : Math.max(e.budget || 0, depense(e))) - dejaSorti(e) + somme((e.ops || []).filter((o) => o.avant && !o.inclus), (o) => o.montant);
// Budgets remplis en cours de mois (mois.partiel, le jour où ils l'ont été) : la personne a dit ce qu'elle dépenserait ENCORE. Une dépense plus vieille n'en fait pas partie.
export const avantBudget = (mois, date) => typeof mois.partiel === "string" && !!date && date < mois.partiel;
// Coupe un montant selon des poids, au centime : la somme est toujours juste. Sans poids, à parts égales.
export function repartir(total, poids, pas = 1) {
  const W = somme(poids); if (W === total) return [...poids]; if (!poids.length) return [];
  const brut = poids.map((p) => (W ? (total * p) / W : total / poids.length)), L = brut.map((x) => Math.floor(x / pas) * pas);
  let reste = total - somme(L); for (const i of brut.map((_, i) => i).sort((a, b) => brut[b] - L[b] - (brut[a] - L[a]) || a - b)) if (reste >= pas) { L[i] += pas; reste -= pas; }
  if (reste > 0) L[L.indexOf(Math.max(...L))] += reste; return L;
}
// Un poste payé depuis plusieurs comptes : d.comptes les nomme (d.compte est le premier), d.parts dit le budget de chacun.
// Chaque dépense notée porte le compte qui a payé (o.compte), sinon c'est celui du poste.
export const comptesDe = (d) => (d.comptes?.length > 1 ? d.comptes : [d.compte]);
export const partsDe = (d) => { const L = comptesDe(d), R = L.length > 1 ? repartir(d.budget || 0, L.map((c) => Math.max(0, d.parts?.[c] || 0))) : [d.budget || 0]; return Object.fromEntries(L.map((c, i) => [c, R[i]])); };
// Change les comptes d'un poste sans changer son total : un nouveau compte prend une part moyenne, un compte retiré laisse la sienne aux autres.
export function mettreComptes(d, liste) {
  const { comptes, parts, ...x } = d, L = [...new Set(liste)], P = partsDe(d), n = L.filter((c) => c in P).length, W = somme(L, (c) => P[c]);
  if (L.length < 2) return { ...x, compte: L[0] ?? d.compte };
  const R = repartir(d.budget || 0, L.map((c) => (c in P ? P[c] * n : W))); return { ...x, compte: L[0], comptes: L, parts: Object.fromEntries(L.map((c, i) => [c, R[i]])) };
}
// Un budget dit pour le mois entier (mois, voir mettreMois) ne vaut plus dès que la personne en met un autre.
const sansMois = ({ mois, prorata, ...d }) => d;
export const mettreBudget = (D, v) => { const d = sansMois(D); return comptesDe(d).length < 2 || v === null ? { ...d, budget: v } : { ...d, budget: v, parts: partsDe({ ...d, budget: v }) }; };
export function mettrePart(D, c, v) {
  const d = sansMois(D);
  if (comptesDe(d).length < 2) return { ...d, budget: v };
  const parts = { ...partsDe(d), [c]: v || 0 }; return { ...d, parts, budget: somme(Object.values(parts)) };
}
// Même chose sans toucher au total : les autres comptes prennent la différence. Une part plus grande que le total le fait grandir.
export function partager(D, c, v) {
  const d = sansMois(D), L = comptesDe(d), T = d.budget || 0; if (L.length < 2 || !T) return mettrePart(d, c, v); const x = v || 0, P = partsDe(d), A = L.filter((y) => y !== c), W = A.map((y) => P[y]), R = repartir(Math.max(0, T - x), somme(W) ? W : A.map(() => 0));
  return { ...d, budget: Math.max(T, x), parts: { [c]: x, ...Object.fromEntries(A.map((y, i) => [y, R[i]])) } };
}
// Ce qui reste à dépenser dans un poste, ou depuis un de ses comptes. null : pas encore dit. Même partage que « sorties », plus bas.
const faitDe = (d) => { const F = {}; for (const o of d.ops || []) if (!o.avant) { const c = o.compte ?? d.compte; F[c] = (F[c] || 0) + (o.montant || 0); } return F; };
const restes = (d) => { const L = comptesDe(d), P = partsDe(d), F = faitDe(d), R = repartir(Math.max(0, (d.budget || 0) - depense(d)), L.map((c) => Math.max(0, P[c] - (F[c] || 0)))); return Object.fromEntries(L.map((c, i) => [c, R[i]])); };
export const resteDe = (d, c) => (d.budget === null || d.budget === undefined ? null : c ? restes(d)[c] ?? 0 : Math.max(0, d.budget - depense(d)));
// La personne dit ce qu'elle va encore dépenser : le budget du mois, c'est ce reste plus ce qui est déjà noté. Avec c, seul le reste de ce compte change.
export function mettreReste(D, v, c) {
  if (v === null && !c) return mettreBudget(D, null);
  const d = sansMois(D), L = comptesDe(d), F = faitDe(d), A = restes(d), poids = L.map((x) => A[x]), R = c ? L.map((x) => (x === c ? v || 0 : A[x])) : repartir(v, somme(poids) ? poids : L.map((x) => Math.max(0, d.parts?.[x] || 0))), budget = Math.max(0, depense(d) + somme(R));
  return L.length < 2 ? { ...d, budget } : { ...d, budget, parts: Object.fromEntries(L.map((x, i) => [x, Math.max(0, (F[x] || 0) + R[i])])) };
}
// --- le budget du mois entier ---
// Dans un mois rempli en cours de route, « budget » ne garde que ce qui restait à dépenser, à part de ce qui était déjà parti (o.avant). Mais on dit « 500 € de courses par mois », et c'est ce qui se lit : 310 € dépensés sur 500 €.
//   mois : ce budget du mois entier. Il suit les dépenses retrouvées plus tard (suivreBudgets), et le mois d'après le reprend.
//   prorata : le jour où il a été dit sans que rien ne montre ce qui était déjà parti : budget est alors la part des jours qui restent.
const avantDe = (d) => { const F = {}; for (const o of d.ops || []) if (o.avant) { const c = o.compte ?? d.compte; F[c] = (F[c] || 0) + (o.montant || 0); } return F; };
/** La part de chaque compte dans ce qui se montre : elles font ensemble prevuVu(d). */
export function partsVues(d) { const L = comptesDe(d), P = partsDe(d), A = d.prorata ? {} : avantDe(d), W = L.map((c) => Math.max(0, P[c] + (A[c] || 0))), R = repartir(prevuVu(d), W); return Object.fromEntries(L.map((c, i) => [c, R[i]])); }
// T : ce que chaque compte prend du mois entier, dans l'ordre de comptesDe.
function poserMois(D, T) {
  const d = sansMois(D), L = comptesDe(d), A = avantDe(d), mois = somme(T), budget = Math.max(0, mois - dejaParti(d));
  return { ...d, budget, mois, ...(L.length < 2 ? {} : { parts: Object.fromEntries(repartir(budget, L.map((c, i) => Math.max(0, T[i] - (A[c] || 0)))).map((x, i) => [L[i], x])) }) };
}
export const mettreMois = (d, v) => (v === null ? mettreBudget(d, null) : poserMois(d, repartir(v, comptesDe(d).map((c) => partsVues(d)[c]))));
/** La part d'un seul compte change, et le total avec. */
export const mettrePartMois = (d, c, v) => (comptesDe(d).length < 2 ? mettreMois(d, v) : poserMois(d, comptesDe(d).map((k) => (k === c ? v || 0 : partsVues(d)[k]))));
/** Ce poste se lit-il au mois entier, avec des dépenses à part ? Alors un nouveau montant se dit aussi au mois entier. */
/** Compté à partir d'un jour du mois : { jour, part } sinon null. « 43 € à partir du 18, sur 100 € par mois ». */
export const compteDepuis = (d) => (d.prorata && Number.isFinite(d.mois) && d.mois > (d.budget || 0) ? { jour: +d.prorata.slice(8), part: d.budget || 0, mois: d.mois } : null);
export const luAuMois = (d) => prevuVu(d) !== (d.budget || 0) || (Number.isFinite(d.mois) && !d.prorata);
export const poserBudget = (d, v) => (luAuMois(d) ? mettreMois(d, v) : mettreBudget(d, v));
/** La part d'un compte change, les autres prennent la différence : le total ne bouge que si elle le dépasse. */
export function partagerMois(d, c, v) { const P = partsVues(d), L = comptesDe(d), T = prevuVu(d); if (L.length < 2 || !T) return mettrePartMois(d, c, v); const x = v || 0, A = L.filter((k) => k !== c), W = A.map((k) => P[k]), R = repartir(Math.max(0, T - x), somme(W) ? W : A.map(() => 0)); return poserMois(d, L.map((k) => (k === c ? x : R[A.indexOf(k)]))); }
/** Le budget dit pour un mois entier, celui que la personne a en tête : 400, même quand le mois n'en compte que la fin. */
export const auMois = (d) => compteDepuis(d)?.mois ?? prevuVu(d);
/** « Avant le 18, j'avais déjà dépensé 120 € » : le budget se compte alors sur le mois entier, sans rien deviner. montant : tout ce qui était parti, ce qui est déjà noté compris. */
export function direAvant(mois, d, montant, neuf) {
  if (!compteDepuis(d)) return d; const jour = +d.prorata.slice(8), plus = Math.max(0, (montant || 0) - dejaParti(d)), date = `${mois.cle}-${String(Math.max(1, jour - 1)).padStart(2, "0")}`;
  return mettreMois({ ...d, ops: [...(d.ops || []), ...(plus ? [{ id: neuf, montant: plus, date, note: `Avant le ${jour}`, avant: true, inclus: true }] : [])] }, d.mois);
}
/** Un budget dit « par mois », posé dans ce mois-ci. Mois rempli dès le début, ou poste repris du mois d'avant : tel quel. En cours de route : moins ce qu'un relevé montre déjà parti, sinon la part des jours comptés, toujours depuis le même jour. */
export function budgetDuMois(mois, d, v, jour = new Date()) {
  if (v === null || mois.cle !== cleMois(jour) || !(entame(mois, jour) || typeof mois.partiel === "string")) return mettreBudget(d, v);
  if (!mois.partiel && d.budget > 0 && !d.prorata && !d.ops?.length && (mois.etapes?.depenses || mois.reprise)) return mettreBudget(d, v); // validé au début du mois, ou repris du mois d'avant : le chiffre qu'il remplace comptait déjà en entier
  // Un relevé dit ce qui est parti. Une dépense notée à la main pour un jour d'avant, non : il peut y en avoir d'autres.
  if (mois.releves?.length || mois.depenses.some((x) => x.ops?.some((o) => o.sig))) return mettreMois(d, v); if (!d.prorata && Number.isFinite(d.mois)) return mettreMois(d, v); // elle a dit elle-même ce qui était parti
  if (typeof mois.partiel === "string" && d.budget > 0 && !d.prorata && !Number.isFinite(d.mois)) return mettreBudget(d, v); // écrit à la main en cours de mois : 350 à la place de 320, c'est 30 de plus à dépenser, jamais moins
  const debut = d.prorata || (typeof mois.partiel === "string" && mois.partiel.slice(0, 7) === mois.cle ? mois.partiel : dateIso(jour)), n = +finDuMois(mois.cle).slice(8), part = Math.round((v * (n + 1 - +debut.slice(8))) / n / 100) * 100;
  return { ...mettreBudget(d, part), mois: v, prorata: debut }; // toujours le même jour de départ : ce qui a été noté depuis en fait partie
}
/** Une dépense retrouvée après coup ne s'ajoute pas au budget du mois : elle en fait partie. Rend le même mois si rien ne bouge. */
export function suivreBudgets(mois) {
  let bouge = false; const depenses = mois.depenses.map((d) => {
    if (!Number.isFinite(d.mois)) return d; if (d.prorata && !(d.ops || []).some((o) => o.sig && (o.avant || (o.date && o.date < d.prorata)))) return d; // un relevé dit enfin ce qui était parti
    if (!d.prorata && d.budget === Math.max(0, d.mois - dejaParti(d))) return d; bouge = true; return mettreMois(d, d.mois);
  });
  return bouge ? { ...mois, depenses } : mois;
}
/** Les budgets d'une fin de mois ne disent rien du mois d'après, sauf ceux qui ont été dits pour un mois entier. */
export const finDeMoisSeule = (m) => !!m?.partiel && m.depenses.some((d) => !d.unefois && d.budget > 0 && !Number.isFinite(d.mois) && d.entier !== d.budget);
// Changer les comptes d'un poste en cours de mois : c'est le reste qui se partage, pas ce qui est déjà payé.
export function partagerReste(d, liste) {
  const z = mettreComptes(d, liste); if (comptesDe(z).length < 2 || !d.ops?.length || d.budget === null) return z;
  const P = partsDe(mettreComptes({ ...d, budget: resteDe(d), parts: restes(d), ops: [] }, liste)), F = faitDe(d); return { ...z, parts: Object.fromEntries(comptesDe(z).map((c) => [c, Math.max(0, (F[c] || 0) + P[c])])) };
}
// Le poste gagne un compte sans que les parts des autres bougent.
export const ajouterCompte = (d, c) => { const L = comptesDe(d); return L.includes(c) ? d : { ...d, compte: L[0], comptes: [...L, c], parts: { ...partsDe(d), [c]: 0 } }; };
// Ce qui sortira encore du poste, compte par compte. Le reste du poste entier va aux comptes qui n'ont pas utilisé leur part, selon ce qui leur manque.
function sorties(d, fini, ou) {
  const R = {}, P = partsDe(d), noter = (c, x) => { R[c] = (R[c] || 0) + x; }, fait = {};
  for (const o of d.ops || []) { const c = ou(o.compte ?? d.compte); if (!o.avant) fait[c] = (fait[c] || 0) + (o.montant || 0); if (!o.inclus) noter(c, o.montant || 0); }
  if (fini) return R;
  const parts = {}; for (const c in P) parts[ou(c)] = (parts[ou(c)] || 0) + P[c];
  const L = Object.keys(parts), reste = Math.max(0, (d.budget || 0) - depense(d)); repartir(reste, L.map((c) => Math.max(0, parts[c] - (fait[c] || 0)))).forEach((x, i) => noter(L[i], x));
  return R;
}
export const inclure = (d, si = () => true) => ({ ...d, ops: (d.ops || []).map((o) => (!o.inclus && !plusTard(o) && si(o) ? { ...o, inclus: true } : o)) });
// --- une dépense à venir --- « prélevée le 5 » : elle compte tout de suite dans sa catégorie et dans la fin de mois, mais elle ne quitte le compte que ce jour-là.
/** Cette dépense est-elle datée de plus tard ? jour : AAAA-MM-JJ, aujourd'hui. */
export const plusTard = (o, jour = dateIso(new Date())) => !o.inclus && !o.avant && o.montant > 0 && typeof o.date === "string" && o.date > jour;
/** Le mois vu jour après jour : chaque dépense à venir y est une charge de son jour (op : sa catégorie). Les totaux ne bougent pas, compte par compte non plus. Sans dépense à venir, le même mois. */
export function programmer(mois, jour = new Date()) {
  const j = dateIso(jour), C = []; if (!mois.depenses?.some((d) => d.ops?.some((o) => plusTard(o, j)))) return mois;
  const depenses = mois.depenses.map((D) => {
    const F = (D.ops || []).filter((o) => plusTard(o, j)); if (!F.length) return D; for (const o of F) C.push({ id: o.id, nom: o.note || D.nom, icone: D.icone, montant: o.montant, jour: +o.date.slice(8), compte: o.compte ?? D.compte, etat: "avenir", unefois: true, op: D.id });
    const d = { ...sansMois(D), ops: D.ops.filter((o) => !F.includes(o)) }, L = comptesDe(d), R = restes(D), fait = faitDe(d); return { ...d, budget: depense(d) + somme(Object.values(R)), ...(L.length < 2 ? {} : { parts: Object.fromEntries(L.map((c) => [c, Math.max(0, (fait[c] || 0) + R[c])])) }) };
  });
  return { ...mois, depenses, charges: [...mois.charges, ...C] };
}

// Un solde relu sur la banque, dans un mois pas encore généré : tout ce qui était déjà noté sur ce compte est dedans.
export function dejaDedans(m, compte, jour) {
  const lui = (c) => c === compte || !m.comptes.some((y) => y.id === c), dedans = (x) => (lui(x.compte) && x.etat === "passe" ? { ...x, etat: "inclus" } : x);
  return { ...m, charges: m.charges.map(dedans), revenus: m.revenus.map(dedans), depenses: m.depenses.map((d) => inclure(d, (o) => lui(o.compte ?? d.compte))), versements: (m.versements || []).map((v) => (lui(v.compte) && !v.inclus && (!v.date || v.date <= jour) ? { ...v, inclus: true } : v)) };
}

// Une dépense notée après coup : payée avant le jour où le solde a été recopié, elle est déjà dedans (true). Après, non (false).
// Le même jour, rien ne permet de le savoir : null, et l'appli le demande. Le solde de fin d'un mois fini contient aussi son dernier jour ; ce jour-là, la journée n'est pas finie, donc on demande encore.
const cloture = (c, mois) => !!c?.soldeLe && c.soldeLe >= finDuMois(mois.cle) && dateIso(new Date()) > c.soldeLe;
// Le solde du dernier jour dit la vérité : ce qui n'était pas passé ce jour-là ne compte plus dans ce mois. Une charge reportée au mois d'après (reporte) non plus.
export const soldeDeFin = (mois, x) => cloture(mois.comptes.find((c) => c.id === x.compte) || mois.comptes[0], mois);
// Un mois fini, et un relevé qui va plus loin que la date de la ligne sans la montrer : la banque ne l'a jamais vue passer, le solde de ce relevé est déjà le bon.
const jamaisVue = (mois, x) => { const c = mois.comptes.find((y) => y.id === x.compte) || mois.comptes[0]; return (mois.releves || []).some((r) => r.au && (r.compte ?? mois.comptes[0]?.id) === c?.id && c.soldeLe >= r.au && +r.au.slice(8) >= Math.min(jourReel(mois.cle, x.jour || 31), +finDuMois(mois.cle).slice(8) - (x.jour ? 0 : 3))); };
/** Cette ligne compte-t-elle dans ce mois-là ? La même réponse pour « Mon mois », « Mes chiffres » et « Ton année à bord ». */
export const compteIci = (mois, x, fini) => !x.reporte && (!fini || estPassee(x) || !(soldeDeFin(mois, x) || jamaisVue(mois, x)));
export function dejaDansSolde(mois, compte, date) {
  const c = mois.comptes.find((x) => x.id === compte) || mois.comptes[0]; if (!c?.soldeLe || !Number.isFinite(c.solde) || !date) return false;
  return date < c.soldeLe || (date === c.soldeLe && (cloture(c, mois) ? true : null));
}
// Le mois n'est pas encore généré et un solde date d'un autre jour : ce qui est arrivé ou parti depuis n'y est pas. Rend le plus vieux jour, ou null.
export const soldeVieux = (mois, jour) => (mois.genere || mois.apres || mois.cle !== jour.slice(0, 7) ? null : mois.comptes.filter((c) => Number.isFinite(c.solde) && c.soldeLe && c.soldeLe < jour).map((c) => c.soldeLe).sort()[0] ?? null);

/** Le « Revenu » global tapé sur la page d'accueil (essai) s'efface dès que son détail est donné : un salaire, une aide. Une petite aide seule ne remplace pas une paye : il faut au moins la moitié de la somme. */
export const detailler = (R) => { const g = R.find((x) => x.essai && x.nom === "Revenu"); return g && 2 * somme(R.filter((x) => x !== g && !x.unefois), (x) => x.montant) >= g.montant ? R.filter((x) => x !== g) : R; };
export const estPassee = (x) => x.etat === "inclus" || x.etat === "passe";
// Une charge ou un revenu dit passé : le solde noté le contient-il déjà ? true, false, ou null quand rien ne permet de le savoir (on le demande, sinon l'argent serait compté deux fois).
//   Avant de générer, le solde vient d'être recopié : oui. Pas recopié depuis : la ligne était « pas encore passée », donc non. Recopié depuis : non si sa date est plus tard que le solde, sinon on ne sait pas.
//   neuve : une ligne qu'on ajoute maintenant. Rien n'a jamais dit si elle était dans le solde : sa date tranche, et le même jour ou sans date on demande.
export function dejaComptee(mois, x, { neuve = false, aujourdhui = dateIso(new Date()) } = {}) {
  if (!mois.genere || x.dedans) return true; const c = mois.comptes.find((y) => y.id === x.compte) || mois.comptes[0], jour = c?.soldeLe?.slice(0, 7) === mois.cle ? +c.soldeLe.slice(8) : 0;
  if (cloture(c, mois)) return true; if (mois.apres && !c?.soldeLe) return false; // rempli après coup, à partir du solde du début du mois
  // Solde noté aujourd’hui, ou après la date de la ligne : elle a pu être oubliée au remplissage. On demande, sinon la dire passée ne changerait rien au chiffre.
  if (!neuve && !(c?.relu || (c?.soldeLe && c.soldeLe > dateIso(new Date(mois.genere))))) return c?.soldeLe === aujourdhui || (x.jour && x.jour < jour) ? null : false;
  if (!x.jour || !jour || x.jour === jour) return null; return x.jour > jour ? false : neuve ? true : null;
}
const dateIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Dire qu'une ligne est passée, ou pas encore. Avant de générer, le solde vient d'être recopié : elle est dedans.
// Après, elle est passée depuis ce solde, sauf si elle y était déjà avant un faux geste (dedans), ou si la personne dit que son solde la compte (solde : true ou false, sa réponse).
export function marquer(mois, x, passee, solde) {
  const { dedans, main, auto, ...r } = x; if (!passee) for (const k of ["avance", "retour", "total", "plein"]) delete r[k]; // plus payée : plus d’avance
  if (passee) return { ...r, etat: estPassee(x) && solde === undefined ? x.etat : (solde ?? (!mois.genere || dedans)) ? "inclus" : "passe" };
  return { ...r, etat: "avenir", ...(mois.genere && (dedans || x.etat === "inclus") ? { dedans: true } : {}), ...(dateDit(mois, x) ? { main: true } : {}) };
}
// Le jour où un prélèvement part vraiment : le samedi et le dimanche, la banque attend le lundi. Le 31 d'un mois de 30 jours, c'est le 30.
/** Un prélèvement daté du week-end passe le lundi : on le dit, sinon il a l'air oublié. */
export const passeLundi = (mois, x, jour = new Date()) => { const j = x.jour ? jourReel(mois.cle, x.jour) : 0, ici = cleMois(jour); return j && j !== jourIci(mois.cle, x.jour) && (mois.cle > ici || (mois.cle === ici && j >= jour.getDate())) ? `week-end, passe lundi${new Date(+mois.cle.slice(0, 4), +mois.cle.slice(5) - 1, j).getDay() === 1 ? ` ${j}` : ""}` : ""; };
/** Le jour écrit dans ce mois-là : « le 31 » en septembre, c'est le 30. */
export const jourIci = (cle, jour) => (jour ? Math.min(jour, +finDuMois(cle).slice(8)) : jour);
export const jourReel = (cle, jour) => { const [a, m] = cle.split("-").map(Number), n = new Date(a, m, 0).getDate(), j = Math.min(jour, n), d = new Date(a, m - 1, j).getDay(); return Math.min(n, j + (d === 6 ? 2 : d === 0 ? 1 : 0)); };
// Ce que la date dit toute seule d'une charge du mois en cours : "inclus" (partie avant que le solde soit noté, il en tient déjà compte), "passe" (partie depuis), ou "" (pas encore, ou on ne sait pas).
//   Sans jour, une charge fixe part presque toujours avant le 15 : un mois rempli à partir de là la compte comme payée. Seulement au remplissage, jamais après (dates).
//   fini : on regarde le mois comme à son dernier soir passé.
export function dateDit(mois, x, jour = new Date(), fini = false) {
  const c = mois.comptes.find((y) => y.id === x.compte) || mois.comptes[0]; if (mois.apres || mois.cle !== cleMois(jour) || !Number.isFinite(c?.solde)) return "";
  const le = c.soldeLe || dateIso(mois.genere ? new Date(mois.genere) : jour), k = le.slice(0, 7) === mois.cle ? +le.slice(8) : 0;
  if (!x.jour) return !mois.dates && k >= 15 ? "inclus" : ""; const j = jourReel(mois.cle, x.jour); return j < k ? "inclus" : mois.genere && j < jour.getDate() + (fini ? 1 : 0) ? "passe" : "";
}
/** Un mois préparé d'avance part des soldes notés ce jour-là. Si le mois d'avant a reçu depuis un solde plus récent, lu dans la banque, c'est lui qui compte : p, le mois d'avant. Rend m tel quel quand rien ne change.
 *  Un solde touché par un virement noté, ou qui contient peut-être déjà une paye cochée ici, reste comme il est : mieux vaut un solde ancien qu'une paye comptée deux fois. */
export function suivreSoldes(m, p) {
  if (!m || !p) return m; const un = `${m.cle}-01`, premier = m.comptes[0]?.id, lus = m.comptes.map((c) => {
    const q = p.comptes.find((y) => y.id === c.id); if (!q?.relu || !q.soldeLe || !Number.isFinite(q.solde) || !Number.isFinite(c.solde) || c.relu || !c.soldeLe || c.soldeLe >= un || q.soldeLe <= c.soldeLe) return c;
    if ((m.virementsFaits || []).some((v) => !v.inclus && [v.de, v.vers].includes(c.id)) || m.revenus.some((r) => r.etat === "passe" && r.montant > 0 && (r.compte ?? premier) === c.id && r.montant <= q.solde && q.soldeLe >= `${p.cle}-25`)) return c;
    const depuis = somme(p.depenses.flatMap((d) => (d.ops || []).filter((o) => !o.inclus && o.date > q.soldeLe && (o.compte ?? d.compte) === c.id)), (o) => o.montant); return { ...c, solde: q.solde - depuis, soldeLe: q.soldeLe };
  });
  return lus.some((c, i) => c !== m.comptes[i]) ? { ...m, comptes: lus } : m;
}
// Le mois, chaque charge rangée d'après sa date. main : la personne a dit « pas encore », on la croit. auto : c'est la date qui l'a dit, elle peut encore se dédire.
//   corrige : les charges qu'un mois déjà généré comptait encore à venir, dans une version qui ne regardait pas la date. L'écran le dit une fois.
export function dater(mois, jour = new Date(), fini = false) {
  const L = [], charges = mois.charges.map((x) => {
    if (x.main || x.reporte || !(x.montant > 0)) return x; const d = dateDit(mois, x, jour, fini);
    if (d && !estPassee(x)) { const { dedans, ...r } = x; if (d === "inclus") L.push(x.id); return { ...r, etat: dedans ? "inclus" : d, auto: true }; }
    if (!d && x.auto && estPassee(x) && (x.jour || !mois.genere) && mois.cle === cleMois(jour)) { const { auto, ...r } = x; return { ...r, etat: "avenir" }; } return x;
  });
  // Un revenu daté de plus tard n'est pas arrivé : rien à confirmer.
  const cle = cleMois(jour), revenus = mois.revenus.map((r) => (!r.etat && !mois.apres && r.montant > 0 && r.jour && (mois.cle > cle || (mois.cle === cle && r.jour > jour.getDate())) ? { ...r, etat: "avenir" } : r));
  const pose = !!mois.genere && !mois.dates && mois.cle === cle; if (!pose && charges.every((x, i) => x === mois.charges[i]) && revenus.every((x, i) => x === mois.revenus[i])) return mois;
  return { ...mois, charges, revenus, ...(pose ? { dates: 1, ...(L.length ? { corrige: L } : {}) } : {}) };
}
// Un revenu qui tombe en plusieurs fois : ce qui est reçu quitte le prévu, et grossit une ligne « reçu » à part. Le total du mois ne bouge pas tant que le prévu n'est pas dépassé.
//   prevu : le montant d'un mois entier, repris le mois d'après. partDe : la ligne dont elle vient.
export function recevoirPartie(mois, id, montant, neuf, etat = mois.genere ? "passe" : "inclus") {
  const r = mois.revenus.find((x) => x.id === id); if (!r || estPassee(r) || !(montant > 0)) return mois; const prevu = r.prevu ?? r.montant ?? 0, reste = (r.montant || 0) - montant;
  const L = mois.revenus.filter((x) => x.partDe === id), la = L.find((x) => x.etat === etat); if (reste <= 0 && !L.length) return { ...mois, revenus: mois.revenus.map((x) => (x === r ? { ...marquer(mois, x, true), etat, montant, ...(montant === prevu ? {} : { prevu }) } : x)) };
  const { dedans, suite, unefois, jour, ...y } = r, part = la ? { ...la, montant: la.montant + montant } : { ...y, id: neuf, nom: `${r.nom} (reçu)`.slice(0, 40), montant, etat, partDe: id }; delete part.prevu;
  const R = mois.revenus.map((x) => (x === la ? part : x === r ? { ...x, montant: Math.max(0, reste), prevu, ...(reste <= 0 ? { etat } : {}) } : x)); return { ...mois, revenus: la ? R : R.flatMap((x) => (x.id === id ? [x, part] : [x])) };
}

// Un revenu pris sur l'épargne : marqué (repris), ou reconnu à son nom quand la personne l'a écrit elle-même (« Repris de mon livret »). Des intérêts de livret restent un vrai revenu.
export const estRepris = (r) => !!r.repris || /\b(repris|reprise|pris|pioche|retrait|retire|sorti|depuis|vir|virement)\b.*\b(livrets?|epargne(?! salariale)|ldds?|lep|pel|cel|assurance vie)\b/.test(nomPlat(r.nom));
// Options : fini (mois terminé), personnes (pour reconnaître le compte commun), partage ("revenus" ou "moitie").
//   dca : { montant, par: { compte: centimes } }, le DCA dont le montant est validé. Il est gelé, comme une épargne gelée ; par : ce qui reste à verser depuis un compte connu.
//   regle : celle de repartir-comptes.js. Ses virements remplacent alors ceux qui évitent seulement le découvert, tant que la personne ne les a pas faits et gelés (mois.virementsGeles).
//   fixes : ses virements de chaque mois pas encore faits (virementsFixes). Le calcul les prend pour faits : ce qu'il propose vient en plus, jamais à la place.
export function bilan(mois, { fini = false, personnes = [], partage = "revenus", dca = null, regle = null, fixes = [], jour = new Date() } = {}) {
  const { comptes = [], depenses = [], versements = [] } = mois, [charges, revenus] = [mois.charges || [], mois.revenus || []].map((L) => L.filter((x) => compteIci(mois, x, fini)));
  const soldes = somme(comptes, (c) => c.solde);
  const aRecevoir = somme(revenus.filter((r) => r.etat !== "inclus"), (r) => r.montant);
  const chargesAVenir = somme(charges.filter((c) => c.etat !== "inclus"), (c) => c.montant);
  const depensesAVenir = somme(depenses, (d) => resteASortir(d, fini));
  // Un versement coché quitte le compte. Après une mise à jour des soldes, il n'y est déjà plus.
  // Un revenu repris vient de l'épargne elle-même : il remplit le compte, sans gonfler l'épargne conseillée ni ce que le mois dégage.
  const repris = somme(revenus.filter(estRepris), (r) => r.montant), rentre = somme(revenus, (r) => r.montant) - repris;
  // Ce qu'un mois comme celui-ci coûte, sans ce qui n'arrive qu'une fois. Quand il rentre moins de la moitié de ce coût, c'est un mois creux : ce qui reste est une réserve.
  // On garde alors de quoi passer un autre mois pareil avant de conseiller une épargne.
  const coute = somme(charges.filter((c) => !c.unefois), partDuMois) + somme(depenses.filter((d) => !d.unefois), (d) => d.budget || depense(d)), creux = rentre <= 0 || rentre * 2 < coute, garde = creux ? Math.max(0, coute - rentre) : 0;
  const sorti = somme(versements.filter((v) => v.inclus), (v) => v.montant), aSortir = somme(versements.filter((v) => !v.inclus), (v) => v.montant);
  const fin = soldes + aRecevoir - chargesAVenir - depensesAVenir;
  const matelas = mois.matelas ?? 0;
  const communs = new Set(personnes.filter((p) => p.commun).map((p) => p.id));
  // Une ligne sans compte connu va sur le premier : la somme des comptes égale toujours le reste.
  const connus = new Set(comptes.map((c) => c.id)), ou = (c) => (connus.has(c) ? c : comptes[0]?.id), S = depenses.map((d) => sorties(d, fini, ou));
  const parCompte = comptes.map((c) => ({
    id: c.id, nom: c.nom, personne: c.personne, commun: communs.has(c.personne),
    revenus: somme(revenus.filter((r) => !estRepris(r) && ou(r.compte) === c.id), (r) => r.montant),
    fin: (c.solde || 0)
      + somme(revenus.filter((r) => ou(r.compte) === c.id && r.etat !== "inclus"), (r) => r.montant)
      - somme(charges.filter((x) => ou(x.compte) === c.id && x.etat !== "inclus"), (x) => x.montant)
      - somme(S, (x) => x[c.id]),
  }));
  // Conseil du mois entier : il ne bouge pas quand on coche, ni quand on met ses soldes à jour.
  const conseil = Math.max(0, Math.floor((fin + sorti - matelas - repris - garde) / 100) * 100), dejaPlace = sorti + aSortir;
  // Une épargne gelée remplace le conseil et sort tout de suite du reste. Ce qui est vraiment mis de côté s'en déduit.
  const gel = Math.max(mois.gel > 0 ? mois.gel : 0, dca?.montant || 0), gelReste = Math.max(0, gel - dejaPlace), possible = gel || conseil, finApres = fin - aSortir - gelReste, gelManque = gelReste ? Math.max(0, -finApres) : 0;
  // Réduire le gel rend d'abord son matelas à la personne. Si c'est impossible (sansMatelas), l'écran le dit.
  const reduit = (manque) => (manque && gel - manque > dejaPlace ? euros(gel - manque) : 0), gelTrou = gelReste ? Math.max(0, matelas - finApres) : 0, gelPossible = reduit(gelTrou) || reduit(gelManque);
  // Dans ce conseil, ce que le mois dégage vraiment. Le reste était déjà sur les comptes : on ne peut pas le remettre chaque mois.
  const degage = somme(revenus, (r) => r.montant) - repris - somme(charges, (c) => c.montant) - somme(depenses, (d) => (fini ? depense(d) : Math.max(d.budget || 0, depense(d))));
  const parMois = Math.min(possible, Math.max(0, Math.floor(degage / 100) * 100));
  const resteBudgets = fini ? 0 : somme(depenses, (d) => Math.max(0, (d.budget || 0) - depense(d))), faits = mois.virementsFaits || [];
  const parDca = Object.entries(gelReste && dca?.par ? dca.par : {}).filter(([c, x]) => connus.has(c) && x > 0).map(([compte, montant]) => ({ compte, montant })), partis = [...versements.filter((v) => !v.inclus && connus.has(v.compte)), ...(somme(parDca, (v) => v.montant) <= gelReste ? parDca : [])];
  const F = fini || mois.virementsGeles ? [] : tenables(fixes, parCompte), bouge = (id) => somme(F, (v) => (v.vers === id ? v.montant : 0) - (v.de === id ? v.montant : 0)), avecFixes = F.length ? parCompte.map((c) => ({ ...c, fin: c.fin + bouge(c.id) })) : parCompte;
  // Chacun verse sur le compte commun chaque mois : ce qui y reste n'est pas à renvoyer. Sinon, et sans choix de la personne, le surplus va au quotidien.
  const rend = regle && (regle.garder ?? [...F, ...faits.filter((v) => v.tous)].some((v) => regle.charges.includes(v.vers) && !regle.charges.includes(v.de))), nJ = mois.cle === cleMois(jour) ? joursRestants(mois.cle, jour) : 0;
  const X = regle && !fini ? programmer(mois, jour) : mois, SX = X === mois ? S : X.depenses.map((d) => sorties(d, fini, ou));
  const R = regle && !fini && comptes.every((c) => Number.isFinite(c.solde)) ? etalerComptes(parCompte.map((c) => {
    const la = c.fin + somme(SX, (x) => x[c.id]), attendu = (L) => L.filter((x) => !estPassee(x) && ou(x.compte) === c.id && x.montant > 0), rentre = attendu(revenus), sortent = attendu(X.charges).map((x) => ({ montant: x.montant, jour: x.jour ? jourReel(mois.cle, x.jour) : 0 })), j0 = mois.cle === cleMois(jour) ? jour.getDate() - 1 : 0, { bas, avant } = creuxDe(la, rentre, sortent, j0), dx = bouge(c.id), aVenir = somme(X.depenses, (d) => somme([...new Set(comptesDe(d))].filter((y) => ou(y) === c.id), (y) => resteDe(d, y) || 0));
    return { id: c.id, personne: c.personne, part: somme(sortent, (x) => x.montant), la: la + dx, bas: dx < 0 ? Math.max(bas + dx, Math.min(bas, la + dx)) : bas + dx, avant, ...(nJ >= 3 ? { fond: fondDe(c.fin + aVenir, rentre, sortent, aVenir, jour.getDate(), nJ) + dx } : {}), dates: rentre.filter((x) => x.jour > j0).map((x) => x.jour), creux: (d) => creuxDe(la, rentre, sortent, j0, d).bas + dx, sort: la - c.fin + somme(partis.filter((v) => v.compte === c.id), (v) => v.montant) };
  }), { ...regle, garder: rend }) : null; if (R) R.garder = rend;
  const proposes = R?.ok && !mois.virementsGeles ? R.etapes : virements(avecFixes, partage, faits), cote = mettreDeCote(parCompte, [...F, ...proposes], aSortir + gelReste - somme(partis, (v) => v.montant), partis);
  for (const c of parCompte) c.apres = c.fin - cote[c.id];
  return {
    soldes, aRecevoir, chargesAVenir, depensesAVenir, fin, matelas, parCompte,
    revenus: somme(revenus, (r) => r.montant),
    charges: somme(charges, (c) => c.montant),
    budgets: somme(depenses, prevuVu),            // ce qui se montre : voir depenseVue
    depense: somme(depenses, depenseVue),
    resteBudgets,
    sansDepenser: finApres + resteBudgets,        // ce qu'il resterait sans plus rien dépenser
    virements: proposes, fixes: F,
    repartis: R,                                  // la règle des virements, calculée : { ok, manque, etapes, garder }, ou null
    partageUtile: proposes.length > 0 && !(R?.ok && !mois.virementsGeles) && JSON.stringify(virements(avecFixes, "revenus", faits)) !== JSON.stringify(virements(avecFixes, "moitie", faits)),
    epargne: possible, conseil,                   // la somme gelée, sinon celle conseillée pour le mois, matelas gardé
    gel, gelReste, gelManque, gelPossible, sansMatelas: !!gelPossible && !reduit(gelTrou),
    gelDca: !!dca?.montant && dca.montant >= (mois.gel || 0), // c'est le montant du DCA qui est gelé
    repris, rentre, coute, garde, creux,          // creux : rien ou presque ne rentre ce mois-ci
    parMois, dejaLa: possible - parMois,
    dejaPlace, aSortir, resteAPlacer: Math.max(0, possible - dejaPlace),
    finApres,                                     // ce qu'il restera vraiment, versements cochés compris
  };
}

// L'argent mis de côté sort du compte noté (v.compte). Sans compte noté, ou gelé, il sort du plus rempli, une fois couverts les comptes à découvert.
function mettreDeCote(parCompte, liste, total, partis = []) {
  const R = Object.fromEntries(parCompte.map((c) => [c.id, c.fin])), P = Object.fromEntries(parCompte.map((c) => [c.id, 0])); for (const v of liste) { R[v.de] -= v.montant; R[v.vers] += v.montant; }
  for (const v of partis) R[v.compte] -= v.montant;
  const L = Object.keys(R).sort((x, y) => R[y] - R[x]); for (const c of L) { const x = Math.min(total, Math.max(0, R[c])); P[c] = x; total -= x; }
  if (L.length) P[L[0]] += total; for (const v of partis) P[v.compte] += v.montant; return P;
}
/** Les virements « tous les mois » pas encore faits ce mois-ci : [{ id, de, vers, montant, cle, jour }]. Le dernier noté compte, jusqu'à trois mois en arrière, ou celui annoncé d'avance (fixesNeufs). Un virement du même sens déjà noté ce mois-ci, d'au moins la moitié, c'est lui. */
export function virementsFixes(tous, m, reel = cleMois()) {
  if (m.cle !== reel || !m.genere || m.comptes.length < 2) return []; const ici = new Set(m.comptes.map((c) => c.id)), cote = (v) => `${v.de}|${v.vers}`, faits = m.virementsFaits || [], vus = new Set(faits.filter((v) => v.tous).map(cote)), L = [];
  for (let k = m.cle, n = 0; n < 4; n++, k = decaler(k, -1)) for (const v of [...(tous[k]?.fixesNeufs || []), ...(n ? tous[k]?.virementsFaits || [] : [])].reverse()) { const x = cote(v); if (!v.tous || vus.has(x) || !ici.has(v.de) || !ici.has(v.vers)) continue; vus.add(x); if (somme(faits.filter((y) => cote(y) === x), (y) => y.montant) * 2 < v.montant) L.push({ id: v.id, de: v.de, vers: v.vers, montant: v.montant, cle: k, ...(v.jour ? { jour: v.jour } : {}) }); }
  return L.sort((x, y) => (x.jour || 99) - (y.jour || 99));
}
// Un virement fixe que son compte ne peut pas donner ce mois-ci sans finir à découvert ne compte que pour ce qu'il peut donner. prevu : son montant habituel.
function tenables(fixes, parCompte) { const R = Object.fromEntries(parCompte.map((c) => [c.id, c.fin])); return fixes.map((v) => { const x = Math.min(v.montant, Math.max(0, euros(R[v.de]))); R[v.de] -= x; R[v.vers] += x; return { ...v, montant: x, prevu: v.montant }; }); }
// Virements entre comptes pour qu'aucun ne finisse le mois sous zéro, à l'euro et en peu de gestes.
// Chacun couvre d'abord ses propres comptes. Ce qui manque encore est partagé entre ceux qui ont de quoi, selon leurs revenus
// ou à parts égales, et le compte commun ne donne qu'en dernier. Si tout ne suffit pas, on ne propose rien : vider les comptes n'aiderait pas.
const euros = (c) => Math.floor(c / 100) * 100, manque = (c) => Math.ceil(-c.fin / 100) * 100;
export function virements(parCompte, partage = "revenus", faits = []) {
  const C = parCompte.map((c) => ({ ...c, qui: c.personne ?? c.id })), liste = [];
  if (somme(C, (c) => c.fin) < 0) return liste;
  const prendre = (de, vers, montant) => { de.fin -= montant; vers.fin += montant; const v = liste.find((x) => x.de === de.id && x.vers === vers.id); if (v) v.montant += montant; else liste.push({ de: de.id, vers: vers.id, montant }); return montant; };
  const plein = (L) => L.filter((c) => c.fin > 0).sort((a, b) => b.fin - a.fin), creux = (L) => L.filter((c) => c.fin < 0).sort((a, b) => a.fin - b.fin);
  const couvrir = (donnent, recoivent, max = Infinity) => { for (const m of creux(recoivent)) for (const p of plein(donnent)) { const x = Math.min(euros(p.fin), max, m.fin < 0 ? manque(m) : 0); if (x > 0) max -= prendre(p, m, x); } };
  const foyers = [...new Set(C.map((c) => c.qui))].map((q) => C.filter((c) => c.qui === q));
  for (const L of foyers) couvrir(L, L);
  const gens = foyers.filter((L) => !L[0].commun).map((L) => { const siens = new Set(L.map((c) => c.id)); return { L, poids: partage === "moitie" ? 1 : somme(L, (c) => c.revenus), dispo: somme(L, (c) => Math.max(0, euros(c.fin))), deja: somme(faits.filter((v) => siens.has(v.de) && !siens.has(v.vers)), (v) => euros(v.montant)) }; });
  // Quelques euros en tout ne se partagent pas : 4 € de l'un et 3 € de l'autre, c'est deux virements pour rien. Un seul, du compte le mieux garni.
  const peu = somme(creux(C), manque); if (peu > 0 && peu < 2000) couvrir(plein(C.filter((c) => !c.commun)).slice(0, 1), C);
  for (const p of parts(somme(creux(C), manque), gens)) couvrir(p.L, C, p.part - p.deja);
  couvrir(C.filter((c) => c.commun), C);
  for (const m of creux(C)) for (const p of plein(C)) if (m.fin < 0) prendre(p, m, Math.min(p.fin, -m.fin)); // les derniers centimes
  return liste;
}
// Une charge des trois prochains jours met son compte à découvert : ce qu'il faut virer maintenant, et ce qu'il restera à virer dans le mois. Le bandeau et la carte des virements montrent ainsi les mêmes montants.
// Ceux de chaque mois, en tête de la liste, marqués fixe.
const fixes = (b) => (b.fixes || []).filter((v) => v.montant >= 100).map((v) => ({ de: v.de, vers: v.vers, montant: v.montant, fixe: true }));
//   aVirer(mois, { jour, options, b }) rend { charge, compte, trou, maintenant, liste }. charge : la première charge qui coince, ou null. trou : ce qui manque ce jour-là, à l'euro au-dessus.
//   maintenant : les virements à faire tout de suite, vide si aucun compte ne peut aider. liste : tous ceux du mois, { de, vers, montant, tard } ; tard, l'argent qui n'est pas encore là.
export function aVirer(M, { jour = new Date(), options = {}, b = bilan(M, options) } = {}) {
  const mois = programmer(M, jour);
  const C = mois.comptes; if (mois.cle !== cleMois(jour) || C.some((c) => !Number.isFinite(c.solde))) return { charge: null, compte: null, trou: 0, maintenant: [], liste: [...fixes(b), ...b.virements] };
  const J = (x) => (x.jour ? jourReel(mois.cle, x.jour) : 0), j = jour.getDate(), bout = j + joursRestants(mois.cle, jour) - 1, ou = (x) => (C.some((c) => c.id === x) ? x : C[0]?.id);
  // Le solde d'aujourd'hui : le même calcul que la fin de mois, avec seulement ce qui est déjà passé.
  const ici = soldesDuJour(mois, { ...options, jour });
  const sort = (c, k) => somme(mois.charges.filter((x) => !estPassee(x) && x.jour && J(x) <= k && ou(x.compte) === c), (x) => x.montant), entre = (c, k) => somme(mois.revenus.filter((x) => !estPassee(x) && x.jour > j && x.jour <= k && ou(x.compte) === c), (x) => x.montant), avec = (c, k) => ici[c] + entre(c, k) - sort(c, k);
  // Un compte ne donne que ce qu'il a vraiment : son solde d'aujourd'hui, moins ce qui en part avant sa prochaine rentrée d'argent. Le reste attend cette rentrée.
  const quand = (c) => { const L = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0 && ou(r.compte) === c); return L.length ? Math.max(j, Math.min(...L.map((r) => (r.jour > j ? r.jour : bout)))) : null; };
  const etaler = (liste, P = {}) => liste.flatMap((v) => {
    const k = v.tard ? null : quand(v.de); if (k === null) return [v]; P[v.de] ??= euros(Math.max(0, ici[v.de] - somme(mois.charges.filter((y) => !estPassee(y) && y.montant > 0 && ou(y.compte) === v.de && J(y) < k), (y) => y.montant) - somme(b.fixes || [], (y) => (y.de === v.de ? y.montant : 0))));
    const x = Math.min(v.montant, P[v.de]); P[v.de] -= x; return x >= v.montant ? [v] : [...(x >= 1000 ? [{ ...v, montant: x }] : []), { ...v, montant: v.montant - (x >= 1000 ? x : 0), tard: true }];
  });
  const rien = { charge: null, compte: null, trou: 0, maintenant: [], liste: [...fixes(b), ...etaler(b.virements)] };
  const x = mois.charges.filter((y) => !estPassee(y) && y.montant && J(y) >= j && J(y) <= j + 3).map((y) => (J(y) === y.jour ? y : { ...y, jour: J(y) })).sort((a, z) => a.jour - z.jour || z.montant - a.montant).find((y) => avec(ou(y.compte), y.jour) < 0); if (!x) return rien;
  const c = ou(x.compte), trou = Math.ceil(-avec(c, x.jour) / 100) * 100, V = b.virements.filter((v) => v.vers === c && !v.tard), prevu = somme(V, (v) => v.montant), P = Object.fromEntries(b.parCompte.map((y) => [y.id, y])), qui = (y) => C.find((z) => z.id === y).personne, du = (y) => V.find((v) => v.de === y)?.montant || 0;
  // Ses virements de chaque mois vers ce compte passent d'abord, quand l'argent est là. S'ils suffisent, il n'y a rien d'autre à proposer.
  const libre0 = (y) => Math.min(ici[y] - sort(y, Math.min(bout, x.jour + 3)), P[y].fin), H = fixes(b).filter((v) => v.vers === c && libre0(v.de) >= v.montant), dF = somme(H, (v) => v.montant), T2 = Math.max(0, trou - dF); if (H.length && !T2) return { ...rien, charge: x, compte: c, trou, maintenant: H };
  const libre = (y) => libre0(y) - somme(H, (v) => (v.de === y ? v.montant : 0)), L = C.map((y) => y.id).filter((y) => y !== c && libre(y) >= T2).sort((a, z) => du(z) - du(a) || (qui(z) === qui(c)) - (qui(a) === qui(c)) || !!P[a].commun - !!P[z].commun || libre(z) - libre(a));
  const tout = V.length && prevu >= T2 && V.every((v) => libre(v.de) >= v.montant), maintenant = tout ? [...V] : L.length ? [{ de: L[0], vers: c, montant: Math.max(T2, Math.min(du(L[0]), euros(libre(L[0])))) }] : [];
  if (!maintenant.length) return { ...rien, charge: x, compte: c, trou }; maintenant.unshift(...H); const pareil = (v) => H.some((y) => y.de === v.de && y.vers === v.vers);
  const suite = bilan(maintenant.reduce((m, v) => virer(m, v, "x"), mois), { ...options, fixes: (options.fixes || []).filter((v) => !pareil(v)) }).virements; const deja = {}; for (const v of maintenant) deja[v.de] = euros(Math.max(0, libre(v.de) - v.montant)); return { charge: x, compte: c, trou, maintenant, liste: [...fixes(b).filter((v) => !pareil(v)), ...maintenant, ...etaler(suite.map((v) => (v.vers === c ? { ...v, tard: true } : v)), deja)] };
}
/** La première charge à venir que l'argent d'aujourd'hui ne paiera pas, tous comptes ensemble : { c, manque, revenu }, ou null quand toutes passent. Ce qui manque alors en fin de mois vient des dépenses prévues.
 * Un revenu compte à partir de son jour, le même jour que la charge compris. En retard ou sans jour, il n'est pas supposé là. revenu : le prochain attendu après ce jour. */
export function quiManque(M, { jour = new Date(), options = {} } = {}) {
  const mois = programmer(M, jour);
  if (mois.cle !== cleMois(jour) || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null; const j = jour.getDate(), ici = somme(Object.values(soldesDuJour(mois, { ...options, jour })), (x) => x), R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0 && r.jour > j);
  let parti = 0; for (const [c, k] of mois.charges.filter((x) => !estPassee(x) && !x.reporte && x.montant > 0).map((x) => [x, x.jour ? Math.max(j, jourReel(mois.cle, x.jour)) : 31]).sort((a, b) => a[1] - b[1] || a[0].montant - b[0].montant)) {
    parti += c.montant; const x = ici + somme(R.filter((r) => r.jour <= k), (r) => r.montant) - parti; if (x < 0) return { c, manque: -x, jour: k, revenu: R.filter((r) => r.jour > k).sort((a, b) => a.jour - b.jour)[0] || null };
  }
  return null;
}
// Coupe un besoin entre des personnes, sans dépasser ce que chacune a. Ce qui est déjà donné compte dans sa part.
function parts(besoin, gens) {
  let G = gens.filter((p) => p.dispo + p.deja > 0);
  for (;;) {
    let reste = besoin + somme(G, (p) => p.deja); G.forEach((p) => { p.part = 0; });
    while (reste >= 100) {
      const L = G.filter((p) => p.part < p.dispo + p.deja).sort((a, b) => b.poids - a.poids); if (!L.length) break;
      const P = somme(L, (p) => p.poids), tour = reste / 100;
      for (const p of L) { const x = Math.min(Math.floor(P ? (tour * p.poids) / P : tour / L.length) * 100, p.dispo + p.deja - p.part); p.part += x; reste -= x; }
      if (reste === tour * 100) { L[0].part += 100; reste -= 100; }
    }
    const suite = G.filter((p) => p.part >= p.deja); if (suite.length === G.length) return G.sort((a, b) => b.part - a.part);
    G = suite; // quelqu'un a déjà donné plus que sa part : les autres se partagent le reste
  }
}
// Virement fait dans la vraie vie : l'argent change de compte, le total ne bouge pas.
const deplacer = (mois, de, vers, x) => mois.comptes.map((c) => (c.id === de ? { ...c, solde: c.solde - x } : c.id === vers ? { ...c, solde: c.solde + x } : c));
export const virer = (mois, { de, vers, montant, tous, jour }, id) => ({ ...mois, comptes: deplacer(mois, de, vers, montant), virementsFaits: [...(mois.virementsFaits || []), { id, de, vers, montant, ...(tous ? { tous: true, ...(jour ? { jour } : {}) } : {}) }] });
export function devirer(mois, id) {
  const v = (mois.virementsFaits || []).find((x) => x.id === id); if (!v || v.inclus) return mois;
  return { ...mois, comptes: deplacer(mois, v.de, v.vers, -v.montant), virementsFaits: mois.virementsFaits.filter((x) => x !== v) };
}

// Le solde recopié de la banque, sans les virements notés depuis : c'est lui, le « dernier solde ».
export const soldeNote = (mois, c) => (Number.isFinite(c.solde) ? c.solde + somme((mois.virementsFaits || []).filter((v) => (!v.inclus || (v.vu && v.vu !== c.id)) && v.de !== v.vers), (v) => (v.de === c.id ? v.montant : v.vers === c.id ? -v.montant : 0)) : c.solde);
// Un solde recopié dit déjà tout : les virements de ce compte y sont. vu : le seul des deux comptes dont le solde a été recopié depuis.
export const virementsVus = (mois, compte) => (mois.virementsFaits || []).map(({ vu, ...v }) => (v.de !== compte && v.vers !== compte ? { ...v, ...(vu ? { vu } : {}) } : { ...v, inclus: true, ...(vu === compte || !v.inclus ? { vu: compte } : {}) }));

// Geler une somme pour le mois : elle sort du reste tout de suite (voir bilan). Un montant qui n'a pas de sens ne change rien.
export const degeler = ({ gel, ...mois }) => mois;
/** Le montant d'épargne à son choix, tout compris ; null : celui que le site calcule. */
export const choisirEpargne = ({ voulu, ...mois }, montant) => (Number.isFinite(montant) && montant >= 0 ? { ...mois, voulu: Math.round(montant) } : mois);
export const geler = (mois, montant) => (Number.isFinite(montant) && Math.round(montant) > 0 ? { ...mois, gel: Math.round(montant) } : mois);

export const cleMois = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const decaler = (cle, n) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m - 1 + n, 1)); };
export const joursRestants = (cle, jour = new Date()) => {
  const [a, m] = cle.split("-").map(Number), dernier = new Date(a, m, 0).getDate();
  if (cleMois(jour) !== cle) return cleMois(jour) < cle ? dernier : 0;
  return dernier - jour.getDate() + 1;
};
// Le mois (AAAA-MM) d'une date de dépense, ou null si elle n'existe pas ou n'est pas encore passée. auj : AAAA-MM-JJ.
export function moisDeDate(date, auj) {
  const [, a, m, j] = /^([12]\d{3})-(\d\d)-(\d\d)$/.exec(date || "") || []; if (!a || +a < 1900 || date > auj) return null;
  const d = new Date(+a, +m - 1, +j); return d.getMonth() === +m - 1 && d.getDate() === +j ? `${a}-${m}` : null;
}
// Note une dépense dans un autre mois que celui affiché : même poste (par numéro, sinon par nom), créé s'il manque. Ce que le solde de ce mois-là contient déjà n'est pas compté deux fois. Rend le mois changé.
export function noterAilleurs(mois, poste, op, fini = false) {
  const { inclus, compte, avant, ...o } = op, C = new Set(mois.comptes.map((c) => c.id)), L = comptesDe(poste).filter((c) => C.has(c)), la = mois.depenses.find((d) => d.id === poste.id) || mois.depenses.find((d) => nomPlat(d.nom) === nomPlat(poste.nom));
  const { ops, unefois, ...x } = poste, d = la || { ...mettreComptes(x, L.length ? L : [mois.comptes[0]?.id ?? null]), ops: [], budget: mois.genere ? 0 : null }, qui = compte && C.has(compte) ? compte : d.compte, le = mois.comptes.find((c) => c.id === qui)?.soldeLe;
  const y = { ...o, ...(qui !== d.compte || comptesDe(d).length > 1 ? { compte: qui } : {}), ...(le && (le > o.date || (fini && le === o.date)) ? { inclus: true } : {}), ...(avantBudget(mois, o.date) ? { avant: true } : {}) }, plein = { ...d, ops: [...(d.ops || []), y] };
  return { ...mois, depenses: la ? mois.depenses.map((z) => (z === la ? plein : z)) : [...mois.depenses, plein] };
}
export const finDuMois = (cle) => { const [a, m] = cle.split("-").map(Number); return `${cle}-${new Date(a, m, 0).getDate()}`; };
// Un mois fini est sûr quand ses soldes ont été recopiés à la fin, et que tout ce qui devait passer est passé. Sinon son reste n'est qu'un calcul.
// Le solde d'un relevé des trois derniers jours vaut celui du dernier : la banque n'a rien eu d'autre à montrer.
const relevePlein = (mois, c) => (mois.releves || []).some((r) => r.au && (r.compte ?? mois.comptes[0]?.id) === c.id && r.au === c.soldeLe && +r.au.slice(8) >= +finDuMois(mois.cle).slice(8) - 3);
export const finSure = (mois) => mois.comptes.length > 0 && mois.comptes.every((c) => Number.isFinite(c.solde) && (c.soldeLe >= finDuMois(mois.cle) || relevePlein(mois, c)));
/** « Fin décembre, il t… » : ce qui arrivera, ce qui est sûr (soldes recopiés à la fin), ou ce qu'on calcule après coup. Les mêmes mots partout. */
export const finDite = (v, fini, sur) => (!fini ? (v < 0 ? "e manquera" : "e restera") : sur ? (v < 0 ? "’a manqué" : "’est resté") : v < 0 ? "’aurait manqué" : "e serait resté");
// Ce qui était prévu et n'a jamais été noté. Une fois le mois fini, le bilan le compte comme jamais dépensé.
export const pasNote = (mois) => somme(mois.depenses, (d) => Math.max(0, (d.budget || 0) - depense(d)));
/** Un mois fini où tout n'a pas été noté : ce qui était prévu et jamais noté est compté comme dépensé. Un seul chiffre, le plus prudent, jusqu'au vrai solde. */
export const prevuPasNote = (mois) => (!mois.apres && !finSure(mois) ? somme(mois.depenses, (d) => Math.max(0, prevuVu(d) - depenseVue(d))) : 0);
// Validé une fois le mois fini : ses budgets disent ce qui a été dépensé, et son bilan les compte déjà. Les retirer encore serait les compter deux fois.
export const apresCoup = (mois) => !!mois.genere && cleMois(new Date(mois.genere)) > mois.cle;
export const reservePasNotee = (mois, fini) => (fini && !apresCoup(mois) ? prevuPasNote(mois) : 0);
/** La même réserve, compte par compte : la fin de mois de chacun fait alors le total affiché en grand. */
export function pasNoteParCompte(mois, fini) {
  const R = {}; if (!reservePasNotee(mois, fini)) return R; const ids = new Set(mois.comptes.map((c) => c.id)), premier = mois.comptes[0]?.id;
  for (const d of mois.depenses) { const v = Math.max(0, prevuVu(d) - depenseVue(d)); if (!v) continue; const L = comptesDe(d), P = partsDe(d), F = faitDe(d), W = L.map((c) => Math.max(0, (P[c] || 0) - (F[c] || 0))), parts = L.length > 1 ? repartir(v, somme(W, (w) => w) ? W : L.map((c) => P[c] || 0)) : [v]; /* le même partage que pendant le mois (restes) : le 1er ne change rien */ L.forEach((c, i) => { const k = ids.has(c) ? c : premier; R[k] = (R[k] || 0) + parts[i]; }); }
  return R;
}
// Les derniers jours, un montant par jour ne dit plus rien d'utile : on donne ce qu'il reste en tout.
export const PEU_DE_JOURS = 3, PEU_AVANT_PAYE = 5000;
/** Le dernier jour où la personne a noté quelque chose ce mois-ci : un solde, une dépense. Au bout d'une semaine de silence, le « à dépenser » ne veut plus dire grand-chose. */
export const dernierNote = (m) => [...m.comptes.map((c) => c.soldeLe), ...m.depenses.flatMap((d) => (d.ops || []).filter((o) => !plusTard(o)).map((o) => o.date))].filter((d) => typeof d === "string").sort().at(-1) || null;
export const parJour = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.floor(Math.min(b.resteBudgets, Math.max(0, b.sansDepenser ?? b.resteBudgets)) / j) : 0; };
// Dans le rouge : ce qu'on peut encore dépenser par jour sans finir sous zéro, à l'euro inférieur.
export const tenable = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.max(0, euros(b.sansDepenser / j)) : 0; };
// Ce qu'il y a sur les comptes aujourd'hui : le dernier solde, et tout ce qui a été coché ou noté depuis.
export const enCaisse = (mois, b = bilan(mois)) => b.soldes + somme(mois.revenus.filter((r) => r.etat === "passe"), (r) => r.montant) - somme(mois.charges.filter((c) => c.etat === "passe"), (c) => c.montant) - somme(mois.depenses, (d) => depense(d) - dejaSorti(d)) - b.aSortir;
// Le même, compte par compte : { cc : 85,48 €… }. Une épargne gelée, ou un DCA validé et pas encore coché, n'est pas encore partie.
/** Le mois sans ce qui est arrivé après sa fin (le : la vraie date). Tant que le mois suivant n'est pas préparé, ces lignes restent ici pour le solde du jour, mais elles ne changent pas la fin de celui-ci. */
export const sansApres = (mois) => { const fin = `${mois.cle}-31`, apres = (x) => typeof x.le === "string" && x.le > fin, L = ["charges", "revenus", "versements"]; return mois.cle && L.some((l) => mois[l]?.some(apres)) ? { ...mois, ...Object.fromEntries(L.map((l) => [l, (mois[l] || []).filter((x) => !apres(x))])) } : mois; };
export const soldesDuJour = ({ gel, ...M }, { jour, ...options } = {}) => { const mois = programmer(M, jour); return estimation({ ...mois, charges: mois.charges.filter(estPassee), revenus: mois.revenus.filter(estPassee) }, { ...options, dca: null, fini: true }); };
// Tenir jusqu'au prochain revenu : ce qu'il y a vraiment sur les comptes, jour après jour, sans l'argent dont l'arrivée n'est pas sûre.
//   jusquau(mois, { jour, au, b }) : jour, aujourd'hui (Date). au, le jour du mois visé (28) ; sans lui, tout ce qui reste du mois. b, le bilan déjà calculé, facultatif.
//   Rend null si on ne peut rien dire : mois passé, solde manquant, au déjà passé ou hors du mois. Sinon le moment le plus serré d'ici là :
//   { au, revenu, jours, reste, parJour, prevu, tient, serre, sansDate, attendus }
//     au : le jour visé. revenu : la ligne qui arrive ce jour-là ({ id, nom, montant, jour… }), null si c'est la fin du mois ou un jour demandé sans revenu.
//     jours : jours à tenir, aujourd'hui compris, la veille de au si un revenu y arrive. reste : ce qu'on peut dépenser d'ici là, charges payées (négatif : il manque). parJour : ce reste par jour, jamais négatif.
//     prevu : la part des budgets à dépenser d'ici là, au même rythme chaque jour. tient : le reste suffit pour ces dépenses, à chaque étape. serre : plus serré que le montant par jour de la fin de mois, ou moins de 50 € d'avance la veille d'un revenu.
//     premier : le premier moment sous zéro ({ jours, reste }), ou null. Le moment rendu est le plus creux, avant que l'argent qui rentre ne remette vraiment le compte au-dessus de zéro : une petite rentrée ne le cache pas.
//     sansDate : charges sans jour connu, comptées comme si elles partaient demain. attendus : revenus sans jour, ou en retard, pas comptés. Aucune date n'est devinée.
export function jusquau(M, { jour = new Date(), au = null, b = bilan(M) } = {}) {
  const mois = programmer(M, jour);
  const futur = mois.cle > cleMois(jour), n = joursRestants(mois.cle, jour); if (!n || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const j = futur ? 1 : jour.getDate(), dernier = j + n - 1; if (au !== null && !(Number.isInteger(au) && au >= j && au <= dernier)) return null;
  const le = (x) => (x.jour ? Math.min(x.jour, dernier) : 0); // le 31 d'un mois de 30 jours, c'est le 30
  const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0), C = mois.charges.filter((c) => !estPassee(c) && c.montant > 0), sur = R.filter((r) => le(r) > j || (futur && r.jour)), attendus = R.filter((r) => !sur.includes(r));
  const ici = enCaisse(mois, b);
  // La veille de chaque revenu est un creux. Entre deux revenus, l'argent ne fait que descendre.
  const bout = au === null ? dernier : au > j && sur.some((r) => le(r) === au) ? au - 1 : au, K = [...new Set([...sur.map((r) => le(r) - 1).filter((k) => k >= j && k < bout), bout])].sort((x, y) => x - y);
  const leSoir = (k) => ici + somme(sur.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant), L = K.map((k) => { const jours = k - j + 1, reste = leSoir(k); return { k, jours, reste, prevu: Math.round((b.resteBudgets * jours) / n) }; });
  const p = L.findIndex((y) => y.reste < 0), remonte = p < 0 ? -1 : L.findIndex((y, i) => i > p && leSoir(L[i - 1].k + 1) >= 0), creux = p < 0 ? null : L.slice(p, remonte < 0 ? L.length : remonte).reduce((m, y) => (y.reste < m.reste ? y : m));
  const x = creux || L.reduce((m, y) => (y.reste / y.jours < m.reste / m.jours ? y : m)), revenu = sur.filter((r) => le(r) === x.k + 1).sort((p, q) => q.montant - p.montant)[0] || null, parJourIci = Math.max(0, Math.floor(x.reste / x.jours));
  const fin = b.finApres < 0 ? tenable(b, mois.cle, jour) : parJour(b, mois.cle, jour);
  return { au: revenu ? x.k + 1 : x.k, revenu, jours: x.jours, reste: x.reste, parJour: parJourIci, prevu: x.prevu, tient: L.every((y) => y.reste >= y.prevu), serre: x.reste < 0 ? b.sansDepenser >= 0 : euros(parJourIci) < euros(fin) || (!!revenu && x.reste - x.prevu < PEU_AVANT_PAYE), premier: p < 0 ? null : { jours: L[p].jours, reste: L[p].reste }, sansDate: C.filter((c) => !c.jour), attendus };
}
// Un revenu aurait déjà dû arriver ce mois-ci : tout ce qui n'est pas encore arrivé, lui et ceux qui viendront plus tard. Sans retard, 0.
export const enRetard = (mois, jour = new Date()) => { const L = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0); return mois.cle === cleMois(jour) && L.some((r) => !r.jour || r.jour <= jour.getDate()) ? somme(L, (r) => r.montant) : 0; };
// Un montant très loin de l'habitude mérite une question, jamais un blocage. repere en euros, avant en centimes.
export const etonnant = (montant, { repere, avant } = {}) => !!montant && ((!!repere && montant > repere * 100) || (!!avant && montant > avant * 3 && montant - avant > 5000));
export const parDate = (a, b) => (a.jour || 99) - (b.jour || 99);
export const leJour = (j) => (j ? `le ${j === 1 ? "1er" : j}` : "");

export const ETAPES = ["comptes", "revenus", "charges", "depenses", "matelas"];
export const etapesDe = (parcours) => (parcours === "budget" ? ETAPES.slice(0, 4) : ETAPES);
// À l'écran, le solde et ce qui rentre se disent au même endroit : deux étapes séparées faisaient double emploi. Une page peut donc réunir plusieurs étapes.
export const pagesDe = (parcours) => etapesDe(parcours).filter((e) => e !== "revenus");
export const pageDe = (e) => (e === "revenus" ? "comptes" : e);
export const dansPage = (page) => (page === "comptes" ? ["comptes", "revenus"] : [page]);
export const manqueSur = (page, mois) => dansPage(page).map((e) => manquePour(e, mois)).find(Boolean) || "";

export const moisVide = (cle) => ({ cle, comptes: [], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], matelas: null, etapes: {}, genere: null, plan: null });

// Un nouveau mois reprend tout ce qui revient chaque mois. Les soldes sont à ressaisir, et les revenus à confirmer :
// un salaire arrivé le mois dernier n'est pas encore arrivé ce mois-ci.
// Le plan se reporte aussi, à l'identique : même total, mêmes lignes, mêmes montants, cases décochées. Aucun montant n'est recalculé. Un plan fait pour une seule fois ne revient pas.
//   restait : { cle, montant, lignes: { id de la ligne : montant } }, ce qui n'avait pas été placé le mois d'avant. mois passé : { cle, faits, sur, place } pour le montrer à côté.
export function reporterPlan(p, de, cle) {
  if (!(p?.lignes?.length || p?.absents?.length) || de >= cle || p.rythme === "une" || !(p.montant > 0)) return null;
  // Ce que la personne a décidé pour les prochains mois (voir portee-dca.js) : habituel, seul, fin, absents, caches.
  const reste = (l) => !l.seul && !l.fin, usuel = (l) => l.habituel ?? l.voulu ?? l.montant;
  const voulu = (l) => l.voulu ?? l.montant, neuf = (l) => `${String(l.id).replace(/-\d{4}-\d\d$/, "")}-${cle}`, manque = p.valide ? p.lignes.filter(reste).map((l) => ({ ...l, montant: l.fait ? voulu(l) - l.montant : l.montant })).filter((l) => l.montant > 0) : [];
  const net = ({ fait, cree, pris, avant, apres, parts, actif, inclus, fixe, base, cemois, voulu: _, habituel, ...l }, montant) => ({ ...l, id: neuf(l), montant, fait: false, actif: null }), lignes = p.lignes.filter(reste).map((l) => net(l, usuel(l))), { restait, dernier, mensuel, rythme, ecrit, garde = [], absents = [], caches = [], cachesSuite, otes, ...x } = p;
  const deja = (l) => lignes.some((y) => y.id === neuf(l) || ((l.actif || l.vers) && (l.actif || l.vers) === y.vers) || (y.nom === l.nom && y.enveloppe === l.enveloppe && (y.plateforme || "") === (l.plateforme || "")));
  for (const l of absents) if (!deja(l)) lignes.push({ ...net(l, l.montant || 0), ...(l.montant ? {} : { veille: true }) });
  // Les supports gardés sans versement reviennent aussi, à 0 € : la personne ne les ressaisit jamais.
  for (const { veille, ...l } of garde.filter(reste)) if (!lignes.some((y) => y.id === neuf(l))) lignes.push({ ...net(l, l.habituel || 0), ...(l.habituel ? {} : { veille: true }) });
  for (const l of lignes) if (l.montant > 0) delete l.veille; else l.veille = true; if (!lignes.length) return null;
  const finis = [...p.lignes, ...garde].filter((l) => !reste(l)).map((l) => String(l.id).replace(/-\d{4}-\d\d$/, "")), muets = [...new Set([...(cachesSuite ?? caches), ...[...p.lignes, ...garde].filter((l) => l.fin).map((l) => l.actif || l.vers).filter(Boolean)])], montant = p.montant - somme(p.lignes, voulu) + somme(lignes, (l) => l.montant);
  // Un nouveau mois : la personne redit d'abord son montant, puis valide la répartition. Rien n'est validé d'avance.
  return { ...x, montant: montant > 0 ? montant : p.montant, valide: false, pas: 0, lignes, rythme: "mois", ...(muets.length ? { caches: muets } : {}), ...(finis.length ? { otes: finis } : {}), ...(manque.length ? { restait: { cle: de, montant: somme(manque, (l) => l.montant), lignes: Object.fromEntries(manque.map((l) => [neuf(l), l.montant])) } } : {}), ...(p.valide ? { dernier: { cle: de, faits: p.lignes.filter((l) => l.fait).length, sur: p.lignes.length, place: somme(p.lignes.filter((l) => l.fait), (l) => l.montant) } } : {}) };
}
// Le plan à reprendre pour un mois qui n'en a pas : celui du mois le plus proche avant lui, ou null.
export const planRepris = (tous, cle) => { const de = Object.keys(tous).filter((k) => k < cle && tous[k].plan).sort().pop(); return de ? reporterPlan(tous[de].plan, de, cle) : null; };

// Un budget baissé pour un seul mois dans une ancienne version : leger garde celui d'avant, et le mois suivant le reprend. Changé depuis à la main, c'est le nouveau qui compte.
export const habituel = ({ leger, ...d }) => (Number.isFinite(d.mois) ? { ...mettreBudget({ ...d, ...(comptesDe(d).length > 1 ? { parts: partsVues(d) } : {}) }, d.mois) } : leger?.de && leger.a === d.budget ? { ...d, ...leger.de } : d);
// suite : { des, champs, puis }, un changement décidé pour plus tard (voir changerSuite). puis : celui d'après, quand un prix de promotion se termine (voir changerEtapes).
// habituel : le montant de tous les mois, quand celui-ci ne valait que pour ce mois. prevu : le revenu entier, avant d'arriver en plusieurs fois.
// fois : prélevé deux fois ce mois-ci (classement.js). deux : c'était déjà le cas le mois d'avant ; si ça recommence, c'est une habitude.
// Une étape prévue, prise par le mois « cle ». Un montant « pour ce mois-là seulement » (habituel) ne vaut que le mois dit.
const prendre = (z, { des, champs }, cle) => { const { habituel: h, ...w } = z, { habituel: n, ...c } = champs; return !("montant" in champs) ? { ...z, ...champs } : n === undefined ? { ...w, ...c } : cle > des ? { ...w, ...c, montant: n } : { ...w, ...c, habituel: n }; };
const suivante = ({ dedans, main, auto, pasDedans, pasEncore, suite, reporte, fois, deux, habituel: h, prevu, ...x }, cle) => { const y = { ...x, ...(fois ? { deux: true } : {}), ...(Number.isFinite(h) ? { montant: h } : Number.isFinite(prevu) ? { montant: prevu } : {}) }; let z = y, s = suite; while (s && cle >= s.des) { z = prendre(z, s, cle); s = s.puis; } return s ? { ...z, suite: s } : z; };
/** Le montant attendu pour cette ligne au mois « cle », changements prévus compris. */
export const prevuEn = (x, cle) => { const z = suivante(x, cle); return z.habituel ?? z.montant ?? null; };
/** Ce qu'une charge coûte sur les douze prochains mois, promotions et changements prévus compris. */
export const surDouze = (x, cle) => { if (x.retour) return dansLAn(x); const v = Number.isFinite(x.habituel) ? x.habituel : x.montant || 0; if (x.tous) return Math.round((v * 12) / x.tous); let y = { ...x, montant: v }, t = v; delete y.habituel; for (let i = 1; i < 12 && !(x.finit && x.finit < decaler(cle, i)); i++) { y = suivante(y, decaler(cle, i)); t += y.montant || 0; } return t; };
/** Un budget donné en cours de mois ne valait que pour ses derniers jours. Au mois d'après, le même rythme sur le mois entier, aux 5 € près : 130 € pour 15 jours deviennent 260 € pour 30. C'est écrit à l'étape, et la personne corrige.
 *  entier : le montant du mois entier, repris du mois d'avant. Tant que la personne n'a pas écrit autre chose, il l'est toujours : rien à multiplier. */
export const joursDuPartiel = (p) => (typeof p?.partiel === "string" && p.partiel.slice(0, 7) === p.cle ? +finDuMois(p.cle).slice(8) + 1 - +p.partiel.slice(8) : 0);
export const moisEntier = (d, p, cle) => { const n = joursDuPartiel(p); return !n || d.unefois || !(d.budget > 0) || Number.isFinite(d.mois) || d.entier === d.budget ? d : mettreBudget(d, Math.max(d.budget, Math.round((d.budget * +finDuMois(cle).slice(8)) / n / 500) * 500)); };
export function moisSuivant(p, cle) {
  const C = trier(p, cle, "charges", p.charges.filter((c) => !c.unefois && !(c.finit && c.finit < cle))), R = trier(p, cle, "revenus", p.revenus.filter((r) => !r.unefois && !p.revenus.some((x) => x.id === r.partDe)).map(({ partDe, ...r }) => r)), ou = (x) => (p.comptes.some((c) => c.id === x.compte) ? x : { ...x, compte: p.comptes[0]?.id ?? null });
  return avecDort({
    ...moisVide(cle),
    comptes: p.comptes.map(({ neuf, soldeLe, relu, ...c }) => ({ ...c, solde: null })),
    charges: C.la.map((c) => enAvance({ ...suivante(ou(c), cle), etat: "avenir" }, cle)),
    depenses: p.depenses.filter((d) => !d.unefois).map((d) => { const x = suivante(habituel(cle > p.cle ? moisEntier(d, p, cle) : d), cle); return { ...x, ops: [], ...(x.budget > 0 && cle > p.cle ? { entier: x.budget } : {}) }; }),
    revenus: R.la.map((r) => ({ ...suivante(ou(r), cle), etat: null })),
    matelas: p.matelas,
    plan: reporterPlan(p.plan, p.cle, cle),
  }, { charges: C.dort.map((x) => endormi(ou(x), cle)), revenus: R.dort.map((x) => endormi(ou(x), cle)) });
}
// En attendant son tour, une ligne ne garde rien du mois où elle est tombée.
const endormi = (x, cle) => { const { etat, ...y } = suivante(x, cle); return y; };

// Des charges que la personne a vues en retard : leur jour était passé (sans date : le mois finissait) quand elle a recopié son solde, et elle ne les a pas dites passées. On propose de les reporter, sinon elles disparaissent avec le mois.
export const chargesEnRetard = (p) => p.charges.filter((x) => { const c = p.comptes.find((y) => y.id === x.compte) || p.comptes[0]; return p.genere && !estPassee(x) && !x.reporte && x.montant > 0 && c?.relu && c.soldeLe?.slice(0, 7) === p.cle && (+c.soldeLe.slice(8) > (x.jour || 24) || c.soldeLe >= finDuMois(p.cle)); });
// L'argent attendu et jamais vu arriver : la personne a dit « pas encore », n'a pas de date, ou a recopié son solde sans lui. Le mois d'après le demande, sinon il disparaît.
export const revenusEnRetard = (p) => (!p?.genere ? [] : p.revenus.filter((x) => { const c = p.comptes.find((y) => y.id === x.compte) || p.comptes[0]; return !estPassee(x) && !x.reporte && !x.repris && x.montant > 0 && (x.pasEncore || !x.jour || (c?.relu && c.soldeLe?.slice(0, 7) === p.cle && +c.soldeLe.slice(8) > x.jour)); }));
/** Ces revenus quittent le mois p et s'ajoutent au mois m, une seule fois. nom : comment les appeler. -> [p, m] */
export const reporterRevenus = (p, m, L, id, nom) => [{ ...p, revenus: p.revenus.map((x) => (L.some((y) => y.id === x.id) ? { ...x, reporte: true } : x)) }, { ...m, attenduVu: 1, revenus: [...m.revenus, ...L.map((x) => ({ id: id(), nom: nom(x), icone: x.icone, montant: x.montant, compte: m.comptes.some((c) => c.id === x.compte) ? x.compte : m.comptes[0]?.id ?? null, etat: "avenir", unefois: true }))] }];
// La réponse. partie : elle doit encore partir, elle quitte ce mois. Sinon elle est réglée : dans le solde noté, ou passée juste après s'il est du jour même.
export const rangerRetards = (p, L, partie) => { const S = new Set(L.map((x) => x.id)), le = (x) => +((p.comptes.find((c) => c.id === x.compte) || p.comptes[0])?.soldeLe || "").slice(8); return { ...p, charges: p.charges.map((x) => (!S.has(x.id) ? x : partie ? { ...x, reporte: true } : { ...x, etat: x.jour && x.jour >= le(x) ? "passe" : "inclus" })) }; };
// L'épargne gelée le mois d'avant et pas encore mise de côté : elle est toujours sur le compte, on propose de la garder. { cle, montant }, ou null si ce mois a déjà répondu (gel, gelVu).
export function gelDAvant(tous, mois) {
  if (mois.gel > 0 || mois.gelVu) return null; const cle = tous[mois.reprise] ? mois.reprise : decaler(mois.cle, -1), p = cle < mois.cle ? tous[cle] : null, montant = p?.gel > 0 ? p.gel - somme(p.versements, (v) => v.montant) : 0;
  return montant >= 100 ? { cle, montant } : null;
}

// Le mois dont un nouveau mois reprend les lignes : le plus proche avant lui, sinon le premier après.
export const moisModele = (cles, cle) => { const L = [...cles].sort(); return L.filter((k) => k < cle).pop() ?? L.find((k) => k > cle) ?? null; };
// Ce qu'il restera sur chaque compte à la fin du mois.
// Une épargne gelée y est encore : le mois d’après propose de la garder, sans la retirer deux fois.
export const estimation = (mois, options) => Object.fromEntries(bilan({ ...mois, gel: null }, options).parCompte.map((c) => [c.id, c.apres]));
// Mise à jour des soldes en cours de mois : tout ce qui est déjà passé est désormais dans la photo.
// passes : les lignes pas encore cochées que la personne dit passées en recopiant son solde.
// garde : les dépenses notées que la banque n'a pas encore retirées. Elles restent à retirer.
export function nouvellePhoto(mois, soldes, passes = [], garde = []) {
  const vus = new Set(passes), ligne = ({ dedans, auto, ...x }) => (x.etat === "passe" || vus.has(x.id) ? { ...x, etat: "inclus" } : auto ? { ...x, auto } : x); // confirmée par le solde : ce n'est plus sa date qui le dit
  return {
    ...mois,
    comptes: mois.comptes.map((c) => ({ ...c, solde: soldes[c.id] ?? c.solde, ...(mois.genere ? { relu: true } : {}) })),
    charges: mois.charges.map(ligne),
    revenus: mois.revenus.map(ligne),
    depenses: mois.depenses.map((d) => inclure(d, (o) => !garde.includes(o.id))),
    versements: mois.versements.map((v) => ({ ...v, inclus: true })),
    virementsFaits: (mois.virementsFaits || []).map(({ vu, ...v }) => ({ ...v, inclus: true })),
  };
}
// La personne a regardé sa banque et laissé décochées des charges dont le jour est passé : elles sont en retard, la date ne les coche plus. Le mois est relu : plus rien n'est deviné pour les charges sans jour.
export const laissees = (mois, jour = new Date()) => (mois.genere ? { ...mois, dates: 1, charges: mois.charges.map((x) => (!estPassee(x) && !x.main && x.montant > 0 && dateDit(mois, x, jour) ? { ...x, main: true } : x)) } : mois);
// Ce qui est parti des comptes sans avoir été noté : le solde attendu, d'après ce qui est coché et noté, moins le solde recopié. passes : les lignes que la personne dit passées.
//   Une charge cochée part maintenant, même en retard. S'il y a alors trop d'argent, c'est qu'elle était déjà sortie du solde d'avant : on ne la compte pas une deuxième fois. Rend { montant, compte } ; montant négatif : il y a plus que prévu.
export function nonNote(mois, soldes, passes = [], options) {
  const P = new Set(passes), avant = mois.charges.filter((x) => { const c = mois.comptes.find((y) => y.id === x.compte) || mois.comptes[0]; return P.has(x.id) && x.montant > 0 && x.jour && c?.soldeLe?.slice(0, 7) === mois.cle && x.jour < +c.soldeLe.slice(8); });
  const calcul = (deja = []) => {
    const A = soldesDuJour({ ...mois, charges: mois.charges.map((x) => (P.has(x.id) && !deja.includes(x) ? { ...x, etat: "passe" } : x)), revenus: mois.revenus.map((x) => (P.has(x.id) ? { ...x, etat: "passe" } : x)) }, options);
    const L = mois.comptes.map((c) => ({ compte: c.id, montant: A[c.id] - (soldes[c.id] ?? A[c.id]) })); const T = somme(L, (x) => x.montant); return { montant: T, compte: [...L].sort((a, b) => (T < 0 ? a.montant - b.montant : b.montant - a.montant))[0]?.compte ?? null };
  };
  const x = calcul(); if (x.montant > -100 || !avant.length) return x; const pile = combinaison(avant, -x.montant); if (pile?.length) return calcul(pile);
  // Sans montant exact, on ne le suppose que si ce solde-là n'a jamais été relu ligne par ligne : quand la personne a vu la charge et l'a laissée « pas passée », elle ne l'était pas.
  const flou = avant.filter((x) => !(mois.comptes.find((y) => y.id === x.compte) || mois.comptes[0])?.relu); if (!flou.length) return x; const y = calcul(flou); return y.montant >= 0 ? y : x;
}
// Il y a plus d'argent que prévu, et des dépenses notées depuis moins d'une semaine font exactement la différence : la banque ne les a pas encore retirées.
export function enRoute(mois, trop, jour) {
  const L = mois.depenses.flatMap((d) => (d.ops || []).filter((o) => !o.inclus && o.montant > 0 && o.date && o.date <= jour && joursEntre(o.date, jour) <= 7).map((o) => ({ id: o.id, nom: o.note || d.nom, montant: o.montant, date: o.date }))); return trop > 0 ? combinaison(L, trop) || [] : [];
}
const joursEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// Range dans des postes ce qui est parti sans être noté. R : { idDuPoste: montant }, tel que la personne l'a dit. Le nouveau solde le contient déjà. noter : une fonction qui rend { id, date, note }.
export function rangerEcart(mois, R, compte, noter) {
  return { ...mois, depenses: mois.depenses.map((d) => (R[d.id] ? { ...d, ops: [...(d.ops || []), { ...noter(), montant: R[d.id], inclus: true, ...(compte && (comptesDe(d).length > 1 || compte !== d.compte) ? { compte } : {}) }] } : d)) };
}
// L'inverse : de l'argent est arrivé sans être noté. quoi : « partie:<id> », une partie d'un revenu attendu, qui l'est d'autant moins ; « epargne », repris d'un livret ; « autre », une rentrée à part, pour ce mois seulement. Le nouveau solde le contient déjà.
export function rangerArrivee(mois, { trop, compte }, quoi, neuf, jour) {
  if (!(trop > 0) || !quoi) return mois; if (quoi.startsWith("partie:")) return recevoirPartie(mois, quoi.slice(7), trop, neuf, "inclus"); if (quoi.startsWith("tout:")) return recevoirTout(mois, quoi.slice(5), trop, neuf, "inclus"); if (!["epargne", "autre"].includes(quoi)) return mois;
  return { ...mois, revenus: [...mois.revenus, { id: neuf, ...(quoi === "epargne" ? { nom: "Argent repris", icone: "piggy-bank", repris: true } : { nom: "Autre argent reçu", icone: "banknote" }), montant: trop, compte: compte ?? mois.comptes[0]?.id, etat: "inclus", unefois: true, ...(jour ? { jour } : {}) }] };
}
// Une mission ou de l'intérim ne paie jamais pareil : le mois d'après repart du dernier montant reçu, pas de l'ancien.
const IRREGULIER = /\b(?:missions?|int[ée]rim|vacations?|freelance|piges?|extras?|pourboires?|heures? sup)/i;
/** Cette paye est plus petite que prévu, et rien d'autre n'arrivera : ce qui est reçu est tout. Le mois d'après reprend le montant prévu. */
export function recevoirTout(mois, id, montant, neuf, etat = mois.genere ? "passe" : "inclus") {
  const r = mois.revenus.find((x) => x.id === id); if (!r || estPassee(r) || !(montant > 0)) return mois; const prevu = r.prevu ?? r.montant ?? 0;
  if (!mois.revenus.some((x) => x.partDe === id)) return { ...mois, revenus: mois.revenus.map((x) => (x === r ? { ...marquer(mois, x, true), etat, montant, ...(montant === prevu || IRREGULIER.test(r.nom || "") ? {} : { prevu }) } : x)) };
  const m = recevoirPartie(mois, id, montant, neuf, etat); return { ...m, revenus: m.revenus.map((x) => (x.id === id ? { ...x, montant: 0, prevu, etat } : x)) };
}
// Les lignes, en plus petit nombre, dont la somme fait exactement ce total. null si aucune, ou s'il y a trop de lignes pour que ce soit un indice.
function combinaison(L, total) {
  if (L.length > 12) return null; let mieux = null, n = Infinity;
  for (let k = 0; k < 1 << L.length; k++) { let t = 0, c = 0; for (let i = 0; i < L.length; i++) if ((k >> i) & 1) { t += L[i].montant; c++; } if (t === total && c < n) { n = c; mieux = k; } }
  return mieux === null ? null : L.filter((_, i) => (mieux >> i) & 1);
}
// --- postes de dépense ---------------------------------------------------------------------------
// « Autres dépenses », même renommé : le poste de secours, celui qui range ce qui n'a pas de place.
export const secours = (mois) => mois.depenses.find((d) => d.fin) || mois.depenses.find((d) => d.nom === "Autres dépenses");
// Supprimer un poste sans perdre ses dépenses : elles passent dans le poste choisi, sinon celui de secours, avec leur compte et le nom du poste en note.
export function garderOps(mois, id, neuf, vers) {
  const x = mois.depenses.find((d) => d.id === id), L = mois.depenses.filter((d) => d.id !== id); if (!x?.ops?.length) return { ...mois, depenses: L };
  const but = L.find((d) => d.id === vers) || secours({ depenses: L }) || { id: neuf, nom: "Autres dépenses", icone: "package", budget: 0, compte: x.compte, ops: [], fin: true };
  const ops = x.ops.map((o) => ({ ...o, ...(!o.compte && x.compte !== but.compte ? { compte: x.compte } : {}), note: o.note || x.nom })), plein = { ...but, ops: [...(but.ops || []), ...ops] };
  return { ...mois, depenses: L.includes(but) ? L.map((d) => (d === but ? plein : d)) : [...L, plein] };
}
export const renommerPoste = (mois, id, { nom, icone }) => ({ ...mois, depenses: mois.depenses.map((d) => (d.id === id ? { ...d, nom, icone } : d)) });
export const rangerPostes = (mois, ordre) => { const r = (d) => { const i = ordre.indexOf(d.id); return i < 0 ? 1e6 : i; }; return { ...mois, depenses: [...mois.depenses].sort((a, b) => r(a) - r(b)) }; };
// Une catégorie change pour ce mois et les suivants. Les mois passés restent tels qu'ils ont été vécus.
export const dansLaSuite = (tous, cle, f) => { for (const k of Object.keys(tous)) if (k >= cle) tous[k] = f(tous[k]); };
// Une charge, un budget ou un revenu qui revient, ajouté, changé ou arrêté : les mois déjà préparés suivent. liste : "charges", "depenses" ou "revenus". cle : le mois où la personne agit.
//   Chaque fonction change tous (à appeler dans maj()) et rend { mois: [les mois touchés], … }. Un mois passé ne bouge jamais.
const nomPlat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const apresLui = (tous, cle) => Object.keys(tous).filter((k) => k > cle).sort(), jumelle = (m, liste, x) => m[liste].find((y) => y.id === x.id) || m[liste].find((y) => nomPlat(y.nom) === nomPlat(x.nom) && !y.unefois);
// Cochée par la personne, elle ne bouge plus. Payée d’avance, c’est le site qui la coche : elle suit quand même.
const tenue = (x) => estPassee(x) && !x.avance;
const attendue = (liste, x) => { const { dedans, ops, ...y } = x; return liste === "depenses" ? { ...y, ops: [] } : { ...y, etat: liste === "revenus" ? null : "avenir" }; };
export function ajouterSuite(tous, cle, liste, x) {
  const L = [cle]; tous[cle] = { ...tous[cle], [liste]: [...tous[cle][liste], x] };
  if (!x.unefois) for (const k of apresLui(tous, cle)) { const m = tous[k]; if (jumelle(m, liste, x)) continue; if (!tombe(x, k)) { tous[k] = endormir(m, liste, endormi(x, k)); continue; } const y = attendue(liste, x); if (!m.comptes.some((c) => c.id === y.compte)) y.compte = m.comptes[0]?.id ?? null; tous[k] = { ...m, [liste]: [...m[liste], y] }; L.push(k); }
  return { mois: L };
}
// des : le premier mois au nouveau montant. Sans réponse : ce mois-ci si la ligne n'est pas encore passée, sinon le suivant.
export function changerSuite(tous, cle, liste, id, champs, { des = null } = {}) {
  const x = tous[cle]?.[liste].find((y) => y.id === id); if (!x) return { mois: [], des: null }; if (x.tous) for (const k of apresLui(tous, cle)) tous[k] = changerDort(tous[k], liste, id, (y) => ({ ...y, ...champs })); const debut = des || (liste !== "depenses" && estPassee(x) ? decaler(cle, 1) : cle), L = [];
  for (const k of [cle, ...apresLui(tous, cle)]) if (k >= debut) { const m = tous[k], y = jumelle(m, liste, x); if (!y || (k !== cle && (y.unefois || (liste !== "depenses" && y.etat === "inclus" && !y.avance)))) continue; tous[k] = { ...m, [liste]: m[liste].map((z) => (z === y ? { ...("budget" in champs ? sansMois(z) : z), ...champs } : z)) }; L.push(k); }
  // les mois pas encore préparés le prendront, même s'ils se préparent depuis un mois du milieu
  for (const k of [cle, ...apresLui(tous, cle)]) if (k < debut) { const m = tous[k], y = k === cle ? x : jumelle(m, liste, x); if (y && !y.unefois) tous[k] = { ...m, [liste]: m[liste].map((z) => (z === y ? { ...z, suite: { ...z.suite, des: debut, champs: { ...z.suite?.champs, ...champs } } } : z)) }; }
  return { mois: L, des: debut };
}
/** Une charge qui s'arrête : finit, le mois de son dernier prélèvement. Les mois déjà préparés après lui ne la comptent plus ; sans fin, ou une fin repoussée, ils la reprennent. Un prélèvement déjà passé reste. */
export function borner(tous, cle, x) {
  for (const k of apresLui(tous, cle)) { const m = tous[k], y = jumelle(m, "charges", x), trop = !!x.finit && k > x.finit; if (y && tenue(y)) continue; const { finit, ...z } = y || suivante({ ...x, etat: "avenir" }, k); tous[k] = { ...m, charges: trop ? m.charges.filter((c) => c !== y) : y ? m.charges.map((c) => (c === y ? { ...z, ...(x.finit ? { finit: x.finit } : {}) } : c)) : [...m.charges, { ...z, ...(x.finit ? { finit: x.finit } : {}) }] }; }
}
/** Les changements prévus d'une ligne, dans l'ordre : [{ des, montant }]. */
export const prevus = (x) => { const L = []; for (let s = x?.suite; s; s = s.puis) if ("montant" in s.champs) L.push({ des: s.des, montant: s.champs.habituel ?? s.champs.montant }); return L; };
/** La personne renonce au changement prévu : la ligne garde son prix d'aujourd'hui dans les mois pas encore préparés. */
export const sansSuite = (tous, cle, liste, id) => { for (const k of Object.keys(tous)) if (k >= cle && tous[k][liste].some((y) => y.id === id && y.suite)) tous[k] = { ...tous[k], [liste]: tous[k][liste].map((y) => { if (y.id !== id || !y.suite) return y; const { suite, ...z } = y; return z; }) }; };
/** Plusieurs changements prévus d'un coup : un prix de promotion, puis le prix normal. etapes : [{ des, champs }], dans l'ordre des mois. Un changement prévu avant celui-ci est remplacé. */
export function changerEtapes(tous, cle, liste, id, etapes) {
  const x = tous[cle]?.[liste].find((y) => y.id === id), L = [], chaine = (T) => (T.length ? { des: T[0].des, champs: T[0].champs, ...(T.length > 1 ? { puis: chaine(T.slice(1)) } : {}) } : null); if (!x || !etapes.length) return { mois: L };
  for (const k of [cle, ...apresLui(tous, cle)]) {
    const m = tous[k], y = k === cle ? x : jumelle(m, liste, x); if (!y || (k !== cle && (y.unefois || (y.etat === "inclus" && !y.avance)))) continue; const la = etapes.filter((e) => e.des <= k), s = chaine(etapes.filter((e) => e.des > k)); let { suite: _, ...z } = y;
    for (const e of la) z = prendre(z, e, k);
    tous[k] = { ...m, [liste]: m[liste].map((w) => (w === y ? { ...z, ...(s ? { suite: s } : {}) } : w)) }; if (la.length) L.push(k);
  }
  return { mois: L };
}
// Une charge ou un revenu ajouté, corrigé ou supprimé à la main : les mois déjà préparés suivent, sauf là où la personne avait mis autre chose. avant : null si la ligne est neuve. apres : null si elle s'en va. Rend les mois touchés.
export function suivreLigne(tous, cle, liste, avant, apres) {
  const L = [], pareil = (a, b) => (a ?? null) === (b ?? null), seule = (z) => !z || !!z.unefois, part = !seule(avant) && seule(apres), vient = !seule(apres) && (seule(avant) || pareil(avant.montant, null));
  if (seule(avant) && seule(apres)) return L;
  // Elle change de rythme, ou elle n'est pas de tous les mois : chaque mois déjà préparé la range là où elle doit être.
  if (liste !== "depenses" && (avant?.tous || apres?.tous)) {
    const id = (avant || apres).id; for (const k of apresLui(tous, cle)) {
      const m = tous[k], y = jumelle(m, liste, avant || apres); if (y && (y.unefois || tenue(y))) continue; const z = seule(apres) ? null : { ...endormi(apres, k), id }, sans = changerDort(y ? { ...m, [liste]: m[liste].filter((w) => w !== y) } : m, liste, id, () => null);
      if (z && !m.comptes.some((c) => c.id === z.compte)) z.compte = m.comptes[0]?.id ?? null; tous[k] = !z ? sans : tombe(z, k) ? { ...sans, [liste]: [...sans[liste], enAvance({ ...attendue(liste, z), ...(m.genere ? { etat: "avenir" } : {}) }, k)] } : endormir(sans, liste, z); L.push(k);
    }
    return L;
  }
  if (!part && pareil(apres.montant, null)) return L;
  for (const k of apresLui(tous, cle)) {
    const m = tous[k], y = jumelle(m, liste, avant || apres), la = (c) => m.comptes.some((z) => z.id === c); if (y && (y.unefois || tenue(y))) continue;
    if (!y) { if (!vient) continue; const z = { ...attendue(liste, apres), ...(m.genere ? { etat: "avenir" } : {}) }; if (!la(z.compte)) z.compte = m.comptes[0]?.id ?? null; tous[k] = { ...m, [liste]: [...m[liste], z] }; L.push(k); continue; }
    if (part) { if (!pareil(y.montant, avant.montant)) continue; tous[k] = { ...m, [liste]: m[liste].filter((z) => z !== y) }; L.push(k); continue; }
    if (!avant) continue; const C = ["nom", "icone", "montant", "jour", "compte"].filter((c) => !pareil(avant[c], apres[c]) && pareil(y[c], avant[c]) && (c !== "compte" || la(apres[c]))); if (!C.length) continue;
    const n = { ...y }; for (const c of C) if (apres[c] === undefined) delete n[c]; else n[c] = apres[c]; tous[k] = { ...m, [liste]: m[liste].map((z) => (z === y ? n : z)) }; L.push(k);
  }
  return L;
}
// Arrêter une ligne qui revient. Déjà passée ce mois-ci, elle a vraiment été payée : elle reste dans ce mois (gardee) et ne reviendra plus.
export function arreterSuite(tous, cle, liste, id) {
  const m = tous[cle], x = m?.[liste].find((y) => y.id === id); if (!x) return { mois: [], gardee: false }; const gardee = liste === "depenses" ? !!x.ops?.length : estPassee(x), L = [cle];
  tous[cle] = { ...m, [liste]: gardee ? m[liste].map((y) => (y === x ? { ...y, unefois: true } : y)) : m[liste].filter((y) => y !== x) };
  for (const k of apresLui(tous, cle)) { if (x.tous) tous[k] = changerDort(tous[k], liste, x.id, () => null); const n = tous[k], y = jumelle(n, liste, x); if (!y || y.unefois || (liste === "depenses" ? y.ops?.length : tenue(y))) continue; tous[k] = { ...n, [liste]: n[liste].filter((z) => z !== y) }; L.push(k); }
  return { mois: L, gardee };
}
// Un compte s'en va : ses lignes et sa part des postes passent aux autres. Seul son solde disparaît du total.
export function retirerComptes(mois, partis) {
  const loin = new Set(partis), comptes = mois.comptes.filter((c) => !loin.has(c.id)), a = comptes[0]?.id ?? null, ligne = (x) => (loin.has(x.compte) ? { ...x, compte: a } : x);
  return {
    ...mois, comptes, charges: mois.charges.map(ligne), revenus: mois.revenus.map(ligne), ...(mois.dort ? { dort: { charges: (mois.dort.charges || []).map(ligne), revenus: (mois.dort.revenus || []).map(ligne) } } : {}),
    depenses: mois.depenses.map((d) => { const L = comptesDe(d).filter((c) => !loin.has(c)); return { ...mettreComptes(d, L.length ? L : [a]), ops: (d.ops || []).map(({ compte, ...o }) => (compte && !loin.has(compte) ? { ...o, compte } : o)) }; }),
    virementsFaits: (mois.virementsFaits || []).filter((v) => !loin.has(v.de) && !loin.has(v.vers)),
  };
}

// Ce qui manque pour valider une étape. Texte vide = l'étape peut passer au vert.
export function manquePour(etape, mois) {
  if (etape === "comptes") {
    if (!mois.comptes.length) return "Ajoute au moins un compte";
    const n = mois.comptes.filter((c) => c.solde === null || c.solde === undefined).length;
    return !n ? "" : mois.comptes.length === 1 ? "Écris ton solde" : `${n} solde${n > 1 ? "s" : ""} à écrire`;
  }
  if (etape === "matelas") return mois.matelas === null || mois.matelas === undefined ? "Choisis ton matelas" : "";
  const nom = { charges: "charge", depenses: "budget", revenus: "revenu" }[etape];
  const liste = mois[etape], champ = etape === "depenses" ? "budget" : "montant";
  const n = liste.filter((x) => x[champ] === null || x[champ] === undefined).length;
  if (n) return `${n} ${nom}${n > 1 ? "s" : ""} sans montant`;
  const c = etape === "revenus" ? liste.filter((r) => !r.etat).length : 0;
  return c ? `${c} revenu${c > 1 ? "s" : ""} à confirmer` : "";
}

// Un mois commencé en cours de route : on demande ce qui reste à dépenser, pas le mois entier.
export const entame = (mois, jour = new Date()) => !mois.genere && mois.cle === cleMois(jour) && jour.getDate() > 8;
// Les étapes remplies mais pas encore validées : tout y est, il ne manque que l'accord de la personne.
// Une étape vide n'en fait pas partie : « aucune charge » est une réponse à donner soi-même. Sans les comptes, rien. doute(etape) : une question attend, l'étape est à ouvrir.
export function etapesRemplies(mois, parcours, doute = () => false) {
  const L = etapesDe(parcours).filter((e) => !mois.etapes[e] && !manquePour(e, mois) && (e === "matelas" || mois[e].length > 0) && !doute(e));
  return (mois.etapes.comptes && !manquePour("comptes", mois)) || L.includes("comptes") ? L : [];
}
// Passe ces étapes au vert. Des dépenses validées en cours de mois ne valent que pour la fin du mois (partiel, le jour où elles l'ont été ; true dans les mois plus anciens).
export function validerEtapes(mois, liste, jour = new Date()) {
  const { partiel, ...m } = mois, dep = liste.includes("depenses") && !mois.genere, part = dep ? entame(mois, jour) : partiel;
  return { ...m, etapes: { ...mois.etapes, ...Object.fromEntries(liste.map((e) => [e, 1])) }, ...(part ? { partiel: dep ? dateIso(jour) : part } : {}) };
}

// Météo du mois : la même information que le montant, en un coup d'œil.
export const meteo = (b) => (b.finApres < 0 ? "orage" : b.finApres < Math.max(b.matelas, 5000) || b.creux ? "nuage" : "soleil"); // sans rien ou presque qui rentre, jamais « beau temps »
