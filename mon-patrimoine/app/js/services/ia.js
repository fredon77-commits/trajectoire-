// L'IA connectée, au choix. Sans elle, Pépite est un guide : des conseils, des questions et des réponses à toucher (pepite/guide.js). Avec elle, on lui écrit.
//   accord    E.reglages.enligne : null (jamais demandé), "non", "question", "chiffres" (avec les totaux du budget du mois) ; iaOui : la version de l'accord, iaLe : sa date
//   source    l'IA branchée (la page d'essai branche Claude, outils/beta/ia.js) ; sinon le serveur de Mon Cap
//   preparer  la question prête à envoyer soi-même à son IA (Claude, ChatGPT…) : aucune clé, aucun compte à relier
// brancher({ nom, demander({ question, historique, contexte, budget, direct }) -> { texte, sources } | null }) ; nom : comment elle s'appelle à l'écran.
import { CONFIG } from "../config.js";
import { E, M, B, parcours } from "../etat.js";
import { eur } from "../ui.js";
import { enLigne } from "./api.js";
import { masquer } from "./moderation.js";
import { formatDirect } from "../calculs/demande-ia.js";
import { estReponse } from "../calculs/reponse-ia.js";

let source = null;
export const brancher = (s) => { source = s; };
export const branchee = () => !!source;
export const possible = () => !!source || enLigne();
// Ce qui part a changé : un ancien oui ne vaut pas pour ça. À augmenter avec le texte de l'écran « Connecter mon IA » (ecrans/connecter.js).
export const OUI = 3;
const OUIS = ["question", "chiffres"];
export const accordee = () => possible() && OUIS.includes(E.reglages.enligne) && E.reglages.iaOui === OUI;
/** v : "non", "question" ou "chiffres". L'accord garde sa version et son jour ; le retirer efface les deux. */
export function choisir(v) { Object.assign(E.reglages, OUIS.includes(v) ? { enligne: v, iaOui: OUI, iaLe: new Date().toISOString().slice(0, 10) } : { enligne: "non", iaOui: null, iaLe: null }); }
export const nom = () => source?.nom || "une IA en ligne";
// Fermé partout où l’analyse d’impact (CNIL) n’est pas écrite : seule la page d’essai privée l’ouvre (outils/beta/ia.js).
export const budgetPermis = () => (source ? source.budget === true : CONFIG.chiffresEnLigne);
export const montreBudget = () => accordee() && budgetPermis() && E.reglages.enligne === "chiffres";
/** Les totaux du mois, sans un nom de ligne, sans un placement : exactement ce qui part quand la case est cochée. */
export function budgetDuMois() {
  const m = M(); if (!m?.genere) return ""; const b = B(), e = (c) => eur(c, { clair: true });
  return [`Mois : ${new Date(`${m.cle}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`, `Reste prévu à la fin du mois : ${e(b.finApres)}`, `Total des revenus : ${e(b.revenus)}`, `Total des charges fixes : ${e(b.charges)}`, `Total des dépenses prévues : ${e(b.budgets)}`, ...(parcours() === "budget" ? [] : [`Matelas gardé : ${e(b.matelas || 0)}`, `Épargne possible : ${e(Math.max(0, b.epargne || 0))}`])].join("\n");
}

// Une réponse venue d'ailleurs se relit avant de s'afficher : du texte simple, jamais un ordre d'achat ou de vente.
const PRODUIT = "(?:nvidia|tesla|apple|amazon|lvmh|bitcoin|ethereum|solana|etf|scpi|cryptos?|actions?|obligations?|pea|assurance[- ]vie|per|cto|livret a|ldds|lep|placements?|positions?|parts|titres?|lignes?)";
const ORDRE = new RegExp(`(?:^|[.!?:;]\\s+|\\n(?:- )?)(?:achète|achètes-en|vends|revends|achetez|vendez|investis tout|renforce|allège)(?=[\\s.,!:;]|$)|(?<!\\p{L})je te (?:conseille|recommande|suggère) (?:de |d’|d')(?:l’|l'|en |les? )?(?:acheter|vendre|investir|renforcer|alléger|garder|placer)|(?<!\\p{L})tu (?:dois|devrais|pourrais|peux|as intérêt à|ferais mieux de) (?:\\p{L}+ )?(?:acheter|vendre|renforcer|alléger|revendre|conserver|garder)(?!\\p{L})[^.!?\\n]{0,60}(?<!\\p{L})${PRODUIT}(?!\\p{L})|(?<!\\p{L})(?:renforce|allège|garde|conserve|vends|achète) (?:ton|ta|tes|ce|cet|cette|ces|du|des|de l’|le|la|les) [^.!?\\n]{0,30}${PRODUIT}(?!\\p{L})|(?<!\\p{L})(?:mets|place|investis|répartis|consacre)(?: donc| plutôt)? (?:\\d+ ?%|la moitié|un tiers|un quart|\\d[\\d ]* ?€)[^.!?\\n]{0,40}(?<!\\p{L})${PRODUIT}(?!\\p{L})|\\d+ ?% (?:en|dans|sur|d’|de) (?:ton |ta |tes |des |un |une |l’)?${PRODUIT}(?!\\p{L})[^.!?\\n]{0,40}\\d+ ?% (?:en|dans|sur|d’|de)`, "iu");
export function relire(t) {
  const x = String(t ?? "").replace(/```[\s\S]*?```/g, " ").replace(/\*\*|__|`/g, "").replace(/^#+\s*/gm, "").replace(/^\s*[*•]\s+/gm, "- ").replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1").replace(/ *— */g, " : ").replace(/\n{3,}/g, "\n\n").trim();
  if (!x || ORDRE.test(x)) return null; return x.length > 1800 ? `${x.slice(0, 1800).replace(/[^.!?]*$/, "").trim()}` || null : x;
}
// « [[FAIS: ajoute l'action Nvidia]] » : un changement que l'IA propose. L'appli ne le fait pas : elle le montre sur un bouton, puis le relit elle-même.
const FAIS = /\[\[?\s*FAIS\s*:\s*([^\]\n]{3,200}?)\s*\]?\]/gi;
export function geste(t) { const G = [...String(t ?? "").matchAll(FAIS)].map((m) => m[1].replace(/^[«"“\s]+|[»"”\s.]+$/g, "")).filter(Boolean); return { texte: String(t ?? "").replace(FAIS, " ").replace(/[ \t]+\n/g, "\n").trim(), faire: G.length === 1 ? G[0] : G.length ? G.slice(0, 5).join(", ") : null }; }
// « Je gagne 1 900, mon loyer c'est 650, je mets 400 de courses… » : elle range le tout dans un bloc, que la baguette montre ligne par ligne avant de noter (ecrans/baguette.js).
const BLOC = /(?:```\w*\s*)?^[ \t>*]*MON CAP[ \t*]*$[\s\S]*?(?:^[ \t>*]*FIN[ \t*]*$|$(?![\s\S]))(?:\s*```)?/m;
export function ranger(t) { const m = BLOC.exec(String(t ?? "")); return m && estReponse(m[0]) ? { reste: t.replace(m[0], " ").trim(), bloc: m[0] } : { reste: String(t ?? ""), bloc: null }; }
/** @param historique le fil : seuls ses échanges avec elle (ia: true) partent. Ce qui a été compris ou calculé ici reste ici.
 *  @returns {Promise<{texte:string,faire?:string,bloc?:string,sources:{url:string,titre:string}[]}|null>} seulement par une source branchée ; le serveur passe par cerveau.js */
