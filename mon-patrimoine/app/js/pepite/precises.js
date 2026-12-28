// Quelques questions précises sur ses chiffres, dites d'un trait : un doublon, une vente imaginée, un tableau à sortir, la date des aides.
// precise(phrase, E) -> { texte, action?, essais? }, { id } (une fiche), { lit } (une réponse de chiffres.js), { actions } (un geste à relire), { question } (un choix à toucher), { impossible }, ou null. Rien n'est écrit, et rien n'est supposé.
import { parcours, moisNom } from "../etat.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { eur as ecrire, pluriel } from "../ui.js";
import { citer } from "./placements.js";
import { reperer, sans } from "./nombres.js";
import { nu, serrer, petit } from "./mots.js";
import { trouverLignes } from "./actions.js";
import { vecu } from "./vecu.js";
import { journee } from "./journee.js";
import { apprends } from "./apprendre.js";

const eur = (c) => ecrire(c, { clair: true }), dire = (texte, plus = {}) => ({ texte, ...plus }), enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const plat = (p) => sans(p).replace(/[^a-z0-9%€]+/g, " ").replace(/\s+/g, " ").trim(), jourDit = (j) => (j === 1 ? "1er" : j);

/* --- « j'ai mis deux fois la même facture d'eau je crois » --- */
const DOUBLE = /\bdoublons?\b|\ben double\b|\b(?:mis|note|compte|rentre|ecrit|saisi|enregistre|ajoute|paye|tape|entre)\w* (?:deux|2) fois\b|\b(?:deux|2) fois (?:la |le |les )?(?:meme|pareil)/, PASSOI = /\b(?:urssaf|banque|preleve\w*|debite\w*|caisse|on m a|ils? (?:m )?ont|il m a|elle m a|remboursement)\b/;
const MOTS = new Set("j jai ai mis note compte rentre ecrit deux 2 fois chose truc pareil la le les meme memes facture je crois double doublon doublons en de du des d l un une mes mon ma supprime retire enleve fusionne vire efface cherche trouve y a t il est ce que il des dans mois ce ci ai paye regarde verifie tu peux voir si pepite ligne lignes depense depenses charge charges".split(" "));
function doublons(s, phrase, E) {
  if (!DOUBLE.test(s) || PASSOI.test(s) || !E.mois[E.courant]) return null; const m = E.mois[E.courant], quoi = s.split(" ").filter((w) => !MOTS.has(w) && !petit(w) && !/^\d/.test(w) && w.length > 1), vise = (n) => !quoi.length || quoi.some((w) => serrer(n).split(" ").some((x) => x === w || x.replace(/s$/, "") === w.replace(/s$/, "")));
  const T = [...m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ nom: o.note || d.nom, montant: o.montant, jour: o.date ? +o.date.slice(8) : null, clair: `${o.note ? `« ${o.note} »` : d.nom}` }))), ...m.charges.map((x) => ({ nom: x.nom, montant: x.montant, jour: x.jour || null, clair: `« ${x.nom} »` }))].filter((x) => x.montant);
  const G = new Map(); for (const x of T) { const k = `${serrer(x.nom)}|${x.montant}`; G.set(k, [...(G.get(k) || []), x]); } const D = [...G.values()].filter((L) => L.length > 1), V = D.filter((L) => vise(L[0].nom)), mois = moisNom(E.courant), geste = { action: ["mois", {}, "Voir mon mois"] };
  if (V.length) return dire(`En ${mois}, je vois ${V.length > 1 ? "ces lignes en double" : "une ligne en double"} :\n${V.slice(0, 4).map((L) => `- ${L[0].clair}, ${eur(L[0].montant)}, ${L.length} fois${L.every((x) => x.jour) ? ` (${enListe(L.map((x) => `le ${jourDit(x.jour)}`))})` : ""}`).join("\n")}\nSi c’est une erreur, touche la ligne en trop et supprime-la.`, geste);
  const N = quoi.length ? T.filter((x) => vise(x.nom)) : []; if (N.length > 1) return dire(`En ${mois}, j’ai ${pluriel(N.length, "ligne")} à ce nom : ${enListe(N.slice(0, 4).map((x) => `${x.clair}, ${eur(x.montant)}`))}. Si l’une est en trop, touche-la et supprime-la.`, geste);
  if (N.length === 1) return dire(`En ${mois}, je n’en vois qu’une : ${N[0].clair}, ${eur(N[0].montant)}. Elle n’est pas comptée deux fois.`); return dire(`Je ne vois aucune ligne en double en ${mois} : pas deux fois le même nom avec le même montant.`);
}

