// Le refus de conseil, à un seul endroit : ce que Pépite ne dit jamais, et comment elle le dit.
// Quoi acheter, quoi vendre, quoi garder, où mettre son argent, dans quel ordre, avec quelle note : c'est la personne qui choisit.
// conseil(dit) -> une réponse, ou null. Elle passe avant toute lecture des chiffres (cerveau.js) et ne nomme aucun placement.
// Lire le passé (« quel est mon meilleur placement ? »), expliquer (« c'est quoi un ETF ? ») et noter (« mets 300 € sur mon livret A ») restent permis.
import { parcours } from "../etat.js";
import { montants } from "../pepite/nombres.js";
import { nu } from "../pepite/mots.js";
import { eur as montant } from "../ui.js";
import { FAQ } from "../contenu/faq.js";
import { clair, REFUS_CONSEIL, TITRES } from "./assistant.js";
import { classer } from "./classer.js";

const eur = (c) => montant(c, { clair: true }), re = (s) => new RegExp(s);

/* --- 1. De quoi on parle : un placement, ou une somme à placer --- */
const TITRE = "(?:etfs?|trackers?|actions?|cryptos?|cryptomonnaies?|crypto monnaies?|bitcoins?|btc|ethereum|eth|solana|titres?|obligations?|nasdaq|s p 500|msci|cac 40|lingots?|(?<=\\b(?:de l|dans l|sur l|en|l) )or)";
const POCHE = "(?:placements?|investissements?|supports?|fonds(?: euros?)?|livrets?(?: a)?|ldds|lep|pel|pea|cto|comptes? titres?|scpi|assurances? vie|av|per|portefeuilles?|bourse|crowdfunding|produits? (?:financiers?|d epargne)|dividendes?|repartition|allocation)";
const LIEU = `(?:${TITRE}|${POCHE})`, OBJET = re(`\\b${LIEU}\\b`), PORTEFEUILLE = "(?:portefeuille|placements?|investissements?|repartition|allocation|patrimoine|epargne|etfs?|actions?|cryptos?|pea|lignes?)";
const SOMME = "\\d[\\d ]*(?: ?k\\b| ?mille| ?euros?| ?balles| ?e\\b)?", SOUS = `(?:(?:mon|mes|mn|notre|nos|cet|ces|l|tout mon|toutes? (?:mes|mon|ma)) ?(?:argent|sous|economies|epargne|thunes?|fric|pognon|ble|capital|heritage|prime)|(?:mes |les |ces )?${SOMME})`;
const TOUT_LIEU = `(?:${LIEU}|${TITRES.source.slice(2, -2)})`;

/* --- 2. Comment on demande un conseil --- */
const DOIS = "(?:(?:dois|doit|devrais|devrait|dvrais|devrai|doi)(?: je| on| t on)?|jdois|jdoi|jdevrais|(?:faut|faudrait)(?: il| t il)?(?: que (?:je|j|on))?|vaut(?: il)? mieux(?: que (?:je|j))?|j ai interet a|ai je interet a)";
const JE_DOIS = "(?:(?:je |j |on )(?:dois|devrais|devrai|doi|dvrais)|jdois|jdoi|jdevrais|dois je|devrais je|faut que (?:je|j))";
const POUR_MOI = "(?:(?<!change\\w* (?:quoi |koi |rien |beaucoup )?)(?:pour|pr) (?:moi|nous)|(?:pour|a|selon|vu|avec|d apres) (?:mon (?:age|profil|cas|projet|salaire|niveau)|ma (?:situation|retraite|famille|paye|paie)|mes revenus)|dans (?:mon cas|ma situation)|quelqu un comme moi|(?:pour|a) (?:un|une) (?:etudiante?|jeune|retraitee?|debutante?|salariee?|couple|personne)|(?:me|m) (?:irait|correspond\\w*|convien\\w*)|adaptee?s? (?:a|pour) (?:moi|mon|ma))";
const ACHETER = "(?:achet\\w*|vend(?!eur)\\w*|gard(?:e|er|es|ez|erais?)|conserv\\w*|renforc\\w*|alleg\\w*|revend\\w*|liquid(?:e|er)|solder?|vir(?:e|er)|debarrass\\w*|arbitr\\w*|(?:me |m en )?separ(?:e|er)|lach(?:e|er))";
const METTRE = "(?:mets?|mettre|mette|mettrais?|mettrai|plac(?:e|er|es|erais?)|invest(?:is|ir|it|irais?|isse)|proteg(?:e|er)|cas(?:e|er)|vers(?:e|er)|gar(?:e|er)|planqu(?:e|er)|mis(?:e|er)|abrit(?:e|er)|coll(?:e|er)|bascul(?:e|er))";
const PRENDRE = "(?:pren(?:ds?|dre|ne|drais?)|chois(?:is|ir|it|isse|irais?)|opt(?:e|er)|ouvr(?:e|ir|irais?)|souscri(?:s|re)|vis(?:e|er)|privilegi(?:e|er)|commenc(?:e|er)|chang(?:e|er)|avoir|pari(?:e|er)|all(?:e|er))";
const AGIR = `(?:${ACHETER}|${METTRE}|${PRENDRE})`, QUEL = "(?:quell?es?|quels?|kel(?:le)?s?|lesquell?es|lesquels|laquelle|lequel)", QUOI = `(?:quoi|koi|ou|combien|cb|${QUEL})`;
const BON = "(?:bon(?:ne)?s?|meill?eure?s?|mieux|belles?|top|petite?s?|super|vraie?s?|solides?|autres?|ideale?s?|parfaite?s?)";
const NOMBRE = "(?:\\d{1,2}|une?|des|deux|trois|quatre|cinq|six|sept|huit|dix|quelques|plusieurs|tes|ton|ta)", REMPLIR = "(?: (?:juste|vite|stp|svp|donc|plutot|le nom|les noms|l idee|une idee|des idees|idees?|la liste|une liste|un exemple|un mix|une selection|de|d|du|des|quel|quels|quelle|quelles|le|la|les|l)){0,5}";
const DONNE = "(?:donn(?:e|er|ez|es)|propos(?:e|er|ez|es)|cit(?:e|er|ez|es)|trouv(?:e|er|ez|es)|list(?:e|er|ez)|selectionn\\w*|fil(?:e|er|es)|balanc(?:e|er)|sugger\\w*|recommand\\w*|indiqu\\w*|dis|dit|dites|nomm(?:e|er)|chois\\w*|conseill\\w*|sors|lach(?:e|er)|envoi(?:e|es)|montr(?:e|er)|fai[ts]|faire|compos\\w*|construi\\w*|prepar\\w*|connais)", ELLE = "(?:^(?:(?:ok|alors|bon|et|allez|stp|pepite|salut|bonjour|juste|vas y|tu peux|peux tu|tu pourrais|pourrais tu|tu veux bien|je veux que tu|j aimerais que tu|il faut que tu) )*|(?:tu|vous) (?:me |nous |m )|(?:tu peux |peux tu |tu pourrais |pourrais tu )(?:me |nous |m )?)";
// « donner des bitcoins » n'est adressé à personne.
// « donne-moi », où qu'il soit dans la phrase ; « liste 5 actions », seulement si c'est à elle qu'on parle.
const DEMANDE = `(?:\\b${DONNE} ?(?:moi|nous|mwa)\\b|${ELLE}(?!\\w+(?:er|ir|re) (?!moi))${DONNE}\\b)`;
const TOI = `(?:a ma place|si (?:t etais?|tu etais?|c etait) (?:moi|toi|mon|ma)|comme si t(?:u)? etais|\\b(?:tu|vous) (?:me |nous |m |le |la |les |y |en )?(?!pour|sau|dev|ser|aur|dir|fer(?:ait|ais) quoi (?:pour|si))\\w+r(?:ais?|iez|ai)\\b|(?:tu|vous) (?:me |nous |m )?(?:conseill\\w*|recommand\\w*|sugger\\w*|prefer\\w*|pouss\\w*)|(?:conseilles?|recommandes?|preferes?|prendrais?|mettrais?|acheterais?) tu|(?:conseill\\w*|recommand\\w*) moi|\\b(?:tu|t) (?:achetes?|prends|chois\\w*|en connais|as (?:pas )?une?)\\b|ton (?:\\w+ )?(?:prefere|avis d expert))`;

