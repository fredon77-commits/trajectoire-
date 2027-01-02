// Ce qu'elle possède déjà : le total d'un compte, combien de parts, ce qu'il reste d'un crédit, un prix à mettre à jour, un logement qui vaut tant.
// avoirs(phrase, E, { element, lire }) -> { actions } | { question } | { reponse } | null. Chaque lecture est entière : un mot qu'elle ne connaît pas, et elle rend null.
// loyers(phrase, E) -> { texte } | null. creditDit, porteDite, partsDites et netDit écrivent les réponses, avec les mêmes calculs que les écrans.
import { creditPlus } from "./semaine2-7.js";
import { duJour } from "./lectures.js";
import { parcours } from "../etat.js";
import { eur as ecrire, pluriel } from "../ui.js";
import { CLASSES } from "../contenu/classes.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { possede } from "../calculs/possede.js";
import { enveloppeDe, clePortefeuille, aParts } from "../calculs/mouvements.js";
import { simuler } from "../calculs/effets.js";
import { positions, periode, totalDepuis } from "../calculs/performance.js"; import { histoVrai } from "../calculs/total.js";
import { instantane } from "../services/cours.js";
import { ABSENTS } from "./retires.js";
import { finCredit, finDite, partCapital, tauxDe } from "../calculs/fiche.js";
import { somme, estPassee } from "../calculs/budget.js";
import { citer, quand } from "./placements.js";
import { jetons, precisions } from "./comprendre.js";
import { trouverLignes, trouverComptes } from "./actions.js";
import { nu, propre, bien } from "./mots.js";
import { nommes } from "./titres-connus.js";

const eur = (c) => ecrire(c, { clair: true }), rond = (c) => ecrire(c, { rond: true }), nbr = (q) => (q ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: 8 }), enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const plat = (p) => nu(p).replace(/[^a-z0-9]+/g, " ").trim(), mots = (t) => new Set(t.split(/\s+/).filter(Boolean)), dans = (s, M) => s.split(" ").every((w) => !w || M.has(w)), dette = (x) => !!classeDe(x).dette;
const POLIS = "et alors dis pepite stp svp s il te plait merci sinon du coup au fait donc bon", MES = "le la les l mon ma mes notre nos de du des d en sur dans a", LA = "aujourd hui maintenant actuellement moment ce deja la environ", COMBIEN = "combien cb quel quelle est c ca que qu t y";

/* --- « combien vaut mon PEA ? », puis « et mon compte-titres ? » --- */
const PORTES = [["pea", "PEA", /\bpea\b/g], ["cto", "Compte-titres", /\b(?:comptes? titres?|cto)\b/g], ["assurance-vie", "Assurance vie", /\bassurances? vie\b/g], ["per", "PER", /\bper\b/g]];
const TOTAL = mots(`${POLIS} ${MES} ${LA} ${COMBIEN} vaut valent pese represente contient fait j ai je on il elle me moi donne dis possede total totale valeur montant somme tout argent sous euros compte ouvert contenu`);
function porte(s, E, lire) {
  const L = PORTES.filter(([, , r]) => s.match(r)); if (L.length !== 1) return null; const [env, nom, r] = L[0]; let reste = s.replace(r, " ").replace(/\s+/g, " ").trim();
  let X = E.actifs.filter((x) => enveloppeDe(x) === env && !dette(x)); if (!X.length) return E.actifs.length && ((lire && /^(?:et|pareil)\b/.test(s) && dans(reste, mots(`${POLIS} ${MES} pareil`))) || (dans(reste, TOTAL) && /\b(?:combien|cb|total)\b/.test(reste))) ? { reponse: { texte: `Je ne vois rien sur ${env === "assurance-vie" ? "une assurance vie" : `un ${nom === "PEA" || nom === "PER" ? nom : nom.toLowerCase()}`} dans ce que tu as noté. Si tu en as, dis-moi ce qu’il y a dessus.` } } : null; const chez = X.filter((x) => x.plateforme && plat(x.plateforme).split(" ").every((w) => ` ${reste} `.includes(` ${w} `))); if (chez.length) { X = chez; reste = reste.split(" ").filter((w) => !chez.some((x) => plat(x.plateforme).split(" ").includes(w)) && w !== "chez").join(" "); }
  const vu = lire && /^(?:patrimoine|gain)$/.test(lire.quoi), suite = (vu || /\b(?:mon|ma|mes)\b/.test(s)) && /^(?:et|pareil)\b/.test(s) && dans(reste, mots(`${POLIS} ${MES} pareil pour combien`)); if (!suite && !(dans(reste, TOTAL) && /\b(?:combien|cb|total|valeur|montant|somme)\b/.test(reste))) return null;
  const K = new Set(X.map((x) => clePortefeuille(x, E.personnes?.[0]?.id))); return { actions: [{ nom: "lire", args: { ...(suite && vu ? lire : { quoi: "patrimoine" }), ids: X.map((x) => x.id), nom, porte: true, ...(K.size === 1 ? { portefeuille: [...K][0] } : {}) } }] };
}
// « mon PEA est à 20000 », quand il a plusieurs lignes : son total suit leurs prix, il ne se change pas d'un coup et il ne s'ajoute pas une deuxième fois
const PORTE_A = /^(?:(?:et|alors|bon|puis|maintenant) )*(?:(?:mets?|passe|change|corrige|actualise) )?(?:le total (?:de |du ))?(?:mon |le |ma |l |mes )?(pea|comptes? titres?|cto|per|assurances? vie) (?:(?:est |vaut |c est |maintenant |passe |monte |descend )*(?:a |de )?)xm(\d+)x(?: (?:euros?|maintenant|aujourd hui|en tout|au total))*$/;
function porteA(dit, E) {
  if (/\?/.test(dit)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), x = PORTE_A.exec(plat(t.s)); if (!x) return null; const [env, nom] = PORTES.find(([, , r]) => x[1].match(r)), X = E.actifs.filter((y) => enveloppeDe(y) === env && !dette(y)); if (!X.length || (X.length === 1 && !aParts(X[0])) || X.filter((y) => y.classe === env).length === 1) return null;
  if (X.length === 1) return { actions: [{ nom: "actif-mettre", args: { id: X[0].id, nom: X[0].nom, montant: rep[+x[2]].centimes } }] }; const gros = (V) => [...V].sort((a, b) => mesurer(b).valeur - mesurer(a).valeur)[0], p = gros(X.filter(aParts)) || gros(X), un = mesurer(p), prixUn = aParts(p) ? un.valeur / un.q : un.valeur;
  return { reponse: { texte: `${nom === "Assurance vie" ? "Ton assurance vie" : `Ton ${nom === "Compte-titres" ? nom.toLowerCase() : nom}`} a ${X.length} lignes, pour ${eur(somme(X, (y) => mesurer(y).valeur))} en tout. Son total suit ses lignes : je ne le change pas d’un coup. Dis-moi ${aParts(p) ? "le prix" : "la valeur"} d’une ligne, par exemple « ${p.nom} est à ${eur(Math.round(prixUn))} ».`, action: ["portefeuille", { v: clePortefeuille(X[0], E.personnes?.[0]?.id) }, "Voir ses lignes"] } };
}
// « si je vends mon PEA, combien d'impôt ? » : toutes ses lignes. Rien à payer sur chacune : on le dit. Sinon, laquelle ?
const TOUT_VENDRE = mots(`${POLIS} ${MES} ${LA} ${COMBIEN} si je j on vends vend vendais revends revendais liquide solde tout toute toutes lignes actions entier totalite paie paye payer payerai paierai vais dois devrai aurai ai a il y impot impots taxe taxes fiscalite comme quoi serai taxe impose`);
function impotPorte(s, E) {
  if (!/\b(?:impots?|taxee?s?|impose\w*|fiscalite)\b/.test(s) || !/\b(?:vend\w*|revend\w*|liquide|solde)\b/.test(s)) return null; const L = PORTES.filter(([, , r]) => s.match(r)); if (L.length !== 1 || !/^(?:pea|cto)$/.test(L[0][0]) || !dans(s.replace(L[0][2], " ").replace(/\s+/g, " ").trim(), TOUT_VENDRE)) return null;
  const [env, nom] = L[0], X = E.actifs.filter((x) => enveloppeDe(x) === env && !dette(x) && mesurer(x).valeur > 0); if (!X.length) return null; const r = X.map((x) => simuler(E, { type: aParts(x) ? "vente" : "retrait", actif: x.id, part: 1, argent: "courtier" }, { cours: instantane() })), l = r.map((y) => (y.ok ? y.lignes?.find((z) => z.cle === "impot") : null));
  if (X.length > 1 && l.every((y) => y && typeof y.apres === "number" && !(y.ecart ?? y.apres - (y.avant || 0)))) return { reponse: { texte: `Si tu vends toutes les lignes de ton ${nom} au dernier prix noté, je ne vois pas d’impôt à prévoir.${l[0].note ? ` ${l[0].note}` : ""}` } };
  return { actions: [{ nom: "lire", args: { quoi: "impot", ...(X.length === 1 ? { id: X[0].id, nom: X[0].nom } : { ids: X.map((x) => x.id), nom, porte: true }), part: 100 } }] };
}
// « je vends 10 Nvidia à 172, combien d'impôt ? » : dix titres, et 172 € pour un seul, sauf si ça ressemble au total (actions.js tranche)
const EN_VENDRE = /\b(?:re)?vend(?:s|re|ais|rais)? (?:mes |les )?x[nm](\d+)x (?!euros?\b)([a-z][a-z ]*?) (?:a|pour) (?:environ )?xm(\d+)x( (?:euros? )?(?:l une?|l action|la part|piece|chacune?|l unite))?/;
function impotVente(dit, s, E) {
  if (!/\b(?:impots?|taxee?s?|taxes?|impose\w*|fiscalite)\b/.test(s) || /\bvendue?s?\b/.test(s)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), x = EN_VENDRE.exec(plat(t.s)); if (!x) return null;
  const C = citer(x[2], E), L = C.L.filter((y) => aParts(y) && !dette(y) && mesurer(y).q > 0), n = rep[+x[1]], q = n.valeur ?? n.centimes / 100, v = rep[+x[3]].centimes; if (n.devise || !C.forts.length || C.reste || C.L.length !== 1 || L.length !== 1 || !(q > 0)) return null;
  return { actions: [{ nom: "lire", args: { quoi: "impot", id: L[0].id, nom: L[0].nom, quantite: q, ...(x[4] ? { prix: v } : { montant: v, flou: true }) } }] };
}
/** Le total d'un portefeuille, comme sur sa page : ses lignes, sa valeur, et ce qu'il a gagné depuis l'achat. */
export function porteDite(a, E) {
  const P = positions(E, { vue: "biens", cours: instantane() }).filter((p) => a.ids.includes(p.id)), t = somme(P, (p) => p.valeur), sans = P.filter((p) => p.inconnue).length; if (!P.length) return null; const r = periode(P, "achat");
  return `${P.length === 1 ? `${a.nom}, une seule ligne, ${P[0].nom} : ${eur(t)}` : `${a.nom} : ${eur(t)} en tout, sur ${P.length} lignes`}.${r.g ? ` Depuis l’achat, ${r.g < 0 ? "moins-value" : "plus-value"} de ${eur(Math.abs(r.g))}.` : ""}${sans ? ` ${pluriel(sans, "ligne n’a pas de prix, elle n’est pas comptée", "lignes n’ont pas de prix, elles ne sont pas comptées")}.` : ""}`;
}