/* --- « si je vends tout, je récupère combien ? », « si je vends 4 parts de mon ETF à 512, je gagne ? » --- */
const VEND = /\bsi (?:je|j|on) (?:re)?(?:vend\w*|liquid\w*|sold\w*)\b|\b(?:re)?vend\w* tout\b.*\b(?:combien|cb)\b/, CEDE = new Set(["bourse", "crypto", "metaux"]);
function vendre(s, phrase, E) {
  if (!VEND.test(s) || parcours() !== "patrimoine" || !/\b(?:combien|cb|gagn\w*|perd\w*|recuper\w*|reste\w*|touche\w*|plus value|moins value)\b/.test(s) || /\b(?:maison|appart\w*|voiture|logement|immeuble|studio|garage|parking|terrain|impots?|impose\w*|taxe\w*|fiscal\w*)\b/.test(s)) return null;
  const A = E.actifs.filter((x) => CEDE.has(classeDe(x).groupe) && mesurer(x).valeur > 0), R = reperer(phrase).filter((x) => x.type === "montant" || x.type === "nombre"), v = (x) => (x.type === "montant" ? x.centimes / 100 : x.valeur);
  if (/\btout(?:es|e|s)?\b/.test(s) && !R.length) {
    if (!A.length) return dire("Je ne vois aucun placement à vendre dans ce que tu as noté : ni bourse, ni crypto, ni or."); const V = A.map((x) => ({ x, m: mesurer(x) })).sort((a, b) => b.m.valeur - a.m.valeur), t = V.reduce((n, y) => n + y.m.valeur, 0), C = V.filter((y) => y.m.cout > 0), g = C.reduce((n, y) => n + y.m.valeur - y.m.cout, 0);
    return dire(`Aux derniers prix notés, tes placements à vendre valent ${eur(t)} : ${enListe(V.slice(0, 3).map((y) => `${y.x.nom} ${eur(y.m.valeur)}`))}${V.length > 3 ? `, et ${pluriel(V.length - 3, "autre")}` : ""}.${C.length ? ` Par rapport à l’achat, c’est ${g < 0 ? `${eur(-g)} de perte` : `${eur(g)} de gain`}${C.length < V.length ? ", pour ceux dont je connais le prix d’achat" : ""}.` : ""} Il faut encore enlever les frais et l’impôt, qui dépend du compte : PEA, compte-titres ou crypto.`);
  }
  if (R.length !== 2) return null; const [q, p] = R.map(v), c = citer(phrase.slice(0, R[1].debut), E), x = c?.L?.length === 1 ? c.L[0] : null; if (!(q > 0 && p > 0)) return null;
  if (!x) return dire("Je ne trouve pas ce placement dans ton patrimoine, ou j’en vois plusieurs du même nom. Ajoute-le avec son prix d’achat, et je te dis si tu gagnes ou si tu perds."); const a = x.prixAchat ? x.prixAchat / 100 : x.cout && x.quantite ? x.cout / 100 / x.quantite : 0; if (!a) return dire(`Je n’ai pas le prix d’achat de « ${x.nom} » : ajoute-le sur sa fiche, et je fais le calcul.`);
  const g = Math.round((p - a) * q * 100), trop = x.quantite && q > x.quantite ? ` Mais tu n’en as que ${x.quantite.toLocaleString("fr-FR")}.` : ""; return dire(`« ${x.nom} » t’a coûté ${eur(Math.round(a * 100))} la part. En vendre ${q.toLocaleString("fr-FR")} à ${eur(Math.round(p * 100))}, c’est ${g === 0 ? "ni gain ni perte" : g > 0 ? `${eur(g)} de gain` : `${eur(-g)} de perte`}, avant frais et impôt.${trop}`);
}

/* --- sortir ses chiffres dans un tableau --- */
const TABLEAU = /\b(?:export\w*|telecharg\w*|sort\w*|recuper\w*|extrai\w*|bouton)\b.*\b(?:csv|excel|tableur|tableau|sheets?|xlsx?)\b|\b(?:csv|excel)\b.*\bexport\w*/, IMPORTE = /\b(?:import\w*|releves?|banque|mettre dans l appli|bankin|linxo|ancienne|venir|depuis)\b/;
const tableau = (s) => (TABLEAU.test(s) && !IMPORTE.test(s) ? dire("Oui : dans Plus, sous « Mes données », touche « Exporter en tableau ». Tu obtiens un fichier CSV avec tes mois et ton patrimoine : il s’ouvre dans Excel ou dans un autre tableur.", { action: ["aller", { v: "plus" }, "Ouvrir Plus"] }) : null);

/* --- « les allocs tombent le combien ? » --- */
const AIDES = /\b(?:alloc\w*|caf|rsa|apl|prime d activite|allocations?)\b/, QUAND = /\b(?:tomb\w*|arriv\w*|vers\w*|paye\w*|recoi\w*|touch\w*|vire\w*)\b.*\b(?:quand|le combien|quel jour|quelle date)\b|\b(?:quand|quel jour|quelle date|le combien)\b.*\b(?:tomb\w*|arriv\w*|vers\w*|paye\w*|recoi\w*|touch\w*|vire\w*)\b/;
const aides = (s) => (AIDES.test(s) && QUAND.test(s) && !/\b(?:rentree|chomage|premier|droit|demande|dossier|retard|toujours pas|pas recu)\b/.test(s) ? { id: "date-versement-caf" } : null);

