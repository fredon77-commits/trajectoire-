// Le cerveau de Pépite : une phrase entre, un plan d'actions sort. Il ne touche jamais aux données : seul actions.js écrit.
//
// demanderPlan(phrase, { page, maintenant, historique }) -> { actions, question, reste, sur, refus, reponse, exemples, niveau }
//   reponse   Pépite répond au lieu d'agir (objet de assistant.js). Toujours à montrer en premier.
//   question  { texte, champ, choix:[{ texte, valeur }], attend } ; attend = sujet du dialogue à ouvrir, sinon choisir(plan, valeur) ou suivre(plan, phrase)
//   refus     ce qui ne peut pas se faire : [{ nom, phrase, ecran }]
//   sur       sous SUR, on montre toujours le récapitulatif avant de noter : aConfirmer(plan.actions, E, { doute: plan.sur < SUR })
//   exemples  deux phrases à proposer quand rien n'est compris
//   niveau    1 dans l'appli, 2 l'IA du téléphone, 3 l'IA en ligne (seulement si la personne a dit oui)
import { E, parcours } from "../etat.js";
import { comprendre, reponse } from "../pepite/comprendre.js";
import { trancher } from "../pepite/dialogue.js";
import { ACTIONS, examiner, verifier, decrire } from "../pepite/actions.js";
import { montants } from "../pepite/nombres.js";
import { repondre, contexte as chiffres } from "./assistant.js";
import { detresse, intime } from "./moderation.js";
import { appel, enLigne } from "./api.js";
import { greffon } from "./natif.js";

export const SUR = 0.75;
// Reconnues par une règle d'assistant.js, pas par la simple recherche de fiches (qui, elle, donne un score).
const ARNAQUES = new Set(["code-par-sms", "carte-volee", "argent-facile", "reperer-arnaque"]), IA = 0.6, DELAI = 5000;
const FORME = `Réponds seulement par ce JSON : {"actions":[{"nom":"ligne-mettre","args":[{"champ":"nom","valeur":"Loyer"},{"champ":"montant","valeur":"600"}]}],"reste":""}`;
const QUESTION = /\?|^\s*(?:pourquoi|comment|est[- ]ce|combien|quand|quoi|c.est quoi|je (?:peux|dois))\b/i;
const EXEMPLES = { budget: ["J’ai payé 42 euros de courses", "Remplis mes charges fixes"], epargne: ["Mets mon loyer à 600 et ma box à 25", "Combien il me reste ce mois-ci ?"], patrimoine: ["Mon livret A est à 3 200 euros", "J’ai payé 42 euros de courses"] };
const vide = (o = {}) => ({ actions: [], question: null, reste: "", sur: 0, refus: [], reponse: null, exemples: [], niveau: 1, ...o });

// Regarde le plan de près : la première question à poser, ce qui est impossible. Chaque choix porte la suite du plan.
function tendre(p) {
  if (!p.actions.length) return p; const { question: q, refus } = examiner(p.actions, E);
  const choix = q && q.choix.map((c, i) => ({ texte: c.texte, valeur: i, suite: p.actions.flatMap((a, k) => (k !== q.i ? [a] : c.actions || [{ ...a, args: { ...a.args, ...c.args } }])) }));
  return { ...p, refus, question: q ? { texte: q.texte, champ: q.champ, choix, i: q.i } : p.question };
}
/** La personne a touché un choix. */
export function choisir(p, valeur) { const c = p.question?.choix?.[valeur]; return c ? tendre({ ...p, actions: c.suite, question: null }) : p; }
/** Elle a répondu à la question avec ses mots : « 42 euros », « sur le compte joint », « non ». Si elle parle d'autre chose, on repart de sa nouvelle phrase. */
export async function suivre(p, phrase, contexte = {}) {
  const q = p.question; if (detresse(phrase) > 0 || !q || q.attend) return demanderPlan(phrase, contexte);
  const somme = p.actions[q.i]?.args?.montant; if (q.champ === "nom" && !q.choix.length && somme && !reponse(phrase) && !montants(phrase).length) return demanderPlan(`${phrase} ${somme / 100} euros`, contexte); // « mets 50 », « pour les courses »
  const c = trancher({ ...q, choix: q.choix.map((x) => ({ ...x, args: x.suite?.[q.i]?.args })) }, phrase, E, null, contexte.maintenant);
  if (c?.suite) return tendre({ ...p, actions: c.suite, question: null }); if (c?.args && q.i !== undefined) return tendre({ ...p, question: null, actions: p.actions.map((a, k) => (k === q.i ? { ...a, args: { ...a.args, ...c.args } } : a)) });
  const r = reponse(phrase); if (r === "non" || r === "annuler") return vide({ sur: 1, reponse: { texte: "D’accord, je ne note rien." } }); return r ? p : demanderPlan(phrase, contexte);
}

