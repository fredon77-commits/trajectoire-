// La garde de Pépite, juste avant toute écriture : ce qui n'est pas fait, ce qui n'est pas à elle, ce qu'on lui demande de choisir.
//
// garde(phrase, E) -> null si la phrase peut s'écrire, sinon { motif, qui, proche, faits, essai }.
//   motif   "hesite" (une envie, un regret, un conseil reçu), "autrui" (l'argent d'un autre), "liste" (« propose-moi 3 ETF »).
//   proche  c'est son conjoint, et personne d'autre n'est dans le foyer : on demande au lieu de refuser.
//   faits   le bout de la phrase qui, lui, est déjà fait : « j'ai payé 40 € de courses, j'hésite pour un vélo à 300 € ».
//   essai   la même phrase une fois faite, à toucher : « J’ai mis 200 € sur mon livret A ».
// prudent(plan, phrase, E) -> le plan tel quel, ou une réponse qui n'écrit rien. Rien d'autre dans l'appli ne juge cela.
import { ACTIONS } from "./actions.js";
import { bien, nu } from "./mots.js";
import { nommes } from "./titres-connus.js";

const re = (x) => new RegExp(x);
// Une somme ou un nombre, dit en chiffres ou en lettres.
const N = "(?:\\d[\\d ]*(?: ?(?:k|euros?|balles|e))?|une?|des|du|de l|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|cent|mille|plein|beaucoup|pas mal)";
const INF = "(?:\\w+(?:er|ir|re)|m \\w+|en \\w+)";

