// Pépite sans IA connectée : un guide. Elle pose une question, on touche une réponse. Rien à écrire, donc rien à mal comprendre.
// noeud(id, X) rend { texte, choix }. X : { E, m, p, permis, faqs, jour } (le mois affiché, le parcours, l'import permis, les fiches visibles).
//   choix : { t, s, i, c } le texte, le sous-titre, l'icône et sa teinte, puis UNE cible :
//     vers  un autre nœud    fiche  une réponse écrite et relue    dit  une question dont l'appli calcule la réponse    va  l'écran où ça se fait
import { etapesDe, manquePour } from "../calculs/budget.js";
import { classeDe } from "../calculs/mouvements.js";

const PAGE = 7, NOMS = { comptes: "tes comptes", charges: "tes charges fixes", depenses: "tes dépenses prévues", revenus: "tes revenus", matelas: "ton matelas" };
const ICONES = { comptes: ["wallet", 1], charges: ["receipt", 7], depenses: ["shopping-cart", 2], revenus: ["banknote", 3], matelas: ["shield", 4] };
const THEMES = { budget: ["Le budget et les factures", "wallet", 1], epargne: ["L’épargne et les livrets", "piggy-bank", 3], bourse: ["La bourse", "trending-up", 4], immobilier: ["L’immobilier", "house", 7], fiscalite: ["Les impôts", "receipt", 5], crypto: ["Les cryptos", "coins", 6], retraite: ["La retraite", "sun", 2], patrimoine: ["Le patrimoine et la famille", "gem", 4], appli: ["Le site, mode d’emploi", "circle-question-mark", 1] };
const dernier = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;
const enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");

/** Les étapes du mois qu'il reste à remplir. */
export const aFaire = ({ m, p }) => (!m || m.genere ? [] : etapesDe(p).filter((e) => !m.etapes[e] || manquePour(e, m)));
const vers = (t, id, i, c, s) => ({ t, vers: id, i, c, s }), dit = (t, q = t, i, c) => ({ t, dit: q, i, c }), va = (t, a, i, c, s) => ({ t, va: a, i, c, s });
// Une fiche se propose sous sa propre question, et seulement si le parcours la montre.
const fiches = (X, ...ids) => ids.map((id) => X.faqs.find((f) => f.id === id)).filter(Boolean).map((f) => ({ t: f.q, fiche: f.id }));
const avecIA = (X) => (X.m ? [va("Avec mon IA, tout d’un coup", ["baguette", { o: "ia" }], "wand-sparkles", 4, "Un message à copier, sa réponse à coller")] : []);
const documents = (X, v) => [va("Avec mes documents", ["importer", { v: v || (X.p === "patrimoine" ? "portefeuille" : "releve") }], "file-up", 3, X.permis ? "Je lis, je range, tu vérifies" : "Dans l’abonnement")];
// Un crédit ne s'achète pas, un livret ne se vend pas : chaque ligne ne se propose que là où le geste existe.
const seVend = (a) => { const c = classeDe(a); return !c.dette && c.groupe !== "disponible"; };
const valeur = (a) => a.valeur ?? (a.quantite || 0) * (a.prix || 0);

