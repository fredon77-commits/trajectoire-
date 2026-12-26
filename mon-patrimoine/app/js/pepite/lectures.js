// Ce que Pépite répond sur l'argent des comptes : aujourd'hui, un jour précis, le creux avant la paye. Les chiffres viennent des mêmes calculs que l'écran (calculs/budget.js).
import * as Etat from "../etat.js";
import { decaler, depense, enRetard, estPassee, joursRestants, jusquau, leJour, parJour, soldeNote, somme, tenable } from "../calculs/budget.js";
import { eur } from "../ui.js";
import { comptesLus, trouverLignes } from "./actions.js";
import { leDate } from "./periodes.js";
import { leJourDe } from "./moisparle.js";

const { moisReel, moisNom, moisFini, bilanDe, jusquauDe, soldesDuJourDe, compteNom, auj } = Etat, cap = (s) => s[0].toUpperCase() + s.slice(1), enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || ""), sien = (nom) => `« ${nom} »`;
const finMois = (m) => `fin ${moisNom(m.cle)}`, finira = (v) => (v < 0 ? `il te manquera ${eur(-v)}` : `il te restera ${eur(v)}`);
// Le compte d'une ligne ; sans compte connu, c'est le premier, comme dans le bilan.
const ouEst = (x, m) => (m.comptes.some((c) => c.id === x.compte) ? x.compte : m.comptes[0]?.id);
/** Aujourd'hui, vu du mois : le 1er pour un mois pas encore commencé. */
export function ici(m) { return m.cle > moisReel() ? 1 : +auj().slice(8); }
// Un mois préparé d'avance n'a pas l'argent d'aujourd'hui : c'est celui du calendrier qui l'a.
const present = (m, E) => (m.cle > moisReel() && E.mois[moisReel()]?.comptes.length ? E.mois[moisReel()] : m);

/* --- combien il y a sur mes comptes --- */
function dateDes(L) { const D = L.map((c) => c.soldeLe).filter(Boolean).sort(); return D.length === L.length && D[0] === D.at(-1) ? { le: D[0], un: true } : D.length ? { le: D[0], un: false } : null; }
/** Les soldes d'aujourd'hui, compte par compte : le dernier noté, et tout ce qui a bougé depuis. bouge : au moins un a changé. */
export function duJour(m, C = m.comptes) {
  const J = moisFini(m) || C.some((c) => !Number.isFinite(c.solde)) ? null : soldesDuJourDe(m), V = Object.fromEntries(C.map((c) => [c.id, J ? J[c.id] : c.solde])); return { V, bouge: C.some((c) => V[c.id] !== soldeNote(m, c)) };
}
export function soldes(a, m0, E) {
  const m = present(m0, E), P = m.comptes.filter((c) => c.solde !== null), V = a.nom ? comptesLus(a.nom, m, E) : []; if (!m.comptes.length) return "Tu n’as pas encore de compte.";
  const L = V.length === 1 ? V : P; if (V.length === 1 && V[0].solde === null) return `Le solde de « ${compteNom(V[0].id, m)} » n’est pas encore rempli.`; if (!L.length) return "Tes soldes ne sont pas encore remplis.";
  const J = moisFini(m) || L.some((c) => !Number.isFinite(c.solde)) ? null : soldesDuJourDe(m), D = dateDes(L), quand = D ? (D.le === auj() && D.un ? ", notés aujourd’hui" : D.un ? `, du ${leDate(D.le).slice(3)}` : "") : "", seul = L.length === 1, estime = L.some((c) => c.estime);
  // Rien n'a bougé depuis : le dernier solde est la réponse.
  const note = (c) => soldeNote(m, c); if (!J || L.every((c) => J[c.id] === note(c))) { const du = quand.replace(", notés", ", noté"); return V.length === 1 ? `Sur « ${compteNom(L[0].id, m)} », ton dernier solde est de ${eur(note(L[0]))}${du}.` : `D’après tes derniers soldes${estime ? " estimés" : quand} : ${L.map((c) => `${compteNom(c.id, m)} ${eur(note(c))}`).join(", ")}${seul ? "" : `. En tout ${eur(somme(L, note))}`}.`; }
  const passees = m.charges.filter((x) => !estPassee(x) && x.montant && x.jour && x.jour <= ici(m) && m.cle === moisReel() && L.some((c) => c.id === ouEst(x, m))), oubli = passees.length ? ` Pas encore coché${passees.length > 1 ? "es" : "e"} : ${enListe(passees.slice(0, 3).map((x) => `${sien(x.nom)}, ${leJour(x.jour)}`))}.` : "";
  const tete = seul ? `D’après ce qui est noté, il y a ${eur(J[L[0].id])} sur « ${compteNom(L[0].id, m)} » aujourd’hui. Ton dernier solde${D ? `, du ${leDate(D.le).slice(3)}` : ""} : ${eur(note(L[0]))}.` : `D’après ce qui est noté, aujourd’hui : ${L.map((c) => `${compteNom(c.id, m)} ${eur(J[c.id])}`).join(", ")}. En tout ${eur(somme(L, (c) => J[c.id]))}.${D ? ` ${D.un ? "Tes derniers soldes datent" : "Ton plus vieux solde date"} du ${leDate(D.le).slice(3)}.` : ""}`;
  return `${tete}${oubli}`;
}