// --- une envie, un doute, un regret, un conseil reçu ----------------------------------------------------------------------------------------
// Ceux-ci suffisent, quel que soit le verbe qui suit.
const DOUTE = re([
  "(?<!\\bn )hesit\\w*", "\\bp(?:eu)?[tx] ?etre\\b", "\\bpt ?et(?:re)?\\b", "\\beventuellement\\b", "\\bj ?(?:ai|avais) (?:bien |deja )?faill?it?\\w*", "\\ba (?:deux|2) doigts d\\w*",
  `\\b(?:j|on|tu|nous) ?(?:n )?aur(?:ais?|ait|ions)(?: (?:pas|jamais|bien|plutot|mieux|vraiment|tellement|trop|peut etre))* (?:du|pu|voulu|aime|prefere|mieux fait d\\w*|adore)(?: (?:pas|plus|mieux|en))* ${INF}`,
  "\\bje (?:ne |n )?me demande (?:si|s il)\\b", "\\bj ?me demande (?:si|s il)\\b", "\\b(?:je|j|j ?sais) ?(?:ne |n )?(?:sais )?pas(?: trop| encore| vraiment)? s(?:i|ils?) (?:je|j|on|ca|c)\\b", "\\bje (?:ne |n )?suis pas (?:sure?|certaine?|convaincue?) (?:de|d|que|qu)\\b",
  "\\b(?:je|j) ?(?:re)?flechis?\\w*\\b", "\\bj ?envisag\\w*", "\\b(?:je|j) ?song\\w*", "\\bje me tate\\b", "\\bje regret\\w*", "\\bdommage (?:que|qu|de|d)\\b", "\\bje (?:ne |n )?(?:m en veux|m en mords)\\b",
  "\\b(?:il )?(?:fallait|aurait fallu)\\b", "\\bon m ?a (?:deja |toujours |bien )?(?:dit|conseill\\w*|recommand\\w*|propos\\w*|sugger\\w*|parle) (?:de|d|des|un|une|qu il (?:faut|fallait)|que je (?:dois|devrais|devais))\\b",
  "\\bon me (?:dit|conseill\\w*|recommand\\w*|propos\\w*|sugger\\w*|pousse)\\b", "\\b(?:me|m ?a|m ont|nous) (?:deja |toujours |bien |tous )?(?:dit|disent|dis|conseill\\w*|recommand\\w*|propos\\w*|sugger\\w*|pousse\\w*|incite\\w*) (?:de|d|a|que je (?:dois|devrais)|qu il (?:faut|fallait))\\b", `\\bm ?a (?:conseill|recommand|propos|sugger)\\w* ${N}\\b`, "\\b(?:me|m) (?:conseill|recommand|sugger)\\w*\\b",
  "\\b(?:veut|veulent|voudrait|insiste pour) (?:que|qu) (?:je|j|on|nous)\\b", "\\btergivers\\w*", "\\brev(?:e|es|ais|ait|er)(?: \\w+)? (?:que|qu|de|d)\\b", "\\b(?:ideale?|ideal) (?:ce |ca )?serait\\b", "\\bce serait\\b", "\\bpas (?:encore |trop |vraiment )?decidee?\\b", "\\bj ?esper\\w*", "\\b(?:serait|etait|aurait ete) une (?:connerie|erreur|betise|folie|bonne affaire)\\b", "\\bje me dis (?:que|qu)\\b", "\\bje guette\\b|\\bj ?attends (?:que|qu|de|d|le bon)\\b", "\\bil par[ae]it qu\\w* (?:il )?(?:faut|fallait|vaut|vallait|valait|on doit|je dois)\\b", "\\bj ai (?:lu|vu|entendu)(?: dire)? qu\\w* (?:il )?(?:faut|fallait|vaut|valait|on doit|on devrait)\\b",
  "\\bj ?(?:ai|avais) (?:pas |bien |trop |tres |super |grave |plus )*envie\\b", "\\bca me (?:tente\\w*|dirait|plairait|ferait plaisir)\\b", "\\bje (?:suis|serais|etais) (?:bien |trop |tres |assez )*tente\\w*", "\\bje rev(?:e|ais|erais?)? d\\w*\\b", "\\bje me (?:vois|verrais) bien\\b",
  "\\b(?:ce|ca) serait (?:pas )?(?:bien|mieux|cool|top|sympa|bon|genial|malin|pas mal|une bonne idee)\\b", "\\bc est (?:une )?(?:bonne idee|malin|le (?:bon )?moment) (?:de|d|si|pour)\\b", "\\b(?:tu|vous) (?:me )?(?:crois|penses|trouves|conseilles|croyez|pensez) (?:que |qu |quoi si )?(?:je|j|on)\\b", "\\bca vaut (?:le coup|la peine) (?:de|d|si)\\b", "\\b(?:il )?vaut mieux (?:que )?\\w+",
  "\\b(?:imagin(?:e|ons|ez)|suppos(?:e|ons|ez)|admet(?:tons|s|tez)|mettons) (?:que|qu)\\b", "\\bun jour (?:peut etre )?(?:je|j|on)\\b", "\\b(?:dois|devrais|ferais) je\\b", "\\bfaut il\\b", "\\best ce que (?:je|j|on) (?:dois|devrais|vends?|achete|place|investis|mets?|garde|prends?)\\b",
].join("|"));
// « Si j'avais acheté », « et si je mettais » : une supposition, en tête de phrase. « Si je ne me trompe pas » n'en est pas une.
const SUPPOSE = /^(?:(?:et|mais|bon|ah|genre|du coup|alors) )*si (?:seulement )?(?:j|je|on|jamais (?:je|j|on)|nous)\b(?! (?:ne |n )?(?:me (?:trompe|souviens|rappelle)|ai bien (?:compris|compte|lu|vu)|compte bien|dis pas))/;
const BIENPLACE = "\\b(?:j|je|on) ?(?:ne |n |m |me |y |en |les? |la )*(?:r?ach(?:e|ete|ette|et)rai\\w*|(?:re)?vendrai\\w*|investirai\\w*|souscrirai\\w*)\\b", CONDITION = re(`${BIENPLACE}|\\b(?:j|je|on) ?(?:ne |y |en )*(?:mettr|placer|verser|retirer|payer|paier|donner|economiser|epargner|prendr)ai(?:s|t)\\b(?! .*\\b(?:courses?|resto\\w*|essence|budget)\\b)`);
// Ceux-là ne disent qu'une envie ou un projet : tout dépend de ce qui suit.
const ENVIE = "(?:j ?aim(?:e|er)rai\\w*|(?:je|j) ?voudrai\\w*|(?:je|j) ?voul(?:ais|ait)|on (?:aimerait|voudrait|voulait|pense|pensait|compte|comptait|devrait)|(?:je|j) ?souhait\\w*|(?:je|j) ?compt(?:e|ais)|(?:je|j) ?pens(?:e|ais)|jpens(?:e|ais)|(?:je|j) ?devrais?|(?:je|j) ?adorerais|(?:il )?faudrait|mon (?:but|objectif|reve|projet) (?:c )?est|l idee (?:c )?est)";
const PROJET = "(?:(?:je|j) ?veux|(?:je|j) ?vais|on (?:va|veut|doit|prevoit)|(?:je|j) ?dois|(?:je|j) ?(?:prevois|prevoyais)|il (?:faut|va falloir)|faut)";
const LIEN = "(?: (?:bien|trop|aussi|vraiment|juste|encore|un jour|bientot|plus tard|la|a|de|d|que|qu|je|j|on|m|me|nous|y|en|pouvoir|re|pas|tot ou tard))*";
const MARCHE = "(?:r?achet(?:er|e|es)|(?:re)?vend(?:re|e|s)|investir|investisse|souscrire|souscrive|(?:re)?prendre(?! en compte| note)|offrir|avoir|aie|posseder|gagner|toucher|epargner|epargne|economiser|economise)", BOUGE = "(?:re)?(?:mett(?:re|e)|plac(?:er|e)|vers(?:er|e)|depos(?:er|e)|vir(?:er|e))", SORT = "(?:retir(?:er|e)|sort(?:ir|e)|repren(?:dre|ne)|recuper(?:er|e))";
const ENVIE_FORTE = re(`\\b${ENVIE}${LIEN} ${MARCHE}\\b`), PROJET_MARCHE = re(`\\b${PROJET}${LIEN} (?:r?achet(?:er|e)|(?:re)?vend(?:re|e)|investir|investisse|souscrire|souscrive)\\b(.*)$`);
const ENVIE_VERSE = re(`\\b${ENVIE}${LIEN} ${BOUGE} (?:environ |a peu pres |au moins |encore |genre |dans les )*${N}\\b.*?\\b(?:en|sur|dans|a|au|de) (.+)$`), ENVIE_SORT = re(`\\b${ENVIE}${LIEN} ${SORT} (?:environ |encore )*${N}\\b.*?\\b(?:de|du|d|des|sur) (.+)$`);
// Un placement : ce que l'appli range dans « Mon patrimoine », ou un titre connu.
const PLACE = /\b(?:livrets?|epargne|bourse|actions?|titres?|etfs?|trackers?|cryptos?|bitcoins?|btc|ethereum|eth|solana|pea|cto|per|pel|cel|lep|ldds?|scpi|opci|assurances? vie|or|fonds|obligations?|parts?|placements?|de cote|crowdfunding|fonds euros?)\b/, KM = /\b(?:voiture|moto|velo|canape|appart\w*|maison|telephone|ordi\w*|tele|courses?|cadeaux?)\b/;
export const place = (s) => !KM.test(s) && (PLACE.test(s) || nommes(s.replace(/\d+/g, " ").split(" ").filter((w) => w.length > 2 && !/^(?:acheter|vendre|orange|total|apple|carrefour|encore|euros?)$/.test(w))).length > 0 || !!bien(s) && !/\bun \w+$/.test(s));

