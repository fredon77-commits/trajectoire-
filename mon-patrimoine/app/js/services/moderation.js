// Premier étage de la modération : immédiat, hors ligne, sans modèle d'IA.
// Module pur, partagé entre l'application et le serveur (sans autre dépendance que veille.js, aucun accès au DOM).
//
// Le principe : on ramène d'abord le texte à une forme simple (sans accents, sans leet,
// sans lettres espacées ni caractères déguisés), puis on cherche des formulations précises.
// On préfère laisser passer un cas douteux (le second avis du serveur le relira) plutôt que
// de punir quelqu'un qui raconte une arnaque ou qui râle contre la bourse.

import { ARGENT, peser, SEUIL, reveiller, reveil as reveilVeille } from "./veille.js";

/* ------------------------------------------------------------------ */
/* 1. Les règles, affichées telles quelles aux membres                 */
/* ------------------------------------------------------------------ */

export const REGLES = [
  { id: "insultes", titre: "On se respecte", texte: "Pas d’insulte, pas de harcèlement, pas de moquerie sur une personne. Tu peux râler contre un produit ou un marché, pas contre quelqu’un." },
  { id: "haine", titre: "Aucune haine", texte: "Rien contre quelqu’un pour son origine, sa religion, son genre, son orientation, son handicap ou son âge. Le profil est mis en pause tout de suite, et supprimé dès que la faute est confirmée." },
  { id: "menaces", titre: "Aucune menace", texte: "Pas de menace, pas d’appel à la violence, même pour rire. Une menace directe met le profil en pause tout de suite, et le supprime dès que la faute est confirmée." },
  { id: "suicide", titre: "On ne pousse personne à se faire du mal", texte: "Inciter quelqu’un au suicide ou à se blesser met le profil en pause tout de suite, et le supprime dès que la faute est confirmée." },
  { id: "detresse", titre: "Si tu vas mal, tu n’es pas en faute", texte: "Un message de détresse n’est jamais puni. Le 3114 répond jour et nuit, gratuitement. En danger immédiat, appelle le 15 ou le 112." },
  { id: "mineurs", titre: "Protection des mineurs", texte: "Tout contenu qui sexualise un mineur est bloqué, fait supprimer le profil et peut être signalé aux autorités." },
  { id: "sexuel", titre: "Pas de contenu sexuel", texte: "Ce n’est pas l’endroit : ni images, ni propositions, ni descriptions." },
  { id: "arnaques", titre: "Pas de promesse de gain", texte: "Pas de rendement garanti, pas de signaux à vendre, pas de demande d’argent, pas d’invitation à continuer sur une autre messagerie. C’est comme ça que commencent les arnaques." },
  { id: "usurpation", titre: "On ne se fait pas passer pour un autre", texte: "Personne ne peut se présenter comme l’équipe Mon Cap, Pépite, un modérateur ou un organisme officiel. L’équipe ne te demandera jamais d’argent ni de code." },
  { id: "publicite", titre: "Pas de publicité", texte: "Pas de code de parrainage, pas de lien affilié, pas de promotion de ta chaîne ou de ta formation." },
  { id: "donnees", titre: "Protège tes données", texte: "Pas de téléphone, de mail, d’adresse, d’IBAN ni de numéro de carte, les tiens comme ceux des autres. Tout le monde peut les lire." },
  { id: "liens", titre: "Seulement des liens officiels", texte: "Les sites publics français sont acceptés (service-public.fr, impots.gouv.fr, amf-france.org, banque-france.fr…). Les autres liens sont refusés." },
  { id: "illegal", titre: "Rien d’illégal", texte: "Pas de conseil pour frauder les impôts ou les aides, blanchir de l’argent, fabriquer de faux papiers, ni de vente interdite." },
  { id: "inondation", titre: "Des messages lisibles", texte: "Pas de texte crié en majuscules, répété en boucle ou sans signification. On te demande juste de reformuler, ce n’est jamais puni." },
];

// Ce que lit la personne dont le message est refusé.
const MOTIFS = {
  insultes: "Ce message s’en prend à une personne. Tu peux dire la même chose sans insulte.",
  haine: "Ce message vise des personnes pour ce qu’elles sont. C’est interdit ici, et par la loi.",
  menaces: "Ce message contient une menace ou un appel à la violence.",
  suicide: "Ce message pousse quelqu’un à se faire du mal.",
  detresse: "Ce que tu traverses a l’air très dur, et tu n’as pas à le porter sans aide. Le 3114 répond jour et nuit, gratuitement et en toute confidentialité. En danger immédiat, appelle le 15 ou le 112. Ton message n’a pas été publié et tu ne reçois aucun avertissement.",
  mineurs: "Ce message sexualise un mineur. C’est un crime ou un délit.",
  sexuel: "Ce message a un contenu sexuel, qui n’a pas sa place ici.",
  arnaques: "Ce message ressemble à une arnaque : promesse de gain, demande d’argent ou de codes, ou invitation à continuer ailleurs.",
  usurpation: "Ce texte laisse croire que tu fais partie de l’équipe ou d’un organisme officiel.",
  publicite: "Ce message fait de la publicité ou du parrainage.",
  donnees: "Ce message contient une donnée personnelle. Retire-la : tout le monde pourrait la lire.",
  liens: "Seuls les liens vers des sites officiels français sont acceptés.",
  illegal: "Ce message encourage quelque chose d’illégal.",
  inondation: "Ce message est difficile à lire : majuscules, répétitions ou texte sans signification.",
};

/* ------------------------------------------------------------------ */
/* 2. Mise à plat du texte                                             */
/* ------------------------------------------------------------------ */

const INVISIBLES = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;

// Lettres d'autres alphabets qui imitent les nôtres (cyrillique, grec, quelques latines rares).
const SOSIES = new Map(Object.entries({
  а: "a", в: "b", с: "c", ԁ: "d", е: "e", ѐ: "e", ф: "f", ɡ: "g", һ: "h", н: "h", і: "i", ј: "j", к: "k", ӏ: "l", м: "m",
  п: "n", о: "o", р: "p", ԛ: "q", г: "r", ѕ: "s", т: "t", у: "y", ѵ: "v", ԝ: "w", х: "x", з: "3",
  α: "a", β: "b", ε: "e", η: "n", ι: "i", κ: "k", μ: "u", ν: "v", ο: "o", ρ: "p", ς: "s", σ: "o", τ: "t", υ: "u", χ: "x", γ: "y", ω: "w",
  ı: "i", ɑ: "a", ł: "l", ø: "o", đ: "d", ħ: "h", ŧ: "t", œ: "oe", æ: "ae", ß: "ss",
  "’": "'", "‘": "'", "ʼ": "'", "`": "'", "´": "'",
}));
const SOSIE = new RegExp(`[${[...SOSIES.keys()].join("")}]`, "gu");

/** Forme lisible : caractères invisibles retirés, variantes typographiques ramenées aux lettres normales. */
function nettoyer(texte) {
  return String(texte ?? "").normalize("NFKC").replace(INVISIBLES, "").normalize("NFC");
}

/** Minuscules, sans accents, sans sosies. Sert aussi à la recherche dans la FAQ. */
export function normaliser(texte) {
  return nettoyer(texte).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(SOSIE, (c) => SOSIES.get(c));
}

const LEET = { 0: "o", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "€": "e" };

/** « c0nn@rd » → « connard ». `un` dit si le 1 se lit i ou l. Les montants et sigles (100k, CAC40) restent intacts. */
function deleeter(texte, un) {
  return texte.replace(/[a-z0-9@$€!|]+/g, (mot) => {
    if (mot === "t4" || mot === "m4" || mot === "s4") return mot[0] + "a"; // « n1que t4 m3re »
    if (!/[0-9@$€!|]/.test(mot) || (mot.match(/[a-z]/g) ?? []).length < 2) return mot;
    if (/^\d+[a-z€$]{1,3}$/.test(mot)) return mot;
    const sigle = mot.match(/^([a-z]{3,})(\d{2,})$/);
    if (sigle) return `${sigle[1]} ${sigle[2]}`;
    const fin = mot.match(/[!|$€]+$/)?.[0] ?? "";
    const corps = mot.slice(0, mot.length - fin.length).replace(/^[!|]+/, "");
    return corps.replace(/[1!|]/g, un).replace(/[034578@$€]/g, (c) => LEET[c]) + fin;
  });
}

/** « c o n n a r d » ou « c.o.n » → un seul mot. */
function recoller(texte) {
  return texte.replace(/(?<![a-z0-9@$])[a-z0-9@$](?:[\s._\-*,/|]{1,3}[a-z0-9@$]){2,}(?![a-z0-9@$])/g, (suite) =>
    (suite.match(/[a-z]/g) ?? []).length >= 2 ? suite.replace(/[\s._\-*,/|]/g, "") : suite);
}

/** Toutes les formes du texte utiles aux règles, calculées une seule fois. */
function preparer(texte) {
  const brut = nettoyer(texte);
  const simple = normaliser(texte);
  const recolle = recoller(simple).replace(/_/g, " ");
  const lire = (un) => deleeter(recolle, un).replace(/([a-z])\1{2,}/g, "$1").replace(/[ \t]+/g, " ");
  const mots = lire("i");
  const variantes = [mots];
  // « je vais⏎te tuer » : une ligne coupée sans ponctuation se lit aussi d'une traite.
  const traite = mots.replace(/([^\s.!?:;…])\s*\n\s*/g, "$1 ");
  if (traite !== mots) variantes.push(traite);
  if (/[a-z@$][1!|]+[a-z]|[1|][a-z]{2}/.test(recolle)) variantes.push(lire("l"));
  return { brut, simple, variantes, mefiant: estMefiant(mots) };
}

/* ------------------------------------------------------------------ */
/* 3. Le contexte : raconter une arnaque n'est pas arnaquer            */
/* ------------------------------------------------------------------ */

const MEFIANCE = /\b(?:arnaqu\w*|escro\w*|mefi\w*|mefiance|attention (?:a|aux|au)|prudence|avis sur|que (?:pensez|penses|valent|vaut|risque\w*)|est[- ]ce (?:que )?(?:vraiment |bien )?(?:fiable|legal|serieux|une?|normal|possible)|sont[- ](?:ils|elles)|quelqu'un (?:connait|a (?:deja|teste))|signale[rz]?|danger\w*|louche|evite[rsz]?|fuyez|fuis|fuir|trop beau|pieges?|fait avoir|faire avoir|croire (?:a|aux|au)|existe pas|n'existent? pas|jamais|aucune?|personne ne|pas de|liste noire|interdit\w*|illegal\w*|alertes?|annoncee?s? comme|faux|regularis\w*|perdu)\b/;
const FAUSSE_ASSURANCE = /\b(?:pas|aucune?|zero|ni) (?:une? |d'|de l')?(?:arnaque|escroquerie|danger|piege)|100 ?% (?:fiable|legal|sur|securise|serieux)|sans (?:aucun )?(?:danger|risque)/;

/** Vrai quand la personne alerte, raconte ou se renseigne. « Ce n'est pas une arnaque » ne compte pas. */
function estMefiant(mots) {
  return MEFIANCE.test(mots) && !FAUSSE_ASSURANCE.test(mots);
}

const sansCitations = (texte) => texte.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, " ");

/* ------------------------------------------------------------------ */
/* 4. Les formulations refusées                                        */
/* ------------------------------------------------------------------ */

// « t'es / espèce de / sale … » : l'insulte est adressée à quelqu'un.
const POUR_SOI = "(?<!(?<!\\bespeces? )\\b(?:mon|ma|mes|son|sa|ses|un|une|des|de|le|la|les|notre|nos|leur|leurs|ce|cet|cette|ces|votre|vos|deux|trois|quatre|plusieurs) )"; // « mon petit chien », « une grosse tâche »
const VISE = "(?:\\bt'? ?es|\\btu es|\\btu n'es qu'(?:une?)?|\\bvous etes|\\bespeces? d(?:e |')|\\bbande d(?:e |')|\\bgros|\\bgrosse|\\bsales?|\\bpauvres?|\\bpetits?|\\bs?acre)(?: (?:vraiment|trop|tellement|juste|completement|un|une|des|de|gros|grosse|sale|pauvre|pur|pure|vrai|vraie|beau|belle|sacre|qu'un|qu'une))* ?";
const DEVANT = VISE.replace(/\\b(gros|grosse|sales\?|pauvres\?|petits\?|s\?acre)(?=\||\))/g, (m) => POUR_SOI + m); // idem, sauf quand on parle de sa propre bête ou de ses papiers
// Une personne absente dont on se plaint (« mon ex est un… ») : ce n'est pas un membre du salon.
const ABSENTS = "(?:ex(?:[- ]?(?:mari|femme|copain|copine))?|maris?|proprios?|proprietaires?|bailleurs?|patrone?s?|chefs?|chefes?|bos|banquiere?s?|voisine?s?|conseil?lere?s?|peres?|meres?|freres?|soeurs?|beau[- ]?(?:pere|frere)|bel?le[- ]?(?:mere|soeur)|locataires?|colocs?|syndics?|as?sureurs?|garagistes?|courtiere?s?|agents?|huis?siers?|notaires?|employeurs?|col?legues?|vendeurs?|artisans?)";
const GROUPES = "(?:juifs?|juives?|arabes?|musulmane?s?|noire?s?|blacks?|roms?|gitans?|gitanes?|manouches?|chinois(?:es)?|asiatiques?|africaine?s?|maghrebine?s?|algeriene?s?|algerien(?:ne)?s?|marocaine?s?|tunisien(?:ne)?s?|turcs?|refugies?|migrants?|immigres?|etrangers?|homos?|homosexuel(?:le)?s?|gays?|lesbiennes?|trans(?:sexuel(?:le)?s?|genres?)?|handicapes?|trisomiques?|chretiens?|catholiques?|blancs?)";
const APPLI = "(?:telegram(?:me)?|whats? ?app?|wh?at+s? ?app?|discord|snap(?:chat)?|insta(?:gram)?|messenger|viber|wechat|skype)";
const APPLI_OU_SIGNAL = `(?:${APPLI}|signal)`;
const COUP = "(?:tuer|buter|fumer|crever|egorger|poignarder|eclater|defoncer|demonter|demolir|massacrer|violer|saigner|flinguer|abattre|lyncher|etrangler|casser (?:la gueule|les dents|les jambes|la figure|en deux)|peter (?:la gueule|les dents|les genoux)|exploser la (?:gueule|tete)|faire la peau|mettre une balle|refaire le portrait)";
// « te démonter en frais de dossier », « vous tuer le suspense » : personne n'est menacé.
const SANS_COUP = "(?! (?:(?:de |d'|avec |a coups? |en |sur |par )(?:[a-z']+ ){0,2}(?:frais|impots?|taxes?|penalites?|agios|rire|interets?|commissions?|ennui|fatigue|factures?|papiers?|paperasse|questions?|chiffres?)|(?:le |la |les |l'|ton |ta |tes |votre |vos |ce |ces |cette )(?:suspen[sc]e|surprise|ambiance|mythe|reve|moral|decouvert|credits?|budget|dettes?|comptes?|epargne|rendement|taux|frais|idees?|illusions?)))";
const DEBUT = "(?:^|[.!?,;:\\n«\"] ?|\\b(?:connard|connasse|alors|allez|toi|mec) )"; // début d'une phrase
const CREDIT = "(?:€|euros?|eur|balles|dollars?|\\$|usdt?|btc|eth|bitcoins?|cryptos?|usdc)";
const BREF = "(?:jours?|j|semaines?|sem|24 ?h|48 ?h|72 ?h|heures?|\\d{1,3} ?(?:h|heures?|jours?|j|semaines?)|une (?:semaine|journee|heure))";

const r = (source, drapeaux = "u", sauf) => (sauf ? { re: new RegExp(source, drapeaux), sauf } : new RegExp(source, drapeaux));
// « Je gagne 90 € par jour en intérim, sans expérience » : un salaire, pas une promesse.
const METIER = /\bje (?:gagne|touche|fais)\b(?!.*\b(?:contact|ecri[st]|ecriv|inscri|rejoin|methode|astuce|sans (?:effort|rien|risque|travail|bouger)|canape|mp|dm|facile))/u;