/* --- combien il y aura le 9 --- */
export function soldeLe(a, m0, E) {
  if (!a.jour) return soldes(a, m0, E); // sans jour, c’est le solde d’aujourd’hui
  const cle = a.cle || m0.cle, m = E.mois[cle]; if (!m?.genere) return `${cap(moisNom(cle))} n’est pas encore préparé : je n’ai pas de chiffre pour ${leJour(a.jour)}.`;
  const j = ici(m), long = j + joursRestants(cle) - 1, k = Math.min(a.jour, long), V = a.nom ? comptesLus(a.nom, m, E) : [], c = V.length === 1 ? V[0].id : null; if (!Number.isFinite(somme(m.comptes, (x) => x.solde ?? NaN))) return "Il me faut d’abord les soldes de tes comptes.";
  const J = soldesDuJourDe(m), base = c ? J[c] : somme(m.comptes, (x) => J[x.id]), la = (x) => !c || ouEst(x, m) === c, futur = cle > moisReel(), le = (x) => (x.jour ? Math.min(x.jour, long) : 0);
  const R = m.revenus.filter((x) => !estPassee(x) && x.montant && la(x)), entre = R.filter((x) => (futur ? le(x) >= 1 : le(x) > j) && le(x) <= k), tard = R.filter((x) => !futur && le(x) <= j), C = m.charges.filter((x) => !estPassee(x) && x.montant && la(x)), sort = C.filter((x) => x.jour && le(x) <= k), sans = C.filter((x) => !x.jour), v = base + somme(entre, (x) => x.montant) - somme(sort, (x) => x.montant);
  const noms = (L) => enListe([...L.slice(0, 4).map((x) => sien(x.nom)), ...(L.length > 4 ? [`${L.length - 4} de plus`] : [])]), compte = [entre.length && `il entre ${eur(somme(entre, (x) => x.montant))} (${noms(entre)})`, sort.length && `il sort ${eur(somme(sort, (x) => x.montant))} (${noms(sort)})`].filter(Boolean);
  return `${cap(leJour(k))} ${moisNom(cle)}, il devrait y avoir ${eur(v)} sur ${c ? `« ${compteNom(c, m)} »` : m.comptes.length > 1 ? "tes comptes" : "ton compte"}, avant tes dépenses courantes. Aujourd’hui : ${eur(base)}.${compte.length ? ` D’ici là, ${enListe(compte)}.` : ""}${sans.length ? ` Je n’ai pas le jour de ${enListe([...sans.slice(0, 3).map((x) => sien(x.nom)), ...(sans.length > 3 ? [`${sans.length - 3} ${sans.length > 4 ? "autres charges" : "autre charge"}`] : [])])} : ${sans.length > 1 ? "ces charges ne sont pas comptées" : "cette charge n’est pas comptée"}.` : ""}${tard.length ? ` Je ne compte pas ${enListe(tard.slice(0, 3).map((x) => sien(x.nom)))} : le jour n’est pas sûr.` : ""}`;
}