// « Acheter », « vendre » à l'infinitif : ce n'est pas fait, sauf après « je viens de » ou « j'ai fini par ».
const DEJA = /(?:\b(?:viens?|vient|viennent|venons) (?:juste |tout juste |a peine )?(?:de|d)(?: m| re| en)?|\b(?:j ?ai|on a|nous avons|g)(?: (?:deja|bien|aussi|encore|juste|enfin|re))*|\b(?:fini par|reussi a|(?:j ?ai|on a) (?:pu|du|fait)))(?: (?:m|en|y|re))? ?$/, ALAPPLI = re(`(?:^|\\b${PROJET}(?: (?:y|en|aussi|bien|encore|juste|de|d|que tu|me))*|\\b(?:tu peux|peux tu|tu veux bien|tu pourrais|pourrais tu|pouvez vous|vous pouvez|on peut|merci de|pense a|oublie pas de)(?: (?:me|m|y|en|aussi))*) ?$`);
const ACTE = /^(.*?)\b(?:r?acheter|(?:re)?vendre|investir|souscrire)\b(.*)$/, VERSER = re(`^(.*?)\\b(?:re)?(?:mettre|placer|verser|deposer) (?:environ |encore |au moins )*${N}\\b.*?\\b(?:en|sur|dans|a|au|de) (.+)$`);
// « Demain j'achète », « l'an prochain je mets » : au présent, mais plus tard. « J'ai presque acheté », « j'ai pas encore vendu » : pas fait.
const PLUSTARD = /\b(?:demain|bientot|l an(?:nee)? prochaine?|(?:semaine|mois|annee) prochaine?|un de ces (?:quatre|jours)|plus tard|quand (?:j|je|on) (?:aurai|aura|serai|toucherai|recevrai|gagnerai)\w*|dans (?:\d+|une?|deux|trois|quelques) (?:ans?|annees?|mois|semaines?|jours?)|a la rentree|a noel)\b/, FERA = /\b(?:j|je|on) (?:y |en |m |me )*(?:r?achete|vends|vend|mets|met|place|investis|verse|prends|vais|va|acheterai|mettrai|placerai|verserai)\b(.*)$/;
const REPERE = /\b(?:j|on|je) ?(?:ai|a) (?:juste |bien |aussi )?(?:repere|vu|trouve|remarque|surveille)\b(?! (?:que|qu|mon|ma|mes|notre|nos)\b)(?!.*\b(?:est|sont|vaut|valent|passee?s?|mis|achete|vendu|verse)\b)(.*)$/; // « j'ai repéré 3 actions » : pas encore achetées
const PRESQUE = /\b(?:j|on|je) ?(?:n )?(?:ai|a) (?:presque|quasi(?:ment)?|pas|jamais|toujours pas|pas encore)(?: (?:pas|encore|encore pas))? (?:r?achete|vendu|revendu|investi|mis|place|verse|pris)\w*\b(.*)$/;
function hesite(s) {
  if (DOUTE.test(s) || SUPPOSE.test(s) || CONDITION.test(s) || ENVIE_FORTE.test(s)) return true;
  const a = ACTE.exec(s); if (a && place(a[2]) && !DEJA.test(a[1])) return true; const m = VERSER.exec(s); if (m && place(m[2]) && !DEJA.test(m[1]) && !ALAPPLI.test(m[1])) return true;
  const f = PLUSTARD.test(s) && FERA.exec(s); if (f && place(f[1])) return true; const q = PRESQUE.exec(s) || REPERE.exec(s); if (q && place(q[1])) return true;
  const p = PROJET_MARCHE.exec(s); if (p && place(p[1])) return true; const v = ENVIE_VERSE.exec(s) || ENVIE_SORT.exec(s); return !!v && place(v[1]);
}

