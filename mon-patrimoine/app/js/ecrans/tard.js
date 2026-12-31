// La porte des pages qui arrivent après le premier écran (plus-tard.js). Tant qu'elles ne sont pas là, une place les attend, puis l'écran se redessine tout seul.
import { chargerTard, tardives } from "../services/moteur.js";
import { ico, pastille, rendre } from "../ui.js";
const la = () => { const x = tardives(); if (!x) chargerTard().then(rendre, () => {}); return x; };
export const pageTardive = (nom) => () => la()?.[nom]() ?? `<section class="page-patrimoine"><div class="etat-vide" role="status">${ico("loader-circle", 28)}<p class="doux">J’ouvre la page…</p></div></section>`;
export const carteImpots = () => la()?.carteImpots() ?? `<button class="carte vers-pf" data-k="vers-impots" data-a="impots">${pastille("landmark", 8, 44)}<span><b>Mes impôts</b><small>Ta tranche, tes cases, les dates</small></span>${ico("chevron-right", 20)}</button>`;
