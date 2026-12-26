// « Je souhaite ajouter des comptes, faisons-le ensemble », « on continue sur les comptes », « j'en ai d'autres » : la personne veut remplir une partie avec Pépite, un élément après l'autre.
// Rien ne se note sur cette phrase : elle ouvre la partie, et Pépite demande le premier.
import { nu } from "./mots.js";
import { montants } from "./nombres.js";

const SES = "(?:(?:des|mes|les|nos|tes|ses|plusieurs|d autres|tous (?:mes|les|nos)|toutes (?:mes|les|nos)|(?:le reste|la suite) de mes|deux|trois|quatre|cinq|six) (?:autres |nouveaux |nouvelles )?)", QUOI = {
  comptes: "(?:comptes(?: (?:courants?|bancaires?|cheques?|en banque|joints?))?|banques)", charges: "(?:charges?(?: fixes?)?|abonnements|factures|prelevements)",
  depenses: "(?:depenses?(?: (?:prevues?|attendues?|du mois|a venir|courantes?))?|postes)", revenus: "(?:revenus?|salaires|rentrees(?: d argent)?)" };
const AGIR = /\b(?:r?ajout(?:er|ons|e)|mett(?:re|ons)|entrer|rentr(?:er|ons)|renseign(?:er|ons|e)|rempli(?:r|ssons|s)|not(?:er|ons|e)|saisi(?:r|ssons|s)|cre(?:er|ons|e)|enregistr(?:er|ons|e)|inscrire|complet(?:er|ons|e)|faire|faisons)\b/;
const ENSEMBLE = /\b(?:ensemble|avec (?:moi|toi|ton aide)|a deux|(?:un|une) par une?|l une? apres l autre|aide moi|guide moi|accompagne moi|tu m aides|m aider|me guider)\b/, SUITE = /\b(?:on (?:va )?(?:continuer?|reprend(?:re)?|enchainer?|passer?|commencer?|attaquer?|s occuper?|revient|revenir|retourner?)|continu(?:e|ons|er)|reprenons|reprendre|passons|commencons|revenons|retournons|occupons nous)\b/;
const AUTRES = /\b(?:j (?:en )?ai (?:encore )?(?:d autres|une? autre|une? deuxieme|une? second|plusieurs|encore)|j en ai encore|il m en (?:reste|manque)|il y en a (?:d autres|encore)|en (?:ajouter|rajouter|mettre|noter) (?:d autres|une? autre|une? deuxieme|encore|plusieurs))\b/;
// Une question, un chiffre à lire, un retrait, un virement, un relevé : ce n'est pas remplir.
const NON = /\b(?:supprim|enlev|effac|retir|vider|ferm|clotur|combien|pourquoi|comment|quand|montr|voir|affich|total|solde|differen|compar|import|releve|quel|pas\b|jamais|sans\b|vire|virement|transfer|livret|epargne|placement|titres|bourse|crypto|tu comptes|impayee?s?|en retard|payer|baisser|reduire|renegoci|diminu|partag|divis|erreur|corrig|chang|modifi)\w*/;
const DEBUT = /^(?:(?:alors|donc|bon|ok|oui|euh|bah|ben|du coup|maintenant|pepite|salut|bonjour|et|d accord|super|parfait|s il te plait|stp) )+/;
const ENTIERE = /^(?:(?:vas y|allez|viens|on|tu|je (?:veux|voudrais|souhaite|prefere)) )*(?:(?:le|la|les|l|ca|tout) )?(?:fai(?:t|s|sons|re)|remplit|remplissons|remplir|y va|continue|commence)(?: (?:moi|le|la|les|ca|tout|le tout))* ensemble$/;
const ENCORE = /^(?:(?:il y a|y a|ajoute|et|encore|plus|aussi|j ai|j en ai) )*(?:une? )?(?:autre|deuxieme|second|troisieme|quatrieme|cinquieme|nouveau|nouvelle|encore une?|suivante?)(?: (?:compte|charge|depense|poste|revenu))?$/;
/** Rend la partie à remplir ensemble : comptes, charges, depenses ou revenus. « suite » : la phrase ne nomme rien, c'est la partie en cours, ou la prochaine. Sinon null. ici : la partie déjà ouverte. */
export function ensemble(phrase, ici = null) {
  if (/\?\s*$/.test(phrase) && !/^\s*(?:tu peux|peux-tu|on peut|peut-on|tu m['’]aides)/i.test(phrase)) return null; const s = nu(phrase).replace(DEBUT, ""); if (!s || s.split(" ").length > 24 || NON.test(s) || montants(phrase).length || /\d/.test(s)) return null;
  if (ENTIERE.test(s)) return "suite"; const deux = ENSEMBLE.test(s), suite = SUITE.test(s), autres = AUTRES.test(s);
  for (const [q, mots] of Object.entries(QUOI)) {
    if (!new RegExp(`\\b${SES}${mots}\\b`).test(s) && !((suite || deux) && new RegExp(`\\b(?:sur|avec|aux?|par|des?|la partie|la section|l etape|l onglet) (?:la partie |la section |l etape |l onglet )?(?:des |les |mes |mon |le )?${mots}\\b`).test(s))) continue;
    if (deux || suite || (q === "comptes" && (AGIR.test(s) || autres || (ici === q && /\bautres?\b/.test(s))))) return q;
  }
  return ici && ((autres && s.split(" ").length < 12) || ENCORE.test(s)) ? "suite" : null;
}

const BANQUES = "(?:cr[ée]dit (?:agricole|mutuel|lyonnais|coop[ée]ratif|du nord|municipal)|lcl|caisse d['’ ]?[ée]pargne|(?:la )?banque postale|banque populaire|soci[ée]t[ée] g[ée]n[ée]rale|bnp(?: paribas)?|bourso(?:rama|bank)?|fortuneo|hello bank!?|monabanq|cic|revolut|n26|nickel|sumeria|lydia|bforbank|trade republic|bred|hsbc|ing|orange bank|wise|bunq)";
const LIEN = new RegExp(`(?<![\\p{L}\\d])(?:(?:mon|le|un|notre|premier|deuxi[èe]me|second|autre)\\s+)*compte\\s+(?:courant|ch[èe]ques?|bancaire|perso(?:nnel)?|principal)?\\s*[,:]?\\s*(?:(?:[àa]u?|[àa] la|chez|de|du|de la|d['’]|avec)\\s+)?(?=${BANQUES}(?![\\p{L}\\d]))`, "giu"), JOINT = new RegExp(`(compte (?:joint|commun|pro))\\s*[,:]\\s*(?=${BANQUES}(?![\\p{L}\\d]))`, "giu");
/** « Compte courant, Crédit Agricole Paul, tu peux mettre. 75,30 euros. » : dit à voix haute, c'est « Crédit Agricole Paul 75,30 euros ». La banque nomme le compte, les mots pour demander s'en vont. */
export const compteDicte = (phrase) => (!montants(phrase).length ? phrase : String(phrase)
  .replace(/^\s*(?:(?:alors|donc|bon|ok|oui|euh|du coup|voil[àa]|et|ensuite|apr[èe]s)[\s,.]+)+(?=\p{L})/iu, "")
  .replace(/[\s,.]*(?<!\p{L})(?:(?:l[àa]|dessus|dedans),? )?(?:tu peux|on peut|il faut|faut|tu vas|je veux que tu)\s+(?:me\s+|y\s+)?(?:mettre|mettes|noter|notes|marquer|[ée]crire|inscrire|rentrer|compter)(?:\s+(?:dessus|dedans|[àa] peu pr[èe]s))?(?!\p{L})[\s,.:]*/giu, " ")
  .replace(/(\p{L})\s*[.:]\s+(?=-?\d)/gu, "$1 ").replace(LIEN, "").replace(JOINT, "$1 ").trim());
/** Le compte suivant : « un deuxième compte ? » */
const RANG = ["", "premier", "deuxième", "troisième", "quatrième", "cinquième", "sixième", "septième", "huitième", "neuvième", "dixième"];
export const compteSuivant = (n) => (RANG[n + 1] && n ? `Un ${RANG[n + 1]} compte ?` : "Un autre compte ?");