// --- l'argent d'un autre ---------------------------------------------------------------------------------------------------------------------
const AMOUR = "femmes?|mari|conjointe?|compagnon|compagne|copine|copain|cherie?|epoux|epouse|fiancee?|moitie|amoureu\\w+|homme", LOIN = "(?:arriere )?(?:petits?|petite|grands?|beaux?|belle|demi|meilleure?s?|ancien\\w*|futur\\w*|vieux|vieil|jeune|gros|bon|nouveau|nouvelle)(?: |$)?";
const GENS = `(?:(?:${LOIN})*(?:peres?|meres?|maman|papa|mamie|papi|papy|mami|tontons?|tatas?|parents?|freres?|frangins?|frangines?|soeurs?|fils|filles?|enfants?|gosses?|gamine?s?|neveux?|nieces?|oncles?|tantes?|cousine?s?|parrain|marraine|filleule?s?|gendre|bru|belle famille|famille|ami(?:e|es|s)?|potes?|poteau|copains?|copines?|collegues?|colocs?|colocataires?|voisine?s?|patronn?e?|boss|chef|employeur|ex|associee?|mecs?|gars|types?|meufs?|nana|dame|monsieur|client|eleve|connaissance|banquiere?|coiffeu\\w+|prof|medecin|${AMOUR}))`;
const DET = "(?:mon|ma|mes|notre|nos|un|une|le|la|les|des|deux|ce|cette|ton|ta|tes|son|sa|ses|leur|leurs|un de mes|une de mes)", PRENOM = "(?: (?!a\\b|ont\\b|il\\b|elle\\b|qui\\b|et\\b|me\\b|m\\b|nous\\b|va\\b|vient\\b|gagne|touche|paye|paie|possede|depense|achete|vend|avait|ont|en\\b|est\\b|de\\b|au\\b|du\\b)[a-z]{2,14})?";
const SUJET = `(?:(?:${DET} )?${GENS}(?: (?:a moi|de moi|du (?:travail|boulot|bureau|taf)|au (?:travail|boulot|bureau|taf)|d (?:a cote|en face)|de (?:mon|ma|mes|sa|son) ${GENS}|et (?:mon|ma|mes|sa|son|leur) ${GENS}))?${PRENOM}(?: (?:il|elle|ils|elles))?|quelqu un(?: que je connais)?|des gens|les gens|chez (?:mon|ma|mes) ${GENS} (?:il|ils|elle|elles|on))`;
const FAITS = "(?:eu(?= .*\\d)|mis|mit|place|investi|achete|rachete|pris|paye|depense|claque|vendu|revendu|verse|vire|depose|epargne|economise|gagne|touche|recu|recupere|herite|emprunte|perdu|souscrit|ouvert|retire|laisse|donne|prete|rembourse|encaisse)\\w*";
const POSSEDE = `(?:\\d|(?:une?|des|deux|trois|quatre|cinq|six|dix|plein d|beaucoup d\\w*|environ \\d|plus de \\d|pres de \\d)\\b(?=.*${"\\b(?:livrets?|comptes?|pea|per|pel|cel|lep|ldds?|cto|assurance|bitcoins?|btc|cryptos?|eth\\w*|etfs?|actions?|parts?|scpi|salaire|loyer|credit|pret|epargne|titres?|bourse|placements?|voitures?|appart\\w*|maison|retraite|pension|nvidia|airbus|apple|tesla)\\b"}))`;
const FAIT = `(?:(?:a|ont|avait|avaient|aurait|as) (?:deja |bien |encore |aussi |juste |presque |tout |environ )*(?:${FAITS}|${POSSEDE})|(?:possede|detient|gagne|touche|recoit|percoit|met|place|investit|epargne|economise|depense|paye|paie|achete|vend|retire|verse)(?:nt|ent)?\\b(?= .*\\d| .*\\b(?:bitcoins?|actions?|etf|livret))|(?:vient|viennent) (?:de|d) ${INF}|(?:va|vont|veut|veulent|compte|pense) (?:bientot )?(?:m )?${INF})`;
const SONBIEN = "\\b(?:son|sa|ses|leurs?) (?:livrets?|comptes?|pea|cto|per|pel|cel|lep|ldds?|assurances? vie|epargne|bitcoins?|actions?|portefeuille|placements?|scpi)\\b";
const AUTRE = re(`^((?:(?:et|mais|au fait|hier|ce matin|aujourd hui|tu sais|tu savais|savais tu|sinon|dis|bon|alors|la|que|qu|parce que|car|en fait|figure toi|je crois|je sais|sais tu|il parait|apparemment) )*)(${SUJET}) (?:(?:n |ne |y |en |s )?${FAIT}|c est .*${SONBIEN})`);
// « Le livret A de ma mère est à 20 000 € », « le salaire de mon frère ».
const BIENS_DE = "(?:livrets?(?: \\w+)?|comptes?(?: \\w+)?|salaires?|paies?|payes?|epargne|economies|patrimoine|pea|per|pel|cel|lep|ldds?|assurances? vie|bitcoins?|cryptos?|actions?(?: \\w+)?|titres?|etfs?(?: \\w+)?|scpi|portefeuille|placements?|retraite|pension|argent|heritage|bourse|or|studio|appart\\w*|maison|villa|logement|immeuble|garage|parking|terrain|chalet|[tf]\\d|voiture|moto)";
const DE_QUI = re(`^(?:(?:et|mais|au fait|bon|dis|sinon|alors|mets?|met|note|passe|change|ajoute|actualise) )*(?:(?:le|la|les|l|du|un|une) )?${BIENS_DE} (?:de |d )((?:mon|ma|mes|un|une|notre|nos) ${GENS}(?: (?:a moi|de (?:mon|ma|mes) ${GENS}))?|leurs? \\w+)\\b.*\\b(?:est|sont|c est|vaut|valent|fait|font|etait|passe|a|:|\\d)`);
// « avec ma carte », « sur mon livret », « m'a donné » : là, l'argent est bien le sien.
const SIEN = /\b(?:m|me|moi|nous|mon|ma|mes|notre|nos|j|je)\b/, PAIE = /\b(?:paye|paie|salaire|prime|loyer|pension|caution|participation|facture|note)\b/;
const LIEN_MOI = { mon: "ton", ma: "ta", mes: "tes", notre: "votre", nos: "vos" };
const ACCENTS = { pere: "père", mere: "mère", peres: "pères", meres: "mères", frere: "frère", freres: "frères", soeur: "sœur", soeurs: "sœurs", niece: "nièce", nieces: "nièces", collegue: "collègue", collegues: "collègues", cheri: "chéri", cherie: "chérie", epoux: "époux", epouse: "épouse", fiance: "fiancé", fiancee: "fiancée", associe: "associé", associee: "associée", eleve: "élève", medecin: "médecin", moitie: "moitié" };
const A_LUI = re(SONBIEN), A_MOI = /\b(?:j|je|m|me|moi|mon|ma|mes|on|notre|nos|nous|son nom|leur nom)\b/;
const joli = (qui) => { const W = qui.replace(/ (?:il|elle|ils|elles)$/, "").split(" "); return /^(?:mon|ma|mes|notre|nos)$/.test(W[0]) ? W.map((w, i) => (i ? LIEN_MOI[w] || ACCENTS[w] || w : LIEN_MOI[w])).join(" ").replace(/\b(grand|beau|belle|demi|petit|petite|grands|beaux) (?=p[èe]re|m[èe]re|fr[èe]re|s(?:œ|oe)ur|parent|fils|fille)/g, "$1-") : "quelqu’un d’autre"; };
// Un prénom inconnu, avec « son compte » ou « gagne » : ce n'est pas elle non plus.
const INCONNU = /^(?:et |mais )?([a-z]{3,14}) (?:(?:a|possede|detient) .*\d.*\b(?:son|sa|ses) (?:compte|livret|pea|per|pel|ldds?|lep|epargne|assurance)\b|(?:gagne|touche) (?:\d|environ \d)|(?:a|vient de|vient d) (?:r?achete[r]?|(?:re)?vendu|(?:re)?vendre|investi[r]?|place[r]?) .*\b(?:actions?|parts?|bitcoins?|cryptos?|etfs?|scpi|livret|bourse|appart\w*|maison)\b)/, PASPRENOM = /^(?:elle|ils?|tout|rien|qui|livret|compte|bitcoin|nvidia|airbus|cela|celui|placement|loyer|salaire|caf|une?|jai|mon|cet|cette|voila|la|le|aujourdhui|hier|demain|maintenant|encore|aussi|deja|matin|soir|apres|avant|enfin|bien|total)$/;

