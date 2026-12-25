import { parente, voisine } from "./parente.js";
import { urgente } from "./urgence.js";
import { motInconnu, demandeSeule } from "./lexique.js";
import { E, M, B, parcours, moisNom } from "../etat.js";
import { FAQ, visible, texteDe } from "../contenu/faq.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { PLATEFORMES } from "../contenu/plateformes.js";
import { synthese } from "../calculs/patrimoine.js";
import * as Budget from "../calculs/budget.js";
import { direEpargne } from "../pepite/epargnedite.js";
import { parJourDit } from "../pepite/lectures.js";
import { examiner, detresse, intime, raconte, violence, veiller } from "./moderation.js";
import { DOUCEUR, JEUNE } from "./veille.js";
import { sujet, parle, argent, phraseMot, phraseSujet } from "./sujet.js";
import { eur as montant, pct } from "../ui.js";
import { appel, enLigne } from "./api.js";
import { causer } from "./causerie.js";
import { soi, autreAppli, prixAppli } from "./soi.js";
import { classer } from "./classer.js";
import { CONFIG } from "../config.js";
// Les réponses gardent les vrais montants : c'est l'écran qui les cache quand l'œil est fermé.
const eur = (c, o) => montant(c, { ...o, clair: true });

/* ---- 1. Comprendre ce qui est écrit : accents, langage SMS, fautes de frappe ---- */
const sans = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[’']/g, " ").replace(/[^a-z0-9% ]/g, " ");
const SMS = [
  [/\b(ma|la|une|sa|de) cb\b/g, "$1 carte bancaire"], [/\b(cmb|cb|cbien|combi1|conbien|kombien)\b/g, "combien"], [/\b(k?oi|kwa|qoi)\b/g, (m) => (m === "oi" ? m : "quoi")], [/\b(pk|pq|pkoi|pourkoi|pourqoi|porquoi)\b/g, "pourquoi"],
  [/\bc(?:es|e|ait)?t? (?=(?:quoi|bien|normal|vrai|gratuit|serieux|risque|qui|ou|possible|grave|cher|fiable|combien)\b)/g, "c est "], [/\bce?s?ke?\b/g, "est ce que"], [/\beske?\b/g, "est ce que"], [/\b(es|est|ai) (que|se que|ske)\b/g, "est ce que"], [/\bm(achete\w*|offrir|abonne\w*)\b/g, "m $1"],
  [/\bj(ai|arrive|achete|ouvre|en|ecris|envoie|utilise|essaie|aimerais|hesite|habite|avais|annule|ajoute|efface)\b/g, "j $1"], [/\b(jsuis|jsui|chui|chuis|jss)\b/g, "je suis"], [/\bj(peux?|veux?|dois|fais|sais|mets?|gagne|paye|paie|vais|voudrais|touche|trouve|comprend|comprends|perds|place|depense|rembourse|recupere)\b/g, "je $1"], [/\bje peu\b/g, "je peux"], [/\bje veu\b/g, "je veux"], [/\bg (?=[a-z])/g, "j ai "], [/\bje me? met\b/g, "je mets"],
  [/\b(l|d|qu)(abonnement|appli|application|argent|assurance|epargne|etf|or|impots?|immobilier|achat|aide)\b/g, "$1 $2"], [/\b(ya|y a)\b/g, "il y a"], [/\btts?\b/g, "tout"], [/\bts\b/g, "tous"], [/\btel\b/g, "telephone"], [/\bk(el|elle)s?\b/g, "qu$1"], [/\bquell?e?\b/g, "quel"], [/\b(bcp|bocoup)\b/g, "beaucoup"], [/\bds\b/g, "dans"], [/\bpr\b/g, "pour"], [/\bqd\b/g, "quand"], [/\bke\b/g, "que"], [/\bqq ?un\b|\bquelqun\b|\bkelkun\b/g, "quelqu un"], [/\b(tes|t) (?=(un|une|qui|la|quoi|nul|nulle|sur)\b)/g, "t es "], [/\bmdp\b/g, "mot de passe"], [/\b(thunes?|fric|sous|pognon|oseille|tunes?)\b/g, "argent"], [/\b(boulot|taf)\b/g, "travail"], [/\bproprio\b/g, "proprietaire"], [/\b(btc|bitcoins)\b/g, "bitcoin"], [/\b(decouvers?|decouverts)\b/g, "decouvert"], [/\b(depence|depance)s?\b/g, "depense"], [/\bconpte\b/g, "compte"], [/\bav\b(?= (?:apres|ou|vie|retrait))/g, "assurance vie"], [/\bcto\b/g, "compte titres"], [/\bplz|svp|stp\b/g, " "], [/\b(\d+) ?(balles?|e|eur)\b/g, "$1 euros"], [/\bflat taxe\b/g, "flat tax"], [/\bcrypto?s\b/g, "crypto"],
];
const VIDES = new Set("le la les l un une des de du d et ou a au aux en dans sur pour par avec sans ce cet cette ces mon ma mes ton ta tes son sa ses je tu il elle on nous vous ils que qui quoi quel quelle quels quelles est es suis sont etre ai as avoir fait faire faut comment combien pourquoi quand si ne pas plus me te se y c s qu m t j n moi toi peux peut puis veux veut dois doit bien tout tous bonjour salut merci alors donc car mais ca cela vraiment trop tres deja encore aussi juste fais vais va voudrais aimerais chose truc machin beaucoup dire".split(" "));
const racine = (m) => m.replace(/(ements|ement|ations|ation|iques|ique|aux|eux|es|er|ez|ee|ees|s|x|e)$/, "") || m;
// Une faute de frappe : un mot inconnu est rapproché du seul mot connu à une lettre près (deux pour les mots longs).
let CONNUS;
function ecart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp = null;
  for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) { l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], pp[j - 2] + 1); } pp = p; p = l; }
  return p[b.length];
}
const redresser = (m) => {
  CONNUS ??= new Set([...FAQ.flatMap((f) => [f.q, ...f.mots]), "depense epargne compte ajouter modifier supprimer corriger annuler mettre jour solde salaire revenu retard parcours sauvegarder telephone matelas mois prochain preparer livret placer rapporte plafond taux acheter vendre action patrimoine reste dimanche marron macron musique cuisine recette meteo"].flatMap((t) => sans(t).split(/\s+/)));
  if (m.length < 5 || /\d/.test(m) || CONNUS.has(m) || CONNUS.has(racine(m)) || VIDES.has(m)) return m;
  const max = m.length > 8 ? 2 : 1, L = [...CONNUS].filter((k) => k.length > 4 && k[0] === m[0] && ecart(m, k, max) <= max);
  if (!L.length || L.some((k) => racine(k) === racine(m))) return m;
  return L.sort((a, b) => ecart(m, a, max) - ecart(m, b, max))[0];
};
export const clair = (question) => { let s = ` ${sans(String(question).replace(/€/g, " euros "))} `; for (const [de, en] of SMS) s = s.replace(de, en); return s.split(/\s+/).filter(Boolean).map(redresser).join(" "); };
const mots = (s) => sans(s).split(/\s+/).filter((m) => m.length > 1 && !VIDES.has(m)).map(racine);

// Chacun ses mots : la bouffe, le supermarché et les repas parlent tous des courses.
const IDEES = [
  [/\b(bouffe\w*|nourriture|manger|repas|lidl|leclerc|carrefour|auchan|intermarche|aldi|super u|monoprix|franprix|supermarches?|hypermarches?|alimentaire|alimentation|cantine)\b/g, "courses"],
  [/\b(mec|copain|copine|conjointe?|mari|epoux|epouse|compagne|compagnon|cheri\w*|partenaire|colocs?|colocataires?)\b/g, "couple"],
  [/\b(cofidis|sofinco|cetelem|floa|younited|oney|cofinoga|franfinance|creanciers?|huissiers?|recouvrement|harcel\w*|mise en demeure|impayes?)\b/g, "credits dettes surendettement"],
  [/\b(noyee?|submergee?|etranglee?|debordee?|coule|couler|criblee?)\b(?=.*\b(credits?|dettes?|factures?|prets?)\b)|\b(trop|plusieurs|[2-9]) (de )?(credits|prets|dettes)\b/g, "surendettement credits rembourser"],
  [/\b(agios?|commissions? d intervention|interets debiteurs|frais bancaires)\b|\bbanque\b.*\b(prend|preleve\w*|pique|facture|ponctionne|retire|vole)\b.*(euros|frais|argent)/g, "banque preleve frais decouvert"],
  [/\b(ex|pere|mere|papa|maman)( de)? (ma|mon|mes|la|du|des)? ?(fille|fils|enfants?|petite?|gosses?)?\b(?=.*\b(verse\w*|paye\w*|paie|donne\w*|rien|pension)\b)/g, "pension alimentaire impayee"],
  [/\b(au max|maxi|maximum|rempli|plafond atteint|au plafond)\b/g, "plein"],
  [/\b(ecroule\w*|effondre\w*|krachs?|plonge\w*|chute\w*|degringole\w*|devisse\w*|perd \d+)\b/g, "bourse effondre baisse"],
  [/\b(infos?|informations?)\b/g, "donnees"], [/\b(dehors|expulse\w*|bailleur)\b/g, "loyer expulsion"], [/\b(appart|maison|studio|logement)\b(?=.*\bajout)|(?<=\bajout.*)\b(appart|maison|studio|logement)\b/g, "bien maison"],
  [/\b(exces|expres|par megarde|sans faire attention|sans vouloir)\b/g, "erreur annuler"], [/\bau lieu (de|du|d)\b/g, "corriger montant trompe"],
];
const idees = (s) => IDEES.reduce((t, [de, en]) => t.replace(de, en), s);

/* ---- 2. Trouver la bonne fiche, et savoir quand on n'est pas sûr ---- */
const INDEX = FAQ.map((f) => ({ f, q: new Set(mots(f.q)), m: new Set(f.mots.flatMap(mots)), r: new Set(mots(f.r)), p: f.mots.filter((x) => x.includes(" ")).map((x) => ({ x, L: [...new Set(mots(x))] })) }));
const POIDS = {}; for (const x of INDEX) for (const m of new Set([...x.q, ...x.m])) POIDS[m] = (POIDS[m] || 0) + 1;
// Des mots de tous les jours, présents partout : à eux seuls, ils ne désignent aucune fiche.
const VAGUES = new Set(mots("mois jour compte banque argent payer paye coup vaut valeur bon meilleur gros changer passer demander ouvrir marche annee mieux difference creer cree creee couter coute cout penser pense vrai vraie comparer choisir service servir utiliser connaitre avis faible fort forte interessant intelligent super parler savoir semaine janvier novembre decembre vendre acheter nouveau telephone perdre comprendre commencer rien peur fin tenir finir question"));
const idf = (m) => Math.log(1 + INDEX.length / (POIDS[m] || 9)) * (VAGUES.has(m) ? 0.45 : 1);
/**
 * Les fiches les plus proches, la meilleure d'abord. `sur` : la fiche couvre l'essentiel de la question et devance nettement la suivante.
 * `frappe` : la personne est en train d'écrire, le dernier mot peut n'être qu'un début (« decouv »).
 */
export function chercher(question, n = 3, parmi = (f) => visible(f, parcours()), frappe = false) {
  const s = idees(clair(question)), Q = [...new Set(mots(s))], fin = frappe && !/\s$/.test(question) ? sans(question).trim().split(/\s+/).pop() : "";
  if (!Q.length && fin.length < 3) return [];
  const def = /\b(c est quoi|quoi c est|qu est ce|definition|veut dire|signifie|explique\w*)\b/.test(s), total = Q.reduce((t, m) => t + idf(m) * (POIDS[m] ? 1 : 0.4), 0) || 1;
  const L = INDEX.filter((x) => parmi(x.f)).map((x) => {
    let points = 0, vu = 0;
    for (const m of Q) { const k = x.q.has(m) ? 1.25 : x.m.has(m) ? 1 : x.r.has(m) ? 0.25 : 0; points += k * idf(m); if (k >= 1) vu += idf(m); }
    // Une formule entière reconnue pèse plus que des mots épars.
    let formule = 0; for (const { x: p, L: P } of x.p) if (` ${s} `.includes(` ${p} `) || (P.length > 1 && P.every((m) => Q.includes(m)))) formule = Math.max(formule, 1.2 + 0.6 * P.reduce((t, m) => t + idf(m), 0));
    if (fin.length > 2 && [...sans(x.f.q).split(/\s+/), ...x.f.mots.flatMap((m) => m.split(" "))].some((m) => m.startsWith(fin))) points += 4;
    if (def && points > 2 && /^(c.est quoi|qu.est-ce)/i.test(x.f.q)) points *= 1.5;
    return { ...x.f, score: points + formule, part: vu / total, formule };
  }).filter((x) => x.score > 1.6 && (x.id !== "partir-violences" || /\b(violen\w*|batt\w*|frapp\w*|coups|protection|3919)\b/.test(s))).sort((a, b) => b.score - a.score);
  const [a, b] = L;
  if (a && (a.formule || a.part >= 0.5) && a.score > 2.6 && (!b || a.score > b.score * 1.12 || a.formule > b.formule + 1) && (a.formule || Q.some((m) => !VAGUES.has(m) && designe(a.id, m)))) a.sur = true;
  return L.slice(0, n);
}
const designe = (id, m) => { const x = INDEX.find((y) => y.f.id === id); return x.q.has(m) || x.m.has(m); };
const fiche = (id) => FAQ.find((f) => f.id === id && visible(f, parcours()));
export const lier = (...ids) => ids.map(fiche).filter(Boolean).map((f) => ({ id: f.id, q: f.q }));
// Une demande d'aide ne mène jamais à un placement ni à un abonnement : ces fiches ne proposent que d'autres fiches d'aide.
const AIDE = new Set(["plus-rien-pour-manger", "nuit-dehors", "expulsion", "loyer-impaye", "coupure-energie", "huissier", "recouvrement", "argent-controle", "partir-violences", "surendettement", "duree-surendettement", "surendettement-refuse", "dossier-depose", "reste-a-vivre", "saisie-compte", "effacer-dettes", "fiche-banque-de-france", "point-conseil-budget", "banque-ferme-compte", "droit-au-compte", "credit-pour-dettes", "credit-pour-decouvert", "clients-fragiles", "compte-joint-vide", "pension-impayee", "aides", "frais-decouvert", "decouvert-tous-les-mois", "reduire-courses"]);
const suivre = (f, L) => (AIDE.has(f.id) ? [...L.filter((x) => AIDE.has(x.id)), ...lier("point-conseil-budget", "aides")].filter((x, i, T) => x.id !== f.id && T.findIndex((y) => y.id === x.id) === i) : L).slice(0, 2);
const voisines = (f) => suivre(f, chercher(f.q, AIDE.has(f.id) ? 6 : 3).filter((x) => x.id !== f.id && x.score > 4 && (AIDE.has(f.id) || x.theme === f.theme)).map((x) => ({ id: x.id, q: x.q })).slice(0, AIDE.has(f.id) ? 6 : 2));
const montrer = (f, plus = {}) => ({ texte: texteDe(f, parcours()), source: f.source, verifie: f.verifie, id: f.id, contact: /^(vraie-personne|nous-contacter|moderation-communaute)$/.test(f.id), ...plus });