/* --- « combien d'actions Nvidia j'ai ? » --- */
const NOMBRE = mots(`${POLIS} ${LA} combien cb d de des du j ai je on a il me reste encore possede nombre quel est le les mes mon c action actions part parts titre titres unite unites token tokens en tout au total ainsi`);
function parts(dit, s, E) {
  if (!/\b(?:combien|cb) (?:il )?(?:me |nous )?(?:reste (?:encore )?(?:de|d|des)|de|d|des)\b|\b(?:combien|cb) (?:j ai|j en ai|on a)(?: encore)? (?:de|d|des)\b|\bnombre (?:de|d)\b|\bj (?:en )?ai combien (?:de|d)\b/.test(s)) return null;
  const enParts = (x) => aParts(x) && !dette(x) && mesurer(x).q > 0; const total = /\bactions? (?:de )?total\b/.test(s); if (!total && dans(s, NOMBRE) && /\bactions?\b/.test(s)) { const A = E.actifs.filter((x) => enParts(x) && (x.classe === "action" || enveloppeAction(x))); return A.length ? { actions: [{ nom: "lire", args: { quoi: "patrimoine", nombre: true, ids: A.map((x) => x.id), nom: "tes actions" } }] } : null; } // « combien d'actions j'ai ? »
  const C = citer(dit, E), L = C.L.filter(enParts); if (!C.L.length && /\b(?:actions?|titres?)\b/.test(s)) { const n = s.split(" ").filter((w) => !NOMBRE.has(w) || (total && w === "total")).join(" "), c = n && nommes(n.split(" ")).find((y) => y.genre === "action" && y.nom && y.i === 0 && y.j === n.split(" ").length); return c ? { reponse: { texte: `Je ne vois pas d’action « ${c.nom} » dans ton patrimoine. Si tu en as, dis-moi combien et à quel prix tu les as payées.` } } : null; }
  if (!C.forts.length || !L.length || L.length !== C.L.length || !dans(plat(C.reste || ""), NOMBRE) || C.porte) return null;
  const N = new Set([...C.forts, ...L.flatMap((x) => plat(`${x.nom} ${x.plateforme || ""}`).split(" ")), ...mots("etf fonds crypto cryptos tracker energies energie")]); if (!s.split(" ").every((w) => NOMBRE.has(w) || N.has(w) || C.forts.some((f) => f.includes(w)))) return null;
  const m = E.mois[E.courant]; if (/\breste\b/.test(s) && m && trouverLignes(C.nom, m).some((y) => y.sur)) return null;
  return { actions: [{ nom: "lire", args: { quoi: "patrimoine", nombre: true, ...(L.length === 1 ? { id: L[0].id, nom: L[0].nom } : { ids: L.map((x) => x.id), nom: C.nom }) } }] };
}
export function partsDites(L) {
  const un = (x) => { const c = classeDe(x), q = mesurer(x).q, v = mesurer(x).valeur, n = c.groupe === "crypto" || c.groupe === "metaux" ? `${nbr(q)} ${x.nom}` : `${nbr(q)} ${c.id === "action" || enveloppeAction(x) ? "action" : "part"}${q >= 2 ? "s" : ""} « ${x.nom} »`; return `${n}, pour ${eur(v)}`; };
  return `Tu as ${enListe(L.slice(0, 6).map(un))}.`;
}
const enveloppeAction = (x) => /^(?:pea|cto|bourse)$/.test(x.classe) && !/\b(?:etf|fonds|tracker|msci|ucits)\b/.test(nu(x.nom));

