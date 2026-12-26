// « Combien je peux mettre de côté ? » : la même réponse partout, avec ce que les comptes peuvent donner aujourd'hui et ce qui attend la paye.
// Le calcul vient de calculs/epargne.js, par bilanDe : c'est aussi celui de l'écran.
import { E, bilanDe, moisReel, moisNom, parcours } from "../etat.js";
import { eur } from "../ui.js";
import { leJourDe, leRelais } from "./moisparle.js";
import { motDuTrop } from "./semaine2-1.js";

const debutDe = (m) => (m.cle === moisReel() ? "Ce mois-ci" : `En ${moisNom(m.cle)}`);
/** « « Salaire », le 28 » ; « « CAF » » si son jour n'est pas connu. */
const laPaye = (p, m) => `« ${p.nom} »${p.jour ? `, ${leJourDe(p.jour, m)}` : ""}`;
/** Sans le jour d'un revenu, aucun montant n'est juste : on le demande. */
export const quelJour = (b) => `Dis-moi d’abord quel jour arrive « ${b.sansJour.nom} », par exemple « ${b.sansJour.nom} le 28 ». Je calcule ce que tu peux mettre de côté juste après.`;
/** Ce qui est possible maintenant, puis ce qui attend. b : bilanDe(m). */
export function combien(b, m, { encore = false } = {}) {
  if (b.sansJour) return quelJour(b); const mat = eur(b.matelas), x = b.maintenant ?? b.resteAPlacer, y = b.attend || 0, plus = encore ? "encore " : "", garde = b.jusqua ? ` Le reste doit te servir jusqu’à « ${b.jusqua.nom} », ${leRelais(b.jusqua)}.` : "";
  // Un mois préparé d'avance, alors que celui du calendrier est là : rien ne peut partir aujourd'hui.
  if (m.cle > moisReel() && E.mois[moisReel()]) return x + y ? `En ${moisNom(m.cle)}, tu pourras mettre ${eur(x + y)} de côté en gardant ton matelas de ${mat}.${garde}` : "";
  if (x && !y) return `${encore ? "Tu" : `${debutDe(m)}, tu`} peux ${plus}mettre ${eur(x)} de côté en gardant ton matelas de ${mat}.${garde}`;
  if (x) return `Maintenant, tu peux ${plus}mettre ${eur(x)} de côté en gardant ton matelas de ${mat}. ${b.paye?.jour ? "Après" : "Une fois arrivé"} ${laPaye(b.paye, m)} : encore ${eur(y)}.${garde}`;
  return y ? `Rien pour l’instant : attends ${laPaye(b.paye, m)}. Tu pourras alors mettre ${eur(y)} de côté, en gardant ton matelas de ${mat}.${garde}` : "";
}
/** La réponse entière. fait : ce qui est déjà parti. voulu : la somme qu'elle voudrait mettre, « les 4 401 tout de suite ». */
export function direEpargne(m, { voulu = 0, fait = false } = {}) {
  const b = bilanDe(m);
  // « Combien j’ai mis de côté ? » : ce qui est fait, pas ce qui est possible.
  if (fait && !b.gel) return b.dejaPlace ? `${eur(b.dejaPlace)} déjà mis de côté en ${moisNom(m.cle)}.` : `Tu n’as rien noté de côté en ${moisNom(m.cle)}.`;
  if (b.gel) return b.dejaPlace ? `${eur(b.dejaPlace)} mis de côté${b.gelReste ? `, encore ${eur(b.gelReste)} gelés` : `, ce sont les ${eur(b.gel)} que tu avais gelés`}. Fin de mois : ${eur(b.finApres)}.` : `${eur(b.gel)} gelés, fin de mois : ${eur(b.finApres)}.`;
  const dit = combien(b, m, { encore: !!b.dejaPlace }), x = b.maintenant ?? b.resteAPlacer, y = b.attend || 0;
  if (b.sansJour) return `${b.dejaPlace ? `${eur(b.dejaPlace)} déjà mis de côté. ` : ""}${dit}`;
  if (voulu > 0 && dit) return voulu <= x ? `Oui, ${eur(voulu)} maintenant, ça passe : tu gardes ton matelas de ${eur(b.matelas)}.${x - voulu >= 100 ? ` Tu peux aller jusqu’à ${eur(x)}.` : ""}` : `${voulu <= x + y ? "Pas tout de suite." : `Non, ${eur(voulu)}, c’est trop pour tes comptes.`} ${dit}`;
  if (voulu > 0) return `Non, pas ${eur(voulu)}. ${rien(b)}`;
  return `${b.dejaPlace && !b.trop ? `${eur(b.dejaPlace)} déjà mis de côté. ` : ""}${dit || rien(b)}`;
}
const rien = (b) => (b.trop ? `Tu as déjà mis ${eur(b.dejaPlace)} de côté. ${motDuTrop(b)}` : b.dejaPlace ? `Tu as déjà mis ${eur(b.dejaPlace)} de côté : c’est le montant conseillé, ou plus.` : b.jusqua && b.finApres > b.matelas ? `Rien ce mois-ci : ce qui reste doit te servir jusqu’à « ${b.jusqua.nom} », ${leRelais(b.jusqua)}, en gardant ton matelas de ${eur(b.matelas)}.` : `Rien ce mois-ci : on protège d’abord ton matelas de ${eur(b.matelas)}.`);
/** « 200 euros », répondu à « tu veux toujours garder combien ? » : c’est le matelas, puis la réponse attendue (qui garde la somme : sinon elle redemanderait). */
export const matelasDit = (a) => (a.nom === "lire" && a.args.quoi === "epargne" && a.args.montant > 0 ? [{ nom: "matelas", args: { montant: a.args.montant } }, a] : a);
/** Pas encore de matelas : sans lui, aucun chiffre n'est juste. */
export const sansMatelas = (m) => parcours() !== "budget" && m.genere && m.matelas === null && !(m.gel > 0) && m.cle >= moisReel();
export const DEMANDE = "Tu veux toujours garder combien sur ton compte, au cas où ? C’est ton matelas. Je calcule le reste juste après.", MATELAS = [10000, 20000, 30000, 50000];
