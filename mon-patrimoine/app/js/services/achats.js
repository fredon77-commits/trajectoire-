import { ESSAI } from "../essai.js";
import { CONFIG } from "../config.js";
import { E, maj } from "../etat.js";
import { greffon, natif } from "./natif.js";
import { appel } from "./api.js";
import { dire } from "../ui.js";
// Abonnement Google Play. Hors de l'appli Android, l'achat est une simulation, annoncée comme telle.
const NP = () => greffon("NativePurchases");
export const simulation = () => ESSAI || !natif();
export const offres = { mensuel: null, annuel: null };   // prix réels renvoyés par Google Play
const A = CONFIG.abonnement;

export async function chargerOffres() {
  if (!NP()) return offres;
  const { products = [] } = await NP().getProducts({ productIdentifiers: [A.produit], productType: "subs" });
  for (const k of ["mensuel", "annuel"]) { const p = products.find((x) => [x.planIdentifier, x.basePlanId, x.identifier].includes(A[k].base)); if (p) offres[k] = { texte: p.priceString, prix: p.price }; }
  return offres;
}
// Google Play : "1" = payé. Tout autre état (en attente, inconnu) n'ouvre rien.
const paye = (t) => String(t?.purchaseState ?? "") === "1";
const ouvrir = (base, source, expire = null) => maj(() => { E.abo = { actif: true, source, base, expire, vu: Date.now() }; });
export async function acheter(quoi) {
  if (simulation()) { ouvrir(quoi, "simulation"); return { ok: true }; }
  if (!NP()) return { ok: false, message: "Google Play ne répond pas. Vérifie que tu es connecté, puis réessaie." };
  try {
    const t = await NP().purchaseProduct({ productIdentifier: A.produit, planIdentifier: A[quoi].base, productType: "subs", quantity: 1 });
    if (!paye(t)) return { ok: false, attente: true, message: "Paiement en attente. L’accès s’ouvrira dès que Google Play le confirme." };
    await verifier(t, quoi); return { ok: E.abo.actif };
  } catch (e) { return /cancel|annul/i.test(String(e?.message || e)) ? { ok: false, annule: true } : { ok: false, message: "L’achat n’a pas abouti. Aucun montant n’est pris tant que Google Play ne confirme pas." }; }
}
async function verifier(t, quoi) {
  if (CONFIG.serveur && t?.purchaseToken) try { const r = await appel("POST", "/v1/achats/verifier", { produit: A.produit, jetonAchat: t.purchaseToken }); if (!r.actif) return fermer(); return ouvrir(quoi, "play", r.expire); } catch { /* serveur absent : Google Play suffit */ }
  ouvrir(quoi, "play");
}
const fermer = () => { const avant = E.abo.actif; maj(() => { E.abo = { ...E.abo, actif: false, vu: Date.now() }; }); if (avant) dire("Ton abonnement a pris fin. Tes chiffres sont gardés."); };
// Au démarrage et à la demande : l'abonnement est-il toujours en cours d'après Google Play ?
export async function restaurer() {
  if (simulation() || !NP()) return E.abo.actif;
  const { purchases = [] } = await NP().getPurchases({ productType: "subs" });
  const p = purchases.find((x) => x.productIdentifier === A.produit && paye(x));
  if (p) await verifier(p, E.abo.base || "mensuel"); else if (E.abo.source === "play") fermer();
  return E.abo.actif;
}
export async function gerer() {
  const u = `https://play.google.com/store/account/subscriptions?sku=${A.produit}&package=${CONFIG.paquet}`;
  if (NP()?.manageSubscriptions) try { await NP().manageSubscriptions(); return; } catch { /* repli sur le lien */ }
  window.open(u, "_blank", "noopener");
}
export const finSimulation = () => maj(() => { E.abo = { actif: false, source: null, base: null, expire: null, vu: Date.now() }; });