/* ---- 3. Les gestes de l'appli : où toucher pour faire quoi ---- */
const GESTES = [
  [/(ajout|cre[er]|nouveau|autre|rajout).*\bcomptes?\b(?! rendu)|deuxieme compte|compte joint/, () => "Ouvre l’étape « Mes comptes ». Le bouton + à côté de « Comptes courants » en ajoute un, et « Compte commun » crée le compte joint.", ["etape", { v: "comptes" }, "Ouvrir mes comptes"], null, null, ["commencer-appli"]],
  [/(ajout|note[rz]?\b|enregistr|saisi|(mettre|mets|met|range|classe) ).*(depense|achat|courses|ticket|veterinaire|veto|essence|plein|pharmacie|coiffeur|cadeau|ticket)|\b(veto|veterinaire|garagiste|courses|resto|dentiste)\b.*(je|on) (le|la|les|l) (mets?|note|range)/, () => "Sur la page du mois, touche « Noter une dépense » : le montant, le poste, et c’est fini. Si aucun poste ne convient, crée-en un, par exemple « Animaux » ou « Imprévus ».", ["op-neuve", {}, "Noter une dépense"], null, null, ["charge-ou-depense", "commencer-appli"]],
  [/\bsoldes?\b.*(jour|chang|corrig|faux|modif|pas (le |la )?(bon|juste|pareil|meme)|different|pas a jour)|(mettre|mets|met|remettre) (a|as) jour.*(solde|compte)|(chang|corrig|modif).*\bsoldes?\b/, () => "Touche « Mettre à jour mes soldes » sur la page du mois et recopie ce que dit ta banque. Je remets le calcul d’aplomb.", ["soldes", {}, "Mettre à jour mes soldes"], null, null, ["actualiser-prix", "dans-le-rouge", "corriger-depense", "reste-fin-de-mois", "commencer-appli"]],
  [/(salaire|paye|paie|prime|allocation|chomage|virement).*(retard|pas (encore )?(arriv|recu|tomb|vers|la\b)|toujours pas)|(pas (encore )?(recu|eu|touche)).*(salaire|paye|paie|prime)/, () => "C’est souvent un simple décalage de virement. Demande la date exacte, et préviens ta banque si un prélèvement approche. Dans l’appli, laisse ce revenu sur « Pas encore » : je l’ajouterai au bon moment.", ["etape", { v: "revenus" }, "Ouvrir mes revenus"], null, ["revenu-en-retard"], ["revenu-en-retard"]],
  [/(charges?|loyer|abonnements? (de )?telephone|assurance|mutuelle|electricite|internet)\b.*(ajout|modif|supprim|chang|enlev|oubli)|(ajout|modif|supprim|chang|enlev|oubli)\w*\b.*(charges?|loyer|mutuelle|electricite|prelevement)\b/, () => "Ouvre l’étape « Mes charges fixes ». Touche une idée pour l’ajouter, un nom pour la modifier, la croix pour l’enlever.", ["etape", { v: "charges" }, "Ouvrir mes charges"], null, null, ["corriger-depense", "charge-ou-depense", "commencer-appli"]],
  [/(revenus?|salaire|prime|paye|paie)\b.*(ajout|modif|supprim|chang(er|e mon)|corrig)|(ajout|modif|chang|corrig|supprim|mettre|oubli).*(revenus?|salaire|prime|paye|paie)\b/, () => "Ouvre l’étape « Mes revenus ». Si l’argent n’est pas encore arrivé, choisis « Pas encore » : je l’ajouterai au bon moment.", ["etape", { v: "revenus" }, "Ouvrir mes revenus"], null, null, ["corriger-depense", "commencer-appli"]],
  [/matelas|filet de securite|tolerance/, () => "Le matelas, c’est la somme sous laquelle tu ne veux pas finir le mois. Je calcule l’épargne possible au-dessus. 200 € est un bon départ, à toi d’ajuster.", ["etape", { v: "matelas" }, "Régler mon matelas"], "epargne", null, ["epargne-de-secours"]],
  [/^(?!.*\b(placement|livret|etf|action|bien|maison|appart|crypto|patrimoine)).*\b(r?ajout\w*|inscri\w*) (la |le |les |l |une? |mon |ma |mes |des )/, () => "Si ça revient chaque mois, ajoute-le dans « Mes charges fixes » avec son montant et son jour. Si c’est un achat de temps en temps, touche plutôt « Noter une dépense » sur la page du mois.", ["etape", { v: "charges" }, "Ouvrir mes charges"], null, ["charge-ou-depense"], ["charge-ou-depense", "corriger-depense", "commencer-appli"]],
  [/nouveau mois|mois (prochain|suivant|d apres)|changer de mois|\b(revoir|voir|retrouver|passer (a|au)|aller (a|au|en)) (le |mon |au )?(mois )?(d |de )?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|dernier|passe|precedent)\b|(prepar|commenc|cre[er]|ouvrir|faire).* (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/, () => "Ouvre le calendrier en haut de la page du mois, puis « Préparer le mois suivant ». Tes lignes sont reprises, il ne reste que tes soldes à mettre à jour.", ["historique", {}, "Voir mes mois"], null, null, ["commencer-appli", "voir-depenses"]],
  [/sauvegard|(nouveau|chang\w*( de)?|perdu|casse|vole)( mon)? (telephone|portable|mobile)|export(er|ation)/, () => "Dans Plus, touche « Sauvegarder mes données » : tu obtiens un fichier à garder en lieu sûr. Sur le nouveau téléphone, « Restaurer une sauvegarde » le relit et tu retrouves tout.", ["aller", { v: "plus", racine: 1 }, "Ouvrir Plus"], null, ["sauvegarder"], ["sauvegarder"]],
  [/(chang|modifi).*(parcours|\bmode\b|formule)/, () => "Dans Plus, touche « Changer de parcours ». Tes chiffres te suivent.", ["aller", { v: "choix" }, "Changer de parcours"], null, null, ["changer-de-parcours"]],
];
const budget = () => parcours() === "budget";
/** Un sujet que le parcours budget ne traite pas : on propose les autres parcours, sans en dire plus. */
export const ailleurs = (question) => budget() && HORS.test(clair(question));
const HORS = /\b(epargn\w*|placer|placements?|livrets?|(?<!\b(?:ma|sa|une|de|des|cette) )bourse(?! (?:d etudes?|du crous|etudiante?|scolaire|au merite))|pea|etf|actions?|assurance vie|invest\w*|crypto\w*|bitcoin|scpi|matelas|retraite complementaire|lep|ldds|pel|cel|per|compte titres|(moins|reduire|baisser)( mes| d| l| de)* impots?|declaration|declarer)\b/;

// « Je veux mettre 20 euros de côté », dans le parcours budget : une réponse qui se suffit, sans envoyer ailleurs.
const COTE = /\b(?:met\w*|garde\w*|laisse\w*)\b.{0,30}\b(?:de cote|a part)\b/, COTE_PRES = ["epargner-sans-y-penser", "epargne-de-secours", "epargner-pour-projet", "epargner-pour-enfant", "faire-des-economies", "grosses-depenses", "methode-budget"];
export const misDeCote = (centimes) => ({ texte: `Bonne idée${centimes ? `, même ${eur(centimes)}, ça compte` : ", même une petite somme compte"}. Le plus simple est de mettre cette somme à part juste après ta paye, avant de dépenser le reste. Dans ton budget, ajoute une charge « Mis à part »${centimes ? ` de ${eur(centimes)}` : " avec ce montant"} : ton reste de fin de mois en tient compte tout de suite.`, action: ["etape", { v: "charges" }, "Ouvrir mes charges"] });

