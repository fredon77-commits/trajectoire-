// L'interrupteur « Avec IA, sans IA » : une pièce qui glisse. D'un côté Pépite, de l'autre la barre du bateau, que la personne tient elle-même.
import { E, maj } from "../etat.js";
import { sansIA } from "../sans-ia.js";
import { ico, agir, aller, bouton, calme, dire, feuille, fermer, nav, ouvrir, pluie, vibrer } from "../ui.js";
import { roue, visage } from "../pepite.js";

const DITS = () => (sansIA() ? ["Tu tiens la barre", "Pépite dort. Tu notes à la main ou avec tes fichiers. Les calculs sont les mêmes."] : ["Pépite est à bord", "Elle te guide, la baguette remplit avec ton IA, et tes photos se lisent toutes seules."]);
const fil = () => { const sans = sansIA(); return `<button class="aos-fil" role="switch" aria-checked="${!sans}" aria-label="Avec IA" data-a="ia-bascule" data-k="aos-fil"><i class="aos-piece" aria-hidden="true"></i><span class="aos-c">${visage({ t: 40, humeur: sans ? "dort" : "content" })}<b>Avec IA</b></span><span class="aos-c">${roue({ t: 40 })}<b>Sans IA</b></span></button>`; };
/** La carte : l'interrupteur, et ce qu'il fait en une phrase. */
export const carteBascule = () => { const [t, x] = DITS(); return `<section class="carte aos ${sansIA() ? "sans" : "avec"}" data-k="bascule"><h2>Avec ou sans IA ?</h2>${fil()}<p role="status"><b>${t}.</b> ${x}</p><button class="lien" data-a="ia-change-quoi">Qu’est-ce qui change ?</button></section>`; };
/** Une seule ligne, là où l'IA est déjà proposée : on peut s'en passer, et c'est ici. */
export const lienSansIA = () => `<button class="lien aos-lien" data-a="ia-change-quoi">Je préfère sans IA</button>`;

const L = [["Remplir", "La baguette, avec ton IA", "À la main, en une phrase, ou avec tes fichiers"], ["Les photos", "Lues sur ton appareil", "Plutôt un PDF, un CSV ou un tableau"], ["Une question", "Pépite te guide", "La loupe, les leçons, les questions fréquentes"], ["Tes contrats", "Ton IA cherche des prix", "Les comparateurs officiels, et quoi demander"], ["Les calculs", "Les mêmes", "Les mêmes"]];
const quoi = () => feuille("Avec ou sans IA", `${fil()}<table class="aos-t"><thead><tr><th></th><th scope="col">Avec IA</th><th scope="col">Sans IA</th></tr></thead><tbody>${L.map(([n, a, s]) => `<tr><th scope="row">${n}</th><td>${a}</td><td>${s}</td></tr>`).join("")}</tbody></table><p class="aide">${ico("info", 16)} <span>Tu peux changer autant de fois que tu veux. Tes chiffres ne bougent pas, et tes réglages d’IA t’attendent.</span></p>`, { pied: bouton("C’est bon", "fermer") });

const IA_OUVERTE = ["pepite", "pepite-fils", "avec-ia", "connecter", "mon-ia"];
/** Le changement, seul : sans: true coupe tout, false remet tout comme avant. */
export function regler(sans) {
  if (sans) { for (const f of nav.feuilles.filter((x) => IA_OUVERTE.includes(x.cle))) fermer(f.cle); if (["baguette", "lecture"].includes(nav.page)) aller("mois", {}, { racine: true }); }
  maj(() => { if (sans) E.reglages.sansIA = true; else delete E.reglages.sansIA; });
}
function changer(sans, el) {
  if (sans === sansIA()) return; const annuler = (v) => () => { regler(v); return annuler(!v); };
  vibrer(sans ? [14, 50, 8] : [8, 40, 20]); regler(sans); if (!sans && el && !calme()) pluie(12, el); dire(sans ? "Sans IA : tu tiens la barre" : "Pépite remonte à bord", { annuler: annuler(!sans) });
}
agir({
  "ia-bascule": (d, el) => changer(!sansIA(), el), "ia-remettre": (d, el) => changer(false, el), "ia-change-quoi": () => ouvrir("aos", quoi),
});