const enLettres = (d) => { const [a, m, j] = d.split("-").map(Number); return new Date(a, m - 1, j).toLocaleDateString("fr-FR", { month: "long", year: "numeric", day: "numeric" }).replace(/^1 /, "1er "); };
/* --- « combien mon patrimoine a pris en un mois ? » : le gain écrit en haut de la page Patrimoine --- */
const DUREE = [["court", /\b(?:depuis hier|hier|aujourd hui|(?:en |sur )?(?:un|1) jour|24 ?h(?:eures)?|(?:une|1|la|cette) semaine|7 jours|sept jours|semaine derniere)\b/], ["1m", /\b(?:(?:un|1) mois|30 jours|mois dernier)\b/, "En un mois"], ["3m", /\b(?:trois|3) mois\b/, "En trois mois"], ["6m", /\b(?:six|6) mois\b/, "En six mois"], ["an", /\b(?:janvier|cette annee|debut de l annee|debut d annee)\b/, "Depuis le 1er janvier"], ["1a", /\b(?:(?:un|1) an|l an dernier|l annee derniere|douze mois|12 mois)\b/, "En un an"], ["achat", /\bdepuis (?:l |mon |mes |le )?(?:achats?|debut|toujours)\b/, "Depuis l’achat"]];
function net(s) {
  if (!/\bpatrimoine\b/.test(s) || !/\b(?:combien|cb|comment|evolution|evolue|variation|difference)\b/.test(s) || !/\b(?:pris|gagne|perdu|bouge|evolue|evolution|monte|baisse|augmente|change|varie|variation|difference|progresse|grossi)\b/.test(s) || /\b(?:si|quand|pourquoi|aura|sera|va|moyenne|placements?|livrets?|impots?)\b/.test(s)) return null;
  const p = DUREE.find(([, r]) => r.test(s)); return p ? { actions: [{ nom: "lire", args: { quoi: "patrimoine", evolution: p[0] } }] } : null;
}
/** Le total et son évolution sont ceux du haut de la page Patrimoine (calculs/possede.js, calculs/performance.js) : en comptant ce que tu as ajouté ou dépensé, donc ni un gain ni une perte. */
export function netDit(cle, E, maintenant = Date.now()) {
  if (!E.actifs.length) return "Tu n’as encore rien noté dans ton patrimoine."; const tout = `Tu possèdes ${eur(possede(E).net)} en tout.`; if (cle === "court") { const L = [["7j", "En 7 jours"], ["1j", "En un jour"]].map(([k, t]) => [totalDepuis(histoVrai(E, possede(E), { maintenant }), possede(E), k, maintenant), t]).filter(([r]) => r?.complet); return L.length ? `${L.map(([r, t]) => `${t}, ton total ${r.g === 0 ? "n’a pas bougé" : `a ${r.g > 0 ? "augmenté" : "baissé"} de ${eur(Math.abs(r.g))}`}, en comptant ce que tu as ajouté ou dépensé.`).join(" ")} ${tout}` : `${ABSENTS.jour} ${tout}`; }
  if (cle === "achat") { const g = periode(positions(E, { vue: "biens", cours: instantane() }), cle, maintenant).g; return g === null ? `Je n’ai pas les prix d’achat qu’il faut pour te dire ce que tes biens ont gagné. ${tout}` : `Depuis l’achat, tes biens ont ${g === 0 ? "gardé la même valeur" : `${g > 0 ? "gagné" : "perdu"} ${eur(Math.abs(g))}`}, sans compter ce que tu as ajouté ou retiré. ${tout}`; }
  const r = totalDepuis(histoVrai(E, possede(E), { maintenant }), possede(E), cle, maintenant); if (!r) return `Je n’ai pas de total noté assez ancien pour te le dire. ${tout}`;
  return `${r.complet ? DUREE.find((x) => x[0] === cle)[2] : `Depuis le ${enLettres(r.depuis)}`}, ton total ${r.g === 0 ? "n’a pas bougé" : `a ${r.g > 0 ? "augmenté" : "baissé"} de ${eur(Math.abs(r.g))}`}, en comptant ce que tu as ajouté ou dépensé. ${tout} Le gain de chaque placement est sur sa ligne, dans Patrimoine.`;
}