/* --- ce qui se reconnaît d'un trait, et qu'elle ne devine jamais --- */
const ORDRE = /\b(?:stop ?loss|take ?profit|stop suiveur|ordre (?:limite|stop|a cours limite))\b/, POSE = /\b(?:met[sz]?|mettre|pose\w*|place\w*|passe\w*|programme\w*|active\w*)\b/;
const BOUGE = "Un chiffre bouge quand ce qui est noté bouge : une dépense, un revenu, une charge qui passe ou un solde corrigé. Je ne peux pas comparer deux moments du site. Dis-moi de quel chiffre tu parles, par exemple « mon reste du mois », et je te montre comment il est calculé.", BOUGE_PLUS = { essais: ["Combien il me reste ?", "Pourquoi ton chiffre ne colle pas avec ma banque ?"] };
function refuse(s, phrase) {
  if (ORDRE.test(s) && POSE.test(s) && !/\b(?:comment|c est quoi|faut il|dois|conseil\w*|sert|bien de)\b/.test(s)) return { impossible: "courtier" };
  // « J'aurais combien si j'avais mis 1000 sur Apple en 2005 ? » : elle n'a pas les cours d'avant.
  if (/\bsi (?:je |j |on )(?:avais|aurais|avait)\b.*\b(?:mis|colle|investi|place|achete|pris|garde)\w*\b/.test(s) && /\b(?:combien|cb|riche|aujourd hui|maintenant)\b/.test(s) && (/\b(?:19|20)\d\d\b|\bil y a \w+ ans?\b/.test(s))) return dire("Je ne peux pas le calculer : je n’ai pas les cours d’avant, et je préfère ne rien inventer. Garde aussi un peu de recul sur ce genre de calcul : on y choisit toujours un gagnant, une fois qu’on le connaît.");
  if (/\b(?:vous|tu) (?:m )?(?:avez|avais|aviez|as) (?:ecrit|dit|affiche|marque|annonce|mis)\b.*\d.*\b(?:hier|avant|tout a l heure|ce matin|puis|ensuite)\b.*\d/.test(s)) return dire(BOUGE, BOUGE_PLUS);
  // « Hier vous m'annonciez 12 400, aujourd'hui 12 100 »
  if (/\b(?:hier|avant|la semaine derniere|tout a l heure|ce matin)\b.*\b(?:vous|tu|ca|c)\b.*\b(?:annonc\w*|dis\w*|affich\w*|etait|marqu\w*|donn\w*)\b.*\d.*\b(?:aujourd hui|maintenant|la|ce soir)\b.*\d/.test(s)) return dire(BOUGE, BOUGE_PLUS);
  // « J'ai pas mangé de la semaine pour leur payer la colo »
  if (/\b(?:pas|rien|plus|peu|mal) mang\w*\b|\b(?:saut\w*|prive\w*) (?:de |des |les |un |mes )?repas\b|\bmang\w* (?:une fois|un repas) (?:par|sur)\b/.test(s) && /\b(?:pay\w*|argent|sous|fin de mois|semaine|jours|enfants?|petits?|loyer|factures?|euros?|economis\w*)\b/.test(s) && !/\b(?:resto\w*|restaurant|cantine|regime|jeune|malade|kebab)\b/.test(s)) return { id: "plus-rien-pour-manger" };
  // « J'ai rien dépensé et j'ai faim » : ce n'est pas une dépense à noter.
  if (/\bj ai (?:tres |trop |encore |toujours |vraiment )?faim\b/.test(s) && /\b(?:rien|plus|argent|sous|euros?|mois|jours?|manger|frigo|depense\w*)\b/.test(s)) return { id: "plus-rien-pour-manger" };
  // « 18 000 CAD en euros » : aucun taux de change ici, donc aucune conversion.
  if (/\d ?(?:k )?(?:cad|usd|gbp|chf|jpy|aud|xof|mad|dzd|tnd|dollars?|livres sterling|dirhams?|dinars?|yens?)\b/.test(s) && /\b(?:en|combien d|ca fait|vaut|valent|font) (?:combien )?(?:en |d )?euros?\b|\bconver\w*/.test(s)) return { impossible: "devise" };
  // « Mets l'épargne en pause » : l'appli ne déplace rien, il n'y a rien à arrêter ici.
  if (/\b(?:mets?|mettre|mettez) (?:\w+ ){0,3}en pause\b.*\b(?:epargne|mise de cote|virement (?:automatique|vers))\b|\b(?:epargne|virements? (?:automatique|programme)s?)\b.*\ben pause\b|\b(?:suspend\w*|stopp\w*|arrete\w*) (?:l |mon |ma |d |toute )*(?:epargne|epargner|mettre de cote)\b/.test(s) && !/\b(?:pourquoi|dois je|faut il|bonne idee|conseil\w*)\b/.test(s)) return dire("Rien ne part tout seul ici : l’épargne que je propose est un simple calcul, tu peux la laisser de côté le temps qu’il faut. Si tu as un virement automatique vers un livret ou un placement, c’est dans l’appli de ta banque que tu le mets en pause.\n\nS’il est noté dans tes charges, dis-moi son nom, par exemple « enlève le virement livret », et je le retire de ton mois.", { suites: ["geler-epargne"] });
  // « J'ai changé de wallet, j'ai pas vendu » : un transfert entre ses portefeuilles.
  if (/\b(?:change|transfere|deplace|bouge|passe|migre)\w* .*\b(?:wallet|ledger|portefeuille crypto|cold wallet)\b/.test(s) && !/\b(?:comment|quel\w*|dois|faut|conseil\w*)\b/.test(s)) return dire("Déplacer tes cryptos d’un portefeuille à un autre, tous les deux à toi, ce n’est pas vendre : il n’y a pas de gain à déclarer pour ça. Ici, rien à changer non plus, ta quantité reste la même. Seuls les frais du transfert, payés en crypto, la baissent un peu.", { suites: ["impot-crypto", "compte-crypto-etranger"] });
  // « Les frais de notaire, ça compte dans la valeur ? »
  if (/\bfrais de notaires?\b/.test(s) && /\b(?:compte\w*|ajoute\w*|rentre\w*|inclu\w*|comprend\w*|compris)\b.*\b(?:valeur|prix)\b/.test(s)) return dire("Non, pas dans la valeur : la valeur de ton logement, c’est le prix que tu en aurais en le vendant aujourd’hui. Les frais de notaire comptent dans ce qu’il t’a coûté. Si tu revends un logement qui n’est pas ta résidence principale, ils s’ajoutent au prix d’achat pour calculer le gain imposé.", { suites: ["impot-vente-maison", "frais-de-notaire"] });
  // « Mets 10 000 sur le prêt, 10 000 de côté, et le reste tu me proposes »
  if ((phrase.match(/\d[\d\s  ]*\d|\d+/g) || []).length > 1 && /\ble reste\b.*\b(?:propose\w*|conseil\w*|dis moi|vois|choisi\w*|decide\w*)\b/.test(s)) return dire("Je ne choisis pas où va le reste : c’est toi qui décides. Je t’aide à y voir clair, dans cet ordre : une dette qui coûte cher, puis une réserve pour les imprévus, puis le long terme. Pour noter ce que tu as déjà fait, dis-le-moi une chose à la fois, par exemple « j’ai remboursé 10 000 euros sur mon prêt auto ».", { suites: ["rembourser-ou-investir", "par-quoi-commencer"] });
  // « J'ai rien dépensé aujourd'hui » : rien à noter, et rien à inventer.
  if (!/\?/.test(phrase) && /\b(?:(?:j ai|on a|ai) (?:rien|pas|zero) (?:depense|achete|claque|sorti)\w*|pas de (?:courses|depenses?|achats?)(?: \w+){0,2} (?:aujourd hui|semaine|week ?end|hier|mois))\b/.test(s) && !/\b(?:combien|faim|mang\w* rien|plus (?:d argent|rien)|peux|pouvais|pourquoi|comment|mais|sauf|euros?)\b|\d/.test(s)) return dire("C’est entendu : rien à noter, et ton reste ne bouge pas. Un jour sans dépense, c’est toujours ça de gagné.");
  return null;
}
/* --- « la mutuelle me prélève 142,50 par mois » : une charge racontée --- */
const PREND = /^\s*(?:(?:et|alors|bon|sinon|là)\s+)*(?:ma|mon|la|le|les|mes|l['’])\s*([\p{L}'’ -]{3,30}?)\s+(?:(?:elle|il|ils|elles|qui)\s+)?(?:me|nous)\s+(?:prend|prennent|pr[ée]l[èe]ve(?:nt)?|co[ûu]te(?:nt)?|pique(?:nt)?|facture(?:nt)?|d[ée]bite(?:nt)?)(?!\p{L})/iu;
const PERSONNE = /\b(?:mari|femme|copain|copine|conjointe?|ex|mec|meuf|pere|mere|frere|soeur|fils|fille|enfants?|patron|chef|voisine?|gars|type|ami|amie|banque|caf|impots?|fisc|etat|huissier|urssaf|police|courtier|plateforme|broker|proprio\w*|proprietaire|locataires?)\b/;
function preleve(s, phrase, E) {
  const x = PREND.exec(phrase), m = E.mois[E.courant]; if (!x || !m || /\?/.test(phrase) || PERSONNE.test(plat(x[1])) || /\b(?:combien|pourquoi|frais|temps|tete|pour (?:rien|\d)|supprime\w*|enleve\w*|arrete\w*|resili\w*|avant|au lieu|contre)\b/.test(s)) return null;
  const R = reperer(phrase).filter((y) => y.type === "montant" || y.type === "nombre"), M = R.filter((y) => y.type === "montant" || /[.,]\d/.test(phrase.slice(y.debut, y.fin)) || y.valeur > 31), jour = reperer(phrase).find((y) => y.type === "jour")?.jour; if (M.length !== 1) return null;
  const c = M[0].type === "montant" ? M[0].centimes : Math.round(M[0].valeur * 100), nom = x[1].trim(), deja = m.charges.find((y) => serrer(y.nom) === serrer(nom)); if (!(c > 0) || c > 1e6) return null;
  return { actions: [{ nom: "ligne-mettre", args: { liste: "charges", nom: deja?.nom || nom[0].toUpperCase() + nom.slice(1), montant: c, ...(deja ? { id: deja.id } : { nouveau: true }), ...(jour ? { jour } : {}) } }] };
}
/* --- l'argent qui part tout seul vers un placement : une charge du mois, jamais la valeur du placement --- */
const M0 = "(\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|balles|e(?!\\p{L}))?", cents = (x) => Math.round(parseFloat(x.replace(/[ \u00a0\u202f]|\.(?=\d{3})/g, "").replace(",", ".")) * 100), haut = (x) => x[0].toUpperCase() + x.slice(1);
const AUTO = new RegExp(`(?:versement|virement|pr[ée]l[èe]vement)\\s+(?:automatique|programm[ée]|mensuel|permanent)\\s+(?:de\\s+)?${M0}\\s*(?:(?:par|chaque|tous\\s+les)\\s+mois\\s*)?(?:le\\s+(\\d{1,2})(?:er)?\\s*)?(?:de\\s+chaque\\s+mois\\s*|du\\s+mois\\s*)?(?:vers|sur|dans|pour)\\s+(?:mon|le|l['’]|ma|la|mes)\\s*([\\p{L}][\\p{L}'’ -]{1,28}?)\\s*[.!]*$`, "iu");
const PAIE = new RegExp(`(?:je\\s+me\\s+suis|on\\s+s['’]est|on\\s+m['’]a|j['’]ai)\\s+(?:vers[ée]|pay[ée]|re[çc]u|touch[ée]|eu)e?s?\\s+${M0}\\s+(?:de|en)\\s+(salaire|paie|paye|prime|r[ée]mun[ée]ration)(?:\\s+ce\\s+mois(?:[\\s-]ci)?)?\\s*(?:,|et|\\+)\\s*${M0}\\s+(?:de|en)\\s+(dividendes?|prime|frais|paje|allocs?|allocations?|caf)(?:\\s+ce\\s+mois(?:[\\s-]ci)?)?\\s*[.!]*$`, "iu");
function verse(phrase, E) {
  const m = E.mois[E.courant]; if (!m || /\?/.test(phrase)) return null; const x = AUTO.exec(phrase), revenu = (nom, c) => { const y = m.revenus.find((z) => serrer(z.nom) === serrer(nom)); return { nom: "ligne-mettre", args: { liste: "revenus", nom: y?.nom || haut(nom), libre: true, montant: c, ...(y ? { id: y.id } : { nouveau: true }) } }; };
  if (x) { const nom = `Virement ${/^(?:pea|cto|per|ldds|lep|pel|cel)$/i.test(x[3]) ? x[3].toUpperCase() : x[3]}`, y = m.charges.find((z) => serrer(z.nom) === serrer(nom)); return { actions: [{ nom: "ligne-mettre", args: { liste: "charges", nom: y?.nom || nom, libre: true, montant: cents(x[1]), ...(x[2] && +x[2] <= 31 ? { jour: +x[2] } : {}), ...(y ? { id: y.id } : { nouveau: true }) } }] }; }
  const p = PAIE.exec(phrase); return p ? { actions: [revenu(p[2].toLowerCase(), cents(p[1])), revenu(p[4].toLowerCase(), cents(p[3]))] } : null;
}
// « Trade Republic donne des intérêts, c'est vrai ou c'est de la pub ? » : elle ne connaît pas les offres du jour, elle dit comment vérifier.
const VRAI = /\b(?:c est|est ce|c etait) (?:vrai|serieux|sur) ou\b.*\b(?:pub\w*|faux|fausse|arnaque|mensonge|pipeau|intox|blague)\b|\b(?:vrai ou faux|info ou intox)\b/;
// « Une carte de séjour, ça coûte combien ? » : un prix du dehors. Ni ses comptes, ni un chiffre au hasard.
const COUTE = /^(?:(?:et|alors|dis|pepite|sinon) )*(?:(?:un|une|le|la|les|l|des) )?((?!(?:ca|cela|c|tout|moi|mon|ma|mes) )[a-z][a-z ]{3,30}?) (?:ca )?coute(?:nt)? (?:combien|cb)\b|^(?:(?:et|alors|dis|pepite|sinon) )*(?:combien|cb) (?:ca )?coute(?:nt)? (?:un|une|le|la|les|l|des) ([a-z][a-z ]{3,30}?)(?: (?:maintenant|en ce moment|aujourd hui))?\??$/;
// « Le SMIC a augmenté ? » : elle ne suit pas l'actualité, elle dit où est le montant du jour.
const MONTE = /\b(?:smic|rsa|apl|aah|aspa|ass|minimum vieillesse|point d indice|allocations?|allocs|retraites|pensions|prime d activite|bourses|taux du livret a|livret a)\b.*\b(?:augment\w*|revaloris\w*|(?:va|vont|a|ont|as) (?:encore |bien )?(?:monter?|baisser?|changer?|bouger?)\w*)\b/;
function dehors(s, E, phrase) {
  if (MONTE.test(s) && /\b(?:quand|ou pas|cette annee|en janvier|est ce|c est vrai|deja|encore|20\d\d)\b|\?/.test(s + (/\?/.test(phrase) ? " ?" : "")) && !/\b(?:ma|mon|mes|je|j|patron|si)\b/.test(s)) return dire("Je ne suis pas l’actualité : je ne peux pas te dire si ça vient de changer, et je préfère ne pas deviner. Le montant du jour est sur service-public.gouv.fr. Quand tu l’as, dis-le-moi : je mets ton budget à jour.", { suites: ["chiffres-a-jour"] });
  const x = COUTE.exec(s), n = x && (x[1] || x[2]).trim(); if (!n || /\b(?:notaire|assurance|credit|pret|courtier|frais|mon cap|abonnement|abo|appli|premium|scpi|etf|pea|impots?|obseques|resili\w*|ordre)\b/.test(n)) return null;
  const m = E.mois[E.courant], unQuelconque = /\bcoute(?:nt)? (?:un|une) |^(?:(?:et|alors|dis|pepite|sinon) )*(?:un|une) /.test(s); if (m && !unQuelconque && [...m.charges, ...m.depenses].some((y) => serrer(y.nom).split(" ").some((w) => w.length > 3 && n.includes(w)))) return null;
  return dire(`Je n’ai pas ce prix, et je ne veux pas t’en donner un faux : regarde sur le site officiel ou chez le vendeur. Quand tu as le montant, dis-le-moi, par exemple « ${n}, 80 euros » : je te montre si ça passe ce mois-ci.`);
}
// « chui en + ou en - sur mes cryptos ? », « laquelle verse le plus ? » : la question est entière, chiffres.js a la réponse.
const lit = (s, phrase) => (/^(?:(?:et|alors|au fait|note) )*(?:(?:j ai|g|jai|on a) (?:prete|avance)\w* \d+(?: euros?| balles| e| €)? a [a-z]+|(?!on |ca |il |elle |la banque |l etat |mon patron )[a-z]+(?: [a-z]+)? (?:me|m|nous) (?:doi[st]?|doivent) (?:encore |toujours )?\d+(?: euros?| balles| e| €)?)$/.test(s) ? { lit: "me-doit" } : /^(?:(?:et|alors|montre\w*|affiche|combien|quelles?|sont|moi|c est quoi|voir|toutes) )*mes dettes$/.test(s) ? { lit: "dette" } : /\ben (?:plus|positif|vert|gain)\b.*\ben (?:moins|negatif|rouge|perte)\b/.test(s) && /\b(?:crypto\w*|coins?|shitcoins?|actions?|etf|placements?|bourse|pea|portefeuille|bitcoin|titres?)\b/.test(s) ? { lit: "gain" } : parcours() === "patrimoine" && /\b(?:laquelle|lequel|quelle?s?|qui)\b.*\b(?:vers\w*|rapport\w*|distribu\w*)\b.*\ble plus\b/.test(s) && /\b(?:mes|ma|mon)\b/.test(s) ? { lit: "rapporte" } : null);

