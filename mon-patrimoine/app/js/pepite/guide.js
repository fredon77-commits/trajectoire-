// Pépite sans IA connectée : un guide. Elle pose une question, on touche une réponse. Rien à écrire, donc rien à mal comprendre.
// noeud(id, X) rend { texte, choix }. X : { E, m, p, permis, faqs, mettre, mettre_ } (le mois affiché, le parcours, l'import permis, les fiches visibles, ce qui peut être mis de côté).
//   choix : { t, s, i, c } le texte, le sous-titre, l'icône et sa teinte, puis UNE cible :
//     vers  un autre nœud    fiche  une réponse écrite et relue    dit  une question dont l'appli calcule la réponse    va  l'écran où ça se fait
import { etapesDe, manquePour } from "../calculs/budget.js";
import { classeDe } from "../calculs/mouvements.js";

const PAGE = 7, NOMS = { comptes: "tes comptes", charges: "tes charges fixes", depenses: "tes dépenses prévues", revenus: "tes revenus", matelas: "ton matelas" };
const ICONES = { comptes: ["wallet", 1], charges: ["receipt", 7], depenses: ["shopping-cart", 2], revenus: ["banknote", 3], matelas: ["shield", 4] };
const THEMES = { budget: ["Le budget et les factures", "wallet", 1], epargne: ["L’épargne et les livrets", "piggy-bank", 3], bourse: ["La bourse", "trending-up", 4], immobilier: ["L’immobilier", "house", 7], fiscalite: ["Les impôts", "receipt", 5], crypto: ["Les cryptos", "coins", 6], retraite: ["La retraite", "sun", 2], patrimoine: ["Le patrimoine et la famille", "gem", 4], appli: ["Le site, mode d’emploi", "circle-question-mark", 1] };
const enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");

/** Les étapes du mois qu'il reste à remplir. */
export const aFaire = ({ m, p }) => (!m || m.genere ? [] : etapesDe(p).filter((e) => !m.etapes[e] || manquePour(e, m)));
const vers = (t, id, i, c, s) => ({ t, vers: id, i, c, s }), dit = (t, q = t, i, c) => ({ t, dit: q, i, c }), va = (t, a, i, c, s) => ({ t, va: a, i, c, s });
// Une fiche se propose sous sa propre question, et seulement si le parcours la montre.
const fiches = (X, ...ids) => ids.map((id) => X.faqs.find((f) => f.id === id)).filter(Boolean).map((f) => ({ t: f.q, fiche: f.id }));
const documents = (X, v) => [va("Avec mes documents", ["importer", { v: v || (X.p === "patrimoine" ? "portefeuille" : "releve") }], "file-up", 3, X.permis ? "Je lis, je range, tu vérifies" : "Dans l’abonnement")];
// Un crédit ne s'achète pas, un livret ne se vend pas : chaque ligne ne se propose que là où le geste existe.
const seVend = (a) => { const c = classeDe(a); return !c.dette && c.groupe !== "disponible"; };
const valeur = (a) => a.valeur ?? (a.quantite || 0) * (a.prix || 0);