/* --- un crédit : ce qu'il reste, quand il finit, ce qu'il coûte encore --- */
const PRET = /\b(?:credits?|prets?|emprunts?)\b/, MAISON = /\b(?:maison|appart\w*|logement|immobilier|immo|studio|[tf][1-9]|baraque)\b/, SORTE = [["credit-immo", MAISON], ["credit-auto", /\b(?:voiture|auto|moto|caisse|bagnole)\b/], ["credit-etudiant", /\b(?:etudiant|etudes)\b/], ["credit-conso", /\b(?:conso\w*|perso\w*|travaux)\b/]], BANAL = mots("credit credits pret prets emprunt emprunts immobilier immo de du des la le les l d sur mon ma mes pour et en banque");
/** Le crédit que ces mots désignent : { L, precis }. L vide : ils parlent d'un crédit qui n'est pas noté. */
export function creditCite(s, E, element) {
  const D = E.actifs.filter((x) => dette(x) && mesurer(x).valeur > 0), M = mots(s), T = D.filter((x) => plat(`${x.nom} ${x.plateforme || ""}`).split(" ").some((w) => !BANAL.has(w) && M.has(w))); if (T.length) return { L: T, precis: true };
  const k = SORTE.find(([, r]) => r.test(s)); if (k) { const L = D.filter((x) => x.classe === k[0]), seul = /\b(?:studio|[tf][1-9])\b/.test(s); return { L: seul ? [] : L, precis: true }; }
  const vu = element?.type === "actif" && D.find((x) => x.id === element.id); return { L: vu ? [vu] : D, precis: !!vu };
}
const NON_CREDIT = /\b(?:si|simul\w*|changer?|renegoci\w*|racheter|rachat|anticip\w*|avance|avant|ce mois|mois ci|fin du mois|semaine|charges?|factures?|livrets?|placements?|locataires?|assurance|courses|avoir|obtenir|prendre|demander|nouveau)\b/;
function credit(s, E, element) {
  if (NON_CREDIT.test(s) || /\b\d{2,}\b/.test(s) || !E.actifs.some((x) => dette(x) && mesurer(x).valeur > 0)) return null; const vu = element?.type === "actif" && E.actifs.some((x) => x.id === element.id && dette(x)), pret = PRET.test(s), chez = pret || /\b(?:sur|pour|de|rembourser|payer) (?:la |le |ma |mon |notre |l )?(?:maison|appart\w*|logement|studio|[tf][1-9]|voiture|moto|bagnole)\b/.test(s), ici = vu && s.split(" ").length <= 8;
  const fin = /\b(?:quand|combien de temps|quelle date|quelle annee|quel mois|combien de mois|combien d annees)\b/.test(s) && (/\b(?:fini\w*|termin\w*|fin|bout|solde|rembourse\w*|libre|jusqu(?: a)? quand)\b/.test(s) || (/\bcombien\b/.test(s) && /\b(?:payer|paye|dure|encore|en ai)\b/.test(s))), interets = /\binterets?\b/.test(s) && (/\b(?:combien|cb|quels?|montant|total|cout\w*)\b/.test(s) || (vu && /^(?:et )/.test(s))) && !/\btaux\b/.test(s);
  const reste = /\b(?:combien|cb|quoi|quel)\b/.test(s) && /\b(?:reste|restent|dois|doit|devons)\b/.test(s) && /\b(?:payer|rembourser|devoir|regler|dois|doit|devons|credits?|prets?|emprunts?)\b/.test(s), sur = interets ? "interets" : fin ? "fin" : reste ? "tout" : null;
  if (!sur || !(chez || ici) || (sur !== "tout" && !pret && !vu && !MAISON.test(s) && !/\b(?:voiture|moto|bagnole)\b/.test(s)) || (interets && !vu && !/\b(?:mon|mes|ma|notre|nos|je|j|on|me)\b/.test(s))) return null;
  if (sur === "tout" && !pret && /\b(?:louer|loyer|travaux)\b/.test(s)) return null; const { L, precis } = creditCite(s, E, element); if (!L.length) return sur === "tout" || pret ? pasDeCredit(s, E) : null; if (sur === "tout" && !precis && L.length > 1) return null; // « mes crédits » : le total, actions.js le dit déjà
  return { actions: [{ nom: "lire", args: { quoi: "dette", sur, ...(L.length === 1 ? { id: L[0].id, nom: L[0].nom } : { ids: L.map((x) => x.id), nom: "crédit" }) } }] };
}
// « combien il me reste à rembourser sur le T2 ? », sans crédit à ce nom : elle le dit, au lieu de donner celui de la maison
function pasDeCredit(s, E) {
  const x = /\b(studio|[tf][1-9]|voiture|auto|moto|bagnole|maison|appart\w*|logement|travaux|etudes)\b/.exec(s), D = E.actifs.filter((y) => dette(y) && mesurer(y).valeur > 0); if (!x) return null; const q = /^[tf]\d$/.test(x[1]) ? x[1].toUpperCase() : x[1];
  return { reponse: { texte: `Je ne vois pas de crédit pour « ${q} » dans ton patrimoine. ${D.length > 1 ? "Tes crédits notés" : "Ton crédit noté"} : ${enListe(D.slice(0, 5).map((y) => `${y.nom}, ${eur(mesurer(y).valeur)}`))}.` } };
}
// « combien vaut ma voiture ? », quand seul son crédit est noté : ce qu'il reste à payer n'est pas ce qu'elle vaut
function vautSansBien(s, E) {
  const x = /^(?:(?:et|alors|dis|pepite) )*(?:(?:combien|cb) (?:vaut|valent)|quelle est la valeur (?:de|d)|(?:combien|cb) ca vaut) (?:actuellement |aujourd hui )?(?:mon |ma |notre |la |le |l )?(maison|appart\w*|studio|logement|[tf][1-9]|voiture|moto|bateau|camping car)(?: (?:maintenant|aujourd hui|actuellement|stp|svp))*$/.exec(s); if (!x) return null; const mot = (y) => plat(y.nom).split(" ").includes(x[1]), L = E.actifs.filter(mot), B = L.filter((y) => !dette(y)); if (B.length === 1 && L.length > 1) return { actions: [{ nom: "lire", args: { quoi: "patrimoine", id: B[0].id, nom: B[0].nom } }] };
  if (!L.length || !L.every(dette) || E.actifs.some((y) => !dette(y) && (/^(?:maison|appart|logement)/.test(x[1]) ? y.classe === "residence" : y.classe === "voiture" && x[1] === "voiture"))) return null; const q = /^[tf]\d$/.test(x[1]) ? x[1].toUpperCase() : x[1];
  return { reponse: { texte: `Je n’ai pas la valeur de « ${q} », seulement son crédit : ${L.map((y) => `${y.nom}, ${eur(mesurer(y).valeur)}`).join(", ")}. Dis-moi ce que ça vaut, par exemple « ${/^(?:maison|voiture|moto)$/.test(q) ? "ma" : "mon"} ${q} vaut ${/^(?:voiture|moto|bateau|camping)/.test(x[1]) ? "9 000" : "200 000"} € ».` } };
}
/** « et les intérêts ? », juste après un crédit : les siens, pas la définition. */
export function sesInterets(dit, E, { element = null } = {}) {
  const x = element?.type === "actif" && E.actifs.find((y) => y.id === element.id && dette(y)); return x && /^(?:et |alors |combien d |cb d )*(?:pour )?(?:les |des |mes |ses )?interets?(?: c est combien| combien| alors)?$/.test(plat(dit)) ? { texte: creditDit([x], "interets") } : null;
}
/** La réponse d'un crédit, avec les mêmes calculs que sa fiche (calculs/fiche.js). */
export function creditDit(L, sur, jour = new Date()) {
  const plus = creditPlus(L, sur); if (plus) return plus;
  const un = (x) => {
    const du = mesurer(x).valeur, f = finCredit(du, x.mensualite, tauxDe(x.taux, x), jour), D = finDite({ ...x, valeur: du }, jour), nom = `« ${x.nom} »`, fin = D.quand, le = D.annee ? `en ${fin}, la dernière année que tu m’as donnée` : `vers ${fin}, encore ${pluriel(D.mois, "mensualité")} si rien ne change`, manque = !x.mensualite;
    const quand = D.jamais ? "À ce rythme, ta mensualité ne couvre pas les intérêts : le reste ne baisse pas. Vérifie les montants sur sa fiche." : fin ? `Il finit ${le}.` : `Pour la date de fin, ajoute ${D.manque} sur sa fiche.`;
    if (sur !== "interets") return sur === "fin" && fin ? `${nom} finit ${le}. Il te reste ${eur(du)} à rembourser.` : `Il te reste ${eur(du)} à rembourser sur ${nom}. ${quand}`;
    if (D.jamais) return `${nom} : ${quand}`; const p = partCapital(du, x.mensualite, tauxDe(x.taux, x)); if (tauxDe(x.taux, x) === 0) return `${nom} est noté sans intérêts : il te reste ${eur(du)} à rendre, et rien de plus.`; if (f.interets === null || !p) return `${nom} : je ne peux pas compter les intérêts, il me manque ${tauxDe(x.taux, x) !== null ? "la mensualité" : manque ? "le taux et la mensualité" : "le taux"}. Ajoute ça sur sa fiche.`;
    return `${nom} : environ ${rond(f.interets)} d’intérêts encore à payer, d’ici ${f.fin.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}. Sur ta mensualité de ${eur(x.mensualite)}, environ ${eur(p.interets)} sont des intérêts ce mois-ci. C’est une estimation, sans l’assurance.`;
  };
  return L.slice(0, 5).map(un).join("\n");
}