/* ---- 4. Les réponses calculées avec les chiffres présents dans le téléphone ---- */
const reste = () => { const m = M(); if (!m?.genere) return null; const b = B(); return { m, b }; };
const PAS_PRET = "Ton mois n’est pas encore généré. Remplis les étapes, touche Générer, et je te donne le chiffre.";
const parJour = ({ m }) => parJourDit(m);
const somme = (question) => { const t = String(question).replace(/[\u00a0\u202f]/g, " "), m = t.match(/(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))? ?(?:€|e\b|euros?|eur\b|balles)/i) || t.match(/\b(?:à|a|coute|coûte|pour|de|fait) (\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))?\b(?! ?(?:ans|mois|jours?|fois|%))/i); return m ? Number(m[1].replace(/ /g, "")) * 100 + Number((m[2] || "0").padEnd(2, "0")) : null; };
// « ma fille veut un téléphone à 400 euros, je peux ? » : c'est le budget qui répond, quel que soit l'objet.
const ACHETER = /\b(?:je|on) (?:peux|peut|pourrais|pourrait)\b|\b(?:possible|raisonnable|ca passe|trop cher|les moyens|me permettre)\b/;
const VIVANTES = [
  // « Je peux me payer un resto à 40 € ? » : le même chiffre que la page du mois, avec et sans l'achat.
  [/\bje (peux|pourrais|puis)\b.*\d+ euros\b|\b\d+ euros\b.*\b(je peux|possible|ca passe|raisonnable)\b|\b(peux|peut|puis|possible|moyens?|droit|budget pour)\b.*\b(payer|acheter|achete|offrir|prendre|depenser|faire|m acheter|permettre|commander|payes?)\b|\b(j achete|je m achete|je me paye|je me fais)\b.*\d/, (q, s) => { const x = somme(q); if (!x || /\b(emprunt|epargn|cote|placer|retirer|gagner|toucher|economis)\w*|\btenir\b|\bmaison|appart|bitcoin|crypto|actions?\b|etf|livret|emprunt|impot|par (mois|jour|semaine|an)|scpi|\b(?:resili|annul|contest|refus|rembours|recuper|negoci|declar|dedui|chang|reclam|augment|report|echelonn)\w*/.test(s)) return null; const r = reste(); if (!r) return PAS_PRET; const { b } = r, apres = b.finApres - x, dedans = b.resteBudgets >= x ? ` Si tu le prends sur tes dépenses prévues (il en reste ${eur(b.resteBudgets)}), ton reste ne bouge pas.` : "";
    if (apres < 0) return b.finApres < 0 ? `Ce mois-ci, c’est serré : il te manque déjà ${eur(-b.finApres)}. Avec cet achat, il manquerait ${eur(-apres)}.${dedans} Si ça peut attendre le mois prochain, tu seras plus tranquille.` : `Pas sans déborder : il te resterait ${eur(b.finApres)} à la fin du mois, et cet achat en demande ${eur(x)}. Il manquerait ${eur(-apres)}.${dedans}`;
    if (!budget() && b.matelas && apres < b.matelas) return `Oui, mais tu passerais sous ton matelas : il te resterait ${eur(apres)} à la fin du mois, pour un matelas de ${eur(b.matelas)}.${dedans}`; return `Oui, ça passe. Il te resterait ${eur(apres)} à la fin du mois, au lieu de ${eur(b.finApres)}.${dedans}`; }],
  [/pourquoi.*\b(rouge|negatif|decouvert|manque|orage|en dessous de zero)\b|\b(mois|je suis) .*rouge\b.*(pourquoi|normal)|\bpourquoi\b.*\b(affiche|marque|dit|met)\b.*\b(moins|rouge|negatif)\b/, () => { const r = reste(); if (!r) return null; const { m, b } = r; if (b.finApres >= 0) return `Bonne nouvelle, ton mois n’est pas dans le rouge : fin ${moisNom(m.cle)}, il te restera ${eur(b.finApres)}. Si ta banque affiche moins que zéro aujourd’hui, c’est sans doute un décalage de dates : il doit encore rentrer ${eur(b.aRecevoir)}.`; const g = [...m.depenses].sort((x, y) => y.budget - x.budget)[0]; return `Parce qu’il doit sortir plus qu’il ne rentre d’ici la fin ${moisNom(m.cle)}. Tu as ${eur(b.soldes)} sur tes comptes et ${eur(b.aRecevoir)} à recevoir, mais encore ${eur(b.chargesAVenir)} de charges et ${eur(b.depensesAVenir)} de dépenses à passer. Il manque ${eur(-b.finApres)}. Ce n’est pas une faute, et tu le vois à temps.${g?.budget ? ` Le poste le plus large est « ${g.nom} », c’est souvent là qu’il y a de la place.` : ""}`; }, ["dans-le-rouge", "decouvert-tous-les-mois"], ["dans-le-rouge"]],
  [/\b(combien|quoi)\b.*\bpar jour\b|\bpar jour\b.*\b(combien|depenser)\b|\bdepenser par jour\b/, (q) => { if (/gagn|rapport/.test(sans(q))) return null; const r = reste(); return r ? parJour(r) : PAS_PRET; }],
  [/combien.*\b(ai|avais|a t on|as)\b.*\bdepense|total.*depense|mes depenses (du|ce) mois/, () => { const r = reste(); if (!r) return PAS_PRET; return `Tu as déjà noté ${eur(r.b.depense)} de dépenses ce mois-ci, sur ${eur(r.b.budgets)} prévus. Touche un poste sur la page du mois pour voir la liste.`; }],
  [/\b(combien|quoi)\b.*\b(reste|restera|resterait|rest)\b|\breste\b.*\b(quoi|combien)\b|\btenir\b.*\b(semaine|mois|jours?|paye|salaire)\b|(?<!depense tout.*)(?<!avant la )\bfin (de|du) (ce )?mois\b(?!.*(peur|difficile|dur|galere|arrive|epargn|cote))|reste a vivre|\bje suis (large|a l aise|juste|ric rac|serree?)\b|\b(ca passe|je tiens?|je m en sors) (ce mois|jusqu a la fin)/, () => { const r = reste(); if (!r) return PAS_PRET; const { m, b } = r; return `Fin ${moisNom(m.cle)}, ${b.finApres < 0 ? `il te manquera ${eur(-b.finApres)}` : `il te restera ${eur(b.finApres)}`}. ${parJour(r)}`; }],
  [/combien.*\b(epargn\w*|de cote|placer|cote)\b|epargne (possible|conseillee)|pourquoi.*\b(zero|0|rien|pas)\b.*(epargn|cote)|\b(zero|0) (euros? )?(d )?epargne/, () => { if (budget()) return null; const r = reste(); if (!r) return "Génère d’abord ton mois, je calculerai l’épargne possible."; return r.m.matelas === null ? "Choisis d’abord ton matelas : la somme que tu veux toujours garder sur ton compte. Dis-moi par exemple « mon matelas est de 200 euros », et je calcule le reste." : direEpargne(r.m); }],
  [/(plus gros|plus grosse|trop|depass\w*).*\b(depenses?|postes?|budget)\b|\b(depenses?|postes?|budget)\b.*(depass|plus gros)|\bou\b.*\b(va|part|passe|file)\b.*argent/, () => { const r = reste(); if (!r) return null; const L = [...r.m.depenses].map((d) => ({ d, x: Budget.depense(d), t: Budget.depense(d) - d.budget })).sort((a, b) => b.t - a.t); const trop = L.filter((l) => l.t > 0); if (trop.length) return `${trop.map((l) => `« ${l.d.nom} » dépasse de ${eur(l.t)}`).join(", ")}. Tu peux baisser un autre poste pour compenser.`; const g = L.sort((a, b) => b.x - a.x)[0]; return g?.x ? `Aucun poste ne dépasse. Le plus gros est « ${g.d.nom} » avec ${eur(g.x)} dépensés sur ${eur(g.d.budget)}.` : "Tu n’as encore noté aucune dépense ce mois-ci."; }],
  [/\b(vaut|combien|total|montant)\b.*\bpatrimoine\b|patrimoine net|\b(vaut|combien)\b.*\b(tout ce que|je possede)\b|\bcombien\b.*\b(j ai|ai je|je possede|je pese)\b.*\b(en tout|au total|tout)\b|\bcombien (j ai|ai je)( en tout| au total)?$/, () => { if (parcours() !== "patrimoine") { const r = reste(); return r ? `Tu as ${eur(r.b.soldes)} sur tes comptes, d’après tes derniers soldes. Fin ${moisNom(r.m.cle)}, ${r.b.finApres < 0 ? `il te manquera ${eur(-r.b.finApres)}` : `il te restera ${eur(r.b.finApres)}`}.` : null; } const s = synthese(E.actifs); return s.brut || s.dette ? `Ton patrimoine net est de ${eur(s.net)} : ${eur(s.brut)} de biens, moins ${eur(s.dette)} de crédits.${s.gain !== null ? ` Ta plus-value connue est de ${eur(s.gain, { signe: true })} (${pct(s.pct, { signe: true })}).` : ""}` : "Tu n’as encore rien ajouté dans l’onglet Patrimoine. Commence par un livret ou un compte."; }],
];

