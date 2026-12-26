// Des phrases entendues chez les personnes simulées qui n'écrivent qu'à Pépite, sur plusieurs mois.
//
// arrange(phrase, E, element)   une phrase claire pour une personne, que les autres lecteurs prenaient de travers : { actions } | { question } | { reponse } | { redit }, ou null.
// autrement(phrase)             quand rien n'a été compris : la même chose, dite plus simplement. Une liste, essayée dans l'ordre.
// morceaux(phrase)              plusieurs nouvelles dans une phrase : chacune à part, ou null. Le plan n'est gardé que si TOUTES sont comprises.
import { auj, parcours } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverActifs, trouverLignes } from "./actions.js";
import { estPassee } from "../calculs/budget.js";
import { connu } from "./titres-connus.js";

const A = (nom, args) => ({ nom, args }), eur = (c) => ecrire(c, { clair: true }), dire = (texte) => ({ reponse: { texte } }), haut = (x) => x[0].toUpperCase() + x.slice(1);
const un = (phrase) => { const M = montants(phrase); return M.length === 1 && !M[0].moins && !M[0].autre ? M[0].centimes : null; };
const OTE = "(?:supprime|enleve|efface|retire|vire)[rsz]?(?: moi)?", LE = "(?:(?:le|la|les|l|mon|ma|mes|un|une|des) )?", DEV = "(?:(?:non|nan|nn|euh|bon|et|alors|stp|du coup|en fait|tu peux|peux tu|il faut) )*";
const SOMME = "x\\d+x", OTER = new RegExp(`^${DEV}${OTE} ${LE}([a-z][a-z ]{1,24}?)(?: (?:a|de|qui (?:est|sont) a|c est))? (${SOMME})(?: stp)?$`);
const DOUBLE = new RegExp(`\\b(?:j ai |il y a |y a )?(?:2|deux) fois ${LE}([a-z][a-z ]{1,24}?) (?:et )?${OTE} (?:celle|celui|la ligne|l une)(?: (?:a|de|qui est a))? (${SOMME})$`);
export const REVIENT = /^(?:(?:oui|et|si|en fait|non|bon|ah) )*(?:(?:ca|elle|il|c est|cet argent|ce revenu) (?:revient|reviens|tombe|arrive|sera|est|pareil)?(?: comme ca)? ?)?(?:tous les mois|chaque mois)$/;
const LUI_REVIENT = new RegExp(`^(?:(?:les|le|la|mes|mon|ma|l) )?(?:${SOMME} (?:de |d )?)?${LE}([a-z][a-z ]{1,24}?)(?: ${SOMME})? (?:(?:ca|elle|il) )?(?:revient|reviens|tombe|arrive|c est)(?: aussi)? (?:tous les mois|chaque mois)$`);
const ATTENDS = new RegExp(`^(?:(?:et|la|bon|alors|sinon) )*(?:j attends|on attend|j attend|il me manque)(?: encore| toujours)? (${SOMME}) (?:de |d |du |des )(?!(?:ma|mon|mes|la|le|l|un|une|notre|nos) (?!payes?\\b|paies?\\b|salaires?\\b|pensions?\\b))${LE}([a-z][a-z ]{1,24}?)(?: (?:d ici|avant|pour|ce mois|cette semaine|la semaine|dans)(?: .*)?)?$`);
const JAMAIS = new RegExp(`\\bjamais (?:etre |aller |descendre |passer |finir |tomber |me retrouver )?(?:en bas|en dessous|au dessous|sous|a moins) (?:de |d )?(?:la barre des? |les )?(${SOMME})(?: (?:a la fin|en fin|a chaque fin|avant la fin) (?:du|de|de chaque|des) mois| sur (?:mon|le) compte| chaque mois)?$`);
// « les autres budgets sont à zéro », « je n'ai rien d'autre » : les postes restés vides, jamais le poste « Autres dépenses »
const AZERO = new RegExp(`^${DEV}(?:mets? |mettre )?(?:(?:tous |toutes )?(?:les|le) (?:autres?|reste)(?: (?:budgets?|postes?|depenses?|lignes?|cases?))*(?: (?:sont|est|c est|ce sera))?(?: tous| toutes)?(?: a)? (?:zero|0|rien|vides?|x0x)|(?:je (?:vous |te )?(?:les |l )?(?:ai|a) (?:deja )?(?:donnees?|dites?|tout dit) )?(?:je )?(?:n ai|j ai|ai|y a|il n y a|n y a) (?:plus )?rien d autre)$`);
const AUTREPENSION = new RegExp(`^(?:(?:et|aussi|j ai|je touche|j ai recu) )*(?:ma |mon |la |une )((?:retraite|pension) (?:complementaire|supplementaire|de reversion|agirc arrco|agirc|arrco|du prive|etrangere)) (?:(?:de |d |est de |c est |a )*)(${SOMME})(?: (?:par mois|chaque mois))?(?: (?:est|vient d etre|n est|a ete)(?: (?:bien|deja|enfin|pas|encore))* (?:arrivee?|recue?|tombee?|versee?))?$`);
const GAZ = new RegExp(`^${DEV}(?:j ai|on a) (?:re)?mis (${SOMME}) (?:de |du |en |d )?gaz$`);
const EPARGNE = new RegExp(`^(?:(?:et|sinon|bon) )*(?:j ai|on a|il y a)(?: aussi| deja| encore)? (${SOMME}) (?:dans|sur|en|de) (?:mon |ma |mes |notre |le |un )?(?:compte |comptes )?(?:d )?(?:epargne|livrets?(?: [a-z]+)?|ldds?|lep|pel)$`);
const COTE = new RegExp(`^(?:(?:et|aussi|bon|ah|voila) )*(?:j ai|on a)(?: aussi| encore| deja)? (?:mis|mi|epargne|place) (${SOMME}) (?:de (?:cote|plus de cote)|sur (?:mon |le |un )?(?:livret(?: [a-z]+)?|ldds?|lep|epargne))(?: (?:ce mois ci|hier|aujourd hui|pareil|aussi))?$`);
const FOIS = new RegExp(`^(?:(?:et|mais|oups|euh) )*(?:j ai|on a|on m a|ils m ont)(?: deja)? (?:paye|preleve|verse|regle) ${LE}([a-z][a-z ]{1,24}?) (?:2|deux) fois$`);
const VITE = /^(?:(?:et|dis|pepite|est ce que|est ce qu|du coup) )*(?:je |j |on )?(?:peux|pourrais|peut)(?: je| on)? (?:me )?(?:rembourser|solder|finir)(?: (?:mon|le|ma|la|ce) (?:credit|pret|emprunt|maison))? (?:plus vite|plus tot|en avance|avant)(?: la fin)?$/;
/** « je perds combien sur Air Liquide », « bitcoin gain », « Air Liquide a fait combien » : le gain de ce placement-là. */
function gagne(phrase, s, E) {
  if (parcours() !== "patrimoine") return null; if (VITE.test(s)) return { redit: "Rembourser mon prêt immobilier en avance, ça coûte combien ?" };
  const x = /^(?:(?:et|dis|pepite) )*(?:je |j |on )?(?:perds?|gagne|ai fait) combien (?:de (?:pertes?|gains?|benefices?|plus values?|moins values?) )?(?:sur|avec) (?:(?:ma|mes|la|les) ventes? (?:de |d |des |du ))?(?:mon |ma |mes |le |la |les |l )?([a-z0-9][a-z0-9 ]{1,24})$/.exec(s) || /^(?:(?:et|dis|pepite) )*(?:mon |ma |mes |le |la |les |l )?([a-z0-9][a-z0-9 ]{1,24}?) (?:(?:a|ont) (?:fait|gagne|perdu|rapporte|pris) combien|(?:gains?|pertes?|plus values?|moins values?|benefices?))$/.exec(s); if (!x) return null;
  const T = trouverActifs({ nom: x[1] }, E); return T.length === 1 ? { redit: `j’ai gagné combien sur ${T[0].nom} ?` } : null;
}
const PARTIE = new RegExp(`^${LE}([a-z][a-z ]{1,24}?) (${SOMME}) (?:deja )?(?:envoyee?s?|payee?s?|partie?s?|donnee?s?|versee?s?|passee?s?|arrivee?s?|recue?s?)$`), PASENCORE = new RegExp(`^(?:non )?${LE}([a-z][a-z ]{1,24}?) pas encore(?: (?:arrivee?s?|payee?s?|partie?s?|recue?s?|passee?s?|la))?$`);
const ENSUITE = /^(?:(?:bon|et|ok|alors|du coup|dis|pepite) )*(?:(?:que|quoi) faire(?: maintenant| apres| ensuite)?|(?:je|on) fais? quoi(?: maintenant| apres| ensuite)?|(?:par quoi|par ou) (?:je |on )?commencer?|(?:je|on) commence par (?:quoi|ou)|c est quoi (?:la prochaine etape|l etape suivante|la suite)|qu est ce que je (?:dois faire|fais)(?: maintenant| apres| ensuite)?)$/;
const DONNE = /^((?:(?:madame|monsieur|mme|m\.?|mr|travail|patron|patronne|client|cliente)\s+)?\p{L}[\p{L}-]{2,}(?:\s+\p{L}[\p{L}-]{2,})?)\s+(?:(?:me|nous)\s+)?(donne|verse|paye|paie|envoie)\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?(?:\s+((?:par|chaque)\s+semaine|toutes\s+les\s+semaines|le\s+\d{1,2}|(?:par|chaque)\s+mois|tous\s+les\s+mois))?$/iu;
const COURS = /^(?:(?:une?|le|la|l['’]\s?|1)\s*)?(?:(?:cours|prix)\s+(?:du|de\s+la|de\s+l['’]|de|d['’])\s*)?(?!mon\s|ma\s|mes\s|notre\s|nos\s)(\p{L}[\p{L} ]{2,24}?)\s+(?:vaut|est\s+[àa]|cote|co[ûu]te|vaut\s+maintenant)\s+\d[\d\s]*(?:[.,]\d{1,2})?\s*(?:€|euros?)?[\s.!]*$/iu;
/** « un bitcoin vaut 84 167 euros » : le prix d'un seul, jamais un bitcoin de plus. */
export const prixDUn = (phrase) => /^(?:une?|le\s+cours|le\s+prix|1)\s/iu.test(String(phrase).trim()) && COURS.test(String(phrase).trim());
/** « Mon père donne 150 », « madame Petit me donne 60 chaque semaine » : un revenu qui porte ce nom. */
function donne(p) { const x = DONNE.exec(p); if (!x || (!/\s(?:me|nous)\s/i.test(p) && !/^(?:donne|verse)$/i.test(x[2])) || /^(?:je|tu|on|il|elle|qui|ca|ça)$/i.test(x[1])) return null; const [, qui, , n, quand = ""] = x; return `ajoute un revenu ${haut(qui.trim())} ${/semaine|\ble\s+\d/i.test(quand) ? `${n} euros ${quand}` : `de ${n} euros`}`; }
const CIVIL = /^((?:madame|monsieur|mme|mr)\s+\p{L}[\p{L}-]{2,})\s+\d+(?:[.,]\d{1,2})?\s*(?:€|euros?)?\s+(?:chaque\s+mois|par\s+mois|tous\s+les\s+mois)$/iu;
const CHANGE = /[\s,;]+(?:mais|et)\s+(?:[çc]a|elle|il|c['’]est)\s+(?:change|varie|bouge|jamais pareil|pas pareil)[^\d]*$/iu;

/** La phrase, réduite : chaque somme devient x1234x (en centimes). */
function reduite(phrase) { let s = String(phrase); for (const m of montants(s).reverse()) s = `${s.slice(0, m.debut)} x${Math.abs(m.centimes)}x ${s.slice(m.fin)}`; return nu(s); }
const vaut = (y) => (y.l === "depenses" ? y.x.budget : y.x.montant), centimes = (x) => +x.slice(1, -1);

const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], BEAUX = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DU_MOIS = new RegExp(`^${DEV}((?:c est (?:quoi|combien)|quels? (?:sont|est)|combien (?:font|valent)|donne moi|montre moi) )?(?:mes |les )?(revenu|charge|depense)s?(?: fixes)? (?:(?:de|d|en|du mois de|du mois d|pour) )?(${MOIS.join("|")})( combien)?$`);
/** « C'est quoi mes revenus de février ? » : ce mois-là, jamais les chiffres du mois affiché. */
function duMois(s, E) {
  const x = DU_MOIS.exec(s); if (!x || (!x[1] && !x[4] && /^(?:revenu|charge|depense) /.test(s))) return null; x[2] += "s"; x[1] ||= x[4]; const n = MOIS.indexOf(x[3]), k = Object.keys(E.mois).filter((c) => +c.slice(5) === n + 1).sort().at(-1), beau = BEAUX[n]; if (k === E.courant) return { redit: { revenus: "Quels sont mes revenus ?", charges: "Quelles sont mes charges ?", depenses: "combien j’ai dépensé ce mois-ci ?" }[x[2]] }; const nue = { redit: `mes ${x[2].replace("depenses", "dépenses")} de ${beau}` };
  if (k || x[2] === "depenses") return x[1] ? nue : null; // les autres lecteurs savent lire un mois déjà vécu
  return dire(`Je n’ai rien pour ${beau} : ce mois n’est pas ${n + 1 > +auj().slice(5, 7) || Object.keys(E.mois).sort()[0]?.slice(0, 4) === auj().slice(0, 4) ? "encore préparé" : "dans l’appli"}.`);
}
const TOTAL = /^(\s*(?:(?:non|nan|en fait|oups)[\s,]+)*(?:les?|la|mon|ma|mes)\s+[^\d]{3,30}?\s+c['’]\s?[ée]tait\s+\d+(?:[.,]\d{1,2})?\s*(?:€|euros?)?)\s+(?:en tout|au total|les (?:deux|trois|2|3))[\s.!]*$/iu;
const PASDEPENSE = /[\s,;]+(?:et\s+|mais\s+)?c['’]\s?est\s+pas\s+(?:une\s+)?(?:d[ée]penses?|en\s+plus|un\s+achat)[\s.!]*$/iu, PASENPLUS = /^\s*(?:(?:non|nan|mais)[\s,]+)*c['’]\s?est\s+pas\s+en\s+plus[\s,:]+(?=\p{L})/iu;
const PRECISE = /^\s*(?:(?:non|nan|mais)[\s,]+)*(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(?:€|euros?|piass?es?)?[\s,]+c['’]\s?est\s+(?:sur\s+|dans\s+)?mon\s+(compte\s+[\p{L} ]{3,20}|compte)[\s.!]*$/iu;
const ETEPARGNE = /^(.*\d.*?)[\s,]+(?:et|puis|pis)?\s*(?:aussi\s+)?(?:j['’]\s?ai\s+)?\d[\d\s]*(?:[.,]\d{1,2})?\s*(?:€|euros?|piass?es?|balles)?\s+(?:dans|sur)\s+(?:mon|le|un|ma|notre)\s+(?:compte\s+(?:d['’]\s?)?)?(?:[ée]pargne|livret(?:\s+[a-z])?|ldds?|lep|pel)[\s.!]*$/iu;
const HORS_MOIS = "Ce qui est déjà sur ton épargne ne compte pas dans ton mois : je ne note rien ici. Pour la suivre aussi, il y a le parcours « Tout mon patrimoine ».";
/** « Supprime l'APL », pendant qu'une autre question attend : c'est une demande, jamais la réponse. noms : ce dont parle la question. */
export function autreGeste(phrase, E, noms = "") {
  const m = E.mois[E.courant]; if (!m || String(phrase).length > 80) return false; const s = reduite(phrase), x = OTER.exec(s) || new RegExp(`^${DEV}${OTE} ${LE}([a-z][a-z ]{1,24}?)(?: stp)?$`).exec(s); if (!x || (!x[2] && nu(noms).split(" ").some((w) => w.length > 2 && x[1].split(" ").includes(w)))) return false;
  return x[2] ? !!arrange(phrase, E)?.actions : trouverLignes(x[1], m).some((y) => y.sur);
}

export function arrange(phrase, E, element, D) {
  const m = E.mois[E.courant]; if (!m || String(phrase).length > 160) return null; const s = reduite(phrase); let x; const mois = duMois(s, E); if (mois) return mois; if (ENSUITE.test(s)) return { redit: "qu’est-ce qu’il me reste à faire ?" }; const gain = gagne(phrase, s, E); if (gain) return gain; if (/\?/.test(phrase)) return null;
  // « maman 100 envoyé », « ménage pas encore » : une ligne déjà là, avec la même somme, qui vient de partir ou qui se fait attendre.
  if ((x = PARTIE.exec(s))) { const c = centimes(x[2]), L = trouverLignes(x[1], m, ["charges", "revenus"]).filter((y) => y.sur && vaut(y) === c); if (L.length === 1 && !estPassee(L[0].x)) return { actions: [A("ligne-passee", { nom: L[0].x.nom, id: L[0].x.id, liste: L[0].l, passee: true })] }; }
  if ((x = VIENDRA.exec(s)) && (/comme (?:d habitude|toujours|prevu)/.test(s) || !/\d/.test(s))) { // une vraie date se note, ailleurs
    const L = trouverLignes(x[1], m, ["revenus", "charges"]).filter((y) => y.sur); if (L.length === 1) return dire(estPassee(L[0].x) ? `« ${L[0].x.nom} » est noté comme déjà ${L[0].l === "revenus" ? "arrivé" : "passé"}. Si ce n’est pas le cas, dis-moi « ${L[0].x.nom} pas encore ».` : `« ${L[0].x.nom} » est bien noté à venir.`); }
  if ((x = PASENCORE.exec(s))) { const L = trouverLignes(x[1], m, ["charges", "revenus"]).filter((y) => y.sur); if (L.length === 1) return { actions: [A("ligne-passee", { nom: L[0].x.nom, id: L[0].x.id, liste: L[0].l, passee: false })] }; }
  // « madame Petit me donne 60 chaque semaine » : un revenu, même quand le nom ne dit rien. « madame Petit 240 chaque mois » : on ne sait pas dans quel sens.
  if (!/\s(?:me|nous)\s/i.test(phrase) && (x = donne(phrase.trim()))) return { redit: x };
  if (/\b(?:efface|supprime|enleve|vire)\w* tout\b.*\bgarde\w* tout\b/.test(s)) return dire("Tout effacer, ou tout garder ? Dis-moi l’un des deux. Pour l’instant, je ne touche à rien.");
  if (parcours() === "patrimoine" && (x = COURS.exec(phrase.trim())) && connu(x[1]) && !trouverActifs({ nom: x[1] }, E).length) { const nom = connu(x[1]).nom || haut(x[1]), c = un(phrase); if (!prixDUn(phrase) && c) return { question: { texte: `${eur(c)}, c’est ce que tu possèdes en « ${nom} », ou le prix d’un seul ?`, attend: null, choix: [{ texte: "Ce que je possède", actions: [A("actif-mettre", { nom, montant: c })] }, { texte: "Le prix d’un seul", actions: [] }] } }; return dire(`C’est le prix d’une seule unité, et je ne vois pas de « ${connu(x[1]).nom || haut(x[1])} » dans ton patrimoine : je ne note rien. Si tu en as, dis-moi combien, par exemple « j’ai 0,01 bitcoin ».`); }
  if ((x = CIVIL.exec(phrase.trim()))) { const nom = haut(x[1].trim()), c = un(phrase); if (c) return { question: { texte: `${eur(c)} avec « ${nom} », chaque mois : dans quel sens ?`, attend: null, choix: [{ texte: "Je les reçois", actions: [A("ligne-mettre", { liste: "revenus", nom, montant: c, nouveau: true })] }, { texte: "Je les paye", actions: [A("ligne-mettre", { liste: "charges", nom, montant: c, nouveau: true })] }] } }; }
  if (TOTAL.test(phrase)) return { redit: phrase.replace(TOTAL, "$1") }; if (PASENPLUS.test(phrase)) return { redit: phrase.replace(PASENPLUS, "") }; if (PASDEPENSE.test(phrase) && montants(phrase).length) return { redit: phrase.replace(PASDEPENSE, "") }; if ((x = PRECISE.exec(phrase))) return { redit: `j’ai ${x[1].trim()} euros sur mon ${x[2].trim()}` };
  if (parcours() !== "patrimoine" && (x = ETEPARGNE.exec(phrase)) && montants(x[1]).length === 1 && /\b(?:compte|solde)\b/i.test(x[1])) return { redit: x[1], apres: HORS_MOIS };
  if (CHANGE.test(phrase) && montants(phrase).length === 1) return { redit: phrase.replace(CHANGE, "") };
  // « supprime les cafés à 1,80 », « j'ai deux fois l'APL, enlève celle à 212 » : la ligne qui a ce nom et cette somme.
  if ((x = DOUBLE.exec(s) || OTER.exec(s))) {
    const c = centimes(x[2]), nom = x[1].replace(/ (?:a|de|en)$/, ""), L = trouverLignes(nom, m), J = L.filter((y) => vaut(y) === c); if (J.length === 1) return { actions: [A("ligne-supprimer", { id: J[0].x.id, liste: J[0].l, nom: J[0].x.nom })] };
    const O = m.depenses.flatMap((d) => (d.ops || []).filter((o) => o.montant === c && [o.note, d.nom].some((n) => n && nu(n).split(" ").some((w) => w.length > 2 && (nom.split(" ").includes(w) || w === `${nom}s` || `${w}s` === nom))))); if (O.length) return { actions: [A("depense-supprimer", { cherche: O[0].note || nom, somme: c })] };
    if (L.length) return dire(`Je n’ai pas de « ${nom} » à ${eur(c)}. ${L.map((y) => `« ${y.x.nom} » est à ${eur(vaut(y) || 0)}.`).join(" ")} Je n’ai rien supprimé.`);
  }
  // « ça revient tous les mois », juste après une ligne notée pour ce mois-ci seulement.
  // « ma retraite complémentaire de 480 est arrivée » : une deuxième pension, jamais la correction de la première
  if ((x = AUTREPENSION.exec(s))) { const nom = x[1].replace("complementaire", "complémentaire"), d = trouverLignes(nom, m, ["revenus"]).filter((y) => nu(y.x.nom).includes(x[1].split(" ").at(-1))); if (!d.length) return { actions: [A("ligne-mettre", { liste: "revenus", nom: haut(nom), montant: centimes(x[2]), nouveau: true, ...(/(?:arrivee?|recue?|tombee?|versee?)$/.test(s) ? { passee: !/pas (?:encore )?\w+$/.test(s) } : {}) })] }; }
  // « ajoute un revenu ménage de 240 euros » : un revenu, même si le nom fait penser à une charge
  if ((x = /^(?:ajoute|rajoute|note|mets?)(?:[\s-]moi)?\s+un\s+revenu\s+(\p{L}[\p{L} '’-]{2,30}?)\s+(?:de\s+)?\d[\d\s]*(?:[.,]\d{1,2})?\s*(?:€|euros?)?[\s.!]*$/iu.exec(phrase)) && reconnaitre(x[1])?.liste !== "revenus" && un(phrase)) { const J = trouverLignes(x[1], m, ["revenus"]).filter((y) => y.sur); return { actions: [A("ligne-mettre", { liste: "revenus", nom: haut(x[1].trim()), montant: un(phrase), ...(J.length === 1 ? { id: J[0].x.id } : { nouveau: true }) })] }; }
  if (REVIENT.test(s) && element?.type !== "ligne" && D?.phrase && !D.recule) element = { type: "ligne", nom: D.phrase };
  if (REVIENT.test(s) && element?.type === "ligne") { const l = ["revenus", "charges"].find((k) => m[k].some((y) => (element.id ? y.id === element.id : nu(y.nom) === nu(element.nom || "")))), y = l && m[l].find((z) => (element.id ? z.id === element.id : nu(z.nom) === nu(element.nom || ""))); if (y) return y.unefois ? { actions: [A("ligne-mettre", { id: y.id, liste: l, nom: y.nom, unefois: false })] } : dire(`Oui, « ${y.nom} » revient déjà chaque mois.`); }
  if (REVIENT.test(s) && !element) return dire("Qu’est-ce qui revient chaque mois ? Redis-le-moi avec son nom et la somme, par exemple « papa 150 euros chaque mois ».");
  if ((x = LUI_REVIENT.exec(s))) { const C = s.match(new RegExp(SOMME)), S = trouverLignes(x[1], m, ["revenus", "charges"]), T = S.filter((y) => y.sur), L = T.length ? T : S.filter((y) => nu(y.x.nom).split(" ").includes(x[1]) && (!C || y.x.montant === centimes(C[0]))); if (L.length === 1) return L[0].x.unefois ? { actions: [A("ligne-mettre", { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom, unefois: false })] } : dire(`Oui, « ${L[0].x.nom} » revient déjà chaque mois, ${eur(vaut(L[0]) || 0)}.`); }
  // « j'attends encore 1050 de paye » : un revenu à venir, jamais la liste des charges.
  if ((x = ATTENDS.exec(s))) { const c = centimes(x[1]), nom = haut(x[2]), J = trouverLignes(x[2], m, ["revenus"]).filter((y) => y.sur); if (J.length === 1 && vaut(J[0]) !== null && vaut(J[0]) !== undefined && !/\bencore\b/.test(s)) { const y = J[0].x; return y.montant === c ? dire(`Oui, « ${y.nom} » est noté ${eur(c)}, ${estPassee(y) ? "déjà arrivé" : "à venir"}.`) : { question: { texte: `« ${y.nom} » est noté ${eur(y.montant)}. ${eur(c)}, c’est son bon montant, ou un revenu en plus ?`, attend: null, choix: [{ texte: `Son bon montant, ${eur(c)}`, actions: [A("ligne-mettre", { id: y.id, liste: "revenus", nom: y.nom, montant: c })] }, { texte: "Un revenu en plus", actions: [A("ligne-mettre", { liste: "revenus", nom, montant: c, passee: false, nouveau: true, unefois: true })] }] } }; } return { question: { texte: `${eur(c)} de « ${nom} » encore à recevoir : je l’ajoute à tes revenus, à venir ?`, attend: null, choix: [{ texte: "Oui, pour ce mois-ci", actions: [A("ligne-mettre", { liste: "revenus", nom, montant: c, passee: false, nouveau: true, unefois: true })] }, { texte: "Oui, chaque mois", actions: [A("ligne-mettre", { liste: "revenus", nom, montant: c, passee: false, nouveau: true })] }, { texte: "Non", actions: [] }] } }; }
  if (AZERO.test(s)) { const V = m.depenses.filter((d) => d.budget === null || d.budget === undefined); return V.length ? { question: { texte: `Je mets 0 € à ${V.map((d) => d.nom).join(", ")} ?`, attend: null, choix: [{ texte: "Oui", actions: [A("depenses-zero", {})] }, { texte: "Non", actions: [] }] } } : dire("C’est entendu. Tous tes postes ont déjà un montant."); }
  if ((x = GAZ.exec(s))) { const c = centimes(x[1]); return { question: { texte: `${eur(c)} de gaz : pour la voiture, ou pour la maison ?`, attend: null, choix: [{ texte: "La voiture", actions: [A("depense-noter", { montant: c, poste: "Essence" })] }, { texte: "La maison", actions: [A("ligne-mettre", { liste: "charges", nom: "Gaz", montant: c })] }] } }; } // « du gaz » : le carburant, au Québec
  if (parcours() === "budget" && JAMAIS.test(s)) return dire("Garder un montant minimum en fin de mois, c’est dans le parcours « Budget et épargne ». Tu peux changer dans « Plus » : tes chiffres te suivent."); if (parcours() !== "budget" && (x = JAMAIS.exec(s))) return { actions: [A("matelas", { montant: centimes(x[1]) })] };
  if (parcours() === "budget" && (x = COTE.exec(s))) { const c = centimes(x[1]); return { question: { texte: `${eur(c)} mis de côté : cet argent n’est plus sur ton compte. Je le note dans ton mois ?`, attend: null, choix: [{ texte: "Oui, note-le", actions: [A("ligne-mettre", { liste: "charges", nom: "Mis de côté", montant: c, passee: true, unefois: true, nouveau: true })] }, { texte: "Non", actions: [] }] } }; }
  if (parcours() !== "patrimoine" && EPARGNE.test(s)) return dire(HORS_MOIS);
  if ((x = FOIS.exec(s))) { const L = trouverLignes(x[1], m, ["charges"]).filter((y) => y.sur), y = L.length === 1 && L[0].x; if (y?.montant) return { question: { texte: `« ${y.nom} » est compté une fois, ${eur(y.montant)}. S’il est vraiment parti deux fois de ton compte, je note le deuxième, ce mois-ci seulement ?`, attend: null, choix: [{ texte: `Oui, ${eur(y.montant)} de plus`, actions: [...(estPassee(y) ? [] : [A("ligne-passee", { nom: y.nom, passee: true })]), A("ligne-mettre", { liste: "charges", nom: `${y.nom} en double`, montant: y.montant, passee: true, unefois: true, nouveau: true })] }, { texte: "Non, ne note rien", actions: [] }] } }; }
  return null;
}

/** Rien n'a été compris : la même chose en plus simple. « j'ai 212 d'APL » devient « APL 212 euros ». */
export function autrement(phrase) {
  const p = String(phrase).trim(), L = [], ajoute = (y) => y && y !== p && !L.includes(y) && L.push(y); if (p.length > 160 || /\?/.test(p)) return L; let x;
  ajoute(donne(p)); if ((x = /^(\p{L}[\p{L}'’ ]{1,24}?)\s+(\d+(?:[.,]\d{1,2})?)$/u.exec(p)) && !/^(?:le|au|du|en|fin|debut|début|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre|ann[ée]e|no[ëe]l)$/iu.test(x[1].split(" ").at(-1)) && !/^(?:19|20)\d\d$/.test(x[2]) && reconnaitre(x[1])?.exact) ajoute(`${x[1]} ${x[2]} euros`);
  if ((x = /^(?:et\s+)?(?:j['’]\s*ai|on\s+a)\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?\s+(?:de\s+la\s+|de\s+l['’]|d['’]|de\s+|du\s+)(\p{L}[\p{L}'’ ]{1,24})$/iu.exec(p)) && reconnaitre(x[2])?.liste === "revenus") ajoute(`${x[2]} ${x[1]} euros`);
  if ((x = /^(.*m['’]\s?a\s+rembours[ée]\s+(?:de\s+)?\d+(?:[.,]\d{1,2})?\s*(?:€|euros?)?)\s+(?:pour|sur|de)\s+(?:mes|mon|ma|les|le|la|l['’])\s*[^\d]{3,40}$/iu.exec(p))) ajoute(x[1]);
  if ((x = /^(?:baisse|monte|augmente|diminue|descends?|remonte)\s+(.{2,30}?)\s+[àa]\s+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?$/iu.exec(p))) ajoute(`mets ${x[1]} à ${x[2]} euros`);
  if ((x = /^((?:ma|mon|la|le|l['’])\s*\p{L}[\p{L} ]{1,20}?)\s+(?:est|sont)\s+(?:bien\s+|enfin\s+)?(rentr[ée]e?s?|arriv[ée]e?s?|tomb[ée]e?s?)[\s,:]+(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?$/iu.exec(p))) ajoute(`${x[1]} de ${x[3]} euros est arrivée`);
  return L;
}

const RECU = /(?:m['’]\s*a|m['’]\s*ont|nous\s+a|nous\s+ont)\s+(?:rendu|donn[ée]|vir[ée]|envoy[ée]|vers[ée]|rembours[ée]|pr[êe]t[ée]|fil[ée])\s+\d/iu, DEPENSE = /(?:j['’]\s*ai|on\s+a)\s+(?:d[ée]pens[ée]|pay[ée]|achet[ée]|pris|mang[ée]|fait|claqu[ée])/iu;
const DITES = "(?:parti|pass[ée]|arriv[ée]|tomb[ée]|pay[ée])", ENSEMBLE = `(?!\\p{L}+\\s+${DITES}e?s(?!\\p{L}))`; // « bourse et APL arrivées » : une seule nouvelle
const COUPE = new RegExp(`\\s*(?:[,;]\\s*(?:et\\s+|puis\\s+)?|\\s(?:et puis|et l[aà]|et|puis)\\s+${ENSEMBLE})(?=(?:j['’]|je\\s|on\\s+a|il\\s|elle\\s|mon\\s|ma\\s|mes\\s|le\\s|la\\s|les\\s|l['’]|papa\\s|maman\\s|(?:\\p{L}+\\s+){1,2}(?:m['’]a|est|sont|parti|arriv|pass)|\\p{L}+\\s+et\\s+\\p{L}+\\s+${DITES}|\\d[\\d\\s]*(?:€|euros?)?\\s+(?:sur|dans)\\s+(?:mon|ma|le|un)\\s+(?:livret|pea|cto|compte|lep|ldds?|pel|assurance)))`, "iu");
const ETAT = /((?:parti|pass[ée]|arriv[ée]|tomb[ée]|pay[ée])e?s?)\s+(?=(?:(?:le|la|les|mon|ma|mes)\s+|l['’])?\p{L}{3,}(?:\s+(?:et|est|sont)\s+(?:\p{L}+\s+)?|\s+)(?:parti|pass[ée]|arriv[ée]|tomb[ée]|pay[ée])e?s?)/iu;
/** Un remboursement au milieu des dépenses : ces deux-là se lisent toujours à part. */
const AUPRES = /j['’]\s*attends\s+(?:encore\s+)?\d|(?:j['’]\s*ai|on\s+a)\s+mis\s+\d[\d.,]*\s*(?:€|euros?)?\s+de\s+c[ôo]t[ée]/iu;
// « La CAF est arrivée, et mon salaire arrivera le 9 » : deux nouvelles, dont une déjà passée
const DEUX = /(?:est|sont)\s+(?:bien\s+|d[ée]j[àa]\s+|enfin\s+)?(?:arriv|tomb|pass|part)[ée]e?s?(?:\s+sur\s+(?:mon|le)\s+compte)?[\s,]+et\s+(?:j['’]\s?ai|on\s+a)\s+(?:fait|pay[ée]|d[ée]pens[ée]|achet[ée]|pris).*\d|(?:est|sont)\s+(?:bien\s+|d[ée]j[àa]\s+|enfin\s+)?(?:arriv|tomb|pass|part)[ée]e?s?[\s,]+(?:et|mais)\s+\p{L}.*?(?:arriver|tomber|passer|viendr|ser)(?:a|ont)(?!\p{L})/iu, VIENDRA = /^(?:mon |ma |mes |le |la |les |l )?([a-z][a-z ]{1,24}?) (?:arrivera|arriveront|tombera|tomberont|passera|passeront|viendra|viendront|sera versee?|seront verses?)(?: (?:le|au|vers le) (?:\d{1,2}|x\d+x|premier|neuf|dix|cinq|quinze))?(?: (?:comme d habitude|comme toujours|comme prevu|bientot|plus tard|demain|la semaine prochaine|a la fin du mois))*$/;
export const melange = (phrase) => DEUX.test(phrase) || (RECU.test(phrase) && DEPENSE.test(phrase)) || (AUPRES.test(phrase) && montants(phrase).length > 1);
// « deux cafés à 1,80 », au milieu d'une liste : deux fois ce prix
const CHACUN = /(?<![\p{L}\d.,])([2-9]|1[0-2])\s+(\p{L}[\p{L} ]{2,20}?s)\s+[àa]\s+(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:€|euros?)?(?=\s*$|\s*,|\s+et\s)/giu;
export const chacun = (phrase) => (montants(phrase).length > 1 && /(?:j['’]\s?ai|on\s+a)\s+(?:pris|achet[ée]|pay[ée]|mang[ée]|bu)/iu.test(phrase) ? phrase.replace(CHACUN, (t, n, quoi, prix) => (/^(?:fois|mois|jours|personnes|semaines|ans|heures|parts|actions)\b/i.test(quoi) ? t : `${quoi} ${(Math.round(n * parseFloat(prix.replace(",", ".")) * 100) / 100).toString().replace(".", ",")} euros`)) : phrase);
export function morceaux(phrase) {
  const p = String(phrase).trim(); if (p.length > 260 || /\?/.test(p) || /(?<!\p{L})(?:h[ée]sit\p{L}*|entre\s+\d|si\s|peut-?\s?[êe]tre|envie|aimerais|voudrais|devrais|pourrais|regrett\p{L}*|conseill\p{L}*)/iu.test(p)) return null; // un doute, une envie : on ne coupe pas, on ne note pas
  const L = p.replace(ETAT, "$1, ").split(COUPE).map((x) => x.replace(/^[\s,;]+|[\s,;.!]+$/g, "")).filter(Boolean).map((x) => (/^\d/.test(x) ? `j’ai ${x}` : x)); return L.length > 1 && L.length < 6 && L.every((x) => x.length > 4) ? L : null;
}
