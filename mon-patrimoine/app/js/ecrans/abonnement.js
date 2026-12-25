import { E, enDemo, premium, quitterDemo } from "../etat.js";
import { legal } from "./legal.js";
import { CONFIG } from "../config.js";
import { CLASSES } from "../contenu/classes.js";
import { ico, agir, bouton, rendre, dire, pluie, pastille, vibrer, nav, faire } from "../ui.js";
import { pepite } from "../pepite.js";
import * as Achats from "../services/achats.js";
import { demarrer } from "./intro.js";

const S = { base: "annuel", cours: false, charge: false };
const A = CONFIG.abonnement, f = (x) => x.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const prix = (k) => Achats.offres[k]?.texte || f(A[k].prix), valeur = (k) => Achats.offres[k]?.prix || A[k].prix;

const ATOUTS = [["gem", "Tout ton patrimoine sur un écran", `${CLASSES.filter((c) => !c.dette).length} types de biens, ${CLASSES.filter((c) => c.dette).length} types de crédits et dettes, tes plus-values`, 4], ["circle-check", "Ta check-list du mois", "Tu choisis tes supports et tes montants, puis tu coches chaque versement", 3], ["chart-line", "Six simulateurs", "Capital futur, objectif, revenu, crédit immobilier, rééquilibrage, effet des prix", 1], ["file-up", "L’import de tes relevés", "Tu déposes le fichier de ta banque, je range les opérations et tu vérifies", 2], ["target", "Tes projets", "Un voyage, un apport : tu vois où tu en es", 7]];

export function abonnement() {
  if (!S.charge && !Achats.simulation()) { S.charge = true; Achats.chargerOffres().then(rendre).catch(() => { S.charge = false; }); }
  if (E.abo.actif && !enDemo() && premium()) return actif();
  const eco = Math.round((1 - valeur("annuel") / (valeur("mensuel") * 12)) * 100), par = S.base === "annuel" ? "par an" : "par mois";
  return `<section class="page-abo"><div class="abo-haut">${pepite({ t: 72, humeur: "fete", cl: "flotte" })}<h1>Tout mon patrimoine</h1><p>Le parcours complet, pour suivre tout ce que tu possèdes. Résiliable à tout moment.</p>${voulu() ? `<p class="aide">L’import des relevés en fait partie. Il s’ouvrira juste après.</p>` : ""}</div>
  ${E.abo.source && !premium() ? `<div class="carte constat alerte">${ico("info", 22)}<div><b>Ton abonnement a pris fin</b><p>Tes chiffres sont gardés. Reprends quand tu veux, ou touche « J’ai déjà un abonnement » si tu viens de payer.</p></div></div>` : ""}
  <div class="offres" role="radiogroup" aria-label="Durée de l’abonnement">
  <button class="offre ${S.base === "annuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "annuel"}" data-a="abo-base" data-v="annuel">${eco > 0 ? `<em>${eco} % d’économie</em>` : ""}<b>Un an</b><span class="gros">${prix("annuel")}</span><small>soit ${f(valeur("annuel") / 12)} par mois</small></button>
  <button class="offre ${S.base === "mensuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "mensuel"}" data-a="abo-base" data-v="mensuel"><b>Un mois</b><span class="gros">${prix("mensuel")}</span><small>sans engagement</small></button></div>
  ${enDemo() ? "" : `<button class="bandeau demo" data-a="lancer-demo">${pastille("play", 4, 44)}<span><b>Essayer la démo</b><small>Tout le parcours avec des chiffres inventés, sans payer</small></span>${ico("chevron-right", 20)}</button>`}
  <div class="carte atouts">${ATOUTS.map(([i, t, x, c]) => `<div>${pastille(i, c, 42)}<span><b>${t}</b><small>${x}</small></span></div>`).join("")}</div>
  ${Achats.simulation() ? `<div class="carte constat alerte">${ico("info", 22)}<div><b>Version d’essai : achat simulé</b><p>Aucun paiement n’est demandé ici. Le vrai achat passe par Google Play, dans l’appli Android.</p></div></div>` : ""}
  <p class="petites-lignes">Pas de période d’essai : la démo est là pour ça. Après une résiliation, l’accès reste ouvert jusqu’à la fin de la période payée.</p>
  <p class="bientot">${ico("info", 18)}<span><b>À savoir avant de payer</b> : l’appli ne se connecte pas à ta banque et ne va pas chercher les cours. Tu saisis tes montants, ou tu importes tes relevés.</span></p>
  <div class="liens"><button class="lien" data-a="abo-restaurer">J’ai déjà un abonnement</button>${legal("conditions")}${legal("confidentialite")}</div>
  <div class="collant abo-achat"><p>${prix(S.base)} ${par}, renouvelé automatiquement. Tu résilies quand tu veux dans Google Play.</p>${bouton(S.cours ? "Un instant…" : `${Achats.simulation() ? "Simuler" : "S’abonner"} : ${prix(S.base)} ${par}`, "abo-acheter", { off: S.cours, icone: "lock-open" })}</div></section>`;
}
// La personne venait pour importer un relevé : une fois abonnée, on l'y emmène.
const voulu = () => (nav.p.suite === "importer" ? { v: nav.p.quoi || "releve" } : null);
const ouvrir = (veut) => { demarrer("patrimoine"); if (veut) faire("importer", veut); };
const actif = () => `<section class="page-abo"><div class="abo-haut">${pepite({ t: 112, humeur: "fete" })}<h1>Ton abonnement est actif</h1><p>${E.abo.source === "simulation" ? "C’est une simulation : aucun paiement n’a eu lieu." : `Formule ${E.abo.base === "annuel" ? "à l’année" : "au mois"}.`}${E.abo.expire ? ` Prochaine échéance le ${new Date(E.abo.expire).toLocaleDateString("fr-FR")}.` : ""}</p></div>${E.parcours !== "patrimoine" ? bouton("Ouvrir le parcours complet", "abo-ouvrir", { icone: "arrow-right" }) : bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 }, icone: "gem" })}${E.abo.source === "simulation" ? bouton("Arrêter la simulation", "abo-fin", { cl: "creux" }) : bouton("Gérer ou résilier", "abo-gerer", { cl: "creux", icone: "external-link" })}</section>`;

agir({
  "abo-base": (d) => { S.base = d.v; vibrer(8); rendre(); },
  "abo-acheter": async (d, el) => {
    if (S.cours) return; const veut = voulu(); S.cours = true; rendre();
    let r; try { r = await Achats.acheter(S.base); } catch { r = { ok: false, message: "L’achat n’a pas abouti. Réessaie." }; } S.cours = false; rendre();
    if (r.ok) { vibrer([20, 40, 30]); quitterDemo(); ouvrir(veut); pluie(44); dire(Achats.simulation() ? "Abonnement simulé, tout est ouvert" : "Bienvenue ! Tout est ouvert"); } else if (r.message) dire(r.message, { ton: "non" });
  },
  "abo-restaurer": async () => { if (Achats.simulation()) return dire("Disponible dans l’appli Android, avec ton compte Google.", { ton: "non" }); try { dire((await Achats.restaurer()) ? "Abonnement retrouvé" : "Aucun abonnement en cours sur ce compte Google.", {}); rendre(); } catch { dire("Google Play ne répond pas. Réessaie plus tard.", { ton: "non" }); } },
  "abo-ouvrir": () => ouvrir(voulu()), "abo-gerer": () => Achats.gerer(), "abo-fin": () => { Achats.finSimulation(); dire("Simulation arrêtée"); },
});