/* --- à découvert, maintenant ou plus tard --- */
/** a.quand "ici" : « je suis à découvert, là ? ». Sinon le creux d'avant le prochain revenu, puis la fin du mois : les chiffres de l'écran. */
export function decouvert(a, m0, E) {
  if (a.quand === "ici" && a.nom) { const m = present(m0, E), c = comptesLus(a.nom, m, E)[0], J = c && m.comptes.every((x) => Number.isFinite(x.solde)) ? soldesDuJourDe(m) : null, f = c && bilanDe(m).parCompte.find((x) => x.id === c.id)?.apres; if (J) return `${J[c.id] < 0 ? "Oui" : "Non"}, d’après ce qui est noté : il y a ${eur(J[c.id])} sur « ${compteNom(c.id, m)} » aujourd’hui.${Number.isFinite(f) ? ` ${cap(finMois(m))}, il y ${f < 0 ? "manquera" : "restera"} ${eur(Math.abs(f))}.` : ""}`; }
  const m = a.quand === "ici" ? present(m0, E) : m0, b = bilanDe(m), v = b.finApres, T = jusquauDe(m), creux = T?.revenu && T.reste < 0 ? T : null, plusieurs = m.comptes.length > 1;
  const J = m.comptes.every((c) => Number.isFinite(c.solde)) && m.cle >= moisReel() ? soldesDuJourDe(m) : null, rouges = J ? m.comptes.filter((c) => J[c.id] < 0) : [], total = J ? somme(m.comptes, (c) => J[c.id]) : 0, avant = creux ? `avant ${sien(creux.revenu.nom)}, ${leJourDe(creux.au, m)}, il te manquerait ${eur(-creux.reste)}` : "";
  const deja = rouges.length ? (plusieurs ? enListe(rouges.map((c) => `« ${compteNom(c.id, m)} » est à ${eur(J[c.id])}`)) : `ton compte est à ${eur(J[rouges[0].id])}`) : "";
  if (a.quand === "ici" && J) return `${deja ? `Oui, d’après ce qui est noté : ${deja} aujourd’hui.` : `Non, d’après ce qui est noté : il y a ${eur(total)} sur ${plusieurs ? "tes comptes" : "ton compte"} aujourd’hui.`}${avant ? ` ${deja ? cap(avant) : `Mais ${avant}`}.` : ""} ${cap(finMois(m))}, ${finira(v)}.`;
  const sous = b.parCompte.filter((c) => c.apres < 0 && b.parCompte.length > 1), lim = a.montant ? Math.abs(a.montant) : 0, trou = Math.max(v < 0 ? -v : 0, creux ? -creux.reste : 0), limite = lim ? `${trou > lim ? ` C’est plus que les ${eur(lim, { clair: true })} de ton découvert autorisé.` : ""} Même autorisé, un découvert peut te coûter des intérêts.` : ""; // jamais « ça reste dans les 400 € » : elle ne sait pas ce qui n’est pas noté
  const enPlus = deja ? ` Et aujourd’hui, ${deja}.` : "";
  if (avant) return `Oui, d’après ce que tu as noté : ${avant}, charges payées. ${cap(finMois(m))}, ${finira(v)}.${enPlus}${limite}`;
  if (v < 0) return `Oui, d’après ce que tu as noté : ${finMois(m)}, il te manquera ${eur(-v)}.${enPlus}${limite}`;
  const tete = lim ? `D’après ce que tu as noté : ${finMois(m)}, il te restera ${eur(v)}. Tes ${eur(lim, { clair: true })} autorisés, je ne les garde pas.` : `Non, d’après ce que tu as noté : ${finMois(m)}, il te restera ${eur(v)}.`;
  return `${tete}${enPlus}${sous.length ? ` Mais il manquera ${enListe(sous.map((c) => `${eur(-c.apres)} sur « ${compteNom(c.id, m)} »`))} : un virement entre tes comptes suffit.` : ""}`;
}

/* --- par jour : à l'euro inférieur, comme l'écran --- */
const euros = (c) => Math.floor(c / 100) * 100;
export function parJourDit(m) {
  const b = bilanDe(m), n = joursRestants(m.cle), t = m.cle >= moisReel() ? jusquauDe(m) : null;
  if (t?.serre && !t.revenu && t.attendus.length) { const du = somme(t.attendus, (r) => r.montant), x = euros(t.parJour), des = t.attendus.length > 1; return `Tant que ${des ? "tes revenus" : "ton revenu"} de ${eur(du)} ${des ? "ne sont pas arrivés" : "n’est pas arrivé"}, ${t.reste < 0 ? `il te manquerait ${eur(-t.reste)}` : `il te reste ${eur(t.reste)}${x && n > 1 ? `, soit ${eur(x)} par jour` : " en tout"}`}, charges payées.`; }
  if (b.finApres < 0) { const x = euros(tenable(b, m.cle)); return x ? `Pour ne pas passer sous zéro, vise ${eur(x)} par jour au plus.` : b.sansDepenser < 0 ? `Même sans autre dépense, il te manquerait ${eur(-b.sansDepenser)} ${finMois(m)}.` : `Pour ne pas passer sous zéro, il te reste ${eur(b.sansDepenser)} à dépenser en tout.`; }
  if (!b.resteBudgets) return "Tes budgets du mois sont utilisés : il ne reste rien de prévu à dépenser."; const x = euros(parJour(b, m.cle));
  return `Il te reste ${eur(b.resteBudgets)} de dépenses prévues${n < 2 ? ", et c’est le dernier jour du mois" : x ? `, soit ${eur(x)} par jour` : ` pour ${n} jours`}.`;
}

