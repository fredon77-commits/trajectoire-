// L'IA connectée, au choix. Pépite pense dans le téléphone : sans un oui, rien ne part.
//   accord    E.reglages.enligne : null (jamais demandé), "non", "question", "chiffres"
//   source    ce qui répond quand Pépite ne sait pas : le serveur de Mon Cap, ou une source branchée (la bêta branche Claude, outils/beta/ia.js)
//   preparer  la question prête à envoyer soi-même à son IA (Claude, ChatGPT…) : aucune clé, aucun compte à relier
// brancher({ nom, demander({ question, historique, contexte, budget }) -> { texte, sources } | null }) ; nom : comment elle s'appelle à l'écran.
import { E, parcours } from "../etat.js";
import { enLigne } from "./api.js";
import { contexte as chiffres } from "./assistant.js";
import { masquer } from "./moderation.js";

let source = null;
export const brancher = (s) => { source = s; };
export const branchee = () => !!source;
export const possible = () => !!source || enLigne();
export const accordee = () => possible() && ["question", "chiffres"].includes(E.reglages.enligne);
export const nom = () => source?.nom || "une IA en ligne";
const avec = () => E.reglages.enligne === "chiffres";

// Une réponse venue d'ailleurs se relit avant de s'afficher : du texte simple, jamais un ordre d'achat ou de vente.
const ORDRE = /(?:^|[.!?:;]\s+|\n(?:- )?)(?:achète|achètes-en|vends|revends|achetez|vendez|investis tout|garde tes)(?=[\s.,!:;]|$)|\bje te (?:conseille|recommande) (?:de |d’|d')(?:l’|l'|en |les? )?(?:acheter|vendre|investir)|\btu (?:dois|devrais) (?:tout )?(?:acheter|vendre|investir)\b/i;
export function relire(t) {
  const x = String(t ?? "").replace(/```[\s\S]*?```/g, " ").replace(/\*\*|__|`/g, "").replace(/^#+\s*/gm, "").replace(/^\s*[*•]\s+/gm, "- ").replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1").replace(/ *— */g, " : ").replace(/\n{3,}/g, "\n\n").trim();
  if (!x || ORDRE.test(x)) return null; return x.length > 1800 ? `${x.slice(0, 1800).replace(/[^.!?]*$/, "").trim()}` || null : x;
}
// « [[FAIS: ajoute l'action Nvidia]] » : un changement que l'IA propose. L'appli ne le fait pas : elle le montre sur un bouton, puis le relit elle-même.
const FAIS = /\[\[?\s*FAIS\s*:\s*([^\]\n]{3,200}?)\s*\]?\]/gi;
export function geste(t) { const G = [...String(t ?? "").matchAll(FAIS)].map((m) => m[1].replace(/^[«"“\s]+|[»"”\s.]+$/g, "")).filter(Boolean); return { texte: String(t ?? "").replace(FAIS, " ").replace(/[ \t]+\n/g, "\n").trim(), faire: G.length === 1 ? G[0] : G.length ? G.slice(0, 5).join(", ") : null }; }
/** @returns {Promise<{texte:string,faire?:string,sources:{url:string,titre:string}[]}|null>} seulement par une source branchée ; le serveur passe par cerveau.js */
export async function demander(question, historique = []) {
  if (!source || !accordee()) return null;
  const r = await source.demander({ question: masquer(question), historique: historique.slice(-6).map(({ de, texte }) => ({ de, texte: masquer(String(texte).slice(0, 400)) })), contexte: avec() ? masquer(chiffres()) : null, budget: parcours() === "budget" }), { texte: dit, faire } = geste(r?.texte), texte = relire(dit) || (faire && !dit ? "Je peux m’en occuper." : null);
  return texte ? { texte, ...(faire ? { faire } : {}), sources: (r.sources || []).filter((s) => /^https:\/\//.test(s?.url || "")).slice(0, 4).map((s) => ({ url: s.url, titre: String(s.title || s.url).slice(0, 90) })) } : null;
}
/** La question à coller dans son IA. Les chiffres : des totaux, sans nom, et seulement si la personne coche la case. */
export const preparer = (question, chiffree) => `Réponds en français, avec des mots simples et en quelques phrases.
${parcours() === "budget" ? "Je m’occupe seulement de mon budget de tous les jours." : "Ne me dis pas quoi acheter ou vendre : explique-moi comment comparer les frais, le risque, la durée et l’impôt."}
Si un taux, un plafond ou une règle a pu changer, dis-le et donne-moi la page officielle où vérifier. Si tu ne sais pas, dis-le aussi.
${chiffree ? `\nMes chiffres :\n${masquer(chiffres())}\n` : ""}
Ma question : ${String(question || "").trim() || "…"}`;