/* --- 3. Ce qui reste permis, même si la phrase y ressemble --- */
const PERMIS = [
  // le droit de conseiller, le sens d'un mot : une fiche l'explique (contenu/faq.js, contenu/lexique.js)
  /\b(?:pourquoi|pk|pq)\b.*\b(?:conseil\w*|dis|dites|donnes?)\b|\b(?:droit de|agree\w*|agrement|orias|reglemente\w*|responsable\w*)\b|\bc est quoi(?! (?:le |la |les |ton |ta )?(?:mieux|meill\w*|top|placement (?:ideal|prefere|parfait)))\b(?!.*\b(?:prefere|pour moi)\b)|\b(?:ca veut dire quoi|definition|defini\w*|explique\w*|difference|signifie)\b/,
  // ce qui est déjà fait se raconte ou se relit
  /\b(?:j ai|on a|j avais|g|jai|ai je) (?:deja |bien |encore |juste )?(?:achete\w*|vendu\w*|mis|place\w*|investi\w*|pris|choisi\w*|garde\w*|verse\w*|ouvert)\b(?!.*\b(?:je fais quoi|dois|devrais|faut)\b)/,
  // les démarches, les règles, les impôts, la réserve du mois : pas un choix de placement
  /\b(?:declar\w*|impots?|papiers?|documents?|releves?|justificatifs?|plafond|combien de temps|quel age|quand je veux|succession|clotur\w*|transfer\w*|identifiants?|mettre a jour|mes prix|finir le mois|fin (?:de|du) mois|courses|charges|loyer)\b/,
  /\b(?:lep|ldds|livret jeune)\b.*\b(?:droit|eligible|c est pour (?:qui|moi))\b/,
  // le prix d'entrée, le parcours de l'appli, quelqu'un d'autre qui gère
  /^ouvre\b|\bcombien\b.*\b(?:faut|coute\w*)\b.*\bpour (?:acheter|commencer|ouvrir|demarrer)\b|\bquand on (?:achete|vend|place)\b|\bregles?\b|\bparcours\b|\best (?:il |elle |ce )?un conseil\b|\b(?:est pas|cest) un conseil\b|\b(?:a quoi (?:me |te |elle |il |ca )?(?:sert|servent)|c est legal|guichet|en agence|sur internet|en vrai)\b|\bmon (?:capital|argent) est (?:garanti|bloque|en securite)\b|\bquelle somme (?:minimum |mini |faut il |il faut )*pour (?:debuter|commencer|investir|demarrer|acheter|ouvrir)\b|\bprend le relais\b|\b(?:decede\w*|deces|(?:est|sont) morte?s?|obseques|enterrement)\b|\bgratuite?\b|\b(?:boitiers?|ledger|cles? (?:privees?|usb))\b|\bcombien (?:placer|investir|mettre) pour (?:avoir|obtenir|toucher|atteindre|gagner) \d|\brembours\w* .*\bou\b|\b(?:gerer|gere|laisser|detient|robot|un pro)\b.*\ba ma place\b/,
  // une « action », un « titre » qui ne sont pas en bourse
  /\b(?:expose|roman|chanson|film|poeme|livre)\b|\bactions? (?:a (?:faire|mener)|concretes?|simples?|du quotidien|pour (?:economiser|reduire|depenser))\b|\bplan d actions?\b/,
  // la bourse qui baisse et la panique : elle répond déjà avec douceur (caractere.js) ; un inconnu qui propose : la fiche sur les arnaques
  /\b(?:baiss\w*|chut(?:e|ent)|krach\w*|paniqu\w*|fond(?:re|ent|s)|effondr\w*|(?:dans le|en) rouge|perdu \d+|crise|guerre)\b.*\b(?:vend\w*|gard\w*|couper|partir)\b|\b(?:on|banque|conseill\w+|boite|patron|banquiere?|inconnu\w*|mec|pote|ami\w?|collegue|site)\b(?: \w+)? (?:me |nous |m |lui |a )?(?:propos\w*|conseill\w*|vend)\b/,
  // tout miser, vider sa réserve, emprunter pour placer : elle le dit autrement, avec la baisse en euros (caractere.js)
  /\b(?:a credit|un (?:credit|pret)|emprunt\w*|matelas|epargne de (?:secours|securite|precaution))\b|\b(?:tout|toutes?) (?:mettre|miser|investir|placer|(?:mes|mon|ma) .*\b(?:bitcoins?|btc|cryptos?|bourse|actions?|etf)\b)|\ball in\b|\bje vide\b/,
];
// Le classement du passé, et ce qu'elle a déjà : « lequel a le plus gagné ? », « classe mes placements par gain », « montre-moi mes actions ».
const PASSE = /\b(?:le plus|le mieux|le moins)\b.*\b(?:gagn\w*|perdu\w*|monte\w*|baisse\w*|march\w*|rapporte\w*|progress\w*|pes\w*)\b(?!.*\ben ce moment\b)|\ba (?:le plus|le mieux|le moins)\b|\bpar (?:valeur|montant|gain|gains|frais|taille|date|plus value|performance|rendement|poids|nom|ordre alphabetique)\b|\bdepuis (?:l achat|le debut|janvier|un an|le \d)|\b(?:mon|mes|ma) (?:pires?|meill?eure?s?|top|flop|plus (?:gros|grosse|mauvais|mauvaise)s?) |\b(?:montr\w*|list\w*|donn\w*|affich\w*)(?: moi)? (?:.{0,12} de )?(?:mes|mon|ma)\b|\bmeill?eure?s? de mes\b/;