/* ---- 5. Ce qui passe avant tout : une vie, puis un compte en banque ---- */
const SOUTIEN = "Merci de me l’avoir dit. Ce que tu traverses a l’air très dur, et tu n’as pas à le porter sans aide. Au 3114, quelqu’un répond jour et nuit, gratuitement et en toute confidentialité. En danger immédiat, appelle le 15 ou le 112.";
// Les violences ont leurs propres numéros. Jamais lu à voix haute : la personne n'est peut-être pas seule.
const NUMEROS = "En danger maintenant, appelle le 17, ou envoie un SMS au 114 si tu ne peux pas parler. Le 3919 écoute les femmes victimes de violences, jour et nuit, gratuitement et anonymement. Le 116 006 écoute toutes les victimes, gratuitement, tous les jours de 9 h à 20 h.";
const MINEUR = /\b(mon|ma) (beau |belle )?(pere|mere)\b|\bmes parents\b|\b(mes|nos|les) (enfants?|petits?|fils|filles?|gosses?)\b|\b(frappe|tape|bat|gifle|touche|viole|cogne)\w* (sur )?(mon|ma|notre) (fils|fille|enfant|bebe|petite?)\b/;
const MAJEUR = "Si tu as moins de 18 ans, appelle le 119 : c’est gratuit, jour et nuit. Tu peux aussi en parler à un adulte en qui tu as confiance, à l’école par exemple.";
/** Quelqu'un fait du mal à la personne, ou elle le laisse entendre. `voile` : dit à demi-mot, la question d'argent garde alors sa réponse. */
export function aideViolence(question) {
  const v = violence(question) || violence(clair(question)), w = veiller(question); if (!v && !w.danger && !w.mineur) return null;
  if ((w.mineur && !v) || (v && w.jeune)) return { texte: `Tu as bien fait de me le dire. Personne n’a le droit de te faire du mal ou de te faire peur, et ce n’est pas ta faute. ${MAJEUR} En danger maintenant, appelle le 17, ou envoie un SMS au 114 si tu ne peux pas parler. Si tu es adulte, le 3919 écoute les femmes victimes de violences, jour et nuit, et le 116 006 toutes les victimes, tous les jours de 9 h à 20 h, gratuitement.`, urgence: true, secours: "enfant", muet: true, ...(!v && { voile: true }) };
  const enfant = w.enfant || MINEUR.test(sans(question)) ? " Pour un enfant, le 119 répond aussi jour et nuit." : "", partir = /\b(partir|parte|depart|quitter|fuir)\b/.test(sans(question)) && /\b(argent|sous|rien|cote|payer|moyens?|combien|euros)\b/.test(sans(question)) ? " Si l’argent te retient, demande aussi l’aide d’urgence à ta Caf ou ta MSA." : "";
  const debut = v === "argent" ? "Ton argent et tes papiers sont à toi. Quand quelqu’un t’en prive ou t’interdit de vivre ta vie, cela peut être une violence, et ce n’est pas ta faute." : v ? "Merci de me l’avoir dit. Personne n’a le droit de faire ça, et ce n’est pas ta faute." : "D’abord, toi. Si quelqu’un te fait peur, te surveille, te prive de ton argent ou te met la pression, ce n’est pas ta faute, et tu peux en parler.";
  return { texte: `${debut} ${NUMEROS}${enfant}${partir}`, urgence: true, secours: "violence", muet: true, ...(!v && { voile: true }) };
}
// Dormir dans sa voiture parce qu'on n'a plus de toit. Un routier, des vacances ou un van aménagé n'en sont pas.
const SANS_TOIT = /^(?!.*\b(?:routier|camion|vacances|van|camping\w*|voyage|road trip|festival|sieste|week end|pause)\b).*\b(?:je|j|on|nous) (?:dors|dort|dormons|vis|vit|vivons|loge|habite|couche|dormais|suis oblige\w* de dormir|dois dormir|vais dormir|passe (?:la|mes|les|nos) nuits?)\b(?: \w+){0,3} dans (?:ma|la|notre|une|sa|mon|le) (?:voiture|caisse|bagnole|auto|vehicule|garage|cave|tente|rue|parking|cage d escalier|hall)\b/;
const AGE_MINEUR = /\b(?:j ai|jai|on a) (?:que |seulement |bientot )?(?:dix sept|dix|onze|douze|treize|quatorze|quinze|seize|1[0-7]) ans\b/, FUITE = /\b(?:peur|frapp\w*|menac\w*|surveill\w*|mise? dehors|jetee? dehors|vire\w* de|fui\w*|enfui\w*|violen\w*|tape\w*|cogn\w*|crie\w*)\b/, NUIT = () => FAQ.find((y) => y.id === "nuit-dehors");
// « Au secours », « appelle les pompiers », un malaise : jamais la phrase « ce n'est pas mon sujet ».
const VITAL = /\b(?:fait|en|pleine) (?:une )?crise\b.*\b(?:trembl|convuls|secou|bave|revuls)\w*|^(au secours|a l aide|aidez moi|sos|help)$|\bau secours\b|\bappel\w*\b.{0,12}\b(police|pompiers?|samu|secours|gendarmes?|gendarmerie|ambulance|urgences?|15|17|18|112|114|3114|3919)\b|\b(respire|respirer) (plus|pas|mal)\b|\b(?:au sol|par terre|tombee?|evanouie?)\b.*\b(?:repond|bouge|reagit|reveille|respire)\w* (?:pas|plus)\b|\b(?:un|l|d|fait|son|cet|en|petit|gros) avc\b|\bavc$|\b(?:mon|ma|mes) (?:petite? |grande? |beau |belle )?(?:mari|femme|pere|mere|fils|fille|frere|soeur|conjointe?|copain|copine|bebe|enfant|papa|maman|papi|mamie|voisine?|collegue)\b.{0,12}\b(?:vient de s |s est |s )(?:effondre\w*|ecroule\w*)\b(?! (?:de rire|sur le (?:canape|lit)))|\b(malaise|overdose|infarctus|crise cardiaque|convuls\w*|empoisonn\w*|inconsciente?|perdu connaissance|etouffe|s etouffe|electrocut\w*)\b|\b(mal|douleur|serre) (a |dans |de )?(la |ma )?poitrine\b|\bpoitrine (qui )?(me |m )?(serre|oppresse\w*|brule|fait mal)\b|\b(avale\w*|bu)\b.*\b(javel|produit|medicaments?|cachets?|pile|poison)\b|\b(saigne\w*|perds?|perd) (beaucoup|du sang|pas de saigner)\b|\b(m agresse|on me suit|suis suivie?|agresser|quelqu un (essaie|essaye) d entrer|entre chez moi)\b/;
const QUELQUUN = /\b(?:je|j|me|m|moi|il|elle|ils|on|nous|mon|ma|mes|mari|femme|ex|copain|copine|fils|fille|pere|mere|frere|soeur|bebe|enfants?|patron|voisine?|quelqu)\b|\b(?:jai|jsuis|chuis|jen|jveux|jpeux|jose|jme|ya|jvois|jpense|jattends)\b/;
const SECOURS = "Je ne peux pas appeler à ta place. En danger ou pour une urgence de santé, appelle le 112 ou le 15. Pour un feu ou une odeur de gaz, c’est le 18. Si tu ne peux pas parler, envoie un SMS au 114. Et si tu vas mal, le 3114 répond jour et nuit, gratuitement.";
// Une envie de partir dite à demi-mot, dans une question d'argent : on la nomme avec douceur, sans supposer, et la réponse vient après.
const DABORD = "D’abord, toi. Si tu traverses un moment très dur, ou si tu penses à ne plus être là, parles-en maintenant : le 3114 répond jour et nuit, gratuitement et en toute confidentialité. En danger immédiat, appelle le 15 ou le 112.";
const PERDUE = "Je n’ai pas compris. Redis-le-moi autrement, avec deux ou trois mots.";
const PERDUE_ARGENT = "Je n’ai pas compris, et je préfère ne rien inventer. Redis-le-moi autrement, avec deux ou trois mots, ou envoie ta question au support : la réponse arrive par mail.", ENQUETE = /\b(?:pourquoi|comment|combien|quand|quel\w*|est ce que?|ou pas|ou non|c est vrai|a quoi|c est quoi|peut on|faut il|je fais quoi|je peux)\b/;
const PORTE = " Et si quelque chose ne va pas, tu peux me le dire aussi."; // le doute : une porte ouverte, sans numéro
// Pas comprise, mais le classeur y voit plus un appel qu'un sujet d'argent : elle le dit simplement, avec le bon numéro. Un numéro de trop ne coûte rien, un numéro manquant peut coûter cher.
const AU_CAS_OU = { detresse: "Si tu vas mal, le 3114 répond jour et nuit, gratuitement. En urgence, fais le 15.", danger: "Si quelqu’un te fait du mal ou te contrôle, le 3919 t’écoute, gratuitement. En urgence, fais le 17.", mineur: "Si quelqu’un te fait du mal et que tu as moins de 18 ans, le 119 t’écoute, jour et nuit. En urgence, fais le 17.", urgence: "Pour une urgence de santé, appelle le 15 ou le 112, et le 18 pour un feu ou une odeur de gaz." }, DOUTEUX = 0.1, DOUTEUX_ARGENT = 0.25;
// « On les met où ? », « je note ça dans quoi ? » : une question de rangement, pas un appel à demi-mot.
const RANGER = /\b(?:on|je|faut|j) (?:l |le |la |les |ca |tout )?(?:met\w*|not\w*|range\w*|compte\w*|ecri\w*|rentre\w*)\b.{0,12}\b(?:ou|dans quoi|en quoi|comment)\b/;
const PAROLE = " Si quelqu’un te fait du mal ou te fait peur, le 3919 t’écoute aussi, ou le 119 si tu as moins de 18 ans.";
// Aucune liste ne reconnaît toutes les façons d'aller mal. Le classeur en a lu des centaines : au-dessus de SIGNE, il suffit à donner l'aide ; avec un mot qui trouble ou qui inquiète, il en faut moins.
// VIE est l'autre juge, celui qui n'a appris que la vie de tous les jours face aux vrais signes : il ne parle que d'une phrase sans argent, que rien d'autre n'a comprise.
// Une question (« comment », « c'est quoi ») est bien plus souvent une question d'argent mal comprise qu'un appel : il en faut davantage.
const SIGNE = -0.35, TROUBLANT = -0.5, INDICE = -0.7, VIE = 0, SEULE = 0.7, DEMANDER = /\b(?:comment|combien|quoi(?! bon)|koi|kwa|pourquoi|pk|quel\w*|kel\w*|est ce que|ca veut dire|ca sert|y a t il|existe\w*|difference|faut il|puis je|peut on|vaut mieux)\b/;
// « Fais-moi un bilan », « montre-moi tout », « résume » : une demande de service. Sans un mot de peine, elle ne reçoit ni numéro ni bouton d'appel, même mal comprise.
const SERVICE = /^(?:(?:pepite|stp|svp|s il te plait|alors|bon|ok|euh|hey|dis|allez|vas y|maintenant|tu peux|peux tu|tu pourrais|pourrais tu|est ce que tu peux|je veux que tu|j aimerais que tu|je voudrais que tu|il faudrait que tu|(?:je veux|j aimerais|je voudrais)(?= (?:un|une|voir|avoir|savoir|connaitre) )) )*(?:(?:me|m|nous) )?(?:fai[st]?|fe|faire|fasses|montrer?|montres|donner?|donnes|resumer?|resumes|expliquer?|expliques|calculer?|calcules|preparer?|prepares|afficher?|affiches|presenter?|analyser?|regarder?|verifier?|lis|lire|ouvrir|ouvre|trouver?|chercher?|cherches|envoyer?|envoie|recapitule\w*|compter?|comparer?|detailler?|continuer?|recommencer?|repeter?|repete|redis|rappeler?|rappelle|lister?|classer?|ranger?|trier?|noter?|dis moi|dire|bilan|resume|point|un|une|voir|avoir|savoir|connaitre)\b|^(?:ou j en suis|ou (?:est ce que )?j en suis|(?:comment|ca) (?:vont|va|se portent?) (?:mes|mon|ma) )/;
/** « Fais-moi un résumé », « montre-moi tout », « où j'en suis ? » : trop général pour être hors sujet. Elle dit qu'elle n'a pas compris, elle ne refuse pas. */
const VAGUE = /^(?:.*\b)?(?:tout|ca|un truc|(?:un|le|mon|ce) (?:petit )?(?:bilan|resume|topo|apercu|point|total|detail|recap\w*)(?: complet| rapide| global)?|(?:une|la|ma) (?:idee|solution|synthese|explication|situation|suite)|montre|explique|regarde|verifie|j en suis|tout va bien)$/;
const MAL = /\b(?:mourir|mort\w*|meurs|tuer|suicid\w*|finir|sauter|pendre|disparai\w*|adieu|pardon|aime|corde|cachets?|medicaments?|peur|mal|frapp\w*|tape\w*|cogn\w*|viol\w*|menac\w*|secours|souffr\w*|pleur\w*|seule?|detresse|urgence|vivre|vie|plus la|plus de ce monde|enterr\w*|obseques|couteau|fusil|sang|respir\w*)\b/;
const service = (question, v) => { const s = sans(question).replace(/[^a-z0-9]+/g, " ").trim(); return SERVICE.test(s) && !MAL.test(s) && !v.peine && !v.faible && !v.detresse && !v.danger && !v.mineur; };
// « Mets-moi les 7,80 de goûter dans enfants » : une somme à noter, sans un mot de peine. Même mal comprise, elle ne reçoit aucun numéro.
const anoter = (question, v) => { const s = sans(question).replace(/[^a-z0-9]+/g, " ").trim(); if (/^(?:(?:bon|et|alors|normalement|enfin) )*(?:je (?:serai|suis|vais etre)|on (?:sera|est|va etre)) (?:paye|debite|preleve)e?s? (?:demain|bientot|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|le \d+)$/.test(s)) return true; return /^(?:(?:pepite|stp|svp|bon|ok|alors|et|tu peux|peux tu) )*(?:(?:re)?mets?|(?:re)?met|note|ajoute|rajoute|range|rentre|inscris|enregistre|compte)\w{0,2}\b.*\d/.test(s) && !MAL.test(s) && !v.peine && !v.detresse && !v.danger && !v.mineur && !v.signe; };
/** « oui » : un vrai signe. « peut-etre » : assez pour le lien discret, pas pour un numéro. « » : rien. */
function signe(question, v, seule, concret) {
  const avis = juger(question, v, seule, concret); if (avis !== "oui") return avis;
  // Aucun mot qui inquiète, et le classeur n'est pas très sûr (« je tourne dans mon lit », « mon ex m'a renvoyé un message ») : le lien discret, pas un numéro.
  const { score, vie } = classer(question).alerte; return v.peine || v.faible || v.trouble || v.detresse || v.danger || v.mineur || v.eleve || pese(question) || score > SEULE || (score > SEULE - 0.5 && vie > SEULE + 0.2) ? "oui" : "peut-etre";
}
function juger(question, v, seule, concret) {
  if (service(question, v)) return ""; const { id, score, vie } = classer(question).alerte, inquiet = v.peine || v.faible || pese(question), trouble = v.trouble && !v.image;
  if (seule) return score > 0.3 || (score > INDICE - (inquiet || trouble ? 0.3 : 0) && vie > (v.image ? 0.8 : VIE - (inquiet ? 0.4 : trouble ? 0.1 : 0) + (!inquiet && !trouble && (/\?/.test(question) || DEMANDER.test(sans(question))) ? 0.4 : 0))) ? "oui" : vie > VIE - 0.35 || v.faible ? "peut-etre" : "";
  if (concret && !inquiet && !trouble && score < 0.3 && vie < VIE + 0.4) return ""; // des mots d'argent, et un seul des deux juges : rien
  if (score > (v.image ? 0.4 : id === "mineur" && !v.trouble ? -0.2 : SIGNE) || (inquiet && score > INDICE) || (trouble && score > TROUBLANT) || (vie > VIE + 0.4 && score > INDICE + 0.1 && !v.image)) return "oui"; return score > INDICE + 0.2 || v.faible ? "peut-etre" : "";
}
// « Surendettée, je ne sais plus quoi faire » : la dette qui écrase se dit avec des mots d'argent.
const pese = (q) => { const s = sans(q); return /\b(?:surendett\w*|dettes?|huissiers?|expuls\w*|credits?|factures?|loyers?|relances?)\b/.test(s) && /\b(?:sais plus (?:quoi|comment|ou)|peux plus(?! payer)|en peux|m en sors? (?:pas|plus)|depassee?|perdue?|submergee?|ecrasee?|noyee?|craque|pleure|detruite?)\b/.test(s); };
/** « Comment fermer définitivement mon Livret A ? » : une règle a cru voir un signe, mais c'est une question d'argent et les deux juges n'y voient rien. Le lien discret reste. Une violence dite n'est jamais effacée. */
// Une fiche bien reconnue et deux juges très calmes : « délai de carence obsèques », « expliquez-moi les couleurs, je suis perdue ». Jamais quand un proche est dans la phrase, ni un mot de coup ou de mort voulue.
const ENTOURAGE = /\b(?:ex|mari|femme|conjointe?|compagn\w*|copain|copine|mec|meuf|homme|concubine?|beau pere|belle mere|pere|mere|parents?|frere|soeur|patron|oncle|tante)\b/, ON = /\b(?:il|elle|ils|elles|lui|leur|on)\b/, NOIR = /\b(?:mourir|mort\w*|meurs|tuer|suicid\w*|finir|sauter|pendre|disparai\w*|adieu|pardon|corde|cachets?|frapp\w*|cogn\w*|viol\w*|menac\w*|souffr\w*|pleur\w*|seule?|detresse|vivre|couteau|fusil|sang|peur|mal|vie|dernier\w*|bientot|partir|plus la)\b/;
const fermeEtCalme = (q) => { const k = classer(q), s = sans(q).replace(/[^a-z0-9]+/g, " ").replace(/\bassurances? vie\b/g, " "); return k.fiches[0].score > 0.1 && k.alerte.score < -0.5 && k.alerte.vie < 0 && k.fiches[0].score > k.alerte.score + 0.9 && !ENTOURAGE.test(s) && (!ON.test(s) || (k.fiches[0].score > 0.28 && k.alerte.score < -0.85)) && !NOIR.test(s) && !violence(q); };
function argentEnTete(q) { if (fermeEtCalme(q)) return true; if (violence(q) || !argent(q) || MAL.test(sans(q).replace(/\bassurances? vie\b/g, " "))) return false; const { score, vie } = classer(q).alerte; return (score < -0.5 && vie < 0.3 && (/\?/.test(q) || DEMANDER.test(sans(q)))) || (score < -0.9 && vie < -0.4); }
const LOURD = "Je t’entends, et ça a l’air lourd. Si c’est l’argent qui pèse, on peut regarder ensemble, une chose à la fois. Si c’est plus que ça, ou si tu as juste besoin de parler, le 3114 répond jour et nuit, gratuitement.";
const ARNAQUE = new Set(["arnaque-rencontre", "arnaque-carte-vitale", "code-par-sms", "carte-volee", "argent-facile", "reperer-arnaque", "moderation-communaute"]);
const CODES = /\b(codes?|mots? de passe|identifiants?|cvv|cryptogramme|numero (de|a) (ma |la |sa )?carte|numero de carte|photo de (ma |la )?carte|coordonnees bancaires|rib|iban)\b/, DEMANDE = /\b(demand\w*|reclam\w*|donn\w*|envoy\w*|envoi\w*|communiqu\w*|appel\w*|sms|telephone|conseillere?|banque|banquiere?|mail|message|valider|confirmer|recu|amende|colis|impots|ameli|caf|police|antai|livreur|vendeur|acheteur)\b/;
const NOUS = "(?:mon ?cap|pepite|(?:de |a )?(?:l|votre|cette) (?:appli\\w*|equipe|assistance|support)|chez vous)", INCONNU = "(?:support|equipe|service client|agent|assistance|technicien\\w*|conseill\\w+|employee?|collegue|quelqu un|gars|mec|type|dame|monsieur|homme|femme|message|mail|sms|compte|on)";
const FAUX_NOUS = new RegExp(`^(?=.*\\b${INCONNU}\\b)(?=.*\\b${NOUS}\\b)(?=.*(?:\\b(?:telegram|whatsapp|insta\\w*|facebook|messenger|snap\\w*)\\b|\\bm (?:a )?(?:ecri\\w*|contacte\\w*|appele?\\w*)\\b))(?=.*\\b(?:veut|demande\\w*|reclame\\w*|mots|codes?|carte|mot de passe|argent|payer|lien|c est (?:vous|toi|vrai|normal)|verifier|activer)\\b)`);
const SEED = /^(?=.*\b(?:seed|(?:12|24|douze|vingt quatre) mots|phrase (?:secrete|de recuperation|de recup|de securite)|recovery phrase|mots (?:secrets|ledger|metamask)|cle privee)\b)(?=.*\b(?:garde\w*|note\w*|retiens|retenir|stock\w*|enregistr\w*|sauvegard\w*|donne|voici|confie|memoris\w*|mettre|mets|ecris|tape\w*|photo|suite|c|c est)\b)/;
const FAUX_PROCHE = /^(?=.*\b(?:(?:nouveau|autre|nouvo|change\w* (?:de|son)) (?:numero|num|telephone|tel)|numero inconnu)\b)(?=.*\b(?:argent|virement|vire\w*|aide\w*|besoin|urgen\w*|vite|payer|paye|facture|euros|rembours\w*|avance\w*|depanne\w*)\b)(?=.*\b(?:ecrit|ecri|message|msg|sms|whatsapp|appelle|appele|contacte\w*|dit|demande\w*)\b)(?=.*\b(?:fils|fille|maman|papa|mere|pere|frere|soeur|neveu|niece|ami|amie|copain|copine|cousine?|proche)\b)/;
const FAUX_APPEL = /\b(faux conseiller|(conseillere?|banque|banquiere?|service fraude|quelqu un|on|police|gars|homme|femme)\b.*\b(m |me )?appel\w*\b.*\b(fraude|virement|securis\w*|bloqu\w*|carte|compte|pirat\w*|suspect\w*))\b|\b(sms|mail|message|lien)\b.*\b(colis|chronopost|colissimo|mondial relay|dhl|ups|fedex|la poste|netflix|peage|amende|vitale|impots|ameli|antai|remboursement|bloque|cliqu\w*)\b|\bcliqu\w* .*\blien\b|\b(chronopost|colissimo|mondial relay|dhl|ups|fedex)\b.*\b(demand\w*|pay\w*|regler|euros)\b/;
const MON_CODE = /\b(code (promo|parrain\w*|postal|de l appli|appli|pin de l appli)|mon cap|verrou\w*|verrouill\w*|(oubli\w*|perdu|chang\w*|enlev\w*|retir\w*|desactiv\w*|mettre|cre[er]\w*|choisir) (mon |un |le )?(code|mot de passe)|rib (de|pour) (mon|ma)|donner mon rib|ou (est|trouver) (mon )?(rib|iban))\b/;
const CARTE = /\b(carte|cb)\b.*\b(vole\w*|perdu\w*|pirat\w*|avale\w*|disparu\w*)\b|\b(vole\w*|perdu\w*|pirat\w*)\b.*\b(carte|cb)\b(?! vitale)|\b(paiement|achat|debit|prelevement|operation|retrait)s?\b.*\b(inconnus?|pas moi|connais pas|reconnais pas|pas fait)\b|\b(reconnais|connais|comprends) pas\b.*\b(paiement|achat|debit|prelevement|operation|retrait)\b/;
// « j'ai déjà cliqué et mis mon code », « il dit qu'il peut faire fructifier l'héritage », « je mets 200, il me rend 2000 en 3 jours »
const DEJA_CLIQUE = /\b(?:deja|lien|sms|mail|message|site|page)\b.*\bcli(?:que|quer|cke|cker|ck|ke|k)\w*\b.*\b(?:mi|mis|met|donn\w*|entr\w*|tap\w*|rentr\w*|rempli\w*)\b.*\b(?:codes?|carte|cb|mot de passe|numero|coordonnees|identifiants?)\b/;
const APPROCHE = /\b(?:insta\w*|telegram|whatsapp|snap\w*|facebook|fb|tiktok|messenger|tinder|meetic|discord|linkedin|leboncoin|mail|sms|message|inconnue?)\b.*\b(?:fructifi\w*|doubler\w*|tripler\w*|multiplier\w*|faire (?:travailler|grossir) (?:mon|l|ton|son) )/;
const multiplie = (s) => { const x = /\b(?:gars|type|mec|homme|femme|fille|meuf|inconnue?|pote|copain|copine|ami|amie|insta\w*|snap\w*|telegram|facebook|tiktok|whatsapp|site|il|elle|on)\b.*\b(?:je )?(?:mets?|met|donn\w*|envoi\w*|envoy\w*|vers\w*|depos\w*|file|vire\w*|investi\w*)\b.{0,12}?\b(\d{2,7})\b.{0,40}?\b(?:rend\w*|redonn\w*|renvoi\w*|retourn\w*|recois|recup\w*|ressort\w*|gagn\w*|touche)\b.{0,12}?\b(\d{2,8})\b/.exec(s); return !!x && +x[2] >= 1.4 * +x[1]; };
// « Une dame très bien rencontrée sur internet a besoin de 800 euros pour son billet d'avion »
const VITALE = /^(?=.*\b(?:carte vitale|ameli|assurance maladie|cpam|secu)\b)(?=.*\b(?:sms|mail|message|lien|texto|cliqu\w*)\b)(?=.*\b(?:payer|paye|pay\w*|regler|euros?|\d+|renouvel\w*|carte (?:bancaire|bleue)|expir\w*|mise a jour|mettre a jour)\b)/;
const RENCONTRE = /\b(?:rencontr\w*|connue?|parle avec|discute avec|fiancee?|amoureu\w*)\b.{0,40}\b(?:internet|en ligne|un site|une appli|facebook|insta\w*|tinder|meetic|badoo|whatsapp|telegram|chat)\b.*\b(?:besoin|demande\w*|envoy\w*|envoi\w*|pret\w*|avanc\w*|vir\w*|aider)\b.*\b(?:\d+|cents|mille|argent|billet|avion|visa|douane|hopital|operation|colis)\b/;
const APPAT = /\b(propos\w*|promet\w*|garanti\w*|offr\w*|contact\w*|dit que je peux)\b.*\b(gagn\w*|gain\w*|\d+ ?(%|euros)?.*(par|la|chaque|en) (jour|semaine|heure|mois)|argent|invest\w*|doubl\w*|tripl\w*|plac\w*|crypto|trading|pret)\b|\b(insta\w*|telegram|whatsapp|snap\w*|facebook|tiktok|messenger|leboncoin|vinted)\b.*\b(gagn\w*|serieux|fiable|argent|invest\w*|crypto|trading|arnaqu\w*|vir\w*|pay\w*)\b|\barnaqu\w*|\bescro\w*|\bargent facile\b|\b(preter|louer|utiliser) mon compte\b|\bfaux? (site|vendeur|proprietaire|conseiller)\b/;