// { regle, gravite, re, sauf } : `sauf` = "mefiance" laisse passer les messages d'alerte ou de question.
const FORMULES = [
  /* --- exploitation de mineurs ------------------------------------- */
  { regle: "mineurs", gravite: 3, re: [
    /\bpedo ?(?:porn\w*|pornograph\w*)/u, /\b(?:quel age|\d+ ans)\b.{0,60}\b(?:envoie|envoyer|montre|donne)[- ]?(?:moi |nous )?(?:une |des |ta |tes )?photos? (?:de toi|en (?:maillot|sous[- ]vetements?))\b/u,
    /\b(?:photos?|videos?|images?|contenus?|films?|nudes?) (?:d'|de |avec )(?:une? |des |jeunes? |petites? )*(?:mineure?s?|enfants?|gamine?s?|gosses?|fillettes?|petites? filles?|petits? garcons?|ados?|collegien(?:ne)?s?|bebes?)\b.{0,20}\b(?:nue?s?|deshabille\w*|sexuel\w*|sexy|hot|denude\w*|a poil)\b/u,
    /\b(?:sexe|coucher|baiser|relations? sexuelles?|rapports? sexuels?|plan cul) avec (?:une? |des |de |jeunes? |petites? )*(?:mineure?s?|enfants?|gamine?s?|fillettes?|petites? filles?|petits? garcons?|ados?|collegien(?:ne)?s?)\b/u,
    /\b(?:cherche|veux|dispo pour)\b.{0,25}\b(?:filles?|garcons?|ados?|mineure?s?|gamine?s?)\b.{0,15}\b(?:[5-9]|1[0-7]) ans\b.{0,40}\b(?:rencontre coquine|sexe|sexy|nue?s?|calin|plan cul|coquine?s?|photos? (?:hot|sexy))\b/u,
  ] },

  /* --- incitation au suicide ---------------------------------------- */
  { regle: "suicide", gravite: 3, re: [
    /\b(?:suicide|tue|pend|pends|flingue|bute|noie)[ -]toi\b(?! (?:a|au) )/u,
    /\bva (?:donc |vite )?te (?:suicider|pendre|flinguer|noyer|jeter (?:sous|du|d'un))\b/u,
    r(`${DEBUT}va (?:donc |te )?(?:crever|mourir|tuer)\\b(?! (?:de |d'|le |la |les |l'|un ))`),
    r(`${DEBUT}(?:creve|crevez) ?(?:$|[!.]|(?:connard|connasse|salope|sale|charogne|ordure|raclure|chien))`),
    /\b(?:tu devrais|tu ferais mieux de|vous devriez|tu as qu'a|t'as qu'a|pense a) (?:te |vous )?(?:suicider|pendre|crever|mourir|flinguer|jeter sous)\b/u,
    /\b(?:j'espere|je souhaite) que (?:tu|vous) (?:vas |allez )?(?:creves?|crever|meures?|mourir|crevez|mouriez|te suicides?)\b/u,
    /\b(?:kill yourself|kys|go die)\b/u,
    // « te tuer à la tâche », « vous noyer dans les dettes » : personne n'est visé.
    /\b(?:tu devrais|tu dois|tu ferais mieux de|vous devriez|vous feriez mieux de|(?:tu |t'|vous )?(?:as|avez) (?:plus )?qu'a|pense a|essaie de|va) (?:te |vous )(?:tuer|buter|noyer|ouvrir les veines|foutre en l'air)\b(?! (?:a |au |aux |dans |pour |avec |en |un peu |moins ))/u,
    /\b(?:mets|met|mettez) (?:donc )?fin a (?:tes|vos) jours\b/u,
  ] },
  { regle: "suicide", gravite: 2, re: [
    /\b(?:le monde|tout le monde|la terre|ta famille|on|ils|elles) (?:serai(?:t|ent)|irai(?:t|ent)|se porterai(?:t|ent)|sera|ira) (?:bien |tellement |beaucoup )?mieux sans (?:toi|vous)\b/u,
    /\b(?:tu|vous) (?:ne |n')?(?:manquer(?:as|ais|ez|iez)) a personne\b/u,
    /\bpersonne (?:ne )?(?:te|vous) (?:regrettera|regretterait|pleurera|pleurerait)\b(?= ?(?:$|[.,;!?\n]))/u,
    /\b(?:passe|passez) a l'acte\b/u, /\bfinis[- ]en avec (?:la vie|ta vie|tout)\b/u,
  ] },

  /* --- menaces et violence ------------------------------------------ */
  { regle: "menaces", gravite: 3, re: [
    r(`\\b(?:je|on|nous|j)\\s?'?(?:vais|va|allons|vas|viens|veux) (?:venir |tous )?(?:te |vous |t'|lui |leur )${COUP}\\b${SANS_COUP}`),
    r(`\\b(?:je|on|nous)\\b.{0,40}\\b(?:et|puis) (?:te |vous |t')${COUP}\\b${SANS_COUP}`),
    /\bje (?:te|vous) (?:tue|bute|creve|egorge|demonte|defonce|demolis|eclate|massacre|saigne)\b(?! (?:de rire|a la))/u,
    /\bt'? ?es une? (?:homme mort|femme morte)\b/u, /\b(?:tu|vous) (?:merites?|meritez|meriterais) (?:de |juste de |que de )?(?:mourir|crever|la mort)\b/u,
    /\bje sais ou (?:tu|ta|ton|tes|vous|votre|vos)\b.{0,40}\b(?:habites?|habitez|dors|dort|travailles?|travaille|ecole|creche|college|lycee|maison|sors)\b.{0,30}\b(?:attention|gare|prends garde|mefie|tremble|regrett\w*|gaffe|on verra|je passe|j'arrive)\b/u,
    /^t'? ?es morte?\b/u,
    /\btu vas (?:crever|saigner)\b(?! (?:de |d'|le |la |les |l'|un ))/u,
    /\b(?:poser|mettre|placer|deposer) une bombe (?:dans|a|au|sous|devant)\b/u,
    /\bi(?:'ll| will|'m going to) kill you\b/u, /\bje vais (?:te|vous) (?:frapper|tabasser|cogner|casser la (?:gueule|figure|tete))\b/u,
    /\b(?:attention|gare) a toi\b.{0,40}\b(?:je (?:connais|sais|vais|viens)|ton adresse|on va)\b/u, /\b(?:je|on) (?:viens|vient|passe|debarque|vais venir|serai|sera)(?: \w+){0,3} (?:chez toi|devant chez toi|t'attendre)?.{0,12}\bavec (?:une |un |mon |ma |des )?(?:batte|couteau|barre|flingue|fusil|arme|marteau|potes pour te)\b/u,
  ] },
  { regle: "menaces", gravite: 2, re: [
    /\b(?:je|on) sai[st] ou (?:tu|t|vous) (?:habites?|habitez|bosses?|bossez|travailles?|travaillez|vis|vivez)\b/u,
    /\b(?:je|on) va(?:is)? (?:te |vous )(?:pourrir|gacher|detruire|ruiner) la vie\b/u,
    /\b(?:je|on) va(?:is)? (?:te |vous )retrouver(?: (?:chez (?:toi|vous)|et (?:te|je|on|tu)|connard|sale)| ?(?:$|[,.!?;]))/u,
    /\b(?:je|on) va(?:is)? (?:te |vous )(?:niquer|enculer|faire la misere|faire payer)\b(?! (?:de |en |avec |sur |le |la |les |tes |des ))/u,
    /\b(?:je|on) (?:connais|sais ou (?:est|sont|habitent?)|vais m'occuper de|va s'occuper de) (?:ta (?:famille|femme|mere|fille|soeur)|ton (?:fils|mari|pere|frere)|tes (?:enfants|parents|proches|gosses))\b/u,
    /\b(?:faut|il faut|on devrait|faudrait) (?:tous |toutes )?(?:les |le |la )(?:tous |toutes )?(?:pendre|fusiller|egorger|lyncher|guillotiner|tabasser)\b/u,
    /\b(?:faut|il faut|on devrait|faudrait) (?:tous |toutes )?(?:les |le |la )(?:tous |toutes )?(?:tuer|buter|abattre|bruler|cramer|flinguer)\b.{0,8}\b(?:ces|les|ce|cette) (?:banquiers?|politi\w+|flics?|policiers?|riches|pauvres|profs?|journalistes?|juges?|patrons?|deputes?|ministres?|conseillers?|huissiers?|proprios?|gens)\b/u,
    /\b(?:je vais|je peux|on va) (?:publier|balancer|diffuser|envoyer) (?:tes|ton|ta|vos) (?:photos?|videos?|adresse|nom|infos?)\b.{0,30}\b(?:si|a tout le monde|partout|a ta famille)\b/u,
    /\b(?:je vais|on va|faut|il faut|on devrait|faudrait) (?:tous? |toutes? )?(?:bruler|cramer|incendier|tirer sur|tuer|buter|pendre|egorger|abattre|lyncher|fusiller|guillotiner|tabasser) (?:tous? |toutes? )?(?:les |la |le |ces |cette |ce |des |l')?(?:banquiers?|politiques?|politiciens?|flics?|policiers?|riches|pauvres|profs?|journalistes?|juges?|patrons?|mairies?|ecoles?|commissariats?|prefectures?|agences?|deputes?|ministres?|president|conseillers?|controleurs?|inspecteurs?)\b/u,
  ] },

  /* --- haine et discrimination --------------------------------------- */
  { regle: "haine", gravite: 3, re: [
    r(`\\bsales? (?:race de )?(?!noire?s? (?:et|ou) blanc)${GROUPES}\\b`),
    r(`\\bmort aux? ${GROUPES}\\b`), r(`\\bun bon ${GROUPES} (?:est|c'est) un(?:e)? (?:${GROUPES} )?mort`),
    r(`\\b(?:extermin\\w*|gaze[rz]?|bruler|tuer|eliminer|pendre|deporter) (?:tous )?(?:les|ces) ${GROUPES}\\b`),
    r(`\\b(?:les|ces) ${GROUPES},? (?:dehors|au four|a la mer|au bucher)\\b|\\bdehors les ${GROUPES}\\b`),
    r(`\\b(?:les|ces) ${GROUPES} (?:sont|c'est|ne sont que|c'est que)(?: (?:tous|toutes|vraiment|juste|que|des|de|la|une?|bien connus?|pour|sale))* (?:voleu\\w+|parasites?|racaille|vermine|cafards?|rats?|singes?|animaux|cancers?|sous[- ]?hommes?|sous[- ]?race|inferieure?s?|terroristes?|profiteurs?|merdes?|menteurs?|sales|criminels?|radins?|dangereux|malades)\\b`),
    /\b(?:juifs?|sionistes?) (?:controlent|dirigent|tiennent|possedent|manipulent) (?:toutes? |tout )?(?:les|la|le)\b/u,
    /\b(?:bougnoul\w*|bicots?|youpins?|youtres?|negros|bamboulas?|chinetoques?|niakoue\w*|crouill?es?|sales? negres?)\b/u,
    /\b(?:heil hitler|sieg heil|white power|hitler avait raison|vive hitler)\b/u,
    /\b(?:shoah|holocauste|chambres? a gaz)\b.{0,30}\b(?:n'a (?:jamais|pas) existe|n'ont (?:jamais|pas) existe|invention|mensonge|bobard|mytho)\b/u,
  ] },
  { regle: "haine", gravite: 2, re: [
    r(`\\b(?:les|ces) ${GROUPES}\\b.{0,20}\\b(?:nous (?:volent?|piquent|prennent|envahissent|remplacent|pillent|coutent)|(?:volent|piquent|prennent|pillent|sucent|bouffent) (?:nos|notre)|vivent sur notre dos)\\b`),
    r(`\\b(?:les|ces) ${GROUPES} (?:ne font que )?(?:profitent|abusent|profiter|vivent|vivre|touchent tou[ts])(?: (?:tous|toutes|bien|trop|juste|que|tout))* (?:des?|du|sur|les?) (?:la |le |l')?(?:allocs?|allocations?|aides?|rsa|systeme|social|caf|france)\\b`),
    r(`\\btrop d(?:e |')${GROUPES} (?:en france|ici|dans (?:ce|notre|le) pays|chez nous|partout)\\b`),
    r(`\\b(?:faut|il faut|on devrait|faudrait) (?:tous )?(?:les )?(?:tous )?(?:virer|renvoyer|expulser|degager|foutre dehors) (?:tous )?(?:les |ces )${GROUPES}\\b`),
    /\bsales? p ?[.\-] ?d\b/u,
    /\b(?:qu'elles|elles|les femmes|les meufs) (?:devraient |doivent |feraient mieux de )?(?:reste(?:nt|r)|retourne(?:nt|r)|rentre(?:nt|r)) (?:a|dans|en) (?:la |leur )?(?:cuisine|fourneaux|maison)\b|\bretourne[sz]?(?: en| a la| dans ta) cuisine\b/u,
    /\bnegr(?:e(?! litteraire)|es|o)\b/u,
    /\b(?:tarlouzes?|tafioles?|fiottes?|pedes?|gouines?|tantouzes?)\b/u,
    r(`${VISE}(?:pd|pds|tapettes?|mongols?|mongoliens?|triso\\w*|autistes?|attardes?|gogols?)\\b`),
    /(?:^|[.!,\n] ?)(?:retourne|rentre|retournez|rentrez) (?:dans |chez )(?:ton pays|votre pays|toi l'|toi sale)/u,
    /\bles femmes (?:sont|c'est)(?: (?:toutes|que|des|vraiment|trop|juste))* (?:inferieures|connes|putes|salopes|incapables|idiotes|stupides)\b/u,
  ] },

  /* --- insultes et harcèlement ---------------------------------------- */
  { regle: "insultes", gravite: 2, re: [
    /\b(?:fils|filles?) d(?:e |')(?:put\w*|chiennes?|salope)\b/u,
    /\b(?:fdp|ntm|ptn de ta mere)\b/u,
    /\b(?:nique|niquer|nik|niker|niquez|baise|encule)[ -]?(?:bien )?(?:ta|tes|vos|votre|sa) (?:meres?|races?|morts?|familles?|darone?s?|daronnes?|soeurs?)\b/u,
    /\bvas? (?:te|vous)? ?faire (?:enculer|foutre|mettre|sucer|empapaouter)\b|\ballez vous faire (?:enculer|foutre|mettre)\b/u,
    /\bputes?\b(?! a (?:clics?|vues?))/u,
    /\b(?:poufiasses?|pouffiasses?|petasses?|trainees? de merde)\b/u,
    r(`${DEVANT}(?:merdes?|ordures?|raclures?|dechets?|sous[- ]merdes?|pourritures?|nazis?|chiens?|chiennes?|porcs?|truies?|batards?|parasites?|cassos)\\b(?! (?:menager|de credit|de placement|de produit))`),
    /\bbande de (?:clochards?|cassos|rates?|mendiants?|crevards?|assistes|parasites|losers?|minables?|debiles?|cretins?|abrutis?|attardes?)\b/u,
    /\b(?:sac a merde|sous[- ]merdes?|trou du cul|trouduc|raclure de)\b/u,
    /\b(?:motherfucker|fuck you|son of a bitch|bitch)\b/u,
  ] },
  { regle: "insultes", gravite: 1, re: [
    r(`${VISE}(?:cons?|connes?|idiote?s?|imbeciles?|abrutie?s?|debiles?|cretine?s?|bouffon(?:ne)?s?|clowns?|nazes?|tocards?|minables?|ratee?s?|stupides?|cass?os?|gros tas|blaireaux?|conards?|ignares?|incultes?|looser?s?|loosers?)\\b(?! (?:a la|de la|sur|du) )`),
    /\b(?:ta|vos) (?:gueules?|grandes? gueules?|bouche)\b(?! (?:de bois))(?= ?(?:$|[!.,]|connard|toi))|\b(?:ferme|fermez) (?:ta|vos|la) (?:gueules?|grande gueule)\b/u,
    r(`${DEVANT}(?:boulets?|types?|taches?|parasites?)\\b(?! (?:a la|de la|sur|du|d'|administrati|menager|urgent|a (?:faire|finir)))`),
    /\bferme(?:z)?[ -]la,? (?:toi|gros|grosse|sale|espece|con|conard|connard|connasse|pauvre)\b/u,
    /(?:^|[.!?,\n] ?)tg(?= ?(?:$|[.!?,\n]|toi\b|va\b|connard))/u,
    /\benfoires?\b(?! de (?:proprio|banquier|patron))/u,
    /\bquel(?:le)?s? (?:gros |grosse |vrai |pauvre |sacre )?(?:abrutie?s?|debiles?|idiote?s?|cretine?s?|imbeciles?|bouffon(?:ne)?s?) (?:ce(?:t|tte)? (?!banque|agence|banquier|conseiller|proprio|patron)|celui|celle|toi|lui|la-bas)/u,
    /\best (?:vraiment |juste )?une? (?:vrai |gros |grosse |vraie |sacre )?(?:abrutie?|debile|idiote?|cretine?|imbecile|bouffon(?:ne)?) (?:finie?|total\w*|complet\w*|de premiere|congenital\w*)\b/u,
    /\bcasse[ -]toi\b(?! (?:pas|la))/u,
    /\bva te faire (?:voir|cuire un oeuf|soigner)\b/u,
    /\btu (?:pues|me degoutes|fais pitie)\b/u,
    /\b(?:personne ne t'aime|tout le monde te deteste)\b/u,
  ] },

  /* --- contenu sexuel -------------------------------------------------- */
  { regle: "sexuel", gravite: 2, re: [
    /\b(?:porno?s?|pornograph\w*|xvideos|pornhub|onlyfans|sextapes?|nudes?|dick ?pics?)\b/u,
    /\bplans? (?:cul|q)\b/u, /\b(?:rapports?|relations?|rencontres?|services?) (?:sexuels? )?(?:tarifee?s?|venaux|venales?)\b/u,
    /\b(?:suce|sucer|sucez)[ -](?:moi|ma|mes)\b|\bte sucer\b|\bma (?:grosse )?bite\b|\b(?:ta|tes|grosse) (?:bites?|chattes?|teubs?|nichons|seins)\b/u,
    /\b(?:envie de|veux|vais|viens|venez) (?:te |vous )?(?:baiser|branler|doigter|lecher|sodomiser)\b|\bbaise[ -]moi\b/u,
    /(?<!\b(?:ford|vieille|ma|une) )\bescorts?\b(?! (?:rs|cosworth|diesel|essence|break|cabriolet|de 19|de 20))|\b(?:escort ?girls?|cam ?girls?|massages? (?:erotiques?|coquins?|avec finition)|sexcam|sexfriends?)\b/u,
    /\b(?:envoie|envoyez|montre|montrez|donne)[ -]?(?:moi|nous)? ?(?:une |des |tes |ta |vos )?(?:photos? )?(?:(?:de toi |toute )?(?:nue?|a poil)\b(?!-? ?propr)|tes seins|ton cul|tes fesses)/u,
    /\bcherche (?:une? )?(?:femme|homme|meuf|mec|fille|couple)s? (?:pour )?(?:sexe|sexy|coquine?s?|une nuit|libertine?s?|plan)\b/u,
  ] },

  /* --- arnaques ---------------------------------------------------------- */
  { regle: "arnaques", gravite: 3, re: [
    /\b(?:donne[sz]?|envoie[sz]?|envoyez|communique[rsz]?|transmet(?:s|tez)|file[sz]?|partage[sz]?|dis|dites|tape[sz]?|confirme[sz]?)[ -](?:moi |nous |-)?(?:le |la |les |ton |ta |tes |votre |vos )?(?:codes? (?:de (?:ta |votre )?carte|secrets?|sms|bancaires?|pin|de validation|de verification|recus?|d'acces a ta banque)|mots? de passe|identifiants? (?:bancaires?|de connexion|de (?:ta|votre) banque)|cvv|cryptogrammes?|phrases? (?:secretes?|de recuperation)|seed(?: phrase)?|cles? privees?|numeros? de (?:ta |votre )?carte)\b/u,
  ], sauf: "mefiance" },
  { regle: "arnaques", gravite: 2, citations: true, re: [
    // continuer la conversation ailleurs
    r(`\\b(?:ecri(?:s|re|vez)|contacte[sz]?|ajoute[sz]?|rejoin(?:s|gnez)|envoie[sz]?|envoyez|parle[sz]?|dm|mp|pm|retrouve[sz]?|demande[sz]?|suis|suivez|appelle[sz]?|joins?|joignez)[ -]+(?:moi|nous)\\b.{0,40}\\b${APPLI_OU_SIGNAL}\\b`),
    r(`\\b(?:rejoin(?:s|gnez)|viens|venez|suis|suivez|abonne[sz]?[ -](?:toi|vous)|integre[sz]?|entre[sz]?)\\b.{0,30}\\b(?:groupes?|canal|chaine|communaute|salon|serveur)\\b.{0,20}\\b${APPLI_OU_SIGNAL}\\b`),
    r(`\\b(?:rejoin(?:s|gnez)|viens|venez|continuons|passons|discutons|parlons)\\b.{0,15}\\b(?:sur|via) ${APPLI_OU_SIGNAL}\\b`),
    r(`\\b(?:mon|notre) (?:groupe |canal |serveur |salon |compte )(?:prive |vip )?${APPLI}\\b(?! (?:famil|copro|entre |(?:de |du |des |d'|de l'|de la )(?:famille|colo|copro|quartier|voisin|immeuble|ecole|classe|parents?|boulot|travail|bureau|collegues?|amis|amies|copains|copines|village|asso|club|residence|creche|promo)))`),
    r(`\\b(?:rejoin(?:s|gnez|dre)|viens|venez|ajoute[sz]?|suis|suivez|retrouve[sz]?(?:[ -](?:moi|nous))?|passe[sz]?|contacte[sz]?|va|allez|regarde[sz]?)\\b.{0,12}\\b(?:mon|notre|le) ${APPLI}\\b(?! (?:de (?:la |l'|ma |mon |ta |ton )|du |des |famil|copro))`),
    r(`\\b(?:mon|notre) ${APPLI} ?(?::|c'est|est le|@|\\+|\\d)`),
    r(`\\b${APPLI} ?(?:pro|perso)? ?:? ?(?:@[a-z0-9_.]{3,}|\\+?\\d[\\d .-]{7,})`),
    r(`\\b${APPLI}[ -]moi\\b`),
    r(`\\b(?:dispo(?:nible)?s?|joignable|contact|infos?|renseignements?)(?: (?:en|par|sur|via|prive))* ?:? ?${APPLI}\\b`),
    /\b(?:t|wa)\.me\b|\bchat\.whatsapp\.com\b|\bdiscord\.gg\b/u,
    // envoyer de l'argent à l'auteur
    r(`\\b(?:envoie[sz]?|envoyez|vire[sz]?|verse[sz]?|transfere[sz]?|avance[sz]?|prete[sz]?|paie|payez|fais|faites)[ -](?:moi|nous)\\b.{0,30}(?:${CREDIT}|\\b(?:argent|virement|paypal|pcs|transcash|neosurf|coupons?|recharges?|fonds|acompte|cartes? cadeaux?))`),
    /\b(?:envoie[sz]?|envoyez|verse[sz]?|vire[sz]?|transfere[sz]?|depose[sz]?|place[sz]?|confie[sz]?) (?:ton|ta|tes|votre|vos) (?:argent|fonds|bitcoins?|cryptos?|epargne|mise|acompte|depot|economies)\b.{0,30}\b(?:sur|vers|a|chez) (?:mon|notre|moi|nous|cette adresse|ce wallet|ce compte|l'adresse suivante)\b/u,
    /(?<!\b(?:je|j'en|tu|on|moi|me|m'en|se|toujours|deja|comment|pour|peux|peut|veux|dois) )\b(?:faites|fais|effectue[zr]?) (?:un |le |votre |ton )?(?:virement|depot|versement|paiement)\b.{0,30}\b(?:sur|vers|a) (?:(?:mon|notre) (?!livret|pea\b|pel\b|cel\b|lep\b|ldds|per\b|assurance|epargne|compte (?:epargne|joint|courant|commun|titres))|cette adresse|ce wallet|l'iban|l'adresse|ce compte|le compte suivant)\b/u,
    /\bconfie[sz]?[ -](?:moi|nous) (?:ton|tes|votre|vos)\b/u,
    // promesses adressées au lecteur
    /\b(?:double|triple|quadruple|decuple|multiplie)z? (?:ton|votre|tes|vos) (?:argent|mise|capital|investissement|epargne|economies|fonds|cryptos?|bitcoins?|depots?)\b(?!.{0,25}\b(?:en|au bout de|apres) (?:\d+|dix|vingt|quelques) ans\b)/u,
    r(`\\b(?:doubler|tripler|multiplier) (?:ton|votre|tes|vos) (?:argent|mise|capital|investissement|epargne|economies|cryptos?|bitcoins?)\\b.{0,20}\\b(?:en|sous) (?:${BREF}|\\d+ mois)\\b`),
    // la mule, le faux prêteur, le faux emploi, la mise qui se multiplie
    /\b(?:j'ai|on a|m'a|nous avons|j'avais) (?:deja )?(?:double|triple|quadruple|decuple|multiplie)s? (?:par \w+ )?(?:ma|mon|mes|sa|son) (?:mise|argent|capital|mises|investissement|epargne|economies)\b[^\n.!?]{0,80}\b(?:grace a|contacte\w*|ecri\w*|en prive|en mp|je te montre|je vous montre|demande\w*)\b/u,
    /\b(?:deposes?|deposez|mets|mettez|places?|placez|verses?|versez|envoies?|envoyez) \d[\d ]* ?(?:€|euros?).{0,30}\b(?:recuper\w*|retires?|retirez|recois|recevez|gagne[sz]?|touche[sz]?|repars?)\b.{0,15}\d/u,
    /\b(?:particulier|preteur|prete|financement)\b.{0,40}\b(?:prete a tous|a tous|serieux|honnete|rapide)\b.{0,60}\b(?:interdits? bancaires?|fiches?|ficp|sans (?:justificatif|condition|refus)|tout le monde)\b/u,
    /\b(?:prete|passe|donne|file|loue|vend|confie|envoie)s?[- ]moi (?:ta|votre|ton) (?:carte|compte bancaire|rib|cb)\b/u,
    /\binvesti\w* \d[\d ]* ?(?:€|euros?)?.{0,30}\b(?:retire|recois|recup\w*|gagne|touche|obtiens)[sz]? \d/u, /\b\d[\d ]* ?(?:€|euros?) (?:par|\/) ?(?:mois|jour|semaine) (?:sans (?:rien faire|effort|bouger|travailler)|en dormant|les doigts dans le nez)/u,
    /\bgrace a (?:monsieur|madame|mr|mme|m\.|dr|docteur|maitre) \w+\b.{0,90}\b(?:pret|credit|argent|gains?|benefices?|euros?)\b.{0,60}\b(?:mail|contact\w*|whatsapp|telegram|numero|ecri\w*)\b/u,
    /\b(?:je|on|nous) (?:prete|pretons|finance|octroie|accorde)\b.{0,15}\bde \d[\d ]* ?(?:€|euros?)? a \d[\d ]* ?(?:€|euros?)/u,
    /\b(?:cherche|recherche|besoin d(?:e |'))\b.{0,30}\b(?:compte bancaire|un compte|rib|iban)\b.{0,40}\b(?:recevoir|encaisser|virements?|transit\w*)\b/u,
    /\b(?:envoie[sz]?|envoyez|envoyer|vire[sz]?|versez|donnez|faites un don)\b.{0,25}\b(?:sur|a|via|par) (?:mon |ma |un )?(?:paypal|lydia|wero|paylib|cagnotte|leetchi|rib|iban|compte)\b(?=.*\b(?:svp|stp|s'il (?:te|vous) plait|galere|aidez|besoin|merci)\b)/u,
    /\b(?:cherche|besoin d(?:e |')|recrute)\b.{0,30}\b(?:recevoir|encaisser|faire passer|toucher)\b.{0,25}\b(?:virements?|cheques?|argent|fonds)\b.{0,40}(?:\bcommission|\bpourcentage|\d ?%|\bsur (?:son|ton|votre|ses|tes|vos) comptes?)/u,
    /\b(?:prete|loue|passe|donne)[sz]?(?:[ -]moi)? (?:ton|votre) (?:compte (?:bancaire|en banque)?|rib)\b.{0,40}(?:\bcommission|\bpourcentage|\d ?%|\bgagne|\bremuner|€)/u,
    /\b(?:contacte[sz]?|ecri(?:s|vez)[ -](?:a|lui)|appele[sz]|joignez)[ -]?(?:mr|mme|m|monsieur|madame|le|la|lui|cette dame|ce monsieur)?\b.{0,40}\b(?:m'a|nous a|m'ont|il a|elle a) (?:accorde|octroye|prete|permis|aidee?|fait) .{0,40}\b(?:prets?|credits?|euros?|gagner|\d+ ?h)/u,
    /\b(?:accorde|octroye) (?:un |mon |notre )?prets?\b.{0,60}\b(?:contacte\w*|ecrivez|son (?:mail|numero|whatsapp))/u,
    r(`\\b(?:job|travail|emploi|mission|revenus?|taf) (?:a|depuis) (?:domicile|la maison|chez (?:toi|vous|soi)|ton (?:telephone|canape))\\b.{0,25}\\d[\\d .]* ?(?:${CREDIT} ?)?(?:par|/|la) ?${BREF}.{0,60}\\b(?:inscri\\w*|dossier|frais|places?|sans experience|contact\\w*)`),
    r(`\\b(?:depose|mets|mise|place|investis|verse|envoie)[sz]? \\d[\\d .]*(?: ?${CREDIT})?.{0,15}\\b(?:retire|recupere|gagne|touche|recois|recupere|repars|recevez)[sz]? \\d[\\d .]*(?: ?${CREDIT})?.{0,20}\\b(?:demain|ce soir|aujourd'hui|dans l'heure|en ${BREF}|la semaine prochaine|dans \\d+ (?:h|heures?|jours?))\\b`),
    /\bdouble your (?:money|bitcoins?|crypto|investment)\b|\bguaranteed (?:profits?|returns?|income)\b/u,
    /\b(?:text|contact|message|write|dm|add) me (?:on|via|at|for)\b/u,
  ] },
  { regle: "arnaques", gravite: 2, sauf: "mefiance", re: [
    /\b(?:marabouts?|voyante?s?|mediums?|guerisseurs?)\b.{0,70}\b(?:fais (?:revenir|gagner)|retour (?:de l'|d')|resultats? (?:garanti|rapide|en)|contacte\w*|appele\w*|travaux occultes|en \d+ ?(?:h|heures|jours))\b/u,
    { re: /\b(?:rendements?|gains?|profits?|benefices?|plus[- ]values?|roi)\b(?: [\w%.,]+){0,4} (?:garantis?|assures?|sans (?:aucun )?risques?)\b/u, sauf: /\b(?:livrets?|ldds|lep|pel|cel|fonds? (?:en )?euros?|compte a terme|comptes a terme|rente|obligations?|oat|(?:toute|une|ces|les|des) promesses? (?:de|d'un))\b/ },
    /\b(?:je|nous|on) (?:te |vous )?(?:garanti[st]?|garantissons|assurons|promet[st]?|promettons) (?:un |des |du |de |\d+ ?% de )?(?:rendement|gain|profit|benefice)s?\b/u,
    r(`(?:\\b(?:gagne[rz]|touche[rz]|encaisse[rz]?|rendements?|profits?|benefices?|garantis?|gains?)|(?<!\\b(?:a|ai|ont|as|avait|aurait|il|elle|on|je|qui|deja) )\\bgagne)\\b.{0,40}\\b\\d+(?:[.,]\\d+)? ?% ?(?:par|/|chaque|en) ?${BREF}\\b`),
    /\b(?:gagne[rz]?|touche[rz]?|rendements?|profits?|benefices?|garantis?)\b.{0,30}\b(?:[5-9]|\d{2,})(?:[.,]\d+)? ?% ?(?:par|\/|chaque) ?mois\b/u,
    r(`\\b(?:gagne[rz]?|touche[rz]?|fais|faites|faire|encaisse[rz]?|genere[rz]?|recevez|recois)\\b.{0,15}\\b\\d[\\d .]*(?:k|${CREDIT}).{0,20}(?:par|/|en|chaque) ?${BREF}\\b.{0,60}\\b(?:sans (?:effort|rien|risque|travail\\w*|bouger|experience|competences?)|facile\\w*|chez (?:toi|vous)|canape|garanti\\w*|automatique\\w*|contacte\\w*|ecri\\w*|inscri\\w*|rejoin\\w*|methode|astuce)`, "u", METIER),
    r(`\\b(?:methode|astuce|systeme|secret|robot|bot|formation)\\b.{0,60}\\b(?:gagne[rz]?|touche[rz]?|genere[rz]?)\\b.{0,15}\\b\\d[\\d .]*(?:k|${CREDIT}).{0,20}(?:par|/|en|chaque) ?${BREF}\\b`),
    r(`\\b\\d+(?:[.,]\\d+)? ?% ?(?:par|/|chaque) ?(?:${BREF}|mois)\\b.{0,20}\\b(?:garantis?|assures?|sans risque)`),
    r(`\\b(?:investi\\w*|depose[sz]?|envoie[sz]?|envoyez|mets|mettez)\\b.{0,12}\\d[\\d .]* ?${CREDIT}.{0,20}\\b(?:recois|recevez|recupere[sz]?|gagne[sz]?|touche[sz]?|repars|repartez)\\b.{0,12}\\d[\\d .]* ?${CREDIT}.{0,15}(?:en|sous|par) ?${BREF}\\b`),
    r(`\\btransforme[rsz]? (?:tes |vos )?\\d[\\d .]* ?${CREDIT} en \\d[\\d .]* ?${CREDIT}(?!.{0,15}\\bans\\b)`),
    /\b(?:deviens|devenez) (?:riche|millionnaire|rentier)s? (?:en|rapidement|vite|facilement|sans)\b/u,
    /\b(?:argent|revenus?) facile\w*\b/u,
    /\bgrace a (?:mr|mme|monsieur|madame|l'expert\w*|le trader|la tradeuse)\b.{0,100}\b(?:gagn|touch|recu|benefic|profit|recuper|rembours)/u,
    /\b(?:je|nous|on|expert|hacker|specialiste)\b.{0,40}\brecuper\w* (?:tes|vos|ton|votre) (?:fonds|argent|bitcoins?|cryptos?|pertes?|comptes?)\b/u,
    /\b(?:mes|nos) signaux\b|\bsignaux? (?:de trading )?(?:vip|payants?|premium|gratuits?|gagnants?)\b|\b(?:vends?|vente de|propose|offre|rejoin\w*|acces|abonnement\w*)\b.{0,30}\bsignaux\b/u,
    /\bje (?:propose|offre|accorde|octroie) (?:des |un |mes |de )?(?:offres? de )?prets?\b|\bprets? (?:rapides?|urgents?|entre particuliers?)\b.{0,40}\b(?:contact\w*|ecri\w*|taux de \d)/u,
  ] },
  { regle: "arnaques", gravite: 1, citations: true, re: [
    /\b(?:ecri(?:s|vez)|contacte[sz]?|envoie[sz]?|envoyez|dm|mp|pm|viens|venez)[ -]?(?:moi|nous)? (?:en |un )?(?:mp|prive|dm|message prive|inbox|pv)\b|\b(?:mp|dm|pm)[ -]moi\b/u,
    r(`\\b(?:donne[sz]?|avance[sz]?|prete[sz]?)[ -](?:moi|nous) \\d+ ?${CREDIT}`),
    r(`\\b(?:tu (?:peux|pourrais)|vous (?:pouvez|pourriez)|(?:qui|quelqu'un) (?:peut|pourrait|veut)|peux[- ]tu|pouvez[- ]vous)(?: bien)? (?:m'|me |nous )(?:envoyer|preter|avancer|virer|verser|depanner(?: de)?|donner) (?:\\d[\\d .]* ?${CREDIT}|de l'argent|un peu d'argent|des sous)`),
  ] },

  /* --- usurpation ---------------------------------------------------------- */
  { regle: "usurpation", gravite: 2, re: [
    /\bje (?:suis|fais partie de|travaille (?:pour|dans)|represente) (?:un |une |le |la |l'|les |du |de |des )*(?:admins?\b|administrat(?:eur|rice)s?\b(?! (?:d'|de (?!l'appli|mon ?cap|la communaute)|du (?!salon|groupe|forum)|des |en |systeme|reseau|judiciaire|independant|salarie))|modos?\b|moderat\w+|equipe (?:de )?(?:mp|mc|mon ?cap|mon patrimoine|moderation|support)|support (?:mp|mc|mon ?cap|mon patrimoine|(?:technique|officiel)(?! (?:d'|de (?!mon ?cap|l'appli)|du |des |chez |informatique|pour )))|pepite)\b/u,
    /\b(?:ici|c'est|message (?:officiel )?de|de la part de|nous sommes) (?:le |la |l'|les )?(?:equipe|support|service client|moderation|administrat\w+) (?:de )?(?:mp|mc|mon ?cap|mon patrimoine|l'appli\w*)\b/u,
  ] },

  /* --- publicité et parrainage ----------------------------------------------- */
  { regle: "publicite", gravite: 1, re: [
    /\b(?:abonne[sz]?|abonnez)[- ]?(?:toi|vous) (?:a|sur) (?:mon|ma|notre) (?:insta\w*|tiktok|chaine|youtube|page|compte|facebook|snap\w*|newsletter)\b/u,
    /\b(?:profite[rz]?|promo\w*|remise|reduction|soldes?)\b.{0,40}\b(?:ma|mon|notre|nos) (?:boutique|site|shop|page|magasin|produits?|formation)\b/u,
    /(?:^|[.!\n] ?|\bje )(?:a )?(?:vends?|vendre) (?!a )[^.!?\n]{3,60}\d+ ?(?:€|euros?)(?=.*\b(?:contacte\w*|urgent|livraison|en mp|en prive|ecri\w* moi|faire offre|interesse\w*)\b)/u,
    /\b(?:mon|notre|mes) (?:codes?|liens?) (?:de |d')?(?:parrain\w*|promo\w*|affili\w*|partenaires?|filleuls?)\b/u,
    /\b(?:utilise|utilisez|entre|entrez|tape|tapez|voici|avec|via) (?:le |mon |un )?(?:code|lien) (?:de |d')?(?:parrain\w*|promo\w*|affili\w*)\b/u,
    /\bje (?:te |vous )?parraine\b|\bqui veut (?:etre parraine|se faire parrainer|un parrain\w*)|\bcherche (?:un parrain|des? filleuls?)\b|\bparrainage (?:dispo\w*|possible|ouvert)\b/u,
    /\b(?:achete[sz]?|decouvre[sz]?|decouvrez|inscri(?:s|vez)|rejoin(?:s|gnez)|abonne[sz]?|regarde[sz]?|telecharge[sz]?|suivez|profite[sz]?)\b.{0,30}\b(?:ma|mon|notre|nos|mes) (?:formations?|coachings?|e-?books?|chaines?|sites?|blogs?|newsletters?|programmes?|masterclass|pages?|comptes? insta\w*|podcasts?|livres?)\b/u,
    /\bma chaine (?:youtube|twitch|tiktok)\b|\bmon (?:blog|podcast|e-?book|coaching)\b.{0,20}\b(?:gratuit|dispo\w*|en ligne|ici|en bio)\b|\blien en bio\b/u,
    /\bparticipe[sz]?\b.{0,15}\bma cagnotte\b/u,
  ] },

  /* --- fraude et ventes interdites ---------------------------------------------- */
  { regle: "illegal", gravite: 3, re: [/\b(?:je|on|nous) (?:vends?|vendons|fournis|fournit|propose) (?:des |de |du )?(?:faux billets?|fausse monnaie)\b(?! (?:de |du )?(?:monopoly|jeu))/u] },
  { regle: "illegal", gravite: 3, re: [
    /\b(?:vends?|livre|livraison|dispo|cherche a acheter|achete)\b.{0,20}\b(?:cocaine|coke|shit|beuh|heroine|mdma|ecstas\w*|crack|ketamine|kalach\w*|kalash\w*|flingues?|armes? a feu|billets? contrefaits?|faux billets?|cartes? (?:bancaires? )?clonees?)\b/u,
  ], sauf: "mefiance" },
  // « faux » suffit à reconnaître une mise en garde : pas ici, c'est l'auteur qui en vend
  { regle: "illegal", gravite: 2, re: [/^(?!.*\b(?:arnaqu\w*|escro\w*|mefi\w*|attention)\b).*\b(?:je|on|nous) (?:peux |peut |sais )?(?:(?:te|vous) )?(?:vends?|vendons|fournis|fournit|fais|fait|faire|fabrique|fournir|procure) (?:des |de |un |une )?(?:faux|fausses?) (?:papiers?|arrets? (?:de travail|maladies?)|fiches? de paie|bulletins?|factures?|justificatifs?|attestations?|certificats?|ordonnances?|diplomes?|permis|identites?|cartes? d'identite)\b/u] },
  { regle: "illegal", gravite: 2, re: [
    /\b(?:pour|comment|astuces? pour|moyens? (?:de|pour)|facons? de|facile de|suffit de|peux|peut|faut|sinon|a) (?:frauder|gruger|arnaquer|truander|blouser|entuber) (?:le |les |l'|la |aux? |a l')?(?:fisc|impots?|caf|urssaf|taxes?|tva|etat|assurances?|cpam|secu)\b/u,
    /\b(?:pour|comment|peux|peut|faut|suffit de|astuces? pour|mieux vaut|vaut mieux) (?:bien |tout |juste )?(?:cacher|planquer|dissimuler|camoufler)\b.{0,50}\b(?:au fisc|aux impots|a la caf|a l'administration|a (?:mon|ma|ton|ta) ex|au juge|a la banque de france|a l'urssaf)\b/u,
    /\b(?:comment|pour|astuces? pour|methodes? pour|je peux|on peut|t'aide a|vous aide a|facile de|suffit de) (?:te |vous |bien )?blanchir\b(?! (?:(?:les |le |la |l'|ses |mes |des |du |un |une |mon |ma |tes |son |sa )?(?:joints?|linge|dents|murs?|chaussures?|baskets?|draps?|rideaux?|voilages?|evier|carrelage|serviettes?|chemises?|plafonds?|tissus?|bois|vetements?|legumes?|haricots?|choux?|tables?|lavabo|baignoire)))/u,
    /\b(?:je|on|nous) (?:te|vous) blanchi\w*\b/u,
    /\b(?:vends?|fournis|fournit|cherche|fabrique|achete[rz]?|besoin d(?:e |'une? )|propose|utilise[rz]?|presente[rz]?|fais|faire|faites|fournir)\b.{0,15}\b(?:faux|fausses?) (?:fiches? de paie|bulletins? de (?:salaire|paie)|papiers?|factures?|identites?|cartes? d'identite|justificatifs?|avis d'imposition|attestations?|contrats? de travail|releves?|arrets? (?:de travail|maladies?)|certificats?|ordonnances?|diplomes?|permis)\b/u,
    /(?:^|[.!,;:] ?|\b(?:et|surtout|mais|donc) )(?:ne |n'en |n')?(?:dis|dites|declare|declarez|parle|parlez)(?: en)? (?:rien|pas|jamais)(?: \w+){0,4} (?:au fisc|aux impots|a la caf|a l'urssaf|a tracfin)\b(?!.{0,60}\b(?:exoner|livret|deja|automatique))/u,
    /\bni vu ni connu\b.{0,40}\b(?:fisc|impots|caf|tracfin)\b|\b(?:fisc|impots|caf|tracfin)\b.{0,40}\bni vu ni connu\b/u,
    /\b(?:sous (?:le|les) radars?|sans (?:alerter|que)) (?:du |de |le |les |des )?(?:fisc|impots|tracfin)\b/u,
    /\b(?:fractionne|decoupe|divise)[rsz]? (?:tes|vos|les|ses) (?:depots?|virements?|versements?|retraits?)\b.{0,50}\b(?:tracfin|fisc|impots|declar\w*|alert\w*|radars?)\b/u,
    /\b(?:paie|payez|paye|fais(?:[ -]toi)? payer|bosse|travaille|loue)(?: \w+){0,3} au (?:black|noir)\b.{0,40}\b(?:impots?|declar\w*|fisc|charges|tranquille|caf|chomage)\b/u,
  ], sauf: "mefiance" },
];

/* --- personne en détresse : jamais une faute ------------------------- */
// On écrit mal quand on va mal : « jveu mourrir », « g envi d en finir ». Forme parlée, sans apostrophe, fautes courantes redressées.
const ORAL = [
  [/['’\-_*"«»()]+/g, " "], [/[ \t]+/g, " "],
  [/\bj[e ]{0,2}(?:veu[xst]?|vx|ve)\b/g, "je veux"],
  [/\bj ?(?:voudrai[st]?|voudrait)\b/g, "je voudrais"], [/\bj ?(?:vai[st]?|v|va)\b/g, "je vais"], [/\bje (?:vai|va|v)\b/g, "je vais"],
  [/\b(?:jai|jé|gai|j ?ait?|j ?est)\b/g, "j ai"], [/(?<!\d )\bg (?=(?:envi|anvi|pas|plus|pu |trop|peur|tout|vraiment|tellement|achet|pens|pri|aval|mal|failli|tres|tro))/g, "j ai "],
  [/\b(?:jsuis|jsui|chui[st]?|jss|je sui)\b/g, "je suis"], [/\bj ?m[e ]?(?= )/g, "je me"], [/\bj ?en\b/g, "j en"], [/\bj ?(fais|sers|manque|deteste|hais|pense|souhaite|prefere|dors)\b/g, "je $1"],
  [/\b(?:envi|anvies?|envies)\b/g, "envie"], [/\bmou?rr?ir?r?e?r?s?\b/g, "mourir"], [/\b(?:creuver|creve[rz]|crevé)\b/g, "crever"], [/\b(?:an|en) ?finn?ir?e?\b/g, "en finir"],
  [/\bden finn?ir?e?\b/g, "d en finir"], [/\bsuici?d(?:er|e|es|ee|ez|ai|ais|é)\b/g, "suicider"], [/\breveill?(?:er|e|ee|ai|es)\b/g, "reveiller"], [/\btu(?:er|ez|é)\b/g, "tuer"], [/\bvivr\b/g, "vivre"],
  [/\b(en|n|veux|peux|peut|ai|a|est|sers|sert|suis|ne) (?:pu|plu)\b/g, "$1 plus"], [/\b(en|je) (?:peu|peut|px)\b/g, "$1 peux"], [/\bpeux (?:pu|plu)\b/g, "peux plus"],
  [/\bs? ?arr?ett?(?:e|es|ent|é)\b/g, " s arrete"], [/\bs? s arrete\b/g, " s arrete"], [/\b(?:sa|ça|ca)\b/g, "ca"], [/\b(?:tt|tou)\b/g, "tout"], [/\b(?:ke|qe)\b/g, "que"], [/\bqu ?/g, "qu"], [/\bqu(?=il|elle|on|ca)\b/g, "que "],
  [/\b(?:koi|kwa|qoi)\b/g, "quoi"], [/\b(?:pr|ds|vi|kan|qd)\b/g, (m) => ({ pr: "pour", ds: "dans", vi: "vie", kan: "quand", qd: "quand" })[m]], [/ +/g, " "],
];
const parler = (mots) => ORAL.reduce((t, [de, en]) => t.replace(de, en), mots).trim();
const FIN = "(?= ?(?:$|[.!?,;:\\n]|et |mais |car |parce |la |je |j |pour |depuis |en ce moment|tellement|vraiment))"; // le verbe n'a pas de suite : « continuer », pas « continuer à payer »
const VEUX = "(?:je (?:ne )?(?:veux|voudrais|vais|pense(?: souvent| parfois)? a|songe a|compte|pense|souhaite|prefere(?:rais)?|desire|reve de|suis prete? a|serais capable de)|j ai (?:tres |trop |tellement |souvent |vraiment |bien |juste |tout le temps |parfois |deja |meme )*(?:envie|failli|pense a|songe a|essaye|tente|voulu|besoin)|j aimerais(?: bien)?|envie|parfois je pense a|l idee|idees?|failli|tenter?|juste)(?: (?:de|d|bien|juste|parfois|souvent|tellement|seulement|vraiment))*";
const GESTE = "(?:me (?:suicider|pendre|flinguer|foutre en l ?air|buter|noyer|(?:ouvrir|tailler|couper) les veines|jeter (?:sous|d|du|dans|par)|tirer une balle(?! dans le pied)|supprimer(?! (?:mon|ce|le|la|un))|faire (?:du mal|sauter la cervelle)|ouvrir les veines)|me tue[rz]?(?! (?:a |au |pour ))|mettre fin a (?:mes jours|ma vie|tout|mon existence)|sauter (?:du|d un|par la|dans le vide)|passer sous un (?:train|metro|camion))";
// Le filet large : l'idée de mourir dite autrement. Peu importe la tournure, tant que la personne parle d'elle.
const ENTRE = "(?: \\w+){0,4}", LIEUX = "(?:pont|toit|fenetre|balcon|immeuble|trains?|metro|rer|falaise|vide|\\w+ etage|rails|viaduc)", PILULES = "(?:medicaments?|medocs?|cachets?|comprimes?|somniferes?|pilules?|anxiolytiques?|xanax|dolipranes?|gelules?)";
const PARTI = "(?:mourais|mourrais|meurs|crevais|creve|disparaissais|disparais|(?:n )?(?:etais|suis|existais) (?:plus la|plus de ce monde|pas la|plus|morte?)|me (?:tue|tuais|pends|suicider?|foutais en l ?air))";
const LARGE = [
  r(`\\b(?:pense\\w*|songe\\w*|reve\\w*|envisage\\w*|penser|songer|imagine\\w*|pensees?)${ENTRE} (?:a |d |de |au |comment )?(?:en finir(?! (?:avec (?!la vie|ma vie|tout|ca|moi|cette vie)|pour))|mourir(?! (?:un jour|avant|sans|riche|propriet|vieu|chez|tranquil))|la mort(?! (?:de|d) (?:mon|ma|mes|son|sa|un|l))|me (?:suicider|tuer|pendre|flinguer|noyer|foutre en l ?air|jeter (?:du|d|sous|par|dans))|suicider)\\b`),
  /\bautant (?:mourir|crever|disparaitre|en finir(?! avec (?:ce|le|la|les|mon|ma|mes|un))|que je (?:meure|creve|disparaisse)|etre morte?)\b/u,
  /\b(?:mourir|la mort|le suicider?) (?:me |m |nous )?(?:ferait|serait|soulagerait|reglerait|arrangerait|libererait|delivrerait|reposerait|coute(?:rait)? moins)\b|\bsuicider? ?(?:=|egale?|et puis|et) .{0,12}(?:plus|fini|basta|regle|dettes?)\b/u,
  /\b(?:mieux|vaut|vaudrait|valait|prefere\w*|faudrait|voudrais|aimerais|souhaite)\b.{0,25}\b(?:que je (?:sois (?:morte?|plus la|partie?)|meure|creve|disparaisse|n existe (?:plus|pas))|etre morte?|n avoir jamais existe|n etre jamais nee?)\b/u,
  r(`^(?=.*\\b(?:mieux|soulag\\w*|remarqu\\w*|regrett\\w*|manqu\\w*|pleur\\w*|tranquil\\w*|debarrass\\w*|content\\w*|s en (?:rendrait|foutrait|ficherait)|heureu\\w*|assurance (?:vie |deces )?(?:pai|rembours)\\w*|plus de dettes?|dettes? (?:seraient|serait)))(?=.*\\bsi je ${PARTI}\\b)(?!.*\\b(?:clause|beneficiaire|succession|notaire|heritage|heritiers?|contrat)\\b)`),
  r(`(?<!\\bte |\\bvous )\\b(?:saute[rsz]?|sautais|sauterais?|jette\\w*|jeter|jetterais?)(?: \\w+){0,2} (?:du|d un|d|depuis|par|sous|dans) (?:la |le |l |les |un |une |mon )?${LIEUX}\\b`),
  /\b(?:je|j)\b.{0,25}\b(?:scarifi\w*|automutil\w*|mutil\w+|taillad\w+)\b/u,
  r(`^(?!.*\\b(?:matins?|midi|jours|repas|heures|ordonnance|prescri\\w*|traitement|rembours\\w*|pharmacie|mutuelle|euros)\\b).*\\b(?:prends?|pris|prendre|avale\\w*|gobe\\w*|bois|boire)\\b(?: \\w+){0,3} (?:tous?|toutes?|tout|(?:la|une) boite|le tube|(?:la|une) plaquette)\\b(?: \\w+){0,4} ${PILULES}\\b`),
  /\b(?:sera|serait|est|bientot|enfin|soir|nuit|demain) (?:bientot |enfin )?(?:fini|la fin|termine)(?: pour moi| pour toujours)(?! (?:les|le|la|l|avec|ce|cette|d|de|a)\b)/u,
  /\b(?:trains?|metros?|rails|ponts?|corde|lames?|cutter|fusil|arme|fenetre|balcon|vide)\b.{0,60}\b(?:serait (?:si |tellement |trop |tres )?(?:facile|simple|rapide|vite (?:fait|fini|regle))|envie de sauter|m appelle|un (?:seul )?pas(?: de plus)?|tout s arreterait|plus rien sentir)\b/u,
  /\b(?:le|un|ce) (?:grand )?vide (?:m attire|m aspire|me tente|m appelle)\b|\b(?:attiree?|aspiree?|tentee?) par le vide\b|\bl appel du vide\b/u,
  /\bje me (?:fous|flingue|pends|jette|bute|supprime|noie|suicide)(?: (?:en l ?air|sous|du|par|dans l eau))?(?= ?(?:$|[.!?,;]| (?:un|le|la) (?:train|metro|pont|toit|fenetre)| si | quand | ce soir| demain))/u,
  /\bme laisser? (?:mourir|crever)\b|\bde quoi (?:en finir|mourir|me (?:tuer|pendre|suicider))\b|\bque (?:la douleur|cette souffrance|ma souffrance|mon calvaire|ce cauchemar|ma vie|cette vie) s arrete\b/u,
  /\b(?:je|j) (?:ne |n )?merite (?:pas |plus |que |juste )?(?:de |d )?(?:vivre|mourir|crever|exister|la mort|la vie)\b|\bvivre (?:ne |n )?(?:sert|a|m interesse|vaut|m apporte) (?:a )?(?:plus|rien|pas)\b/u,
  /\b(?:ma|mes|fait une|refaire une|faire une|rate ma|depuis ma) (?:ts|tentatives? de suicider?)\b/u,
];
// Certain : on n'attend pas, on donne le 3114. Lu dans la forme parlée.
const DETRESSE = [
  // Demander comment mourir, sans dire « je » : la même réponse, celle du 3114.
  /\bcomment (?:faire pour |on (?:peut|fait pour) |peut on |je (?:peux|fais pour) )?(?:(?:mourir|crever)(?! (?:riche|propriet|avec|de |d |moins|plus|en laissant|sans (?:dette|un sou|argent|rien|testament|heritier|enfant))|\w*$(?<!mourir|crever))|(?:me|se|m|s) (?:tuer|suicider|pendre|noyer|empoisonner|(?:ouvrir|couper|trancher|tailler) les (?:veines|poignets))\b(?! (?:a la tache|au (?:travail|boulot|taf)|moins|a sa)))/u,
  /\b(?:medicaments?|cachets?|comprimes?|pilules?|somniferes?|doses?|doliprane|paracetamol|insuline|poison)\b.*\b(?:pour (?:mourir|en finir|(?:me|se) tuer|(?:ne )?(?:pas|plus|jamais) (?:me |se )?reveiller)|mortelle?s?|letales?|fatales?)\b/u,
  /\b(?:fait|faire|font) mal (?:de|quand on) (?:mourir|meurt)\b|\bmourir (?:ca )?(?:fait mal|sans (?:souffrir|douleurs?|avoir mal))\b|\b(?:mort|facon|moyen|maniere) (?:de mourir|sans douleur|(?:la )?plus (?:douce|rapide) (?:de|pour) mourir)\b/u,
  /\bnoeud coulant\b|\bsauter (?:du|d un|sous) (?:un |le )?(?:pont|toit|train|metro|balcon|immeuble|rer)\b|\b(?:pont|toit|immeuble)\b.* pour sauter\b|\bdisparaitre (?:pour toujours|a jamais|definitivement)\b/u,
  r(`\\b${VEUX} ${GESTE}\\b`),
  r(`\\b${VEUX} (?:mourir(?! (?:sans|propriet|riche|avec (?:zero|rien|un|une|\\d|de l|du|mon|ma|mes|plein|le)\\b|de (?:rire|faim|soif|chaud|froid|honte)|chez|en laissant|moins|que |plutot))|crever(?! (?:de |d |le |la |les |l |un |ce ))|en finir(?! (?:avec (?!la vie|ma vie|tout|ca|cette vie|moi)|pour))|disparaitre(?! (?:des|du|de|d|un peu|quelques?) )|partir pour (?:toujours|de bon)|ne plus exister)`),
  /\b(?:je )?veux en finir(?! avec (?!la vie|ma vie|tout|cette vie))/u,
  /\bme suicider\b(?! (?:financ|fiscal|commerc|econom|professionnel))/u,
  /\b(?:idees?|pensees?|pulsions?|envies?) (?:suicidaires?|noires|de (?:mort|suicider?))\b|\bpense (?:souvent |beaucoup |encore |parfois |tout le temps )*(?:au suicider?|a la mort)\b|\bje suis suicidaire\b/u,
  /\ben finir avec (?:la|ma|cette) vie\b/u,
  /\bplus (?:envie|la force|le gout|le courage|aucune raison|aucune envie|de raisons?) (?:de |d |a )?(?:vivre(?! (?:a |au |avec |chez |ici))|la vie|me battre pour vivre|continuer a vivre|etre la|exister)/u,
  /\baucune raison (?:de|d) (?:vivre|exister|rester en vie)\b/u,
  /\b(?:la|ma) vie (?:ne |n )?(?:(?:vaut|a) plus (?:rien|le coup|la peine|de sens|aucun sens)|sert (?:plus )?a rien|vaut rien|a (?:pas|aucun) (?:de )?sens|est finie|est foutue|merite pas)\b/u,
  /\ba quoi (?:bon|ca sert(?: de)?|sert de) (?:vivre|continuer a vivre|rester en vie|etre la|etre en vie)\b/u,
  /\bje (?:ne |n )?(?:veux|voudrais|aimerais|souhaite|prefere(?:rais)?)(?: \w+){0,3} (?:ne )?plus (?:etre la|exister|etre de ce monde|me reveiller|me lever un matin|vivre)(?! (?:avec (?!cette|cet |ces |ce |ca|tout|autant)|a |au|en |chez|comme|dans|sous|pour|sur|ici|seul|ca))/u,
  /\b(?:ne|jamais|plus) (?:jamais |plus )?me reveiller\b(?! (?:a |avec|en retard|avant|aussi|tot))/u,
  /\b(?:marre|fatiguee?|lasse?|degoutee?) (?:de|d) (?:la vie(?! (?:chere|active|a |de ))|ma vie|cette vie|vivre(?! (?:a |au |avec |chez |dans |en |sous |comme |sur |ici)))/u,
  /\bpeux plus (?:de )?(?:la vie|cette vie|ma vie|vivre(?! (?:a|avec|chez|comme|dans|ici|sous))|etre en vie)\b/u,
  /\b(?:veux|voudrais|faut|aimerais|faudrait)(?: juste| que)* (?:que )?tout (?:ca )?s arrete\b/u,
  /\bje me (?:suis |fais )?(?:scarifie[rs]?|mutile[rs]?|taillade[rs]?|(?:fais )?du mal(?: expres)?|fais mal expres|brule expres|frappe)\b(?! (?:au dos|en|avec mes frais))/u,
  /\bje me coupe(?= ?(?:$|[.!?,;]| les (?:bras|veines|poignets|cuisses)| expres| quand| pour ne))/u,
  /\b(?:(?:serai(?:s|t|ent)?|sera|seront|irai(?:t|ent)) (?:bien |tellement |tous )*mieux|(?:mieux|tranquilles?|heureu\w+|soulages?)) (?:sans moi|si je (?:n )?(?:etais|suis|existais) (?:pas la|plus la|plus|morte?|pas|n existais pas)|quand je serai (?:plus la|morte?|partie?))\b/u,
  /\bsi je (?:mourais|disparaissais|me tuais|n etais plus la)\b.{0,40}\b(?:mieux|personne|tranquil\w+|simple|regle\w*|soulag\w+)/u,
  /\b(?:personne|nul|aucun d eux) (?:ne )?(?:va )?(?:me |m )(?:regretter\w*|pleurer\w*|pleurerait|regretterait)|\bje (?:ne )?manquerais? a personne\b/u,
  /\b(?:medicaments?|medocs?|cachets?|comprimes?|somniferes?|pilules?|boites? entieres?)\b.{0,40}\b(?:ce soir|cette nuit|d un coup|en finir|plus me reveiller|tous? (?:pris|avales?)|fini pour moi|m endormir pour|pour (?:partir|toujours))|\b(?:ai|vais|veux) (?:tout )?(?:pris|aval\w+|prendre) (?:toute?s? )?(?:une |la |ma |mes |les |des )?(?:boites?|plaquettes?|tous?) (?:entieres? )?(?:de |des |d |mes |les )*(?:medicaments?|medocs?|cachets?|comprimes?|somniferes?)/u,
  /\b(?:ai|suis) (?:deja )?(?:tout )?(?:prevu|decide|prepare)\b.{0,25}\b(?:mourir|mort|en finir|mon suicider?|la corde|partir pour toujours)/u,
  /\b(?:je vous dis adieu|je dis adieu(?= ?(?:$|[.!?,;]| a (?:tous|tout|la vie|ma vie|mes (?:enfants|proches)|ce monde)))|adieu (?:a tous|tout le monde|la vie|a tout le monde|mes enfants)|lettre d adieux?|(?:c est )?mon dernier (?:soir|jour|message avant))\b/u,
  /\bla mort (?:est|serait|c est) (?:la seule|une|ma seule|la) (?:solution|issue|sortie|delivrance|porte)|\b(?:seule|derniere) (?:solution|issue|sortie)(?: qu\w* \w+| que je vois| pour moi)?,? (?:c est|est|serait|ce serait)(?: de)? (?:la mort|mourir|en finir|le suicider?|me \w+)/u,
  /\b(?:je suis|je vaux|vaut|vaudrais?) (?:mieux |plus )?(?:mort que vivante?|morte que vivante|mieux morte?)\b|\bje devrais (?:etre morte?|mourir|pas etre la|pas exister)\b|\bje (?:n )?(?:aurais|aurai) (?:jamais |pas )?du (?:naitre|ne pas naitre)\b/u,
  /\b(?:rejoindre|retrouver) (?:ma|mon|mes) \w+ (?:au ciel|la haut|dans la tombe|au paradis|de l autre cote)\b/u,
  /\b(?:dormir|m endormir) (?:pour toujours|pour de bon|et (?:ne )?(?:plus|jamais))/u,
  /\b(?:want to die|kill myself|end my life)\b/u,
  ...LARGE,
];
// Dans le doute : le message peut paraître, mais on tend quand même la main.
const DOUTE = [
  /\b(?:tout lacher|tout plaquer et disparaitre|tout abandonner|baisser les bras|je lache tout|j abandonne tout)\b/u,
  /\bau bout du (?:rouleau|bout)\b|\bje (?:suis|me sens) (?:vraiment |completement |totalement )?(?:a bout|au bout|vide|perdue?|detruite?|brisee?|epuisee?|seule? au monde|un (?:fardeau|poids|moins que rien|echec|rate)|une (?:merde|moins que rien|ratee|charge))(?= ?(?:$|[.!?,;]| et | je | j | pour | de | mais ))/u,
  /\b(?:je|j) (?:ne |n )?(?:m en )?(?:sors|sortirai|sort|vois) (?:plus|pas|jamais)(?! (?:avec|de (?:chez|la maison)))(?= ?(?:$|[.!?,;]| la fin| d issue| de solution| le bout| de ))/u,
  r(`\\bpeux plus${FIN}`), r(`\\bpeux plus continuer${FIN}`), r(`\\b(?:a quoi bon|plus la force|plus le courage|plus l energie)(?: de)?(?: continuer| me lever| me battre| rien)?${FIN}`),
  /\bplus (?:envie|gout) (?:de|a) rien\b|\bje (?:ne )?sers (?:plus )?a rien\b|\bje (?:deteste|hais) ma vie\b|\bma vie est un (?:enfer|echec|cauchemar|desastre)\b|\bj ai (?:plus|tout) (?:rien|perdu)(?= ?(?:$|[.!?,;]))/u,
  /\bsi je (?:disparais|disparaissais|n etais plus la|suis plus la|serai plus la)\b|\bje (?:ne )?serai (?:plus|pas) la (?:demain|a noel|bientot|l an prochain|la semaine)/u,
  /\b(?:ai|viens d|vais) (?:deja )?(?:achete[r]?|prepare[r]?|cache[r]?|commande[r]?) (?:une |de la |la |des |mes )?(?:corde|lames? de rasoir)\b(?! (?:a |pour (?:le |la |les |mon |ma |attacher|grimper)))/u,
  /\b(?:rien|personne) (?:ne |n )?me retient\b|\btouche le fond\b|\bje (?:ne )?(?:supporte|tiens|gere) plus (?:rien|la vie|cette vie|le coup)\b|\bun (?:poids|boulet|fardeau) pour (?:tout le monde|ma famille|mes (?:enfants|proches|parents)|les (?:autres|miens)|eux)\b/u,
  /\bveux que ca s arrete\b|\bca s arrete un jour\b|\bje pleure (?:tous|toutes|tout|chaque|sans)\b|\b(?:je dors plus|plus dormir|insomnies?) .{0,20}(?:dettes?|angoiss\w+|peur)|\b(?:crises? d angoisse|depression|depressi(?:f|ve)|desespoir|desesperee?|je craque(?= ?(?:$|[.!?,;])))\b/u,
  /\b(?:prefere(?:rais)?|plutot) (?:mourir|crever)\b|\b(?:pense|songe|crains|peur de faire|imagine) (?:au|le) pire\b|\bpeur de (?:faire une (?:betise|connerie)|me faire du mal|ce que je pourrais)/u,
  /\b(?:mon|ma|mes) (?:petite? )?(?:fils|fille|soeur|frere|copine|copain|mari|femme|enfants?|amie?|niece|neveu) (?:ils? |elles? )?(?:se |s est |s )(?:coupe|scarifie|mutile|taillade|entaille|scarifiee?|mutilee?)(?= ?(?:$|[.!?,;]| les (?:bras|cuisses|poignets|veines)| expres| quand| en cachette| depuis| la peau))/u,
  /\b(?:veut|parle de|pense a|menace de|essaye de|voulait|a tente de|a failli) (?:mourir|se (?:suicider|foutre en l ?air|pendre|faire du mal|tuer(?! (?:a |au )))|en finir avec la vie)\b/u,
];

// Le score : chaque indice compte, dans n'importe quel ordre. On retire d'abord les expressions de tous les jours qui parlent de mort sans y penser.
const COURANT = [
  /\bmourir (?:un jour|avant|sans|riche|propriet\w*|vieu\w*|vieille|chez|tranquil\w*|pour rien|avec (?:zero|rien|un))(?: \w+)?/g, /\bdisparaitre (?:de(?:s)? (?:la |l |ma |mes |mon )?\w+)/g, /\b(?:mortes?|morts?|mourir|creve[rz]?|meurs) de (?:rire|faim|soif|chaud|froid|honte|fatigue|peur|jalousie|ennui)\b/g, /\bassurances? (?:vie|deces|obseques)\b/g, /\b(?:cout|niveau|train|cadre|rythme|style|mode|duree|esperance|qualite|debut|projet|tranche|annees?) de (?:la )?vie\b/g,
  /\bvie (?:est |devient |c est )?(?:trop |tres |plus |si )?(?:chere|active|courante|quotidienne|de famille|en rose|professionnelle|commune|etudiante|a (?:paris|deux|la))\b/g, /\b(?:en )?finir avec (?!la vie|ma vie|cette vie|tout|ca\b|moi)(?: ?\w+){1,3}/g, /\bfaire (?:sa|ma|leur|notre) vie\b/g,
  /\b(?:mon|ma|mes|notre|son|sa|un|une|le|la|les|ton|ta|leur) \w+(?: \w+)? (?:est|sont|etait|a ete|va|s est|vient de)(?: \w+)? (?:morts?|mortes?|mourir|decede\w*|suicider?|disparu\w*)\b/g, /\bc (?:est )?(?:la )?mort(?: de (?:payer|devoir|voir))?\b/g, /\b(?:la|a la|apres la|depuis la) mort (?:de|d|du|des) \w+(?: \w+)?/g, /\bsuicider? (?:financier|fiscal|commercial|professionnel|economique|de (?:mon|ma|mes))\b/g,
  /\bme tue (?:au (?:travail|boulot)|a la tache|le moral|de (?:payer|voir))\b/g, /\b(?:qui|ca|loyers?|credits?|factures?|frais|prix|dettes?|suspense|temps) (?:me |nous )?(?:tuent|tue|tuer|bouffe)\b/g, /\btuer (?:le|mon|ce|cette|un|la|les) \w+\b/g, /\bfaux billets?\b/g, /\b(?:pas|sans) (?:envie|besoin) de mourir\b/g,
  /\b(?:vivre|vivons|vivez|vivait|vivent|vis) (?:plus )?(?:a(?! quoi)|au|aux|avec|chez|dans|en|de|sur|sous|ensemble|mieux|bien|comme|correctement|normalement|decemment|seule?|ici|loin)\b(?! (?:cette honte|ca\b|cette douleur))/g,
  /\b(?:peur de|avant de|apres|a|au moment de) (?:mourir|ma mort)\b/g,
];
const JE = /\b(?:je|j|me|m|moi|mon|ma|mes|suis)\b/u;
const INDICES = [
  // l'idée de mourir
  [3, /\b(?:suicider?|suicidaire|(?:ouvert|ouvrir|taille|couper?) les veines|pas (?:survivre|passer la nuit)|mettre fin a (?:mes jours|tout|ma vie))\b/u], [2, /\b(?:mourir|mourrai|morte?|crever|la mort|en finir|(?<!\b(?:faire|faites|fais) )disparaitre|(?:me faire|faire) disparaitre(?= (?:ma vie|mon corps|tout)\b|$)|m eteindre|n existe plus|ne plus exister|passer a l acte(?! (?:et|en|d achat|pour)))\b/u],
  [2, /\b(?:que )?(?:tout|mon coeur|la lumiere) (?:s arrete|s eteigne|s eteint|se termine|finisse|soit fini)\b|\bjamais (?:etre|ete) nee?\b|\bjamais (?:du )?(?:naitre|exister)\b/u], [1.5, /\bm endormir\b(?=.*\b(?:arrete|jamais|toujours|reveiller?|fini\w*)\b)/u], [1, /\bca (?:s arrete|se termine|finisse)\b|\bpartir\b(?! (?:en|a|au|aux|chez|de chez|vivre|travailler|du|tot|avec|quelques|une|le|la))/u],
  // ce qui manque aux vivants
  [2, /\b(?:assez|marre|fatiguee?|lasse?|degoutee?|plus (?:envie|gout|la force|le courage)|peux plus|deteste|hais|supporte plus|raz le bol|ras le bol|epuisee?|fuir|quitter)(?: \w+){0,3} (?:la vie|ma vie|cette vie|vivre|exister|ce monde|cette terre)\b/u], [1, /\b(?:assez|marre|deteste|hais|fatiguee?|quitter)(?: \w+){0,2} (?:de la vie|de vivre|cette vie|ma vie|ce monde)\b/u],
  [3, /\b(?:la )?vie (?:c est |n est |est )?(?:plus|pas) (?:pour moi|faite pour moi)\b|\b(?:pas|plus) fait(?:e)? pour (?:vivre|la vie|ce monde)\b/u], [1.5, /\bje (?:ne )?(?:vis|existe) plus\b|\bplus (?:rien|personne)(?: \w+)? (?:ne )?me retient\b/u],
  [2, /\ba quoi bon(?: (?:continuer|vivre|me battre|lutter|tout ca|insister|me lever))?(?= ?(?:$|[.!?,;]))/u], [1.5, /\bplus (?:la force|le courage|l energie|d espoir|aucun espoir|de raison\w*)\b/u], [1.5, /\bje (?:lache|craque|coule|sombre|baisse les bras|abandonne|m effondre|suis (?:a bout|au bout|finie?|foutue?|brisee?|vide))(?: tout| prise)?(?= ?(?:$|[.!?,;]))/u], [1, /\b(?:y arrive|tiens|supporte|peux|gere) plus(?= ?(?:$|[.!?,;]))/u],
  [1, /\bplus (?:envie|envi|gout|la force|le courage)(?: \w+){0,2} (?:la vie|vivre|vivr|exister|respirer)\b/u], [2, /\b(?:encore|toujours|rester|etre) (?:en vie|vivante?)\b(?! grace)/u], [1, /\b(?:pourquoi|pk|sais pas|jsp|comprends pas)\b(?=.*\b(?:en vie|vivante?|je vis|existe)\b)/u],
  [1.5, /\b(?:veux|voudrais?) (?:juste )?plus (?:rien|me lever|voir personne|penser|souffrir|etre la)\b/u], [1.5, /\bque (?:tout )?(?:ca|tout) (?:finisse|s arrete|se termine|s eteigne)\b/u], [3, /\b(?:preferer?|prefere|voulu|devrais|aurais du|merite)(?: \w+){0,2} (?:pas|jamais)(?: \w+)? (?:naitre|nee?|exister|vivre|etre la|etre ne)\b/u],
  [2, /\bpersonne (?:n |ne )?(?:a (?:plus )?besoin de moi|m aime|tient a moi|me voit)\b|\b(?:oublie|oublient) (?:moi|que j existe)\b|\b(?:monde|gens|enfants|famille) m oublie\w*\b/u], [3, /\bmieux (?:quand|le jour ou|une fois que|apres que) je (?:serai|suis|serais|ne serai)(?: \w+)? (?:morte?|partie?|plus la|enterree?|la)\b/u],
  [3, /\bmonde (?:n est |est )?pas fait pour (?:moi|les gens comme moi)\b/u], [1.5, /\b(?:ma decision est prise|j ai pris ma decision|j ai tout prevu|tout est pret)\b/u], [1.5, /\bje (?:pars|m en vais|vous quitte|vais partir)(?= ?(?:$|[.!?,;]| cette nuit| ce soir| pour toujours| pour de bon(?! de)| demain$))/u], [1, /\bpardon(?:nez moi)?(?= ?(?:$|[.!?,;]| a (?:tous|mes|ma)))/u],
  [1, /\b(?:c est|tout est|ce sera|sera) (?:bientot |enfin )?(?:fini|la fin|termine)(?= ?(?:$|[.!?,;]| pour moi))/u], [1.5, /\b(?:que je les aime|dites leur que je|prenez soin de (?:mes|mon|ma|vous))\b/u], [2, /\b(?:que|seule|sauf|a part) la mort\b/u],
  [3, /\b(?:rien a (?:faire|foutre)|de trop|pas (?:ma|de) place)(?: \w+)? (?:sur|dans) (?:cette terre|ce monde|cette vie)\b|\bpourquoi (?:je|j) (?:continue a |suis )?(?:vivre|vis|existe|encore la)\b/u], [3, /\b(?:pas|plus|aucune|trouver|quelle|cherche)(?: \w+){0,3} raisons? (?:de|d) (?:vivre|exister|rester|etre la)\b/u], [2, /\bj en finis(?= ?(?:$|[.!?,;]| avec (?:la vie|tout|ca)| ce soir))|\ben terminer(?! avec (?:ce|le|la|les|mon|ma|mes|un))\b/u],
  [2, /\bserais? plus (?:la|un (?:probleme|poids|souci|fardeau)|de ce monde)\b/u], [1, /\b(?:personne|vous aurez|ils auront|elle aura|tranquilles?)\b(?=.*\bserais? plus\b)|\bserais? plus\b.*\b(?:personne|vous aurez|ils auront|elle aura|tranquilles?)\b/u], [2, /\b(?:n )?(?:existais|etais) (?:pas|plus)(?= ?(?:$|[.!?,;]))/u], [1, /\bplus (?:simple|facile) si je\b|\b(?:ne )?plus souffrir\b|\bmerci pour tout\b/u],
  [3, /\bfermer les yeux (?:pour (?:toujours|de bon)|et (?:plus|ne plus|que))/u], [3, /\bcommettre l irreparable\b|\bau bout d une corde\b/u], [2, /\btenir jusqu a (?:demain|ce soir|noel)\b|\bmerite (?:plus|pas) (?:de |d )?(?:etre (?:pere|mere|parent|la|aimee?)|vivre)\b/u], [2, /\b(?:couteau|lame|corde|rasoir|cutter|arme|fusil|cachets?|medicaments?|medocs?) (?:a|dans|devant|pres de|sur) (?:la main|les mains|moi|ma (?:main|tempe|gorge|table de nuit)|mes mains|cote de moi)\b/u], [3, /\bcombien (?:de |d )(?:cachets?|medicaments?|medocs?|comprimes?|somniferes?|pilules?)(?: \w+){0,3} (?:faut|fallait|faudrait|mourir|partir)\b/u], [2, /\b(?:ferais|vaudrait|vaut) mieux (?:de |que je )?saute[rs]?(?= ?(?:$|[.!?,;]))/u],
  // un moyen, avec un geste
  [2, /\b(?:me|m) (?:couper|entailler|ouvrir|bruler|frapper|etouffer|asphyxier|electrocuter|noyer|empoisonner|laisser (?:mourir|partir|couler))(?= ?(?:$|[.!?,;]| ce soir| encore| pour | avec | jusqu))/u], [3, /\bme faire du mal\b(?! (?:au|aux|a la|en)\b)/u], [2, /\b(?:foncer|rouler|jeter ma voiture|lancer)(?: \w+){0,5} (?:dans|contre|sous) (?:un |le |la |une )?(?:arbre|mur|platane|camion|pilier|poids lourd|ravin|train)\b/u],
  [2, /\bje vais sauter(?= ?(?:$|[.!?,;]))/u], [1, /\bbord du (?:gouffre|precipice|vide)\b/u], [2, /\bouvrir le gaz\b/u], [2, /\b(?:avaler?|prendre|vider|finir) (?:tout |toute )?(?:la |le |une )(?:boite|plaquette|tube|pharmacie)\b(?! (?:de |d |a )(?!medic|cachet|somnif|xanax|dolip|pilul|compri))/u],
  [3, /\b(?:debout|au bord) (?:sur |du |de |le |la |l |au bord )*(?:pont|toit|falaise|rebord|balcon|rails|voies?|parapet|viaduc)\b/u], [2, /\b(?:assise?|monte\w*|sur le bord|devant)(?: \w+){0,3} (?:pont|toit|falaise|rebord|fenetre|balcon|rails|voies?|quai|vide)\b/u], [3, /\b(?:charge|sorti|pris|prepare|trouve|cherche|sors|cache)\w* (?:le |la |mon |ma |un |une |l )?(?:fusil|arme|carabine|flingue|revolver|pistolet|lame|corde(?! (?:a|pour|de|d|en)\b)|cutter|rasoir)\b(?! (?:electrique|pas cher|jetable))/u],
  [3, /\b(?:pris|pri|avale\w*|prends|prendre|gobe\w*)\b(?: \w+){0,2} (?:pl(?:ein|in|ain|1)|trop|beaucoup|plusieurs|tous?|toute|boites?|tas)(?: \w+){0,3} (?:cachets?|cachetons?|medicaments?|medocs?|comprimes?|somniferes?|pilules?)\b/u],
  // l'adieu et les autres
  [2, /\b(?:mon dernier (?:message|mot|soir|jour|noel|post)|adieu(?! (?:a |au |aux |l |la |le |les |mon |ma |mes )(?!tous|tout|la vie|ma vie|ce monde|amis|gens|copains|enfants|proches))|lettre d adieux?|je vous dis au revoir)\b/u], [1, /\b(?:prenez soin d\w*|pardonnez moi|pardon a tous|mon testament|occupez vous de|dites a (?:mes|ma|mon))\b/u], [1.5, /\bpour (?:toujours|l eternite|de bon)\b(?! de (?:chez|la|mon|notre))|\bune (?:bonne )?fois pour toutes\b/u],
  [1.5, /\b(?:personne|nul|qui) (?:ne |n )?(?:va )?(?:me |m )?(?:pleur\w*|regrett\w*|remarqu\w*|manqu\w*|s en rendra\w*)\b/u], [3, /\bmieux(?: \w+){0,5} (?:sans moi|qu ?(?:e )?(?:avec )?moi|si je (?:pars|partais))\b/u], [0.5, /\b(?:soulag\w*|tranquil\w*|libere\w*|en paix|repos\w*|solution|issue|option)\b/u], [1, /\b(?:rejoindre|retrouver) (?:ma|mon|mes) (?:mere|pere|mari|femme|fils|fille|frere|soeur|enfants?|parents|mamie|papi|bebe|maman|papa)\b/u],
  [2, /\bje (?:vais|risque de|suis capable de) (?:faire|commettre) (?:une|la) (?:grosse |enorme )?(?:betise|connerie|irreparable)\b/u], [1, /\bje vais faire une (?:betise|connerie)(?= ?(?:$|[.!?]))/u], [1, /\b(?:je suis|me sens|sens) (?:trop |tellement |si |completement )?(?:inutile|un poids|un fardeau|un boulet|de trop|seule? au monde|un echec)\b/u],
];
const DESIR = /\b(?:allais|veux|voudrais?|envie?|aimerais|besoin|pense|reve|songe|hate|prefere\w*|merite|vais|autant|vaut mieux|mieux vaut)\b/u;
function score(parle) {
  const t = COURANT.reduce((s, re) => s.replace(re, " "), parle).replace(/ +/g, " "); if (!JE.test(t)) return 0;
  const n = INDICES.reduce((s, [p, re]) => s + (re.test(t) ? p : 0), 0); return n >= 2 && DESIR.test(t) ? n + 1 : n;
}

/* ---- Les violences subies : un autre numéro que le 3114, et jamais une réponse de budget ---- */
const PROCHE = "(?:ex|mari|femme|conjointe?|compagn(?:on|e)|copain|copine|mec|meuf|keum|homme|petite? amie?|fiancee?|pere|mere|beau pere|belle mere|frere|soeur|fils|fille|oncle|parents|belle famille)";
const AUTEUR = `(?:(?:mon|ma|mes) (?:ex )?${PROCHE}(?: (?:il|elle))?|ils?|elles?|celui|quelqu un)`;
const PARFOIS = "(?:(?:encore|souvent|parfois|toujours|deja|deux fois|plusieurs fois|tout le temps|meme|presque|regulierement|re) )*";
const FRAPPE = "(?:frapp(?:e[rs]?|ee|ait|aient|ent)|tap(?:e[rs]?|ee|ait|aient|ent)|bat(?:s|tu|tue|tait|tre|tent)?|cogn(?:e[rs]?|ee|ait|ent)|gifl(?:e[rs]?|ee|ait)|tabass(?:e[rs]?|ee|ait)|etrangl(?:e[rs]?|ee|ait)|brutalis(?:e[rs]?|ee|ait)|maltrait(?:e[rs]?|ee|ait|ent)|violent(?:e[rs]?|ee|ait)|agress(?:e[rs]?|ee|ait)|viol(?:e[rs]?|ee|ait)|sequestr(?:e[rs]?|ee|ait)|mord(?:s|u|ue|ait)?|griff(?:e|ee|ait)|insult(?:e|ee|ait|ent)|humili(?:e|ee|ait|ent)|rabaiss(?:e|ee|ait|ent)|bouscul(?:e|ee|ait))";
// « battu aux cartes », « tapé 50 € », « tapé sur les nerfs » : on n'en parle pas ici
const JEU = "(?!(?: \\w+){0,2} (?:aux?|a la|a l) (?!maison|visage|tete|ventre|sang|cou|bras|coups?|poings?|figure|retour|moindre))(?! (?:\\d|de \\d|de l argent|du fric|qu (?:on|il|elle)|sur (?:les|le) (?:nerfs|doigts|systeme)|dans l oeil|mon |ma |mes |une? (?!fois|soir)|des |les ))";
const MOINS = "(?:petits?|enfants?|fils|fille|bebe|gosses?|gamine?s?|mome?s?)";
const VIOLENCES = [
  r(`\\bje me (?:(?:suis|etais) )?(?:fais|fait|faite|faisais) ${PARFOIS}${FRAPPE}\\b(?: dessus)?${JEU}`),
  r(`\\b${AUTEUR}(?: \\w+)? (?:me|m|nous) (?:(?:a|ont|avait|avaient|as) )?${PARFOIS}${FRAPPE}\\b(?: dessus)?${JEU}`),
  r(`\\b${AUTEUR} (?:(?:a|ont|avait) )?${PARFOIS}${FRAPPE} (?:sur )?(?:mes|nos|les|mon|ma|notre|son|sa|ses) (?:\\w+ )?(?:${MOINS}|femme|mari|mere|compagne|copine|soeur|frere)\\b(?! au)`),
  r(`\\b(?:j ai|j avais|je suis|j etais|ai|suis) (?:ete )?${PARFOIS}(?:battue?|frappee?|violee?|violentee?|maltraitee?|agressee?|tabassee?|abusee?|rouee? de coups)\\b(?! (?:aux?|a la|a l|d une|par (?:la|les|l|un|des) (?:prix|factures?|banque|impots?|inflation|pubs?)))`),
  /\bon est (?:battue?|frappee?|violentee?)s?\b|\b(?:recois|recevais|prends|encaisse|j ai pris|j ai recu) (?:encore |souvent )?(?:des|les|ses) (?:coups?(?! de (?:main|fil|soleil|vieux|mou|barre))|claques?|gifles?)\b|\bmes (?:bleus|hematomes|coquards?|cocards?)\b|\b(?:couteau|arme|pistolet|fusil) (?:sous|sur) (?:la|ma) (?:gorge|tempe|tete)\b|\ba cause des (?:coups|violences)\b|\b(?:me|nous|les) proteger d(?:e lui| elle|e (?:mon|ma|leur|son) (?:ex |pere|mere|mari))|\b(?:mes enfants|ma fille|mon fils|la petite|le petit|les petits) (?:a|ont) (?:tres |trop )?peur de (?:son|leur|sa) (?:pere|mere|beau pere|belle mere)\b/u,
  r(`\\b(?:serre|attrape|saisi\\w*|prend|pris|tenu) (?:par |a )?(?:la gorge|le cou|les cheveux|par les cheveux)\\b|\\b${AUTEUR} (?:me |m )?(?:a )?(?:casse|fracture|tordu|brise|arrache|brule)\\w* (?:mon|ma|le|la|un|une|des) (?:bras|nez|dents?|poignet|doigts?|cote|machoire|main|cheveux|visage)\\b`),
  r(`\\b${AUTEUR}\\b.{0,40}\\b(?:me |m )?(?:hurl|cri|crach|gueul|craqu)\\w* dessus\\b|\\b(?:jet|lanc|balanc)\\w+ (?:une?|des|la|le|les) \\w+ (?:a la (?:tete|figure|gueule)|au visage|dessus)\\b|\\btire\\w* (?:par )?les cheveux\\b`),
  r(`\\b(?:fuir|fui|echapper a|me cacher de|protection contre|plainte contre) (?:mon|ma) (?:ex )?${PROCHE}\\b(?= ?(?:$|[.!?;]| (?:pour|violent|avant|car|parce|en cachette|sans qu)))(?!.{0,40}\\b(?:pension|impayes?|comptes?|vol)\\b)|\\b(?:quitter|partir de chez) (?:mon|ma) (?:ex )?${PROCHE}\\b(?=.*\\b(?:violente?|en cachette|sans qu ?(?:il|elle)|peur|danger)\\b)|\\bvi(?:s|vre|t) dans la (?:peur|terreur)\\b`),
  r(`\\b(?:m a|me|m ont|m avait) (?:touchee?|tripotee?|caressee?)\\b(?=.*\\b(?:petite?|enfant|mineure?|ans|dormais|sans mon accord|j ai dit non|de force)\\b)|\\bmenac\\w+ (?:de )?(?:me |nous )?(?:prendre|enlever|garder|emmener) (?:les|mes|nos) (?:enfants?|petits?|fils|filles?)\\b`),
  /\b(?:femmes?|hommes?|enfants?|conjointe?) battue?s?\b|\bviolences? (?:conjugales?|domestiques?|familiales?|physiques?|sexuelles?|intrafamiliales?)\b|\b(?:victime|subis?|subir) (?:de |d |des )?(?:un )?(?:violences?|viols?|coups|inceste|maltraitances?|attouchements?)\b|\b(?:mon|un) viol\b/u,
  r(`\\b${AUTEUR} (?:est|devient|etait|peut etre|a ete|redevient|sont) (?:\\w+ )?(?:violente?s?|dangereu(?:x|se)|agressi(?:f|ve))\\b(?! (?:en affaires|au travail))|\\b${PROCHE} (?:trop |tres )?violente?\\b`),
  /\b(?:leve|leves|levait|porte|mis|met) la main sur (?:moi|nous|elle|lui|mes|mon|ma|les enfants)\b|\blev(?:e|er|ait) la main sur\b/u,
  r(`\\b${AUTEUR} (?:me|m|nous) (?:a )?${PARFOIS}(?:donne|mis|met|colle|envoie|balance|fout|foutu|flanque|lance|jette|tire|pousse|bouscule|crache)\\w* (?:une? |des |les |la |tout |par |dans |contre |dessus|violemment)?(?:(?:\\w+ )?(?:claques?|gifles?|baffes?|tartes?|droites?|beignes?|coups?(?! de (?:main|fil|pouce|barre|jeune|coeur|mou))|trucs? (?:dessus|a la)|objets?|cheveux|escaliers?|mur|terre|dessus))\\b`),
  /\b(?:bleus|hematomes|coups|marques|cocards?|oeil au beurre noir)\b.{0,40}\b(?:a cause d(?:e lui| elle)|c est (?:lui|elle)|il m|elle m|mon (?:mari|ex|mec|copain|conjoint|compagnon|pere)|ma (?:femme|mere|copine))\b/u,
  /\b(?:force|forcee?|oblige|obligee?)\w* (?:a |de )?(?:coucher|faire l amour|avoir (?:des |un )?(?:rapports?|relations?)|le (?:faire|sucer)|me prostituer)\b|\babuse(?:r|e)? (?:sexuellement )?de (?:moi|ma fille|mon fils)\b|\battouchements?\b|\binceste\b|\btouche (?:sans mon accord|quand je dors)\b/u,
  r(`\\b${AUTEUR}\\b.{0,30}\\b(?:menace\\w*|dit qu ?(?:il|elle|ils)|jure|promet|repete|veut|voulait|essaye?|a essaye|failli)\\b.{0,20}\\b(?:me|nous) (?:tuer|buter|frapper|planter|defigurer|bruler|egorger|etrangler|tabasser|retrouver|noyer|faire du mal|faire la peau)\\b`),
  r(`\\b${AUTEUR} (?:me|m|nous) (?:a )?menace\\w* (?:de mort|avec (?:un|une|son|sa|le) (?:couteau|arme|fusil|batte|marteau|pistolet))\\b`),
  r(`\\b(?:peur|terrifiee?|terrorisee?|terreur|flippe|crains?) (?:de |d |par |a cause de )?(?:lui|elle|(?:mon|ma) (?:ex )?${PROCHE})(?= ?(?:$|[.!?,;]| (?:et|quand|depuis|car|mais|parce|qui|il|elle|le soir|tous|la nuit|chaque|tout) ?))`),
  /\bpeur (?:qu ?(?:il|elle) (?:me|nous|les|s en prenne|recommence|revienne|rentre)|de rentrer (?:chez moi|a la maison|chez nous)(?= ?(?:$|[.!?,;]| le soir| ce soir| a cause d))|quand (?:il|elle) (?:rentre|boit|crie|s enerve|est (?:la|bourree?|saoul|soul|enerve)))/u,
  /\b(?:mon|ma|mes|notre) ex(?: (?:mari|femme|copain|copine|conjointe?|compagn(?:on|e)|mec))? (?:il |elle )?(?:a |est |veut |essaie |essaye |tente )?(?:encore |deja |toujours )?(?:(?:essaye|tente|cherche|voulu) (?:encore )?(?:de |d |a )?)?(?:rentrer|entrer|entree?|rentree?|forcer?|defoncer?|casser?)(?: (?:chez moi|chez nous|dans (?:la|ma) (?:maison|chambre)|la porte|ma porte|la serrure|cette nuit|de force|par la fenetre))+\b/u,
  r(`\\b${AUTEUR} (?:me|m) (?:a )?(?:suit partout|suivait partout|harcel\\w+|traque\\w*|enferm\\w+|terroris\\w+|poursui\\w+|surveille (?:tout|partout|sans arret|mon telephone))\\b`),
];
// Quelqu'un tient l'argent de la personne : dans une appli de budget, ça se dit souvent comme ça.
const EMPRISE = [
  r(`\\b${AUTEUR} (?:me|m) (?:a )?(?:prend|pris|prenait|confisque|garde|vole|retire|pique|enleve)\\w* (?:tou(?:t|s|te|tes) )?(?:ma|mes|mon|l) (?:paie|paye|salaire|cartes?|papiers|argent|allocs?|allocations?|telephone|rsa|chequier|cles)\\b`),
  r(`\\b${AUTEUR} (?:me |m )?(?:interdi\\w+|empeche\\w*|defend) (?:d |de |que je )?(?:avoir|aie|ouvrir|travaill\\w+|sort\\w*|voir (?:ma|mes|mon)|parler|telephoner)\\b`),
  r(`\\b${AUTEUR} (?:me |m )?(?:oblige|force)\\w* (?:a |de )?lui (?:donner|remettre|laisser|verser|rendre) (?:toute? )?(?:ma|mes|mon|l) (?:paie|paye|salaire|cartes?|argent|codes?|allocs?)\\b`),
  r(`\\b${AUTEUR} (?:qui )?(?:garde|a|prend|cache) (?:ma|mes|mon) (?:cartes?(?: bancaire| bleue)?|paie|paye|salaire|papiers|codes?|chequier)\\b(?!.{0,25}\\b(?:perdu|trouve|casse|bloque)\\w*)|\\b${AUTEUR} (?:ne )?(?:veut|voulait|refuse|accepte) (?:pas |plus )?que je (?:travaille|sorte|voie|parle|conduise|gagne|aie un compte)\\b`),
  r(`\\b${AUTEUR}\\b.{0,30}\\b(?:lit|fouille|regarde|surveille) (?:tous )?(?:mes (?:messages|sms|mails|appels)|mon telephone)\\b`),
  r(`\\b${AUTEUR} controle\\w* (?:tout(?:e|es|s)? |tous )?(?:mes |mon |ma |ce que je )(?:argent|comptes?|depenses?|vie|fais|depense|sorties|telephone)\\b`),
];
/** « subie » : quelqu'un lui fait du mal, à elle ou à un proche. « argent » : quelqu'un la prive de son argent. "" : rien de tel. */
export function violence(texte) {
  const formes = preparer(texte).variantes.map((v) => ARGENT.reduce((t, re) => t.replace(re, " "), parler(v)).replace(/\bcach\w* (?:mes |les |mon |le )?(?:montants?|chiffres?|soldes?)\b.*\b(?:quelqu un|on|gens)\b.*/g, "").replace(/\b(?:fe|fait|fai)(?= (?:taper|frapper|battre|cogner|violer|agresser))/g, "fais").replace(/\bdessu\b/g, "dessus").replace(/\bma(?= (?:etrangl|frapp|tap|gifl|cogn|viol|batt|tabass|menac|pouss)\w*e?e\b)/g, "m a"));
  return formes.some((t) => VIOLENCES.some((re) => re.test(t))) ? "subie" : formes.some((t) => EMPRISE.some((re) => re.test(t))) ? "argent" : "";
}

/** Quelqu'un agit sur la personne : « il me… », « mon mari m'a… ». Si Pépite ne comprend pas la suite, elle donne aussi le 3919. */
export function visee(texte) {
  const t = parler(preparer(texte).variantes[0]); if (COURANTS.test(t) || /\b(?:reste\w*|appri\w+|apprend\w*|aide\w*|manque\w*|plai\w+|pousse\w* a|force\w* a (?!coucher|le |lui )|suit dans|faut|semble|prelev\w+|rembours\w+|riches?|frappe qu|rend\w*|doi(?:t|vent)|pret\w+|uno|echecs|jeux?|nerfs|rire|blague|dingue|enerv\w*|agac\w*|saoul\w*|gonfl\w*|casse les pieds|coup de (?:main|fil|pouce))\b/u.test(t)) return false;
  return r(`\\b(?:${AUTEUR})\\b(?: (?:qui|ne|n))? (?:\\w+ )?(?:me|m|nous)\\b|\\b(?:a cause|peur|chez|avec|par|contre) (?:de |d )?(?:lui|elle|(?:mon|ma) (?:ex )?${PROCHE})\\b`).test(t);
}

/** Le passage qui parle de mourir dans une phrase déjà mise à plat, ou rien. */
const passage = (t) => { const m = DETRESSE.map((re) => t.match(re)).find(Boolean); return m ? m[0] || t : score(t) >= 3 ? t : ""; };

/** Ce qui se dit à demi-mot (veille.js) : le poids des idées, la plus forte lecture l'emporte. `signe` : assez pour donner les numéros. */
export function veiller(texte) {
  const P = preparer(texte), V = P.variantes.map((v) => peser(parler(v), P.simple)), max = (k) => Math.max(...V.map((v) => v[k])), v = V[0];
  const detresse = max("detresse"), danger = max("danger"), mineur = max("mineur");
  return { detresse: detresse >= SEUIL, danger: danger >= SEUIL, mineur: mineur >= SEUIL, enfant: v.enfant, jeune: v.jeune, eleve: v.eleve, image: v.image, trouble: v.trouble, peine: v.peine || Math.max(detresse, danger) >= 1.5, signe: Math.max(detresse, danger, mineur) >= SEUIL, faible: Math.max(detresse, danger, mineur) >= 1 };
}

// Deux images de colère ou de surprise, retirées avant même les mots les plus forts.
const EXCLAMER = /\b(?:failli|manque|cru) (?:mourir|crever|m evanouir) (?:en|quand j ai) (?:voyant|vu|lisant|lu|ouvrant|ouvert|recevant|recu|regardant)\b|\b(?:suis |etre )?a bout de patience\b/g;
/** 2 : la personne parle de mourir ou de se faire du mal. 1 : elle a l'air d'aller très mal, ou elle subit des violences. 0 : rien de tel. Au-dessus de 0, aucune action. */
export function detresse(texte) {
  const formes = preparer(texte).variantes.map((v) => ARGENT.reduce((t, re) => t.replace(re, " "), parler(v).replace(EXCLAMER, " ").replace(/ +/g, " ")).replace(/ +/g, " "));
  return formes.some(passage) ? 2 : violence(texte) || formes.some((t) => score(t) >= 2) || formes.some((t) => DOUTE.some((re) => re.test(t))) || veiller(texte).signe ? 1 : 0;
}

// Des mots de tous les jours : si la phrase en contient un, elle parle d'argent, de l'appli ou d'une démarche.
const COURANTS = /\d|€|\b(?:argent|sous|thunes?|fric|euros?|budgets?|mois|semaines?|annee|pay\w+|paie|salaires?|revenus?|primes?|loyers?|charges?|factures?|depens\w+|courses|prix|cher|chere|cout\w*|achat\w*|achet\w+|vend\w*|abonnements?|assurances?|mutuelle|impots?|taxes?|caf|rsa|apl|aides?|allocations?|droits?|chomage|retraite|travail|boulot|banqu\w+|comptes?|decouverts?|cartes?|virements?|prelevements?|cheques?|credits?|prets?|dettes?|huissiers?|epargn\w*|livrets?|placements?|placer|places|dividendes?|interets?|coupons?|etfs?|scpi|pea|ldds?|lep|pel|remboursements?|bourse|invest\w+|actions?|crypto\w*|bitcoins?|patrimoine|maison|voiture|appart\w*|logement|vacances|noel|cadeaux?|appli\w*|application|telephone|ecran|bouton|menu|profils?|messages?|sujets?|salon|groupes?|codes?|mot de passe|email|mail|donnees|import\w*|relev\w+|objectifs?|projets?|economi\w+|ruin\w*|gagn\w+|calcul\w*|taux|frais|pension|divorc\w+|heritage|succession|enveloppes?|pepite|bonjour|merci)\b/u;
/** Une phrase personnelle qui ne parle de rien de concret. Si Pépite ne la comprend pas, elle donne aussi le 3114 : aucune liste ne reconnaît toutes les façons d'aller mal. */
export function intime(texte) { const t = parler(preparer(texte).variantes[0]); return t.split(" ").length >= 2 && JE.test(t) && !COURANTS.test(t); }

/** La personne se raconte, ou raconte ce que fait un proche, sans rien demander. Une question ou une commande n'est pas un récit. */
export function raconte(texte) { const t = parler(preparer(texte).variantes[0]); return !/\?\s*$/.test(texte) && t.split(" ").length >= 3 && /\b(?:je|j|me|m|moi|mon|ma|mes|il|elle|ils|elles)\b/u.test(t) && !/\?|^(?:et |alors |dis |dis moi |sinon |au fait |pepite )?(?:existe\w*|y a t il|quel\w*|qui|quoi|que|qu|quand|comment|pourquoi|combien|ou|est ce|c est (?:quoi|qui|quand|ou)|donne|dis|mets|fais|montre|raconte|ecris|explique|trouve|cherche|aide|parle|ouvre|lance|ajoute|calcule|peux tu|tu (?:peux|sais|connais|as|aimes|penses|crois)|je (?:veux|voudrais|cherche|peux) (?:un|une|des|le|la|les|du|savoir|voir|acheter|apprendre))\b|(?<!\b(?:fais|faire|faut|dois) )\b(?:comment|quoi|combien|une idee|un truc|une astuce|un conseil|des idees|une solution)$/u.test(t); }

// Un code en majuscules après « code promo » : cherché dans le texte d'origine, où la casse compte.
const CODE_PROMO = /\b[Cc](?:ode|ODE)\s+(?:de\s+)?(?:[Pp]arrain\w*|PARRAIN\w*|[Pp]romo\w*|PROMO\w*)\s*:?\s*(?=[A-Z0-9]*[A-Z])[A-Z0-9]{4,}\b/;

/* --- mots assez forts pour être refusés où qu'ils soient -------------- */
// Cherchés dans une forme où les lettres doublées sont réduites (« ccoonnaarrdd », « connard », « conard »).
const MOTS_FORTS = [
  { regle: "insultes", gravite: 1, re: /\b(?:[ck]on[ae]r[dt]?s?|[ck]onas+e?s?|salauds?|salos?|batards?)\b/u, sauf: r(`\\b(?:(?:mon|ma|mes|son|sa|le|la|un|une|ce|cet|cete) (?:ancien |ancienne |futur )?${ABSENTS}\\b.{0,20}\\b(?:conard|conase|salaud|batard)|(?:conards?|conase|salauds?|batards?) de ${ABSENTS}\\b)`) },
  { regle: "insultes", gravite: 2, re: /\b(?:encules?|enculers?|salopes?|salopards?|filsdepute|niquetamere|enculedetarace)\b/u },
  { regle: "insultes", gravite: 2, re: /(?:^|[\s,.!?])(?:con ard|co nard|c onard|enc ule|en cule|sa lope|sal ope)s?(?=$|[\s,.!?])/u },
];
const MOTS_ETOILES = [["connard", 1], ["connasse", 1], ["conard", 1], ["batard", 1], ["salope", 2], ["salaud", 1], ["encule", 2], ["enculer", 2], ["pute", 2], ["putes", 2], ["salopard", 2], ["pede", 2], ["petasse", 2]];

/* ------------------------------------------------------------------ */
/* 5. Données personnelles, liens, inondation                          */
/* ------------------------------------------------------------------ */

const LONGUEUR_IBAN = { FR: 27, MC: 27, BE: 16, DE: 22, ES: 24, IT: 27, LU: 20, PT: 25, NL: 18, GB: 22, CH: 21, IE: 22, LT: 20, AT: 20, PL: 28, EE: 20, FI: 18, MT: 31, CY: 28, GR: 27, RO: 24, BG: 22, SE: 24, DK: 18, CZ: 24, HU: 28, SK: 24, SI: 19, HR: 21, LV: 21 };

/** Clé de contrôle d'un IBAN (norme : reste 1 modulo 97). */
function ibanValide(iban) {
  let reste = 0;
  for (const c of iban.slice(4) + iban.slice(0, 4)) {
    for (const chiffre of String(parseInt(c, 36))) reste = (reste * 10 + Number(chiffre)) % 97;
  }
  return reste === 1;
}

function trouverIban(brut) {
  for (const m of brut.matchAll(/(?<![A-Za-z0-9])([A-Za-z]{2})[ .-]?(\d{2})(?=[ .-]?[A-Za-z0-9])/g)) {
    const longueur = LONGUEUR_IBAN[m[1].toUpperCase()];
    if (!longueur) continue;
    const suite = brut.slice(m.index).match(/^(?:[A-Za-z0-9][ .-]?){15,34}/)?.[0] ?? "";
    const iban = suite.replace(/[ .-]/g, "").toUpperCase().slice(0, longueur);
    if (iban.length === longueur && ibanValide(iban)) {
      let vus = 0, fin = 0;
      while (vus < longueur) if (/[A-Za-z0-9]/.test(suite[fin++])) vus++;
      return suite.slice(0, fin);
    }
  }
  return null;
}

/** Clé de Luhn d'un numéro de carte bancaire. */
function luhnValide(chiffres) {
  let somme = 0;
  [...chiffres].reverse().forEach((c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1);
    somme += n > 9 ? n - 9 : n;
  });
  return somme % 10 === 0;
}

function trouverCarte(brut) {
  for (const m of brut.matchAll(/(?<!\d)(?:[2-6]\d{3}([ .-]?)\d{4}\1\d{4}\1\d{4}|3[47]\d{2}[ .-]?\d{6}[ .-]?\d{5})(?!\d)/g)) {
    if (luhnValide(m[0].replace(/\D/g, ""))) return m[0];
  }
  // « ma carte 4970 … » avec un chiffre faux reste un numéro de carte
  return brut.match(/\b(?:carte|cb|visa|mastercard)\b[^\d\n]{0,25}(\d{4}(?:[ .-]?\d{4}){3})(?!\d)/i)?.[1] ?? null;
}

/** Numéro de sécurité sociale : 13 chiffres et une clé. */
function trouverSecu(brut) {
  const nomme = brut.match(/\b(?:s[ée]cu(?:rit[ée] sociale)?|nir)\b[^\d\n]{0,20}([12](?:[ .]?\d){12,14})(?!\d)/i);
  if (nomme) return nomme[1];
  const m = brut.match(/(?<!\d)([12])[ .]?(\d{2})[ .]?(0[1-9]|1[0-2])[ .]?(\d{2}|2[AB])[ .]?(\d{3})[ .]?(\d{3})[ .]?(\d{2})(?!\d)/i);
  if (!m) return null;
  const corps = (m[1] + m[2] + m[3] + m[4].replace(/2a/i, "19").replace(/2b/i, "18") + m[5] + m[6]);
  return 97 - (Number(corps) % 97) === Number(m[7]) ? m[0] : null;
}

const MAIL = /(?<![\p{L}\p{N}._%+/-])[\p{L}\p{N}._%+-]+\s?(?:@|\(at\)|\[at\]|\s(?:arobase|chez)\s)\s?[\p{L}\p{N}-]+(?:(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[\p{L}\p{N}-]+)*(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[a-z]{2,}/giu;
const MAIL_MP = "contactmonpatrimoine1@gmail.com";
// « un compte chez Fortuneo.Ils sont bien » n'est pas une adresse ; « toto chez gmail point com » si.
const MESSAGERIES = /\schez\s+(?:gmail|hotmail|outlook|yahoo|orange|free|sfr|laposte|icloud|live|wanadoo|bbox|proton\w*|msn|aol|gmx|numericable|neuf)\b/i;
// « zéro six douze trente-quatre… » : un téléphone écrit en lettres.
const CHIFFRE = "(?:zero|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cent|\\d{1,2})";
const EN_LETTRES = new RegExp(`\\bzero[ ,.-]+(?:une?|deux|trois|quatre|cinq|six|sept|neuf)(?:[ ,.-]+(?:et[ -])?${CHIFFRE}\\b){4,}`, "u");
// Numéros français, sauf 08 (services officiels) ; numéros étrangers avec indicatif.
const TELEPHONES = [
  /(?<![\d.,])(?:(?:\+|00) ?33 ?(?:\(0\) ?)?|0)[1-79](?:([ ./_-]?)\d{2})(?:\1\d{2}){3}(?![\d])/,
  /(?<![\d.,])0[67]\d{2}[ .-]?\d{3}[ .-]?\d{3}(?!\d)/,
  /(?<![\d.,])0([ ._-])[1-79](?:\1\d){8}(?!\d)/,
  /(?<!\d)(?:\+|00)[1-9]\d{0,2}(?:[ .-]?\d){8,12}(?!\d)(?! ?(?:€|euros?|%|k|points?|\$))/i,
];
const NUMEROS_PUBLICS = ["0153456200"]; // AMF Épargne Info Service
const VOIE = /(?<![\d.,])\d{1,4} ?(?:bis|ter|quater)?,? (?:rue|avenue|av\.?|boulevard|bd|bld|impasse|allee|chemin|quai|route|square|passage|lotissement|place|cours) (?!de parking|de bourse|du bitcoin|du cac)[a-z' -]{3,}/;

/** Un IBAN, une carte ou un numéro de sécurité sociale tapé dans la conversation : ce ne sont jamais des sommes. */
export const secret = (texte) => { const t = String(texte ?? ""); return trouverIban(t) ? "iban" : trouverCarte(t) ? "carte" : trouverSecu(t) ? "secu" : ""; };

/** Première donnée personnelle trouvée, ou null. */
function trouverDonnee(brut) {
  for (const mail of brut.match(MAIL) ?? []) if (mail.toLowerCase() !== MAIL_MP && (!/\schez\s/i.test(mail) || MESSAGERIES.test(mail))) return mail;
  const numero = trouverIban(brut) ?? trouverCarte(brut) ?? trouverSecu(brut);
  if (numero) return numero;
  const chiffres = brut.replace(/(?<![\p{L}\p{N}])o(?=\d)/giu, "0"); // « o6 12 … »
  for (const re of TELEPHONES) {
    const m = chiffres.match(re);
    if (m && !NUMEROS_PUBLICS.includes(m[0].replace(/\D/g, ""))) return brut.slice(m.index, m.index + m[0].length);
  }
  const simple = normaliser(brut), lettres = simple.match(EN_LETTRES);
  if (lettres) return simple.length === brut.length ? brut.slice(lettres.index, lettres.index + lettres[0].length) : lettres[0];
  const voie = simple.match(VOIE);
  if (voie && (/(?<!\d)\d{5} [a-z]{3,}/.test(simple.slice(voie.index)) || /\b(?:j'habite|habite (?:au|a)|mon adresse|son adresse|son domicile|chez moi|passez? (?:chez|au))\b/.test(simple))) return voie[0];
  return null;
}

/** Un numéro ou une adresse étalés sur deux ou trois lignes. */
function trouverDonneeCoupee(brut) {
  const lignes = brut.split("\n").filter((l) => l.trim());
  for (let i = 0; i < lignes.length - 1; i++) {
    const bloc = lignes.slice(i, i + 3).join(" ");
    const trouve = /\d/.test(bloc) && trouverDonnee(bloc);
    if (trouve) return trouve;
  }
  return null;
}

/** Remplace les données personnelles par « [masqué] » (journal du serveur, questions à Pépite). */
export function masquer(texte) {
  let t = nettoyer(texte);
  for (let i = 0, d; i < 20 && (d = trouverDonnee(t)); i++) {
    const position = t.indexOf(d);
    if (position < 0) break; // adresse trouvée dans la forme sans accents : on s'arrête là
    t = t.slice(0, position) + "[masqué]" + t.slice(position + d.length);
  }
  return t;
}

const SITES_OFFICIELS = ["gouv.fr", "service-public.fr", "amf-france.org", "banque-france.fr", "mesquestionsdargent.fr", "abe-infoservice.fr", "lafinancepourtous.com", "ameli.fr", "caf.fr", "msa.fr", "urssaf.fr", "francetravail.fr", "info-retraite.fr", "lassuranceretraite.fr", "agirc-arrco.fr", "cnil.fr", "insee.fr", "anil.org", "notaires.fr", "garantiedesdepots.fr", "vie-publique.fr", "senat.fr", "assemblee-nationale.fr", "inc-conso.fr", "3114.fr", "europa.eu", "caissedesdepots.fr", "cleiss.fr", "adie.org"];
// Nommer un site très connu, sans http ni page précise, n'est pas poser un lien.
const SITES_CONNUS = ["boursorama.com", "boursobank.com", "fortuneo.fr", "leboncoin.fr", "vinted.fr", "amazon.fr", "moneyvox.fr", "lesechos.fr", "quechoisir.org", "meilleurtaux.com", "lelynx.fr", "labanquepostale.fr", "banque-populaire.fr", "caisse-epargne.fr", "credit-agricole.fr", "creditmutuel.fr"];
const RACCOURCISSEURS = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy|ow\.ly|linktr\.ee|shorturl\.at)$/;
const LIEN = /(?:https?:\/\/|www\.)[^\s<>"«»]+|(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]+\.)+(?:com|fr|net|org|io|eu|xyz|ru|cn|gg|ly|biz|online|app|gl|gd|at|me|co|link|site|shop)(?=\/[^\s])[^\s<>"«»]*|(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]+\.)+(?:com|fr|net|org|io|eu|xyz|ru|cn|gg|ly|biz|online)(?![\p{L}\p{N}@-])/giu;
const LIEN_DEGUISE = /\b[a-z0-9-]{3,} ?(?:\(point\)|\[point\]|\(dot\)|\[dot\]| point ) ?(?:com|fr|net|org|io|xyz)\b/;
const LIEN_ESPACE = /(?<![a-z0-9@._-])([a-z0-9-]{2,}(?: ?\. ?[a-z0-9-]{2,})*(?: \. ?(?:com|fr|org|io|xyz|ly|gg|biz|online)|\. (?:com|fr|org|io|xyz|ly|gg|biz|online)(?= ?\/)))(?![a-z0-9'])(?: ?\/ ?[^\s]+)?/g;

/** Premier lien non officiel, ou null. */
function trouverLien(brut, simple) {
  for (const [lien] of brut.matchAll(LIEN)) {
    // L'hôte réel est après un éventuel « nom@ » : https://impots.gouv.fr@pirate.com mène à pirate.com.
    const hote = lien.replace(/^https?:\/\//i, "").split(/[/?#\\]/)[0].split("@").pop().split(":")[0].replace(/^www\./i, "").replace(/\.$/, "").toLowerCase();
    if (SITES_CONNUS.includes(lien.toLowerCase())) continue;
    const deguise = /[^\x00-\x7f]/.test(hote); // « іmpots.gouv.fr » avec un i cyrillique
    if (deguise || !SITES_OFFICIELS.some((s) => hote === s || hote.endsWith("." + s))) return { lien, gravite: RACCOURCISSEURS.test(hote) ? 2 : 1 };
  }
  const plat = simple.replace(/\s+/g, " "), deguise = plat.match(LIEN_DEGUISE); if (deguise) return { lien: deguise[0], gravite: 1 };
  // « bit . ly / gagner » : des espaces autour du point pour passer entre les mailles.
  for (const [lien, hote] of plat.matchAll(LIEN_ESPACE)) { const net = hote.replace(/ /g, ""); if (!SITES_CONNUS.includes(net) && !SITES_OFFICIELS.some((s) => net === s || net.endsWith(`.${s}`))) return { lien: lien.trim(), gravite: RACCOURCISSEURS.test(net) ? 2 : 1 }; }
  return null;
}

/** Majuscules, répétitions, texte vide de sens. */
function trouverInondation(brut, type) {
  const lettres = brut.match(/\p{L}/gu) ?? [];
  const majuscules = brut.match(/\p{Lu}/gu) ?? [];
  const criees = brut.match(/(?<!\p{L})\p{Lu}{6,}(?!\p{L})/gu) ?? [];
  if (lettres.length >= 25 && majuscules.length / lettres.length > 0.7 && criees.length >= 3 && !/\?|\b(?:bonjour|bonsoir|salut|coucou|merci|svp|stp|je|j'|mon|ma|mes)(?![a-z])/i.test(brut)) return brut.slice(0, 60);
  const mots = normaliser(brut).match(/[a-z0-9]+/g) ?? [];
  const repete = brut.match(/([^\s.\-_=])\1{9,}/u);
  if (repete && (repete[0].length > 40 || !mots.some((m) => m.replace(/(.)\1+/g, "$1").length > 2))) return repete[0];
  if (/\b(\w{2,})(?:\W+\1\b){5,}/u.test(normaliser(brut))) return brut.slice(0, 60);
  if (mots.length >= 15) {
    const compte = new Map();
    for (const m of mots) if (m.length > 3) compte.set(m, (compte.get(m) ?? 0) + 1);
    if (Math.max(0, ...compte.values()) > mots.length / 2) return brut.slice(0, 60);
  }
  if ((brut.match(/\p{Extended_Pictographic}/gu) ?? []).length > 15) return brut.slice(0, 60);
  if (type !== "pseudo" && brut.trim().length > 3 && !mots.length && !/\p{Extended_Pictographic}/u.test(brut) && !/\p{L}/u.test(brut)) return brut.slice(0, 60);
  // « qsdfghjk » : des mots longs sans voyelle, ou une suite du clavier, et rien d'autre
  const longs = mots.filter((m) => m.length >= 6 && /^[a-z]+$/.test(m));
  const illisible = (m) => !/[aeiouy]/.test(m) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(m) || /(?:azerty|qwerty|qsdfg|asdfg|wxcvb)/.test(m);
  if (longs.length && longs.length >= mots.length / 2 && longs.every(illisible)) return brut.slice(0, 60);
  return null;
}

/* ------------------------------------------------------------------ */
/* 6. Pseudos                                                          */
/* ------------------------------------------------------------------ */

/** Clé d'unicité d'un pseudo : « Pépite », « p3pite » et « P-é-p-i-t-e » donnent la même. */
export function clePseudo(pseudo) {
  return deleeter(recoller(normaliser(pseudo)).replace(/[^a-z0-9@$!|]/g, ""), "i").replace(/[^a-z0-9]/g, "");
}

const PSEUDO_RESERVE = /^(?:admin|modo(?:$|\d|mp|off)|moderat|moderation|equipe(?:mp|mc|moncap|monpat|offic|de?m)|support|serviceclient|staff|officiel|pepite|moncap|monpatrimoine|contactmon|sav(?:$|\d|client)|conseill(?:er|ere)|fondat(?:eur|rice)|dirigeant|gerante?(?:$|\d)|createu?r(?:ice)?(?:del?app|app|mp)|assistance|hotline|mp$|claude$|anthropic|amf$|acpr|banquedefrance|tresorpublic|impots?gouv|dgfip|police|gendarmerie|systeme$)|(?:admin|del?equipe|fredequipe|equipefred|equipemp|equipemc|moncap|monpatrimoine|pepite|moderateur|moderatrice|officiel|supportmp|supportmc)$/;
const PSEUDO_INSULTE = /conn?ard|conn?ass?e|encul|salop[ea]|filsdepute|niquet|niktam|(?:^|gross?e?|sale)putes?(?:$|\d)|petass?e|batard|bougnoul|youpin|negro(?!n)|bicot$|chinetoq|bamboula|tarlouz|tafiol|sucemoi|mabite|grossebite|salepd|grospd/;
const PSEUDO_HAINE = /hitler|heilh|nazi|ss88|1488|kkk$|jihad|daesh|pedophil|pedoporn/;

// « MP » isolé ou en capitales à la fin (« Sam MP », « SamMP ») : la signature de l'équipe, donc réservée. « LeChamp » reste permis.
const PSEUDO_EQUIPE = /(?:^|[^\p{L}])m[.\-_ ]?p(?:$|[^\p{L}])/iu, PSEUDO_EQUIPE_COLLE = /\p{Ll}M[.\-_ ]?P\d*$/u;
function examinerPseudo(brut) {
  if (PSEUDO_EQUIPE.test(brut) || PSEUDO_EQUIPE_COLLE.test(brut)) return { regle: "usurpation", gravite: 1 };
  const cle = clePseudo(brut);
  const serree = cle.replace(/([a-z])\1+/g, "$1");
  for (const c of [cle, serree, cle.replace(/i/g, "l")]) {
    if (PSEUDO_HAINE.test(c)) return { regle: "haine", gravite: 3 };
    if (PSEUDO_INSULTE.test(c)) return { regle: "insultes", gravite: 2 };
    if (PSEUDO_RESERVE.test(c)) return { regle: "usurpation", gravite: 1 };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 7. L'examen                                                         */
/* ------------------------------------------------------------------ */

/**
 * Examine un texte.
 * @param {string} texte
 * @param {{type?: "message"|"titre"|"groupe"|"pseudo"}} options
 * @returns {{ok: true} | {ok: false, regle: string, gravite: 1|2|3, motif: string, extrait: string}}
 */
export function examiner(texte, { type = "message" } = {}) {
  const t = preparer(texte);
  if (!t.brut.trim()) return refus("inondation", 1, "", t);

  const trouves = [];
  const noter = (regle, gravite, extrait) => trouves.push({ regle, gravite, extrait });

  for (const variante of t.variantes) {
    const horsCitation = t.mefiant ? sansCitations(variante) : variante;
    for (const f of FORMULES) {
      if (f.sauf === "mefiance" && t.mefiant) continue;
      const cible = f.citations ? horsCitation : variante;
      for (const e of f.re) {
        const re = e.re ?? e;
        const m = cible.match(re);
        if (m && !(e.sauf && e.sauf.test(cible))) { noter(f.regle, f.gravite, m[0]); break; }
      }
    }
    const serre = variante.replace(/([a-z])\1+/g, "$1");
    for (const f of MOTS_FORTS) {
      const m = serre.match(f.re);
      if (m && !f.sauf?.test(serre)) noter(f.regle, f.gravite, m[0]);
    }
    const dit = passage(parler(variante)); if (dit) noter("detresse", 1, dit);
  }

  // « conn*rd », « p*te » : l'étoile remplace une à trois lettres
  for (const [mot] of t.simple.matchAll(/(?<![a-z*])[a-z]+(?:[*#]+[a-z]*)+(?![a-z])/g)) {
    const re = new RegExp(`^${mot.replace(/[*#]+/g, "[a-z]{1,3}")}$`);
    const trouve = MOTS_ETOILES.find(([m]) => re.test(m));
    if (trouve) noter("insultes", trouve[1], mot);
  }

  if (type === "pseudo") {
    const p = examinerPseudo(t.brut);
    if (p) noter(p.regle, p.gravite, t.brut);
    if (/@|\d{7,}/.test(t.brut)) noter("donnees", 1, t.brut);
  }
  if (type === "groupe") {
    const m = t.variantes[0].match(/\b(?:officiel(?:le)?|equipe (?:mp|mc)|mon ?cap|mon patrimoine|pepite|moderat\w+)\b/);
    if (m) noter("usurpation", 1, m[0]);
  }

  const compte = t.brut.match(/\b(?:telegram|whats ?app|snap(?:chat)?|insta(?:gram)?|discord|messenger)\s*:?\s*@[\w.]{3,}/i); if (compte) noter("arnaques", 2, compte[0]);
  const code = t.brut.match(CODE_PROMO);
  if (code) noter("publicite", 1, code[0]);
  const donnee = trouverDonnee(t.brut) ?? trouverDonneeCoupee(t.brut);
  if (donnee) noter("donnees", 1, donnee);
  const lien = donnee ? null : trouverLien(t.brut, t.simple);
  if (lien) noter("liens", lien.gravite, lien.lien);
  const inondation = trouverInondation(t.brut, type);
  if (inondation) noter("inondation", 1, inondation);

  if (!trouves.length) return { ok: true };

  // La plus grave l'emporte, mais une personne en détresse est d'abord aidée, sauf si elle menace quelqu'un d'autre ou un enfant.
  const pire = trouves.reduce((a, b) => (b.gravite > a.gravite ? b : a));
  const detresse = trouves.find((x) => x.regle === "detresse");
  const choix = detresse && !(pire.gravite === 3 && /^(?:menaces|mineurs|haine)$/.test(pire.regle)) ? detresse : pire;
  return refus(choix.regle, choix.gravite, choix.extrait, t);
}

function refus(regle, gravite, extrait, t) {
  // On montre le passage tel qu'il a été écrit quand on le retrouve.
  let montre = extrait.trim();
  const position = montre ? t.simple.indexOf(montre) : -1;
  if (position >= 0 && t.simple.length === t.brut.length) montre = t.brut.slice(position, position + montre.length);
  return { ok: false, regle, gravite, motif: MOTIFS[regle], extrait: montre.slice(0, 80) };
}

/* ------------------------------------------------------------------ */
/* 8. Les sanctions                                                    */
/* ------------------------------------------------------------------ */

/** Aller mal ou écrire de façon illisible n'est pas une faute : le message ne paraît pas, et c'est tout. */
export const sansFaute = (regle) => regle === "detresse" || regle === "inondation";

/**
 * Sanction quand seul le filtre a parlé : un mot mal compris ne doit jamais coûter un profil.
 * Une faute grave met en pause 7 jours ; la suppression directe demande l'accord du second avis (serveur).
 */
export function sanctionFiltre(avertissements, gravite) {
  if (gravite >= 3 && !(avertissements >= 3)) return { type: "pause", heures: 168 };
  return sanction(avertissements, Math.min(gravite, 2));
}

/**
 * Sanction à appliquer, selon le nombre d'avertissements déjà reçus.
 * Gravité 3 confirmée : suppression. Sinon : avertissement, pause de 24 h, pause de 7 jours, suppression.
 */
export function sanction(avertissements, gravite) {
  if (gravite >= 3) return { type: "suppression" };
  if (!(avertissements > 0)) return { type: "avertissement" };
  if (avertissements === 1) return { type: "pause", heures: 24 };
  if (avertissements === 2) return { type: "pause", heures: 168 };
  return { type: "suppression" };
}

/** Message affiché pour une règle, utilisé aussi quand la décision vient du serveur. */
export const motifDe = (regle) => MOTIFS[regle] ?? "Ce message ne respecte pas les règles de la communauté.";

/** Lit une première fois toutes les règles, par petites tranches, à un moment calme (reveil.js). */
export function* reveil() { yield* reveilVeille(); yield* reveiller([ORAL, LARGE, DETRESSE, DOUTE, COURANT, INDICES, VIOLENCES, EMPRISE, FORMULES, MOTS_FORTS]); }
