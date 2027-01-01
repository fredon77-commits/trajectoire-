// Chercher sans IA : les mots tapés, retrouvés dans les réponses écrites d'avance et dans le dictionnaire. Ni modèle, ni devinette. Même forme que assistant.js, pour la loupe et l'aide.
import { FAQ, visible } from "../contenu/faq.js";
import { parcours } from "../etat.js";
import { nu } from "../pepite/mots.js";
export { sensDuMot } from "./lexique.js";
const VIDES = new Set("les des une est que qui quoi pour par sur dans avec sans mon mes ton tes son ses ma ta sa je tu il elle on nous vous ils elles pas plus mais donc comment pourquoi quand combien quel quelle quels quelles cest suis ai as peut peux dois doit faut faire fait veut dire aux ce cet cette ces au du de la le un et ou en ne se si".split(" "));
const cherches = (q) => nu(q).split(" ").map((m) => m.replace(/(?:x|s)$/, "")).filter((m) => m.length > 2 && !VIDES.has(m));
let fiches = null; const toutes = () => (fiches ??= FAQ.map((f) => [f, ` ${nu(f.q)} `, ` ${nu((f.mots || []).join(" "))} `, ` ${nu(f.r)} `]));
function notes(q) {
  const T = cherches(q); if (!T.length) return [];
  return toutes().map(([f, titre, mots, texte]) => { let n = 0, vus = 0; for (const t of T) { const k = ` ${t}`, p = titre.includes(k) ? 5 : mots.includes(k) ? 3 : texte.includes(k) ? 1 : 0; n += p; if (p > 1) vus++; else if (!p) n -= 3; } return [f, n, vus]; }).filter(([, n, vus]) => vus > 0 && n >= 3).sort((a, b) => b[1] - a[1]);
}
export const chercher = (q, max = 12) => notes(q).map(([f]) => f).filter((f) => visible(f, parcours(), true)).slice(0, max);
/** La réponse existe, mais dans un autre parcours. */
export const ailleurs = (q) => parcours() === "budget" && !chercher(q, 1).length && notes(q).some(([f, n]) => n >= 5 && visible(f, "epargne", true));