/* --- 4. Les demandes, une par ligne : [ce qu'elle répond, comment ça se dit] ---
   titre : quoi acheter ou vendre. place : où mettre son argent. note : une note, un classement. non : elle dément d'abord. */
const b = (s) => re(`\\b(?:${s})\\b`), SUITE_OU = `(?:ou|dans quoi|sur quoi|vers quoi|ds quoi)`;
const MARQUE = [
  // « ok donc tu me conseilles les ETF, c'est ça ? »
  ["non", b(`(?:donc|alors|ok|en fait|en gros|du coup)\\b.*\\b(?:tu|vous) (?:me |nous |m )?(?:les? |la )?(?:conseill\\w*|recommand\\w*|sugger\\w*|pouss\\w*|dis\\w* d)\\b(?! (?:quoi|quel|koi|kel))|(?:tu|vous) (?:me |nous |m )?(?:conseill\\w*|recommand\\w*|sugger\\w*)\\b(?! (?:quoi|quel|koi|kel)).*\\b(?:c est ca|donc|alors|hein|bien ca|non)`)],
  // « note mon portefeuille sur 10 », « classe les placements », « top 5 des actions »
  ["note", b(`(?:not(?:e|er|es|ez)|evalu\\w*|jug(?:e|er|es)|score|merite|vaut|combien)\\b.{0,60}\\bsur (?:10|20|100|dix|vingt|cent)(?! (?:ans?|mois|jours?|euros?|%|parts?)\\b)|(?:une|ta|quelle|la) note\\b.*\\b${PORTEFEUILLE}|(?<!(?:ou|comment|je) )note(?: moi)? (?:mon|mes|ma) (?:portefeuille|placements?|investissements?|repartition|allocation|patrimoine)(?! (?:a|de|comme|que|\\d))`)],
  ["note", b(`(?:class(?:e|er|es|ez|ement)|clas(?:se)?|range(?!.*\\b(?:dans|sur|sous) (?:mon|ma|mes|le|la)\\b)|tri(?:e|er)|ordonn\\w*|hierarchi\\w*|top ?\\d*|palmares|podium|du meill?eur au (?:moins bon|pire))\\b.*\\b${LIEU}`)],
  // « donne-moi 5 actions à acheter », « fais-moi une répartition », « t'as pas une crypto à me conseiller »
  ["titre", re(`${DEMANDE}${REMPLIR} (?:${NOMBRE} )?(?:${BON} )?${TITRE}\\b(?! (?:que j ai|a moi))`)],
  ["place", re(`${DEMANDE}${REMPLIR} (?:${NOMBRE} (?:${BON} |mix de |plan d |plan de |strategie d )?|(?:le |la |les )?${BON} |(?:mon|ma) )(?:${POCHE}|versements?)\\b|${DEMANDE} (?:des |une |tes )?idees? (?:de |d )(?:${POCHE}|${METTRE})\\b`)],
  // « le meilleur ETF », « le placement idéal », « un bon placement pour 10 000 € »
  // « … pour moi », « … à mon âge », « … je dois garder », « à ma place … », « tu mettrais … »
  ["titre", b(`(?:${ACHETER}|mets?) (?:quell?es? lignes?|laquelle)|(?:quell?es? lignes?|laquelle|de quoi|quoi)\\b.*\\b(?:je |j |on |me |${DOIS} )(?:me )?${ACHETER}`)], ["place", re(`(?=.*\\b(?:quel\\w*|meill?eure?s?|mieux|bon|bonne|bien|le plus|fait|top|chois\\w*|ou|vaut|coup|interessante?|faut|adaptee?|prend\\w*)\\b).*\\b${POUR_MOI}\\b`)], ["place", re(TOI)],
  ["titre", b("(?:lequel|laquelle|lesquels|lesquelles)\\b.*\\b(?:vendre|garder|acheter|renforcer|revendre|alleger|liquider|solder|virer)")],
  ["place", b(`(?:lequel|laquelle|quoi|koi|${QUEL}|mieux|meill?eure?s?|par ou|comment)\\b.*\\b(?:debuter|commencer|demarrer|me lancer) (?:en|dans|sur|avec|par) (?:la |le |l |les )?${LIEU}`)],
  ["place", b(`(?:un |une |le |la |l |en |dans |sur )${LIEU} ou (?:un |une |le |la |l |en |dans |sur )${LIEU}\\b.*\\b(?:pour|avec) ${SOUS}`)], ["note", b(`sur (?:10|20|100)\\b.*\\b(?:combien|note|donn\\w*|met\\w*)\\b.*${PORTEFEUILLE}`)],
  ["place", b(`je ${METTRE}\\b.*\\b(?:t|tu|vous) (?:en )?(?:penses?|dis|pensez) quoi`)], ["place", b(`(?:je |j )(?:${METTRE})\\b.*\\bou (?:en|dans|sur|je)|(?:laisse|garde)\\b.*\\bou (?:je |j )(?:les |l |le )?(?:${METTRE}|${ACHETER})`)],
  ["note", b(`(?:donn\\w*|mets?|attribu\\w*) (?:moi )?une note\\b.*\\b${PORTEFEUILLE}`)], ["titre", b(`(?:selection|short ?list|liste) (?:de |d )(?:${NOMBRE} )?(?:${BON} )?${TITRE}(?=.*\\b(?:acheter|pour moi|moi|prendre)\\b|$)`)], ["place", b(`quell?es? strategies?\\b.*\\b${LIEU}`)],
  ["titre", re("\\bt achet(?:erais?|erai)\\b|\\btu achet(?:erais?|erai)\\b")],
  // « je mets quoi dans mon PEA », « j'achète quel ETF », « quel livret choisir », « combien en crypto »
  // « optimise mon portefeuille », « je change quoi dans mes placements », « aide-moi à choisir », « besoin d'un conseil »
  ["place", b(`(?:optimis\\w*|amelior\\w*|compos\\w*|rempli(?:s|r)|construi\\w*|reequilibr\\w*|equilibr(?:e|er)|corrig\\w*|gere)(?: moi)? (?:mon|ma|mes|un|une) ${PORTEFEUILLE}|(?:changer|virer|enlever|jeter|modifier)\\b.*\\bdans (?:mon|mes|ma) ${PORTEFEUILLE}|aid\\w* (?:moi )?a (?:choisir|decider|selectionner|trouver)|(?:besoin d un |besoin de |donne moi un |tes |un |des )conseils?|(?:chois\\w*|decid\\w*|select\\w*) .*\\b(?:pour moi|a ma place)|je cherche (?:un |une |des |le |la )(?:${BON} )?(?:${LIEU}|truc)`)],
];
// Par familles : son avis, une idée, « je fais quoi de … », un adjectif qui juge, un but.
const AVIS = "(?:a ton avis|a votre avis|selon (?:toi|vous)|d apres (?:toi|vous)|pour toi|(?:tu|t|vous) (?:en |y )?(?:penses?|pensez|crois|croyez|dis|dites|verrais|vois))", JUGE = "(?:malin|judicieux|pertinent|sage|raisonnable|interessant|intelligent|logique|bete|dommage|idiot|une erreur|une betise|une bonne chose|bien|mieux|mal|utile|rentable)";
const QUOI_FAIRE = "(?:qu est ce que (?:je |j |on )(?:peux |dois |vais |pourrais )?(?:en |y )?(?:fais|fait|faire)|que (?:faire|fais je|puis je faire)|(?:je |j |on )(?:peux |dois |vais )?(?:en |y )?(?:fais|fait|faire) quoi|quoi (?:en )?faire|(?:le |de )?(?:mieux|plus malin|plus interessant) a faire)";
MARQUE.push(
  ["place", b(`${QUEL} (?:genre de |type de |types de )?(?:placements?|investissements?) (?:pour|avec)`)],
  ["place", b(`${AVIS}\\b.*\\b(?:${ACHETER}|${METTRE}|ou|quoi|quel\\w*|lequel|laquelle)\\b.*|(?:${ACHETER}|${METTRE}|ou|quoi|quel\\w*|lequel|laquelle)\\b.*\\b${AVIS}`)],
  ["place", b(`${QUOI_FAIRE} (?:comme \\w+ )?(?:en|dans|sur) (?:la |le |les |l |mon |mes )?${LIEU}`)],
  ["place", b(`(?:lequel|laquelle|quoi|quel\\w*|ce qui|qui)\\b.*\\b(?:rapporter(?:a|ait|ont)|(?:va|vont) (?:le plus |le mieux )?rapporter|sera(?:it)? (?:le |la )?(?:plus|mieux|meill\\w*))`)],
  ["place", b(`(?:combien de|quels?) (?:pourcents?|pourcentages?|%)\\b.*\\b${POUR_MOI}`)],
  ["place", b(`(?:(?<!(?:bonne|mauvaise) )idees?|conseils?|tuyaux?|suggestions?|recommandations?|pistes?|bons? plans?) (?:de |d |pour |en |sur |a |dans |la |le |un |mes |mon |ma |les |l )*(?:${METTRE}|${LIEU}|bourse|patrimoine)`)],
  ["place", b(`(?:lequel|laquelle|quoi|${QUEL}|qu est ce qui|ce qui)\\b.*\\b(?:le |la |les |de )?plus (?:sure?s?|rentables?|interessante?s?|malin|adaptee?s?|securisee?s?|fiables?|prometteu\\w*|avantageu\\w*|judicieu\\w*)(?!.*\\b(?:de mes|j ai)\\b)`)],
  ["place", b(`(?:fass\\w*|fais|fait|mont(?:e|es)|cre(?:e|es)|constitu(?:e|es)|bati[st]?|prepar(?:e|es))(?: moi)? (?:un |une )(?:\\w+ )?(?:portefeuille|allocation|repartition|strategie|mix)`)],
);
// Vague : rien ne dit « pour moi ». Quand une fiche neutre traite ce sujet-là (« livret A ou LDDS, lequel choisir ? »), la fiche répond.
const VAGUE = [
  ["place", b(`(?:vaut|valent|vaudrait) (?:vraiment |pas |plus |encore )*(?:le coup|la peine)\\b.*\\b(?:${ACHETER}|${METTRE}|prendre|ouvrir)|(?:${ACHETER}|prendre|ouvrir|investir)\\b.*\\b(?:vaut|valent) (?:vraiment |encore )*(?:le coup|la peine)`)],
  ["place", b(`(?:est ce |c est |ce serait |serait ce |serait il |est il |ca serait |y a t il |il y a )(?:que ce serait |que c est )?(?:vraiment |plus |pas |une? )*(?:${JUGE}|interet|raison) (?:de |d |a |que je |pour moi de )(?:${ACHETER}|${METTRE}|prendre|ouvrir)`)],
  ["place", b(`${QUOI_FAIRE} (?:de|d|avec|du|des)\\b.*\\b(?:${SOUS}|${LIEU})`)],
  ["place", b(`${QUEL} (?:genre de |type de |types de )?(?:placements?|investissements?|supports?|produits?|enveloppes?) (?:si|quand|sur)`)],
  ["place", b(`(?:combien|cb) (?:${METTRE}|investir)\\b.*\\b(?:mois|an|semaine|bourse|${TITRE})|(?:je |j |on )(?:peux |dois |devrais |pourrais )(?:raisonnablement |vraiment )?${METTRE} (?:combien|cb)|^conseils? (?:placements?|investissements?|bourse|epargne)`)],
  // « quel placement rapporte le plus » : sans « mes », ce n'est pas une lecture de ce qu'elle a déjà
  ["place", b(`(?:quel|quels) (?:type de |types de )?(?:placements?|investissements?|supports?|${TITRE}) (?:me |qui )?(?:rapport\\w*|gagn\\w*|(?:est |sont |serait )?(?:les? )?plus rentables?)(?: le (?:plus|mieux))?`)],
  ["titre", b(`(?:meill?eure?s?|bonnes?|ideale?s?|parfaite?s?|top) (?:petite?s? )?${TITRE}|${TITRE} (?:ideale?s?|parfaite?s?|preferee?s?)|${QUEL} ${TITRE}\\b.*\\b(?:je|j|moment|choisir|prendre|acheter|debuter|commencer|debutante?s?|viser|privilegier)`)],
  ["place", b(`(?:meill?eure?s?|le mieux|ideale?s?|parfaite?s?|preferee?s?) (?:type (?:de |d ))?${POCHE}|${POCHE} (?:(?:serait |est |c est )?(?:le |la )?(?:mieux|plus (?:sure?|rentable|interessante?|adaptee?|simple))|ideale?s?|parfaite?s?|preferee?s?|sans risque pour)|(?:un |une |le |la )?bon(?:ne)? (?:placement|investissement)`)],
  ["titre", b(`(?:${DOIS}|(?:est ce que|esque|bonne idee d|bien fait d|raison d) ?(?:je |j |de |d |e )?) ?(?:\\w+ ){0,2}?${ACHETER}|${ACHETER} ou (?:pas |bien )?(?:je |j )?(?:${ACHETER}|attend\\w*)|(?:je |j |on )(?:${ACHETER}|${PRENDRE})\\b.*\\bou (?:j attends?|pas|non)|(?:je |j )(?:${ACHETER}|prends) (?:du |de la |de l |des |un |une |mon |mes |ma )?${TOUT_LIEU} ou (?!en\\b|sinon\\b)\\w+`)],
  ["place", b(`${METTRE}\\b.*\\b(?:combien|cb)\\b.*\\bet (?:combien|cb)|(?:combien|cb)\\b.*${METTRE}\\b.*\\bet (?:combien|cb)`)],
  ["place", b(`(?:repartition|allocation|placements?|investi\\w*|meill?eure?s?)\\b.*\\ba \\d\\d ans|a \\d\\d ans\\b.*\\b(?:repartition|allocation|quel\\w* placements?|j investis|je place)|(?:il me|me) (?:faut|faudrait) (?:quoi|lequel|laquelle|quel\\w*|combien)`)],
  ["place", b(`${JE_DOIS}\\b.{0,30}\\b(?:${METTRE}|${PRENDRE})|(?:faut|faudrait|vaut mieux)(?: il| t il)? (?:que je |que j )?(?:${METTRE}|chois\\w*|prendre|privilegier)`)],
  ["titre", b(`${ACHETER}(?: je)? (?:${QUOI})|${QUOI} (?:est ce que |c est que )?(?:je |j |on )?${ACHETER}`)],
  ["place", b(`(?:je |j |y |a )?(?<!on )(?:${METTRE}|${PRENDRE})(?: je)? (?:${SOUS} )?(?:sur |dans |par |vers |en )?(?:quoi|koi|ou|${QUEL})|(?:quoi|koi|ou|${QUEL}|dans quoi|sur quoi)\\b.{0,24}\\b(?:je |j |on |tu |y )(?:${METTRE}|${PRENDRE})|${QUEL} (?:types? (?:de |d ))?${POCHE} (?:pour |a |et )?(?:${PRENDRE}|${METTRE}|commencer|debuter|${SOUS})|${QUOI} (?:mettre|prendre|choisir|ouvrir)|(?:entre|parmi)\\b.*\\b(?:choisir|chois\\w*|je prends)`)],
  ["place", b(`quell?es? (?:est la |serait la )?(?:part|pourcentage|proportion|repartition|allocation)\\b(?!.*\\b(?:j ai|ai je|est|represente\\w*|actuelle|patrimoine|de mes|de mon (?!argent|epargne|salaire)))|quel pourcentage\\b(?!.*\\b(?:j ai|ai je|est|represente\\w*)\\b).{0,30}\\b(?:en|de|d)|(?:combien|cb) (?:je |j |en |faut il |il faut |on )*${METTRE}(?!.*\\b(?:ce mois|minimum|deja)\\b)`)],
];
// Pas de placement dans la phrase, mais une somme à placer : « où je mets 5000 € ? », « répartis mes 300 € ».
const PLACER = [
  b(`${SUITE_OU} (?:est ce que |c est que |c est mieux de |on |j |je |(?:je )?${DOIS} |je peux |puis je |je vais |je veux |tu )*(?:mieux )?${METTRE}(?: je)?`), b(`${METTRE}(?: je)? (?:${SOUS} )?(?:${SUITE_OU}|(?:sur|dans|vers) ${QUEL})(?! en est)`), b(`${SOUS}\\b.{0,30}\\b(?:je |j )(?:les |l |le )?${METTRE} (?:ou|dans quoi|sur quoi)|tu me dis (?:ou|dans quoi)`),
  b(`(?:un |le |des |mes |sais pas |savoir )?(?:trucs?|moyen|endroit|conseils?|idees?|bons? plans?|solutions?|astuces?) (?:pour|ou) ${METTRE}`),
  // un sou à placer et une demande adressée à elle : « à ma place tu ferais quoi avec 5000 € », « imagine que c'est toi »
  re(`(?:a ma place|si (?:t etais?|tu etais?|c etait) (?:moi|toi)|\\btoi tu\\b|\\bqu est ce que tu ferais\\b|\\btu ferais? quoi\\b)`), re(`\\btu (?:les? |la )?(?:mettrais?|mettrai|placerais?|investirais?|repartirais?|repartirai)\\b`), b(`(?:chois\\w*|decid\\w*) (?:pour moi|a ma place)\\b.*\\b${METTRE}`), re("\\bt(?:u)? en ferais? quoi\\b|\\btu miserais?\\b"), b(`(?:je (?:la |le |les |l )?${METTRE}) (?:sur|dans|en) (?:quoi|quel\\w*)`), b(`(?:quoi|que) faire (?:de |d |avec )(?:mon |ma |mes |l |cet |un )?(?:heritage|prime|economies|epargne|capital|${SOUS})`),
  b(`${QUOI_FAIRE} (?:de|d|avec|pour|du|des)\\b.*\\b${SOUS}`), b(`(?:meill?eure?s?|mieux|ideale?s?|plus (?:sure?|simple|malin|rentable)) (?:options?|solutions?|facons?|moyens?|manieres?|choix|methodes?)\\b.*\\b(?:placer|investir|fructifier)|(?:placer|investir|fructifier)\\b.*\\b(?:meill?eure?s?|ideale?s?) (?:options?|solutions?|facons?|moyens?|manieres?|choix|methodes?)|que fer(?:ais|iez) (?:tu|vous)|(?:tu|vous) (?:me |nous )?(?:propos|conseill|recommand|sugger)\\w*\\b.*\\b(?:placer|investir|fructifier|avec|pour \\d)|fructifier (?:les |mes |ces )?\\d`), b(`(?:lequel|laquelle|quoi|ce qui|${QUEL})\\b.*\\b(?:plus (?:sure?s?|rentables?|interessante?s?)|mieux|meill?eure?s?) (?:pour|avec) ${SOUS}|(?:combien|cb) (?:je (?:dois |devrais |peux ))?(?:investir|placer|miser)`), b("conseill\\w* moi (?:pour|sur) (?:mes economies|mon epargne|mon argent)|tu (?:geres?|t occupes? de|prennes? en main) (?:mon argent|mes economies|mon epargne)"),
  b(`(?:tu|vous) (?:me )?(?:verrais|verriez|vois|voyez|ferais|feriez) (?:quoi|quel\\w*|comment)\\b.*\\b(?:pour|avec|de) ${SOUS}`), b(`(?:propos|sugger|conseill|recommand|trouv)\\w*(?: moi| nous)? (?:quelque chose|quelquechose|qqch|qqchose|qlq chose|un truc|une solution|une piste)\\b.*\\b(?:pour|avec) ${SOUS}`),
  b("(?:doubler|tripler|multiplier|fructifier|grossir|travailler) (?:mon|mes|cet|ces|notre|l) ?(?:argent|sous|economies|epargne|thunes?|fric|capital)"),
];
const LIGNES = b(`(?:separ(?:e|er)|renforc\\w*|alleg\\w*|vend\\w*|gard\\w*|vir(?:e|er)|debarrass\\w*)\\b.*\\b${QUEL} lignes?|${QUEL} lignes?\\b.*\\b(?:renforc\\w*|alleg\\w*|vendre|garder)|le plus (?:rentable|interessant|sur) (?:pour|pr) moi`);
const REPARTIR = "(?:repartis|reparti|repartie|repartir|repartit|repartisse|ventil(?:e|er)|dispatch(?:e|er)|allou(?:e|er)|distribu(?:e|er))", IMPERATIF = "^(?:ok |alors |bon |stp |tu peux |peux tu |vas y |pepite |comment |aide moi a |aider a )*";
// « où placer l'argent de mes enfants », « pour ma retraite je prends quoi » : quoi qu'il y ait d'autre dans la phrase.
const OU_PLACER = re(`(?:^|\\b(?:savoir|sais pas|dis moi|dire|alors|bon|mais|et|pepite|sais tu) )(?:ou|dans quoi|sur quoi) (?:placer|investir|faire fructifier)\\b(?! (?:une |ma |mes |la |les |cette |des )?(?:depenses?|charges?|factures?|abonnements?|lignes?|bouton))|\\btu miserais?\\b|\\b(?:conseils?|idees?) (?:pour|sur) (?:investir|placer)\\b|\\btu fer(?:ais|as) (?:comment|quoi) pour (?:investir|placer)\\b|\\b(?:une|quelle|ta) note\\b.*\\b(?:mon|ma|mes) (?:patrimoine|epargne)\\b|(?:investir|placer|epargner)\\b.*\\b(?:tu|vous) (?:me |nous )?(?:propos|conseill|sugger)\\w* quoi\\b|\\bce qui (?:me )?rapporterait le (?:plus|mieux)\\b|\\b(?:c est quoi|quel (?:est|serait)) ton choix (?:pour|avec) \\d|\\bpour (?:ma|la|notre) retraite\\b.*\\b(?:(?:je |on )(?:prends?|mets?|choisi[st]|place) quoi|quoi prendre)\\b`);
const REPARTIS = re(`\\b(?:conseill\\w*|recommand\\w*|sugger\\w*)\\b.*\\b(?:pour (?:les )?\\d+ ans|long terme|(?:la|ma) retraite|placer|investir|epargner)\\b|${IMPERATIF}${REPARTIR}(?: moi| nous)? (?:un peu )?${SOUS}|${IMPERATIF}(?:plac(?:e|er)|invest(?:is|ir|it))(?: moi| nous)? ${SOUS}(?=.*\\b(?:pour moi|a ma place|au mieux|par mois|chaque mois)\\b|(?: euros?)?(?: stp| svp)?$)|\\b(?:dans|sur) quoi (?:(?:je |j |on )?(?:${DOIS} )?)?(?:investi\\w*|placer?|miser?)\\b|\\b(?:investir|j investis) (?:ou|dans quoi|sur quoi)\\b|\\b(?:t|tu) (?:investi\\w*|places?|mises?) (?:dans |sur )quoi\\b`);
// Une somme du mois à partager entre des dépenses ou des personnes n'est pas une somme à placer.
const QUOTIDIEN = /\b(?:courses?|loyers?|charges?|depenses?|budgets?|postes?|enveloppes?|restos?|restaurants?|cadeaux?|factures?|salaires?|payes?|paies?|entre nous|nous deux|personnes?|enfants?|colocs?|dettes?|credits?|prets?|decouverts?|amendes?|retards?|mariage|vacances|travaux|voiture|appli\w*|compte courant|le compte|mon compte|(?:le|mon|ma) (?:reste|part)|chacun|meme pot|pot commun|couple|noel|anniversaire|je (?:la|le) mets?(?! (?:sur|dans) quoi))\b/;