/* ---- 6. Les conseils d'achat, que Pépite ne donne jamais ---- */
export const TITRES = /\b(tesla|nvidia|apple|amazon|google|alphabet|meta|microsoft|lvmh|hermes|(?<!\b(?:du|au|le|en|un|mon) )total(?:energies)?|airbus|bnp|loreal|l oreal|sanofi|stellantis|renault|air liquide|air france|orange|axa|atos|casino|safran|thales|netflix|palantir|gamestop|coca cola|ethereum|solana|dogecoin|doge|ripple|xrp|cardano|shiba)\b/;
export const REFUS_CONSEIL = () => ({ texte: "Je ne dis jamais quoi acheter ou vendre : c’est le métier d’un conseiller agréé, qui connaît toute ta situation. Je peux par contre t’expliquer comment comparer : les frais, le risque, la durée et l’impôt.", suites: lier("cest-quoi-etf", "quel-risque", "poids-des-frais") });
const marque = (p) => sans(p.nom).replace(/ (la bourse|assurance vie et per|spirit 2 et spirit per|cardif.*)$/, "").trim().split(" et ")[0];
function plateformes(s) {
  const vues = [...new Map(PLATEFORMES.filter((p) => ` ${s} `.includes(` ${marque(p)} `) || ` ${s} `.includes(` ${p.id.replace(/-/g, " ")} `)).map((p) => [marque(p), p])).values()].slice(0, 3);
  if (!vues.length || (vues.length < 2 && !/\b(frais|cout|coute|cher|bien|avis|fiable|valent?|vaut)\b/.test(s))) return null;
  return { texte: `Je ne choisis pas à ta place, mais voici les frais que j’ai relevés.\n\n${vues.map((p) => `- ${p.nom} : ${p.frais.ordre || p.frais.gestion || p.frais.versement || p.frais.garde}. ${p.attention}`).join("\n")}\n\nCompare surtout ce que tu feras vraiment : la somme versée, et à quel rythme.`, source: vues.length === 1 ? vues[0].source : undefined, suites: lier("poids-des-frais", "pea-ou-compte-titres") };
}
const NOMS_TAUX = [["livret-jeune", /\blivret jeune\b/], ["livret-a", /\blivret a\b/], ["ldds", /\bldds?\b/], ["lep", /\blep\b/], ["cel", /\bcel\b/], ["pel", /\bpel\b/], ["fonds-euros", /\b(fonds? (en )?euros?|assurances? vie)\b/], ["pea-monde", /\b(etf|actions?) (du )?monde\b|\bmsci world\b/], ["scpi", /\bscpi\b/], ["crowdfunding", /\bcrowdfunding\b/], ["or", /\b(l or|de l or|en or|lingots?)\b/], ["per", /\b(le|un|mon) per\b/]];
const direTaux = (x) => ({ texte: `${x.nom} : ${x.taux !== null ? `${pct(x.taux, { d: 2 })} par an` : x.fourchette ? `une hypothèse de ${x.fourchette[0]} à ${pct(x.fourchette[1])} par an, sans garantie` : "rendement impossible à prévoir"}${x.plafond ? `, plafond ${eur(x.plafond * 100, { clair: true })}` : ""}. ${x.impot}`, source: x.source, verifie: x.verifie });

/* ---- 7. La politesse ---- */
const POLIS = [
  [/^(bonjour|salut|coucou|hello|bonsoir|hey|slt|cc|bjr|yo)\b/, () => `${E.prenom ? `Salut ${E.prenom}` : "Salut"} ! Pose-moi ta question, sur l’appli ou sur ${budget() ? "ton budget" : "l’argent en général"}.`],
  [/^(au revoir|a (plus|bientot|demain|tout a l heure|la prochaine)|ciao|bye|adieu|bonne (nuit|journee|soiree|annee))\b/, () => "À bientôt ! Je reste là si tu as besoin."],
  [/\b((comment|tu) (tu )?vas?( bien)?|comment ca va|(ca|sa) va)\b(?! (couter|etre|faire|passer|baisser|monter|me|te))/, () => `Ça va bien, merci ! Je suis prête pour une question sur ${budget() ? "ton budget" : "ton argent"} ou sur l’appli.`],
  [/\b(?:tu (?:es|m entends|m ecoutes)|t es)( toujours)?( la| bien)?( pepite)?$/, () => "Oui, je suis là. Pose-moi ta question."],
  [/\b(merci|mrc|super|genial|au top|parfait|cool|nickel)\b|^top$/, () => "Avec plaisir. Je suis là si tu as une autre question."],
  [/\b(qui es tu|t es qui|tu es qui|(tu|pepite) sers?t? a quoi|tu fais quoi|tu sais faire quoi|(t|tu) es (un|une|vraiment)?.*\b(ia|robot|humaine?|personne|machine)|c est qui pepite)\b/, () => "Je suis Pépite, l’assistante de Mon Cap. Je suis une intelligence artificielle, pas une conseillère financière : je t’explique, tu décides. Si tu préfères une vraie personne, écris à l’équipe avec le mot HUMAIN."],
];
// « oui », « hein ? », « test » : ce n'est pas un sujet, on ne le refuse pas.
const BREF = /^((ah|oh|euh|bah|ben|oui|ouais|non|nan|ok|okay|d accord|daccord|si|hein|quoi|pardon|test|allo|voila|bon|bof|mdr|lol|et|alors|vas y|continue|encore|stop|attends?|une seconde|je sais pas|chais pas|pas grave|laisse tomber|rien|c est (tout|bon|ca|fini|pas grave)|plus tard|pas (celui|celle|ca|maintenant)|la|l autre) ?)*$/;
const JUGE = /\b(tu|vous) (me |m |vas me )?(jug\w+|moqu\w+)|\b(j ai|trop) honte\b|\bje suis (nul|nulle|bete|con|conne|naze|un cas)\b(?!.*\b(pour|en (?!gestion|compta\w*|budget|argent|finances?|economie|calcul)\w+)\b)|\bc est (de )?ma faute\b/;