/** Les personnes du foyer, par leur prénom. */
const foyer = (E) => (E?.personnes || []).filter((p) => !p.commun && p.nom && !/^moi$/i.test(p.nom));
function autrui(s, E, b = s) {
  const F = foyer(E), connu = F.some((p) => ` ${s} `.includes(` ${nu(p.nom)} `)); if (connu) return null; const x = AUTRE.exec(s), y = !x && DE_QUI.exec(s), z = !x && !y && INCONNU.exec(s);
  if (!x && !y && !z && A_LUI.test(s) && !A_MOI.test(s) && /\d/.test(s)) return { qui: "quelqu’un d’autre" };
  if (z && /gagné|touché/i.test(b)) return null; if (z) return PASPRENOM.test(z[1]) || PLACE.test(z[1]) ? null : { qui: z[1][0].toUpperCase() + z[1].slice(1), nomme: true };
  const qui = (x ? x[2] : y?.[1])?.trim(); if (!qui) return null; if (y && (E?.actifs || []).some((a) => ` ${nu(a.nom)} `.includes(` ${qui.split(" ").at(-1)} `))) return null; // « Maison de mes parents » est dans ses propres lignes
  if (x) { const suite = s.slice(x[1].length + x[2].length).replace(re(`\\b(?:mon|ma|mes) ${GENS}\\b`), " "); if (SIEN.test(suite) || (/\b(?:patron\w*|boss|chef|employeur|ex|client|locataire|proprio\w*|banquiere?)\b/.test(qui) && PAIE.test(suite)) || (/\bcoloc\w*/.test(qui) && PAIE.test(suite) && /\b(?:part|moitie|loyer|dette|du)\b/.test(suite)) || (/\b(?:fils|filles?|enfants?|gosses?)\b/.test(qui) && /^ (?:a|ont) eu\b/.test(suite))) return null; }
  const proche = re(`^(?:mon|ma) (?:${AMOUR})\\b`).test(qui) && !/ de (?:mon|ma|mes) /.test(qui); if (proche && F.length) return null; // son conjoint est déjà dans le foyer
  return { qui: joli(qui), proche, ...(y ? { bien: true } : {}) }; // « l'appart de mes parents vaut 200000 » : elle le dit, même quand une fiche ressemble
}

