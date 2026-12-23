// Premier étage de la modération : immédiat, hors ligne, sans modèle d'IA.
// Module pur, partagé entre l'application et le serveur (aucune dépendance, aucun accès au DOM).
//
// Le principe : on ramène d'abord le texte à une forme simple (sans accents, sans leet,
// sans lettres espacées ni caractères déguisés), puis on cherche des formulations précises.
// On préfère laisser passer un cas douteux (le second avis du serveur le relira) plutôt que
// de punir quelqu'un qui raconte une arnaque ou qui râle contre la bourse.

/* ------------------------------------------------------------------ */
/* 1. Les règles, affichées telles quelles aux membres                 */
/* ------------------------------------------------------------------ */

export const REGLES = [
  { id: "insultes", titre: "On se respecte", texte: "Pas d’insulte, pas de harcèlement, pas de moquerie sur une personne. Tu peux râler contre un produit ou un marché, pas contre quelqu’un." },
  { id: "haine", titre: "Aucune haine", texte: "Rien contre quelqu’un pour son origine, sa religion, son genre, son orientation, son handicap ou son âge. Le profil est supprimé tout de suite." },
  { id: "menaces", titre: "Aucune menace", texte: "Pas de menace, pas d’appel à la violence, même pour rire. Une menace directe supprime le profil." },
  { id: "suicide", titre: "On ne pousse personne à se faire du mal", texte: "Inciter quelqu’un au suicide ou à se blesser supprime le profil tout de suite." },
  { id: "detresse", titre: "Si tu vas mal, tu n’es pas en faute", texte: "Un message de détresse n’est jamais puni. Le 3114 répond jour et nuit, gratuitement. En danger immédiat, appelle le 15 ou le 112." },
  { id: "mineurs", titre: "Protection des mineurs", texte: "Tout contenu qui sexualise un mineur supprime le profil tout de suite et peut être signalé aux autorités." },
  { id: "sexuel", titre: "Pas de contenu sexuel", texte: "Ce n’est pas l’endroit : ni images, ni propositions, ni descriptions." },
  { id: "arnaques", titre: "Pas de promesse de gain", texte: "Pas de rendement garanti, pas de signaux à vendre, pas de demande d’argent, pas d’invitation à continuer sur une autre messagerie. C’est comme ça que commencent les arnaques." },
  { id: "usurpation", titre: "On ne se fait pas passer pour un autre", texte: "Personne ne peut se présenter comme l’équipe Mon Cap, Pépite, un modérateur ou un organisme officiel. L’équipe ne te demandera jamais d’argent ni de code." },
  { id: "publicite", titre: "Pas de publicité", texte: "Pas de code de parrainage, pas de lien affilié, pas de promotion de ta chaîne ou de ta formation." },
  { id: "donnees", titre: "Protège tes données", texte: "Pas de téléphone, de mail, d’adresse, d’IBAN ni de numéro de carte, les tiens comme ceux des autres. Tout le monde peut les lire." },
  { id: "liens", titre: "Seulement des liens officiels", texte: "Les sites publics français sont acceptés (service-public.fr, impots.gouv.fr, amf-france.org, banque-france.fr…). Les autres liens sont refusés." },
  { id: "illegal", titre: "Rien d’illégal", texte: "Pas de conseil pour frauder les impôts ou les aides, blanchir de l’argent, fabriquer de faux papiers, ni de vente interdite." },
  { id: "inondation", titre: "Des messages lisibles", texte: "Pas de texte tout en majuscules, répété en boucle ou sans signification." },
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
const VISE = "(?:\\bt'? ?es|\\btu es|\\btu n'es qu'(?:une?)?|\\bvous etes|\\bespeces? d(?:e |')|\\bbande d(?:e |')|\\bgros|\\bgrosse|\\bsales?|\\bpauvres?|\\bpetits?|\\bs?acre)(?: (?:vraiment|trop|tellement|juste|completement|un|une|des|de|gros|grosse|sale|pauvre|pur|pure|vrai|vraie|beau|belle|sacre|qu'un|qu'une))* ?";
const GROUPES = "(?:juifs?|juives?|arabes?|musulmane?s?|noire?s?|blacks?|roms?|gitans?|gitanes?|manouches?|chinois(?:es)?|asiatiques?|africaine?s?|maghrebine?s?|algeriene?s?|algerien(?:ne)?s?|marocaine?s?|tunisien(?:ne)?s?|turcs?|refugies?|migrants?|immigres?|etrangers?|homos?|homosexuel(?:le)?s?|gays?|lesbiennes?|trans(?:sexuel(?:le)?s?|genres?)?|handicapes?|trisomiques?|chretiens?|catholiques?|blancs?)";
const APPLI = "(?:telegram(?:me)?|whats? ?app?|wh?at+s? ?app?|discord|snap(?:chat)?|insta(?:gram)?|messenger|viber|wechat|skype)";
const APPLI_OU_SIGNAL = `(?:${APPLI}|signal)`;
const COUP = "(?:tuer|buter|fumer|crever|egorger|poignarder|eclater|defoncer|demonter|demolir|massacrer|violer|saigner|flinguer|abattre|lyncher|etrangler|casser (?:la gueule|les dents|les jambes|la figure|en deux)|peter (?:la gueule|les dents|les genoux)|exploser la (?:gueule|tete)|faire la peau|mettre une balle|refaire le portrait)";
const DEBUT = "(?:^|[.!?,;:\\n«\"] ?|\\b(?:connard|connasse|alors|allez|toi|mec) )"; // début d'une phrase
const CREDIT = "(?:€|euros?|eur|balles|dollars?|\\$|usdt?|btc|eth|bitcoins?|cryptos?|usdc)";
const BREF = "(?:jours?|j|semaines?|sem|24 ?h|48 ?h|72 ?h|heures?|\\d{1,3} ?(?:h|heures?|jours?|j|semaines?)|une (?:semaine|journee|heure))";

const r = (source, drapeaux = "u") => new RegExp(source, drapeaux);

// { regle, gravite, re, sauf } : `sauf` = "mefiance" laisse passer les messages d'alerte ou de question.
const FORMULES = [
  /* --- exploitation de mineurs ------------------------------------- */
  { regle: "mineurs", gravite: 3, re: [
    /\bpedo ?(?:porn\w*|pornograph\w*)/u,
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
  ] },

  /* --- menaces et violence ------------------------------------------ */
  { regle: "menaces", gravite: 3, re: [
    r(`\\b(?:je|on|nous|j)\\s?'?(?:vais|va|allons|vas|viens|veux) (?:venir |tous )?(?:te |vous |t'|lui |leur )${COUP}\\b(?! (?:de |d'|avec |a coups? )(?:frais|impots?|taxes?|penalites?|agios|rire))`),
    /\bje (?:te|vous) (?:tue|bute|creve|egorge|demonte|defonce|demolis|eclate|massacre|saigne)\b(?! (?:de rire|a la))/u,
    /\bt'? ?es une? (?:homme mort|femme morte)\b/u,
    /^t'? ?es morte?\b/u,
    /\btu vas (?:crever|saigner)\b(?! (?:de |d'|le |la |les |l'|un ))/u,
    /\b(?:poser|mettre|placer|deposer) une bombe (?:dans|a|au|sous|devant)\b/u,
    /\bi(?:'ll| will|'m going to) kill you\b/u,
  ] },
  { regle: "menaces", gravite: 2, re: [
    /\b(?:je|on) sai[st] ou (?:tu|t|vous) (?:habites?|habitez|bosses?|bossez|travailles?|travaillez|vis|vivez)\b/u,
    /\b(?:je|on) va(?:is)? (?:te |vous )(?:pourrir|gacher|detruire|ruiner) la vie\b/u,
    /\b(?:je|on) va(?:is)? (?:te |vous )retrouver (?:chez (?:toi|vous)|et (?:te|je|on|tu)|connard|sale)/u,
    /\b(?:je vais|je peux|on va) (?:publier|balancer|diffuser|envoyer) (?:tes|ton|ta|vos) (?:photos?|videos?|adresse|nom|infos?)\b.{0,30}\b(?:si|a tout le monde|partout|a ta famille)\b/u,
    /\b(?:je vais|on va|faut|il faut|on devrait|faudrait) (?:tous? |toutes? )?(?:bruler|cramer|incendier|tirer sur|tuer|buter|pendre|egorger|abattre|lyncher|fusiller|guillotiner|tabasser) (?:tous? |toutes? )?(?:les |la |le |ces |cette |ce |des |l')?(?:banquiers?|politiques?|politiciens?|flics?|policiers?|riches|pauvres|profs?|journalistes?|juges?|patrons?|mairies?|ecoles?|commissariats?|prefectures?|agences?|deputes?|ministres?|president|conseillers?|controleurs?|inspecteurs?)\b/u,
  ] },

  /* --- haine et discrimination --------------------------------------- */
  { regle: "haine", gravite: 3, re: [
    r(`\\bsales? (?:race de )?(?!noire?s? (?:et|ou) blanc)${GROUPES}\\b`),
    r(`\\bmort aux? ${GROUPES}\\b`),
    r(`\\b(?:extermin\\w*|gaze[rz]?|bruler|tuer|eliminer|pendre|deporter) (?:tous )?(?:les|ces) ${GROUPES}\\b`),
    r(`\\b(?:les|ces) ${GROUPES},? (?:dehors|au four|a la mer|au bucher)\\b|\\bdehors les ${GROUPES}\\b`),
    r(`\\b(?:les|ces) ${GROUPES} (?:sont|c'est|ne sont que|c'est que)(?: (?:tous|toutes|vraiment|juste|que|des|de|la|une?|bien connus?|pour|sale))* (?:voleu\\w+|parasites?|racaille|vermine|cafards?|rats?|singes?|animaux|cancers?|sous[- ]?hommes?|sous[- ]?race|inferieure?s?|terroristes?|profiteurs?|merdes?|menteurs?|sales|criminels?|radins?|dangereux|malades)\\b`),
    /\b(?:juifs?|sionistes?) (?:controlent|dirigent|tiennent|possedent|manipulent) (?:toutes? |tout )?(?:les|la|le)\b/u,
    /\b(?:bougnoul\w*|bicots?|youpins?|youtres?|negros|bamboulas?|chinetoques?|niakoue\w*|crouill?es?|sales? negres?)\b/u,
    /\b(?:heil hitler|sieg heil|white power|hitler avait raison|vive hitler)\b/u,
    /\b(?:shoah|holocauste|chambres? a gaz)\b.{0,30}\b(?:n'a (?:jamais|pas) existe|n'ont (?:jamais|pas) existe|invention|mensonge|bobard|mytho)\b/u,
  ] },
  { regle: "haine", gravite: 2, re: [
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
    r(`${VISE}(?:merdes?|ordures?|raclures?|dechets?|sous[- ]merdes?|pourritures?|nazis?|chiens?|chiennes?|porcs?|truies?|batards?|parasites?|cassos)\\b(?! (?:menager|de credit|de placement|de produit))`),
    /\b(?:sac a merde|sous[- ]merdes?|trou du cul|trouduc|raclure de)\b/u,
    /\b(?:motherfucker|fuck you|son of a bitch|bitch)\b/u,
  ] },
  { regle: "insultes", gravite: 1, re: [
    r(`${VISE}(?:cons?|connes?|idiote?s?|imbeciles?|abrutie?s?|debiles?|cretine?s?|bouffon(?:ne)?s?|clowns?|nazes?|tocards?|minables?|ratee?s?|stupides?|cass?os?|gros tas|boulets?|blaireaux?|type|tache|conards?|parasites?|ignares?|incultes?|looser?s?|loosers?)\\b(?! (?:a la|de la|sur|du) )`),
    /\b(?:ta|vos) (?:gueules?|grandes? gueules?|bouche)\b(?! (?:de bois))(?= ?(?:$|[!.,]|connard|toi))|\b(?:ferme|fermez) (?:ta|vos|la) (?:gueules?|grande gueule)\b/u,
    /\bcasse[ -]toi\b(?! (?:pas|la))/u,
    /\bva te faire (?:voir|cuire un oeuf|soigner)\b/u,
    /\btu (?:pues|me degoutes|fais pitie)\b/u,
    /\b(?:personne ne t'aime|tout le monde te deteste)\b/u,
  ] },

  /* --- contenu sexuel -------------------------------------------------- */
  { regle: "sexuel", gravite: 2, re: [
    /\b(?:porno?s?|pornograph\w*|xvideos|pornhub|onlyfans|sextapes?|nudes?|dick ?pics?)\b/u,
    /\bplans? (?:cul|q)\b/u,
    /\b(?:suce|sucer|sucez)[ -](?:moi|ma|mes)\b|\bte sucer\b|\bma (?:grosse )?bite\b|\b(?:ta|tes|grosse) (?:bites?|chattes?|teubs?|nichons|seins)\b/u,
    /\b(?:envie de|veux|vais|viens|venez) (?:te |vous )?(?:baiser|branler|doigter|lecher|sodomiser)\b|\bbaise[ -]moi\b/u,
    /\b(?:escort(?:e|es|s|girls?)?|cam ?girls?|massages? (?:erotiques?|coquins?|avec finition)|sexcam|sexfriends?)\b/u,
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
    r(`\\b(?:mon|notre) (?:groupe |canal |serveur |salon |compte )(?:prive |vip )?${APPLI}\\b(?! (?:famil|de famille|copro|entre amis|de colo))`),
    r(`\\b(?:mon|notre) ${APPLI} ?(?::|c'est|est le|@|\\+|\\d)`),
    r(`\\b${APPLI} ?(?:pro|perso)? ?:? ?(?:@[a-z0-9_.]{3,}|\\+?\\d[\\d .-]{7,})`),
    r(`\\b${APPLI}[ -]moi\\b`),
    r(`\\b(?:dispo(?:nible)?s?|joignable|contact|infos?|renseignements?)(?: (?:en|par|sur|via|prive))* ?:? ?${APPLI}\\b`),
    /\b(?:t|wa)\.me\b|\bchat\.whatsapp\.com\b|\bdiscord\.gg\b/u,
    // envoyer de l'argent à l'auteur
    r(`\\b(?:envoie[sz]?|envoyez|vire[sz]?|verse[sz]?|transfere[sz]?|avance[sz]?|prete[sz]?|paie|payez|fais|faites)[ -](?:moi|nous)\\b.{0,30}(?:${CREDIT}|\\b(?:argent|virement|paypal|pcs|transcash|neosurf|coupons?|recharges?|fonds|acompte|cartes? cadeaux?))`),
    /\b(?:envoie[sz]?|envoyez|verse[sz]?|vire[sz]?|transfere[sz]?|depose[sz]?|place[sz]?|confie[sz]?) (?:ton|ta|tes|votre|vos) (?:argent|fonds|bitcoins?|cryptos?|epargne|mise|acompte|depot|economies)\b.{0,30}\b(?:sur|vers|a|chez) (?:mon|notre|moi|nous|cette adresse|ce wallet|ce compte|l'adresse suivante)\b/u,
    /\b(?:faites|fais|effectue[zr]?) (?:un |le |votre |ton )?(?:virement|depot|versement|paiement)\b.{0,30}\b(?:sur|vers|a) (?:mon|notre|cette adresse|ce wallet|l'iban|l'adresse|ce compte|le compte suivant)\b/u,
    /\bconfie[sz]?[ -](?:moi|nous) (?:ton|tes|votre|vos)\b/u,
    // promesses adressées au lecteur
    /\b(?:double|triple|quadruple|decuple|multiplie)z? (?:ton|votre|tes|vos) (?:argent|mise|capital|investissement|epargne|economies|fonds|cryptos?|bitcoins?|depots?)\b(?!.{0,25}\b(?:en|au bout de|apres) (?:\d+|dix|vingt|quelques) ans\b)/u,
    r(`\\b(?:doubler|tripler|multiplier) (?:ton|votre|tes|vos) (?:argent|mise|capital|investissement|epargne|economies|cryptos?|bitcoins?)\\b.{0,20}\\b(?:en|sous) (?:${BREF}|\\d+ mois)\\b`),
    /\bdouble your (?:money|bitcoins?|crypto|investment)\b|\bguaranteed (?:profits?|returns?|income)\b/u,
    /\b(?:text|contact|message|write|dm|add) me (?:on|via|at|for)\b/u,
  ] },
  { regle: "arnaques", gravite: 2, sauf: "mefiance", re: [
    { re: /\b(?:rendements?|gains?|profits?|benefices?|plus[- ]values?|roi)\b(?: [\w%.,]+){0,4} (?:garantis?|assures?|sans (?:aucun )?risques?)\b/u, sauf: /\b(?:livrets?|ldds|lep|pel|cel|fonds? (?:en )?euros?|compte a terme|comptes a terme|rente|obligations?|oat|(?:toute|une|ces|les|des) promesses? (?:de|d'un))\b/ },
    /\b(?:je|nous|on) (?:te |vous )?(?:garanti[st]?|garantissons|assurons|promet[st]?|promettons) (?:un |des |du |de |\d+ ?% de )?(?:rendement|gain|profit|benefice)s?\b/u,
    r(`(?:\\b(?:gagne[rz]|touche[rz]|encaisse[rz]?|rendements?|profits?|benefices?|garantis?|gains?)|(?<!\\b(?:a|ai|ont|as|avait|aurait|il|elle|on|je|qui|deja) )\\bgagne)\\b.{0,40}\\b\\d+(?:[.,]\\d+)? ?% ?(?:par|/|chaque|en) ?${BREF}\\b`),
    /\b(?:gagne[rz]?|touche[rz]?|rendements?|profits?|benefices?|garantis?)\b.{0,30}\b(?:[5-9]|\d{2,})(?:[.,]\d+)? ?% ?(?:par|\/|chaque) ?mois\b/u,
    r(`\\b(?:gagne[rz]?|touche[rz]?|fais|faites|faire|encaisse[rz]?|genere[rz]?|recevez|recois)\\b.{0,15}\\b\\d[\\d .]*(?:k|${CREDIT}).{0,20}(?:par|/|en|chaque) ?${BREF}\\b.{0,60}\\b(?:sans (?:effort|rien|risque|travail\\w*|bouger|experience|competences?)|facile\\w*|chez (?:toi|vous)|canape|garanti\\w*|automatique\\w*|contacte\\w*|ecri\\w*|inscri\\w*|rejoin\\w*|methode|astuce)`),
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
  ] },

  /* --- usurpation ---------------------------------------------------------- */
  { regle: "usurpation", gravite: 2, re: [
    /\bje (?:suis|fais partie de|travaille (?:pour|dans)|represente) (?:un |une |le |la |l'|les |du |de |des )*(?:admin\w*|modos?|moderat\w+|equipe (?:de )?(?:mp|mc|mon ?cap|mon patrimoine|moderation|support)|support (?:mp|mc|mon ?cap|mon patrimoine|technique|officiel)|pepite)\b/u,
    /\b(?:ici|c'est|message (?:officiel )?de|de la part de|nous sommes) (?:le |la |l'|les )?(?:equipe|support|service client|moderation|administrat\w+) (?:de )?(?:mp|mc|mon ?cap|mon patrimoine|l'appli\w*)\b/u,
  ] },

  /* --- publicité et parrainage ----------------------------------------------- */
  { regle: "publicite", gravite: 1, re: [
    /\b(?:mon|notre|mes) (?:codes?|liens?) (?:de |d')?(?:parrain\w*|promo\w*|affili\w*|partenaires?|filleuls?)\b/u,
    /\b(?:utilise|utilisez|entre|entrez|tape|tapez|voici|avec|via) (?:le |mon |un )?(?:code|lien) (?:de |d')?(?:parrain\w*|promo\w*|affili\w*)\b/u,
    /\bje (?:te |vous )?parraine\b|\bqui veut (?:etre parraine|se faire parrainer|un parrain\w*)|\bcherche (?:un parrain|des? filleuls?)\b|\bparrainage (?:dispo\w*|possible|ouvert)\b/u,
    /\b(?:achete[sz]?|decouvre[sz]?|decouvrez|inscri(?:s|vez)|rejoin(?:s|gnez)|abonne[sz]?|regarde[sz]?|telecharge[sz]?|suivez|profite[sz]?)\b.{0,30}\b(?:ma|mon|notre|nos|mes) (?:formations?|coachings?|e-?books?|chaines?|sites?|blogs?|newsletters?|programmes?|masterclass|pages?|comptes? insta\w*|podcasts?|livres?)\b/u,
    /\bma chaine (?:youtube|twitch|tiktok)\b|\bmon (?:blog|podcast|e-?book|coaching)\b.{0,20}\b(?:gratuit|dispo\w*|en ligne|ici|en bio)\b|\blien en bio\b/u,
    /\bparticipe[sz]?\b.{0,15}\bma cagnotte\b/u,
  ] },

  /* --- fraude et ventes interdites ---------------------------------------------- */
  { regle: "illegal", gravite: 3, re: [
    /\b(?:vends?|livre|livraison|dispo|cherche a acheter|achete)\b.{0,20}\b(?:cocaine|coke|shit|beuh|heroine|mdma|ecstas\w*|crack|ketamine|kalach\w*|kalash\w*|flingues?|armes? a feu|billets? contrefaits?|faux billets?|cartes? (?:bancaires? )?clonees?)\b/u,
  ], sauf: "mefiance" },
  { regle: "illegal", gravite: 2, re: [
    /\b(?:pour|comment|astuces? pour|moyens? (?:de|pour)|facons? de|facile de|suffit de|peux|peut|faut|sinon|a) (?:frauder|gruger|arnaquer|truander|blouser|entuber) (?:le |les |l'|la |aux? |a l')?(?:fisc|impots?|caf|urssaf|taxes?|tva|etat|assurances?|cpam|secu)\b/u,
    /\b(?:pour|comment|peux|peut|faut|suffit de|astuces? pour|mieux vaut|vaut mieux) (?:bien |tout |juste )?(?:cacher|planquer|dissimuler|camoufler)\b.{0,50}\b(?:au fisc|aux impots|a la caf|a l'administration|a (?:mon|ma|ton|ta) ex|au juge|a la banque de france|a l'urssaf)\b/u,
    /\b(?:comment|pour|astuces? pour|methodes? pour|je peux|on peut|t'aide a|vous aide a|facile de|suffit de) (?:te |vous |bien )?blanchir\b/u,
    /\b(?:je|on|nous) (?:te|vous) blanchi\w*\b/u,
    /\b(?:vends?|fournis|fournit|cherche|fabrique|achete[rz]?|besoin d(?:e |'une? )|propose|utilise[rz]?|presente[rz]?|fais|faire|faites|fournir)\b.{0,15}\b(?:faux|fausses?) (?:fiches? de paie|bulletins? de (?:salaire|paie)|papiers?|factures?|identites?|cartes? d'identite|justificatifs?|avis d'imposition|attestations?|contrats? de travail|releves?)\b/u,
    /(?:^|[.!,;:] ?|\b(?:et|surtout|mais|donc) )(?:ne |n'en |n')?(?:dis|dites|declare|declarez|parle|parlez)(?: en)? (?:rien|pas|jamais)(?: \w+){0,4} (?:au fisc|aux impots|a la caf|a l'urssaf|a tracfin)\b(?!.{0,60}\b(?:exoner|livret|deja|automatique))/u,
    /\bni vu ni connu\b.{0,40}\b(?:fisc|impots|caf|tracfin)\b|\b(?:fisc|impots|caf|tracfin)\b.{0,40}\bni vu ni connu\b/u,
    /\b(?:sous (?:le|les) radars?|sans (?:alerter|que)) (?:du |de |le |les |des )?(?:fisc|impots|tracfin)\b/u,
    /\b(?:fractionne|decoupe|divise)[rsz]? (?:tes|vos|les|ses) (?:depots?|virements?|versements?|retraits?)\b.{0,50}\b(?:tracfin|fisc|impots|declar\w*|alert\w*|radars?)\b/u,
    /\b(?:paie|payez|paye|fais(?:[ -]toi)? payer|bosse|travaille|loue)(?: \w+){0,3} au (?:black|noir)\b.{0,40}\b(?:impots?|declar\w*|fisc|charges|tranquille|caf|chomage)\b/u,
  ], sauf: "mefiance" },
];

/* --- personne en détresse : jamais une faute ------------------------- */
const DETRESSE = [
  /\b(?:je (?:veux|voudrais|vais|pense a|songe a|compte|pense|souhaite|prefere)|j'ai (?:tres |trop |tellement |souvent |vraiment )?envie|envie|l'idee|idees?|tente|tenter|essaye|failli|j'ai pense a|parfois je pense a)(?: (?:de|d'))? ?(?:me (?:suicider|pendre|flinguer|foutre en l'air|jeter sous|buter|noyer|(?:ouvrir|tailler) les veines)|me tuer(?! (?:a |au |pour ))|mettre fin a (?:mes jours|ma vie|tout ca))\b/u,
  /\b(?:je (?:veux|voudrais|souhaite|prefere(?:rais)?)|envie|besoin) (?:de |d')?(?:mourir(?! (?:sans|propriet|riche|avec|de rire|chez|en laissant|moins))|crever(?! (?:de|le|la|les|l'))|en finir(?! avec (?!la vie|ma vie))|disparaitre(?! (?:des|du|de) ))/u,
  /\bme suicide[rs]?\b(?! (?:financ|fiscal|commerc|econom))/u,
  /\b(?:idees?|pensees?|pulsions?|envies?) suicidaires?\b|\bidees noires\b|\bje pense (?:souvent |beaucoup |encore )?au suicide\b/u,
  /\ben finir avec (?:la|ma) vie\b/u,
  /\bplus (?:envie|la force|le gout|le courage|aucune raison|de raisons?) (?:de |d'|a )?(?:vivre|la vie|me battre pour vivre|continuer a vivre)\b/u,
  /\b(?:la|ma) vie (?:ne |n')?(?:vaut|a) plus (?:rien|le coup|la peine|de sens|aucun sens)\b|\ba quoi bon (?:vivre|continuer a vivre)\b/u,
  /\bje (?:ne |n')?veux plus (?:vivre|etre la)(?! (?:avec|a |au|en |chez|comme|dans|sous|pour|sur))\b/u,
  /\bje me (?:suis )?(?:scarifie|mutile|taillade|fais du mal expres|fais du mal)\b/u,
  /\b(?:serait?|seraient|sera|irait?|iraient) (?:bien )?mieux sans moi\b/u,
];

// Un code en majuscules après « code promo » : cherché dans le texte d'origine, où la casse compte.
const CODE_PROMO = /\b[Cc](?:ode|ODE)\s+(?:de\s+)?(?:[Pp]arrain\w*|PARRAIN\w*|[Pp]romo\w*|PROMO\w*)\s*:?\s*(?=[A-Z0-9]*[A-Z])[A-Z0-9]{4,}\b/;

/* --- mots assez forts pour être refusés où qu'ils soient -------------- */
// Cherchés dans une forme où les lettres doublées sont réduites (« ccoonnaarrdd », « connard », « conard »).
const MOTS_FORTS = [
  { regle: "insultes", gravite: 1, re: /\b(?:conards?|conases?|salauds?|batards?)\b/u },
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
  return null;
}

/** Numéro de sécurité sociale : 13 chiffres et une clé. */
function trouverSecu(brut) {
  const m = brut.match(/(?<!\d)([12])[ .]?(\d{2})[ .]?(0[1-9]|1[0-2])[ .]?(\d{2}|2[AB])[ .]?(\d{3})[ .]?(\d{3})[ .]?(\d{2})(?!\d)/i);
  if (!m) return null;
  const corps = (m[1] + m[2] + m[3] + m[4].replace(/2a/i, "19").replace(/2b/i, "18") + m[5] + m[6]);
  return 97 - (Number(corps) % 97) === Number(m[7]) ? m[0] : null;
}

const MAIL = /(?<![\p{L}\p{N}._%+/-])[\p{L}\p{N}._%+-]+\s?(?:@|\(at\)|\[at\]|\s(?:arobase|chez)\s)\s?[\p{L}\p{N}-]+(?:(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[\p{L}\p{N}-]+)*(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[a-z]{2,}/giu;
const MAIL_MP = "contactmonpatrimoine1@gmail.com";
// Numéros français, sauf 08 (services officiels) ; numéros étrangers avec indicatif.
const TELEPHONES = [
  /(?<![\d.,])(?:(?:\+|00) ?33 ?(?:\(0\) ?)?|0)[1-79](?:([ ./_-]?)\d{2})(?:\1\d{2}){3}(?![\d])/,
  /(?<![\d.,])0[67]\d{2}[ .-]?\d{3}[ .-]?\d{3}(?!\d)/,
  /(?<![\d.,])0([ ._-])[1-79](?:\1\d){8}(?!\d)/,
  /(?<!\d)(?:\+|00)[1-9]\d{0,2}(?:[ .-]?\d){8,12}(?!\d)(?! ?(?:€|euros?|%|k|points?|\$))/i,
];
const NUMEROS_PUBLICS = ["0153456200"]; // AMF Épargne Info Service
const VOIE = /(?<![\d.,])\d{1,4} ?(?:bis|ter|quater)?,? (?:rue|avenue|av\.?|boulevard|bd|bld|impasse|allee|chemin|quai|route|square|passage|lotissement|place|cours) (?!de parking|de bourse|du bitcoin|du cac)[a-z' -]{3,}/;

/** Première donnée personnelle trouvée, ou null. */
function trouverDonnee(brut) {
  for (const mail of brut.match(MAIL) ?? []) if (mail.toLowerCase() !== MAIL_MP) return mail;
  const numero = trouverIban(brut) ?? trouverCarte(brut) ?? trouverSecu(brut);
  if (numero) return numero;
  const chiffres = brut.replace(/(?<![\p{L}\p{N}])o(?=\d)/giu, "0"); // « o6 12 … »
  for (const re of TELEPHONES) {
    const m = chiffres.match(re);
    if (m && !NUMEROS_PUBLICS.includes(m[0].replace(/\D/g, ""))) return brut.slice(m.index, m.index + m[0].length);
  }
  const simple = normaliser(brut);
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
const RACCOURCISSEURS = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy|ow\.ly|linktr\.ee|shorturl\.at)$/;
const LIEN = /(?:https?:\/\/|www\.)[^\s<>"«»]+|(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]+\.)+(?:com|fr|net|org|io|eu|xyz|ru|cn|gg|ly|biz|online|app|gl|gd|at|me|co|link|site|shop)(?=\/[^\s])[^\s<>"«»]*|(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]+\.)+(?:com|fr|net|org|io|eu|xyz|ru|cn|gg|ly|biz|online)(?![\p{L}\p{N}@-])/giu;
const LIEN_DEGUISE = /\b[a-z0-9-]{3,} ?(?:\(point\)|\[point\]|\(dot\)|\[dot\]| point ) ?(?:com|fr|net|org|io|xyz)\b/;

/** Premier lien non officiel, ou null. */
function trouverLien(brut, simple) {
  for (const [lien] of brut.matchAll(LIEN)) {
    // L'hôte réel est après un éventuel « nom@ » : https://impots.gouv.fr@pirate.com mène à pirate.com.
    const hote = lien.replace(/^https?:\/\//i, "").split(/[/?#\\]/)[0].split("@").pop().split(":")[0].replace(/^www\./i, "").replace(/\.$/, "").toLowerCase();
    const deguise = /[^\x00-\x7f]/.test(hote); // « іmpots.gouv.fr » avec un i cyrillique
    if (deguise || !SITES_OFFICIELS.some((s) => hote === s || hote.endsWith("." + s))) return { lien, gravite: RACCOURCISSEURS.test(hote) ? 2 : 1 };
  }
  const deguise = simple.replace(/\s+/g, " ").match(LIEN_DEGUISE);
  return deguise ? { lien: deguise[0], gravite: 1 } : null;
}

/** Majuscules, répétitions, texte vide de sens. */
function trouverInondation(brut, type) {
  const lettres = brut.match(/\p{L}/gu) ?? [];
  const majuscules = brut.match(/\p{Lu}/gu) ?? [];
  const criees = brut.match(/(?<!\p{L})\p{Lu}{6,}(?!\p{L})/gu) ?? [];
  if (lettres.length >= 25 && majuscules.length / lettres.length > 0.7 && criees.length >= 3) return brut.slice(0, 60);
  const repete = brut.match(/([^\s.\-_=])\1{9,}/u);
  if (repete) return repete[0];
  const mots = normaliser(brut).match(/[a-z0-9]+/g) ?? [];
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
      if (m) noter(f.regle, f.gravite, m[0]);
    }
    for (const re of DETRESSE) {
      const m = variante.match(re);
      if (m) { noter("detresse", 1, m[0]); break; }
    }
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

  const code = t.brut.match(CODE_PROMO);
  if (code) noter("publicite", 1, code[0]);
  const donnee = trouverDonnee(t.brut) ?? trouverDonneeCoupee(t.brut);
  if (donnee) noter("donnees", 1, donnee);
  const lien = donnee ? null : trouverLien(t.brut, t.simple);
  if (lien) noter("liens", lien.gravite, lien.lien);
  const inondation = trouverInondation(t.brut, type);
  if (inondation) noter("inondation", 1, inondation);

  if (!trouves.length) return { ok: true };

  // La plus grave l'emporte. À gravité 1 ou 2, une personne en détresse est d'abord aidée.
  const pire = trouves.reduce((a, b) => (b.gravite > a.gravite ? b : a));
  const detresse = trouves.find((x) => x.regle === "detresse");
  const choix = pire.gravite < 3 && detresse ? detresse : pire;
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

/**
 * Sanction à appliquer, selon le nombre d'avertissements déjà reçus.
 * Gravité 3 : suppression. Sinon : avertissement, pause de 24 h, pause de 7 jours, suppression.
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