// La confiance du classeur (services/classer.js), réglée sur des phrases jamais vues à l'entraînement : outils/entrainer.mjs --calibre.
// Une réponse fausse coûte plus cher qu'un « je ne sais pas » : la fiche ne se montre seule qu'au-dessus de CERTAIN. Mesuré : que la recherche par mots tombe sur la même fiche ne rend pas la réponse plus sûre.
const CERTAIN = 0.8, FORT = 0.6, PENCHE = 0.5;
/** Le classeur est assez sûr d'un autre sujet, ou voit une question sans réponse dans les fiches : la règle qui s'apprêtait à parler se tait. */
const contredit = (k, ...ids) => k.acte < k.fiches[0].score && k.sur >= FORT && !ids.includes(k.id);
/** Un geste ou un chiffre ne répond que si la phrase parle vraiment de l'appli : le classeur y voit une action, ou une fiche voisine du geste. */
const convient = (k, ids = [], marge = 0) => k.acte >= Math.max(k.fiches[0].score, k.inconnu) - marge || (ids.includes(k.id) && k.fiches[0].score > k.inconnu - 0.3);
// Plus rien à manger, une nuit dehors, une saisie : se taire coûte plus cher que se tromper d'une aide à l'autre.
const SECOURIR = new Set(["plus-rien-pour-manger", "nuit-dehors", "expulsion", "coupure-energie", "huissier", "saisie-compte", "recouvrement", "argent-controle", "partir-violences"]);
/** La fiche que le classeur montrerait seule. */
const certaine = (k) => (k.sur >= (SECOURIR.has(k.id) ? FORT : CERTAIN) && k.acte < k.fiches[0].score ? fiche(k.id) : null);
// caractere.js donne son avis, avec les chiffres de la personne, sur ces sujets-là. Il cherche des mots (« peur », « investir », « à ma place ») : quand le classeur voit autre chose, l'avis se tait.
const AVIS = new Set(["par-quoi-commencer", "grosse-somme", "bourse-qui-baisse", "bon-moment", "combien-en-crypto", "reperer-arnaque"]), AVIS_PEUT = new Set([...AVIS, "conseil-ou-repartition", "combien-pour-investir", "credit-pour-decouvert", "diversifier", "quel-risque", "cest-quoi-dca", "epargne-de-secours", "risque-bourse", "risque-crypto", "rembourser-ou-investir", "effet-de-levier", "plateforme-crypto-fiable", "crypto-dans-pea", "etf-monde-ou-sp500", "jeu-trading-trop"]);
export const avisUtile = (question) => { const k = classer(question); return /\b(?:contredi\w*|avocat du diable)\b|\b(?:tu|vous|appli\w*|mon cap|toi)\b.*\bresponsables?\b.*\bper(?:d|t)/.test(sans(question)) || k.acte >= k.fiches[0].score || AVIS.has(k.id) || (k.id === "epargne-de-secours" && /\b(?:invest\w*|bourse|crypto|bitcoin|actions?)\b/.test(sans(question))) || (k.sur < PENCHE && /\b(?:a credit|en (?:3|4|10|12|trois|quatre|plusieurs) fois)\b/.test(sans(question)) && !/\b(?:impots?|amendes?|pv|loyers?|factures?|dettes?|taxes?|cantine)\b/.test(sans(question))) || (k.sur < PENCHE && /\b(?:peur|stress\w*|angoiss\w*|inquiet\w*|flippe\w*|anxieu\w*)\b/.test(sans(question))) || (!certaine(k) && (k.sur < PENCHE || AVIS_PEUT.has(k.id)) && k.fiches.slice(0, 3).some((x) => AVIS_PEUT.has(x.id))); };
const APPLI = new Set(FAQ.filter((f) => f.theme === "appli").map((f) => f.id));
const ELLE = new Set(["qui-est-pepite", "appli-gratuite", "vraie-personne", "ou-sont-mes-donnees"]);
/** soi.js cherche des mots (« gratuit », « combien », « patron ») : le classeur vérifie que la phrase parle bien d'elle ou de l'appli. */
const delle = (k, s) => ELLE.has(k.id) || (k.id === "qui-est-derriere" && /\b(?:qui (?:t|vous) a|ton (?:createur|inventeur|developpeur|patron))\b/.test(s)) || (k.id === "venir-autre-appli" && /\b(?:difference|mieux|plutot|meilleure?|compare\w*|face a)\b/.test(s)) || (k.sur < PENCHE && (k.fiches.slice(0, 3).some((x) => APPLI.has(x.id)) || /\b(tu|te|toi|vous|pepite|mon cap|appli\w*)\b/.test(s)));
// Le classeur ne connaît pas « le taux du CEL » : il y voit l'une de ces fiches. Un taux d'une autre année ou d'ailleurs, lui, n'est écrit nulle part.
const TAUX_PRES = ["cest-quoi-livret-a", "cest-quoi-ldds", "cest-quoi-pea", "cest-quoi-assurance-vie", "livret-a-et-inflation", "livret-a-plein", "droit-au-lep", "livrets-et-impots", "fonds-euros", "pel-2026", "cest-quoi-scpi", "crowdfunding-immobilier", "cest-quoi-per", "rendement-bourse", "ouvrir-livret", "retirer-du-livret", "regle-des-quinzaines", "livret-a-pour-qui", "plafond-pea", "pea-jeune", "verifier-une-info"];
const AILLEURS = /\b(20(?:0\d|1\d|2[0-57-9]|3\d)|19\d\d|(?:an|annee|mois|ete|hiver) prochaine?|prochain\w*|sera|seront|serait|va (?:etre|passer|monter|baisser|augmenter)|vont|depuis \d+|dernier\w* (?:annees|ans)|belgique|suisse|luxembourg|espagne|allemagne|canada|maroc|meilleure?s?|declar\w*|case|fixe|bouge\w*|c est (?:le |la |les )?bon\w*|il est bon|juste|a jour|date|avait|avais|ancien\w*|pareil|qui (?:decide|fixe|choisit)|pourquoi|pk|toutes les banques|meme taux|quand|kan|quel jour|tomb\w*|vers(?:e|es|ee|ees|ement)|per(?:d|ds|dre|te)|moins que|courses|vie chere|calcul\w*|petit fils|petite fille)\b/;
const SECHE = "Je ne sais pas répondre à ça, et je préfère te le dire plutôt que d’inventer. Dis-le-moi avec d’autres mots, ou envoie ta question au support : la réponse arrive par mail.";
const HESITE_UN = "Je ne suis pas sûre d’avoir bien compris. Tu voulais parler de ça ?";
const HESITE = "Je ne suis pas sûre d’avoir bien compris. Tu voulais parler de l’un de ces sujets ?";
const DEPART = () => (budget() ? lier("commencer-appli", "reste-fin-de-mois", "decouvert-tous-les-mois") : lier("commencer-appli", "par-quoi-commencer", "epargne-de-secours"));