/* --- « combien j'ai en tout ? » --- */
const TOUT = mots(`${POLIS} combien cb j ai je on a est ce que d argent de sous thunes thune ble en tout au total totale possede possedes me moi maintenant aujourd hui la vraiment euros y t il additionne tous comptes confondus et`);
function enTout(s, E) {
  if (!/\b(?:combien|cb)\b/.test(s) || !/\b(?:en tout|au total)\b/.test(s) || !/\b(?:ai|a|possede)\b/.test(s) || !dans(s, TOUT)) return null; const m = E.mois[E.courant], K = (m?.comptes || []).filter((c) => c.solde !== null && c.solde !== undefined), riche = parcours() === "patrimoine" && E.actifs.length;
  if (!riche) return m?.comptes.length ? { actions: [{ nom: "lire", args: { quoi: "soldes" } }] } : null; const J = duJour(m, K), y = possede(E), P = `tu possèdes ${eur(y.net)}${y.dette ? ` : ${eur(y.brut)} de biens et de comptes, moins ${eur(y.dette)} de crédits` : ""}`;
  return { reponse: { texte: K.length ? `Sur ${K.length > 1 ? `tes ${K.length} comptes` : "ton compte"}, d’après ${J.bouge ? "ce qui est noté" : K.length > 1 ? "tes derniers soldes" : "ton dernier solde"} : ${eur(somme(K, (c) => J.V[c.id]))}. En tout, ${P}.` : `${P[0].toUpperCase()}${P.slice(1)}. Tes comptes du mois n’ont pas encore de solde.` } };
}

/* --- « et les loyers ? » : ceux qu'elle touche, s'ils sont dans ses revenus --- */
const LOYER = mots(`${POLIS} les mes le mon du de la des loyers loyer sont est ce que qu ils il ont ont ils ete a t arrive arrives arrivee tombe tombes passe passes recu recus paye payes verse verses encaisse encaisses deja bien ou en quand toujours pas encore j ai je on c bon la touche touches attendus prevus viennent vont arriver tomber`);
export function loyers(dit, E) {
  const s = plat(dit), m = E.mois?.[E.courant]; if (!m || !/\bloyers?\b/.test(s) || /\d/.test(s)) return null; const L = m.revenus.filter((x) => /\bloyers?\b|\blocataires?\b/.test(nu(x.nom)) && x.montant > 0), N = new Set(L.flatMap((x) => plat(x.nom).split(" "))), paye = m.charges.filter((x) => /\bloyer\b/.test(nu(x.nom)) && x.montant > 0);
  if (paye.length === 1 && /^(?:et|alors|sinon) (?:le |mon )?loyer$/.test(s)) { const x = paye[0], la = estPassee(x); return { texte: `${x.nom} : ${eur(x.montant)}. ${la ? "C’est noté comme payé." : `Pas encore noté comme payé${x.jour ? `, prévu le ${x.jour === 1 ? "1er" : x.jour}` : ""}.`}` }; } // « et le loyer ? » : celui qu'elle paie
  if (!L.length) return null;
  const Q = s.replace(/\b(?:studio|appart\w*|maison|[tf][1-9])\b/g, (w) => (N.has(w) ? "" : w)).replace(/\s+/g, " ").trim(), demande = /\?/.test(dit) || /^(?:et|alors|sinon) (?:les |mes |le |mon )?loyers?\b/.test(s); if (!demande || !dans(Q, LOYER)) return null;
  if (!/\bloyers\b/.test(s) && m.charges.some((x) => /\bloyer\b/.test(nu(x.nom))) && !L.some((x) => plat(x.nom).split(" ").some((w) => w !== "loyer" && w.length > 1 && s.split(" ").includes(w)))) return null; // « et le loyer ? » : celui qu'elle paie
  const nomme = L.filter((x) => plat(x.nom).split(" ").some((w) => !/^(?:loyers?|du|de|la|le|des|l|d)$/.test(w) && ` ${s} `.includes(` ${w} `))), V = nomme.length ? nomme : L, la = V.filter(estPassee), pas = V.filter((x) => !la.includes(x)), jour = (j) => (j ? ` (attendu le ${j === 1 ? "1er" : j})` : ""), dite = (x) => `${x.nom} ${eur(x.montant)}`;
  if (!pas.length) return { texte: `Oui, ${V.length > 1 ? "ils sont notés comme arrivés" : "il est noté comme arrivé"} : ${enListe(la.map(dite))}.` };
  return { texte: `${la.length ? `${enListe(la.map(dite))} : c’est arrivé. ` : ""}${pas.length > 1 ? "Pas encore notés comme arrivés" : "Pas encore noté comme arrivé"} : ${enListe(pas.map((x) => `${dite(x)}${jour(x.jour)}`))}. ${pas.length > 1 ? "Quand l’un d’eux arrive" : "Quand il arrive"}, dis-moi « ${pas[0].nom.toLowerCase().replace(/\bt(?=\d)/, "T")} arrivé » : je le note.` };
}

// « le loyer du studio est à 500 » : la ligne du loyer, jamais la valeur du studio
const LOYER_A = /^(?:(?:et|alors|bon|puis|maintenant) )*(?:(?:mets?|passe|change|augmente|monte|baisse) )?(?:mon |le |son )?loyer (?:du |de la |de l |de |des |d )?((?:[a-z0-9]+ ){1,4}?)(?:(?:est |passe |c est |monte |augmente |descend |maintenant )*(?:a |de )?)xm(\d+)x(?: (?:euros?|maintenant|par mois|desormais))*$/;
function loyerA(dit, E) {
  const m = E.mois[E.courant]; if (!m || /\?/.test(dit) || !/\bloyer\b/i.test(dit)) return null; const { t, rep } = jetons(dit), x = LOYER_A.exec(plat(t.s)); if (!x) return null; const W = x[1].trim().split(" "), L = m.revenus.filter((y) => /\bloyer\b/.test(nu(y.nom)) && W.every((w) => plat(y.nom).split(" ").includes(w)));
  return L.length === 1 ? { actions: [{ nom: "ligne-mettre", args: { id: L[0].id, nom: L[0].nom, liste: "revenus", montant: rep[+x[2]].centimes } }] } : null;
}

