import { E, maj, enDemo, premium, quitterDemo, auj } from "../etat.js";
import { legal } from "./legal.js";
import { CONFIG } from "../config.js";
import { CLASSES } from "../contenu/classes.js";
import { h, ico, agir, aller, bouton, rendre, dire, pluie, pastille, vibrer, nav, faire, champ, texte, feuille, ouvrir as montrer, fermer, secouer, confirmer, dateLongue as long, premier } from "../ui.js";
import { pepite } from "../pepite.js";
import * as Achats from "../services/achats.js";
import { demarrer } from "./intro.js";
import { enregistrer } from "../services/fichiers.js";
import { dernierJour, peutRenoncer, MAIL_SIMPLE } from "../calculs/retractation.js";

const S = { base: "annuel", cours: false };
const A = CONFIG.abonnement, f = (x) => x.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const prix = (k) => f(A[k].prix), valeur = (k) => A[k].prix;

const ATOUTS = [["gem", "Tout ton patrimoine sur un écran", `${CLASSES.filter((c) => !c.dette).length} types de biens, ${CLASSES.filter((c) => c.dette).length} types de crédits et dettes, tes plus-values`, 4], ["circle-check", "Ta check-list du mois", "Tu choisis où tu verses et combien, puis tu coches chaque versement", 3], ["chart-line", "Les simulateurs", "Ce que tes versements deviennent, un objectif, un emprunt pour un logement", 1], ["file-up", "L’import de tes relevés", "Tu déposes le fichier de ta banque, je range les opérations et tu vérifies", 2]];

