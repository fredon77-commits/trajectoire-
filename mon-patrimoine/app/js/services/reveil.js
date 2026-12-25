// Pépite se réveille à un moment calme, par petites tranches : sa première réponse arrive aussi vite que les suivantes.
// Rien n'est lu ni écrit chez la personne : les phrases ci-dessous sont neutres, et chaque outil est seulement essayé une fois.
import { E } from "../etat.js";
import { eveiller, scores, classer, pret } from "./classer.js";
import { intention } from "./intentions.js";
import { reveil as regles, detresse, examiner } from "./moderation.js";
import { sujet } from "./sujet.js";
import { repondre } from "./assistant.js";
import { caractere } from "./caractere.js";
import { comprendre } from "../pepite/comprendre.js";
import { redire } from "../pepite/redire.js";
import { puisje } from "../pepite/puisje.js";
import { tournure } from "../pepite/tournures.js";
import { titre } from "../pepite/titre.js";
import { calcul } from "../pepite/calculs.js";
import { precise } from "../pepite/precises.js";
import { bilan } from "../pepite/bilan.js";
import { demanderPlan } from "./cerveau.js";

const CALME = 24, PHRASES = ["bonjour", "note 12 euros de courses", "c’est quoi un livret ?"];
function* etapes() {
  while (!pret()) { eveiller(); yield; }
  yield* regles(); yield* regles(); // deux lectures : le moteur du téléphone prépare chaque règle en deux temps
  for (const p of PHRASES) for (const f of [scores, classer, intention, detresse, examiner, sujet, repondre, redire, calcul, (x) => puisje(x, E), (x) => tournure(x, E), (x) => titre(x, E), (x) => precise(x, E), (x) => bilan(x, E), (x) => caractere(x, {}), (x) => comprendre(x, { E })]) { f(p); yield; }
}
let travail = null, fini = false;
/** Lance le réveil, ou le laisse continuer. Il s'efface devant un doigt sur l'écran. */
export function reveil() {
  if (travail || fini) return; travail = etapes();
  const pas = () => { if (navigator.scheduling?.isInputPending?.()) return setTimeout(pas, CALME * 4); const t = performance.now(); try { while (performance.now() - t < 8) if (travail.next().done) { travail = null; fini = true; return dernier(); } } catch { travail = null; fini = true; return; } setTimeout(pas, CALME); };
  pas();
}
// Pour finir, trois phrases passent par toute la chaîne, comme un essai : aucune trace, aucun réseau.
async function dernier() { if (!E.parcours) return; for (const p of PHRASES) { await new Promise((ok) => setTimeout(ok, CALME * 2)); await demanderPlan(p, { essai: true }).catch(() => {}); } }