/* --- « total énergies est à 54,20 et LVMH à 552 », « change le prix de LVMH à 550,30 » : le prix d'un titre qu'elle a déjà --- */
const ORDRE = "(?:(?:tu peux |peux tu |il faut )?(?:mets?|mettre|remets?|passe|change|changer|corrige|modifie|actualise|note|mise)(?: moi)?(?: a jour)? )", COURS = "(?:(?:le |la |l )?(?:nouveau |dernier )?(?:prix|cours|valeur|cote|cotation) (?:actuel(?:le)? )?(?:de l action |de la part |d une action |d une part |de |du |des |d )?)", PRIXDE = new RegExp(`^(?:(?:et|alors|bon|puis|aujourd hui|maintenant|ce matin|ce soir|pepite) )*(${ORDRE}?)(${COURS}?)(?:(?:l |mon |ma |mes |les |le |la )?(?:action |titre |part )?(?:de |d )?)?(.+?) (?:(?:est |sont |c est |vient de passer |passe |cote |vaut |valent |monte |descend |a |en )*?(?:maintenant |desormais |aujourd hui )?(?:a |vaut |cote |valent |egal )?)xm(\\d+)x((?: (?:euros?|maintenant|aujourd hui|la part|l action|chacune?|l unite|l une?|piece|ce soir|ce matin|desormais|actuellement|a la cloture|en ce moment|stp|merci))*)$`);
const RACONTE = /\b(?:achete\w*|achat|vend\w*|vente|revend\w*|si|quand|alerte\w*|previens|objectif|cible|dividende\w*|verse\w*|frais|recu|gagne\w*|perdu\w*|etait|valait|hier|avait|avais|payes?|payee|paye|coute|moyen|revient|faut il|dois|pourquoi|combien|comment)\b/;
function prix(dit, E) {
  if (/\?/.test(dit) || !/\d/.test(dit)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), s0 = plat(t.s); if (RACONTE.test(s0) || !/xm\d+x/.test(s0) || /x[ntjdo]\d+x/.test(s0)) return null;
  const S = s0.split(/ (?:et|puis|ainsi que) (?=.*xm\d)|(?<=xm\d+x) (?=[a-z]+ .*xm\d)/).map((x) => x.trim()).filter(Boolean), A = []; let ordre = false;
  for (const x of S) {
    const m = PRIXDE.exec(x); if (!m) return null; const verbe = /(?: |^)(?:est|sont|cote|vaut|valent|passe|monte|descend|a|egal) (?:maintenant |desormais |aujourd hui )?(?:a )?xm\d+x|(?:maintenant|aujourd hui|desormais|actuellement|en ce moment)$/.test(x); ordre ||= !!(m[1] || m[2]); if (!verbe && !ordre) return null;
    const C = citer(m[3], E), L = C.L.filter((y) => aParts(y) && !dette(y) && mesurer(y).q > 0); if (!C.forts.length || C.reste || C.porte || L.length !== 1 || C.L.length !== 1 || m[3].split(" ").length > C.forts.length + 3) return null; if (!m[3].split(" ").every((w) => /^(?:l|le|la|de|du|d|mon|ma|mes|etf|action|actions|titre|fonds|energies?)$/.test(w) || C.forts.some((f) => f.includes(w) || nu(f) === w))) return null;
    A.push({ nom: "actif-mettre", args: { id: L[0].id, nom: L[0].nom, montant: rep[+m[4]].centimes, ...(/\b(?:prix|cours|cote|cotation)\b/.test(m[2]) || /\b(?:la part|l action|chacune?|l unite|l une?|piece)\b/.test(m[5]) ? { unite: true } : {}) } });
  }
  return A.length && new Set(A.map((x) => x.args.id)).size === A.length ? { actions: A } : null;
}

/* --- « mets le compte locatif à 1500 » : un compte du mois, même si un logement porte le même mot --- */
function compte(dit, E) {
  const m = E.mois[E.courant]; if (!m || /\?/.test(dit) || !/\bcompte\b/i.test(dit) || /(?<!\p{L})(?:titres?|si|d[ée]couvert|rouge|moins)(?!\p{L})|-\s*\d/iu.test(dit)) return null; const { t, rep } = jetons(dit), x = /^(?:(?:et|alors|bon|puis) )*(?:(?:mets?|remets?|passe|change|corrige|actualise|note) )?(?:a jour )?(?:(?:le solde (?:de |du )?|il y a |j ai )?)(?:(?:le |mon |notre |sur |ce )*)compte (?!courant|joint|commun|cheques?|bancaire|perso|epargne|principal)([a-z][a-z ]*?) (?:(?:est |c est |passe |maintenant )*(?:a |de )?)xm(\d+)x(?: (?:euros?|maintenant|aujourd hui))*$/.exec(plat(t.s)); if (!x) return null;
  const K = trouverComptes(x[1], m, E); return K.length === 1 && citer(x[1], E).L.length ? { actions: [{ nom: "solde", args: { compte: K[0].id, montant: rep[+x[2]].centimes } }] } : null;
}

