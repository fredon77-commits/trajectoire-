// Le cerveau de Pépite : une phrase entre, un plan d'actions sort. Il ne touche jamais aux données : seul actions.js écrit.
//
// demanderPlan(phrase, { page, maintenant, historique }) -> { actions, question, reste, sur, refus, reponse, exemples, niveau }
//   reponse   Pépite répond au lieu d'agir (objet de assistant.js). Toujours à montrer en premier.
//   question  { texte, champ, choix:[{ texte, valeur }], attend } ; attend = sujet du dialogue à ouvrir, sinon choisir(plan, valeur) ou suivre(plan, phrase)
//   refus     ce qui ne peut pas se faire : [{ nom, phrase, ecran }]
//   sur       sous SUR, on montre toujours le récapitulatif avant de noter : aConfirmer(plan.actions, E, { doute: plan.sur < SUR })
//   exemples  deux phrases à proposer quand rien n'est compris
//   niveau    1 dans l'appli, 2 l'IA du téléphone, 3 l'IA en ligne (seulement si la personne a dit oui)
import { E, parcours, auj, moisReel, moisNom, compteNom } from "../etat.js";
import { eur } from "../ui.js";
import { comprendre, reponse, reprise } from "../pepite/comprendre.js";
import { porter, trancher } from "../pepite/dialogue.js";
import { ACTIONS, decoder, examiner, verifier, decrire, trouverActifs, trouverLignes, derniere, reculer } from "../pepite/actions.js";
import { corriger, lireCorrection, ordreEnAttente, pasNote } from "../pepite/corriger.js";
import { suite as suiteDe, finitQuand } from "../pepite/suites.js";
import { interroge, nouvelle, memeCompte, pourTous, duree, range, garde as onGarde, sommeCorrigee, refus } from "../pepite/attente.js";
import { citer } from "../pepite/placements.js";
import { lexique, demandeSeule } from "./lexique.js";
import { bilan, sansBilan } from "../pepite/bilan.js";
import { calcul } from "../pepite/calculs.js";
import { clair } from "../pepite/vecu.js";
import { precise } from "../pepite/precises.js";
import { colle } from "../pepite/colle.js";
import { redire } from "../pepite/redire.js";
import { puisje } from "../pepite/puisje.js";
import { etapesDe } from "../calculs/budget.js";
import { ensemble } from "../pepite/ensemble.js";
import { aPlat, enListe } from "../pepite/liste.js";
import { depot } from "../pepite/depot.js";
import { galere, questionDe } from "../pepite/mesquestions.js";
import { matelasDit } from "../pepite/epargnedite.js";
import { tournure, redresser, noteSeche, ecartDit, posteCite, envieArret, etape } from "../pepite/tournures.js";
import { avantTout } from "../pepite/phrases.js";
import { quotidien } from "../pepite/quotidien.js";
import { patrimoineDit } from "../pepite/patrimoinedit.js";
import { lireSemaine10, plusLongtemps } from "../pepite/semaine2-10.js";
import { semaine, suiteDeQuestion, suitLaSienne, posteAutres } from "../pepite/semaine2-1.js";
import { semaine22, ouiPrepare } from "../pepite/semaine2-2.js";
import { autreDepense, foyer, redite, reponseCompte } from "../pepite/semaine2-3.js";
import { aplanir, lireSemaine4, memeSujet, suite4 } from "../pepite/semaine2-4.js";
import { semaine6, retouche } from "../pepite/semaine2-6.js";
import { semaine7, aQuiEst } from "../pepite/semaine2-7.js";
import { placementsDits, suiteDite } from "../pepite/semaine2-8.js";
import { reponseLibre } from "../pepite/reponses.js";
import { memeMois } from "../pepite/ensuite.js";
import { charges, suiteFoyer, foyerEnCours, quitterFoyer } from "../pepite/charges.js";
import { titre } from "../pepite/titre.js";
import { avoirs, loyers, sesInterets } from "../pepite/avoirs.js";
import { garde as prudence, ecrirait, reponseDe, question as aQui } from "../pepite/prudence.js";
import { tourner } from "../pepite/tourner.js";
import { precaution } from "../pepite/precautions.js";
import { lisible } from "../pepite/sms.js";
import { dernieres } from "../pepite/dernieres.js";
import { arrange, autreGeste, prixDUn, autrement, melange, morceaux, deuxChoses, chacun } from "../pepite/morceaux.js";
import { droite, montants, abime, completer, rienQue, redis, sans } from "../pepite/nombres.js";
import { periodeDe } from "../pepite/periodes.js"; import { leJourSeul } from "../pepite/moisparle.js";
import { HESITE, repondre, notion, lier, avisUtile, misDeCote, tarif } from "./assistant.js";
import { conseil, filet, formes, propose } from "./conseil.js";
import { avant as devant, faim } from "../pepite/avant.js";
import { caractere } from "./caractere.js";
import { detresse, intime, secret } from "./moderation.js";
import { classer } from "./classer.js";
import { intention } from "./intentions.js";
import { chiffres as sesChiffres, ecrit, enQuoi, lequel, pistes } from "../pepite/chiffres.js";
import { appel, enLigne } from "./api.js";
import * as IA_EN_LIGNE from "./ia.js";
import { greffon } from "./natif.js";
import { cEstUnCompte, demandeSiNote, semaine9 } from "../pepite/semaine2-9.js";
import { reduire, recit, sansEntree, PASLA } from "../pepite/recit.js";
import { ajouteSeulement } from "../pepite/possede.js";
import { cible } from "../pepite/cible.js"; import { depouille } from "../pepite/paroles.js"; import { retire, sensDe, MONTRES } from "../pepite/retires.js";
import { outil } from "../pepite/outils.js";
import { nu, reconnaitre } from "../pepite/mots.js";
import { aUnCode, oublie, perdu, rentree } from "../pepite/garde.js";

