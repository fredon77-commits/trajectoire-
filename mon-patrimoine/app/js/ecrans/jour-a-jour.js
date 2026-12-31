// « Jour après jour » : ce qu'il y aura sur les comptes chaque soir, jusqu'à la fin du mois, et le jour où c'est le plus bas. La même fin que le grand chiffre du haut.
import { M, B, moisNom, moisReel, parcours, compteNom, soldesDuJourDe } from "../etat.js";
import { jourAJour, lePlusBas } from "../calculs/jour-a-jour.js";
import { leJour, somme } from "../calculs/budget.js";
import { h, ico, eur, agir, aller, calme } from "../ui.js";
import { trajet } from "./graphes.js";

const noms = (L) => L.slice(0, 2).map((x) => `« ${h(x.nom)} »`).join(" et ") + (L.length > 2 ? ` et ${L.length - 2} autre${L.length > 3 ? "s" : ""}` : "");
/** b : le bilan que la page affiche déjà. "" quand il n'y a rien à montrer. */
export function carteJours(m, b) {
  const X = jourAJour(m, { b }); if (!X) return ""; const [an, mo] = m.cle.split("-").map(Number), t = (j) => +new Date(an, mo - 1, j, 20), { bas, fin, apres } = X, nom = moisNom(m.cle), dernier = X.S.at(-1).j, neg = bas.v < 0;
  const suite = bas.j === dernier ? `C’est le dernier soir du mois${neg ? "" : " : ton argent descend doucement, sans creux avant"}.` : apres ? `Le lendemain, « ${h(apres.nom)} » arrive : ${eur(apres.montant)}.` : `Ensuite ça remonte, jusqu’à ${eur(fin)} fin ${nom}.`;
  const manque = X.attendus.length ? `<p class="aide">${ico("info", 16)} <span>${noms(X.attendus)}, pas encore arrivé${X.attendus.length > 1 ? "s" : ""} : je ${X.attendus.length > 1 ? "les compte" : "le compte"} le dernier soir. Si ça tarde, il manquera ${eur(somme(X.attendus, (r) => r.montant))}.</span></p>` : "", dates = X.sansDate.length ? `<p class="aide">${ico("info", 16)} <span>${noms(X.sansDate)} : je ne connais pas le jour, je l${X.sansDate.length > 1 ? "es retire" : "’enlève"} dès aujourd’hui.</span></p>` : "";
  return `<div class="titre-bloc" data-k="t-jours"><h2>Jour après jour</h2><span>jusqu’au ${dernier}</span></div><div class="carte jj" data-k="jours" data-suivi><div class="jj-t"><small>Ton point le plus bas, ${leJour(bas.j)} au soir</small><b class="tres-gros ${neg ? "moins" : ""}">≈\u00a0${neg ? "−" : ""}${eur(Math.abs(bas.v), { rond: true })}</b></div><div class="s-lu" data-k="jj-lu" data-libre="lu" aria-hidden="true"></div>
  ${trajet(X.S.map((x) => ({ t: t(x.j), v: x.v })), { ton: neg ? "moins" : "plus", cle: "jours", haut: 120, nom: "Sur tes comptes le soir", points: bas.j === dernier ? [] : [{ t: t(bas.j), v: bas.v, type: "vente" }], ...(neg ? { repere: { v: 0, nom: "Zéro" } } : {}) })}
  <p class="jj-dit">${suite} Charges, revenus et dépenses prévues compris.</p>${manque}${dates}${basParCompte(m)}</div>`;
}
/** Le soir le plus bas de chaque compte, quand il y en a plusieurs. Rien dans « Mon budget ». */
function basParCompte(m) {
  if (parcours() === "budget" || m.cle !== moisReel() || m.comptes.length < 2 || m.comptes.some((c) => !Number.isFinite(c.solde))) return ""; const L = lePlusBas(m, { ici: soldesDuJourDe(m) }); if (!L.length) return "";
  return `<div class="mc-ou" data-k="jj-cpt"><b>Au plus bas, compte par compte</b>${L.map((x) => `<p><span>${h(compteNom(x.id, m))}, ${leJour(x.j)}</span><b class="${x.v < 0 ? "moins" : ""}">≈\u00a0${x.v < 0 ? "−" : ""}${eur(Math.abs(x.v), { rond: true })}</b></p>`).join("")}<small>Avant les virements que tu n’as pas encore notés.</small></div>`;
}
/** Y a-t-il quelque chose à montrer aujourd'hui ? */
export const aDesJours = () => !!M()?.genere && !!jourAJour(M(), { b: B() });
agir({ "jours-voir": () => { aller("mois", {}, { racine: true }); setTimeout(() => document.querySelector('[data-k="t-jours"]')?.scrollIntoView?.({ block: "start", behavior: calme() ? "instant" : "smooth" }), 350); } });
