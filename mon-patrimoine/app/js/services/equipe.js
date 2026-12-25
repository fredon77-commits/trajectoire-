// L'équipe de Starflit : huit petits agents, chacun son métier. Ce fichier ne décide rien : il raconte ce que chacun a fait sur une phrase, à partir de ce que cerveau.js a vraiment répondu.
import { classer, motsDe, exemplesAppris } from "./classer.js";
import { demanderPlan } from "./cerveau.js";
import { secret } from "./moderation.js";
import { FAQ, visible } from "../contenu/faq.js";
import { ACTIONS } from "../pepite/actions.js";
import { E, parcours } from "../etat.js";

const nombre = (n) => String(Math.floor(n / 100) * 100).replace(/\B(?=(\d{3})+$)/g, "\u00a0"); // « plus de 20 100 » : jamais plus que le vrai compte
/** { id, icone, teinte, nom, role } : dans l'ordre où ils passent. */
export const equipe = () => [
  { id: "gardienne", icone: "shield-check", teinte: 1, nom: "La gardienne", role: "Elle passe en premier. Un appel à l’aide, une arnaque, un numéro de carte : elle arrête tout pour te protéger." },
  { id: "lectrice", icone: "book-open", teinte: 2, nom: "La lectrice", role: "Elle lit ta phrase malgré les fautes, le langage SMS et les mots mal entendus au micro." },
  { id: "memoire", icone: "layers", teinte: 3, nom: "La mémoire", role: `Elle compare ta phrase à plus de ${nombre(exemplesAppris())} phrases d’exemple, écrites pour l’entraîner.` },
  { id: "trieuse", icone: "signpost", teinte: 4, nom: "La trieuse", role: `Elle cherche le bon sujet parmi ${FAQ.filter((f) => visible(f, parcours())).length} réponses écrites à l’avance.` },
  { id: "comptable", icone: "notebook-pen", teinte: 5, nom: "La comptable", role: "Elle prépare le geste : ajouter, corriger, supprimer. Rien ne change sans ton oui." },
  { id: "calculatrice", icone: "variable", teinte: 6, nom: "La calculatrice", role: "Elle fait les comptes avec les chiffres que tu as notés." },
  { id: "relectrice", icone: "check-check", teinte: 7, nom: "La relectrice", role: "Elle vérifie que la réponse va avec ta question. Sinon, je te dis que je ne sais pas." },
  { id: "cheffe", icone: "crown", teinte: 8, nom: "La cheffe", role: "Elle réunit les avis de l’équipe et choisit quoi te répondre." },
];

const titre = (id) => FAQ.find((f) => f.id === id)?.q;
const CALCUL = new Set(["lire", "simuler"]);
const nomGeste = (a) => { try { const p = ACTIONS[a.nom]?.preparer(a.args || {}, E); return p?.ok ? p.nom : null; } catch { return null; } };
/** Ce que l'équipe fait d'une phrase, sans rien noter ni rien envoyer. Rend { alerte } s'il faut d'abord aider, sinon { avis: { gardienne: "…" }, fin }. */
export async function observer(phrase) {
  const dit = String(phrase ?? "").trim(); if (!dit) return null;
  const p = await demanderPlan(dit, { essai: true }), r = p.reponse; if (r?.urgence || r?.secours || r?.appui || secret(dit)) return { alerte: true };
  const k = classer(dit), lus = motsDe(dit).filter((m) => m !== "?").join(" "), gestes = p.actions.filter((a) => !CALCUL.has(a.nom)), calcul = p.actions.some((a) => CALCUL.has(a.nom)) || !!r?.perso, perdue = !p.actions.length && !p.question && (!r || r.score === 0 || !!r.contact), faible = Math.max(...k.fiches.map((f) => f.score)) < k.inconnu;
  const sujet = k.acte > k.fiches[0].score ? "Ça ressemble à quelque chose à faire, pas à une question." : faible ? "Je ne reconnais aucun de mes sujets." : k.sur >= 0.8 ? `Je reconnais : « ${titre(k.id)} »` : `J’hésite. Le plus proche : « ${titre(k.id)} »`;
  const fait = p.question ? "On te demande une précision." : gestes.length ? (gestes.every((a) => a.nom === "aller") ? "On t’ouvre le bon écran." : "On te montre le changement, et on attend ton oui.") : perdue ? "On te dit qu’on n’est pas sûres, et tu peux écrire au support." : calcul ? "On te donne le résultat." : "On te répond.";
  return { fin: fait, avis: {
    gardienne: "Rien d’inquiétant, la phrase passe.", lectrice: `J’ai lu : « ${lus.length > 90 ? `${lus.slice(0, 90)}…` : lus} »`,
    memoire: k.proche > 0.85 ? "J’ai déjà appris une phrase presque pareille." : k.proche > 0.45 ? "J’ai appris des phrases qui lui ressemblent." : "Cette tournure est nouvelle pour moi.",
    trieuse: sujet, comptable: gestes.length ? `Geste prêt : ${gestes.map(nomGeste).filter(Boolean).slice(0, 2).join(", ") || "il me manque un détail"}.` : p.question ? "Il me manque un détail pour préparer le geste." : "Rien à noter ici.",
    calculatrice: calcul ? "J’ai fait le calcul avec tes chiffres." : "Pas de calcul pour cette phrase.", relectrice: perdue ? "Aucune réponse ne va assez bien avec la question." : p.question ? "Il manque un détail : mieux vaut demander que deviner." : gestes.length ? "Le geste va avec ta demande." : "La réponse va avec la question.", cheffe: fait } };
}