/* --- « j'ai un T2 loué 550 € » : un loyer qui rentre. « un studio que je loue 420 € » : on demande s'il le touche ou s'il le paie --- */
const BIEN = "((?:t[1-9]|f[1-9]|studio|appart(?:ement)?|maison|garage|parking|box|local|chambre|terrain|mobil[ -]?home)(?!\\p{L}))(?:\\s+(?:meubl[ée]e?|vide))?(?:\\s+(?:à|a|en|dans)\\s+[\\p{L}’' -]{2,24}?)?", TAILLE = "(?:petite?\\s+|grande?\\s+|vieux\\s+|vieille\\s+|beau\\s+|belle\\s+)?";
const CHAQUE = "\\s*(?:(?:par|le|chaque|du)\\s+mois|/\\s*mois|mensuels?|tous\\s+les\\s+mois)?(?:\\s+(?:cc|hc|charges\\s+comprises|hors\\s+charges))?(?:\\s+[àa]\\s+(?:un|une|des|mon|ma|mes)\\s+[\\p{L}’' -]{3,24})?\\s*[.!]*$";
const LOUE = new RegExp(`^\\s*(?:(?:j['’]?\\s?ai|on\\s+a|nous\\s+avons|je\\s+poss[èe]de)\\s+(?:un|une|aussi\\s+une?)\\s+${TAILLE}${BIEN}\\s*,?\\s+(?:qui\\s+est\\s+|est\\s+)?(?:lou[ée]e?s?|en\\s+location)|(?:mon|ma|notre)\\s+${TAILLE}${BIEN}\\s+(?:est|et)\\s+(?:lou[ée]e?s?|en\\s+location))\\s+(?:à\\s+|a\\s+|pour\\s+)?${M0}${CHAQUE}`, "iu");
const JE_LOUE = new RegExp(`^\\s*(?:j['’]?\\s?ai|on\\s+a|nous\\s+avons)\\s+(?:un|une)\\s+${TAILLE}${BIEN}\\s*,?\\s+(?:que\\s+je|qu['’]on|que\\s+nous|je\\s+le|je\\s+la)\\s+lou(?:e|ons|es)\\s+(?:à\\s+|a\\s+|pour\\s+)?${M0}${CHAQUE}`, "iu");
function loue(phrase, E) {
  const m = E.mois[E.courant]; if (!m || /\?/.test(phrase)) return null; const a = LOUE.exec(phrase), b = !a && JE_LOUE.exec(phrase), bien = (x) => (/^[tf]\d$/i.test(x) ? x.toUpperCase() : x.toLowerCase().replace(/^appart$/, "appartement")), du = (q) => (/^(?:maison|chambre)/.test(q) ? `de la ${q}` : /^[aeio]/.test(q) ? `de l’${q}` : `du ${q}`);
  const ligne = (liste, nom, c) => { const y = m[liste].find((z) => serrer(z.nom) === serrer(nom)); return { nom: "ligne-mettre", args: { liste, nom: y?.nom || nom, libre: true, montant: c, ...(y ? { id: y.id } : { nouveau: true }) } }; };
  if (a) { const x = a[1] ? 1 : 2; return { actions: [ligne("revenus", `Loyer ${du(bien(a[x]))}`, cents(a[3]))] }; }
  if (!b) return null; const q = bien(b[1]), c = cents(b[2]); return { question: { texte: `« ${haut(q)}, ${eur(c)} » : ce loyer, tu le touches ou tu le paies ?`, choix: [{ texte: "Je le touche", actions: [ligne("revenus", `Loyer ${du(q)}`, c)] }, { texte: "Je le paie", actions: [ligne("charges", "Loyer", c)] }] } };
}
// Des questions posées de travers, mais entières : « combien pour l'eau en moyenne par mois », « mon patrimoine est réparti comment », « c'est quoi les 900 euros sur mon compte ».
const MOMENT = "(?:ce soir|ce midi|demain|demain soir|aujourd hui|ce (?:samedi|dimanche|vendredi)|ce week ?end|cette semaine|tout a l heure)";
const PAR_MOIS = /^(?:(?:et|alors|pepite) )*(?:combien|cb)(?: (?:ca fait|je paye|je paie|on paye|on paie|je mets|je depense))? (?:pour|de|d|en) (?:l |la |le |les |mon |ma |mes )?([a-z][a-z ]{1,28}?) (?:par mois en moyenne|en moyenne par mois|en moyenne|chaque mois en moyenne)$/;
const POUR_CE_SOIR = new RegExp(`^(?:(?:et|alors|pepite) )*(?:combien|cb) (?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrait) (?:encore )?(?:depenser|mettre|claquer|prendre) (?:pour|dans|en|au|sur) (?:un |une |le |la |les |mon |ma |mes )?([a-z][a-z ]{1,24}?) ${MOMENT}$`);
function detravers(s, E) {
  if (/^(?:(?:et|alors|dis|pepite|je veux|je peux|on peut|fais|laisse) )*(?:montre\w*|ouvre|affiche|voir|presente\w*|regarder) (?:moi )?(?:ton |ta |tes |l |les |le |la |starflit )*(?:equipe|agents?|starflit|huit agents)\b/.test(s) && !/\b(?:immobiliers?|foot|co)\b/.test(s)) return { actions: [{ nom: "aller", args: { ecran: "equipe" } }] };
  const m = E.mois[E.courant]; if (!m) return null; if (parcours() === "patrimoine" && /\bpatrimoine (?:il )?(?:est |c est )?(?:reparti|repartit|compose|divise)(?:s|e|es)?\b/.test(s) && !/\d/.test(s)) return { lit: "part" };
  let x = POUR_CE_SOIR.exec(s); if (x) return { actions: [{ nom: "lire", args: { quoi: "depense", nom: haut(x[1]) } }] };
  x = PAR_MOIS.exec(s); if (x && !/\b(?:cote|epargne|livret|economies?|tout|total|depenses?|charges?|revenus?)\b/.test(x[1])) {
    const T = trouverLignes(x[1], m), c = T.filter((y) => y.l === "charges"); if (c.length === 1) return dire(`« ${c[0].x.nom} » : ${eur(c[0].x.montant || 0)} par mois, dans tes charges fixes.`); if (T.some((y) => y.l === "depenses")) return { lit: "depense-cherche" };
    return T.length ? null : dire(`Je ne vois rien à « ${haut(x[1])} » dans ton mois. Si tu en paies, dis-moi le montant, par exemple « ${x[1]} 30 euros par mois » : je l’ajoute.`);
  }
  x = /^(?:(?:et|alors|pepite) )*(?:c est quoi|ca vient d ou|d ou (?:viennent|sortent|vient)|c est) (?:les |ces |mes |ce )?(\d+(?:[.,]\d+)?)(?: euros?| e| €)? (?:qui sont |qu il y a |qui est )?(?:sur|dans) (?:mon|le) compte(?: courant| bancaire)?$/.exec(s); if (x) {
    const v = cents(x[1]), k = m.comptes.filter((c) => c.solde === v); return k.length ? dire(`C’est ce que tu as noté sur « ${k[0].nom} » : ${eur(v)}. S’il a changé, dis-moi le nouveau montant, par exemple « j’ai 850 euros sur mon compte ».`) : dire(`Je ne retrouve pas ${eur(v)} dans les comptes que tu as notés. Regarde l’étape « Mes comptes » : c’est là que tu mets à jour ce que tu as à la banque.`);
  }
  return null;
}
/* --- « passe un coup de baguette », « vérifie que tout est à sa place » : le rapport s'ouvre, rien n'est changé d'ici --- */
const TOUR = /^(?!.*\d)(?:(?:pepite|stp|svp|tu peux|peux tu|tu pourrais|je veux|je voudrais|j aimerais|on|bon|allez|et|alors|ouvre|ouvrir|lance|lancer|utilise|utiliser|montre|montre moi|passe|passer|passe moi|donne|donner|fais|faire|mets|va sur|un|une|petit|le|la|ta|sur|coup|de|d) )*(?:baguette(?: magique)?(?: (?:sur|dans) (?:tout|(?:mon|le) (?:mois|patrimoine|budget)))?|(?:verifi\w*|control\w*|regarde\w*|relis|relire|scann\w*|audit\w*) (?:moi )?(?:que |si )?(?:tout|mes (?:lignes|depenses|placements)|mon (?:mois|patrimoine|budget))(?: (?:est|sont))? (?:bien |vraiment )?(?:a (?:sa|leur|la bonne) (?:bonne )?place|rangee?s?|classee?s?|au bon endroit)|(?:remets?|remettre|range|ranger) (?:moi )?tout (?:a sa place|au bon endroit)|(?:audit|scan|scanner?) (?:de |dans )?(?:tout|(?:mon|le) (?:mois|patrimoine|budget|site)))(?: (?:stp|svp|s il te plait|merci|pepite))*$/;
// « scanne mon mois », « lance le scan », « vérifie mes chiffres » : le scan. Scanner un relevé ou une photo, c'est l'import.
const SCAN = /^(?!.*\d)(?:(?:pepite|stp|svp|tu peux|peux tu|tu pourrais|je veux|je voudrais|j aimerais|on|bon|allez|et|alors|ouvre|ouvrir|lance|lancer|fais|faire|un|le|moi|me|petit) )*(?:(?:scan\w*|audit\w*)(?: (?:de |dans |sur )?(?:tout|la page|cette page|(?:mon|le|ce) (?:mois|patrimoine|budget|site)|mes (?:comptes|chiffres|depenses|placements)))?|(?:verifi\w*|control\w*) (?:moi )?(?:(?:que |si )?(?:tous )?mes (?:chiffres|comptes)|si (?:tout|mes chiffres|mes comptes)|les doublons|s il y a des doublons)(?: (?:est|sont|concordent?|colle(?:nt)?|bons?|justes?|correspondent?|tombe(?:nt)? juste))*)(?: (?:stp|svp|s il te plait|merci|pepite))*$/;
const tour = (s) => SCAN.test(s) ? { actions: [{ nom: "aller", args: { ecran: "scan" } }] } : (TOUR.test(s) && !/^(?:une?|passe une?|la) baguette$/.test(s) ? { actions: [{ nom: "aller", args: { ecran: "baguette" } }] } : null);

