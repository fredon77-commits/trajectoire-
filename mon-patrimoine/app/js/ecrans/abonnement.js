import { E, enDemo, premium, quitterDemo } from "../etat.js";
import { legal } from "./legal.js";
import { CONFIG } from "../config.js";
import { ico, agir, bouton, rendre, dire, pluie, pastille, vibrer } from "../ui.js";
import { pepite } from "../pepite.js";
import * as Achats from "../services/achats.js";
import { demarrer } from "./intro.js";

const S = { base: "annuel", cours: false, charge: false };
const A = CONFIG.abonnement, f = (x) => x.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const prix = (k) => Achats.offres[k]?.texte || f(A[k].prix), valeur = (k) => Achats.offres[k]?.prix || A[k].prix;

const ATOUTS = [["gem", "Tout ton patrimoine sur un écran", "89 types de biens, tes crédits, tes plus-values", 4], ["circle-check", "Ta check-list du mois", "Une répartition type pour ton profil, puis tu coches", 3], ["chart-line", "Six simulateurs", "Capital futur, revenu, crédit, objectif, inflation", 1], ["file-up", "L’import de tes relevés", "Tes opérations rangées toutes seules, sans rien recopier", 2], ["target", "Tes projets", "Un voyage, un apport : tu vois où tu en es", 7]];

export function abonnement() {
  if (!S.charge && !Achats.simulation()) { S.charge = true; Achats.chargerOffres().then(rendre).catch(() => { S.charge = false; }); }
  if (E.abo.actif && !enDemo() && premium()) return actif();
  const eco = Math.round((1 - valeur("annuel") / (valeur("mensuel") * 12)) * 100);
  return `<section class="page-abo"><div class="abo-haut">${pepite({ t: 112, humeur: "fete", cl: "flotte" })}<h1>Tout mon patrimoine</h1><p>Le parcours complet, pour suivre et faire grandir ce que tu possèdes.</p></div>
  ${E.abo.actif && !premium() ? `<div class="carte constat alerte">${ico("info", 22)}<div><b>Ton abonnement a pris fin</b><p>Tes chiffres sont gardés. Reprends quand tu veux, ou touche « J’ai déjà un abonnement » si tu viens de payer.</p></div></div>` : ""}
  ${enDemo() ? "" : `<button class="bandeau demo" data-a="lancer-demo">${pastille("play", 4, 44)}<span><b>Essayer la démo</b><small>Tout le parcours avec des chiffres inventés, sans payer</small></span>${ico("chevron-right", 20)}</button>`}
  <div class="carte atouts">${ATOUTS.map(([i, t, x, c]) => `<div>${pastille(i, c, 42)}<span><b>${t}</b><small>${x}</small></span></div>`).join("")}</div>
  <div class="offres" role="radiogroup" aria-label="Durée de l’abonnement">
  <button class="offre ${S.base === "annuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "annuel"}" data-a="abo-base" data-v="annuel">${eco > 0 ? `<em>${eco} % d’économie</em>` : ""}<b>Un an</b><span class="gros">${prix("annuel")}</span><small>soit ${f(valeur("annuel") / 12)} par mois</small></button>
  <button class="offre ${S.base === "mensuel" ? "on" : ""}" role="radio" aria-checked="${S.base === "mensuel"}" data-a="abo-base" data-v="mensuel"><b>Un mois</b><span class="gros">${prix("mensuel")}</span><small>sans engagement</small></button></div>
  ${Achats.simulation() ? `<div class="carte constat alerte">${ico("info", 22)}<div><b>Version d’essai : achat simulé</b><p>Aucun paiement n’est demandé ici. Le vrai achat passe par Google Play, dans l’appli Android.</p></div></div>` : ""}
  <div class="collant">${bouton(S.cours ? "Un instant…" : Achats.simulation() ? "Simuler l’abonnement" : `S’abonner à ${prix(S.base)} ${S.base === "annuel" ? "par an" : "par mois"}`, "abo-acheter", { off: S.cours, icone: "lock-open" })}</div>
  <p class="petites-lignes">${prix(S.base)} ${S.base === "annuel" ? "par an" : "par mois"}, renouvelé automatiquement jusqu’à annulation. Pas de période d’essai : la démo est là pour ça. Tu annules quand tu veux dans Google Play, l’accès reste ouvert jusqu’à la fin de la période payée.</p>
  <div class="liens"><button class="lien" data-a="abo-restaurer">J’ai déjà un abonnement</button>${legal("conditions")}${legal("confidentialite")}</div>
  <p class="bientot">${ico("clock", 18)}<span><b>Bientôt</b> : connexion directe à ta banque, par un prestataire agréé. Pas encore ouverte, donc pas comprise dans l’abonnement.</span></p></section>`;
}
const actif = () => `<section class="page-abo"><div class="abo-haut">${pepite({ t: 112, humeur: "fete" })}<h1>Ton abonnement est actif</h1><p>${E.abo.source === "simulation" ? "C’est une simulation : aucun paiement n’a eu lieu." : `Formule ${E.abo.base === "annuel" ? "à l’année" : "au mois"}.`}${E.abo.expire ? ` Prochaine échéance le ${new Date(E.abo.expire).toLocaleDateString("fr-FR")}.` : ""}</p></div>${E.parcours !== "patrimoine" ? bouton("Ouvrir le parcours complet", "abo-ouvrir", { icone: "arrow-right" }) : bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 }, icone: "gem" })}${E.abo.source === "simulation" ? bouton("Arrêter la simulation", "abo-fin", { cl: "creux" }) : bouton("Gérer ou annuler", "abo-gerer", { cl: "creux", icone: "external-link" })}</section>`;

agir({
  "abo-base": (d) => { S.base = d.v; vibrer(8); rendre(); },
  "abo-acheter": async (d, el) => {
    if (S.cours) return; S.cours = true; rendre();
    let r; try { r = await Achats.acheter(S.base); } catch { r = { ok: false, message: "L’achat n’a pas abouti. Réessaie." }; } S.cours = false; rendre();
    if (r.ok) { vibrer([20, 40, 30]); quitterDemo(); demarrer("patrimoine"); pluie(44); dire(Achats.simulation() ? "Abonnement simulé, tout est ouvert" : "Bienvenue ! Tout est ouvert"); } else if (r.message) dire(r.message, { ton: "non" });
  },
  "abo-restaurer": async () => { if (Achats.simulation()) return dire("Disponible dans l’appli Android, avec ton compte Google.", { ton: "non" }); try { dire((await Achats.restaurer()) ? "Abonnement retrouvé" : "Aucun abonnement en cours sur ce compte Google.", {}); rendre(); } catch { dire("Google Play ne répond pas. Réessaie plus tard.", { ton: "non" }); } },
  "abo-ouvrir": () => demarrer("patrimoine"), "abo-gerer": () => Achats.gerer(), "abo-fin": () => { Achats.finSimulation(); dire("Simulation arrêtée"); },
});