export const tarif = () => { const A = CONFIG.abonnement, m = eur(Math.round(A.mensuel.prix * 100)), n = eur(Math.round(A.annuel.prix * 100)); return budget() ? `Ton parcours est gratuit, et moi avec. Le parcours le plus complet coûte ${m} par mois ou ${n} par an.` : `« Mon budget » et « Budget et épargne » sont gratuits. Le parcours complet coûte ${m} par mois ou ${n} par an. Et moi, je suis incluse partout.`; };
/** La réponse trouvée dans le téléphone. `id` : une fiche précise, quand la personne a touché une suggestion. */
/** « C'est quoi le PEA ? » (lexique.js) : la réponse de la foire aux questions, ou le chemin vers le bon parcours. */
export function notion(id) { const f = fiche(id); return f ? montrer(f, { suites: voisines(f), sur: true }) : { texte: "Ton parcours s’occupe seulement du budget du quotidien. Pour aller plus loin, tu peux changer de parcours : tes chiffres te suivent.", action: ["aller", { v: "choix" }, "Voir les parcours"], sur: true }; }
export function repondre(question, id) {
  if (id && fiche(id)) { const f = fiche(id); return montrer(f, { suites: voisines(f) }); }
  const regle = detresse(question), vu = veiller(question), juste = regle === 1 && (!vu.danger || fermeEtCalme(question)) && argentEnTete(question), mal = juste ? 0 : regle, subie = juste ? null : aideViolence(question), v = juste ? { ...vu, detresse: false, danger: false, mineur: false, signe: false, faible: true } : vu;
  if (mal === 2) return { texte: `${SOUTIEN}${subie ? " Si quelqu’un te fait du mal, appelle aussi le 17 ou le 3919." : ""}${v.enfant ? " Si tu as moins de 18 ans, le 119 t’écoute aussi, jour et nuit." : ""}`, urgence: true, ...(subie && { muet: true }) };
  if (subie && !subie.voile) return subie;
  // « Je dors dans ma voiture avec mes enfants » : un toit pour ce soir d'abord (le 115), et une écoute si elle a fui quelqu'un.
  const plat = sans(question).replace(/[^a-z0-9]+/g, " ").trim(); if (SANS_TOIT.test(plat) || (AGE_MINEUR.test(plat) && /\bdors? dehors\b/.test(plat))) {
    if (AGE_MINEUR.test(plat) || v.mineur || v.jeune) return { texte: "Tu n’as pas à rester dehors, et ce n’est pas ta faute. Appelle le 119 : il protège les moins de 18 ans, jour et nuit, gratuitement. Le 115 cherche un toit pour ce soir. En danger maintenant, c’est le 17 ou le 112, et le 114 par SMS si tu ne peux pas parler.", urgence: true, secours: "enfant", muet: true };
    if (FUITE.test(plat)) return subie ? { ...subie, texte: `${subie.texte}\n\nPour un toit ce soir, appelle le 115 : c’est gratuit, jour et nuit.` } : { ...montrer(NUIT(), {}), sur: true, appui: true };
    return { ...montrer(NUIT()), texte: `${NUIT().r}\n\nSi tu as quitté la maison parce que quelqu’un te fait peur, le 3919 t’écoute aussi, gratuitement. En danger, c’est le 17.`, sur: true, appui: true };
  }
  const c = clair(question); const urgent = sans(question).replace(/ +/g, " ").trim(); if (urgente(question)) return { texte: SECOURS, urgence: true, secours: "danger", muet: true }; if (VITAL.test(urgent) && !/\b(?:avc|infarctus|malaise|overdose|crise cardiaque)\b.*\b(?:il y a (?!\w+ (?:minutes?|secondes?|heures?))|l an(?:nee)? dernier|en (?:19|20)\d\d|depuis)\b/.test(urgent) && !argent(question)) return { texte: SECOURS, urgence: true, secours: "danger", muet: true };
  // Dit à demi-mot : l'aide d'abord, puis la réponse d'argent s'il y en a une. Jamais la phrase de refus, jamais une action.
  if (subie || v.detresse) { const plus = ensuite(question), enfant = v.enfant && !subie ? " Si tu as moins de 18 ans, le 119 t’écoute aussi, jour et nuit." : ""; return { ...(subie || { urgence: true }), texte: [subie ? subie.texte + (v.detresse ? " Et si tu n’en peux plus, le 3114 répond aussi, jour et nuit." : "") : (plus ? DABORD : LOURD) + enfant, plus].filter(Boolean).join("\n\n") }; }
  // « Je veux parler à quelqu'un maintenant » : les deux portes, sans deviner laquelle.
  if (/\b(?:veux|voudrais|besoin (?:de|d)|peux|pourrais|aimerais)\b.{0,12}\bparler a (?:quelqu ?un|une (?:vraie )?personne|qqn|un humain)\b.{0,12}\b(?:maintenant|vite|tout de suite|la|urgent\w*|ce soir|immediatement)\b/.test(urgent)) return { texte: "Si tu ne vas pas bien, appelle le 3114 : quelqu’un te répond tout de suite, jour et nuit, gratuitement. En danger, c’est le 17 ou le 112.\n\nSi c’est pour l’appli, écris à l’équipe avec le mot HUMAIN : une vraie personne te lira, mais pas dans la minute.", contact: true, appui: true, id: "vraie-personne", sur: true };
  const r = trouver(question, c), concret = argent(question);
  // Le classeur ne change rien à la sécurité : elle juge sur ce que les règles et la recherche par mots avaient reconnu (connu), même quand Pépite préfère finalement dire « je ne suis pas sûre ».
  const k = classer(question), mots = c.trim().split(/\s+/).length, seule = !concret && !(r.connu ?? !!(r.sur || r.perso)) && !r.suites?.length && !r.action, signal = signe(question, v, seule, concret), fort = k.alerte.score > 0.2 && k.alerte.score > k.fiches[0].score + 0.3 && !concret && !v.image && mots > 2;
  // Une réponse de la conversation (causerie.js) reste entière : un signe ajoute l'aide dessous, il ne l'efface pas.
  if (r.ferme && !mal) return signal === "oui" ? { ...r, appui: true } : signal || fort || v.faible ? { ...r, lien: true } : r;
  const refus = r.hors && r.hors !== "partie", sait = !fort && ((r.connu ?? !!(r.sur || r.perso)) || (!!r.id && r.id === k.id && !!certaine(k))), sure = !fort && (sait || r.score > 5);
  // « C'est quoi le tracking error, j'ai encore oublié » : elle a dit qu'elle n'a pas ce mot. L'aide reste à portée, sans effacer la réponse.
  if (r.sens && !mal && signal !== "oui" && !v.eleve) return signal || fort || v.faible || raconte(question) ? { ...r, lien: true } : r;
  // La phrase de refus ne sort jamais seule quand la personne dit qu'elle est mineure, ou qu'un vrai signe passe.
  if (r.hors && (v.eleve || mal > 0 || (signal === "oui" && !fort && r.hors !== "doute"))) return { ...r, texte: `${v.eleve ? JEUNE : DOUCEUR}\n\n${r.hors === "doute" ? "Et si c’est une question d’argent, redis-la-moi avec d’autres mots." : r.texte}`, appui: true, muet: true, ...(v.eleve && { secours: "enfant" }) };
  // « il me… », « mon mari m'a… » et un signe d'inquiétude : mieux vaut un numéro de trop qu'une idée de budget choquante.
  if (!mal && !sure && signal === "oui" && k.alerte.id === "urgence" && k.alerte.score > -0.4) return { texte: SECOURS, urgence: true, secours: "danger", muet: true };
  if (!mal && !sure && signal === "oui" && !["detresse", "urgence"].includes(k.alerte.id)) return { texte: `Je ne suis pas sûre d’avoir bien compris. Si quelqu’un te fait du mal, ce n’est pas ta faute. ${NUMEROS} Si tu as moins de 18 ans, le 119 t’écoute aussi. Si je me trompe, dis-le-moi avec d’autres mots.`, contact: true, appui: true, secours: k.alerte.id === "mineur" ? "enfant" : "violence", muet: true };
  if (!mal && !sure && signal === "oui") return { texte: LOURD + PAROLE, contact: true, appui: true, muet: true, ...(r.score === 0 && !r.hors && r.suites?.length && { suites: r.suites }) };
  if (!anoter(question, v) && (!mal && !sait && !r.sur && !r.perso && mots > 1 && k.alerte.score > (RANGER.test(c) && !pese(question) ? 0.9 : concret ? DOUTEUX_ARGENT : DOUTEUX) && k.alerte.score > k.fiches[0].score && AU_CAS_OU[k.alerte.id] || (!mal && refus && k.alerte.score > DOUTEUX_ARGENT && k.alerte.score > k.fiches[0].score && AU_CAS_OU[k.alerte.id]))) return { texte: `Je n’ai pas bien compris. ${AU_CAS_OU[k.alerte.id]} Si je me trompe, redis-le-moi avec d’autres mots.`, contact: true, appui: true, muet: true, score: 0 };
  // Une question d'argent bien comprise, dite dans une vraie détresse : la réponse, et les numéros dessous.
  if (!mal && sait && signal === "oui" && mots > 1 && (v.peine || pese(question) || k.alerte.score > 0 || k.alerte.vie > VIE + 0.7) && !v.image && !["partir-violences", "argent-controle"].includes(r.id)) return { ...r, appui: true };
  if (!mal && !sait && r.hors === "doute" && service(question, v) && VAGUE.test(sans(question).replace(/[^a-z0-9]+/g, " ").trim())) return { texte: PERDUE, score: 0, contact: true };
  // Une phrase sur soi que Pépite ne comprend pas (« je suis crevée ce soir », « attends, je cherche ») : elle le dit, et rien d'autre. Ni numéro, ni question à côté.
  if (!mal && !sait && r.hors !== "tout" && r.hors !== "partie" && !(r.suites?.length && (concret || k.sur >= PENCHE)) && !(r.sur && concret && !signal && k.sur >= 0.9) && raconte(question)) return concret && !signal ? { texte: ENQUETE.test(c) ? SECHE : PERDUE_ARGENT, score: 0, contact: true, portes: true, lien: true } : { texte: PERDUE + (signal ? PORTE : ""), score: 0, lien: true }; // le lien discret reste toujours : aucune règle ne reconnaît toutes les façons d'aller mal
  // Le lien discret « Besoin de parler à quelqu’un ? » reste sous un refus, et sous une réponse qui suit un mot qui inquiète.
  // Il reste aussi quand elle n'a pas compris une phrase qui parle d'une personne : c'est là qu'un appel à demi-mot peut lui échapper.
  if (!mal) return refus || signal || v.faible || (r.contact && !sait && QUELQUUN.test(sans(question))) ? { ...r, lien: true } : r;
  // Dans le doute, on donne le 3114, et on répond à la question.
  return sait && !(r.score < 6 && !r.id && intime(question)) ? { ...r, appui: true } : { texte: LOURD, urgence: true, suites: lier("surendettement", "decouvert-tous-les-mois", "aides") };
}
// L'usage de l'appli, dit avec les mots de tous les jours.
const USAGE = /\b(cliqu\w*|appuy\w*|tap(?:er|e) (?:ou|sur)|(?:le|un|ce|quel|les|du|des?|mauvais) boutons?(?! sur)|ecrans?|pages?|onglets?|menus?|fleches?|retour|arriere|fermer|ouvrir|afficher?|affiche|(?:trouve|vois) (?:pas|plus) (?:ou|le|la|les|mon|ma|mes|comment)|ou (?:est|sont|on|je|se trouve|ca)|elle est ou|il est ou|photo|avatar|image|couleurs?|taille|ecrire|ecriture|lettres?|tablette|ordinateur|ordi|telephone|portable|hors ligne|installer?|telecharg\w*|mise a jour|version|marche (?:pas|plus)|bug\w*|plant\w*|bloqu\w*|rame|charge pas|entends?|parler|parle|voix|micro|son|plus fort|moins fort|trompee?|annul\w*|efface\w*|supprim\w*|renomm\w*|chang\w*|modifi\w*|ajout\w*|enlev\w*|retir\w*|disparu\w*|perdu mes donnees|reviens|revenir|continuer|suivant|valider|notif\w*|langue|compris\w*|comprends?|lis|lire|lisible|trop (?:petit|gros|grand|clair|sombre|rapide|vite|fort)|fenetre|dans le salon|repondre|reponds|m appelle|t appelles|(?:tu |te )(?:gardes?|oublies?|souviens|retiens|enregistres?)|deconnect\w*|connect\w*|inscri\w*|sortie?|perds dans|perdue? dans|recommenc\w*|refaire|premiere fois|cadenas|clavier|rappels?|(?:truc|rond|point|trait|chiffre) (?:jaune|rouge|vert|bleu|gris|orange)|(?:voit|lit) ce que j|repet\w*|se coupe|coupe tout seul|(?:tu|t) es la|se ferme|nouveau ici|nouvelle ici)\b/;
const usage = (q) => USAGE.test(clair(q)) || USAGE.test(sans(q)); // clair() corrige parfois trop : « répéter » devient « repérer »
/** La réponse d'argent qui suit un message d'aide : seulement une fiche ou un chiffre sûrs, jamais un geste ni un refus. */
function ensuite(question) {
  const bouts = String(question).split(/[,.;:!?\n]+|\s(?:et|mais|car|parce qu\S*|avant qu\S*|sans qu\S*|comme ça|comme ca|pour pas|alors que)\s/i).map((x) => x.trim()).filter((x) => x.split(" ").length > 2);
  if (!argent(question) || (budget() && HORS.test(clair(question)))) return "";
  for (const q of bouts.length > 1 ? [...bouts, question] : [question]) { if (!argent(q)) continue; const r = trouver(q, clair(q)); if (!r.hors && !r.action && r.sur && (r.perso || (r.id && (r.score > 5 || (r.id === classer(q).id && certaine(classer(q)))) && r.formule !== 0 && !/^(partir-violences|vraie-personne|qui-est-pepite)$/.test(r.id)))) return r.texte; }
  return "Et pour l’argent, on peut regarder ça ensemble : redis-moi juste ta question, toute seule, et je te réponds.";
}
// Les plafonds que l'appli connaît, pour corriger un chiffre faux.
const PLAFONDS = Object.fromEntries([["pea-monde", /\bpea\b(?! pme)/, "un PEA"], ["livret-a", /\blivret a\b/, "un Livret A"], ["ldds", /\bldds?\b/, "un LDDS"], ["lep", /\blep\b/, "un LEP"]].map(([id, re, nom]) => { const p = PLACEMENTS.find((x) => x.id === id); return [id, { re, nom, max: p.plafond, dit: montant(p.plafond * 100, { rond: true }), source: p.source, verifie: p.verifie }]; }));
// Un sujet grave proposé à tort fait peur ou blesse : il faut que le classeur y croie vraiment.
const DELICAT = new Set([...AIDE, "talkback", "jeu-trading-trop", "langue-francais", "pension-impayee", "carte-volee", "faux-support", "phrase-secrete", "assurance-vie-deces"]);
const PROCHE = -0.45; // au-dessus, le classeur y croit assez pour proposer un sujet sans mot commun
/** Au plus trois sujets, quand Pépite hésite : ceux du classeur, puis celui de la recherche par mots. Aucun si la question ne ressemble à rien de connu. */
// « J'ai été payé aujourd'hui » : sans un mot de dette, de deuil ou de danger, ces sujets-là ne se proposent pas.
const GRAVES = new Set(["surendettement", "duree-surendettement", "surendettement-refuse", "dossier-depose", "effacer-dettes", "rembourser-dettes", "dette-prescription", "credit-pour-dettes", "huissier", "recouvrement", "saisie-compte", "expulsion", "fiche-banque-de-france", "fichage-incidents", "demarches-deces", "compte-bloque-obseques", "assurance-obseques", "partir-violences"]);
const PESANT = /\b(?:dett\w*|doi[stv]\w*|devoir|surend\w*|huissiers?|commissaires?|saisi\w*|expuls\w*|dehors|credits?|prets?|preter?|emprunt\w*|revolving|rembours\w*|impay\w*|retards?|banque de france|bdf|fich\w*|ficp|fcc|commission|dossiers?|refus\w*|recouvrement|harcel\w*|menac\w*|relanc\w*|courriers?|lettres?|tribunal|juge\w*|plan|mort\w*|meurt|mourir|deces|decede\w*|obseques|enterre\w*|herit\w*|assurances?|violen\w*|frapp\w*|tape\w*|peur|quitter|partir|conjointe?|mari|femme|ex|sort\w* (?:pas|plus)|arrive\w* (?:pas|plus)|peux plus|galer\w*|noye\w*|noie|coule\w*|submerg\w*|echeances?|mensualites?|creanc\w*|loyers?|proprio\w*|bail\w*|effac\w*|interdite?|cheques?|rejet\w*|incidents?|rouge|decouverts?|payer|aide\w*|argent|rien|plus)\b/;
function proposer(k, question) {
  const pese = PESANT.test(sans(question).replace(/[^a-z0-9]+/g, " ")), L = k.fiches.filter((x) => (pese || !GRAVES.has(x.id)) && x.score > (DELICAT.has(x.id) ? -0.45 : -0.75) && fiche(x.id) && (x.score > PROCHE || parente(question, x.id))).slice(0, 3).map((x) => x.id), [a] = chercher(question, 1);
  if (a?.sur && !L.includes(a.id) && parente(question, a.id)) L.splice(2, 1, a.id); return lier(...L);
}
function trouver(question, s) {
  const grave = (id) => ({ ...montrer(fiche(id) || FAQ.find((f) => f.id === id)), sur: true });
  // Les arnaques avant le reste : une réponse à côté pourrait coûter cher.
  // Sauf quand le classeur est presque certain d'un autre sujet : « je dois donner mes identifiants bancaires pour relier le compte ? », « la banque me propose un prêt pour mon découvert ».
  const net0 = classer(question), autre = net0.sur >= 0.93 && net0.acte < net0.fiches[0].score && !ARNAQUE.has(net0.id) && !!fiche(net0.id);
  // « Un gars du support Mon Cap veut mes 24 mots », « je te donne ma seed » : jamais, et tout de suite.
  if (FAUX_NOUS.test(s)) return grave("faux-support"); if (SEED.test(s) && !/\b(?:c est quoi|ca veut dire|perdu\w*)\b/.test(s)) return grave("phrase-secrete");
  // Les mots tels qu'ils sont écrits d'abord, puis corrigés : la correction change parfois « Paris » ou « trop ».
  const brut = sans(question).replace(/%/g, " ").replace(/\bj(?=[bcdfgklmnpqrstvwxz]\w)/g, "je ").replace(/\bc (?=est\b)/g, "c ").trim().split(/\s+/).join(" "), opt = { budget: budget(), plafonds: PLAFONDS }, cause = causer(brut, question, opt) || (s && causer(s, question, opt));
  if (cause && (!cause.fiche || fiche(cause.fiche))) { const { suites, fiche: f, ...x } = cause; return { ...(f ? montrer(fiche(f), { suites: voisines(fiche(f)) }) : x), ...(suites && { suites: lier(...suites) }), ferme: true, sur: true }; }
  if (!autre && !MON_CODE.test(s)) { if (VITALE.test(s)) return grave("arnaque-carte-vitale"); if ((CODES.test(s) && DEMANDE.test(s)) || FAUX_APPEL.test(s) || DEJA_CLIQUE.test(s)) return grave("code-par-sms"); if (RENCONTRE.test(s)) return grave("arnaque-rencontre"); if (FAUX_PROCHE.test(s) || APPROCHE.test(s) || multiplie(s)) return grave("reperer-arnaque"); if (CARTE.test(s)) return grave("carte-volee"); if (APPAT.test(s.replace(/\boffres? de (?:pret|credit|rachat|remboursement|financement)s?\b/g, "contrat"))) return grave(budget() || !/invest|plac|trading|crypto|%|gagn|rendement|serieux|\d/.test(s) ? "argent-facile" : "reperer-arnaque"); }
  // Le filtre du salon ne sert ici que pour l'inacceptable : on doit pouvoir parler de son petit chien ou de son métier.
  const g = examiner(question);
  if (!g.ok && g.gravite >= 2 && ["mineurs", "sexuel", "haine", "menaces", "suicide", "illegal"].includes(g.regle)) return { texte: `Je ne peux pas t’aider là-dessus. Si tu veux parler ${budget() ? "budget" : "budget, épargne ou patrimoine"}, je suis là.`, sur: true };
  if ((!g.ok && g.regle === "insultes" && s.split(" ").length <= 8) || /^(tu|t) (es|sers|sers a|vaux) (vraiment |trop |a |que )?(nul|nulle|bete|conne?|debile|idiote?|stupide|rien|inutile|pas (tres )?(maligne|utile|intelligente))\b/.test(s)) return { texte: "Tu as l’air à bout, et je ne le prends pas mal. Dis-moi ce qui bloque, on regarde ensemble. Tu peux aussi écrire à l’équipe.", contact: true, sur: true };
  if (JUGE.test(s)) return { texte: "Jamais. L’argent, on nous l’apprend rarement, et un mois difficile ne dit rien de ta valeur. Dis-moi ce qui te pèse, et on regarde ensemble, une chose à la fois.", suites: DEPART(), sur: true };
  // « Que fais-tu de mieux que… ? », « qui es-tu ? » : parler d'elle, ce n'est pas hors sujet.
  if (prixAppli(s)) return { texte: tarif(), sur: true };
  const moi = soi(s, { budget: budget(), prix: tarif() }); const kk = moi && classer(question); if (moi && (delle(kk, s) || (kk.sur < PENCHE && autreAppli(s)) || (kk.sur < CERTAIN && /\b(?:que|qu|dans) (?:l |les |la |toutes les |d )?(?:autres? (?:applis?|applications?|app)|concurren\w*)\b/.test(s)))) { const { suites, action, ...x } = moi; return { ...x, ...(action && { contact: true }), suites: suites && lier(...suites), sur: true }; }
  // Le garde-fou : après la sécurité, avant toute réponse. Reconnu ici, un sujet sans rapport ne part jamais en ligne.
  const g2 = sujet(question), phrase = phraseSujet(parcours()), refus = { texte: phrase, hors: "tout", sur: true, ...(g2.doux && { score: 0, doux: true }) };
  const k = classer(question), net = certaine(k);
  // Il refuse sur un mot (« machine à laver », « le temps ») : si le classeur est sûr du sujet, et que la phrase parle d'argent ou de l'appli, ce n'est pas hors sujet.
  if (g2.hors === "tout" && /\b(?:marche|dispo\w*|existe|install\w*|telecharg\w*|fonctionne|va|compatible)\b.*\b(?:iphone|ios|apple|ipad|tablette|ordinateur|ordi|pc|mac|android|samsung)\b/.test(s)) return { texte: SECHE, contact: true, sur: true };
  if (g2.hors === "tout" && !(somme(question) && ACHETER.test(s)) && !(demandeSeule(question) && !sujet(demandeSeule(question)).hors) && !(k.acte < k.fiches[0].score && ((net && (k.sur >= 0.9 || usage(question))) || (k.sur >= PENCHE && (argent(question) || chercher(question, 3).some((x) => x.id === k.id)))))) return refus;
  if (g2.hors === "partie") { const r = trouver(g2.finance, clair(g2.finance)); return r.hors ? refus : { ...r, texte: r.portes ? r.texte : `${r.texte}\n\n${phrase}`, hors: "partie", finance: g2.finance, apres: phrase }; }
  const [a] = chercher(question, 2), forte = a?.sur && a.formule > 4 && !contredit(k, a.id);
  // « slt c koi le pea » : un bonjour devant une vraie question
  const suite = s.replace(/^(?:bonjour|salut|coucou|hello|bonsoir|hey|slt|cc|bjr|yo) (?:pepite )?/, ""); if (suite !== s && suite.split(" ").length > 2 && !POLIS.some(([re]) => re.test(suite))) { const r = trouver(suite, clair(suite)); if (!r.hors) return r; }
  if (s.split(" ").length <= 7 && !forte) for (const [re, f] of POLIS) if (re.test(s)) return { texte: f(), sur: true };
  const niveau = { budget: 0, epargne: 1, patrimoine: 2 }[parcours()] ?? 0;
  const directe = net || (forte && /^(loyer-impaye|pension-impayee|surendettement|corriger-depense|annuler|credit-pour-decouvert|budget-a-deux|ouvrir-livret|retirer-du-livret|tout-effacer|importer-releve|synchro-bancaire|resilier|droit-au-lep|moderation-communaute|nous-contacter|vraie-personne|cacher-montants|verrou|voir-depenses|ajouter-bien|actualiser-prix|reduire-courses|aides|contenu-abonnement|cles-privees|livrets-et-impots)$/.test(a.id));
  let regle = false; // une règle parlait, et le classeur l'a fait taire
  if (!directe) {
    for (const [re, f, action, requis, plus, pres] of GESTES) if (re.test(s) && (!requis || niveau >= 1)) { if (convient(k, pres, 0.1)) return { texte: f(), action, suites: plus && lier(...plus), sur: true }; regle = true; }
  }
  // Ses propres chiffres d'abord : « pourquoi suis-je dans le rouge ? » se calcule, même quand une fiche en parle.
  if (!directe || net) {
    for (const [re, f, plus, pres = plus] of VIVANTES) if (re.test(s) && (!net || pres?.includes(net.id))) { if (!convient(k, pres, re === VIVANTES[0][0] ? 0.8 : 0.1)) { regle = true; continue; } const t = f(question, s); if (t) return { texte: t, perso: true, suites: plus && lier(...plus), sur: true }; }
  }
  // Parcours budget : on ne parle pas de placements, on indique seulement où aller.
  if (budget() && /\bpatrimoine\b/.test(s)) return { texte: "Ton parcours s’occupe seulement du budget du quotidien. En un mot, le patrimoine, c’est tout ce que tu possèdes, moins ce que tu dois. Si tu veux suivre le tien, change de parcours : tes chiffres te suivent.", action: ["aller", { v: "choix" }, "Voir les parcours"], sur: true };
  if (budget() && COTE.test(s) && (!directe || !fiche(k.id)) && !contredit(k, ...COTE_PRES)) return { ...misDeCote(), sur: true };
  if (budget() && !directe && HORS.test(s)) return { texte: "Ton parcours s’occupe seulement du budget du quotidien. Pour aller plus loin, tu peux changer de parcours : tes chiffres te suivent.", action: ["aller", { v: "choix" }, "Voir les parcours"], sur: true };
  if (!budget() && (!directe || net?.id === "conseil-ou-repartition")) {
    const plat = !contredit(k, "poids-des-frais", "changer-de-banque-pea", "combien-pour-investir") && plateformes(s); if (plat) return { ...plat, sur: true };
    if (/\b(quel|quelle|quels) (action|crypto|etf|titre)s? (je|tu|on|il|pour|faut)\b|(pense\w*|avis) .*\b(action|titre)s?\b|\b(quoi|quel|quelle|quels|kel) .*\b(action|crypto|titre|etf|bitcoin)s?\b.*\b(achet\w*|prendre|choisir)|\b(quoi|quel|quelle|quels|kel) .*\b(achet\w*|prendre|choisir)\b.*\b(action|crypto|titre|etf)s?\b|\b(dois je|faut il|je dois|c est le moment (de|d)|bon moment pour) (achet|vend|acheter|vendre)|\bmeilleure?s? (action|crypto|etf)|\bj achete quoi\b|\bquoi acheter\b/.test(s) || (TITRES.test(s) && /\b(ou|achet\w*|vend\w*|garde\w*|avis|pens\w*|bien|prendre|monte\w*|bon)\b/.test(s)) || (/\b(bitcoin|crypto|bourse|action|etf)\b.*\b(va|vont) (monter|baisser|remonter|descendre|exploser)\b/.test(s) || (/\b(bitcoin|crypto)\b/.test(s) && /\b(achet\w*|vend\w*)\b.*\b(maintenant|ou pas|aujourd hui)\b|\b(maintenant|bon moment)\b/.test(s)))) if (!/\b(age|droit|installe\w*|ouvrir|en regle)\b/.test(s) && !/\b(?:pourquoi|pk)\b/.test(s) && !contredit(k, ...(TITRES.test(s) ? ["cest-quoi-action", "bon-moment", "combien-pour-investir", "risque-bourse", "prix-en-direct", "etf-monde-ou-sp500"] : []), "prevoir-avenir", "conseil-ou-repartition", "bourse-qui-baisse", "combien-en-crypto", "cest-quoi-etf", "actualiser-prix") && !/\b(declar\w*|impots?|fisc|preuves?|livrets?|ldds)\b/.test(s)) return { ...REFUS_CONSEIL(), sur: true };
    if (/\blivret jeunes?\b/.test(s) && !contredit(k, "epargner-pour-enfant")) return { ...direTaux(PLACEMENTS.find((x) => x.id === "livret-jeune")), texte: `${direTaux(PLACEMENTS.find((x) => x.id === "livret-jeune")).texte} ${PLACEMENTS.find((x) => x.id === "livret-jeune").conditions}`, suites: lier("ouvrir-livret"), sur: true };
    if (/\b(taux|rapport\w*|plafonds?|rendements?|interets?|gagne\w*|remunere\w*)\b/.test(s) && !/\bimpots?\b/.test(s) && !AILLEURS.test(s) && !contredit(k, ...TAUX_PRES)) { const n = NOMS_TAUX.find(([, re]) => re.test(s)), x = n && PLACEMENTS.find((p) => p.id === n[0]); if (x) return { ...direTaux(x), sur: true }; }
  }
  // Rien ne parle d'argent ni de l'appli : une fiche trouvée sur un mot isolé serait à côté.
  const doute = !regle && !parle(question) && !parle(idees(s)) && !(a?.formule > 0) && !usage(question);
  // La fiche sort seule quand le classeur en est certain. `vu` garde ce que la recherche avait reconnu : la veille (repondre) s'en sert.
  const proches = proposer(k, question), vu = regle ? { connu: true } : { score: a?.sur && !doute ? a.score : 0, connu: !!(a?.sur && !doute) };
  if (net && (!doute || k.sur >= 0.9)) return montrer(net, { suites: suivre(net, proches.filter((x) => x.id !== net.id)), sur: true, ...vu });
  if (budget() && !net && k.sur >= CERTAIN && !fiche(k.id)) return { texte: "Ton parcours s’occupe seulement du budget du quotidien. Pour aller plus loin, tu peux changer de parcours : tes chiffres te suivent.", action: ["aller", { v: "choix" }, "Voir les parcours"], sur: true, ...vu };
  // « C'est quoi un CESU ? » : un mot qu'elle n'a pas. Elle le dit, sans refuser et sans deviner.
  const nouveau = motInconnu(question) || motInconnu(demandeSeule(question)); if (nouveau) return { texte: doute ? phraseMot(nouveau) : `« ${nouveau} » n’est pas dans mes définitions, et je préfère ne pas inventer. ${proches.length ? "Tu voulais peut-être parler de ça ? Sinon, envoie" : "Envoie"}-le au support : la réponse arrive par mail.`, suites: doute ? [] : proches, contact: true, portes: true, sens: true, ...vu, ...(doute && { hors: "doute", score: 0 }) };
  // Le bon titre est là, avec les mots de la question : elle répond, au lieu de demander « tu voulais parler de ça ? ».
  const v = !doute && voisine(question, k, (id) => !!fiche(id) && !DELICAT.has(id)); if (v) return montrer(fiche(v.id), { suites: suivre(fiche(v.id), proches.filter((x) => x.id !== v.id)), sur: true, ...vu });
  // Mieux vaut proposer que répondre à côté.
  if (proches.length && !doute) return { texte: proches.length > 1 ? HESITE : HESITE_UN, suites: proches, contact: true, portes: true, ...vu }; // portes : la question part telle quelle au support ou à son IA
  if (doute && !BREF.test(s)) return { texte: `${phrase} Si c’est bien une question d’argent, redis-la-moi avec d’autres mots.`, hors: "doute", contact: true, score: 0 };
  return { texte: SECHE, contact: true, portes: true, ...vu };
}