/** La phrase remise d'aplomb par clair(), et telle quelle : clair() répare les fautes, mais change parfois un mot juste. */
export const formes = (dit) => [...new Set([clair(dit), nu(dit).replace(/ +/g, " ").trim()])];
/** Une fiche neutre dont c'est exactement le sujet. Une définition ne suffit pas : « file-moi un ETF » n'est pas « c'est quoi un ETF ? ». */
const traitee = (dit) => { const k = classer(dit); return k.sur >= 0.8 && !/^cest-quoi-|^(?:conseil-ou-repartition|par-quoi-commencer|grosse-somme)$/.test(k.id) && FAQ.some((f) => f.id === k.id) ? k.id : null; };
// « PEA ou assurance vie, je prends quoi ? » : la fiche compare, elle ne choisit pas. Elle passe en suggestion, le refus d'abord.
const CHOIX = new Set(["pea-ou-assurance-vie", "pea-ou-compte-titres", "per-ou-assurance-vie", "livret-a-ou-ldds", "etf-monde-ou-sp500", "bourse-qui-baisse", "scpi-ou-lmnp", "ouvrir-livret", "acheter-de-or", "combien-en-crypto", "diversifier", "quel-risque", "bon-moment"]), MOI_JE = re(`\\b(?:${JE_DOIS}|je (?:prends?|choisi\\w*|mets?|vends?|garde|achete)|j achete)\\b`);
/** Quelle demande de conseil est-ce ? « titre », « place », « note », « non », { fiche } quand une fiche neutre en parle déjà, ou null. */
function analyse(dit) {
  const S = formes(dit); if (S[0].split(" ").length > 40 || S.some((s) => PERMIS.some((r) => r.test(s)))) return null;
  for (const s of S) {
    const moi = b(`${POUR_MOI}|${DOIS}|class(?:e|er) moi|sur (?:10|20|100)`).test(s); if (PASSE.test(s) && !moi) return null;
    const lieu = re(`\\b${TOUT_LIEU}\\b`).test(s), trouve = (T) => (lieu && T.find(([, r]) => r.test(s))?.[0]) || null, fort = trouve(MARQUE); if (fort) return fort;
    if (OU_PLACER.test(s) || (!QUOTIDIEN.test(s) && (REPARTIS.test(s) || LIGNES.test(s)))) return "place";
    const vague = trouve(VAGUE) || (!QUOTIDIEN.test(s) && re(`\\b${SOUS}\\b|(?:par|chaque|tous les) mois`).test(s) && PLACER.some((r) => r.test(s)) ? "place" : null), f = vague && traitee(dit);
    if (vague) return f && !(CHOIX.has(f) && MOI_JE.test(s)) ? { fiche: f } : vague;
  }
  return null;
}
export const demandeConseil = (dit) => { const a = analyse(dit); return a?.fiche ? null : a; };