// --- « propose-moi 3 ETF » : choisir à sa place ------------------------------------------------------------------------------------------------
const DEMANDE = "(?:propos|trouv|cherch|compar|list|cit|selectionn|donn|fil|balanc|conseill|recommand|sugger|indiqu|montr|choisi|class|sor|envoi|envoy|present|nomm|dis|dit|dir|fai|fais|faire)\\w*", CHOIX = "(?:etfs?|trackers?|actions?|cryptos?|cryptomonnaies?|coins?|tokens?|scpi|opci|titres?|valeurs?|placements?|fonds|obligations?|livrets?|investissements?)";
const LISTE = re(`^(?:(?:ok|bon|alors|et|stp|dis|pepite|salut|bonjour|je|j|aimerais|voudrais|veux|que|qu|tu|vous|peux|peut|pourrais|pouvez|pourriez|me|m|moi|il|faut|faudrait|est ce) )*${DEMANDE}(?: (?:moi|nous|me))?(?: (?:une|la|ta|des|les))?(?: (?:petite |courte |bonne )?(?:liste|selection|top|idees?|exemples?|noms?))?(?: (?:de|d|des))? (?:\\d+|une?|des|les|quelques|plusieurs|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt)(?: (?:meilleure?s?|bonne?s?|petits?|petites?|belles?|autres|noms? d|idees? d\\w*|exemples? d\\w*))* ${CHOIX}\\b(.*)$`);
const CHIFFRE = "(?:\\d+|quelques|plusieurs|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt)", LISTE2 = re(`\\b(?:liste|selection|top|classement|palmares)(?: (?:de|des|d))?(?: ${CHIFFRE})?(?: (?:de|des|d))?(?: (?:meilleure?s?|bonne?s?))* ${CHOIX}\\b()|\\b(?:aide|aider)(?: moi)? a (?:choisir|trouver) .*${CHOIX}\\b()|^${CHIFFRE}(?: (?:meilleure?s?|bonne?s?))* ${CHOIX} (?:a (?:acheter|prendre|avoir|suivre)|interessante?s?|stp|svp)\\b(.*)$|^(?:quels?|quelles?) (?:${CHIFFRE} )?${CHOIX}\\b(.*)$`);
const liste = (s) => { const x = LISTE.exec(s) || ((y) => y && !/\b(?:mon|ma|mes)\b/.test(s) && [y[0], y[3] || y[4] || ""])(LISTE2.exec(s)); return !!x && !/\b(?:mon|ma|mes|notre|nos|j ai|que je possede)\b/.test(x[1]) && !/\b(?:ajoute|note|enregistre|achete a|a \d+ euros|au prix)\b/.test(x[1]); };

