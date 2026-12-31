// La version d'essai privée, dans claude.ai : elle seule sait lire CoinGecko, avec les accès de la personne. Ajoutée par outils/apercu.mjs ; l'appli publiée ne contient aucun fichier de ce dossier.
import { E, maj, auj, noterPatrimoine, enDemo, parcours } from "../../app/js/etat.js";
import { CONFIG } from "../../app/js/config.js";
import { h, ico, agir, bouton, rendre, nav, dire, ouvrir, feuille, pluriel } from "../../app/js/ui.js";
import { sources } from "../../app/js/services/cours.js";
import { classeDe, jourDe } from "../../app/js/calculs/mouvements.js";
import { appel, raison, rafraichir, horsClaude } from "./pont.js";
import { brancherCryptos, actualiser } from "./crypto.js";
import { brancherIA } from "./ia.js";
import { brancherMicro } from "./dictee.js";
import { brancherDepart, proposer } from "./depart.js";
import { brancherDetail } from "./detail.js";
import { brancherPartage, etatPartage } from "./partage.js";
import { brancherFinary, relireFinary, veiller as veillerFinary } from "./finary-page.js";
import { brancherDca, tenter } from "./dca-page.js";
import { preparer } from "../../app/js/services/dictee.js";
import { ailleurs } from "../../app/js/services/ailleurs.js";
import { brancherEssaiJeu } from "./essai-jeu.js";
import "./declaration.js";
import { livreLa, montrer as montrerLivre } from "../../app/js/ecrans/lecture.js";

const CINQ = 5 * 6e4, K = { erreur: "", lu: null, enCours: false, inconnus: [], faits: 0 };
const quand = (t) => { const d = new Date(t), j = jourDe(t); return `${j === auj() ? "aujourd’hui" : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };
const info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, alerte = (titre, t) => `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>${titre}</b><p>${t}</p></div></div>`;

// --- les cours des cryptos --------------------------------------------------------------------------------
const cryptos = () => E.actifs.filter((a) => classeDe(a).groupe === "crypto" && a.quantite > 0);
async function lireCryptos(force = false, muet = false) {
  if (K.enCours || enDemo() || !E.parcours || !cryptos().length) return; K.enCours = true; if (force) { rendre(); await rafraichir("CoinGecko"); }
  const r = await actualiser(() => E, (f) => { if (!enDemo()) maj(() => { f(); noterPatrimoine(); }); }, { force, redessiner: rendre }).catch((e) => ({ erreur: e, faits: 0, inconnus: [] }));
  Object.assign(K, { enCours: false, erreur: r.erreur ? raison(r.erreur, "CoinGecko") : "", inconnus: r.inconnus, faits: r.faits }); if (r.faits) K.lu = Date.now(); rendre();
  if (force && !muet) dire(K.erreur || `${pluriel(r.faits, "cours", "cours")} à jour`, K.erreur ? { ton: "non" } : {});
}
const feuilleCours = () => feuille("Cours des cryptos", `${K.erreur ? alerte("Lecture impossible", h(K.erreur)) : ""}<p>${K.lu ? `Prix lus ${quand(K.lu)} chez CoinGecko.` : "Pas encore de prix lu aujourd’hui."}</p>
  ${K.inconnus.length ? info(`Sans cours : ${K.inconnus.map(h).join(", ")}. Je garde le prix que tu as noté.`) : ""}${info("CoinGecko donne des dollars. Je les convertis en euros : il peut y avoir un petit écart.")}${info("Tes quantités et tes prix d’achat ne bougent jamais.")}`, { pied: bouton(K.enCours ? "Lecture…" : "Actualiser", "ck-lire", { icone: "refresh-cw", off: K.enCours }) });
agir({ cours: () => ouvrir("cours", feuilleCours), "ck-lire": () => { K.erreur = ""; lireCryptos(true); } });

// Le fichier pour liseuse : dans la version privée seulement, tant que le livre n’a ni éditeur nommé ni numéro ISBN.
CONFIG.livreEnFichier = true;
// Le livre se montre quand le coffre est ouvert. Ici, un rang de « Plus » le fait apparaître tout de suite, pour l'essayer.
ailleurs.essais = (rang) => (livreLa() || enDemo() || parcours() !== "patrimoine" ? "" : rang("book-open", 3, "Voir le livre de Pépite", "À l’essai, avant d’ouvrir le coffre", "livre-essai"));
agir({ "livre-essai": () => { if (!livreLa() && !enDemo()) montrerLivre(); } });

brancherEssaiJeu(); // rejouer le parcours des récompenses

// --- brancher -------------------------------------------------------------------------------------------
brancherCryptos(); brancherIA().then((oui) => { if (oui) rendre(); }); brancherMicro().then(async (oui) => { if (oui && await preparer()) rendre(); });
sources.push({ id: "cours", icone: "refresh-cw", nom: "Cours des cryptos", action: "cours", detail: () => (!cryptos().length || enDemo() ? null : K.enCours ? "Lecture en cours…" : K.erreur || (K.lu ? `Lus ${quand(K.lu)}` : "Pas encore lus")) });
// On ne lit rien pendant que la personne écrit ou vérifie quelque chose.
const libre = () => document.visibilityState === "visible" && !nav.feuilles.length && !["actualiser", "importer", "finary"].includes(nav.page) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
async function veiller() { if (!libre() || horsClaude() || enDemo() || parcours() !== "patrimoine") return; await lireCryptos(); await veillerFinary(); }
// Tirer la page vers le bas : les autres appareils, les cours et Finary, tout de suite. Au-delà de vingt secondes, la lecture finit sans faire attendre.
ailleurs.offres = true; // « Revoir mes charges » : trois offres aussi pour les assurances et la banque, dans cette version seulement (demande de Fred, 31/12)
ailleurs.relire = async () => {
  if (horsClaude()) return ""; let t; const tard = new Promise((ok) => { t = setTimeout(ok, 2e4, null); }), pat = parcours() === "patrimoine";
  const r = await Promise.race([Promise.all([etatPartage.m?.tour?.(), pat ? lireCryptos(true, true) : null, pat ? relireFinary() : ""]), tard]); clearTimeout(t); return r ? r[2] || "" : "La lecture continue toute seule";
};
export { lireCryptos, veiller };
if (!globalThis.sansVeille) { setTimeout(veiller, 1200); setInterval(veiller, CINQ); document.addEventListener("visibilitychange", veiller); brancherDepart().then((oui) => { if (oui) { const t = setInterval(() => { if (proposer()) clearInterval(t); }, 1500); } }); brancherDetail().then((oui) => { if (oui) rendre(); }); brancherPartage().then((oui) => { if (oui) rendre(); return brancherDca(oui); }).then((oui) => { if (oui) { rendre(); const t = setInterval(() => { if (tenter()) clearInterval(t); }, 1500); } }); brancherFinary().then((oui) => { if (oui) { rendre(); veiller(); } }); }
rendre();