export function abonnement() {
  if (E.abo.actif && !enDemo() && premium()) return offert() ? cadeau() : actif();
  return offres();
}
function offres() {
  if (!Achats.vente()) return fermee();
  const eco = Math.round((1 - valeur("annuel") / (valeur("mensuel") * 12)) * 100), par = S.base === "annuel" ? "par an" : "par mois";
  return `<section class="page-abo"><div class="abo-haut">${pepite({ t: 72, humeur: "fete", cl: "flotte" })}<h1>Tout mon patrimoine</h1><p>Le parcours complet, pour suivre tout ce que tu possèdes. Tu as 14 jours pour changer d’avis.</p>${voulu() ? `<p class="aide">L’import des relevés en fait partie. Il s’ouvrira juste après.</p>` : ""}</div>
  ${E.abo.renonce && !premium() ? recu() : E.abo.source && !premium() ? `<div class="carte constat alerte">${ico("info", 22)}<div><b>${offert() ? "Tes 2 mois offerts sont finis" : "Ton abonnement a pris fin"}</b><p>Tes chiffres sont gardés. ${offert() ? "Rien n’a été prélevé." : "Reprends quand tu veux."}</p></div></div>` : ""}
  <div class="offres" role="radiogroup" aria-label="Durée de l’abonnement">
  <button class="offre ${S.base === "annuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "annuel"}" data-a="abo-base" data-v="annuel">${eco > 0 ? `<em>${eco} % d’économie</em>` : ""}<b>Un an</b><span class="gros">${prix("annuel")}</span><small>payé une fois, soit ${f(valeur("annuel") / 12)} par mois</small></button>
  <button class="offre ${S.base === "mensuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "mensuel"}" data-a="abo-base" data-v="mensuel"><b>Un mois</b><span class="gros">${prix("mensuel")}</span><small>sans engagement</small></button></div>
  ${demo()}${atouts()}
  <div class="carte constat alerte">${ico("info", 22)}<div><b>Version d’essai : abonnement simulé</b><p>Aucun paiement n’est demandé ici.</p></div></div>
  <p class="petites-lignes">Pas de période d’essai, sauf les 2 mois offerts par les niveaux : la démo est là pour ça. À l’année, rien ne se renouvelle tout seul. Au mois, tu résilies quand tu veux, et l’accès reste ouvert jusqu’à la fin de la période payée.</p>
  <p class="bientot">${ico("info", 18)}<span><b>À savoir avant de payer</b> : le site ne se connecte pas à ta banque et ne va pas chercher les cours. Tu saisis tes montants, ou tu importes tes relevés.</span></p>
  <div class="liens">${legal("conditions")}${legal("confidentialite")}</div>
  <div class="collant abo-achat"><p>${S.base === "annuel" ? `${prix("annuel")} pour un an, payé une fois. Rien ne se renouvelle tout seul.` : `${prix("mensuel")} par mois, renouvelé chaque mois. Tu résilies quand tu veux.`}</p>${bouton(S.cours ? "Un instant…" : `Simuler : ${prix(S.base)} ${par}`, "abo-acheter", { off: S.cours, icone: "lock-open" })}</div></section>`;
}
const demo = () => (enDemo() ? "" : `<button class="bandeau demo" data-a="lancer-demo">${pastille("play", 4, 44)}<span><b>Essayer la démo</b><small>Tout le parcours avec des chiffres inventés, sans payer</small></span>${ico("chevron-right", 20)}</button>`);
const atouts = () => `<div class="carte atouts">${ATOUTS.map(([i, t, x, c]) => `<div>${pastille(i, c, 42)}<span><b>${t}</b><small>${x}</small></span></div>`).join("")}</div>`;
// Le site public avant l'ouverture de la vente : la démo, ce que contient le parcours, et rien à payer.
const fermee = () => `<section class="page-abo"><div class="abo-haut">${pepite({ t: 72, humeur: "content", cl: "flotte" })}<h1>Tout mon patrimoine</h1><p>Ce parcours n’est pas encore ouvert. Tu peux déjà le visiter dans la démo.</p></div>${demo()}${atouts()}<div class="liens">${legal("conditions")}${legal("confidentialite")}</div></section>`;
// La personne venait pour importer un relevé : une fois abonnée, on l'y emmène.
const voulu = () => (nav.p.suite === "importer" ? { v: nav.p.quoi || "releve" } : null);
// Abonné pour importer un relevé : la personne garde son parcours. Sinon, le parcours complet s’ouvre.
const ouvrir = (veut) => { if (veut?.v === "releve" && ["budget", "epargne"].includes(E.parcours)) aller("mois", {}, { racine: true }); else demarrer("patrimoine"); if (veut) faire("importer", veut); };
const annuel = () => E.abo.base === "annuel", offert = () => E.abo.base === "offert";
/** Jours qui restent sur une année payée d'avance ou sur les mois offerts ; null au mois, qui se renouvelle tout seul. */
export const joursRestants = (abo = E.abo) => (abo.actif && ["annuel", "offert"].includes(abo.base) && Date.parse(abo.expire || "") > Date.now() ? Math.ceil((Date.parse(abo.expire) - Date.now()) / 864e5) : null);
// Les deux mois gagnés par les niveaux : rien n'est payé, donc rien à résilier ni à rembourser.
function cadeau() {
  if (nav.p.offres) return offres();
  return `<section class="page-abo"><div class="abo-haut">${pepite({ t: 112, humeur: "fete" })}<h1>Tes 2 mois offerts</h1><p>Ils s’arrêtent tout seuls le ${long(auj(new Date(E.abo.expire)))}. Rien n’est prélevé.</p></div>
  ${E.parcours !== "patrimoine" ? bouton("Ouvrir le parcours complet", "abo-ouvrir", { icone: "arrow-right" }) : bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 }, icone: "gem" })}
  ${bouton("Voir les offres", "abo-offres", { cl: "creux" })}${E.abo.renonce ? recu() : ""}
  <p class="petites-lignes">À la fin, tu reviens au parcours gratuit et tu gardes tes chiffres. Je te préviens 7 jours avant. Si tu t’abonnes avant, l’abonnement commence après les 2 mois. Version d’essai : récompense simulée.</p><div class="liens">${legal("conditions")}</div></section>`;
}
function actif() {
  const reste = joursRestants(), fin = E.abo.expire ? long(auj(new Date(E.abo.expire))) : "", delai = dernierJour(E.abo.achat);
  return `<section class="page-abo"><div class="abo-haut">${pepite({ t: 112, humeur: "fete" })}<h1>Ton abonnement est actif</h1><p>C’est une simulation : aucun paiement n’a eu lieu.${fin ? (annuel() ? ` Il s’arrête tout seul le ${fin}.` : ` Prochaine échéance le ${fin}.`) : ""}${E.chemin.cadeau ? " Tes 2 mois offerts sont compris." : ""}</p></div>
  ${E.parcours !== "patrimoine" ? bouton("Ouvrir le parcours complet", "abo-ouvrir", { icone: "arrow-right" }) : bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 }, icone: "gem" })}
  ${reste !== null && reste <= 31 ? bouton(S.cours ? "Un instant…" : `Reprendre un an : ${prix("annuel")}`, "abo-prolonger", { cl: "creux", icone: "calendar-days", off: S.cours }) : ""}
  ${annuel() ? bouton("Arrêter la simulation", "abo-fin", { cl: "creux" }) : bouton("Résilier votre contrat", "abo-resilier", { cl: "creux" })}
  ${E.abo.renonce ? recu() : peutRenoncer(E.abo.achat) ? `<div class="carte renonce"><b>Tu as changé d’avis ?</b><p>${delai ? `Tu as jusqu’au ${long(delai)} inclus pour renoncer, sans donner de raison.` : "Tu as 14 jours après l’achat pour renoncer, sans donner de raison."} Tu es remboursé de tout ce que tu as payé.</p>${bouton("Renoncer au contrat ici", "abo-renoncer", { cl: "creux", icone: "undo-2" })}</div>` : ""}
  <p class="petites-lignes">${annuel() ? "Rien n’est prélevé à la fin de l’année. Je te préviens un mois avant." : "Après une résiliation, l’accès reste ouvert jusqu’à la fin de la période payée. Fermer la page ne résilie pas l’abonnement."}</p><div class="liens">${legal("conditions")}</div></section>`;
}
// Renoncer au contrat : deux gestes, comme la loi le demande. Le premier ouvre la déclaration, le second la confirme.
const Q = { nom: "", mail: "", souci: "", envoi: false };
const ETATS = {
  simulation: () => "C’est une simulation : rien n’est envoyé et aucun argent ne bouge. L’abonnement simulé est arrêté.",
  recue: () => "Ta demande est enregistrée. Un humain la traite et tu es remboursé au plus tard 14 jours après cette date.",
  verifier: () => "Ta demande est enregistrée. La date d’achat semble plus ancienne que 14 jours : un humain vérifie et te répond.",
  mail: () => "Il reste un geste : envoie le mail préparé. C’est lui qui vaut demande, garde-le dans tes messages envoyés.",
};
const recu = () => { const r = E.abo.renonce; if (!r) return ""; return `<div class="carte renonce fait"><b>${r.etat === "mail" ? "Rétractation à envoyer" : `Rétractation ${r.etat === "simulation" ? "simulée" : "reçue"} le ${premier(new Date(r.le).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }))}`}</b><p>${(ETATS[r.etat] || ETATS.recue)()}${r.reference ? ` Référence : ${h(r.reference)}.` : ""}${r.accuse ? " Un accusé de réception part à ton adresse mail." : ""}</p>${r.etat === "mail" ? bouton("Ouvrir le mail préparé", "abo-renonce-mail", { icone: "mail" }) : ""}${bouton("Garder une copie", "abo-renonce-copie", { cl: "creux", icone: "download" })}</div>`; };
const formulaire = () => feuille("Renoncer au contrat", `<p class="doux">Tu renonces à ton abonnement à Mon Cap${E.abo.achat ? `, pris le ${long(auj(new Date(E.abo.achat)))}` : ""}. Tes chiffres restent sur ton appareil.</p>${champ("Ton nom", texte("abo-nom", Q.nom, { ph: "Prénom et nom", max: 80, auto: "name" }))}${champ("Ton mail, pour l’accusé de réception", texte("abo-mail", Q.mail, { ph: "nom@exemple.fr", max: 200, type: "email", auto: "email" }))}${E.abo.commande ? `<p class="aide">${ico("info", 16)}<span>Numéro de commande : ${h(E.abo.commande)}</span></p>` : ""}${Q.souci ? `<p class="aide alerte" role="alert">${ico("triangle-alert", 16)}<span>${h(Q.souci)}</span></p>` : ""}<p class="aide">${ico("lock", 16)}<span>Ton nom et ton mail servent seulement à cette demande.</span></p>`, { pied: bouton(Q.envoi ? "Un instant…" : "Confirmer la rétractation", "abo-renoncer-ok", { off: Q.envoi }) });