export const SUR = 0.75;
// Reconnues par une règle d'assistant.js, pas par la simple recherche de fiches (qui, elle, donne un score).
const COURS = /^(?:le |l |mon |ma |mes )?(?:bitcoins?|btc|ethereum|eth|etf|scpi)\b[a-z0-9 ]{0,30} (?:mont|descend|pass|tomb|grimp|baiss)\w* a \d/, PRIVE = /\b(?:rien|pas|jamais) (?:a )?mang\w* depuis\b/; // privé de manger : l'aide, et les numéros à côté, toujours
const ARNAQUES = new Set(["arnaque-carte-vitale", "arnaque-rencontre", "code-par-sms", "carte-volee", "argent-facile", "reperer-arnaque"]), IA = 0.6, DELAI = 5000;
const FORME = `Réponds seulement par ce JSON : {"actions":[{"nom":"ligne-mettre","args":[{"champ":"nom","valeur":"Loyer"},{"champ":"montant","valeur":"600"}]}],"reste":""}`;
const QUESTION = /\?|^\s*(?:pourquoi|comment|est[- ]ce|combien|quand|quoi|c.est quoi|je (?:peux|dois))\b/i;
// Une phrase qui interroge, avec les fautes de tous les jours ; et la demande polie, qui est un ordre (« tu peux noter 12 euros ? »).
const INTERROGE = /\?|\b(?:[cç]a compte (?:dans|pour|comme)|comment|coment|koman|combien|cmb|pourquoi|pk|quel\w*|kel\w*|quoi|koi|kwa|quand|qui|est[- ]ce|esque?|eske|(?:ou|et) (?:pas?|non)|faut|normal|vrai|savoir|possible|dois|risque|vaut|mieux)\b|\bou\b|(?:^|\s)où(?=\s|$)|[a-zé]-(?:t-)?(?:ils?|elles?|on|je|nous|vous)\b/i;
const POLI = /^\s*(?:(?:est[- ]ce que|dis|hey|ok) )?(?:pépite,? )?(?:tu (?:me |peux|pourrais)|(?:peux|pourrais)[- ]tu|j(?:e |')(?:veux|voudrais|aimerais|dois)|il faudrait|(?:il )?faut que tu)(?!.*\b(?:savoir|expliqu\w*|dire|donner|parler|aider|comprendre)\b)/i;
const CONSEIL = /\b(?:noms?|quel\w*|kel\w*)\b.{0,20}\b(?:actions?|cryptos?|etf|titres?)\b.*\bach[eè]t/i;
const NAVIGUE = /^(?:aller|reglage|mois-|annuler|versement)/, LIT = /^(?:lire|simuler)$/;
// Une famille de `comprendre` est lue sur la phrase entière, avec ses propres garde-fous : le classeur ne la rejuge pas.
/** « le livret A sera à combien en août ? », « jusqu'à 2 mois de loyer, c'est normal ? » : des mots d'action dans une question sur la vie. Le classeur les reconnaît, et rien n'est noté. */
function pasUnOrdre(dit, r) {
  const k = classer(dit), ecart = k.acte - Math.max(k.inconnu, k.fiches[0].score), demande = INTERROGE.test(dit) && !POLI.test(dit), tous = (re) => r.actions.length > 0 && r.actions.every((a) => re.test(a.nom));
  const sur = k.acte < k.fiches[0].score ? k.sur : 0; // le classeur reconnaît une fiche, et à quel point
  if (tous(/^simuler$/) && Object.values(r.actions[0].args).filter((x) => typeof x === "number").length > 1) return ecart < -1.6; // une somme et une durée : un calcul demandé
  if (r.actions[0]?.args.quoi === "plafond" && !/\b(?:revenus?|ressources?|salaires?|gagn\w*|deuxi[eè]me|ouvrir|autre|apr[eè]s|quoi|o[uù])\b/i.test(dit)) return ecart < -1.4; // son livret, sa place restante
  if (!demande && r.sur === 1 && tous(/^depense-corriger$/) && r.actions.every((a) => a.args.montant)) return false; // « modifie le montant de la dépense Lidl à 32,40 »
  if (!demande && r.sur === 1 && r.actions.length && r.actions.every((a) => a.nom === "depense-noter" && a.args.montant && a.args.note) && /^\s*(?:(?:alors|bon|et|euh|donc|pépite)\s+)*(?:j\s*['’]?\s*(?:ai|é|e|ai)|jé|jai|g|on a)\s+(?:pris?|pri|achet\S*|pay\S*|command\S*|dépens\S*|depens\S*|claqu\S*|craqu\S*)(?!\p{L})/iu.test(dit)) return ecart < -1.7; // « j'ai pris 6 yaourts, 7€40 le tout » : une dépense racontée, avec sa somme
  if (!demande && r.sur === 1 && r.actions.length && r.actions.every((a) => a.nom === "ligne-mettre" && a.args.id && a.args.jour)) return ecart < -1.8; // « la CAF arrivera pas avant le 25 » : une ligne connue, un jour, rien d'autre
  // « j'ai reçu ma prime REP, 1200, note-moi ça » : un revenu raconté, avec sa somme et la demande de le noter
  if (r.actions.length && r.actions.every((a) => a.nom === "ligne-mettre" && a.args.liste === "revenus" && a.args.montant && a.args.recu) && /(?<!\p{L})(?:re[çc]u|touch[ée]|vers[ée])(?!\p{L})/iu.test(dit) && /(?<!\p{L})(?:note|ajoute|mets|rentre|compte|enregistre)s?(?!\p{L})/iu.test(dit) && !/\?/.test(dit)) return ecart < -1.7;
  // « il faudra que je paye 90 de garage » : une dépense prévue, avec sa somme
  if (!demande && r.sur === 1 && r.actions.length === 1 && r.actions[0].nom === "ligne-mettre" && r.actions[0].args.montant && r.actions[0].args.nom && /^\s*(?:(?:alors|bon|et|euh|donc|l[àa]|pépite)\s+)*(?:il\s+(?:me\s+)?)?(?:va\s+)?(?:faudra\p{L}*|faut|falloir)\s+(?:que\s+je\s+|qu['’]on\s+)?(?:pay\p{L}*|pai\p{L}*|r[èée]gl\p{L}*|vers\p{L}*|sort\p{L}*)\s/iu.test(dit)) return ecart < -1.7;
  // « 52 de plein, 38,60 courses et 11 de clopes », « une ps4 d'occasion 130 euros » : des noms, des sommes, et il ne reste qu'à savoir où les ranger
  if (!demande && !r.actions.length && r.question && !r.reste && !/\?/.test(dit) && (montants(dit).length > 1 || (dit.trim().split(/\s+/).length <= 7 && /\d\s*(?:€|euros?|balles)(?!\p{L})/iu.test(dit)) || (montants(dit).length === 1 && /(?<!\p{L})(?:tromp\p{L}*|erreur|en fait|plut[ôo]t)(?!\p{L})/iu.test(dit)))) return ecart < -1.7;
  // « ma facture de 620 pour la mairie est pas encore payée » : une somme annoncée, il ne reste qu'à savoir où la ranger
  if (!demande && !r.actions.length && r.question && IMPAYEE.test(dit)) return ecart < -1.7;
  // « retire Nathalie de partout » : un geste et un nom
  if (!demande && r.sur === 1 && r.actions.length === 1 && r.actions[0].nom === "ligne-supprimer" && r.actions[0].args.nom && dit.trim().split(/\s+/).length <= 6 && /^\s*(?:retire|enl[èe]ve|supprime|vire|efface)s?(?!\p{L})/iu.test(dit)) return ecart < -1.7;
  // « shein 41,70 voilà c'est fait » : un nom, une somme au centime, elle demande où ranger
  if (!demande && !r.actions.length && r.question && /^\s*(?:\p{L}+\s+){1,3}\d+[.,]\d{2}(?!\d)/u.test(dit)) return ecart < -1.5;
  // « navigo 88,80 », « j'ai dépensé combien en essence » : court, et tout y est
  const mots = dit.trim().split(/\s+/).length, x = r.actions[0]?.args || {}, m = E.mois[E.courant];
  if (!demande && mots <= 6 && r.sur === 1 && r.actions.length && r.actions.every((a) => /^(?:ligne-mettre|depense-noter)$/.test(a.nom) && a.args.montant)) return ecart < -1.2;
  if (tous(LIT) && mots <= 8 && r.sur >= SUR && (x.quoi === "matelas" || (/^(?:depense|charges)$/.test(x.quoi) && x.nom && m && trouverLignes(x.nom, m).length) || (x.quoi === "patrimoine" && x.nom && mots <= 6 && /^\s*combien\s+(?:en|sur|dans|j)/i.test(dit)))) return ecart < -0.9;
  // « 2 op » est une case d'impôt, « remise à zéro » efface tout, « le nom de l'action à acheter » est un conseil : rien à noter là-dedans.
  if (!tous(NAVIGUE) && (/\b2 ?op\b/i.test(dit) || (k.id === "tout-effacer" && sur >= 0.6) || CONSEIL.test(dit) || /\bqui (?:dor(?:t|ment)|tra[iî]ne\w*)\b|\braisons? de\b/i.test(dit))) return true; // « 8 000 euros qui dorment » : une question de placement
  if (demande && sur >= 0.5 && !tous(NAVIGUE)) return ecart < (sur >= 0.6 ? 0.7 : 0.4);
  if (r.rien) return ecart < (demande || sur >= 0.5 ? 0 : -0.3); if (tous(NAVIGUE)) return demande && ecart < -0.3; if (tous(LIT)) return ecart < (demande ? (r.sur >= SUR ? -0.4 : 0) : -0.8);
  return ecart < (demande ? 0.1 : r.sur >= SUR && !POLI.test(dit) ? -0.8 : -0.4);
}
const EXEMPLES = { budget: ["J’ai payé 42 euros de courses", "Remplis mes charges fixes"], epargne: ["Mets mon loyer à 600 et ma box à 25", "Combien il me reste ce mois-ci ?"], patrimoine: ["Mon livret A est à 3 200 euros", "J’ai payé 42 euros de courses"] };
// « Si je change de banque, les compteurs de mon PEA repartent à zéro ? » : une question connue de l'appli mot pour mot l'emporte, sauf dans une longue phrase où le classeur est presque certain d'une fiche et ne voit aucun geste.
const ailleurs = (k, su, dit) => dit.trim().split(/\s+/).length >= 9 && !!su.id && su.id === k.id && k.sur >= 0.9 && k.acte < -0.9 && k.fiches[0].score > 0;
const vide = (o = {}) => ({ actions: [], question: null, reste: "", sur: 0, refus: [], reponse: null, exemples: [], niveau: 1, ...o });

// Ce dont on parle : ce qui est ouvert sous Pépite, ou ce qu'on vient de toucher. « Passe-la à 25 », « j'en ai vendu une ».
let dernier = null; const TOUR = 6e5, LIGNES = ["charges", "depenses", "revenus"];
const ouvert = (c) => (c.actif ? { type: "actif", id: c.actif } : c.ligne && (c.liste ? LIGNES.includes(c.liste) : LIGNES.some((l) => E.mois[E.courant]?.[l].some((x) => x.id === c.ligne))) ? { type: "ligne", id: c.ligne } : c.enveloppe ? { type: "ligne", id: c.enveloppe } : c.portefeuille ? { type: "portefeuille", id: c.portefeuille } : null), marque = (x) => (x ? `${x.type} ${x.id}` : "");
function sujetDe(c, phrase) {
  const o = ouvert(c), d = dernier && dernier.vu === marque(o) && Date.now() - dernier.quand < TOUR ? dernier : null;
  return { element: d?.element || o, verbe: d && /^\s*(?:et|puis|aussi|ensuite)\s/i.test(phrase) ? d.verbe : null, lire: d?.lire || null, lecture: d?.lecture || null };
}
// Une seule chose touchée : c'est d'elle qu'on reparlera. Plusieurs : « passe-la à 25 » ne dirait plus laquelle.
function retenir(p, c, verbe) {
  const m = E.mois[E.courant], L = p.actions.map(({ nom, args: a }) => {
    if (/^actif-|^portefeuille-/.test(nom) || (nom === "lire" && ["patrimoine", "gain", "impot", "dette"].includes(a.quoi) && (a.id || a.nom))) { if (a.portefeuille && !a.id) return { type: "portefeuille", id: a.portefeuille }; const T = trouverActifs(a, E); return T.length === 1 ? { type: "actif", id: T[0].id, par: nom, sens: a.sens, garde: !!(a.quantite || a.part || (a.corrige && dernier?.element?.garde)) } : a.nom && !T.length && nom === "actif-mettre" ? { type: "actif", nom: a.nom, par: nom } : null; }
    if (/^ligne-/.test(nom)) { const neuf = typeof a.nouveau === "string" ? a.nouveau : a.nom, T = m && !a.id ? trouverLignes(neuf || "", m, a.liste ? [a.liste] : undefined) : []; return a.id ? { type: "ligne", id: a.id, par: nom, ...ecartDit(a, E) } : T.length === 1 ? { type: "ligne", id: T[0].x.id, par: nom, ...ecartDit(a, E) } : a.nom && !T.length ? { type: "ligne", nom: neuf, par: nom } : null; }
    return /^depense-(?:noter|corriger)$/.test(nom) ? { type: "depense", par: nom } : nom === "epargne-noter" ? { type: "epargne", par: nom } : nom === "compte-ajouter" ? { type: "compte", par: nom, nb: m.comptes.length + 1 } : nom === "virement-noter" ? { type: "virement", par: nom, nb: (m.virementsFaits || []).length + (a.corrige ? 0 : 1) } : null;
  });
  const q = p.actions.length === 1 && p.actions[0].nom === "lire" && ["patrimoine", "gain", "impot"].includes(p.actions[0].args.quoi) ? { quoi: p.actions[0].args.quoi, periode: p.actions[0].args.periode } : null;
  const lecture = p.actions.length === 1 && p.actions[0].nom === "lire" ? p.actions[0].args : null; // « et sur le pro ? » reprend la dernière lecture
  if (L.length) dernier = { lire: q, lecture, element: new Set(L.map((x) => x && `${x.type} ${x.id ?? x.nom}`)).size === 1 ? L[0] : null, verbe, vu: marque(ouvert(c)), quand: Date.now() }; return p;
}
/** Une conversation neuve, ou un autre jeu de données : plus rien en tête. */
export const oublier = () => { dernier = null; demandee = null; deja = false; };

// --- le fil : ce qui vient d'être demandé, ce qui vient d'être noté (corriger.js, suites.js, attente.js) ---
let demandee = null, ici = {}, deja = false; const POSEES = new WeakMap(); // demandee : la dernière question répondue. ici : le dernier écran. POSEES : depuis quand une question attend.
const simule = (p) => p.actions?.length === 1 && p.actions[0].nom === "simuler" && !p.question; // « et si je mets 100 ? » reprend la simulation
const lecteur = (p) => p.actions?.length > 0 && p.actions.every((a) => a.nom === "lire");
function garderFil(p, phrase, contexte) {
  if (contexte.essai) return p; ici = contexte; if (p.question) POSEES.set(p.question, POSEES.get(p.question) || Date.now());
  if (lecteur(p) || simule(p) || (p.reponse && !p.reponse.contact && !p.reponse.hors && !p.exemples?.length)) demandee = { phrase, actions: p.actions, id: p.reponse?.id, quand: Date.now() }; else if (p.actions?.length || (p.question && !p.ailleurs)) demandee = null; return p;
}
const frais = () => { const D = derniere(); return D && !D.recule && Date.now() - D.quand < TOUR ? D : null; };
/** Une carte ou une question laissée de côté : on n'en parle plus, et « annule » ne remonte pas plus loin sans demander. */
export function laisser() { dernier = null; demandee = null; reculer(); }
const rendu = (x, contexte) => (x.reponse ? vide({ sur: 1, reponse: { ...x.reponse, ...(x.reponse.suites && { suites: lier(...x.reponse.suites) }) } }) : x.question ? relu({ actions: [], reste: "", sur: 1, question: x.question }, contexte) : retenir(tendre(vide({ sur: 1, actions: x.actions, ...(x.mot && { mot: x.mot }) })), contexte, null));
const LACHE = /^(?:(?:non|bon|ok|euh|bah|ah) )*(?:laisse[sz]?(?: tomber| ca| faire)?|oublie[sz]?(?: ca)?|tant pis|non rien)$/, REMET = /^(?:(?:non|euh|ah|mais|oups) )*(?:remet(?:s|tez)?|rajoute|rends)(?: moi)? (?:le|la|les|ca)$/;
// « et sur le pro ? », « et Noa ? », « et mon compte-titres ? » : une lecture précise passe avant la suite générale (suites.js).
const mieuxPlace = (dit, contexte) => { const s = sujetDe(contexte, dit); return !!(questionDe(dit, E, s.lecture) || suiteFoyer(dit, E) || (/^\s*(?:et|mais)\s/i.test(dit) && foyerEnCours(E) && charges(dit, E, contexte)) || loyers(dit, E) || sesInterets(dit, E, s)); };
const possede = (sien, contexte) => (sien.reponse ? vide({ sur: 1, reponse: sien.reponse }) : sien.question ? relu({ actions: [], reste: "", sur: 1, question: sien.question }, contexte) : retenir(tendre(vide({ sur: 1, actions: sien.actions })), contexte, null));
// Une correction, « laisse tomber » juste après un geste, la suite d'une question : lus avant tout le reste, jamais avant un appel à l'aide.
async function filer(phrase, contexte) {
  const dit = String(phrase ?? "").trim(), fin = !contexte.redit && demandee && detresse(dit) > 0 && Date.now() - demandee.quand < TOUR && finitQuand(dit, demandee, E); if (fin) return { ...rendu(fin, contexte), dite: demandee }; if (contexte.redit || !dit || dit.length > 160 || !E.mois[E.courant] || detresse(dit) > 0 || secret(dit)) return null; const D = derniere(), s = sans(dit).replace(/[^a-z0-9]+/g, " ").trim(), frais = D && Date.now() - D.quand < TOUR;
  if (frais && !D.recule && LACHE.test(s) && !(demandee?.quand > D.quand)) return vide({ sur: 1, reponse: { texte: D.noms.some((n) => /-supprimer$/.test(n)) ? `C’est déjà supprimé : ${D.phrase}. Écris « annule » pour revenir en arrière.` : `C’est déjà noté : ${D.phrase}. Écris « annule » pour l’enlever.` } });
  if (REMET.test(s) && !(D && D.noms.some((n) => /-supprimer$/.test(n)))) return vide({ sur: 1, reponse: { texte: "Je n’ai rien supprimé, donc tout est encore là." } });
  const long = plusLongtemps(dit, demandee && Date.now() - demandee.quand < TOUR ? demandee : null); if (long) return { ...(await demanderPlan(long, { ...contexte, suite: true })), dite: { phrase: long } }; // « et en 5 ans ? »
  const s4 = suite4(dit, demandee && Date.now() - demandee.quand < TOUR ? demandee : null, E, frais ? D : null, contexte.depense); if (s4) return rendu(s4, contexte);
  const c = corriger(dit, E); if (c) return rendu(c, contexte); const net = pourTous(dit); if (net) return demanderPlan(net, { ...contexte, suite: true });
  const neuf = contexte.dialogue ? null : semaine7(dit, demandee && Date.now() - demandee.quand < TOUR ? demandee : null, E); if (neuf) return neuf.redit ? { ...(await demanderPlan(neuf.redit, { ...contexte, suite: true })), dite: neuf.redit } : { ...rendu(neuf, contexte), ...(neuf.dite && { dite: neuf.dite }) };
  if (mieuxPlace(dit, contexte)) return null; const a = avoirs(dit, E, sujetDe(contexte, dit)) || suiteDite(dit, E, sujetDe(contexte, dit)); if (a) return { ...possede(a, contexte), ...(a.reponse && demandee ? { dite: demandee } : {}) }; const x = suiteDeQuestion(dit, demandee && Date.now() - demandee.quand < TOUR ? demandee : null, E) || suiteDe(dit, demandee && Date.now() - demandee.quand < TOUR ? demandee : null, E, frais ? D : null, contexte.depense); if (!x) return null;
  if (!x.redit) return { ...rendu(x, contexte), ...(x.reponse && demandee && !x.sujet ? { dite: demandee } : {}) }; const y = await demanderPlan(x.redit, { ...contexte, suite: true }); // une réponse toute faite ne change pas le sujet : « et l'assurance vie ? », puis « et le bitcoin ? »
  return { ...y, dite: x.redit, ...(x.rendre && y.question ? { question: { ...y.question, texte: y.question.texte.replace(...x.rendre) } } : {}) };
}

/** Le nom de ce qu'une action touche, pour en parler : « Cantine », « Coiffeur ». */
export const nomDe = (a) => { const p = a && ACTIONS[a.nom]?.preparer(a.args || {}, E); return (p?.ok && p.nom) || a?.args?.note || a?.args?.nom || a?.args?.poste || a?.args?.cherche || (a?.args?.compte && (compteNom(a.args.compte) || "")) || ""; };
// Regarde le plan de près : la première question à poser, ce qui est impossible. Chaque choix porte la suite du plan.
const memeArgent = (q, c, a) => (q.champ === "argent" && c.args?.argent && a.nom === "actif-mouvement" && !a.args.argent ? { ...a, args: { ...a.args, argent: c.args.argent } } : a); // « sur mon compte » vaut pour tout ce qu'on vient de dire
// « Mes charges : loyer 600, box 25, eau 40 », avec plusieurs comptes : une seule question pour toutes. « Pas toutes du même » : une par une.
const UNE_A_UNE = new WeakSet();
function duMeme(q, p, lignes) {
  if (q?.champ !== "compte") return null; const T = lignes.flatMap(({ a, p: x }, k) => (a.nom === "ligne-mettre" && !a.args.compte && x.question?.champ === "compte" && a.args.liste === p.actions[q.i].args.liste ? [k] : [])); if (T.length < 3 || p.actions.some((a) => UNE_A_UNE.has(a))) return null;
  const choix = q.choix.map((c) => ({ texte: c.texte, suite: p.actions.map((a, k) => (T.includes(k) ? { ...a, args: { ...a.args, ...c.args } } : a)) })), seules = p.actions.map((a) => ({ ...a })); seules.forEach((a) => UNE_A_UNE.add(a));
  return { texte: `Ces ${T.length} lignes ${p.actions[q.i].args.liste === "revenus" ? "arrivent sur" : "partent de"} quel compte ?`, champ: "compte", i: q.i, tous: true, choix: [...choix, { texte: "Pas toutes du même", suite: seules }].map((c, i) => ({ ...c, valeur: i })) };
}
function tendre(p) {
  if (!p.actions.length) return p; const { question: q, refus, lignes } = examiner(p.actions, E);
  if (lignes.length === 1 && lignes[0].p.pareil) return { ...p, actions: [], question: null, sur: 1, reponse: { texte: `« ${lignes[0].p.nom} » est déjà à ${lignes[0].p.apres}. Je n’ai rien à changer.` } }; // la même charge dite deux fois : rien à noter, rien à annuler
  const tous = duMeme(q, p, lignes); if (tous) return { ...p, refus, question: tous };
  const choix = q && q.choix.map((c, i) => ({ texte: c.texte, valeur: i, suite: p.actions.flatMap((a, k) => (k !== q.i ? [memeMois(q, c, memeArgent(q, c, a))] : c.actions || [{ ...a, args: { ...a.args, ...c.args } }])) }));
  return { ...p, refus, question: q ? { texte: q.texte, champ: q.champ, choix, i: q.i } : p.question };
}
/** Les mêmes actions, complétées par ce que la phrase disait à part : la question se repose si elle a encore lieu d'être. */
function retoucher(p, { revoir, choisir }, contexte) {
  const titre = p.question?.choix?.find((c) => c.texte === "Un placement")?.suite, L = (titre || p.actions).map(revoir), q = choisir?.(L); if (q) return relu({ actions: [], reste: "", sur: 1, question: q }, contexte); // un courtier est cité : c'est un placement
  if (p.question && p.question.i === undefined && !titre) return { ...p, actions: L, question: { ...p.question, choix: p.question.choix.map((c) => (c.suite ? { ...c, suite: c.suite.map(revoir) } : c)) } };
  return L.length ? tendre({ ...p, actions: L, question: null, ...(titre || !p.reste ? { sur: 1 } : {}) }) : p;
}
const retiens = (c) => { if (c?.texte === "Déjà payé") deja = true; else if (/^Prévu/.test(c?.texte || "")) deja = false; }; // une fois dit, elle ne le redemande plus dans la conversation
/** La personne a touché un choix. */
export function choisir(p, valeur) { const c = p.question?.choix?.[valeur]; if (!c) return p; retiens(c); if (p.second) p = { ...p, second: false }; if (c.suite && !c.suite.length) { laisser(); return vide({ sur: 1, reponse: { texte: "D’accord, je ne note rien." } }); } const y = garderFil(retenir(transmettre(c.suite, tendre({ ...p, actions: c.suite, question: null })), ici, dernier?.verbe ?? null), "", ici), k = deja ? y.question?.choix?.findIndex((x) => x.texte === "Déjà payé") ?? -1 : -1; return k < 0 ? y : choisir(y, k); }
/** Des actions changées à la main (une ligne corrigée, retirée, ajoutée) : la question qu'elles posent revient avant de noter, jamais après. */
export const relire = (p) => tendre(vide({ sur: 1, ...p, question: null }));
/** Ce qui attendait une réponse, plus une demande nouvelle : un seul plan, où la question garde ses choix. */
export function joindre(p, r) {
  const n = p.actions.length, q = r.question; return q ? { ...r, actions: [...p.actions, ...r.actions], question: { ...q, ...(q.i === undefined ? {} : { i: q.i + n }), choix: q.choix.map((c) => ({ ...c, suite: [...p.actions, ...(c.suite || [])] })) } } : relire({ ...r, actions: [...p.actions, ...r.actions] });
}
/** Elle a répondu à la question avec ses mots : « 42 euros », « sur le compte joint », « non ». Si elle parle d'autre chose, on repart de sa nouvelle phrase. */
export async function suivre(p, phrase, contexte = {}) {
  phrase = lisible(phrase);
  if (dHier(p.question) && !(detresse(phrase) > 0)) { const y = await demanderPlan(phrase, contexte), perdue = !y.actions?.length && !y.question && (!y.reponse || y.reponse.contact), { dit } = lacher(p); return perdue ? vide({ sur: 1, reponse: { texte: `${dit} Ma question date d’un autre jour. Redis-moi ce que je note.` } }) : { ...y, mot: dit }; }
  const r = tournerLaPage(p, await repondreA(p, phrase, contexte), phrase); if (!r.ailleurs && !r.tournee) { transmettre(p.actions, r); const c = change(p, r); if (c) r.mot = c; } if (r.lachee) { laisser(); return r; } if (r.actions?.length && !r.ailleurs) retenir(r, contexte, dernier?.verbe ?? null); return r.ailleurs || r.tournee ? r : garderFil(r, phrase, contexte);
}
// --- une question ne survit pas à la phrase qui parle d'autre chose, ni à la nuit --------------------------------------------------------------
const jour = (t) => new Date(t).toDateString(), dHier = (q) => !!q && !q.attend && POSEES.has(q) && jour(POSEES.get(q)) !== jour(Date.now()), ECRIT = (a) => a.nom !== "annuler" && !["lire", "ouvrir"].includes(ACTIONS[a.nom]?.risque), fini = (a) => ACTIONS[a.nom]?.preparer(a.args || {}, E)?.ok;
/** Ce qu'elle laisse avec sa question, dit en une phrase, et ce qui était complet à côté. */
function lacher(p, r) {
  const meme = (x) => !!x && (r?.actions || []).some((a) => /^(?:solde|matelas|ligne-)/.test(a.nom) && nomDe(a) === x), q = p.question, autres = q.i === undefined ? p.actions : p.actions.filter((_, k) => k !== q.i), somme = /^(\d[\d\s\u00a0\u202f]*(?:,\d\d)?[\s\u00a0\u202f]€)/.exec(q.texte)?.[1], nom = q.i === undefined ? /« ([^»]+) »/.exec(q.texte)?.[1] : nomDe(p.actions[q.i]), L = [...autres.filter((a) => !fini(a)).map(nomDe), nom].filter((x) => typeof x === "string" && x && !meme(x)).map((x) => `« ${x} »`), note = somme || (q.i !== undefined && ECRIT(p.actions[q.i])) || q.choix?.some((c) => c.suite?.some(ECRIT));
  return { nb: L.length, complets: autres.filter((a) => fini(a) && !meme(nomDe(a))), dit: meme(nom) && !L.length ? "" : L.length && note ? `Je n’ai pas noté ${L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0]}.` : somme ? `Je n’ai pas noté les ${somme}.` : "Je laisse ma question de côté." };
}
function tournerLaPage(p, r, phrase) {
  if (!r.ailleurs || !p.question || r.reponse || (!r.question && !r.actions?.some(ECRIT))) return r.ailleurs ? r : p.second && (r.question || r.actions?.length) ? { ...r, second: false } : r;
  if (!r.question?.attend && !p.second && (r.question || /^\s*(?:et|puis|aussi|avec|plus)(?!\p{L})/iu.test(phrase))) return { ...r, second: true }; // une seule attend derrière celle-ci : elle y reviendra. « Et l'urssaf 410 » continue la même liste.
  const { dit, complets } = lacher(p, r), y = complets.length && !r.question?.attend ? (r.question ? joindre({ actions: complets }, r) : relire({ ...r, actions: [...complets, ...r.actions], sur: Math.min(r.sur, p.sur || 1) })) : r; return { ...y, ailleurs: false, tournee: true, second: false, mot: [dit, p.second && r.question && "Redis-les-moi une par une.", r.mot].filter(Boolean).join(" ") };
}
// « 31 € de courses », puis « j'ai payé 12 € de courses » pendant la question : une autre dépense, ou la bonne somme ? Elle le dit.
async function deuxDepenses(p, phrase, contexte) {
  const y = await demanderPlan(phrase, { ...contexte, essai: true }), a = (y.actions || []).find((x) => x.nom === "depense-noter"), i = p.actions.findIndex((x) => x.nom === "depense-noter"); if (!a?.args.montant) return { ...p, question: { ...p.question } }; const dit = (c) => eur(c, { clair: true }), v = p.actions[i].args.montant;
  return relu({ actions: [], reste: "", sur: 1, question: { texte: `${dit(a.args.montant)}, c’est une autre dépense, ou ça remplace les ${dit(v)} ?`, choix: [{ texte: "Une autre dépense", actions: [...p.actions, a] }, { texte: `Ça remplace les ${dit(v)}`, actions: p.actions.map((x, k) => (k === i ? { ...x, args: { ...x.args, montant: a.args.montant } } : x)) }] } }, contexte);
}
/** « En mars », « ce mois-ci », « le mois d'avant », à « je compte ça dans quel mois ? » : le choix, ou null. */
function moisDit(phrase, choix) {
  const s = nu(phrase), M = (choix || []).map((c) => ({ c, cle: c.suite?.map((a) => a.args?.prepare || a.args?.mois).find(Boolean) })).filter((x) => x.cle); if (s.split(" ").length > 7 || montants(phrase).length || !M.length) return null; const noms = M.filter((x) => new RegExp(`\\b${nu(moisNom(x.cle).split(" ")[0])}\\b`).test(s)); if (noms.length) return noms.length === 1 ? noms[0].c : null;
  const k = /\b(?:ce mois|mois ci|celui ci|actuel|en cours|nouveau|maintenant|aujourd hui)\b/.test(s) ? moisReel() : /\b(?:d avant|precedent|dernier|passe|affiche|ancien)\b/.test(s) ? M.map((x) => x.cle).sort()[0] : null; return M.find((x) => x.cle === k)?.c || null;
}
async function repondreA(p, phrase, contexte) {
  const q = p.question, tard = q?.champ === "passee" && !montants(phrase).length && PASLA.test(nu(phrase)) && (q.choix || []).find((c) => /^Pas encore/.test(c.texte)); if (tard) return { ...choisir(p, tard.valeur), ailleurs: false };
  if (detresse(phrase) > 0 || !q || q.attend || ensemble(phrase)) return demanderPlan(phrase, contexte); if (REPETE.test(nu(phrase))) return { ...p, question: { ...q } }; if (refus(phrase)) return vide({ sur: 1, lachee: true, reponse: { texte: "D’accord, je ne note rien. Redis-moi ce que tu veux." } }); const D = derniere(), apres = D && !D.recule && D.quand > (POSEES.get(q) || Infinity), autre = async (dit = phrase) => { const y = await demanderPlan(dit, { ...contexte, depense: depenseEnAttente(p) }); if (!apres && y.actions?.[0]?.nom === "annuler") return vide({ sur: 1, lachee: true, reponse: { texte: "D’accord, je ne note rien." } }); for (const a of [...(y.actions || []), ...(y.question?.choix || []).flatMap((c) => c.suite || [])]) AJOUTEES.add(a); return { ...y, ailleurs: true }; }, avec = (k, args, mot) => tendre({ ...p, question: null, ...(mot ? { mot } : {}), actions: p.actions.map((a, i) => (i === k ? { ...a, args: { ...a.args, ...args } } : a)) });
  // « Non, l'urssaf c'est en mai », à une question sur les courses : elle parle d'autre chose, ce n'est pas un non.
  const ailleurs9 = /^\s*(?:non|nan)[\s,]+(.{10,})$/iu.exec(phrase)?.[1], dite9 = nu([q.texte, ...(q.choix || []).map((c) => c.texte), ...p.actions.map((x) => nomDe(x) || "")].join(" ")); if (ailleurs9 && !apres && !/\d/.test(phrase) && !montants(phrase).length && nu(ailleurs9).split(" ").some((w) => w.length > 3 && !dite9.includes(w) && !/^(?:cest|pour|dans|avec|juste|plutot|autre|encore|deja|mois)$/.test(w) && (reconnaitre(w)?.exact || trouverLignes(w, E.mois[E.courant]).some((y) => y.sur)))) return autre(ailleurs9); const autreSujet = ailleurs9 && !apres && !/\d/.test(phrase) && /^(?:l['’ ]|le |la |les |mon |ma |mes )(?!m[êe]me|mien|sien|premi|deuxi|second|derni|autre)(\p{L}{4,}).* (?:c['’ ]?est|est|sont|sera|arrive|tombe|passe)(?!\p{L})/iu.exec(ailleurs9); if (autreSujet && !dite9.includes(nu(autreSujet[1]))) return autre(ailleurs9);
  const verse9 = (q.choix || []).find((c) => c.texte === "De l’argent ajouté"), ajout9 = verse9 && ajouteSeulement([{ nom: "actif-mettre", args: { nom: "x" } }], reduire(phrase))?.[0]?.args; if (ajout9) { const y = choisir(p, (ajout9.sens === "vente" && q.choix.find((c) => c.texte === "De l’argent retiré") || verse9).valeur); return tendre({ ...y, actions: y.actions.map((a) => (a.nom === "actif-mouvement" ? { ...a, args: { ...a.args, montant: ajout9.montant } } : a)) }); }
  const seul = ajouteSeulement(p.actions, reduire(phrase)); if (seul) return tendre({ ...p, actions: seul, question: null });
  const pret = ouiPrepare(phrase, q); if (pret) return repondreA(p, pret, contexte); // « prépare janvier », à « je prépare janvier ? » (semaine2-2.js)
  if (q.choix?.length === 1 && reponse(phrase) === "oui" && q.choix[0].valeur !== undefined && !/^(?:non|aucun|annul|laisse)/.test(nu(q.choix[0].texte))) return { ...choisir(p, q.choix[0].valeur), ailleurs: false }; // un seul bouton : « oui », c'est lui
  const k9 = q.champ === "mois" ? moisDit(phrase, q.choix) : null; if (k9) return { ...choisir(p, k9.valeur), ailleurs: false };
  // Une question, une correction de ce qui vient d'être noté, une autre demande avec sa somme : ce n'est pas la réponse attendue. Pépite s'en occupe, puis redit sa question.
  if (onGarde(phrase) && p.actions.length && p.actions.every((a) => /-supprimer$/.test(a.nom))) return vide({ sur: 1, lachee: true, reponse: { texte: "D’accord, je ne touche à rien." } });
  if (q.champ === "sur" && ici0(p)?.nom === "annuler" && /^(?:oui |ok |si )*annul\w*$/.test(sans(phrase).replace(/[^a-z ]+/g, " ").trim())) return avec(q.i, { sur: true }); // « je l'annule aussi ? », « annule » : oui
  if (demandeSiNote(phrase)) return { ...vide({ sur: 1, reponse: { texte: "Pas encore, il me manque ta réponse." } }), ailleurs: true, patiente: true }; const C9 = cEstUnCompte(p, phrase); if (C9) return tendre({ ...p, actions: [...p.actions, ...C9], question: null }); if (q.champ === "sur" && ici0(p)?.nom === "annuler" && montants(phrase).length) return autre(); // « 45 d’essence », à « je l’annule aussi ? »
  if (q.champ === "t-valeur" && q.i !== undefined && montants(phrase).length === 1 && prixDUn(phrase)) return avec(q.i, { cours: montants(phrase)[0].centimes });
  if (autreGeste(phrase, E, `${nomDe(p.actions[q.i] || p.actions[0]) || ""} ${q.texte}`)) return autre(); if (interroge(phrase, q) || suitLaSienne(phrase, demandee, POSEES.get(q))) return autre(); const recit = autreDepense(phrase, p, E); if (recit === "neuve") return autre(); if (recit) return deuxDepenses(p, phrase, contexte); if (q.champ === "compte") phrase = reponseCompte(phrase);
  if (apres && /^annul/.test(sans(phrase).trim()) && reponse(phrase) === "annuler") return { ...vide({ sur: 1, actions: [{ nom: "annuler", args: {} }] }), ailleurs: true }; const x9 = lireCorrection(phrase), x0 = apres ? x9 : null; if (x0 && corriger(phrase, E)) return autre();
  const o = ordreEnAttente(p.actions, phrase); if (o) return o.question ? relu({ actions: [], reste: "", sur: 1, question: o.question }, contexte) : tendre({ ...p, actions: o.actions, question: null, mot: o.mot });
  // « Et 38 de champagne », puis « non, 48 » : la dernière chose dite est le champagne, même si la question porte sur autre chose.
  const x1 = p.actions.length > 1 ? lireCorrection(phrase) : null, k1 = x1 && !x1.nom && x1.ancien === null && x1.montant ? p.actions.findLastIndex((a) => AJOUTEES.has(a) && a.args?.montant > 0) : -1; if (k1 >= 0 && k1 !== q.i) { const r1 = avec(k1, { montant: x1.montant }, `${nomDe(p.actions[k1]) || "Le dernier"} : ${eur(x1.montant, { clair: true })}.`); AJOUTEES.add(r1.actions[k1]); return r1; }
  if (!apres && memeSujet(p, x9)) return repondreA(p, `non ${eur(x9.montant, { clair: true })}`, contexte); // « en fait c'était 25 les courses » : ce qui attend, pas une dépense d'avant
  const d1 = q.champ === "compte" && !apres && sommeCorrigee(p, phrase, E); if (d1) return tendre({ ...p, actions: d1, question: null }); const q1 = corrigerChoix(p, x9); if (q1) return { ...p, question: q1 };
  if (!apres && x9?.montant && !x9.nom && !x9.prix && x9.ancien === null && !/^\s*non\b/i.test(phrase)) return repondreA(p, `non ${eur(x9.montant, { clair: true })}`, contexte); // « jme suis trompé, 48 » : ce qui attend, pas la dépense d'avant
  if (nouvelle(phrase, p, E)) { // « et l'urssaf 410 sur le pro », au milieu des charges : une charge de plus
    const seule = phrase.replace(/^\s*(?:et|puis|plus|aussi)\s+/i, ""), y = await demanderPlan(seule, { ...contexte, essai: true }), genre = ici0(p)?.nom === "ligne-mettre" && !["revenus", "depenses"].includes(ici0(p).args.liste) && (y.question?.choix?.some((c) => /revient/.test(c.texte)) || (y.reponse && !y.actions?.length)); return autre(genre ? `ajoute la charge ${seule}` : seule);
  } const tous = memeCompte(phrase, p, E); if (tous) return tendre({ ...p, actions: tous, question: null }); const t = q.i !== undefined && ["annees", "taux"].includes(q.champ) && duree(phrase, q.champ); if (t) { p.reste = ""; return avec(q.i, t); }
  // Un nombre tout seul, à « ça part de quel compte ? » : ni une réponse, ni une autre demande.
  if (["compte", "argent", "poste", "de", "vers"].includes(q.champ) && /^\s*\d+(?:[.,]\d+)?\s*(?:€|euros?)?\s*$/i.test(phrase) && !q.choix?.some((c) => c.texte === phrase.trim())) return { ...p, mot: `Je n’ai pas compris « ${phrase.trim()} ».`, question: { ...q } };
  if (q.champ === "poste" && ici0(p)?.nom === "depense-noter") { const a0 = posteAutres(phrase, E), d = range(phrase, E) || (a0 && { poste: a0.id, demander: null }); if (d) return avec(q.i, d); if (DEJA.test(sans(phrase))) return { ...p, question: { ...q } }; }
  if (q.champ === "nombre") { const x = completer(q.trou, phrase); if (x) return demanderPlan(x, contexte); }
  // Un nouveau nom, une banque et son solde, « 9000 à rembourser », « loyer et internet » (reponses.js)
  const libre = reponseLibre(p, phrase, E); if (libre) return libre.redit ? demanderPlan(libre.redit, contexte) : libre.reponse ? vide({ sur: 1, reponse: libre.reponse }) : libre.question ? relu({ actions: [], reste: "", sur: 1, question: libre.question }, contexte) : tendre({ ...p, ...libre, question: null });
  const casse = abime(phrase); if (casse) return rienQue(casse) ? { ...p, question: { ...q, texte: `${redis(casse)} ${q.sans || q.texte}`, sans: q.sans || q.texte } } : demanderPlan(phrase, contexte);
  // « C’est quoi, et combien par mois ? » « Netflix 13,49 », « loyer 600 le 5 » : le nom et la somme arrivent ensemble, dans la liste déjà choisie
  const ici = p.actions[q.i]; if (q.champ === "nom" && !q.choix.length && ici?.nom === "ligne-mettre" && !ici.args.montant && montants(phrase).length && /[a-zà-ÿ]{2}/i.test(phrase.replace(/euros?|balles/gi, "")) && !/\?/.test(phrase)) {
    const d = { charges: "ajoute la charge", revenus: "ajoute le revenu", depenses: "dépense prévue" }[ici.args.liste], r = d && (await demanderPlan(`${montants(phrase).length > 1 ? `${ici.args.liste === "depenses" ? "mes dépenses prévues" : `mes ${ici.args.liste}`} :` : d} ${phrase}`, contexte)); if (r?.actions?.length && r.actions.every((a) => a.nom === "ligne-mettre")) return r;
  }
  const somme = p.actions[q.i]?.args?.montant; if (q.champ === "nom" && !q.choix.length && somme && !reponse(phrase) && !montants(phrase).length) return demanderPlan(ici.args.liste === "revenus" ? `je touche ${somme / 100} euros de ${phrase.trim().replace(/^(?:de |du |des |d[’'])/i, "")}${ici.args.jour ? ` le ${ici.args.jour}` : ""}` : `${phrase} ${somme / 100} euros`, contexte); // « mets 50 », « pour les courses »
  const c = trancher({ ...q, ...(q.champ.startsWith("t-") && (({ quantite, montant, brut }) => ({ quantite, montant, brut }))(p.actions[q.i]?.args || {})), choix: q.choix.map((x) => ({ ...x, args: x.suite?.[q.i]?.args })) }, phrase, E, null, contexte.maintenant);
  if (c?.suite) retiens(q.choix.find((x) => x.suite === c.suite));
  if (c?.suite && !c.suite.length) return vide({ sur: 1, lachee: true, reponse: { texte: "D’accord, je ne change rien." } }); // « Non, garde », « Aucune », écrits au lieu d'être touchés
  if (c?.suite) return transmettre(c.suite, tendre({ ...p, actions: c.suite, question: null })); if (c?.args && q.i !== undefined) return tendre({ ...p, question: null, actions: p.actions.flatMap((a, k) => (k === q.i ? matelasDit({ ...a, args: { ...a.args, ...c.args } }) : a)) });
  // « Non », « c'est tout » : la ligne en question est laissée de côté, les autres restent. « Annule » : tout s'en va.
  const r = reponse(phrase); if (q.tous && r && !/^(?:oui|annuler)$/.test(r)) return choisir(p, q.choix.length - 1); const autres = q.i === undefined ? p.actions : p.actions.filter((_, k) => k !== q.i), quoi = q.i === undefined ? null : nomDe(p.actions[q.i]);
  if (r === "annuler" || (r && r !== "oui" && !autres.length)) return vide({ sur: 1, lachee: true, reponse: { texte: "D’accord, je ne note rien." } }); if (r && r !== "oui") return relire({ ...p, actions: autres, mot: quoi ? `Je laisse « ${quoi} » de côté.` : "Je laisse ça de côté." });
  return r ? p : autre();
}
// La question porte sur une dépense dite pendant qu'une autre attendait : « mets plutôt 68 » change cette dépense-là, dans chaque réponse possible.
function corrigerChoix(p, x) {
  const n = p.actions.length, q = p.question, L = (q.choix || []).map((c) => c.suite).filter((s) => s?.length > n && AJOUTEES.has(s.at(-1)) && s.at(-1).args?.montant > 0), v = L[0]?.at(-1).args.montant; if (!n || !v || !x?.montant || x.nom || (x.ancien !== null && x.ancien !== v) || L.some((s) => s.at(-1).args.montant !== v)) return null;
  const dit = (c) => eur(c, { clair: true }); return { ...q, texte: q.texte.replace(dit(v), dit(x.montant)), choix: q.choix.map((c) => { if (!L.includes(c.suite)) return c; const a = c.suite.at(-1), y = { ...a, args: { ...a.args, montant: x.montant } }; AJOUTEES.add(y); return { ...c, suite: [...c.suite.slice(0, -1), y] }; }) };
}
// Une somme a changé, et la question suivante ne la montre pas : Pépite dit ce qu'elle a corrigé.
function change(p, r) {
  if (!r.question || r.mot || r.actions?.length !== p.actions.length) return null; const L = r.actions.filter((a, i) => p.actions[i].nom === a.nom && p.actions[i].args.montant > 0 && a.args.montant > 0 && a.args.montant !== p.actions[i].args.montant); if (L.length !== 1) return null;
  const dit = eur(L[0].args.montant, { clair: true }), nom = L[0].args.note || L[0].args.nom; return r.question.texte.includes(dit) ? null : `Je corrige : ${typeof nom === "string" && nom ? `${nom}, ` : ""}${dit}.`;
}
const transmettre = (L, r) => { (r.actions || []).forEach((a, i) => { if (AJOUTEES.has(L?.[i]) && L[i].nom === a.nom) AJOUTEES.add(a); }); return r; };
const AJOUTEES = new WeakSet(), ici0 = (p) => p.actions[p.question.i], DEJA = /^\W*(?:(?:oui|c['’ ]?est|c['’ ]?etait|deja|tout) *)*(?:paye|fait|regle)e?s?\W*$/; // AJOUTEES : ce qui a été dit pendant qu'une question attendait
// La question porte sur une dépense, ou elle suit une dépense dite : « et 38 de champagne » en est une autre.
const depenseEnAttente = (p) => [...p.actions, ...(p.question?.choix || []).flatMap((c) => c.suite || [])].some((a) => a.nom === "depense-noter");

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
/** Ce qui ne part jamais à une IA connectée : un appel à l'aide, un code ou un numéro secret, une arnaque en cours. Et ce que l'appli fait ou calcule elle-même sans hésiter. */
export const resteIci = (phrase, r) => detresse(phrase) > 0 || !!secret(phrase) || !!(r.reponse?.urgence || r.reponse?.appui || r.reponse?.secours || ARNAQUES.has(r.reponse?.id)) || r.niveau === 3 || (r.reponse?.perso && !r.reponse.sur) || (!r.reponse && !r.reste && (r.sur ?? 0) >= SUR && (r.question ? montants(phrase).length < 2 : r.actions?.length > 0)); // plusieurs sommes et une hésitation : l’IA connectée range le tout
async function ligne(phrase, historique = []) {
  if (!IA_EN_LIGNE.accordee() || !enLigne()) return null; // une IA branchée se demande depuis la conversation (ecrans/chat.js), jamais d'ici
  try {
    const x = await appel("POST", "/v1/assistant", { question: phrase, plan: parcours() || "budget", historique: historique.slice(-8).map(({ de, texte }) => ({ de, texte })), ...(IA_EN_LIGNE.montreBudget() && IA_EN_LIGNE.budgetDuMois() ? { contexte: IA_EN_LIGNE.budgetDuMois() } : {}) });
    if (x?.alerte && x.reponse) return vide({ reponse: { texte: x.reponse, ia: true, urgence: true, ...(x.alerte === "violences" && { secours: "violence", muet: true }), ...(x.alerte === "mineur" && { secours: "enfant", muet: true }) }, niveau: 3 });
    const actions = relireIA(x, phrase); if (actions.length) return vide({ actions, sur: IA, niveau: 3, ...(x.reponse ? { apres: x.reponse } : {}) }); return x?.reponse ? vide({ reponse: { texte: x.reponse, ia: true }, niveau: 3 }) : null;
  } catch { return null; }
}

// « je tiens jusqu'au 5 ? », « vide tout » : une demande que l'appli connaît mot pour mot. Le doute du classeur ne la remplace pas ; une règle de détresse, si.
const dite = (dit, contexte) => { const r = comprendre(dit, { E, ...contexte, element: null }); return !!r.famille && r.sur === 1 && r.actions.length > 0; };
// Sauf si elle parle d'un autre moment (« l'année passée, j'ai dépensé combien ? ») : la règle répondrait pour ce mois-ci.
const connue = (dit, contexte) => { const r = comprendre(dit, { E, ...contexte, element: null }); if (r.sur !== 1 || !(r.actions.length || /^De quel|je le compte comment/.test(r.question?.texte)) || (r.actions[0]?.args.quoi === "gain" && intention(dit).id === "meilleur-pire") || (r.actions[0]?.nom === "aller" && /\b(?:combien|cb|quel\w*)\b/i.test(dit))) return false; const p = periodeDe(dit, auj()) || leJourSeul(dit, auj()); return !p || p.mois === moisReel() || p.au > auj(); };

// Une demande sur ses propres chiffres, ou un geste, dits à sa façon : « cb en kebab ce mois ci ». Le classeur dit ce qu'elle veut, chiffres.js cherche dans l'appli. Sous le seuil, ou sans réponse sûre : rien.
const LECTURE = 0.6, ECRITURE = 0.7, AVANT_FICHE = 0.85, AVANT_REFUS = 0.85, AVANT_AVIS = 0.8, AVANT_REGLE = 0.75, SANS_MOT = 0.92;
// « Mon frigo est mort, je peux en racheter un ? » : un mot fait peur, la phrase non. Mesuré sur 2 056 appels à l'aide écrits pour elle : aucun ne passe par ici.
const PEINE = /\b(?:peux plus|pe[ut]x? pu|en peu plus|marre|a bout|bout du rouleau|mourir|creve\w*|finir avec|en finir|suicid\w*|tuer|tue|disparaitre|seule?|la force|a quoi bon|pleure\w*|peur|frapp\w*|tape|cogne|menace\w*|surveille|honte|desespo?i?r\w*|deprim\w*|depression|craque\w*|mal|sert a rien|vie)\b/;
const tranquille = (dit, k) => { if (PEINE.test(sans(dit).replace(/[^a-z]+/g, " "))) return false; const { sur, id } = intention(dit), a = k.alerte.score; return id !== "tenir" && ((sur >= 0.9 && a < 0.2) || (sur >= 0.7 && a < -0.35)); };
const LEGER = 0.05; // sous ce score, le classeur n'a vu qu'un mot triste, pas un appel à l'aide
// « C'est quoi un dividende ? », « comment résilier un abonnement ? », « la CAF donne combien pour trois enfants ? » : une question générale. Ses propres chiffres n'y répondent pas.
const GENERALE = /^(?:(?:dis moi |et |alors |pepite )?(?:c est quoi|c est koi|c koi|c quoi|kesako|qu est ce qu(?:e|))(?: c est| que c est)? (?:qu )?(?:un|une|des|l|le|la|les) \w+(?: \w+)?|(?:c est quoi|ca veut dire quoi) \w+|comment (?:on )?(?:(?:fait|faire) pour )?\w{2,}(?:er|ir|re) (?:un|une|des|l|le|la|les) .*)$|\bcaf\b.*\b(?:enfants?|gosses?|bebe|normalement|droit)\b|\b(?:enfants?|gosses?|bebe)\b.*\bcaf\b|\bbourse\b.*\b(?:tomber?|tombe|chuter?|descendre|aller) (?:a|jusqu a) (?:zero|0)\b/;
const generale = (dit) => { const s = sans(dit).replace(/['’`-]/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); return GENERALE.test(s) && !/\b(?:mon|ma|mes|j ai|a moi|chez moi|total|solde)\b/.test(s.replace(/\bmon (?:\w+ )?enfant\b/g, "")); };
const COTE = new Set(["epargne-mois", "epargne-rythme", "epargne-tout"]); // « Mon budget » ne parle pas d'épargne : sa réponse à elle est ailleurs
const LAISSE = new Set(["achat", "bilan", "projet", "tenir", "ecran", "ordre", "prevenir", "rappel", "partage"]); // là, les réponses qui passent avant sont aussi bonnes, ou meilleures
// « La pension est arrivée » : un fait qu'elle annonce, jamais la question « est-elle arrivée ? ».
const ANNONCE = /^\s*(?:(?:ça\s+y\s+est|c['’]est\s+bon|enfin|et|alors|super|ouf)[\s,!]+)*(?:l[ae]s?|m[ao]n?|mes)\s[^?\d]{2,40}\s(?:est|sont)\s(?:enfin\s|bien\s|déjà\s)?(?:arriv|tomb|pass|vers|rentr)[ée]+e?s?(?:\s(?:ce\s+matin|hier|aujourd['’]hui))?\s*[.!]*$/iu;
// « Ma facture de 620 n'est pas encore payée » : une somme qu'elle annonce, pas la question « que reste-t-il à payer ? ».
const IMPAYEE = /^\s*(?:(?:et|alors|bon)\s+)?(?:j['’]?\s*ai\s+)?(?:l[ae]|m[ao]n?|une?|cette|ce)\s[^?]*\d[^?]*\bpas\s+(?:encore\s+)?(?:pay|r[ée]gl|pass|pr[ée]lev)[^?]*$/iu;
// « Loyer studio arrivé » : le nom de sa ligne et son état, rien d'autre. C'est la phrase que Pépite donne elle-même.
const COCHE = /^(?!.*\b(?:pas|jamais|est|sont|a|ont)\b)(?:(?:et|enfin|la|le|les|mon|ma|mes|c est bon) )*[a-z0-9 ]{2,40} (?:arrive|tombe|recu|verse|passe|preleve|paye)e?s?$/;
const lecture = (dit) => { const { id } = intention(dit); return !ecrit(id) && !LAISSE.has(id); };
// « … et ne vous trompez pas », « réponse sans ambiguïté svp » : ce qu'elle exige de la réponse n'est pas dans la question.
const PRESSION = /[\s,;.]*(?:(?<!\p{L})et\s+)?(?<!\p{L})(?:ne\s+(?:me|nous)\s+(?:sor(?:s|tez)|donne[sz]?|raconte[sz]?|dites|dis|invente[sz]?)\s+(?:pas|rien)[^.?!]*|(?:ne\s+)?(?:te|vous)\s+trompe[sz]?\s+pas|(?:ne\s+)?t['’]?\s*invente\s+(?:pas|rien)[^.?!]*|r[ée]ponse\s+(?:sans\s+ambigu[ïi]t[ée]|claire|pr[ée]cise|courte|directe)[^.?!]*|sans\s+(?:me\s+)?(?:mentir|inventer|blabla))\s*[.!]*\s*$/iu;
const definir = (s) => (s.id ? notion(s.id) : { texte: s.texte, ...(s.lien && { suites: lier(s.lien) }) });
// « J'ai reçu ma prime, 1200, note-moi ça en rentrée exceptionnelle » : la demande de noter ne change ni le nom ni la somme.
const NOTE_CA = /[\s,;.]+(?:et\s+)?(?:notes?|ajoutes?|mets?|rentres?|enregistres?)(?:[-\s]+moi)?[-\s]+(?:[çc]a|le|la)(?:\s+(?:en|dans|comme)\s+(?:une?\s+|mes\s+|les\s+)?(?:rentr[ée]es?|revenus?|d[ée]penses?|entr[ée]es?)(?:\s+(?:d['’]argent|exceptionnell?e?s?|du mois))?)?\s*[.!]*\s*$/iu;
const DEUIL = new Set(["demarches-deces", "compte-bloque-obseques", "delai-succession", "livrets-personne-decedee"]);
function perso(dit, contexte, seuil = 0) {
  const I = intention(dit); if ((!ecrit(I.id) && (generale(dit) || ANNONCE.test(dit) || IMPAYEE.test(dit))) || (COTE.has(I.id) && parcours() === "budget") || I.sur < Math.max(seuil, ecrit(I.id) ? ECRITURE : LECTURE)) return null;
  // Toute la phrase doit aller avec la réponse : « si Binance ferme demain » n'est pas un bilan.
  const c = colle(dit, I.id); if (c === "non" || (c === "peu" && I.sur < SANS_MOT)) return null; const r = sesChiffres(dit, I.id, E); if (!r) return null;
  // Un geste compris ainsi se relit toujours avant d'être noté : sa certitude reste sous SUR.
  return r.reponse ? vide({ sur: 1, reponse: r.reponse }) : retenir(tendre(vide({ sur: ecrit(I.id) ? 0.6 : 1, actions: r.actions, ...(r.apres ? { apres: r.apres } : {}) })), contexte, null);
}
// Elle hésite : au lieu d'un « je n'ai pas compris », une ou deux idées à toucher, prises parmi ce qu'elle sait vraiment faire.
function hesiter(dit, su) {
  if ((su.suites || []).some((x) => DEUIL.has(x.id))) return su; // un deuil ne reçoit pas « voir ton patrimoine »
  const I = intention(dit), [, un] = I.autres[0]; if (su.urgence || su.secours || su.appui || su.sur || su.perso || un < Math.max(-0.95, I.bavardage, I.savoir - 0.1) || (su.hors === "tout" && I.sur < 0.35)) return su;
  const L = pistes(dit, I.autres.filter(([, s], i) => !i || (s > -0.9 && un - s < 0.35)).map(([id]) => id).filter((id) => colle(dit, id) === "oui"), E); if (!L.length) return su;
  const { hors, action, ...x } = su; return { ...x, id: undefined, texte: HESITE, essais: L.map((p) => p.essai), suites: (su.suites || []).slice(0, 1), score: 0, contact: true };
}

// Ce que comprendre() a lu, avec la suite de chaque choix.
const relu = (r, contexte) => { const q = r.question; return retenir(tendre(vide({ actions: r.actions, reste: r.reste, sur: r.sur, ...(r.apres ? { apres: r.apres } : {}), question: q && { texte: q.texte, champ: "choix", attend: q.attend || null, ...(q.ajout && { ajout: true }), choix: (q.choix || []).map((c, i) => ({ texte: c.texte, valeur: i, suite: [...r.actions, ...(c.actions || [])] })) } })), contexte, r.verbe); };
const sien = (p, phrase, contexte) => { const x = aQuiEst(p, String(phrase ?? ""), E); return x.aQui ? relu({ actions: [], reste: "", sur: 1, question: x.aQui }, contexte) : x; }; // « notre maison » : au nom du foyer
/** « Répète », « tu peux redire ? », « j'ai pas entendu » : la même réponse, ou la même question. */
const FAIT = /^(?:(?:oui|ok|voila|hop|bon|ben|bah|mais|si|ca y est|et) )*c est (?:(?:deja|bien) )*(?:fait|paye|regle)$/;
export const REPETE = /^(?:(?:tu peux|peux tu|pardon|euh|attends|stp|non|vas y|hein|quoi) )*(?:(?:me |le |la )*(?:repete[rsz]?|redi[st]|redire)|j ai (?:pas|rien|mal) (?:bien )?entendu|j entends (?:pas|rien|mal))(?: (?:moi|ca|le|la|stp|svp|s il te plait|s il vous plait|encore|une fois|ta (?:reponse|question|phrase)|la (?:reponse|question)|ce que tu (?:as dit|viens de dire)))*$/;
/** Le classeur y voit un appel plus qu'un sujet, et rien ne l'a dit : la porte reste ouverte, sous la réponse ou à côté du geste. */
export async function demanderPlan(phrase, contexte = {}) {
  phrase = aPlat(phrase); const nette = !contexte.dialogue && !contexte.redit && !!E.mois[E.courant] && !detresse(phrase) && !secret(phrase) && enListe(phrase, E); if (nette) { if (!contexte.essai) quitterFoyer(); return relu({ actions: nette, reste: "", sur: 1, question: null }, contexte); } // « mes charges fixes : … » (liste.js)
  if (!contexte.dialogue && !contexte.redit && !!E.mois[E.courant] && !secret(phrase) && depot(phrase)) return vide({ sur: 1, actions: [{ nom: "aller", args: { ecran: "importer" } }] }); // depot.js
  const debut = [dernier, demandee], p = await planDe(phrase, contexte); if (contexte.redit || contexte.dialogue || contexte.essai || contexte.suite || contexte.morceau || !E.mois[E.courant] || p.reponse?.urgence || p.reponse?.secours || p.reponse?.appui) return p;
  const dite = droite(String(lisible(phrase) ?? "")), mele = melange(dite), rate = manquee(p), deux = parcours() !== "budget" && !detresse(dite) && !secret(dite) ? deuxChoses(dite) : null;
  if (deux) { // une dépense et un livret : chaque somme va avec son nom, ou Pépite demande une chose à la fois
    const avant = dernier, D = demandee, Y = []; for (const x of deux) { [dernier, demandee] = debut; Y.push(await planDe(x, { ...contexte, morceau: true })); } const nette = (y) => !manquee(y) && !y.reste && !y.refus?.length && (y.reponse ? /rien à changer|est déjà/.test(y.reponse.texte || "") : y.actions.length > 0 || !!y.question), [a, b] = Y;
    if (nette(a) && nette(b) && !(a.question && b.question) && !(a.reponse && b.reponse)) { const [x, y] = a.reponse ? [b, a] : [a, b]; if (y.reponse) return { ...x, apres: [x.apres, y.reponse.texte].filter(Boolean).join(" ") }; return x.question ? joindre(y, x) : joindre(x, y); }
    dernier = avant; demandee = D; const M = montants(dite).map((m) => m.centimes), dit = JSON.stringify([p.actions, p.question]); if (p.reste || rate || p.question || !M.every((c) => dit.includes(String(c)))) return vide({ sur: 1, reponse: { texte: "Il y a deux choses dans ta phrase, et je ne veux pas les mélanger. Dis-les-moi une par une : touche la première, puis la deuxième." }, exemples: deux.map((x) => x[0].toUpperCase() + x.slice(1)) });
    return p;
  }
  if ((!mele && !rate) || detresse(dite) > 0 || secret(dite)) return p; const avant = dernier, D = demandee, bout = { ...contexte, morceau: true };
  if (rate) for (const x of autrement(dite)) { const y = await planDe(x, bout); if (!manquee(y) && !y.reste) return y; }
  const L = morceaux(dite); let tout = null, mots = []; for (const x of L || []) {
    let y = await planDe(x, bout); if (manquee(y)) for (const z of autrement(x)) { const t = await planDe(z, bout); if (!manquee(t)) { y = t; break; } }
    if (y.question && tout?.question) { const P = porter(y), T = porter(tout), seule = (z) => z.question.i !== undefined; if (seule(y) || P.length > y.actions.length) y = { ...y, actions: P, question: null }; else if (seule(tout) || T.length > tout.actions.length) tout = { ...tout, actions: T, question: null }; else { tout = null; break; } } // deux questions : l’une attend l’autre
    if (manquee(y) || y.reste || (!y.actions?.length && !y.question && !y.reponse?.texte)) { tout = null; break; } if (y.reponse) { mots.push(y.reponse.texte); tout ||= vide({ sur: 1 }); continue; }
    tout = !tout ? y : tout.question ? { ...joindre(y, tout) } : joindre(tout, y);
  }
  if (tout && (tout.actions.length || tout.question)) return mots.length ? { ...tout, apres: [tout.apres, ...mots].filter(Boolean).join(" ") } : tout; dernier = avant; demandee = D; return p;
}
/** Pépite n'a rien trouvé à faire de la phrase : « je n'ai pas compris », un renvoi, ou « c'est pour quoi ? » alors que la phrase le dit. */
const manquee = (p) => !p.actions?.some(ECRIT) && (!!p.reponse?.contact || (p.reponse?.lien && p.reponse.score === 0) || (!p.reponse && !p.question && !p.actions?.length) || /^Ton parcours s’occupe seulement/.test(p.reponse?.texte || "")) || /, (?:c’est pour|ça vient de) quoi \?$/.test(p.question?.texte || "");
async function planDe(phrase, contexte = {}) {
  phrase = depouille(droite(String(chacun(lisible(phrase) ?? "") ?? "").replace(/\bx[a-z]\d+x\b/gi, " "))); if (!E.mois[E.courant]?.comptes.some((c) => /ch[èe]que/i.test(c.nom))) phrase = phrase.replace(/(compte)[\s-]+ch[èe]ques?(?!\p{L})/giu, "$1"); if (REPETE.test(nu(phrase)) && contexte.historique) { const x = contexte.historique.findLast((y) => y.de === "pepite" && y.texte); return vide({ sur: 1, reponse: { texte: x?.texte || "Je n’ai encore rien dit." } }); }
  const fait = FAIT.test(nu(phrase)) && !contexte.dialogue; if (fait && sujetDe(contexte, phrase).lecture?.quoi === "virer") phrase = "c’est viré"; else if (fait) return vide({ sur: 1, reponse: { texte: "Dis-moi quoi, en une phrase, par exemple « j’ai payé 20 € de courses » : je le note." } });
  const sim = detresse(phrase) > 0 || contexte.dialogue ? null : outil(phrase); if (sim) return garderFil(vide({ sur: 1, ...sim }), phrase, contexte);
  const non = detresse(phrase) > 0 ? null : retire(phrase, parcours() === "patrimoine"); if (non) return tendre(vide({ sur: 1, actions: [{ nom: MONTRES.includes(non) ? "lire" : "impossible", args: { quoi: non, ...(non === "hausses" && sensDe(phrase)) } }] }));
  const dit3 = contexte.redit || contexte.dialogue || detresse(phrase) > 0 || secret(phrase) ? null : dernieres(phrase, E) || arrange(phrase, E, sujetDe(contexte, phrase).element, frais()); if (dit3) return dit3.redit ? { ...(await planDe(dit3.redit, contexte)), ...(dit3.apres && { apres: dit3.apres }) } : garderFil(rendu(dit3, contexte), phrase, contexte);
  phrase = sansEntree(aplanir(phrase)); const grave = contexte.redit || contexte.dialogue || detresse(phrase) > 0 || secret(phrase), etroit = grave ? null : cible(phrase, E, { etape: contexte.etape, avant: frais(), element: sujetDe(contexte, phrase).element }); if (etroit?.reponse) return garderFil(vide({ sur: 1, reponse: etroit.reponse }), phrase, contexte);
  const lu = etroit || (grave || contexte.suite ? null : recit(phrase, E, { deja, etape: contexte.etape })), conte = lu && !lu.tard ? lu : null; // plusieurs choses dites d'un trait (recit.js)
  const avant = dernier, f = contexte.suite || conte ? null : await filer(phrase, contexte); if (f?.dite?.phrase) { demandee = { ...f.dite, quand: Date.now() }; return f; } if (f) return garderFil(f, f.dite || phrase, contexte); try { return garderFil(veiller(sien(avise(etroit ? await raconter(phrase, contexte, lu) : await prudent(await raconter(phrase, contexte, lu), phrase, contexte, avant), phrase, contexte, avant, etroit?.certain), phrase, contexte), phrase, contexte), phrase, contexte); } finally { if (contexte.essai) dernier = avant; } // un essai ne laisse aucune trace dans la conversation
}
// Ce que la phrase disait et que le plan a oublié se cite, et rien n'est noté sans un oui. L'argent reçu s'ajoute à celui d'avant (garde.js).
const ENCORE = /\b(?:encore|de nouveau|a nouveau|rebelote|en plus|une? autre|(?:deuxieme|seconde?|2e|2eme) (?:fois|depense|achat)|re ?paye|rachete)\b/;
const JOUR = /@\d+@|\b(?:avant hier|hier|aujourd hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/g;
/** Deux jours, deux sommes, et l'une n'est ni notée ni demandée : la date de l'autre n'est pas sûre non plus. */
const jourPerdu = (p, phrase) => { const r = (p.question || p.actions.some(ECRIT) || (p.reponse && !p.reponse.urgence && !p.reponse.secours && !p.reponse.appui && !/\?/.test(phrase))) && reduire(phrase); if (!r || r.S.length < 2 || (r.t.match(JOUR) || []).length < 2) return false; const lu = JSON.stringify([p.actions, p.question]); return r.S.some((s) => !new RegExp(`\\b${Math.abs(s.centimes)}\\b`).test(lu)); };
function veiller(p, phrase, contexte) {
  if (contexte.essai || contexte.redit || contexte.dialogue) return p; if (aUnCode([p.reponse?.texte, p.reste, p.question?.texte, ...(p.question?.choix || []).map((c) => c.texte), ...p.actions.flatMap((a) => [a.args?.nom, a.args?.note])].join(" \n "))) return vide({ exemples: exemples() });
  if (jourPerdu(p, phrase)) return vide({ sur: 1, reponse: { texte: "Il y a deux jours et deux sommes : je risque de me tromper de date. Dis-moi une somme et son jour à la fois, par exemple « resto 20 € le 12 »." } });
  if (ENCORE.test(nu(phrase)) && p.actions.some((a) => a.nom === "depense-noter")) p = tendre({ ...p, actions: p.actions.map((a) => (a.nom === "depense-noter" ? { ...a, args: { ...a.args, encore: true } } : a)), question: p.question?.champ === "encore" ? null : p.question });
  const r = rentree(p, phrase, E); if (r?.question) return relu({ actions: [], reste: "", sur: 1, question: r.question }, contexte); if (r) p = tendre({ ...p, actions: r.actions, question: null }); const reste = oublie(phrase, p, E); if (p.actions.some(ECRIT) && montants(phrase).some((x) => x.colles)) p = { ...p, sur: Math.min(p.sur, 0.6) }; return reste || p.reste ? { ...p, reste: p.reste || reste, sur: Math.min(p.sur, 0.6) } : p; // un morceau pas compris : la carte, jamais d'écriture d'office
}
// Un versement à programmer, un livret sans nom, une ligne déjà là, une somme impossible (precautions.js) : une réponse ou une question, au lieu d'écrire à côté.
function avise(p, phrase, contexte, avant, certain) { if (certain) return p; const nul = (p.reponse?.hors || p.reponse?.contact) && !p.actions?.length && !p.question && !contexte.redit && E.mois[E.courant] && pasNote(String(phrase ?? ""), E); if (nul) return vide({ sur: 1, reponse: nul.reponse }); const x = precaution(p, phrase, E) || retouche(p, phrase, E); if (!x) return p; if (x.reponse) { dernier = avant; return vide({ sur: 1, reponse: x.reponse }); } return x.question ? relu({ actions: [], reste: "", sur: 1, question: x.question }, contexte) : retenir(tendre(vide({ sur: 1, actions: x.actions })), contexte, null); }
// La seule garde avant toute écriture (prudence.js) : une envie, l'argent d'un autre, une liste à choisir. Rien n'est noté, sauf ce qui, dans la même phrase, est déjà fait.
async function prudent(p, phrase, contexte, avant) {
  const g = prudence(phrase, E) || prudence(tourner(phrase, E), E); if (!g || p.reponse?.urgence || p.reponse?.secours || p.reponse?.appui) return p;
  if (g.motif === "liste") { if (!ecrirait(p) && !(p.reponse?.contact || !p.reponse) && !p.actions.length) return p; dernier = avant; return vide({ sur: 1, reponse: repondre("quelle action acheter ?") }); }
  if (!ecrirait(p) && !(g.faits && p.reponse?.contact) && !(g.bien && !QUESTION.test(phrase) && phrase.trim().split(/\s+/).length < 10)) return p; dernier = avant; const dit = reponseDe(g);
  if (g.faits) { const r = await planifier(g.faits, contexte); if (ecrirait(r)) return { ...r, apres: [r.apres, `Le reste, je ne le note pas : ${g.motif === "hesite" ? "ce n’est pas encore fait" : `c’est l’argent de ${g.qui}`}.`].filter(Boolean).join(" ") }; }
  const q = aQui(g, p); return vide({ sur: 1, ...(q ? { actions: [], question: q } : { reponse: dit }) });
}
// Un récit sûr passe d'abord. Une liste sans verbe ne passe que si les autres lecteurs y perdent une somme.
async function raconter(phrase, contexte, lu) { const p = lu && !lu.tard ? null : await planifier(phrase, contexte); if (!lu || (p && !perdu(phrase, p))) return p; if (!contexte.essai) quitterFoyer(); return relu({ reste: "", ...lu }, contexte); }
async function planifier(phrase, contexte) {
  phrase = tourner(redite(phrase, E), E); // « 2 nvidia sur mon compte titre », « le ldds à 1900 et le livret a à 6400 » (tourner.js)
  const lu = await penser(phrase, contexte), seul = !(classer(String(phrase ?? "")).alerte.score > 0) && !lu.reponse?.secours && !lu.reponse?.appui, non = seul && filet(String(phrase ?? ""), lu.reponse?.texte); if (non) return venue(non, contexte); // un appel, même faible, garde sa porte ouverte
  const p = lu, k = classer(String(phrase ?? "")), { score } = k.alerte, r = p.reponse; if (!(score > 0) || score < k.fiches[0].score + 0.3 || banale(p, phrase) || r?.urgence || r?.secours || r?.appui || r?.lien || p.question || p.apres || p.calme) return p;
  return r ? { ...p, reponse: { ...r, lien: true } } : p.actions?.length ? { ...p, apres: "Et si quelque chose te pèse, dis-le-moi aussi." } : p;
}
/** « Mets-moi les 7,80 de goûter dans enfants » : un geste bien lu, avec sa somme, et aucun mot de peine. Rien d'autre à dire. */
const banale = (p, phrase) => p.actions?.length > 0 && p.sur >= SUR && !p.reste && p.actions.every((a) => ACTIONS[a.nom]?.risque === "simple" && a.args?.montant > 0) && !detresse(phrase) && !PEINE.test(sans(phrase).replace(/[^a-z]+/g, " "));
/** Une réponse venue de conseil.js ou d'avant.js : une fiche, un texte avec ses suites, ou un calcul du simulateur. */
const venue = (x, contexte) => (x.actions ? retenir(tendre(vide({ sur: 1, actions: x.actions })), contexte, null) : vide({ sur: 1, reponse: x.id ? notion(x.id) : { ...x, ...(x.suites && { suites: lier(...x.suites) }) } }));
async function penser(phrase, contexte = {}) {
  // « je suis en - ce mois-ci ? » : le signe se lit comme un mot
  const dit = redresser(phrase, E).trim().replace(/(?<!\p{L})en\s*\+(?=\s|[?!.,]|$)/giu, "en positif").replace(/(?<!\p{L})en\s+[-−](?=\s|[?!.,]|$)/giu, "en négatif").replace(PRESSION, (x, i, t) => (t.replace(x, "").trim().split(/\s+/).length > 2 ? "" : x)).replace(NOTE_CA, (x, i, t) => (/\d/.test(t.slice(0, i)) && /(?<!\p{L})(?:re[çc]u|touch[ée]|pay[ée]|achet[ée]|d[ée]pens[ée]|gagn[ée])/iu.test(t.slice(0, i)) ? "" : x)).trim(); if (!dit) return vide({ exemples: exemples() });
  // Un numéro de carte ou un IBAN n'est jamais un montant : rien n'est noté, rien ne part en ligne.
  const garde = !detresse(dit) && secret(dit); if (garde) { const r = comprendre(dit, { E, ...contexte }); if (r.actions[0]?.args.quoi === "secret") return tendre(vide({ sur: 1, actions: r.actions })); }
  if (garde) return vide({ sur: 1, reponse: { texte: `Ne m’écris jamais ${{ iban: "un IBAN", carte: "un numéro de carte", secu: "un numéro de sécurité sociale" }[garde]} : je n’en ai pas besoin, et je n’ai rien noté. Garde-le pour toi, comme tes codes. Si quelqu’un te l’a demandé par message ou au téléphone, ne réponds pas et appelle ta banque avec le numéro écrit sur ta carte.` } });
  // « J'ai touché un bouton et tout a disparu, au secours » : l'appli, pas un danger (vecu.js).
  const net1 = clair(dit); if (net1) return vide({ sur: 1, reponse: net1.id ? notion(net1.id) : { ...net1, ...(net1.suites && { suites: lier(...net1.suites) }) } });
  const seche = !contexte.dialogue && !contexte.redit && contexte.etape !== "depenses" && !/\dh\d/i.test(phrase) && noteSeche(dit, E); if (seche) return demanderPlan(seche, { ...contexte, redit: true });
  const rentre = !contexte.dialogue && !contexte.redit && /^ajoute un revenu de (\d+(?:[.,]\d{1,2})?) euros(?:\s+le\s+(\d{1,2})(?:er)?)?$/i.exec(dit); if (rentre) return retenir(tendre(vide({ sur: 1, actions: [{ nom: "ligne-mettre", args: { liste: "revenus", montant: Math.round(+rentre[1].replace(",", ".") * 100), ...(rentre[2] && { jour: +rentre[2] }) } }] })), contexte, null); // « je vais toucher 180 euros » : un revenu, elle demande d'où il vient
  if (detresse(dit) < 2 && !contexte.dialogue && galere(dit)) return vide({ sur: 1, reponse: notion("decouvert-tous-les-mois") }); // « j'ai plus rien à la fin du mois, je fais comment ? » : par où commencer, pas un numéro d'urgence
  const envie = !detresse(dit) && (avantTout(dit, E) || envieArret(dit, E)); if (envie) return vide({ sur: 1, reponse: envie.id ? notion(envie.id) : envie }); // « je pense arrêter Netflix »
  // « Combien valent mes placements ? », « 5 € de frais sur Nvidia », « j'ai acheté 4 Apple avec l'argent de mon compte-titres » (semaine2-8.js).
  const titres = !detresse(dit) && !contexte.redit && !contexte.dialogue && placementsDits(dit, E); if (titres) return titres.redit ? retoucher(await demanderPlan(titres.redit, { ...contexte, redit: true }), titres, contexte) : rendu(titres, contexte);
  // « 60 de resto déjà payé », « range les clopes dans autres dépenses », « compte Jade 960 » (semaine2-9.js).
  const s9 = !detresse(dit) && !contexte.redit && !contexte.dialogue && semaine9(dit, E); if (s9) { if (s9.reponse) return vide({ sur: 1, reponse: s9.reponse }); if (s9.redit) return demanderPlan(s9.redit, { ...contexte, redit: true }); return s9.question ? relu({ actions: [], reste: "", sur: 1, question: s9.question }, contexte) : retenir(tendre(vide({ sur: s9.sur ?? 1, actions: s9.actions })), contexte, null); }
  // « Divise mon budget resto par deux », « j'ai combien en crypto ? » : une seule lecture possible (quotidien.js).
  const jour = !detresse(dit) && !contexte.redit && !contexte.dialogue && (quotidien(dit, E, { element: sujetDe(contexte, dit).element }) || lireSemaine10(dit, E) || semaine(dit, E) || lireSemaine4(dit, E) || patrimoineDit(dit, E)); if (jour) { if (!contexte.essai) quitterFoyer(); return jour.reponse ? vide({ sur: 1, reponse: jour.reponse.id ? notion(jour.reponse.id) : jour.reponse }) : jour.redit ? { ...(await demanderPlan(jour.redit, { ...contexte, redit: true })), ...(jour.apres && { apres: jour.apres }) } : jour.question ? relu({ actions: [], reste: "", sur: 1, question: jour.question }, contexte) : { ...retenir(tendre(vide({ sur: 1, actions: jour.actions })), contexte, null), ...(jour.apres && { apres: jour.apres }), ...(jour.calme && { calme: true }) }; }
  const s22 = !detresse(dit) && !contexte.redit && !contexte.dialogue && semaine22(dit, E, phrase); if (s22) { if (!contexte.essai) quitterFoyer(); return s22.reponse ? vide({ sur: 1, reponse: s22.reponse }) : s22.redit ? demanderPlan(s22.redit, { ...contexte, redit: !s22.demande }) : retenir(tendre(vide({ sur: 1, actions: s22.actions })), contexte, null); } // semaine2-2.js
  const chez2 = !detresse(dit) && !contexte.redit && foyer(dit, E); if (chez2) return vide({ sur: 1, reponse: chez2 }); // « combien il restera à chacun ? » (semaine2-3.js)
  // « Si j'arrête Basic Fit, je gagne combien ? », « Studio bleu me paie le 20 » (semaine2-6.js).
  const six = !detresse(dit) && !contexte.redit && !contexte.dialogue && semaine6(dit, E, { ...sujetDe(contexte, dit), vu: demandee && Date.now() - demandee.quand < TOUR ? demandee : null }); if (six) { if (!contexte.essai) quitterFoyer(); const p = six.redit ? await demanderPlan(six.redit, { ...contexte, redit: true }) : rendu(six, contexte); return six.apres ? { ...p, apres: six.apres } : p; }
  const siens = !detresse(dit) && (loyers(dit, E) || sesInterets(dit, E, sujetDe(contexte, dit))); if (siens) return vide({ sur: 1, reponse: siens }); // « et les loyers ? » : ceux qu'elle touche
  // « C'est quoi le démembrement ? » : la phrase entière est une demande de sens, le mot est dans le lexique, sa réponse aussi.
  const sens = !suiteFoyer(dit, E) && lexique(dit); if (sens) return vide({ reponse: definir(sens), sur: 1 });
  // « j'ai commandé une pizza, 14 euros » raconte une dépense, « commande une pizza » est une demande hors sujet.
  // La détresse puis les arnaques passent avant tout : une réponse, jamais une action, jamais le serveur.
  const su = repondre(dit.replace(/(?<!\p{L})(j['’]ai|on\s+a)\s+(?:command|r[ée]serv)(?:[ée]e?s?|er)\s+(?=[^?]*(?:\d|euros?|€))/giu, "$1 payé ")); const signal = classer(dit), demande = (detresse(dit) > 0 || su.urgence || su.appui) && su.secours !== "danger" && tranquille(dit, signal) ? perso(dit, contexte) : null; if (demande) return demande;
  const S = formes(dit), doux = su.voile || (su.secours && su.appui && !su.urgence) || PRIVE.test(nu(dit)), manque = !detresse(dit) && (doux || (!su.urgence && !su.secours)) && !ARNAQUES.has(su.id) && faim(S, dit); // « j'ai rien mangé depuis hier » : l'aide pour manger, et les numéros
  if (manque && !doux) return venue(manque, contexte);
  if (manque?.id) return vide({ sur: 1, reponse: { ...su, texte: `${notion(manque.id).texte}\n\nTu as moins de 18 ans, ou quelqu’un t’empêche de manger ? Ce n’est pas ta faute. Appelle le 119, c’est gratuit, jour et nuit. Si tu es adulte, le 3919 ou le 116 006. En danger maintenant : le 17, ou un SMS au 114.` } });
  if (detresse(dit) > 0 || su.urgence || (su.appui && signal.alerte.score > Math.max(0, signal.acte) && (signal.alerte.score > 1 || !dite(dit, contexte))) || (ARNAQUES.has(su.id) && su.score === undefined && !propose(dit))) return vide({ reponse: su, sur: 1 });
  // « Je souhaite ajouter des comptes, faisons-le ensemble » : la partie s'ouvre, et Pépite demande le premier (ensemble.js).
  const duo = !su.secours && !su.appui && !contexte.redit && !contexte.dialogue && ensemble(dit), partie = duo === "suite" ? etapesDe(E.parcours).find((x) => !E.mois[E.courant]?.etapes?.[x]) : duo; if (partie) return relu({ actions: [], reste: "", sur: 1, question: { texte: "", attend: partie, ajout: true, choix: [] } }, contexte);
  // « je suis à découvert, là ? », « combien il y aura le 9 ? », « et sur le pro ? » : ses propres chiffres, lus sans détour (mesquestions.js).
  const chez = /^\s*(?:et|mais)\s/i.test(dit) && foyerEnCours(E), sienne = !su.secours && !su.appui && !contexte.redit && !chez && questionDe(dit, E, sujetDe(contexte, dit).lecture); if (sienne) { if (!contexte.essai) quitterFoyer(); return venue(sienne, contexte); }
  // « La paye de Léo est arrivée », « et le compte commun ? », « mets mon salaire à 2180 et mon matelas à 200 » (charges.js).
  const mienne = !su.secours && !su.appui && !contexte.charges && !contexte.dialogue && charges(decoder(dit), E, contexte); if (mienne) return mienne.reponse ? vide({ sur: 1, reponse: mienne.reponse }) : mienne.redit ? demanderPlan(mienne.redit, { ...contexte, charges: true, suite: true }) : mienne.question ? relu({ actions: [], reste: "", sur: 1, question: mienne.question }, contexte) : retenir(tendre(vide({ sur: 1, actions: mienne.actions, ...(mienne.apres && { apres: mienne.apres }) })), contexte, null);
  // « Classe-moi les ETF », « je mets mes 300 € où ? » : un conseil demandé (conseil.js). Puis le prix, une règle, l'appli, un coup dur (avant.js). Avant ses chiffres, et sans rien noter.
  const tot = !su.secours && !su.appui && !su.regles && !etape(dit, contexte) && (conseil(dit) || (!/^(?:reperer-arnaque|argent-facile|code-par-sms|arnaque)/.test(su.id || "") && devant(S, dit, E, { parcours: parcours(), tarif }))); if (tot) return venue(tot, contexte);
  // Un merci, une plainte, une tentative de la détourner (causerie.js) : sa réponse, et rien d'autre. Un mot tout seul peut être la suite d'un échange : l'échange passe avant.
  if (su.hors) { const x = posteCite(dit, E); if (x && !reprise(dit, sujetDe(contexte, dit).element, E)) return relu({ reste: "", sur: 1, question: null, ...x }, contexte); }
  if (su.ferme && !(su.seule && Object.values(sujetDe(contexte, dit)).some(Boolean))) return vide({ reponse: su, sur: 1 });
  // « Combien vaut mon PEA ? », « LVMH est à 550,10 », « et ça finit quand ? » : ce qu'elle possède déjà (avoirs.js).
  const cote = !su.secours && !su.appui && !contexte.redit && E.parcours !== "patrimoine" && COURS.test(nu(dit)) && comprendre(dit, { E }); if (cote?.actions?.length && !cote.question) return relu(cote, contexte); // « le bitcoin est monté à 66000 », hors du parcours patrimoine
  const sien = !su.secours && !su.appui && !detresse(dit) && avoirs(dit, E, sujetDe(contexte, dit)); if (sien) return possede(sien, contexte);
  // « Peut-on ajouter un compte courant ? » : une demande dite en question (puisje.js). Elle la fait, ou demande ce qui manque.
  const pose = !su.secours && !su.appui && !contexte.redit && (tournure(dit, E, { ...contexte, element: sujetDe(contexte, dit).element }) || puisje(dit, E)); if (pose) { const r = pose.reponse ? vide({ sur: 1, reponse: pose.reponse }) : pose.redit ? await demanderPlan(pose.redit, { ...contexte, redit: true }) : pose.question ? relu({ actions: [], reste: "", sur: 1, question: pose.question }, contexte) : retenir(tendre(vide({ sur: pose.sur ?? 1, actions: pose.actions, ...(pose.apres && { apres: pose.apres }) })), contexte, null); return pose.oui && r.question?.texte && !r.question.attend ? { ...r, question: { ...r.question, texte: pose.oui + r.question.texte } } : r; }
  // « Bascule la mutuelle du 5 au 10 » : la même demande, dite comme comprendre() la lit (redire.js).
  const simple = !su.secours && !su.appui && !contexte.redit && redire(dit); if (simple) return demanderPlan(simple, { ...contexte, redit: true });
  // « C'est quoi l'usufruit, le notaire m'en a parlé… » : le mot est connu, le reste de la phrase ne change pas sa réponse.
  const aide = su.secours || su.appui, seule = !aide && !(su.sur && su.id) && demandeSeule(dit), mot = seule && lexique(seule); if (mot) return vide({ reponse: definir(mot), sur: 1 });
  if (seule && su.sens) { const p = await demanderPlan(seule, contexte); return p.reponse && su.lien ? { ...p, reponse: { ...p.reponse, lien: true } } : p; }
  // « Ajoute Nvidia » : une action, un ETF ou une crypto qui n'est pas encore là. Les questions viennent une par une (ajout.js).
  const neuve = !aide && titre(dit, E); if (neuve) return retenir(tendre(vide({ sur: 1, actions: neuve.actions })), contexte, null);
  // Un calcul posé d'un trait, un doublon, une vente imaginée, un tableau à sortir : la réponse est exacte ou elle ne vient pas.
  const vue0 = !aide && (calcul(dit) || precise(dit, E)), juste = vue0?.relire && contexte.redit ? null : vue0; if (juste?.impossible) return tendre(vide({ sur: 1, actions: [{ nom: "impossible", args: { quoi: juste.impossible } }] })); const vue = juste?.lit && sesChiffres(dit, juste.lit, E); if (vue) return vue.reponse ? vide({ sur: 1, reponse: vue.reponse }) : retenir(tendre(vide({ sur: 1, actions: vue.actions })), contexte, null);
  if (juste?.relire && !contexte.redit) { const p = await demanderPlan(juste.relire, { ...contexte, redit: true }); return juste.apres && p.actions?.length ? { ...p, apres: juste.apres } : p; }
  if (juste?.question) return relu({ actions: [], reste: "", sur: 0.8, question: juste.question }, contexte);
  if (juste?.actions) return retenir(tendre(vide({ sur: 0.6, actions: juste.actions, ...(juste.apres && { apres: juste.apres }) })), contexte, null);
  if (juste && !juste.lit) return vide({ reponse: juste.id ? notion(juste.id) : { ...juste, ...(juste.suites && { suites: lier(...juste.suites) }) }, sur: 1 });
  // Un ordre ou un calcul dit d'un seul tenant (ordres.js) passe avant les fiches, jamais avant l'aide.
  const O = !su.secours && !su.appui && !intime(dit) && comprendre(dit, { E, ...contexte, element: sujetDe(contexte, dit).element }); if (O?.ordre) return O.reponse ? vide({ sur: 1, reponse: O.reponse }) : O.trou ? vide({ sur: 1, question: { ...O.question, champ: "nombre", trou: O.trou, sans: "C’est quel jour ?" } }) : relu(O, contexte);
  // Une envie d'investir, une peur, « contredis-moi » : elle donne son avis, avec les chiffres de la personne.
  const sue = connue(dit, contexte), aNoter = O?.actions?.length && O.sur >= SUR && !QUESTION.test(dit) && O.actions.every((a) => a.nom === "ligne-mettre" && a.args.montant), net0 = !sue && !aNoter && lecture(dit) && perso(dit, contexte, AVANT_AVIS); if (net0) return net0;
  const avis = avisUtile(dit) && caractere(dit, su); if (avis) return vide({ reponse: avis, sur: 1 });
  // « Fais-moi un bilan », « où j'en suis ? » : ses chiffres, jamais une autre lecture.
  const point = bilan(dit, E); if (point) return vide({ reponse: point, sur: 1 });
  const ajout = sansBilan(dit); if (ajout) { const p = await demanderPlan(ajout, contexte); return p.actions?.length ? { ...p, apres: "Une fois que c’est noté, redemande-moi ton bilan : il sera à jour." } : p; }
  const noms = !su.secours && (lequel(dit, E) || enQuoi(dit, E, !!su.hors)); if (noms) return vide({ reponse: noms.reponse, sur: 1 });
  // Pépite ne parle que d'argent (sujet.js, par repondre) : hors sujet, elle le dit et ne fait rien. Dans un mélange, elle fait la partie qui parle d'argent, puis le dit (apres).
  const vu = sujetDe(contexte, dit); if (su.hors === "tout" && !reprise(dit, vu.element, E)) return (intention(dit).id !== "bilan" && perso(dit, contexte, AVANT_REFUS)) || vide({ reponse: hesiter(dit, su), sur: 1 });
  // « et mon ETF Monde ? » après « combien vaut mon Bitcoin ? » : la même question
  const autre = vu.lire && /^\s*(?:et|pareil)\s/i.test(dit) && !montants(dit).length && dit.split(/\s+/).length < 8 && citer(dit, E); if (autre && autre.L.length && !autre.reste) return retenir(tendre(vide({ sur: 1, actions: [{ nom: "lire", args: { ...vu.lire, ...(autre.L.length === 1 ? { id: autre.L[0].id, nom: autre.L[0].nom } : { ids: autre.L.map((x) => x.id), nom: autre.nom }) } }] })), contexte, null);
  if (su.hors === "partie" && su.finance && su.finance !== dit) { const p = await demanderPlan(su.finance, contexte); return p.reponse ? vide({ reponse: su, sur: 1 }) : { ...p, apres: su.apres || null }; }
  // Un nombre abîmé ne se devine pas : on le fait redire, et la phrase reprend avec le bon.
  const casse = abime(dit); if (casse) return vide({ sur: 1, question: { texte: `${redis(casse)} C’est combien exactement ?`, champ: "nombre", attend: null, choix: [], trou: casse, sans: "C’est combien exactement ?" } });
  const lu = comprendre(dit, { E, ...contexte, element: vu.element, verbe: vu.verbe }), annonce = (ANNONCE.test(dit) || COCHE.test(nu(dit))) && lu.actions.length > 0 && lu.actions.every((a) => a.nom === "ligne-passee" && a.args.id), faux = !annonce && (lu.rien || lu.actions.length || lu.question) && (!lu.famille || /\braisons? de\b/i.test(dit) || ailleurs(signal, su, dit)) && pasUnOrdre(dit, lu), { rien, ...r } = faux ? { actions: [], question: null, reste: "", sur: 0 } : lu, agit = r.actions.length > 0, net = agit && r.sur >= SUR;
  // « Alors, j'en suis où ? » parle de soi, sans danger : sa réponse passe. Un vrai signe garde l'aide devant ; un signe léger (« la machine est morte ») donne la réponse, et la porte reste ouverte.
  if ((intime(dit) || su.secours || su.appui) && !net) { const p = !su.secours && (!su.appui || signal.alerte.score < LEGER) && perso(dit, contexte, su.appui ? 0.75 : 0.7); return p ? { ...p, ...(p.reponse && { reponse: { ...p.reponse, lien: true } }), ...(su.appui && { apres: [p.apres, "Et si quelque chose te pèse, dis-le-moi aussi."].filter(Boolean).join(" ") }) } : vide({ reponse: hesiter(dit, su), sur: 1 }); } if (r.reste && agit && intime(r.reste)) return vide({ reponse: repondre(r.reste), sur: 1 });
  if (faux && lu.actions.length && lu.reste && intime(lu.reste) && !su.sur && !su.perso) return vide({ reponse: su, sur: 1 });
  if (rien) return vide({ sur: 1, reponse: QUESTION.test(dit) && (su.sur || su.perso) ? su : { texte: "D’accord, je ne note rien." }, ...(QUESTION.test(dit) && (su.sur || su.perso) ? {} : { rien: true }) });
  // Dans le parcours budget, « mettre 20 euros de côté » reçoit une réponse complète : elle ne renvoie pas vers un autre parcours.
  if (parcours() === "budget" && agit && r.actions.every((a) => /^(?:epargne-|matelas$)/.test(a.nom))) return vide({ sur: 1, reponse: misDeCote(r.actions[0].args.montant) });
  if (agit && !su.perso && r.actions.every((a) => a.nom === "lire") && generale(dit)) return vide({ reponse: su, sur: 1 });
  if (annonce) return relu(r, contexte);
  if (agit || r.question) {
    // « Pharmacie 18, essence 55, picard 32 », « mets 50 euros de côté » : une dictée bien lue, où il ne manque qu'un choix. Le classeur ne la prend pas pour une question.
    if (!agit && r.sur >= LECTURE && montants(dit).length && !QUESTION.test(dit) && r.question.choix?.some((c) => c.actions?.length || c.suite?.length)) return relu(r, contexte);
    // « L'année passée j'ai dépensé combien ? » : la règle répondrait pour ce mois-ci. « On va encore me prendre combien ? » : elle ouvrirait un écran.
    const mien = sue ? null : net ? r.actions.every((a) => a.nom === "lire" || a.nom === "aller") && lecture(dit) && perso(dit, contexte, AVANT_REGLE) : perso(dit, contexte), oublie = mien?.actions?.length && mien.actions.every((a) => a.nom === "ligne-mettre" && !a.args.nom && !a.args.id) && r.actions.some((a) => a.nom === "ligne-mettre" && a.args.nom); if (mien && !oublie) return mien; if (!net && r.sur < 0.5 && (su.sur || su.perso)) return vide({ reponse: su, sur: 1 });
    return relu(r, contexte);
  }
  const mien = su.perso && !lecture(dit) ? null : perso(dit, contexte, su.perso ? AVANT_REGLE : su.sur ? AVANT_FICHE : 0); if (mien) return mien;
  if (su.sur || su.perso) return vide({ reponse: su, sur: 1 });
  // Un essai (page Starflit) ne réveille aucune autre IA : la phrase ne sort pas du téléphone.
  return (!contexte.essai && ((await telephone(dit)) || (await ligne(dit, contexte.historique)))) || vide({ reponse: hesiter(dit, su), reste: dit, exemples: su.hors === "doute" ? [] : exemples() });
}
const exemples = () => EXEMPLES[parcours() || "budget"];