/* --- sans un revenu, ou sans une dépense --- */
export function sansLignes(noms, m, v) {
  const L = [], flou = []; for (const nom of noms) { const T = trouverLignes(nom, m), S = T.filter((y) => y.sur), y = S.length === 1 ? S[0] : T.length === 1 ? T[0] : null; if (!y) flou.push({ nom, T }); else if (!L.some((z) => z.x === y.x)) L.push(y); }
  if (flou.length) return flou[0].T.length ? `Tu as plusieurs lignes qui ressemblent à « ${flou[0].nom} » : ${enListe(flou[0].T.map((z) => z.x.nom))}. Dis-moi laquelle.` : `Je ne trouve pas « ${flou[0].nom} » dans ton mois. ${cap(finMois(m))}, ${finira(v)}.`;
  const tard = L.filter(({ l, x }) => l === "revenus" && !x.montant && x.suite); if (tard.length === L.length) return `${enListe(tard.map((y) => sien(y.x.nom)))} ${tard.length > 1 ? "arrivent" : "arrive"} plus tard : ${tard.length > 1 ? "ils ne sont pas comptés" : "il n’est pas compté"} ce mois-ci. ${cap(finMois(m))}, ${finira(v)}.`;
  const vaut = ({ l, x }) => (l === "depenses" ? Math.max(0, (x.budget || 0) - depense(x)) : x.montant) || 0, deja = L.filter(({ l, x }) => l === "revenus" && estPassee(x)), R = L.filter((y) => !deja.includes(y)), w = v + somme(R, (y) => (y.l === "revenus" ? -1 : 1) * vaut(y)), la = deja.length ? `${enListe(deja.map((y) => sien(y.x.nom)))} ${deja.length > 1 ? "sont déjà arrivés" : "est déjà arrivé"}, ${eur(somme(deja, vaut))}. ` : "";
  if (!R.length) return `${la}${cap(finMois(m))}, ${finira(v)}.`;
  return `${la}Sans ${R.map((y) => `${sien(y.x.nom)}, ${eur(vaut(y))}`).join(", ni ")}, ${w < 0 ? `il te manquerait ${eur(-w)}` : `il te resterait ${eur(w)}`} ${finMois(m)}. Avec, ${finira(v)}.`;
}

/* --- les charges d'un compte --- */
export function chargesDuCompte(id, m) {
  const L = m.charges.filter((x) => ouEst(x, m) === id), nom = `« ${compteNom(id, m)} »`; if (!L.length) return `Je n’ai aucune charge notée sur ${nom}.`; const T = [...L].sort((x, y) => (y.montant || 0) - (x.montant || 0));
  return `${eur(somme(L, (x) => x.montant))} de charges sur ${nom} : ${enListe(T.slice(0, 4).map((x) => `${x.nom} ${eur(x.montant || 0)}`))}${L.length > 4 ? `, et ${L.length - 4} de plus` : ""}.`;
}

/* --- un mois terminé dont une paye n'a jamais été cochée --- */
/** Ce qui était attendu et n'est pas marqué comme arrivé : { texte, reste }. Vide si tout est là. */
export function jamaisArrives(m) { return m.revenus.filter((r) => !estPassee(r) && r.montant > 0); }
export function sansPaye(m, v) { const L = jamaisArrives(m); if (!L.length) return ""; const t = somme(L, (r) => r.montant), w = v - t; return ` En ${moisNom(m.cle)}, ${enListe(L.slice(0, 3).map((r) => sien(r.nom)))}, ${eur(t)}, ${L.length > 1 ? "ne sont pas marqués arrivés" : "n’est pas marqué arrivé"} : sans ${L.length > 1 ? "eux" : "ça"}, il t’${w < 0 ? `aurait manqué ${eur(-w)}` : `en serait resté ${eur(w)}`}. C’est tombé ? Dis-moi « ${L[0].nom} est arrivé » et je le marque.`; }
