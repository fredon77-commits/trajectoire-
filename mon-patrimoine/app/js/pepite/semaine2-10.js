// Les phrases du dernier binôme de la semaine 2. Chacune a une seule lecture possible ; au moindre doute, elle rend null, ou elle demande.
// lireSemaine10(phrase, E) -> { redit | actions | question }, ou null. plusLongtemps(phrase, demandee) -> la même question d'intérêts, avec l'autre durée.
import { parcours, auj } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverLignes, trouverComptes } from "./actions.js";
import { comprendre } from "./comprendre.js";

const A = (nom, args = {}) => ({ nom, args }), eur = (c) => ecrire(c, { clair: true }), r = (t) => new RegExp(t);
const N = "\\d+(?: \\d{1,3})*(?: ?(?:euros?|e|balles))?", QUAND = "(?: (?:ce mois(?: ci)?|aujourd hui|hier(?: soir)?|ce (?:matin|midi|soir)|tout a l heure|stp|svp|merci))*$";
const hier = () => { const d = new Date(`${auj()}T12:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// « Je mets 300 sur mon livret A » : de l'argent en plus, ou le total ? Jamais un livret remplacé sans demander. Sans l'onglet patrimoine, c'est mettre de côté.
const JEMETS = r(`^(?:(?:et|bon|alors|la|du coup) )*(?:je|on) (?:re)?(?:mets|met) ${N} (?:sur|dans) (?:mon|ma|le|la|les|notre|l) (livret\\w*(?: \\w+)?|ldds?|lep|pel|cel|epargne|assurance vie|pea|fonds euros?)${QUAND}`);
function jeMets(s, phrase) {
  if (/\?/.test(phrase) || !JEMETS.test(s)) return null; const M = montants(phrase); if (M.length !== 1) return null;
  if (parcours() === "budget") return null; if (parcours() === "epargne") return { redit: `je mets ${eur(M[0].centimes)} de côté` };
  return { redit: phrase.replace(/(?<!\p{L})(je|on)\s+(?:re)?mets?(?!\p{L})/iu, "$1 verse").replace(/\s+(?:ce mois(?:[- ]ci)?|aujourd['’]hui)\s*[.!]*\s*$/i, "") };
}
// « Et si je mets 100 ? », « et si j'en mets 100 de plus de côté ? » dans Budget et épargne : ce qui reste après l'avoir mis de côté.
const ETSI = r(`^(?:et |mais |alors )*si (?:je|j en|on|on en) (?:mets|met|verse|place) (${N})(?: de plus)?(?: de cote)?(?: de plus)?(?: ce mois(?: ci)?)?$`);
const etSi = (s, phrase) => { const M = ETSI.test(s) && parcours() === "epargne" ? montants(phrase) : []; return M.length === 1 ? { actions: [A("lire", { quoi: "epargne", voulu: M[0].centimes })] } : null; };
// « Gèle 500 pour l'épargne » : l'ordre de geler, avec un mot de plus.
const GELE = r(`^(?:(?:et|bon|alors|stp) )*(gele[rz]?|bloque[rz]?) (${N}) (?:pour|en|dans|sur) (?:l |mon |ma |de l )?epargne${QUAND}`), gele = (s, phrase) => { const M = GELE.test(s) ? montants(phrase) : []; return M.length === 1 ? { redit: `gèle ${eur(M[0].centimes)}` } : null; };

// Action, le magasin. « Chez Action » ne se discute pas ; « action 12,50 » seul est une dépense, sauf avec un patrimoine : là, elle demande.
const CHEZ = /\bchez action\b/, NUE = r(`^(?:courses? |achats? )?action ${N}${QUAND}|^${N} (?:a |au magasin )?action${QUAND}`), BOURSE = /\b(?:actions|titres?|bourse|parts?|pea|cto|vends?|vendu\w*|vendre|nvidia|total|cours)\b/;
function magasin(s, phrase) {
  if (/\?/.test(phrase) || BOURSE.test(s)) return null; const chez = CHEZ.test(s), M = montants(phrase); if ((!chez && !NUE.test(s)) || M.length !== 1) return null; const quand = /\bhier\b/.test(s) ? { date: hier() } : {}, note = [A("depense-noter", { montant: M[0].centimes, note: "Action", ...quand })];
  if (chez || parcours() !== "patrimoine") return { actions: note };
  return { question: { texte: `${eur(M[0].centimes)} : un achat au magasin Action, ou une action en Bourse ?`, attend: null, choix: [{ texte: "Au magasin Action", actions: note }, { texte: "Une action en Bourse", actions: [A("actif-mettre", { classe: "actions", nom: "Action", montant: M[0].centimes, nouveau: true })] }] } };
}
// « Mcdo 18 avec les petits » : avec qui ne change rien à la dépense.
const AVEC = /\s*,?\s*avec\s+(?:les?|la|mes|mon|ma|nos)\s+(?:deux\s+|trois\s+)?(?:petite?s?|gosses?|gamine?s?|mômes?|momes?|minots?|loulous?|puces?|grande?s?|filles?|garçons?|enfants?|kids?|marmots?)(?!\p{L})/iu;
function avecEux(s, phrase) {
  if (/\?/.test(phrase) || !AVEC.test(phrase) || montants(phrase.replace(/compte\s+\d+/giu, "compte")).length !== 1) return null; const p = phrase.replace(AVEC, " ").replace(/\s{2,}/g, " ").trim(), reste = nu(p).replace(/\d+|\b(?:euros?|e|balles|j ai|on a|paye|depense|hier|ce|matin|midi|soir)\b/g, " ").trim(); return reste.length > 2 ? { redit: p } : null;
}
// « Netflix c'est combien par mois ? » : le montant noté.
const COMBIEN = /^(?:(?:et|bon|alors|dis|du coup) )*(?:(?:le|la|les|l|mon|ma|mes) )?([a-z][a-z0-9 ]{1,28}?) (?:c est |ca fait |ca coute |coute |est a |revient a )?combien (?:par|chaque|au) mois$/;
function parMois(s, E) { const x = COMBIEN.exec(s), m = E.mois[E.courant]; if (!x || !m) return null; const L = trouverLignes(x[1], m, ["charges"]).filter((y) => y.sur && !y.x.fin); return L.length === 1 ? { redit: `c'est combien ${L[0].x.nom} ?` } : null; }
// « L'assurance auto est passée » : la seule charge d'assurance qui attend, même si le relevé l'a nommée autrement (« Assur du Littoral Auto »).
const ASSUR = /^(?:(?:et|bon|alors) )*(?:l |mon |ma )?assurances? (?:(?:de )?(?:la |ma |l |mon )?)?(auto|voiture|moto|scooter|maison|habitation|logement|appart\w*) (?:(?:a|est|vient) )?(?:(?:bien|deja|ete|d etre) )*(?:passee?|prelevee?|debitee?|partie?|tombee?|payee?)(?: (?:hier|ce matin|aujourd hui))*$/;
function assurance(s, E) {
  const x = ASSUR.exec(s), m = E.mois[E.courant]; if (!x || !m) return null; const L = m.charges.filter((c) => /\bassur/.test(nu(c.nom)) && c.montant > 0), route = /auto|voiture|moto|scooter/.test(x[1]), de = L.filter((c) => (route ? /\b(?:auto\w*|voiture|vehicule|moto|scooter)\b/ : /\b(?:maison|habitat\w*|logement|appart\w*)\b/).test(nu(c.nom))), autre = L.filter((c) => !(route ? /\b(?:maison|habitat\w*|logement|appart\w*|vie|sante|emprunt\w*)\b/ : /\b(?:auto\w*|voiture|vehicule|moto|scooter|vie|sante|emprunt\w*)\b/).test(nu(c.nom)));
  const c = de.length === 1 ? de[0] : !de.length && autre.length === 1 ? autre[0] : null; return c ? { actions: [A("ligne-passee", { liste: "charges", id: c.id, nom: c.nom, passee: true })] } : null;
}
// « La banque dit 1262,40 » : le solde qu'elle lit sur son relevé.
const BANQUE = r(`^(?:(?:et|bon|alors|la|ben) )*(?:(?:sur )?(?:la|ma|mon|l) (?:banque|appli(?:cation)? (?:de la banque|bancaire))|mon releve) (?:me |m )?(?:dit|affiche|indique|donne|annonce|marque)(?: que j ai)? ${N}(?: sur (?:le|mon) compte)?${QUAND}`), banque = (s, phrase) => { const M = BANQUE.test(s) ? montants(phrase) : []; return M.length === 1 ? { redit: `mon solde c'est ${/-\s*\d/.test(phrase) ? "-" : ""}${eur(M[0].centimes)}` } : null; };
// « Retrait 40 au distributeur » : une seule sortie d'argent, des espèces.
const RETRAIT = r(`^(?:(?:et|bon|alors) )*(?:(?:un )?retrait (?:de )?${N}|(?:j ai|on a) (?:retire|tire|pris) ${N}) (?:au|dans un|a un|a la) (?:distributeur|distrib|dab|tirette|gab)${QUAND}`), retrait = (s, phrase) => { const M = RETRAIT.test(s) ? montants(phrase) : []; return M.length === 1 ? { actions: [A("depense-noter", { montant: M[0].centimes, note: "Retrait d’espèces", ...(/\bhier\b/.test(s) ? { date: hier() } : {}) })] } : null; };
// « J'ai fait 63,40 au Leclerc ce matin » : un passage en caisse, quand l'enseigne est connue.
export const MAGASINS = /^(?:(?:le|la|l|super|hyper) )?(?:leclerc|e leclerc|lidl|carrefour(?: \w+)?|auchan|inter(?:marche)?|aldi|super u|hyper u|u express|monop(?:rix)?|franprix|casino|cora|netto|leader price|grand frais|picard|biocoop|marche|supermarche|hypermarche|drive|boulangerie|boucherie|primeur|epicerie|superette)$/;
const FAIT = r(`^(?:(?:et|bon|alors) )*(?:j ai|on a) fait ${N} (?:au|chez|a) ([a-z][a-z ]{2,22}?)${QUAND}`), fait = (s, phrase) => { const x = FAIT.exec(s); return x && MAGASINS.test(x[1]) && montants(phrase).length === 1 ? { redit: phrase.replace(/(ai|a)\s+fait(?!\p{L})/iu, "$1 payé") } : null; };

// « Mes placements ont gagné combien ce mois-ci ? », « ETF Monde sur 7 jours » : le gain des placements, jamais les revenus du mois.
const PERIODE = [[/\b(?:aujourd hui|sur (?:un|1) jour|depuis hier|(?:sur|en|ces|les|depuis) (?:les )?(?:7|sept) (?:derniers )?jours|(?:sur |en |depuis )(?:une|1) semaine|cette semaine)\b/, "court"], [/\b(?:(?:sur|en|depuis) (?:un|1) mois|ce mois(?: ci)?|sur (?:les )?30 (?:derniers )?jours)\b/, "1m"], [/\b(?:sur|en|depuis) (?:3|trois) mois\b/, "3m"], [/\b(?:sur|en|depuis) (?:6|six) mois\b/, "6m"], [/\b(?:cette annee|depuis (?:janvier|le debut de l annee))\b/, "an"], [/\b(?:sur|en|depuis) (?:un|1) an\b/, "1a"], [/\b(?:sur|en|depuis) (?:5|cinq) ans\b/, "5a"], [/\bdepuis (?:l |mon |leur )?(?:achat|le debut)\b/, "achat"]];
const GAGNE = /^(?:(?:et|bon|alors|du coup|combien|cb) )*(?:(?:mes |tous mes |l ensemble de mes )?placements?(?: (?:ont|a|m ont|m a))?(?: (?:gagnes?|perdus?|rapportes?|fait|pris|bouges?|evolues?|donnes?))?(?: (?:combien|quoi|comment))?|(?:ont|a|m ont) (?:gagne|perdu|rapporte|fait|pris) mes placements)$/;
function gains(s, E) {
  if (parcours() !== "patrimoine") return null; const p = PERIODE.find(([re]) => re.test(s)); if (!p) return null; const reste = s.replace(p[0], " ").replace(/\b(?:stp|svp|merci)\b/g, " ").replace(/\s+/g, " ").trim();
  if (GAGNE.test(reste)) return { actions: [A("lire", { quoi: "gain", periode: p[1] })] };
  const L = E.actifs.filter((a) => !a.fin && nu(a.nom) === reste.replace(/^(?:et )?(?:mon |ma |mes |l |le |la )?/, "")); return L.length === 1 ? { redit: `combien a fait ${L[0].nom} ${{ court: "sur 7 jours", "1m": "sur un mois", "3m": "sur trois mois", "6m": "sur six mois", an: "depuis janvier", "1a": "sur un an", "5a": "sur cinq ans", achat: "depuis l’achat" }[p[1]]} ?` } : null;
}
// « Combien j'ai payé internet ? » : la charge notée, pas tout ce qui est sorti.
const PAYE = /^(?:(?:et|bon|alors) )*(?:combien|cb) (?:est ce que )?(?:j ai|on a|ai je) paye (?:(?:pour|de|d) )?(?:(?:le|la|les|l|mon|ma|mes) )?([a-z][a-z0-9 ]{2,28}?)(?: (?:ce mois(?: ci)?|stp|svp))?$/;
function paye(s, E) { const x = PAYE.exec(s), m = E.mois[E.courant]; if (!x) return null; const L = trouverLignes(x[1], m, ["charges"]).filter((y) => y.sur && !y.x.fin && y.x.montant > 0); return L.length === 1 && !trouverLignes(x[1], m, ["depenses", "revenus"]).some((y) => y.sur) ? { redit: `c'est combien ${L[0].x.nom} ?` } : null; }
// « Ouvre la fiche du studio », « combien vaut mon studio ? » : le début du nom suffit, quand un seul bien le porte.
const FICHE = /^(?:(?:et|bon|alors) )*(?:(ouvre|montre|affiche|va sur|voir)(?: moi)? (?:la |sa )?fiche (?:de |du |des |d )?|(combien (?:vaut|valent)|ca vaut combien|quelle est la valeur (?:de|du|d)) )(?:(?:mon|ma|mes|le|la|les|l) )?([a-z0-9][a-z0-9 ]{1,28}?)(?: (?:stp|svp|aujourd hui|maintenant))?$/;
function bien(s, E) {
  const x = FICHE.exec(s); if (!x || parcours() !== "patrimoine") return null; const W = x[3].split(" "), L = E.actifs.filter((a) => !a.fin && nu(a.nom) !== x[3] && W.every((w) => nu(a.nom).split(" ").includes(w)) && !/^credit/.test(a.classe || "")); return L.length === 1 && W.some((w) => w.length > 1) && !E.actifs.some((a) => nu(a.nom) === x[3]) ? { actions: [x[1] ? A("actif-fiche", { id: L[0].id, nom: L[0].nom }) : A("lire", { quoi: "patrimoine", id: L[0].id, nom: L[0].nom })] } : null;
}
// « Comment mettre plus de côté ? », « pourquoi épargner ? » : la fiche qui en parle.
const PLUS = /^(?:(?:et|bon|alors) )*comment (?:(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|fais|fait)(?: pour)? |faire pour )?(?:mettre|epargner|economiser) (?:plus|davantage|mieux)(?: d argent)?(?: de cote)?(?: (?:chaque|par) mois)?$/, POURQUOI = /^(?:(?:et|bon|alors) )*(?:pourquoi|a quoi (?:ca )?sert (?:d |de |l )?|ca sert a quoi (?:d |de |l )?) ?(?:il faut |faut il |faut )?(?:epargner|epargne|mettre (?:de l argent )?de cote)$/;
const fiche = (s) => (parcours() === "budget" ? null : PLUS.test(s) ? { reponse: { id: "epargner-sans-y-penser" } } : POURQUOI.test(s) ? { reponse: { id: "epargne-de-secours" } } : null);

// « J'ai viré 30 euros du compte courant vers PayPal », sans compte PayPal ici : l'argent est parti. Jamais posé sur un autre compte au hasard.
const DEHORS = r(`^(?:(?:et|bon|alors|ok) )*(?:j ai|on a|je viens de|on vient de) (?:vire|virer|transfere|transferer) ${N}(?: (?:du|depuis|de) (?:(?:le|la|l|mon|ma|notre) )?([a-z][a-z0-9 ]{1,28}?))? (?:vers|sur) (?:(?:le|la|l|mon|ma|mes|notre|un|une) )?([a-z][a-z0-9 ]{1,24}?)${QUAND}`), EPARGNE = /\b(?:livrets?|ldds?|lep|pel|cel|epargne|assurance|pea|cto|bourse|bitcoin|crypto\w*|matelas|cote|placements?|etf|scpi|per|courant|perso\w*)\b/;
function dehors(s, phrase, E) {
  const x = DEHORS.exec(s), m = E.mois[E.courant]; if (!x || /\?/.test(phrase) || !m || m.comptes.length < 2 || EPARGNE.test(x[2])) return null; const nom = x[2].replace(/^compte (?:chez )?/, ""), M = montants(phrase); if (M.length !== 1 || !(M[0].centimes > 0) || nom.length < 3 || trouverComptes(x[2], m, E).length || trouverComptes(nom, m, E).length || E.actifs?.some((a) => nu(a.nom) === nom || nu(a.plateforme) === nom)) return null;
  const mots = String(phrase).split(/[^\p{L}\d]+/u), dit = nom.split(" ").map((w) => mots.find((y) => nu(y) === w) || w).join(" "), args = { liste: "charges", nom: `Virement vers ${dit[0].toUpperCase()}${dit.slice(1)}`, montant: M[0].centimes, unefois: true, passee: true, nouveau: true, libre: true }, de = x[1] ? trouverComptes(x[1], m, E) : [];
  if (de.length === 1) return { actions: [A("ligne-mettre", { ...args, compte: de[0].id })] }; if (x[1]) return null;
  return { question: { texte: `${eur(M[0].centimes)} vers ${args.nom.slice(14)}, c’est parti de quel compte ?`, attend: null, choix: m.comptes.slice(0, 6).map((c) => ({ texte: c.nom, actions: [A("ligne-mettre", { ...args, compte: c.id })] })) } };
}
// « J'ai acheté des chaussures à 80 euros avec l'argent de mon Livret A » : 80 € repris sur le livret, puis dépensés. Jamais un versement sur ce livret.
const AVEC_LIVRET = /^(.*?(?:achet[ée]\S*|pay[ée]\S*|r[ée]gl[ée]\S*)\s.*?)[\s,]+avec\s+(?:(?:de\s+)?l['’ ]?\s*argent\s+|(?:les|des)\s+sous\s+)?(?:(?:de|du|sur)\s+)?(?:(?:mon|ma|le|la|notre|l['’])\s*)?((?:livrets?(?:\s+(?:a|bleu|jeune))?|ldds?|lep|[ée]pargne))[\s.!]*$/iu, TITRES = /\b(?:actions?|etfs?|bitcoins?|btc|ethereum|crypto\w*|parts?|scpi|titres?|obligations?|or|nvidia|pea|cto|per|credits?|emprunt\w*)\b/;
function avecLivret(s, phrase, E) {
  const x = AVEC_LIVRET.exec(phrase); if (!x || /\?/.test(phrase) || !/^(?:(?:et|bon|alors|hier) )*(?:j ai|on a)\b/.test(s) || TITRES.test(s)) return null; const M = montants(x[1]); if (M.length !== 1 || !(M[0].centimes > 0)) return null;
  const O = { E, maintenant: new Date() }, sorti = comprendre(`j'ai retiré ${M[0].centimes / 100} euros de mon ${x[2]}`.replace(/(\d)\.(\d)/, "$1,$2"), O).actions, d = comprendre(x[1], O), paye = d.actions[0] || d.question?.choix?.flatMap((c) => c.actions || []).find((a) => a.nom === "depense-noter"); if (!sorti.length || paye?.nom !== "depense-noter" || paye.args.montant !== M[0].centimes) return null;
  const { attend, demander, poste, ...args } = paye.args; return { actions: [...sorti, A("depense-noter", { ...args, ...(d.actions[0]?.args.poste ? { poste: d.actions[0].args.poste } : {}) })] };
}
// « Elle est à combien, l'action Airbus ? » : un titre qui n'est pas noté. Ni un autre placement à sa place, ni un prix inventé.
const TITRE = [/^(?:(?:et|bon|alors|dis) )*(?:(?:elle|il|ca|c) (?:est|vaut|cote) (?:a )?combien|(?:combien|a combien) (?:vaut|coute|cote|est|c est)|(?:quel|c est quoi) (?:est )?(?:le )?(?:prix|cours) (?:de|d)|(?:prix|cours) (?:de|d)|c est combien) (?:l |une? |les |la )?(?:action|titre)s? (?:de |d |chez )?([a-z][a-z0-9 ]{2,24}?)(?: (?:aujourd hui|en ce moment|stp|svp))?$/, /^(?:(?:et|bon|alors|dis) )*(?:l |une? )?(?:action|titre) (?:de |d )?([a-z][a-z0-9 ]{2,24}?) (?:elle |il |ca |c )?(?:(?:est|vaut|cote|coute) (?:a )?combien|est a combien)$/];
function titre(s, phrase, E) {
  const x = TITRE[0].exec(s) || TITRE[1].exec(s); if (!x || parcours() !== "patrimoine" || /\b(?:bourse|gratuites?|francaises?|total)\b/.test(x[1]) || E.actifs.some((a) => x[1].split(" ").some((w) => w.length > 2 && nu(a.nom).split(" ").includes(w)))) return null;
  const mots = String(phrase).split(/[^\p{L}\d]+/u), nom = x[1].split(" ").map((w) => mots.find((y) => nu(y) === w) || w).join(" "); return { reponse: { texte: `Je ne vois pas « ${nom[0].toUpperCase()}${nom.slice(1)} » dans ton patrimoine, et je n’ai pas les cours en direct. Regarde le prix chez ton courtier. Si tu en as, dis-moi combien et je l’ajoute.` } };
}

/** Une phrase du dernier binôme, ou null. */
export function lireSemaine10(phrase, E) {
  const s = nu(phrase); if (!s || s.length > 120 || !E?.mois?.[E.courant]) return null;
  return dehors(s, phrase, E) || avecLivret(s, phrase, E) || titre(s, phrase, E) || jeMets(s, phrase) || etSi(s, phrase) || gele(s, phrase) || magasin(s, phrase) || avecEux(s, phrase) || parMois(s, E) || assurance(s, E) || banque(s, phrase) || retrait(s, phrase) || fait(s, phrase) || gains(s, E) || paye(s, E) || bien(s, E) || fiche(s) || null;
}
// « 300 euros à 1,5 %, ça rapporte combien en un an ? », puis « et en 5 ans ? » : la même question, l'autre durée. Jamais les règles du PEA.
const DUREE = /^(?:(?:et|mais|alors|ok|bon) )*(?:(?:si (?:je|on) (?:laisse|garde|place|attends?)(?: ca| les| tout)?|sur|en|pendant|au bout de|dans|pour) )+(\d{1,2}|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente) (ans?|annees?|mois)$/, DITE = /(?<!\p{L})(?:\d{1,3}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente)\s*(?:ans?|années?|annees?|mois)(?!\p{L})/iu;
export function plusLongtemps(phrase, demandee) {
  const x = DUREE.exec(nu(phrase)), avant = demandee?.phrase; if (!x || !avant || !/%|pour\s?cents?/i.test(avant) || !/\d/.test(avant) || !DITE.test(avant) || demandee.actions?.length) return null;
  return avant.replace(DITE, `${x[1]} ${x[2] === "annees" ? "ans" : x[2]}`);
}
