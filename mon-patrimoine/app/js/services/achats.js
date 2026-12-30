// L'abonnement. À l'essai, l'achat est simulé et annoncé comme tel. Sur le site public, la vente est fermée : la démo reste ouverte, aucun prix ne s'affiche.
// Le vrai paiement (Stripe) se branchera ici, avec tout ce que la loi demande avec : la liste est dans docs/ouvrir-la-vente.md.
import { ESSAI } from "../essai.js";
import { E, maj } from "../etat.js";
import { declaration } from "../calculs/retractation.js";
import { activer, resteDuCadeau } from "../calculs/niveaux.js";

export const simulation = () => ESSAI;
/** Peut-on s'abonner ici ? */
export const vente = () => simulation();
const UN_AN = 365 * 864e5, UN_MOIS = 30 * 864e5;
export async function acheter(quoi) {
  if (!vente()) return { ok: false, message: "L’abonnement n’est pas encore ouvert. Essaie la démo en attendant." };
  // Un an repris avant la fin, ou un abonnement pris pendant les mois offerts, part de la date de fin : aucun jour n'est perdu.
  const le = Date.now(), reste = E.abo.actif && ["annuel", "offert"].includes(E.abo.base) ? Date.parse(E.abo.expire) || 0 : 0, debut = Math.max(le, reste);
  maj(() => { E.abo = { actif: true, source: "simulation", base: quoi, expire: new Date(debut + (quoi === "annuel" ? UN_AN : UN_MOIS)).toISOString(), achat: le, commande: null, vu: le }; }); return { ok: true };
}
/** Renoncer au contrat dans les 14 jours : la déclaration est gardée avec sa date, et l'abonnement s'arrête. */
export async function renoncer({ nom, mail }) {
  const le = Date.now(), { achat, commande, base } = E.abo, texte = declaration({ nom, mail, commande, achat, le });
  maj(() => { const garde = garder(le); E.abo = { ...E.abo, actif: false, expire: null, vu: le, ...garde, renonce: { le: new Date(le).toISOString(), reference: null, etat: "simulation", adresse: mail, accuse: false, texte, base } }; }); return E.abo.renonce;
}
export const finSimulation = () => maj(() => { const le = Date.now(); E.abo = { actif: false, source: null, base: null, expire: null, vu: le, ...garder(le) }; });
// Arrêter un abonnement payé ne fait pas perdre les deux mois gagnés : ils prennent la suite.
function garder(le) { const r = resteDuCadeau(E.chemin.cadeau, E.abo, le); if (r) E.chemin = { ...E.chemin, cadeau: r.cadeau }; return r?.abo || {}; }
/** Les deux mois offerts par les niveaux, une fois par personne. L'écran vérifie que le niveau est atteint. */
export const activerCadeau = () => maj(() => { if (E.chemin.cadeau) return; const { renonce } = E.abo, r = activer(E.abo, Date.now()); E.abo = { ...r.abo, ...(renonce ? { renonce } : {}) }; E.chemin = { ...E.chemin, cadeau: r.cadeau }; });