agir({
  "abo-base": (d) => { S.base = d.v; vibrer(8); rendre(); },
  "abo-acheter": async (d, el) => {
    if (S.cours) return; const veut = voulu(); S.cours = true; rendre();
    let r; try { r = await Achats.acheter(S.base); } catch { r = { ok: false, message: "L’achat n’a pas abouti. Réessaie." }; } S.cours = false; rendre();
    if (r.ok) { delete nav.p.offres; vibrer([20, 40, 30]); quitterDemo(); ouvrir(veut); pluie(44); dire("Abonnement simulé, tout est ouvert"); } else if (r.message) dire(r.message, { ton: "non" });
  },
  "abo-fin-vue": () => { maj(() => { E.vus.finAnnee = E.abo.expire; }); aller("abonnement"); },
  "abo-prolonger": async () => { if (S.cours) return; S.cours = true; rendre(); let r; try { r = await Achats.acheter("annuel"); } catch { r = { ok: false, message: "L’achat n’a pas abouti. Réessaie." }; } S.cours = false; rendre(); if (r.ok) { pluie(30); dire("C’est reparti pour un an"); } else if (r.message) dire(r.message, { ton: "non" }); },
  "abo-renoncer": () => { Q.souci = ""; montrer("renoncer", formulaire); }, "abo-nom": (d, el) => { Q.nom = el.value; }, "abo-mail": (d, el) => { Q.mail = el.value.trim(); },
  "abo-renoncer-ok": async (d, el) => {
    if (Q.envoi) return; const nom = Q.nom.trim();
    if (nom.length < 2 || !MAIL_SIMPLE.test(Q.mail)) { Q.souci = nom.length < 2 ? "Écris ton nom, pour qu’on sache de qui vient la demande." : "Ce mail a l’air incomplet. Vérifie-le : l’accusé de réception y arrive."; secouer(el); return rendre(); }
    Q.envoi = true; Q.souci = ""; rendre();
    try { await Achats.renoncer({ nom, mail: Q.mail }); fermer("renoncer"); vibrer(20); dire(E.abo.renonce?.etat === "mail" ? "Envoie le mail préparé pour terminer" : E.abo.renonce?.etat === "simulation" ? "Rétractation simulée" : "Rétractation reçue"); } catch (e) { Q.souci = e.message || "La demande n’est pas partie. Réessaie."; }
    Q.envoi = false; rendre();
  },
  "abo-renonce-mail": () => { const r = E.abo.renonce; if (r) window.open(`mailto:${CONFIG.mail}?subject=${encodeURIComponent("Rétractation de mon abonnement Mon Cap")}&body=${encodeURIComponent(r.texte)}`, "_self"); },
  "abo-renonce-copie": async () => { const r = E.abo.renonce; if (!r) return; try { await enregistrer("mon-cap-retractation.txt", `${r.texte}\n${r.reference ? `Référence : ${r.reference}\n` : ""}\n${(ETATS[r.etat] || ETATS.recue)()}\n`, "text/plain;charset=utf-8"); dire("Copie prête"); } catch (x) { if (!/cancel|annul|abort/i.test(String(x?.message))) dire("La copie n’a pas pu être créée ici.", { ton: "non" }); } },
  "abo-offres": () => aller("abonnement", { offres: 1 }),
  "abo-ouvrir": () => ouvrir(voulu()), "abo-fin": () => { Achats.finSimulation(); dire("Simulation arrêtée"); },
  // Résilier en deux gestes, avec les mots que la loi demande.
  "abo-resilier": () => confirmer({ titre: "Résilier votre contrat", texte: `Mon Cap, formule au mois, ${prix("mensuel")} par mois. C’est une simulation : elle s’arrête tout de suite. Un vrai abonnement resterait ouvert jusqu’à la fin du mois payé.`, oui: "Notification de la résiliation", non: "Revenir", ton: "plein" }, () => { Achats.finSimulation(); dire("Résiliation simulée"); }),
});
