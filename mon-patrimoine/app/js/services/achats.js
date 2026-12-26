// L'abonnement. À l'essai, l'achat est simulé et annoncé comme tel. Sur le site public, la vente est fermée : la démo reste ouverte, aucun prix ne s'affiche.
// Le vrai paiement (Stripe) se branchera ici, avec tout ce que la loi demande avec : la liste est dans docs/ouvrir-la-vente.md.
import { ESSAI } from "../essai.js";
import { E, maj } from "../etat.js";
import { declaration } from "../calculs/retractation.js";

export const simulation = () => ESSAI;
/** Peut-on s'abonner ici ? */
export const vente = () => simulation();
const UN_AN = 365 * 864e5, UN_MOIS = 30 * 864e5;
export async function acheter(quoi) {
  if (!vente()) return { ok: false, message: "L’abonnement n’est pas encore ouvert. Essaie la démo en attendant." };
  const le = Date.now(); maj(() => { E.abo = { actif: true, source: "simulation", base: quoi, expire: new Date(le + (quoi === "annuel" ? UN_AN : UN_MOIS)).toISOString(), achat: le, commande: null, vu: le }; }); return { ok: true };
}
/** Renoncer au contrat dans les 14 jours : la déclaration est gardée avec sa date, et l'abonnement s'arrête. */
export async function renoncer({ nom, mail }) {
  const le = Date.now(), { achat, commande, base } = E.abo, texte = declaration({ nom, mail, commande, achat, le });
  maj(() => { E.abo = { ...E.abo, actif: false, expire: null, vu: le, renonce: { le: new Date(le).toISOString(), reference: null, etat: "simulation", adresse: mail, accuse: false, texte, base } }; }); return E.abo.renonce;
}
export const finSimulation = () => maj(() => { E.abo = { actif: false, source: null, base: null, expire: null, vu: Date.now() }; });
