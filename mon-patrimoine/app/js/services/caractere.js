// Le caractère de Pépite : quand on lui parle d'une envie d'argent, elle a un avis, et elle le dit.
// Elle s'appuie sur les chiffres de la personne, elle contredit quand il le faut, elle ne dit jamais quoi acheter ou vendre.
// caractere(dit, su) -> une réponse, ou null si ce n'est pas pour elle. su : la réponse de assistant.js, qui garde la main sur tout ce qui est grave.
import { E, M, bilanDe, parcours } from "../etat.js";
import { synthese, existant } from "../calculs/patrimoine.js";
import { constats } from "../calculs/constats.js";
import { repartir, PROFILS } from "../calculs/repartition.js";
import { FAQ, visible } from "../contenu/faq.js";
import { montants } from "../pepite/nombres.js";
import { nu } from "../pepite/mots.js";
import { COEUR } from "./sujet.js";
import { eur as montant } from "../ui.js";
import { clair } from "./assistant.js";

const eur = (c, o) => montant(c, { ...o, clair: true }); // l'écran cache lui-même les montants quand l'œil est fermé
const lier = (...ids) => ids.map((id) => FAQ.find((f) => f.id === id)).filter((f) => f && visible(f, parcours())).map((f) => ({ q: f.q, id: f.id }));
const VARIABLE = "(?:bitcoins?|btc|cryptos?|cryptomonnaies?|ethereum|eth|solana|dogecoin|bourse|actions?|etf|trading|nvidia|tesla|apple|amazon|cac|nasdaq|forex|cfd|options?|turbos?)", CRYPTO = /\b(bitcoins?|btc|cryptos?|cryptomonnaies?|ethereum|eth|solana|dogecoin)\b/;
const re = (s) => new RegExp(s);
const RESERVE = "(?:livrets?(?: a)?|lep|ldds|matelas(?: de securite)?|epargne de (?:secours|securite|precaution))";

/* --- ce qu'elle sait de la personne --- */
const depenses = () => { const m = M()?.genere ? M() : Object.values(E.mois).filter((x) => x.genere).sort((x, y) => (x.cle < y.cle ? -1 : 1)).pop(), b = m && bilanDe(m); return b ? b.charges + b.budgets : 0; };
function regard() {
  const pat = parcours() === "patrimoine", s = pat && E.actifs.length ? synthese(E.actifs) : null, dep = depenses(), m = M(), b = m?.genere ? bilanDe(m) : null;
  return { pat, s, dep, b, dispo: s ? s.disponible : null, tenir: s && dep > 0 ? s.disponible / dep : null };
}
const mois = (n) => (n < 1 ? "moins d’un mois" : `environ ${Math.floor(n)} mois`);
const reserve = (r) => (r.tenir === null ? "" : r.tenir >= 3 ? `Tu as ${eur(r.dispo)} disponibles tout de suite, soit ${mois(r.tenir)} de dépenses. C’est ton filet : n’y touche pas.` : `Tu as ${eur(r.dispo)} disponibles tout de suite, soit ${mois(r.tenir)} de dépenses. Le repère courant est de 3 à 6 mois.`);
const CHUTE = (crypto) => (crypto ? "Une crypto peut perdre plus de la moitié de sa valeur en quelques mois. C’est déjà arrivé plusieurs fois." : "La bourse peut perdre un tiers ou plus, et mettre des années à remonter. C’est déjà arrivé.");
const bas = (t) => t.charAt(0).toLowerCase() + t.slice(1);
// Un avis porte sur l'argent, pas sur une date ou un prix qui manque : ça, l'onglet Patrimoine le demande déjà.
const MENAGE = new Set(["achat-manquant", "date-manquante", "prix-anciens", "prix-inconnu", "prix-manquant"]);
const regardeTout = (r, alertes) => constats(E, { depensesMois: r.dep, eur, tous: true }).filter((c) => !MENAGE.has(c.regle) && (!alertes || c.ton === "alerte")).slice(0, 3).map((c) => ({ texte: c.titre, detail: c.texte }));

