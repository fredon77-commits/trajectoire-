// Une fiche et une question parlent-elles de la même chose ? On compte les mots forts qu'elles partagent, à l'oreille (« crédi » et « crédit » se retrouvent).
// Pépite ne propose pas un sujet sans aucun mot commun, sauf si le classeur y croit vraiment.
import { FAQ } from "../contenu/faq.js";
import { motsDe, phon } from "./classer.js";

const VIDES = new Set("avec sans pour dans mais plus moins tout tous toute toutes cette cela celui celle faire fait fais faut avoir etre suis sont etait quoi quel quelle quels quelles combien comment pourquoi quand depuis encore deja aussi bien tres trop peut peux veux veut dois doit droit droits vous nous elle elles leur leurs mon mes ton tes son ses est une des les que qui pas ca je tu il on me te se ne et ou au aux du de la le un y en ce ma ta sa si car donc comme chez entre vers par sur sous meme autre autres chaque chose choses truc juste vrai vraiment alors apres avant pendant toujours jamais rien moi toi lui eux ici petit petite grand grande bon bonne mieux non oui merci bonjour mettre mets prendre prend prends savoir sais dire dit parler parle passe passer demande demander euros euro argent mois jour jours annee an ans semaine nouveau nouvelle utiliser compte question marche change changer arrive arriver reste donne donner cher monsieur madame gens fois idee ecrire ecris appli application place cas code voir vois voit paye payer pris lieu partir chiffre chiffres perds perd perte depenses depense".split(" ").map(phon));
const racines = (t) => new Set(motsDe(t).filter((w) => w.length > 2 && !/\d/.test(w)).map(phon).filter((p) => p.length > 1 && !VIDES.has(p)).map((p) => p.slice(0, 6)));
let memo = null; const table = () => (memo ||= new Map(FAQ.map((f) => [f.id, racines([f.q, ...f.mots].join(" "))])));
/** Le nombre de mots forts en commun. */
export function parente(question, id) { const V = table().get(id); return V ? [...racines(question)].filter((r) => V.has(r)).length : 0; }
/** La fiche qui partage le plus avec la question, parmi celles du classeur : { id, communs }, ou null. Seulement si le doute est petit. */
export function voisine(question, k, garde = () => true) {
  const X = k.fiches.slice(0, 3).filter((x) => garde(x.id)).map((x) => ({ id: x.id, score: x.score, communs: parente(question, x.id) })).sort((a, b) => b.score + b.communs * 0.1 - a.score - a.communs * 0.1)[0];
  return X && k.acte < X.score && k.inconnu < 0 && X.score > k.fiches[0].score - 0.2 && ((X.communs > 1 && k.sur >= 0.62) || (X.communs > 2 && k.sur >= 0.55)) ? X : null;
}