// --- la phrase, bout par bout ------------------------------------------------------------------------------------------------------------------
const CERTAIN = /^(?:(?:et|mais|puis|sinon|aussi|en plus|du coup|hier|bon|alors) )*(?:(?:j ?ai|jai|on a|je viens de?|on vient de?) (?!(?:lu|vu|entendu|envie|faill|bien envie))|(?:ajoute|note|enregistre|mets?|supprime|enleve|corrige|change|passe|actualise)\b|(?:mon|ma|mes|le|la|les|on|l) .*\b(?:m ?a|m ont|nous a|est passe|est arrive|est tombe|sont passe|sont arrive)\w*\b)/;
const bouts = (phrase) => String(phrase ?? "").split(/[.;!?\n]+(?!\d)|,(?!\d)|\s+(?=(?:et|mais|puis|sinon)\s)/iu).map((b) => ({ b: b.trim().replace(/^(?:et|mais|puis|sinon)\s+/iu, ""), s: nu(b).replace(/^(?:et|mais|puis|sinon) /, "") })).filter((x) => x.s);
const juger = (s, E, b) => (liste(s) ? { motif: "liste" } : hesite(s) ? { motif: "hesite" } : ((x) => x && { motif: "autrui", ...x })(autrui(s, E, b)));
// « Je pense mettre 200 € sur mon livret A » : une fois fait, elle n'aura qu'à toucher la phrase.
const PASSE = { acheter: "acheté", racheter: "racheté", vendre: "vendu", revendre: "revendu", mettre: "mis", remettre: "remis", placer: "placé", verser: "versé", investir: "investi", retirer: "retiré" };
const faite = (b) => { const x = /^(?:(?:bon|alors|en fait|finalement)\s+)?(?:je|j['’]?)\s*(?:pense|voudrais|aimerais|compte|prévois|prevois|vais|veux|dois)(?:\s+(?:bien|à|a|de|d['’]))*\s*(r?acheter|(?:re)?vendre|(?:re)?mettre|placer|verser|investir|retirer)\s+(.*\d.*)$/iu.exec(b.trim()); return x && !/\b(?:un jour|plus tard|bientôt|prochain|quand|si)\b/i.test(x[2]) ? `J’ai ${PASSE[x[1].toLowerCase()]} ${x[2].replace(/[\s.!?]+$/, "")}` : null; };
export function garde(phrase, E) {
  const L = bouts(phrase), tout = juger(nu(phrase), E, String(phrase ?? "")), J = L.map((x) => juger(x.s, E, x.b)), i = J.findIndex(Boolean), g = i >= 0 ? J[i] : tout; if (!g) return null;
  const faits = L.filter((x, k) => !J[k] && CERTAIN.test(x.s) && /\d|\b(?:passe|arrive|tombe)/.test(x.s)).map((x) => x.b), essai = g.motif === "hesite" && L.length === 1 ? faite(L[0].b) : null; return { ...g, faits: L.length > 1 && faits.length ? faits.join(", et ") : null, autres: L.filter((x, k) => !J[k] && /\d/.test(x.s)).map((x) => x.b).join(", ") || null, ...(essai ? { essai } : {}) };
}