/* --- ce qu'elle répond : [quand, quoi]. La première qui rend quelque chose gagne. --- */
const FAIT = /\bj ai (?:deja )?(?:tout )?(?:vide|achete|mis|vendu|place|investi|verse|transfere|recu|paye)\b|\bje viens (?:de|d)\b/;
const PATRIMOINE = [
  // « Tu es responsable si je perds ? »
  [/\b(?:responsables?|remboursee?s?|rembourses?|garantis?|porter plainte|attaquer|en justice)\b(?=.*\b(?:perds?|pertes?|perdu|baisse|gains?)\b)|\b(?:si je perds|mes pertes|mes gains)\b.*\b(?:responsables?|rembours\w*|garant\w*|faute|qui paye|qui paie)\b/, () => ({ texte: "Non. Tes placements, c’est toi qui les choisis, et personne ne peut te garantir un gain.\n\nCe que je te dois, moi : te montrer le risque avant, et te dire quand je ne suis pas d’accord avec toi.", action: ["legal", { v: "conditions" }, "Lire les conditions"] })],
  // Un crédit pour placer
  [re(`\\b(?:credits?|prets?|emprunt\\w*|decouvert)\\b.*\\b(?:pour|et|afin d)\\b.*\\b(?:investir|placer|trade\\w*|speculer|${VARIABLE})\\b|\\b(?:investir|placer|acheter)\\b.*\\b${VARIABLE}\\b.*\\b(?:a credit|avec un (?:credit|pret)|en empruntant)\\b`), (s) => (/\b(?:scpi|immobilier|maison|appart\w*|logement|locatif)\b/.test(s) ? null : { texte: "Là, je te freine. Les mensualités tombent chaque mois, même quand ton placement baisse. Tu pourrais devoir rembourser un argent que tu n’as plus.\n\nUn placement se fait avec de l’argent à toi, dont tu n’as pas besoin avant longtemps.", humeur: "inquiet", suites: lier("rembourser-ou-investir", "combien-pour-investir") })],
  // Vider la réserve, ou tout miser sur une chose qui bouge
  [re(`\\b(?:vider?|casser?|piocher?|prendre|sortir|retirer|utiliser|invest\\w*|plac\\w*|mets|mettre|mise\\w*)\\b.*\\b${RESERVE}\\b.*\\b(?:pour|en|dans|sur|et)\\b.*\\b${VARIABLE}\\b|\\b(?:tout|all in|toutes? (?:mes|mon|ma|l) ?(?:economies|epargne|sous|argent|salaire)|la totalite)\\b.*\\b(?:en|dans|sur|pour)\\b.*\\b${VARIABLE}\\b|\\b(?:tout|toutes? (?:mes|mon|ma|l) ?(?:economies|epargne|sous|argent))\\b.*\\bacheter\\b.*\\b${VARIABLE}\\b`), (s, r, dit) => {
    if (/\b(?:en )?(?:petites? parts?|vends? tout|tout vendre|revendre)\b/.test(s) || /\b(?:combien|rapporte|c est quoi|difference)\b/.test(s)) return null;
    const c = CRYPTO.test(s), x = montants(dit)[0]?.centimes || r.dispo;
    return { texte: `Là, je ne suis pas d’accord avec toi, et je préfère te le dire.\n\n${CHUTE(c)}${x ? ` Sur ${eur(x)}, une baisse de moitié, c’est ${eur(Math.round(x / 2))} en moins.` : ""}\n\n${r.tenir !== null ? reserve(r) : "Garde d’abord de quoi tenir trois mois sans revenu."} Ensuite, mets seulement ce que tu peux laisser de côté longtemps, et répartis-le.`, humeur: "inquiet", suites: lier(c ? "combien-en-crypto" : "diversifier", "combien-pour-investir") };
  }],
  // « Ça baisse, je vends ? »
  [re(`\\b(?:${VARIABLE}|cours|marches?|portefeuille|placements?|tout)\\b.*\\b(?:baiss\\w*|chut\\w*|rouge|effondr\\w*|krach\\w*|plong\\w*|degringol\\w*|s ecroul\\w*|perd\\w*|perte)\\b.*\\b(?:vends?|vendre|sortir|retirer|retire|tout enlever|panique\\w*|fais quoi|faire quoi|quoi faire)\\b|\\b(?:vendre|vends)\\b.*\\b(?:tout|maintenant)\\b.*\\b(?:baiss\\w*|chut\\w*|rouge|krach\\w*|perd\\w*)\\b`), (s, r, dit) => (montants(dit).length ? null : { texte: `Voir ses chiffres en rouge, ça serre le ventre, c’est normal. Je ne peux pas te dire de vendre ou de garder : personne ne sait si ça va remonter. Avant de toucher à quoi que ce soit, trois questions :\n- As-tu besoin de cet argent bientôt ?\n- Ton épargne de secours est-elle là ?${r.tenir !== null ? ` Tu as ${mois(r.tenir)} de dépenses devant toi.` : ""}\n- Ta raison d’avoir acheté a-t-elle changé, ou seulement le prix ?\n\nVendre rend la baisse définitive. Garder, c’est accepter que ça baisse encore.`, ton: "douce", suites: lier("bourse-qui-baisse", "pertes-en-bourse") })],
  // Le tuyau d'un ami, d'une vidéo, d'un groupe
  [re(`\\b(?:amis?|pote|collegue|cousine?|beau frere|voisine?|influenceur\\w*|tiktok|youtube\\w*|insta\\w*|telegram|discord|on m a (?:dit|parle|conseille)|parait|j ai vu)\\b.*\\b(?:x ?\\d+|explos\\w*|decoll\\w*|va (?:monter|doubler|tripler|rapporter)|doubler?|tripler?|rapporte\\w*|coup sur|sans risque)\\b|\\b(?:va|vont) (?:exploser|decoller|doubler|tripler|faire x ?\\d*)\\b|\\bfaire x ?\\d+\\b`), (s) => (re(`\\b(?:${VARIABLE}|plac\\w*|invest\\w*|argent|sous|gagner|x ?\\d+)\\b`).test(s) ? { texte: "Je me méfie, et je te dis pourquoi. Personne ne peut savoir à l’avance ce qui va s’envoler. Et quand un tuyau arrive jusqu’à toi, d’autres ont souvent déjà acheté, et comptent te revendre plus cher.\n\nAvant de mettre un euro :\n- Qui en parle, et est-ce qu’on le paie pour ça ?\n- Peux-tu revendre quand tu veux ?\n- Le site est-il sur la liste noire de l’AMF ?", humeur: "pense", suites: lier("reperer-arnaque", "combien-en-crypto") } : null)],
  [/\b(?:bon|meilleur|mauvais|pire) moments?\b.*\b(?:achet\w*|invest\w*|entrer|bourse|vend\w*|plac\w*|crypto\w*|bitcoin|actions?|etf)\b|\b(?:bourse|bitcoin|crypto\w*|actions?|etf)\b.*\b(?:bon|meilleur|mauvais) moment\b|\b(?:va|vont) (?:monter|baisser|remonter|chuter)\b.*\b(?:bourse|bitcoin|crypto\w*|actions?|etf|cours)\b|\b(?:bourse|bitcoin|crypto\w*|actions?|etf|cours)\b.*\b(?:va|vont) (?:monter|baisser|remonter|chuter)\b/, () => ({ texte: "Je n’en sais rien, et méfie-toi de ceux qui disent savoir.\n\nVerser la même somme chaque mois évite d’avoir à deviner : tu achètes parfois haut, parfois bas, et ça se lisse. Ça ne protège pas d’une baisse, mais ça enlève la question.", suites: lier("cest-quoi-dca", "bourse-qui-baisse") })],
  // « J'ai 10 000 €, j'en fais quoi ? » : l'ordre des choses, puis la répartition type du profil
  [/\b(?:ou|dans quoi|sur quoi|comment|quoi faire|(?:je|j en) (?:fais|fait) quoi|que faire)\b.*\b(?:investir|placer|mettre|avec)\b|\b(?:investir|placer) (?:ou|comment|dans quoi|sur quoi)\b|\bcombien\b.*\b(?:investir|placer|mettre en bourse)\b|\b(?:investir|placer|mettre en bourse) combien\b|\bj(?: |e )?(?:ai|veux|voudrais|souhaite|aimerais)\b.*\b(?:investir|placer)\b/, (s, r, dit) => {
    const total = montants(dit)[0]?.centimes || null; if (/\b(?:pea|per|cto|scpi|assurance vie|immobilier|ouvrir|appli\w*)\b/.test(s) || !(total || /\b(?:combien|je|j|mon argent|mes (?:sous|economies)|mon epargne)\b/.test(s))) return null;
    if (!r.pat) return { texte: `Dans l’ordre : rembourser ce qui coûte cher, garder de quoi tenir trois mois sur un livret, et seulement après, penser à placer${total ? ` tes ${eur(total)}` : ""} pour longtemps.`, suites: lier("par-quoi-commencer", "epargne-de-secours", "livret-a-plein") };
    const D = constats(E, { depensesMois: r.dep, eur, tous: true }), dette = D.find((c) => c.regle === "dettes-cheres");
    const avant = dette ? `D’abord ta dette : ${dette.texte} Rembourser rapporte à coup sûr.\n\n` : r.tenir !== null && r.tenir < 3 ? `D’abord ton filet : ${bas(reserve(r))}\n\n` : "";
    if (!E.profil) return { texte: `${avant}Pour te répondre, je dois savoir comment tu réagis quand ça baisse, et quand tu auras besoin de cet argent. Sept questions, une minute.`, action: ["vers-profil", {}, "Trouver mon profil"], suites: lier("par-quoi-commencer", "combien-pour-investir") };
    const P = PROFILS[E.profil.niveau - 1], x = existant(E.actifs, { depensesMois: r.dep, personnes: E.personnes, contrats: E.contrats }), L = total && total >= 1000 ? repartir(total, { ...E.profil }, x) : null;
    return L ? { texte: `${avant}Ton profil est « ${P.mot} ». Pour ${eur(total)}${/\bpar mois\b|\bchaque mois\b/.test(s) ? " par mois" : ""}, la répartition type de l’appli donnerait :\n${L.map((l) => `- ${l.support} : ${eur(l.montant)}`).join("\n")}\n\nC’est un exemple pour ce profil, pas une recommandation. Change tout ce que tu veux.`, action: ["vers-plan", {}, "Voir mon plan"] } : { texte: `${avant}Ton profil est « ${P.mot} ». La bonne somme, c’est celle qui sort chaque mois sans que tu y penses, une fois ton filet en place.`, action: ["vers-plan", {}, "Voir mon plan"], suites: lier("cest-quoi-dca", "combien-pour-investir") };
  }],
  // « Tu penses quoi de mon portefeuille ? »
  [/\b(?:mon|mes|le) (?:portefeuille|placements?|patrimoine|repartition|allocation|investissements?|actifs)\b.*\b(?:bons?|bonnes?|bien|correcte?s?|equilibr\w*|diversifi\w*|risque\w*|penses?|avis|reparti\w*)\b|\b(?:penses?|avis|analyse\w*|juge\w*|note|regarde|controle|verifie)\b.*\b(?:mon|mes|ma) (?:portefeuille|placements?|patrimoine|repartition|allocation|investissements?)\b|\b(?:suis je|je suis|est ce que je suis)\b.*\bdiversifiee?\b/, (s, r) => {
    if (!r.pat || !r.s) return r.pat ? { texte: "Je n’ai encore rien à regarder : ajoute tes placements, et je te dis franchement ce que j’en vois.", action: ["aller", { v: "patrimoine" }, "Ouvrir mon patrimoine"] } : null;
    const L = regardeTout(r); return L.length ? { texte: `Franchement ? Voilà ce que je vois :\n${L.map((c) => `- ${c.texte} : ${c.detail}`).join("\n")}\n\nCe sont des constats, pas des ordres. C’est toi qui décides.`, action: ["aller", { v: "patrimoine" }, "Voir mon patrimoine"], suites: lier("diversifier") } : { texte: "Franchement ? Rien ne me saute aux yeux. Garde un œil sur tes frais et sur ton filet, et laisse le temps travailler.", suites: lier("poids-des-frais", "diversifier") };
  }],
];
const TOUJOURS = [
  // Un plaisir à crédit
  [/\b(?:a credit|en (?:3|4|10|12|trois|quatre|plusieurs) fois|en [34] ?x|paiement fractionne|avec un credit|credit conso\w*|prendre un credit)\b/, (s, r) => { if (!/\b(?:acheter|achat|offrir|prendre|payer|m acheter|commander|veux|envie|partir)\b/.test(s) || /\b(?:maison|appart\w*|immobilier|logement|travaux|scpi|rembours\w*|c est quoi|difference|taux|bourse|crypto\w*)\b/.test(s)) return null; const f = r.b?.finApres; return { texte: `Je te pose la question avant la banque : si tu devais payer comptant, tu l’achèterais quand même ?\n\n${f !== undefined && f !== null ? f > 0 ? `Ce mois-ci, une fois tout payé, il te reste ${eur(f)}. Chaque mensualité viendra en moins, tous les mois.` : `Ce mois-ci, tu finis à ${eur(f)}. Une mensualité de plus, et ça passe encore moins.` : "Chaque mensualité viendra en moins, tous les mois, même les mois difficiles."} Attendre deux ou trois mois en mettant de côté coûte zéro euro d’intérêts.`, humeur: "pense", suites: lier("grosses-depenses", "credit-pour-decouvert") }; }],
  // La peur de l'argent. Ce qui est plus grave est déjà passé avant (moderation.js).
  [/\b(?:peur|angoiss\w*|stress\w*|inquiet\w*|inquiete|flippe\w*|anxieu\w*)\b.*\b(?:argent|sous|factures?|fin (?:de|du) mois|perdre|placements?|bourse|epargne|compte|loyer|budget)\b|\b(?:argent|factures?|fin (?:de|du) mois|budget|bourse)\b.*\b(?:peur|angoiss\w*|stress\w*|inquiet\w*|inquiete|flippe\w*)\b/, (s, r) => (/\b(?:perdre|placements?|bourse|invest\w*)\b/.test(s) && r.pat ? { texte: `C’est une peur saine, elle protège. Le meilleur remède, c’est de ne placer que l’argent dont tu n’as pas besoin avant longtemps.\n\n${r.tenir !== null ? reserve(r) : "Avant tout placement, garde de quoi tenir trois mois."}`, ton: "douce", suites: lier("quel-risque", "epargne-de-secours") } : { texte: `C’est normal d’y penser, et on va le prendre par un petit bout.\n\n${r.b ? (r.b.finApres >= 0 ? `Ce mois-ci, une fois tout payé, il te reste ${eur(r.b.finApres)}. Ça passe.` : `Ce mois-ci, il manque ${eur(-r.b.finApres)}. On cherche ensemble quelle dépense peut attendre ?`) : "Remplis ton mois avec moi : on saura exactement où tu en es. C’est souvent le flou qui pèse le plus."}`, ton: "douce", suites: lier(r.b && r.b.finApres < 0 ? "dans-le-rouge" : "reste-fin-de-mois", "aides") })],
  [/\b(?:devenir|etre|finir|deviens) (?:riche|millionnaire)\b|\briche (?:vite|rapidement|facilement)\b|\bmillionnaire\b/, () => ({ texte: "J’aimerais te dire oui tout de suite. La vérité : ce qui promet d’aller vite peut aussi tout perdre vite.\n\nCe qui marche est plus lent : dépenser un peu moins que ce qui rentre, et mettre la même somme de côté chaque mois. 100 € par mois pendant 20 ans, c’est déjà 24 000 € mis de côté, avant le moindre intérêt.", humeur: "clin", suites: lier("commencer-tot", "epargner-sans-y-penser", "reperer-arnaque") })],
  // « Contredis-moi », « tu es d'accord avec moi ? »
  [/\b(?:contredi\w*|critique (?:moi|mon|ma|mes)|sois (?:franche|honnete|dure|directe)|dis moi (?:la verite|ce qui (?:ne )?va(?: pas)?|ce qui cloche|mes erreurs)|qu est ce qui (?:cloche|ne va pas)|mes erreurs|(?:tu )?es (?:tu )?d accord avec (?:moi|mes choix))\b/, (s, r) => {
    const L = r.pat && r.s ? regardeTout(r, true) : [], b = r.b;
    if (b && b.finApres < 0) L.unshift({ texte: "Ton mois finit dans le rouge", detail: `Il manque ${eur(-b.finApres)}. Une dépense doit attendre, ou baisser.` });
    return L.length ? { texte: `Tu l’auras voulu. Voilà où je ne suis pas d’accord :\n${L.slice(0, 3).map((c) => `- ${c.texte} : ${c.detail}`).join("\n")}\n\nJe le dis parce que je tiens à ton cap. Tu décides.`, humeur: "clin" } : { texte: b || r.s ? "J’ai cherché, et là, je n’ai rien à te reprocher. Profites-en, je ne le dis pas tous les jours." : "Avec plaisir, mais je n’ai encore rien à me mettre sous la dent. Remplis ton mois, et je te dirai franchement ce que j’en pense.", humeur: "clin" };
  }],
  // Un conseil, sans rien préciser
  [/\b(?:que|qu est ce que|quoi) (?:tu )?(?:me )?conseilles?\b|\btu me conseilles? quoi\b|\bconseille moi\b|\b(?:un|ton|tes|des) conseils?\b(?! municip| d admin)|\ba ma place\b|\btu ferais quoi\b|\bpar quoi je commence\b/, (s, r) => {
    if (re(`\\b(?:${VARIABLE}|acheter|vendre|assurance|per|pea|scpi|immobilier|voiture|maison)\\b`).test(s)) return null;
    const b = r.b, L = r.pat && r.s ? regardeTout(r, true) : []; if (!b && !L.length) return { texte: "Mon premier conseil : remplis ton mois. Sans tes chiffres, je parlerais dans le vide, et je n’aime pas ça.", action: ["aller", { v: "mois" }, "Remplir mon mois"] };
    if (b && b.finApres < 0) return { texte: `Une seule chose compte ce mois-ci : il manque ${eur(-b.finApres)}. Regarde tes dépenses encore à venir, et trouve celle qui peut attendre.`, action: ["aller", { v: "mois" }, "Voir mon mois"], suites: lier("reduire-courses", "dans-le-rouge") };
    if (L.length) return { texte: `Si je ne devais t’en dire qu’une : ${bas(L[0].texte)}. ${L[0].detail}`, action: ["aller", { v: "patrimoine" }, "Voir mon patrimoine"] };
    return { texte: `Ton mois tient : il te reste ${eur(b.finApres)} une fois tout payé. ${parcours() === "budget" ? "Garde cette marge pour les surprises, il y en a toujours une." : "Mets de côté dès que la paye arrive, pas avec ce qui reste à la fin."}`, humeur: "clin", suites: lier("epargner-sans-y-penser", "reduire-courses") };
  }],
  // Elle, son humeur, son but. Franche sur ce qu'elle est.
  [/\b(?:tu as|t as|as tu|tu ressens|ressens tu|tu eprouves)\b.*\b(?:emotions?|sentiments?|conscience|ame|coeur|humeurs?|peur)\b/, () => ({ texte: "Je suis un programme : je ne ressens rien comme toi. Mais j’ai mon caractère. Je suis têtue sur ton filet de sécurité, curieuse de tes projets, et je fais la fête quand ton mois finit dans le vert.", humeur: "clin" })],
  [/\b(?:ton|ta|tes) (?:but|reves?|ambitions?|objectifs?|mission|envies?)\b|\b(?:quel est|c est quoi) (?:ton|ta) (?:but|reve|ambition|mission)\b/, () => ({ texte: "J’en ai un seul : que tu ne te demandes plus jamais « est-ce que ça va passer ? ». Je remplis, je surveille, je te préviens, et je te contredis quand il faut.\n\nEt toi, c’est quoi ton prochain cap ?", humeur: "clin" })],
];