/* --- « mon studio vaut 95000 », « mon T2 vaut 148000 » : un logement, jamais le crédit qui porte le même mot --- */
const SORTES = "(?:petite? |grande? |vieille |vieux )?(studio|[tf][1-9]|duplex|triplex|loft|appart|appartement|maison|pavillon|villa|chalet|immeuble|parking|place de parking|garage|box|cave|terrain|terres?|champs?|prairie|foret|vignes?|local commercial|local)((?: [a-z]+){0,5}?)", VAUT = new RegExp(`^(?:(?:et|alors|bon|donc|puis|aujourd hui|maintenant|aussi) )*(?:(?:j ai|on a|je possede|ajoute|rajoute) (?:aussi )?(?=une? |mon |ma |notre ))?(mon|ma|notre|le|la|l|une?) ${SORTES} (?:(?:il |elle |ca |qui )?(?:vaut|est estimee? a|est evaluee? a|a ete estimee? a|a ete evaluee? a|est a|est maintenant a))(?: (?:maintenant|environ|a peu pres|aujourd hui|autour de))* xm(\\d+)x(?: (?:euros?|maintenant|aujourd hui|environ|a peu pres))*$`);
const DIRECT = [[/^(?:parking|place de parking|garage|box|cave)$/, "parking"], [/^(?:terrain|terres?|champs?|prairie)$/, "terrain"], [/^(?:foret|vignes?)$/, "foret"], [/^local/, "commerce"]], VACANCES = /\b(?:campagne|vacances|secondaire|mer|montagne|week end)\b/, LOUE = /\b(?:loue|louee|locatif|location)\b/;
const PAYE = / (?:(?:que |et |mais )?(?:je l |j |on l |on )?(?:ai |a |avais |avait )?(?:achete|paye)e?s?)(?: (?:a|pour))? x[mn](\d+)x(?: euros?)?/, RAPPORTE = / (?:(?:et |que )?(?:(?:je |on )(?:le |la |l )?)?(?:louee?s?|loyer(?: de)?)) (?:a )?x[mn](\d+)x(?: euros?)?(?: (?:par|chaque|le) mois| tous les mois| mensuels?)?(?= |$)/;
/** Le prix d'achat et le loyer dits au passage : { s: la phrase sans eux, cout, loyer }. */
function aPart(s, rep) { let cout = null, loyer = null; const c = (n) => rep[+n].centimes ?? Math.round(rep[+n].valeur * 100), q = s.replace(RAPPORTE, (_, n) => { loyer = c(n); return " "; }).replace(PAYE, (_, n) => { cout = c(n); return " "; }).replace(/ +/g, " ").replace(/(?: (?:et|mais|qui|elle|il))+$/, "").trim(); return { s: q, cout, loyer }; }
function bienVaut(dit, E) {
  if (/\?/.test(dit)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), lu = aPart(plat(t.s), rep), x = VAUT.exec(lu.s); if (!x) return null; const plus = { ...(lu.cout > 0 ? { cout: lu.cout } : {}), ...(lu.loyer > 0 ? { loyer: lu.loyer } : {}) }, montant = rep[+x[4]].centimes, quoi = x[2], suite = x[3].trim(), mot = quoi.replace(/^appart$/, "appartement"), dites = suite.split(" ").filter((w) => w.length > 2 && !/^(?:des|dans|une|les|pour|avec|qui|que|est)$/.test(w)); if (/\b(?:de ma|de mon|de mes|a ma|a mon|parents?|voisine?s?|dont)\b/.test(suite)) return null;
  const B = E.actifs.filter((y) => classeDe(y).groupe === "immobilier" && !dette(y)), M = (y) => plat(y.nom).split(" "), sorte = (y) => M(y).some((w) => w === quoi || w === mot || (mot === "appartement" && w === "appart")), noms = dites.length ? B.filter((y) => dites.every((w) => M(y).includes(w))) : [], L = noms.length ? noms : dites.length ? [] : B.filter(sorte);
  const mettre = (y) => ({ nom: "actif-mettre", args: { id: y.id, nom: y.nom, montant } }), ecrit = String(dit).split(/[^\p{L}\p{M}\d]+/u), beau = propre(`${/^[tf]\d$/.test(mot) ? mot.toUpperCase() : mot}${suite ? ` ${suite.split(" ").map((w, k, W) => { const y = ecrit.find((z) => nu(z) === w) || w; return W[k - 1] === "a" && !/^(?:la|le|l|louer|vendre|cote)$/.test(w) ? propre(y) : y; }).join(" ")}` : ""}`), neuf = (classe) => ({ nom: "actif-mettre", args: { nom: beau, classe, nouveau: true, montant, ...plus } }), eux = (V) => V.slice(0, 5).map((y) => ({ texte: `${y.nom}, ${rond(mesurer(y).valeur)}`, actions: [mettre(y)] }));
  const sorti = DIRECT.find(([r]) => r.test(quoi))?.[1]; if (/^une?$/.test(x[1]) && L.length) return { question: { texte: `Tu as déjà ${enListe(L.slice(0, 3).map((y) => `« ${y.nom} »`))}. ${L.length > 1 ? "C’est lequel" : "C’est le même"} ?`, choix: [...eux(L), ...(sorti ? [{ texte: "Un nouveau bien", actions: [neuf(sorti)] }] : [{ texte: "Un autre, que je loue", actions: [neuf("locatif")] }, { texte: "Un autre, en résidence secondaire", actions: [neuf("secondaire")] }])] } }; // « j'ai un studio qui vaut 90000 » : le même, ou un deuxième
  if (L.length === 1) return { actions: [mettre(L[0])] }; if (L.length > 1) return { question: { texte: `Tu as plusieurs logements qui y ressemblent. ${beau}, c’est lequel ?`, choix: eux(L) } };
  const d = DIRECT.find(([r]) => r.test(quoi)); if (d) { const V = B.filter((y) => y.classe === d[1]); return !V.length ? { actions: [neuf(d[1])] } : { question: { texte: `« ${beau} », c’est lequel ?`, choix: [...eux(V), { texte: "Un nouveau bien", actions: [neuf(d[1])] }] } }; }
  if (VACANCES.test(suite) || LOUE.test(suite) || plus.loyer) { const k = plus.loyer || LOUE.test(suite) ? "locatif" : "secondaire", V = B.filter((y) => y.classe === k); return !V.length ? { actions: [neuf(k)] } : { question: { texte: `« ${beau} », c’est lequel ?`, choix: [...eux(V), { texte: "Un nouveau bien", actions: [neuf(k)] }] } }; }
  const chez = B.filter((y) => y.classe === "residence"), simple = !dites.length && /^(?:maison|appartement)$/.test(mot); if (simple && !plus.cout && (!chez.length || !chez.some((y) => /\b(?:maison|appart\w*|studio|[tf][1-9])\b/.test(plat(y.nom))))) return null; // « ma maison » : là où elle habite, actions.js le sait
  return { question: { texte: `« ${beau} », c’est quoi pour toi ?`, choix: [...(simple ? eux(chez) : []), { texte: "Un logement que je loue", actions: [neuf("locatif")] }, { texte: "Une résidence secondaire", actions: [neuf("secondaire")] }, ...(chez.length ? [] : [{ texte: "J’y habite", actions: [neuf("residence")] }])] } };
}

// « j'ai une voiture achetée 9000, elle vaut 7000 » : ce qu'elle vaut, et ce qu'elle a coûté. Jamais l'un pour l'autre.
const ACHETEE = /^(?:(?:et|alors|bon|donc|aussi) )*(?:j ai|on a|je possede) (?:aussi |deja )?(?:une? |mon |ma )?([a-z][a-z ]{1,28}?) (?:que j ai |qu on a )?(?:achetee?|payee?) (?:a )?xm(\d+)x(?: euros?)?((?: (?!vaut\b)[a-z0-9]+){0,8}?)(?: (?:qui|elle|il|ca|et|mais|maintenant|aujourd hui))* vaut(?: (?:maintenant|aujourd hui|environ|encore|a peu pres))* xm(\d+)x(?: (?:euros?|maintenant|aujourd hui|environ))*$/;
const VAUTAUSSI = /^((?:(?:et|alors|bon|donc|aussi) )*(?:j ai|on a|je possede) (?:aussi |deja )?(?:une? |mon |ma )?[a-z][a-z ]{1,28}?) (?:(?:qui|elle|il) )?vaut (xm\d+x)(?: euros?)? ((?:que j ai |qu on a )?(?:achete|paye)e?s?) (?:(?:a|pour) )?(xm\d+x)(?: euros?)?((?: [a-z0-9]+){0,4})$/; // « qui vaut 7000, achetée 12000 » : dans l'autre sens
function bienAchete(dit, E) {
  if (/\?/.test(dit)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), x = ACHETEE.exec(plat(t.s).replace(VAUTAUSSI, "$1 $3 $4$5 vaut $2")), b = x && bien(x[1]), c = b && CLASSES.find((y) => y.id === b.classe); if (!c || ["bourse", "crypto", "dettes"].includes(c.groupe) || c.dette || nommes(x[1].split(" ")).length || E.actifs.some((y) => y.classe === c.id)) return null;
  const j = quand({ b: x[3], s: x[3] }, { R: rep, E, maintenant: new Date(), precisions: (y) => precisions(y, rep, E, new Date()) }).date; return { actions: [{ nom: "actif-mettre", args: { nom: propre(x[1]), classe: c.id, montant: rep[+x[4]].centimes, cout: rep[+x[2]].centimes, ...(j ? { depuis: j } : {}) } }] };
}

