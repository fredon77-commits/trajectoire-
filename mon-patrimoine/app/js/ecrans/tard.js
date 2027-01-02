// La porte des pages qui arrivent après le premier écran (plus-tard.js). Tant qu'elles ne sont pas là, une place les attend, puis l'écran se redessine tout seul.
import { chargerTard, tardives } from "../services/moteur.js";
import { ico, pastille, rendre } from "../ui.js";
import { E, M } from "../etat.js";
const la = () => { const x = tardives(); if (!x) chargerTard().then(rendre, () => {}); return x; };
export const pageTardive = (nom) => () => la()?.[nom]() ?? `<section class="page-patrimoine"><div class="etat-vide" role="status">${ico("loader-circle", 28)}<p class="doux">J’ouvre la page…</p></div></section>`;
export const carteImpots = () => la()?.carteImpots() ?? `<button class="carte vers-pf" data-k="vers-impots" data-a="impots">${pastille("landmark", 8, 44)}<span><b>Mes impôts</b><small>Ta tranche, tes cases, les dates</small></span>${ico("chevron-right", 20)}</button>`;
export const carteBoussole = () => la()?.carteBoussole() ?? `<button class="carte vers-pf" data-k="vers-boussole" data-a="aller" data-v="boussole">${pastille("signpost", 4, 44)}<span><b>La boussole des prix</b><small>Tu avances ou tu recules, face à la hausse des prix ?</small></span>${ico("chevron-right", 20)}</button>`;
// L'histoire du prix d'une ligne, dans sa fiche. Tant que la page n'est pas là, rien ne manque à la fiche.
export const detailPrix = (l, x) => la()?.detailPrix(l, x) ?? "";
// « Revoir mes charges » : sa carte, le lien dans la fiche d'une charge, et ce que Bilan peut rappeler.
export const carteRevoir = () => la()?.carteRevoir() ?? "";
export const lienRevoir = (id, cle) => la()?.lienRevoir(id, cle) ?? "";
export const aRevoir = () => la()?.aRevoir() ?? null;
// Ce que l'argent rapporte et la part de chacun : la page Patrimoine s'ouvre sans les attendre.
export const carteRapporte = () => la()?.carteRapporte() ?? "", carteDividendes = () => la()?.carteDividendes() ?? "", aChacun = (s) => la()?.aChacun(s) ?? "";
// L’histoire d’un placement ou d’un portefeuille, dans sa fiche.
export const carteHisto = (v) => la()?.carteHisto(v) ?? "";
// Ce qui a été viré le mois d’avant, à refaire d’un toucher.
export const commeAvant = (m, b) => la()?.commeAvant(m, b) ?? "", carteFixes = (m) => la()?.carteFixes(m) ?? "", ligneARefaire = (v) => la()?.ligneARefaire(v) ?? null;
// Le premier chiffre annoncé pour la fin du mois, et ce qui l’a fait bouger.
export const ligneEcart = (m, b) => la()?.ligneEcart(m, b) ?? "", porteEcart = (m) => la()?.porteEcart(m) ?? "";
// Vérifier : son bouton, en haut de chaque page.
const rienNote = () => !E.actifs.length && !Object.values(E.mois).some((m) => m.genere || m.importe);
export const boutonScan = (page) => (!M() || rienNote() || ["dca", "frais", "simuler"].includes(page) || (page === "patrimoine" && E.actifs.length < 5) ? "" : `<button class="rond nu h-scan" data-k="scan" data-a="scan" aria-label="Vérifier ce que j’ai noté">${ico("scan-line", 22)}<i class="h-mot" aria-hidden="true">Vérifier</i></button>`);
// « C’est payé » : pour ce mois-ci, pour les suivants, ou pour l’année.
export const pilulePaye = (...a) => la()?.pilulePaye(...a) ?? "", blocPaye = (...a) => la()?.blocPaye(...a) ?? "", ditAvance = (m) => la()?.ditAvance(m) ?? "", lienPaye = (x) => la()?.lienPaye(x) ?? "";
// À son compte : ce qu’il faut garder sur ce qu’on encaisse.
export const rappelImpot = (court) => la()?.rappelImpot(court) ?? "";
export const lienGarder = (o) => la()?.lienGarder(o) ?? "";