export async function demander(question, historique = [], { direct = null } = {}) {
  if (!source || !accordee()) return null;
  // Pendant qu'elle écrit : la même relecture qu'à la fin, et jamais un repère à l'écran.
  const enDirect = direct && ((t) => { const x = relire(String(t ?? "").replace(/(?:\[|```|^[ \t>*]*MON CAP)[\s\S]*$/m, "")); if (x) direct(x); }), avec = montreBudget() && budgetDuMois();
  const r = await source.demander({ question: masquer(question), historique: historique.filter((m) => m.texte && m.ia).slice(-12).map(({ de, texte }) => ({ de, texte: masquer(String(texte).slice(0, 700)) })), contexte: avec ? masquer(avec) : null, budget: parcours() === "budget", format: formatDirect(parcours()), direct: enDirect }), { reste, bloc } = ranger(r?.texte), { texte: dit, faire: geste_ } = geste(reste), faire = bloc ? null : geste_, texte = relire(dit) || (bloc ? "J’ai rangé ce que tu m’as dit. Regarde, puis valide." : faire && !dit ? "Je peux m’en occuper." : null);
  if (r?.hors) return { hors: true };
  return texte ? { texte, ...(faire ? { faire } : {}), ...(bloc ? { bloc } : {}), sources: (r.sources || []).filter((s) => /^https:\/\//.test(s?.url || "")).slice(0, 4).map((s) => ({ url: s.url, titre: String(s.title || s.url).slice(0, 90) })) } : null;
}
/** La question à coller dans son IA. Les chiffres : les totaux du mois, sans nom, et seulement si la personne coche la case. */
export const preparer = (question, chiffree) => `Réponds en français, avec des mots simples et en quelques phrases.
${parcours() === "budget" ? "Je m’occupe seulement de mon budget de tous les jours." : "Ne me dis pas quoi acheter ou vendre : explique-moi comment comparer les frais, le risque, la durée et l’impôt."}
Si un taux, un plafond ou une règle a pu changer, dis-le et donne-moi la page officielle où vérifier. Si tu ne sais pas, dis-le aussi.
${chiffree && budgetDuMois() ? `\nMon budget du mois :\n${masquer(budgetDuMois())}\n` : ""}
Ma question : ${String(question || "").trim() || "…"}`;