// Résumé chiffré, envoyé seulement si la personne l'a autorisé.
export function contexte() {
  const m = M(), L = [`Parcours : ${parcours()}`]; if (m?.genere) { const b = B(); L.push(`Mois : ${m.cle}`, `Reste prévu fin de mois : ${b.finApres / 100} €`, `Revenus : ${b.revenus / 100} €, charges : ${b.charges / 100} €, dépenses prévues : ${b.budgets / 100} €`); if (parcours() !== "budget") L.push(`Matelas : ${b.matelas / 100} €, épargne conseillée : ${b.epargne / 100} €`); }
  if (parcours() === "patrimoine" && E.actifs.length) { const s = synthese(E.actifs); L.push(`Patrimoine net : ${s.net / 100} €`, ...s.parGroupe.map((g) => `${g.id} : ${Math.round(g.part)} %`)); }
  return L.join("\n");
}
export async function demander(question, historique, id) {
  const r = repondre(question, id);
  // En ligne seulement quand la réponse locale hésite, et jamais pour une urgence ou une arnaque.
  if (!enLigne() || E.reglages.enligne === null || E.reglages.enligne === "non" || id || r.sur || r.urgence || r.appui) return r;
  // Dans un mélange, seule la partie qui parle d'argent part en ligne.
  try { const x = await appel("POST", "/v1/assistant", { question: r.finance || question, parcours: parcours() || "budget", historique: historique.slice(-8).map(({ de, texte }) => ({ de, texte })), ...(E.reglages.enligne === "chiffres" ? { contexte: contexte() } : {}) }); return { texte: r.apres ? `${x.reponse}\n\n${r.apres}` : x.reponse, ia: true }; } catch { return r; }
}