/* --- « ouvre mon DCA », « importe mon DCA » : l'onglet, ou son import. « C'est quoi le DCA ? » reste une question. --- */
const D_POLI = "(?:(?:pepite|stp|svp|tu peux|peux tu|tu pourrais|je veux|je voudrais|j aimerais|on|bon|allez|et|alors) )*", D_FIN = "(?: (?:stp|svp|s il te plait|merci|pepite|maintenant))*$", D_IMPORT = new RegExp(`^${D_POLI}(?:import\\w*|(?:mets?|mettre|remets?) a jour|actualis\\w*|scann\\w*) (?:moi )?(?:mon |mes |le |les )?(?:dca|versements? (?:programmes?|reguliers?)|plans? d investissement)${D_FIN}`), D_OUVRE = new RegExp(`^${D_POLI}(?:(?:ouvre|ouvrir|voir|va|vas|aller|montre|montre moi|affiche|gerer|gere|modifier|modifie|preparer|prepare|faire|fais|commencer|lancer|creer|cree|ou est|ou se trouve|ou trouver) )(?:(?:dans|sur|a|moi|l|le|la|un|mon|onglet|page|section|session|partie|de|du|mes) )*(?:dca|versements? (?:programmes?|reguliers?))(?: (?:de |a )?\\d+ ?(?:e|eur|euros?)?(?: (?:par|chaque|tous les) (?:mois|semaines?))?)?${D_FIN}`);
const dca = (s) => (D_IMPORT.test(s) ? { actions: [{ nom: "aller", args: { ecran: "dca-import" } }] } : D_OUVRE.test(s) || /^(?:mon |le )?dca$/.test(s) ? { actions: [{ nom: "aller", args: { ecran: "dca" } }] } : null);

export function precise(phrase, E) { const s = plat(phrase); return tour(s) || dca(s) || apprends(s, E) || vecu(s, phrase, E) || journee(s, phrase, E) || doublons(s, phrase, E) || vendre(s, phrase, E) || tableau(s) || aides(s) || refuse(s, phrase) || detravers(s, E) || lit(s, phrase) || preleve(s, phrase, E) || verse(phrase, E) || loue(phrase, E) || (VRAI.test(s) ? { id: "verifier-une-info" } : null) || dehors(s, E, phrase); }