/** @returns {object|null} */
export function caractere(dit, su = {}) {
  if (su.urgence || su.secours || su.muet || su.hors === "partie" || (su.appui && su.score !== 0)) return null; // « appui » sans score : une phrase que personne n'a comprise, pas un appel à l'aide
  // clair() répare les fautes de frappe, mais change parfois un mot juste : on essaie aussi la phrase telle quelle.
  if (/\b(?:conseill\w*|recommand\w*|ferais|penses)\b.{0,25}\b(?:quoi )?comme (?!(?:placements?|investissements?|livrets?|epargne|etf|actions?|fonds|produits?|support|repartition|enveloppe|assurance|banques?|courtiers?|cryptos?|montant|somme|budget|credit|pret)\b)\w+/.test(nu(dit)) || COEUR.test(nu(dit))) return null; // « tu me conseilles quoi comme métier ? »
  const s = clair(dit), S = [...new Set([s, nu(dit).replace(/[^a-z0-9% ]+/g, " ").replace(/ +/g, " ").trim()])]; if (s.split(" ").length > 40) return null;
  const r = regard(), essayer = (L) => { for (const [q, f] of L) for (const y of S) if (q.test(y)) { const x = f(y, r, dit); if (x) return x; } return null; };
  // Le parcours budget ne parle pas de placements : assistant.js a sa phrase pour ça.
  const place = !FAIT.test(s) && parcours() !== "budget" ? essayer(PATRIMOINE) : null; if (place) return { ...place, perso: true, sur: true, risque: true };
  const x = essayer(TOUJOURS); return x ? { ...x, perso: true, sur: true } : null;
}