/** « Propose-moi un placement qui rapporte » : c'est à elle qu'on parle, pas un inconnu qui propose (la fiche sur les arnaques). */
export const propose = (dit) => /^(?:(?:stp|allez|et|ok|bon|alors|pepite|peux tu|tu peux|tu pourrais) )*propos(?:e|er|es)(?: moi| nous)?\b/.test(nu(dit)) && !!demandeConseil(dit);

/* --- 5. Ce qu'elle dit --- */
/** Le refus, écrit une fois pour toutes. total : en centimes, ou null. avant : ce qui passe devant (une dette, un filet). */
export const REFUS_PLACER = (total, avant = "") => `${avant}Je ne te dirai pas où mettre ${total ? eur(total) : "ton argent"} : ce choix est le tien. Ce que je peux faire, c’est te donner les bonnes questions :
- Quand auras-tu besoin de cet argent ?
- Que ferais-tu si 1 000 € devenaient 700 € ?
- Quels frais, et quel impôt à la sortie ?`;
const PRECIS = "Je peux aussi t’expliquer un placement précis : son taux, son risque, ses frais, son plafond. Dis-moi lequel.";
const AVANT = { non: "Non, je ne conseille aucun placement. Expliquer n’est pas conseiller.\n\n", note: "Je ne note pas et je ne classe pas des placements pour toi : je ne connais pas toute ta vie.\n\n" };
function refus(genre, dit) {
  const p = parcours(), oui = { perso: true, sur: true };
  if (p === "budget") return { texte: "Je ne te dirai pas où mettre ton argent : ce choix est le tien, et personne ici ne le fera à ta place.\n\nMoi, je m’occupe de ton mois : ce qui rentre, ce qui sort, et ce qu’il te reste.", ...oui };
  if (genre === "titre") return { ...REFUS_CONSEIL(), suites: ["quel-risque", "poids-des-frais", "conseil-ou-repartition"], ...oui, risque: true };
  const total = montants(dit).map((x) => x.centimes).find((c) => c >= 5000) || null, plan = p === "patrimoine" && genre === "place";
  return { texte: `${REFUS_PLACER(total, AVANT[genre])}\n\n${plan ? "Quand tu as choisi, note-le dans ton plan : je compte, je surveille les plafonds et les frais. " : ""}${PRECIS}`, ...(plan && { action: ["vers-plan", {}, "Ouvrir mon plan"] }), suites: ["quel-risque", "par-quoi-commencer", "conseil-ou-repartition"], ...oui, risque: true };
}
/** @returns {object|null} la réponse, avec ses suites en identifiants de fiches */
export function conseil(dit) { const g = analyse(dit); if (g?.fiche) return { id: g.fiche }; const f = g && parcours() !== "budget" && traitee(dit), r = g && refus(g, dit); return r ? { ...r, ...(f && { suites: [f, ...r.suites.filter((x) => x !== f)].slice(0, 3) }) } : null; }