// Le mois se prépare : un seul bouton, vers la première chose qui manque vraiment.
const suite = (X) => { const L = aFaire(X), Q = L.filter((x) => manquePour(x, X.m)), e = Q[0] || L[0]; return e ? va(Q.length ? "Continuer mon mois" : "Valider mon mois", ["etape", { v: e }], Q.length ? "list-checks" : "check", 1, Q.length ? `Il reste ${enListe(Q.map((x) => NOMS[x]))}` : `Tout est noté. À valider : ${enListe(L.map((x) => NOMS[x]))}`) : va("Générer mon mois", ["generer", {}], "sparkles", 4, "Tout est rempli"); };
const N = {
  accueil: (X) => (!X.m || !X.E.parcours
    ? { texte: "On fait connaissance ?", choix: [va("Choisir mon parcours", ["aller", { v: "choix" }], "signpost", 4), ...fiches(X, "a-quoi-sert", "appli-gratuite", "ou-sont-mes-donnees", "commencer-appli")] }
    : { texte: "On fait quoi ?", choix: [
      X.m.genere ? vers("Comprendre mon mois", "mois", "chart-pie", 1) : suite(X),
      ...(X.p === "patrimoine" ? [vers("Mon patrimoine", "patrimoine", "gem", 4)] : X.p === "epargne" ? [vers("Mettre de côté", "cote", "piggy-bank", 3)] : []),
      vers("Dépenser moins", "moins", "scissors", 2),
      vers("J’ai un souci d’argent", "souci", "life-buoy", 7),
      vers("Autre chose", "autres", "ellipsis", 6),
    ] }),
  // Quatre choix d'abord, le reste ici : on lit moins, et rien ne manque.
  autres: (X) => ({ texte: "De quoi tu as besoin ?", choix: [
    vers("Mes aides et mes droits", "aides", "hand-coins", 5),
    vers("Comprendre un mot", "mots", "book-open", 6),
    vers("Le site, mode d’emploi", "site", "circle-question-mark", 1),
  ] }),

  placement: () => ({ texte: "Il s’est passé quoi ?", choix: [
    vers("J’ai acheté ou versé", "lequel:achat", "plus", 3), vers("J’ai vendu", "lequel:vente", "arrow-up-right", 7), va("J’ai reçu un dividende ou un loyer", ["div-pepite", {}], "hand-coins", 5),
    va("Un nouveau placement ou un bien", ["actif-ajouter", {}], "gem", 4), va("Mes valeurs ont changé", ["actualiser", {}], "refresh-cw", 1), va("Mon DCA", ["aller", { v: "dca", racine: 1 }], "calendar-check", 6),
  ] }),
  lequel: (X, t) => { const vente = t === "vente", L = X.E.actifs.filter((a) => (vente ? seVend(a) : !classeDe(a).dette)).sort((a, b) => valeur(b) - valeur(a)), n = 10, neuf = va(L.length ? "Un autre, pas encore noté" : "L’ajouter à mon patrimoine", ["actif-ajouter", {}], "plus", 4);
    return L.length ? { texte: vente ? "Tu as vendu lequel ?" : "Lequel ?", choix: [...L.slice(0, n).map((a) => va(a.nom || classeDe(a).nom, ["mouvement", { v: a.id, t }], classeDe(a).icone || "gem", 4)), ...(L.length > n ? [va("Voir tout mon patrimoine", ["aller", { v: "patrimoine", racine: 1 }], "gem", 1)] : []), ...(vente ? [] : [neuf])] }
      : { texte: vente ? "Je ne vois rien à vendre dans ton patrimoine. On le note d’abord ?" : "Ton patrimoine est encore vide. On le remplit ?", choix: [neuf, ...documents(X, "portefeuille")] }; },
  mois: (X) => ({ texte: "Tu veux savoir quoi ?", choix: X.m?.genere ? [
    va("Pourquoi ce chiffre ?", ["mon-calcul", {}], "circle-question-mark", 5, "L’addition, ligne par ligne"), dit("Où part mon argent ?", undefined, "chart-pie", 1), dit("Quels sont mes abonnements ?", undefined, "repeat", 6),
  ] : [suite(X)] }),
  moins: (X) => ({ texte: "On cherche où ?", choix: [...fiches(X, "reduire-courses", "payer-moins-energie", "resilier-assurance", "achats-impulsifs", "faire-des-economies", "methode-budget")] }),
  souci: (X) => ({ texte: "Je suis là. Qu’est-ce qui se passe ?", choix: [...fiches(X, "tenir-fin-de-mois", "decouvert-tous-les-mois", "loyer-impaye", "surendettement", "plus-rien-pour-manger"), vers("On m’a peut-être arnaqué", "arnaque", "triangle-alert", 7), vers("Huissier, banque, factures", "dettes", "mail", 5), va("Parler à quelqu’un", ["parler", {}], "phone", 3)] }),
  arnaque: (X) => ({ texte: "Il s’est passé quoi ?", choix: fiches(X, "code-par-sms", "carte-volee", "argent-facile", "avance-pour-credit", "arnaque-rencontre", "arnaque-carte-vitale", "faux-support", "reperer-arnaque") }),
  dettes: (X) => ({ texte: "Tu as reçu quoi ?", choix: fiches(X, "huissier", "mise-en-demeure", "recouvrement", "prelevement-rejete", "saisie-compte", "coupure-energie", "expulsion", "fiche-banque-de-france") }),
  chomage: (X) => ({ texte: "C’est dur, et on va regarder ça ensemble. Tu en es où ?", choix: [...fiches(X, "chomage-droits", "chomage-fin-de-droits", "interim-prime-activite", "reprise-emploi-aides", "rsa-moins-25-ans"), vers("Dépenser moins", "moins", "scissors", 2), va("Parler à quelqu’un", ["parler", {}], "phone", 3)] }),
  aides: (X) => ({ texte: "Pour quoi ?", choix: [...fiches(X, "aides", "prime-activite", "cheque-energie", "bourse-crous", "arret-maladie"), vers("J’ai perdu mon travail", "chomage", "briefcase", 6), ...fiches(X, "aspa-droit", "aide-papiers", "point-conseil-budget"), vers("Un bébé, un enfant", "enfant", "heart", 7), vers("Mes impôts", X.faqs.some((f) => f.theme === "fiscalite") ? "theme:fiscalite" : "impots", "receipt", 5)] }),
  enfant: (X) => ({ texte: "Tu veux savoir quoi ?", choix: fiches(X, "budget-bebe", "prime-naissance", "conge-maternite", "conge-paternite", "allocation-rentree-scolaire", "cout-enfant", "declarer-nounou") }),
  impots: (X) => ({ texte: "Tu veux savoir quoi ?", choix: fiches(X, "nombre-de-parts", "pension-versee-impots", "garde-alternee-impots", "apprenti-impots", "ventes-occasion", "taxe-habitation", "declarer-ca-micro") }),
  cote: (X) => ({ texte: X.gele ? `${X.gele_} sont gelés : je les garde pour toi dans le calcul. ${X.gelDca ? "C’est l’argent de ton DCA." : "Tu les as virés sur ton livret ?"}` : X.mettre > 0 ? X.prudent ? `Une fois ton matelas gardé, il reste ${X.mettre_}. Mais ${X.prudent.n} commence avant « ${X.prudent.paye} » : ${X.prudent.v ? `${X.prudent.v_} de côté te laisserait de quoi tenir` : "garde plutôt tout sur ton compte"}. On fait quoi ?` : `Ce mois-ci, tu peux mettre ${X.mettre_} de côté et garder ton matelas. On fait quoi ?` : "Tu veux savoir quoi ?", choix: [...(X.gele && !X.gelDca ? [va("Oui, c’est viré", ["mis-neuf", {}], "check", 3, "Je le note, rien n’est compté deux fois"), va("Changer ce montant", ["gel-ouvrir", {}], "pencil", 3), va("Dégeler", ["degeler", {}], "lock-open", 3)] : []), ...(X.prudent?.v ? [va(`Mettre plutôt ${X.prudent.v_} de côté`, ["ep-prudent", { v: X.prudent.v }], "shield", 3, "De quoi tenir jusqu’à ta paye")] : []), ...(X.mettre > 0 ? [va(X.prudent ? `Geler ${X.mettre_} quand même` : "Geler ce montant", ["gel-ouvrir", {}], "lock", 3, "Je le garde pour toi dans le calcul")] : []), ...fiches(X, "epargne-de-secours", "droit-au-lep", "epargner-petit-salaire")] }),
  patrimoine: (X) => ({ texte: X.E.actifs.length ? "On fait quoi ?" : "Ton patrimoine est encore vide. On le remplit ?", choix: X.E.actifs.length ? [
    vers("Noter un achat, une vente", "placement", "pencil", 3), va("Voir ce que me coûtent mes placements", ["aller", { v: "frais", racine: 1 }], "badge-percent", 4), vers("Mettre de côté", "cote", "piggy-bank", 3), vers("Comprendre les risques", "risques", "shield", 7),
  ] : [...documents(X, "portefeuille"), va("Ajouter une ligne à la main", ["actif-ajouter", {}], "plus", 4)] }),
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