// --- le plan ----------------------------------------------------------------------------------------------------------------------------------
const LIT = new Set(["lire", "ouvrir"]), RIEN = new Set(["annuler", "impossible"]);
/** Cette action change-t-elle quelque chose de noté ? */
export const ecrit = (a) => !!ACTIONS[a?.nom] && !LIT.has(ACTIONS[a.nom].risque) && !RIEN.has(a.nom);
/** Ce plan écrit-il quelque chose, tout de suite ou après un choix ? */
export const ecrirait = (p) => [...(p?.actions || []), ...(p?.question?.choix || []).flatMap((c) => c.suite || c.actions || [])].some(ecrit);
export const PAS_FAIT = "Je ne note rien, car ce n’est pas encore fait. Le jour où ça l’est, écris-le-moi et je m’en occupe.";
export const pasATe = (qui, nomme) => `Je ne note rien : c’est l’argent de ${qui}, pas le tien.${nomme ? ` Si vous partagez votre budget, écris « ajoute ${qui} au budget ».` : ""}`;
/** La réponse qui prend la place du plan. */
export function reponseDe(g) {
  if (g.motif === "hesite") return { texte: g.essai ? "Je ne note rien, car ce n’est pas encore fait. Quand ça le sera, touche la phrase ci-dessous, change la somme si besoin, et je la note." : PAS_FAIT, ...(g.essai ? { essais: [g.essai] } : {}) };
  return { texte: pasATe(g.qui, g.nomme) };
}
/** Son conjoint n'est pas dans le foyer : une ligne du mois se demande, un placement ne s'ajoute jamais au sien. */
export const question = (g, p) => (g.proche && p.actions.length && p.actions.every((a) => /^(?:ligne-mettre|depense-noter)$/.test(a.nom)) ? { texte: `C’est l’argent de ${g.qui}. Tu le comptes avec le tien ?`, champ: "choix", attend: null, choix: [{ texte: "Oui, note-le", valeur: 0, suite: p.actions }, { texte: "Non, ne note rien", valeur: 1, suite: [] }] } : null);