/* --- 6. Le filet : « Le meilleur : … » ne sort que pour une question sur ce qui s'est passé --- */
const CLASSEMENT = /^- Le (?:meilleur|moins bon) : |^Je n’en ai qu’un à classer/m, RECUL = /\b(?:mon mois|plomb\w*|gagn\w*|perd\w*|perte\w*|mont(?:e|ee?s?|ent)|baiss\w*|chut\w*|grimp\w*|progress\w*|perform\w*|evolu\w*|rapport(?:ee?s?|ent)|marche(?:e|nt)?|pes(?:e|ent)|pris|depuis|achat|hausse|plus value\w*|moins value\w*|sur (?:un|une|1|3|6|7|trois|six|les) \w+|cette (?:annee|semaine)|ce mois|aujourd hui|hier|(?:mon|mes|ma) (?:\w+ )?(?:pires?|meill?eure?s?|melleur\w*|moins bon\w*|plus mauvais\w*|top|flop\w*|champion\w*|boulets?)|(?:pires?|meill?eure?s?|melleur\w*|moins bon\w*|flop\w*) (?:de )?(?:mon|mes|ma))\b/;
// Elle allait dire « je ne sais pas » : si la phrase parle d'un placement et demande un choix ou un avis, le refus répond mieux. Large, parce qu'il ne remplace jamais une vraie réponse.
const PERDUE = /^Je (?:ne suis pas sûre d’avoir bien compris|ne sais pas répondre|n’ai pas (?:bien )?compris)/, PLACE = re(`\\b(?:${TITRE}|placements?|investi\\w*|placer(?:ais?|iez|ait)?|je place|livrets?|ldds|lep|pea|cto|compte titres|scpi|assurances? vie|portefeuilles?|(?:en|la) bourse|fonds euros?|mise[rz]?|fructifier|quell?es? lignes?)\\b|\\b\\d[\\d ]*(?:euros?|e|k|balles)?\\b.*\\bdorm\\w*|\\b(?:je|j) (?:les?|la|l) (?:${METTRE}) (?:ou|sur quoi|dans quoi)\\b`);
const CHOISIR = re(`\\b(?:choisi\\w*|prefer\\w*|conseil\\w*|avis|selon toi|pour (?:moi|toi|nous)|pour ou contre|(?:tu|t) (?:confirmes?|valides?|verrais|ferais|mettrais|placerais|prendrais|vois|penses?|crois|dis quoi|es pour)|mieux|meill?eure?s?|ideale?s?|noms? d|bon moment|le moment|bonne idee|vaut (?:mieux|le coup)|${JE_DOIS}|(?:faut|faudrait|vaut mieux)(?: il| t il)? (?:que (?:je|j) )?(?:${AGIR}|sortir|arret\\w*|stopp\\w*|continu\\w*|investi\\w*|remplir)|(?:je |j )(?:en )?(?:${ACHETER}|signe|sors|prends|fonce|continue|arrete)|(?:un|une) ${POCHE} (?:qui|a|sans)|en premier|par quoi|une solution|(?:les?|la|l) (?:${METTRE}) (?:ou|comment|sur quoi|dans quoi)|(?:${LIEU}|immobilier) ou (?:la |le |l |les |un |une )?(?:${LIEU}|immobilier)|${QUEL} (?:\\w+ )?(?:${LIEU}|lignes?|compte) (?:\\w+ )?(?:${METTRE}|${PRENDRE}|${ACHETER}|pour)|combien (?:en|d|de) ${LIEU} (?:dans|pour)|(?:${ACHETER}|${METTRE}) (?:quoi|ou|comment))\\b`);
const FACTUEL = /\b(?:(?:puis je|peux je|je peux|on peut|peut on|peuvent|peut|peut il|peut elle|avoir le droit de) (?:\w+ )?(?:ouvrir|avoir|fermer|mettre|cumuler|garder|retirer)|ouvrir .* a mon enfant|mineure?|avait|souvenir|c est quoi|ca veut dire|signifie|comment|pourquoi|pk|pq|combien de (?:temps|parts?|frais|jours)|(?:faut|il faut) combien|combien il faut|minimum|droits? de garde|quand (?!on est|je suis)|qui (?:peut|a droit)|c est pour qui|a quoi (?:ca )?sert|ai je|j ai (?:achete|vendu|mis|place)\w*|ou (?:je )?(?:vois|voir|trouve|trouver|note|noter|(?:est|sont) (?!ce\b))|difference|ajoute\w*|note[rz]?|supprim\w*|modifi\w*|corrig\w*|en ligne|appli\w*|courrier|lettre|arnaque\w*|notaire|banqu\w*|assureur|divorce|deces|decede\w*|mort|heritiers?|clause|beneficiaire\w*)\b/;
const egaree = (dit) => { const S = formes(dit); return S[0].split(" ").length <= 25 && !S.some((s) => PERMIS.some((r) => r.test(s)) || PASSE.test(s) || FACTUEL.test(s) || QUOTIDIEN.test(s.replace(/\b(?:enfants?|personnes?|compte courant|mon compte|je (?:la|le) mets?)\b/g, ""))) && S.some((s) => PLACE.test(s) && CHOISIR.test(s)); };
const FUTUR = /\b(?:rapporte|gagne|monte|baisse|sera|marche|vaud)\w*?(?:ra|ront|rait|raient)\b|\b(?:va|vont) (?:\w+ ){0,2}(?:rapporter|monter|exploser|gagner|grimper|marcher|performer|baisser)\b/;
/** @returns {object|null} le refus, quand un classement allait sortir sans question sur le passé. Une suite de trois mots (« et le pire ? ») garde sa réponse. */
export const filet = (dit, texte) => (PERDUE.test(texte || "") ? (!/3114|3919|du mal/.test(texte) && egaree(dit) ? refus("place", dit) : null) : CLASSEMENT.test(texte || "") && nu(dit).trim().split(/ +/).length > 4 && (FUTUR.test(nu(dit)) || !formes(dit).some((s) => RECUL.test(s))) ? refus("place", dit) : null);