// Une IA peut inventer. On ne garde que les sommes réellement dites, et tout passe par le récapitulatif.
function relireIA(brut, phrase) {
  const dites = new Set(montants(phrase).flatMap((m) => [m.centimes, m.autre]).filter(Number.isFinite)), sommes = (a) => Object.entries(a.args).filter(([k]) => ACTIONS[a.nom].champs[k].type === "euros").map(([, v]) => Math.abs(v));
  return verifier(brut).filter((a) => sommes(a).every((v) => dites.has(v)));
}
async function telephone(phrase) {
  // La phrase reste sur le téléphone, mais l'IA de Google envoie des mesures d'usage : seulement après un oui dans les réglages.
  const accord = E.reglages.iaTelephone === true, G = accord && greffon("CerveauLocal"); if (!G) return null; let t;
  try {
    if (!(await G.etat({ accord }))?.pret) return null; const r = await Promise.race([G.demander({ accord, consigne: `${decrire()}\n\n${FORME}`, phrase, delai: DELAI }), new Promise((ok) => { t = setTimeout(ok, DELAI + 1000); })]);
    const actions = relireIA(r?.texte, phrase); return actions.length ? vide({ actions, sur: IA, niveau: 2 }) : null;
  } catch { return null; } finally { clearTimeout(t); }
}
async function ligne(phrase, historique = []) {
  const accord = E.reglages.enligne; if (!enLigne() || !["question", "chiffres"].includes(accord)) return null;
  const m = E.mois[E.courant], noms = m && ["comptes", "charges", "depenses", "revenus"].map((l) => `${l} : ${m[l].map((x) => x.nom).join(", ")}`).join("\n");
  try {
    const x = await appel("POST", "/v1/assistant", { question: phrase, plan: parcours() || "budget", historique: historique.slice(-8).map(({ de, texte }) => ({ de, texte })), ...(accord === "chiffres" ? { contexte: [chiffres(), noms].filter(Boolean).join("\n").slice(0, 2000) } : {}) });
    if (x?.alerte && x.reponse) return vide({ reponse: { texte: x.reponse, ia: true, urgence: true, ...(x.alerte === "violences" && { secours: "violence", muet: true }) }, niveau: 3 });
    const actions = relireIA(x, phrase); if (actions.length) return vide({ actions, sur: IA, niveau: 3 }); return x?.reponse ? vide({ reponse: { texte: x.reponse, ia: true }, niveau: 3 }) : null;
  } catch { return null; }
}

export async function demanderPlan(phrase, contexte = {}) {
  const dit = String(phrase ?? "").trim(); if (!dit) return vide({ exemples: exemples() });
  // La détresse puis les arnaques passent avant tout : une réponse, jamais une action, jamais le serveur.
  const su = repondre(dit); if (detresse(dit) > 0 || su.urgence || (ARNAQUES.has(su.id) && su.score === undefined)) return vide({ reponse: su, sur: 1 });
  // Pépite ne parle que d'argent (sujet.js, par repondre) : hors sujet, elle le dit et ne fait rien. Dans un mélange, elle fait la partie qui parle d'argent, puis le dit (apres).
  if (su.hors === "tout") return vide({ reponse: su, sur: 1 });
  if (su.hors === "partie" && su.finance && su.finance !== dit) { const p = await demanderPlan(su.finance, contexte); return p.reponse ? vide({ reponse: su, sur: 1 }) : { ...p, apres: su.apres || null }; }
  const { rien, ...r } = comprendre(dit, { E, ...contexte }), agit = r.actions.length > 0, net = agit && r.sur >= SUR;
  if ((intime(dit) || su.secours) && !net) return vide({ reponse: su, sur: 1 }); if (r.reste && agit && intime(r.reste)) return vide({ reponse: repondre(r.reste), sur: 1 });
  if (rien) return vide({ sur: 1, reponse: QUESTION.test(dit) && (su.sur || su.perso) ? su : { texte: "D’accord, je ne note rien." } });
  if (agit || r.question) {
    if (!net && r.sur < 0.5 && (su.sur || su.perso)) return vide({ reponse: su, sur: 1 });
    const q = r.question; return tendre(vide({ actions: r.actions, reste: r.reste, sur: r.sur, question: q && { texte: q.texte, champ: "choix", attend: q.attend || null, choix: (q.choix || []).map((c, i) => ({ texte: c.texte, valeur: i, suite: [...r.actions, ...(c.actions || [])] })) } }));
  }
  if (su.sur || su.perso) return vide({ reponse: su, sur: 1 });
  return (await telephone(dit)) || (await ligne(dit, contexte.historique)) || vide({ reponse: su, reste: dit, exemples: su.hors === "doute" ? [] : exemples() });
}
const exemples = () => EXEMPLES[parcours() || "budget"];
