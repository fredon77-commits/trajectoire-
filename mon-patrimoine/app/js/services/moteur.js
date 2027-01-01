// Le moteur de langue de Pépite et les fiches d'aide sont ce que le site a de plus lourd (plus de la moitié de tout le code).
// Le premier écran n'attend jamais après eux : ils arrivent juste après, au calme (main.js), ou dès qu'on ouvre Pépite, la loupe ou l'aide.
// prendre() : une promesse, chargée une seule fois ; une coupure de réseau se rattrape à l'essai suivant.
// vu(suite) : ce qui est déjà là, sinon null ; il se charge, puis suite() redessine l'écran, une seule fois. vu() : sans rien charger.
import { sansIA } from "../sans-ia.js";
const paresseux = (charge) => {
  let la = null, attente = null; const suites = new Set(), finir = (faire) => { const L = [...suites]; suites.clear(); if (faire) for (const f of L) f(); };
  const prendre = () => attente ??= charge().then((x) => (la = x), (e) => { attente = null; throw e; });
  return [prendre, (suite) => { if (!la && suite) { if (!suites.size) prendre().then(() => finir(true), () => finir(false)); suites.add(suite); } return la; }];
};
export const [chargerFiches, fiches] = paresseux(() => import("../contenu/faq.js"));
// Mes impôts, ma déclaration : les pages de ecrans/plus-tard.js.
export const [chargerTard, tardives] = paresseux(() => import("../ecrans/plus-tard.js"));
/** Sans IA : la même recherche, mot à mot (mots-cherches.js). */
const [, parLesMots] = paresseux(() => Promise.all([import("./mots-cherches.js"), chargerFiches()]).then(([m]) => m));
const [chargerPepite, avecPepite] = paresseux(() => Promise.all([import("./assistant.js"), import("../ecrans/chat.js"), chargerFiches()]).then(([a]) => a));
/** Tout ce qu'un geste peut demander. Sans IA, ni le modèle ni le chat ne se chargent. */
export const charger = () => (sansIA() ? chargerFiches() : chargerPepite());
/** De quoi chercher une réponse : { chercher, sensDuMot, ailleurs }, ou null le temps que ça arrive. */
export const moteur = (suite) => (sansIA() ? parLesMots(suite) : avecPepite(suite));