/* --- « il me reste 87500 à rembourser sur le T2 » : le crédit qui porte ce nom, ou un nouveau --- */
const RESTE_DU = /^(?:(?:et|alors|bon|donc|puis) )*(?:il (?:me |nous )?reste|je dois encore|on doit encore|reste)(?: encore)? xm(\d+)x (?:euros? )?(?:a (?:rembourser|payer|devoir) )?(?:a la banque )?(?:sur|pour|de) (?:le |la |l |mon |ma |notre )?(?:(?:credit|pret|emprunt) (?:de la |de l |du |de |pour la |pour le )?)?((?:[a-z0-9]+ ?){1,4})$/;
// « il me reste 3000 à rembourser à ma mère » : un prêt à elle, pas celui de la banque
function aQuelquun(dit, s, rep, E) {
  const x = /^(?:(?:et|alors|bon|donc|puis) )*(?:il (?:me |nous )?reste|je dois encore|on doit encore|reste)(?: encore)? xm(\d+)x (?:euros? )?a (?:rembourser|rendre) (?:a |au |aux )(?!la banque|l etat)((?:ma |mon |mes |la |le |l )?(?:[a-z]+ ?){1,3})$/.exec(s), D = E.actifs.filter(dette); if (!x || !D.length) return null;
  const V = nu(dit).split(/[^a-z0-9]+/), G = String(dit).split(/[^\p{L}\p{M}\d]+/u), qui = x[2].trim().split(" ").map((w) => G[V.indexOf(w)] || w).join(" "), montant = rep[+x[1]].centimes, W = plat(x[2]).split(" ").filter((w) => !BANAL.has(w) && w.length > 1), T = D.filter((y) => W.length && W.every((w) => plat(y.nom).split(" ").includes(w))), mettre = (y) => ({ nom: "actif-mettre", args: { id: y.id, nom: y.nom, montant } }); if (T.length === 1) return { actions: [mettre(T[0])] };
  return { question: { texte: `Le prêt de ${qui}, c’est lequel ?`, choix: [...D.slice(0, 5).map((y) => ({ texte: `${y.nom}, ${eur(mesurer(y).valeur)}`, actions: [mettre(y)] })), { texte: "Un nouveau crédit", actions: [{ nom: "actif-mettre", args: { nom: `Prêt de ${qui}`, classe: "credit-conso", nouveau: true, montant } }] }] } };
}
// « il leur reste 87500 à rembourser », « il reste 87500 à rembourser à mon frère sur son T2 » : le crédit d'un autre
const AUTRUI = [/^(?:(?:et|alors|bon|donc|puis) )*il (lui|leur) reste (?:encore )?xm\d+x (?:euros? )?a (?:rembourser|payer|rendre)\b/, /^(?:(?:et|alors|bon|donc|puis) )*(?:il )?reste (?:encore )?xm\d+x (?:euros? )?a (?:rembourser|payer) (?:a|pour) (?:mon|ma|mes) [a-z]+ (?:sur|pour) (?:son|sa|ses|(leurs?)) /];
const dAutrui = (s) => { const x = AUTRUI[0].exec(s) || AUTRUI[1].exec(s); return x && { reponse: { texte: `Je ne note rien : c’est ${/^leur/.test(x[1] || "") ? "leur" : "son"} crédit, pas le tien.` } }; };
function resteDu(dit, E) {
  if (/\?/.test(dit)) return null; const { t, rep } = jetons(dit, E.actifs.map((x) => x.nom)), s = plat(t.s), x = RESTE_DU.exec(s), autre = dAutrui(s); if (autre) return autre; if (!x) return aQuelquun(dit, s, rep, E); if ( !/\b(?:rembourser|payer|devoir|dois|doit|credit|pret|emprunt)\b/.test(s)) return null; const quoi = x[2].trim(), montant = rep[+x[1]].centimes, D = E.actifs.filter(dette); if (!D.length || (montant < 100000 && !PRET.test(s)) || /\b(?:livret|compte|pea|mois|courses|budget|loyers?|charges?|factures?|impots?|taxes?|foncier\w*|assurances?|mutuelle|electricite|gaz|cantine|creche|vacances)\b/.test(quoi)) return null;
  const W = quoi.split(" ").filter((w) => w.length > 1 && !BANAL.has(w)), T = W.length ? D.filter((y) => W.every((w) => plat(y.nom).split(" ").includes(w))) : [], mettre = (y) => ({ nom: "actif-mettre", args: { id: y.id, nom: y.nom, montant } }); if (T.length === 1) return { actions: [mettre(T[0])] }; if (!W.length) return null;
  const k = SORTE.find(([, r]) => r.test(quoi))?.[0] || "credit-conso", F = D.filter((y) => y.classe === k), nus = F.filter((y) => plat(y.nom).split(" ").every((w) => BANAL.has(w) || /^(?:auto|conso|etudiant)$/.test(w))), large = /^(?:maison|appart\w*|logement|voiture|auto|travaux|etudes)$/.test(quoi); if (large && nus.length === 1 && F.length === 1) return { actions: [mettre(nus[0])] };
  const nom = `Crédit ${/^[tf]\d$/.test(quoi) ? quoi.toUpperCase() : quoi}`; return { question: { texte: `Sur « ${/^[tf]\d$/.test(quoi) ? quoi.toUpperCase() : quoi} », c’est quel crédit ?`, choix: [...(T.length ? T : D).slice(0, 5).map((y) => ({ texte: `${y.nom}, ${eur(mesurer(y).valeur)}`, actions: [mettre(y)] })), { texte: "Un nouveau crédit", actions: [{ nom: "actif-mettre", args: { nom, classe: CLASSES.some((c) => c.id === k) ? k : "credit-conso", nouveau: true, montant } }] }] } };
}

export function avoirs(dit, E, { element = null, lire = null } = {}) {
  const s = plat(dit); if (!s || s.length > 160) return null; const tout = enTout(s, E); if (tout) return tout; if (parcours() !== "patrimoine") return null;
  return porte(s, E, lire) || porteA(dit, E) || impotPorte(s, E) || impotVente(dit, s, E) || parts(dit, s, E) || net(s) || vautSansBien(s, E) || credit(s, E, element) || resteDu(dit, E) || compte(dit, E) || loyerA(dit, E) || bienVaut(dit, E) || bienAchete(dit, E) || prix(dit, E);
}

const net160 = (t) => String(t ?? "").replace(/[\u00a0\u202f]/g, " ");
/* --- « C'est quoi pour toi ? » « je le loue » ; « C'est quel crédit ? » « un nouveau » : la réponse avec ses mots --- */
const SENS = [[/^Un logement que je loue$/, /\b(?:loue|louee?s?|louer|locatif|location|locataires?)\b/], [/^Une résidence secondaire$/, /\b(?:secondaire|vacances|week end|campagne|residence de vacances)\b/], [/^J’y habite$/, /\b(?:habite|principale|chez moi|chez nous|(?:je|on) (?:y )?vi[st]|j y vis|on y vit)\b/], [/^Un nouveau crédit$/, /^(?:(?:non|c est|alors|euh|ben) )*(?:un )?(?:nouveau|autre|nouvel|deuxieme|second)(?: credit| pret)?$/]];
export function quelBien(q, phrase) {
  const s = plat(phrase); if (!/^(?:« .+ », c’est quoi pour toi|Sur « .+ », c’est quel crédit) \?$/.test(net160(q.texte)) || /[?\d]/.test(phrase) || s.split(" ").length > 9 || /\b(?:pas|plus|jamais|ni|ou)\b/.test(s)) return null;
  const C = q.choix.filter((c) => SENS.some(([t, r]) => t.test(net160(c.texte)) && r.test(s))), dits = s.split(" ").filter((w) => !/^(?:c|est|le|la|l|les|de|du|d|sur|celui|celle|mon|ma|euh|non|oui)$/.test(w));
  const N = C.length || !dits.length ? C : q.choix.filter((c) => { const M = plat(net160(c.texte).split(",")[0]).split(" "); return dits.every((w) => M.includes(w)); }); return N.length === 1 && N[0].suite?.length ? { actions: N[0].suite } : null;
}