const N = {
  accueil: (X) => (!X.m || !X.E.parcours
    ? { texte: "On fait connaissance ?", choix: [va("Choisir mon parcours", ["aller", { v: "choix" }], "signpost", 4), ...fiches(X, "a-quoi-sert", "appli-gratuite", "ou-sont-mes-donnees", "commencer-appli")] }
    : { texte: "On fait quoi ?", choix: [
      X.m.genere ? vers("Comprendre mon mois", "mois", "chart-pie", 1) : vers("Finir mon mois", "finir", "list-checks", 1),
      vers("Mettre à jour mes chiffres", "remplir", "pencil", 3),
      X.p === "patrimoine" ? vers("Mon patrimoine", "patrimoine", "gem", 4) : X.p === "epargne" ? vers("Mettre de côté", "cote", "piggy-bank", 3) : vers("Dépenser moins", "moins", "scissors", 2),
      vers("J’ai un souci d’argent", "souci", "life-buoy", 7),
      vers("Autre chose", "autres", "ellipsis", 6),
    ] }),
  // Quatre choix d'abord, le reste ici : on lit moins, et rien ne manque.
  autres: (X) => ({ texte: "De quoi tu as besoin ?", choix: [
    ...(X.p !== "budget" ? [vers("Dépenser moins", "moins", "scissors", 2)] : []),
    ...(X.p === "patrimoine" ? [vers("Mettre de côté", "cote", "piggy-bank", 3)] : []),
    vers("Mes aides et mes droits", "aides", "hand-coins", 5),
    vers("Comprendre un mot", "mots", "book-open", 6),
    vers("Le site, mode d’emploi", "site", "circle-question-mark", 1),
  ] }),

  finir: (X) => { const L = aFaire(X); return L.length
    ? { texte: `Ton mois n’est pas encore prêt. Il reste ${enListe(L.map((e) => NOMS[e]))}. Par quoi on commence ?`, choix: [...avecIA(X), ...documents(X, "releve"), ...L.map((e) => va(dernier(NOMS[e].replace(/^t(?=es|on)/, "m")), ["etape", { v: e }], ...ICONES[e], "À la main"))] }
    : { texte: "Tout est vert. On regarde ce qu’il te restera à la fin du mois ?", choix: [va("Générer mon mois", ["generer", {}], "sparkles", 4), vers("Changer un chiffre", "main", "pencil", 3)] }; },

  remplir: (X) => ({ texte: "Comment tu veux faire ?", choix: [...avecIA(X), ...documents(X), vers("À la main", "main", "pencil", 3, "Une chose à la fois"), ...(X.m ? [va("Vérifier ce que j’ai noté", ["scan", { v: "mois" }], "scan-line", 1, "Le scan cherche les doublons et les oublis")] : [])] }),
  main: (X) => ({ texte: "Qu’est-ce que tu veux noter ?", choix: [
    ...(X.m?.genere ? [va("Une dépense", ["op-neuve", {}], "shopping-cart", 2), va("Mes soldes", ["soldes", {}], "wallet", 1)] : [va("Mes comptes", ["etape", { v: "comptes" }], "wallet", 1)]),
    va("Un revenu", ["etape", { v: "revenus" }], "banknote", 3), va("Une charge fixe", ["etape", { v: "charges" }], "receipt", 7), va("Une dépense prévue", ["etape", { v: "depenses" }], "calendar-days", 2),
    ...(X.p !== "budget" ? [va("Mon matelas", ["etape", { v: "matelas" }], "shield", 4)] : []), ...(X.p === "patrimoine" ? [vers("Un placement ou un bien", "placement", "gem", 4)] : []),
  ] }),
  placement: () => ({ texte: "Il s’est passé quoi ?", choix: [
    vers("J’ai acheté ou versé", "lequel:achat", "plus", 3), vers("J’ai vendu", "lequel:vente", "arrow-up-right", 7), va("J’ai reçu un dividende ou un loyer", ["div-pepite", {}], "hand-coins", 5),
    va("Un nouveau placement ou un bien", ["actif-ajouter", {}], "gem", 4), va("Mes valeurs ont changé", ["actualiser", {}], "refresh-cw", 1), va("Mon DCA", ["aller", { v: "dca", racine: 1 }], "calendar-check", 6),
  ] }),
  lequel: (X, t) => { const vente = t === "vente", L = X.E.actifs.filter((a) => (vente ? seVend(a) : !classeDe(a).dette)).sort((a, b) => valeur(b) - valeur(a)), n = 10, neuf = va(L.length ? "Un autre, pas encore noté" : "L’ajouter à mon patrimoine", ["actif-ajouter", {}], "plus", 4);
    return L.length ? { texte: vente ? "Tu as vendu lequel ?" : "Lequel ?", choix: [...L.slice(0, n).map((a) => va(a.nom || classeDe(a).nom, ["mouvement", { v: a.id, t }], classeDe(a).icone || "gem", 4)), ...(L.length > n ? [va("Voir tout mon patrimoine", ["aller", { v: "patrimoine", racine: 1 }], "gem", 1)] : []), ...(vente ? [] : [neuf])] }
      : { texte: vente ? "Je ne vois rien à vendre dans ton patrimoine. On le note d’abord ?" : "Ton patrimoine est encore vide. On le remplit ?", choix: [neuf, ...documents(X, "portefeuille")] }; },
  // Ouverte depuis la fiche d'un placement : tout ce qu'on peut faire avec lui.
  actif: (X, id) => { const a = X.E.actifs.find((x) => x.id === id); if (!a) return N.accueil(X); const c = classeDe(a); return { texte: `On fait quoi avec « ${a.nom || c.nom} » ?`, choix: [
    ...(c.dette ? [] : [va("J’ai acheté ou versé", ["mouvement", { v: a.id, t: "achat" }], "plus", 3)]), ...(seVend(a) ? [va("J’ai vendu", ["mouvement", { v: a.id, t: "vente" }], "arrow-up-right", 7)] : []),
    va(c.dette ? "Mettre à jour ce qu’il me reste" : "Mettre à jour sa valeur", ["actif-prix", { v: a.id }], "refresh-cw", 1), va("Modifier ses détails", ["actif-modifier", { v: a.id }], "pencil", 6), vers("Autre chose", "accueil", "circle-question-mark", 1)] }; },
  // « On remplit tes charges ? » : les trois façons de le faire, pour cette étape-là.
  etape: (X, e) => ({ texte: `On remplit ${NOMS[e] || "ton mois"}. Comment tu veux faire ?`, choix: [va("À la main", ["etape", { v: e }], ...(ICONES[e] || ["pencil", 3]), "Une ligne après l’autre"), ...(e === "matelas" ? [] : [...avecIA(X), ...documents(X, "releve")]), ...(e === "charges" ? fiches(X, "charge-ou-depense") : []), ...(e === "matelas" ? fiches(X, "epargne-de-secours") : [])] }),

  mois: (X) => ({ texte: "Tu veux savoir quoi ?", choix: X.m?.genere ? [
    dit("Combien il me restera à la fin du mois ?", "Combien il me reste ?", "piggy-bank", 3), dit("Combien je peux dépenser par jour ?", undefined, "shopping-cart", 2), dit("Qu’est-ce qui doit encore passer ?", "Qu’est-ce qui passe encore ?", "calendar-days", 7),
    dit("Où part mon argent ?", undefined, "chart-pie", 1), dit("Quels sont mes abonnements ?", undefined, "repeat", 6), dit("Fais-moi un bilan du mois", "Fais-moi un bilan", "clipboard-list", 4), vers("Pourquoi ce chiffre ?", "pourquoi", "circle-question-mark", 5),
  ] : N.finir(X).choix }),
  pourquoi: (X) => ({ texte: "Qu’est-ce qui te surprend ?", choix: [...(X.m ? [va("Scanner mon mois", ["scan", { v: "mois" }], "scan-line", 1, "Je cherche ce qui ne colle pas")] : []), ...fiches(X, "chiffre-different", "ecart-avec-banque", "deja-dans-mon-solde", "vert-ou-rouge", "changer-date", "arrondir")] }),
  moins: (X) => ({ texte: "On cherche où ?", choix: [...(X.m?.genere ? [dit("Où part mon argent ?", undefined, "chart-pie", 1), dit("Quels sont mes abonnements ?", undefined, "repeat", 6)] : []), ...fiches(X, "reduire-courses", "payer-moins-energie", "resilier-assurance", "achats-impulsifs", "faire-des-economies", "methode-budget")] }),
  souci: (X) => ({ texte: "Je suis là. Qu’est-ce qui se passe ?", choix: [...fiches(X, "tenir-fin-de-mois", "decouvert-tous-les-mois", "loyer-impaye", "surendettement", "plus-rien-pour-manger"), vers("On m’a peut-être arnaqué", "arnaque", "triangle-alert", 7), vers("Huissier, banque, factures", "dettes", "mail", 5), va("Parler à quelqu’un", ["parler", {}], "phone", 3)] }),
  arnaque: (X) => ({ texte: "Il s’est passé quoi ?", choix: fiches(X, "code-par-sms", "carte-volee", "argent-facile", "avance-pour-credit", "arnaque-rencontre", "arnaque-carte-vitale", "faux-support", "reperer-arnaque") }),
  dettes: (X) => ({ texte: "Tu as reçu quoi ?", choix: fiches(X, "huissier", "mise-en-demeure", "recouvrement", "prelevement-rejete", "saisie-compte", "coupure-energie", "expulsion", "fiche-banque-de-france") }),
  chomage: (X) => ({ texte: "C’est dur, et on va regarder ça ensemble. Tu en es où ?", choix: [...fiches(X, "chomage-droits", "chomage-fin-de-droits", "interim-prime-activite", "reprise-emploi-aides", "rsa-moins-25-ans"), vers("Dépenser moins", "moins", "scissors", 2), va("Parler à quelqu’un", ["parler", {}], "phone", 3)] }),
  aides: (X) => ({ texte: "Pour quoi ?", choix: [...fiches(X, "aides", "prime-activite", "cheque-energie", "bourse-crous", "arret-maladie"), vers("J’ai perdu mon travail", "chomage", "briefcase", 6), ...fiches(X, "aspa-droit", "aide-papiers", "point-conseil-budget"), vers("Un bébé, un enfant", "enfant", "heart", 7), vers("Mes impôts", X.faqs.some((f) => f.theme === "fiscalite") ? "theme:fiscalite" : "impots", "receipt", 5)] }),
  enfant: (X) => ({ texte: "Tu veux savoir quoi ?", choix: fiches(X, "budget-bebe", "prime-naissance", "conge-maternite", "conge-paternite", "allocation-rentree-scolaire", "cout-enfant", "declarer-nounou") }),
  impots: (X) => ({ texte: "Tu veux savoir quoi ?", choix: fiches(X, "nombre-de-parts", "pension-versee-impots", "garde-alternee-impots", "apprenti-impots", "ventes-occasion", "taxe-habitation", "declarer-ca-micro") }),
  cote: (X) => ({ texte: "On commence par quoi ?", choix: [...(X.m?.genere ? [dit("Combien je peux mettre de côté ?", undefined, "piggy-bank", 3)] : []), ...fiches(X, "epargne-de-secours", "livret-a-ou-ldds", "droit-au-lep", "epargner-petit-salaire", "interets-composes"), ...(X.p === "epargne" ? [va("Où peut aller cet argent ?", ["aller", { v: "placer", racine: 1 }], "signpost", 4)] : [va("Préparer mon DCA", ["aller", { v: "dca", racine: 1 }], "calendar-check", 6)])] }),
  patrimoine: (X) => ({ texte: X.E.actifs.length ? "Tu veux voir quoi ?" : "Ton patrimoine est encore vide. On le remplit ?", choix: X.E.actifs.length ? [
    dit("Combien vaut mon patrimoine ?", undefined, "gem", 4), dit("Qu’est-ce qui marche le mieux ?", "Quel est mon meilleur placement ?", "trending-up", 3), dit("Combien de dividendes cette année ?", undefined, "hand-coins", 5),
    va("Voir mes courbes", ["aller", { v: "patrimoine", racine: 1 }], "chart-line", 1), vers("Noter un achat, une vente", "placement", "pencil", 3), va("Préparer mon DCA", ["aller", { v: "dca", racine: 1 }], "calendar-check", 6), va("Voir ce que me coûtent mes placements", ["aller", { v: "frais", racine: 1 }], "badge-percent", 4), va("Simuler l’avenir", ["aller", { v: "simuler", racine: 1 }], "sparkles", 2),
    vers("Comprendre les risques", "risques", "shield", 7),
  ] : [...avecIA(X), ...documents(X, "portefeuille"), va("Ajouter une ligne à la main", ["actif-ajouter", {}], "plus", 4)] }),
  risques: (X) => ({ texte: "Tu veux comprendre quoi ?", choix: fiches(X, "quel-risque", "diversifier", "poids-des-frais", "risque-bourse", "bourse-qui-baisse", "risque-crypto", "conseil-ou-repartition") }),
  mots: (X) => ({ texte: "Quel sujet ?", choix: X.p === "budget" ? [...fiches(X, "charge-ou-depense", "cest-quoi-prelevement", "credit-renouvelable", "reste-a-vivre", "clients-fragiles", "decouvert-autorise-ou-non"), vers("Toutes les questions de budget", "theme:budget", "list", 1)]
    : Object.keys(THEMES).filter((t) => t !== "appli" && X.faqs.some((f) => f.theme === t)).map((t) => vers(THEMES[t][0], `theme:${t}`, THEMES[t][1], THEMES[t][2])) }),
  site: (X) => ({ texte: "Tu cherches quoi ?", choix: [...fiches(X, "commencer-appli", "ou-sont-mes-donnees", "corriger-depense", "annuler", "sauvegarder", "appli-gratuite"), vers("Toutes les questions sur le site", "theme:appli", "list", 1), va("Écrire à l’équipe", ["contact", {}], "mail", 5)] }),
  // Toutes les fiches d'un sujet, sept par sept.
  theme: (X, t, page = 0) => { const L = X.faqs.filter((f) => f.theme === t).sort((a, b) => /^C’est quoi/.test(b.q) - /^C’est quoi/.test(a.q)), k = +page || 0, reste = L.length - (k + 1) * PAGE; return { texte: k ? "Et aussi :" : `${THEMES[t]?.[0] || "Ce sujet"} : quelle question ?`, choix: [...L.slice(k * PAGE, (k + 1) * PAGE).map((f) => ({ t: f.q, fiche: f.id })), ...(reste > 0 ? [vers(`Voir d’autres questions (${reste})`, `theme:${t}:${k + 1}`, "chevron-down", 1)] : [])] }; },
};
/** @returns {{texte:string, choix:object[]}} un identifiant inconnu ramène à l'accueil. */
export function noeud(id, X) { const [nom, ...p] = String(id || "accueil").split(":"); return (Object.hasOwn(N, nom) ? N[nom] : N.accueil)(X, ...p); }
export const NOEUDS = Object.keys(N);

// Les réponses de l'appli invitent parfois à lui écrire (« dis-moi… ») : ici il n'y a rien où écrire, ces phrases-là s'effacent.
const INVITE = /\b(?:dis|redis|écris|demande|raconte|donne)(?:-(?:le|la|les))?-moi\b|\bdis (?:par exemple|« )|\btu peux me (?:dire|demander|le (?:dire|redire))\b/i;
export function sansInvite(t) {
  const L = String(t ?? "").split("\n").map((l) => (INVITE.test(l) ? l.split(/(?<=[.!?…»]) (?=[A-ZÀ-Ý«])/).filter((x) => !INVITE.test(x)).join(" ") : l));
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
