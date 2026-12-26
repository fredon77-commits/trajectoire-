import { ESSAI } from "../essai.js";
import { CONFIG } from "../config.js";
import { E, maj } from "../etat.js";
import { greffon, natif } from "./natif.js";
import { appel } from "./api.js";
import { dire } from "../ui.js";
import { declaration } from "../calculs/retractation.js";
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
const quand = (d) => { const n = typeof d === "number" ? d : Date.parse(d ?? ""); return Number.isFinite(n) && n > 1.6e12 ? n : null; };
// achat : le jour de l'achat, d'où part le droit de changer d'avis. commande : le numéro GPA, à redonner au support.
const ouvrir = (base, source, { expire = null, achat = null, commande = null } = {}) => maj(() => { const a = E.abo.source === source ? E.abo : {}; E.abo = { actif: true, source, base, expire, achat: quand(achat) || a.achat || null, commande: commande || a.commande || null, vu: Date.now() }; });
export async function acheter(quoi) {
  if (simulation()) { ouvrir(quoi, "simulation", { achat: Date.now(), expire: quoi === "annuel" ? new Date(Date.now() + 365 * 864e5).toISOString() : null }); return { ok: true }; }
  if (!NP()) return { ok: false, message: "Google Play ne répond pas. Vérifie que tu es connecté, puis réessaie." };
  try {
    const t = await NP().purchaseProduct({ productIdentifier: A.produit, planIdentifier: A[quoi].base, productType: "subs", quantity: 1 });
    if (!paye(t)) return { ok: false, attente: true, message: "Paiement en attente. L’accès s’ouvrira dès que Google Play le confirme." };
    await verifier(t, quoi); return { ok: E.abo.actif };
  } catch (e) { return /cancel|annul/i.test(String(e?.message || e)) ? { ok: false, annule: true } : { ok: false, message: "L’achat n’a pas abouti. Aucun montant n’est pris tant que Google Play ne confirme pas." }; }
}
// La preuve de l'accord part avec l'achat : la version des conditions, le moment, et l'empreinte du texte accepté. Ni nom, ni mail, ni chiffre.
const preuve = () => { const a = E.accord; return a?.version ? { version: a.version, date: a.quand || a.date, empreinte: a.empreinte || null } : null; };
async function verifier(t, quoi) {
  const su = { achat: t?.purchaseDate, commande: t?.orderId || null };
  if (CONFIG.serveur && t?.purchaseToken) try { const accord = preuve(), r = await appel("POST", "/v1/achats/verifier", { produit: A.produit, jetonAchat: t.purchaseToken, ...(accord ? { accord } : {}) }); if (!r.actif) return fermer(); return ouvrir(r.formule || quoi, "play", { ...su, expire: r.expire, achat: r.debut || su.achat }); } catch { /* serveur absent : Google Play suffit */ }
  ouvrir(quoi, "play", su);
}
const fermer = () => { const avant = E.abo.actif; maj(() => { E.abo = { ...E.abo, actif: false, vu: Date.now() }; }); if (avant) dire("Ton abonnement a pris fin. Tes chiffres sont gardés."); };
const enCours = async () => { const { purchases = [] } = await NP().getPurchases({ productType: "subs" }); return purchases.find((x) => x.productIdentifier === A.produit && paye(x)) || null; };
/**
 * Renoncer au contrat dans les 14 jours. Le serveur note la demande, rembourse par Google Play et envoie l'accusé de réception.
 * Sans lui, la demande se prépare en mail : { mail: true } dit que c'est à la personne de l'envoyer.
 */
export async function renoncer({ nom, mail }) {
  const le = Date.now(), { achat, commande, base } = E.abo, texte = declaration({ nom, mail, commande, achat, le });
  const garder = (r, fin) => { maj(() => { const renonce = { le: r.recu || new Date(le).toISOString(), reference: r.reference || null, etat: r.etat, adresse: mail, accuse: !!r.accuse, texte: r.texte || texte, base }; E.abo = fin ? { ...E.abo, actif: false, expire: null, vu: Date.now(), renonce } : { ...E.abo, renonce }; }); return r; };
  if (simulation()) return garder({ etat: "simulation", accuse: false }, true);
  if (CONFIG.serveur) try {
    const p = NP() ? await enCours().catch(() => null) : null;
    const r = await appel("POST", "/v1/retractation", { produit: A.produit, nom, mail, ...(p?.purchaseToken ? { jetonAchat: p.purchaseToken } : {}), ...(p?.orderId || commande ? { commande: p?.orderId || commande } : {}), ...(achat ? { achat: new Date(achat).toISOString() } : {}) });
    return garder(r, r.etat === "rembourse");
  } catch (e) { if (e.code === "invalide") throw e; /* sinon, la demande part par mail : elle ne se perd pas */ }
  return garder({ etat: "mail" }, false);
}
// Au démarrage et à la demande : l'abonnement est-il toujours en cours d'après Google Play ?
export async function restaurer() {
  if (simulation() || !NP()) return E.abo.actif;
  const p = await enCours();
  if (p) await verifier(p, E.abo.base || "mensuel"); else if (E.abo.source === "play") fermer();
  return E.abo.actif;
}
export async function gerer() {
  const u = `https://play.google.com/store/account/subscriptions?sku=${A.produit}&package=${CONFIG.paquet}`;
  if (NP()?.manageSubscriptions) try { await NP().manageSubscriptions(); return; } catch { /* repli sur le lien */ }
  window.open(u, "_blank", "noopener");
}
export const finSimulation = () => maj(() => { E.abo = { actif: false, source: null, base: null, expire: null, vu: Date.now() }; });
