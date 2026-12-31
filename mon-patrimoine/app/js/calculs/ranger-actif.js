// Ranger son patrimoine à la main : dans quel portefeuille, et quel type. Module pur : rien n'est affiché ici.
//
// aRanger(a) : cette ligne n'a pas encore sa place. places(c) : les portefeuilles qui peuvent loger ce type. typesPour(enveloppe, a) : les types qu'un portefeuille peut contenir.
// deplacer(E, id, { classe, genre, enveloppe, plateforme, qui }) : l'actif change de place, son histoire (mouvements, valeur, lien) reste. Ses versements du DCA le suivent.
// arbre(E, positions) : famille, portefeuille, lignes. creer / portefeuillesVides : un portefeuille annoncé, encore sans ligne.
// demander / lire / proposer : la même chose, demandée à une IA.
import { CLASSES, ENVELOPPES, GROUPES } from "../contenu/classes.js";
import { aParts, classeDe, clePortefeuille, enveloppeDe, familleDe, relirePortefeuilles, suivreContrat } from "./mouvements.js";
import { devinerClasse } from "./rapprocher.js";
import { nomPlateforme } from "./lecture/contrat.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s, n = 60) => String(s ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e|]/g, " ").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const PAR_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c])), envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "";
// Où une ligne peut se loger. Un logement, un objet, un livret : nulle part ailleurs que dans sa famille.
const PAR_CLASSE = { "obligations-non-cotees": ["autre", "cto", "crowdfunding"], derives: ["cto", "autre"], obligations: ["cto", "assurance-vie", "per", "autre"], monetaire: ["cto", "assurance-vie", "per", "autre"], pea: ["pea"], "pea-pme": ["pea"], cto: ["cto"], "assurance-vie": ["assurance-vie"], capitalisation: ["assurance-vie"], "assurance-vie-lux": ["assurance-vie"], pel: [], "private-equity": ["private-equity", "cto", "assurance-vie", "per", "pea", "autre"], fonds: ["pea", "cto", "assurance-vie", "per", "private-equity", "autre"], scpi: ["scpi", "assurance-vie", "per", "autre"], opci: ["scpi", "assurance-vie", "per", "autre"], fractionne: ["crowdfunding", "autre"], crowdequity: ["crowdfunding", "pea", "cto", "private-equity", "autre"], "parts-societe": ["pea", "cto", "autre"], "compte-courant-associe": [], "stock-options": [], "pret-proche": [], per: ["per"] };
const PAR_GROUPE = { bourse: ["pea", "cto", "assurance-vie", "per", "autre"], assurance: ["assurance-vie", "per", "autre"], crypto: ["crypto", "autre"], metaux: ["metaux", "cto", "autre"], projets: ["crowdfunding", "autre"] };
export const places = (c) => PAR_CLASSE[c.id] || PAR_GROUPE[c.groupe] || [];
// Là où ce type va de lui-même quand rien n'est dit : une crypto dans un compte crypto, un prêt dans le crowdfunding. Un ETF, lui, peut être n'importe où.
const naturelle = (P) => (P.length === 1 || ["crowdfunding", "crypto", "metaux", "scpi"].includes(P[0]) ? P[0] : null);
/** Les classes qu'une ligne peut prendre : une ligne comptée en parts n'est pas un contrat entier, et rien ne devient une dette. */
export const classesPour = (a) => CLASSES.filter((c) => !c.dette && !(c.contrat && a && aParts(a)));
export const typesPour = (e, a) => classesPour(a).filter((c) => places(c).includes(e));
export const typesDe = (g, a) => classesPour(a).filter((c) => c.groupe === g);
// Un type nommé par la personne prend les règles d'une classe ordinaire de sa famille.
const BASE = { disponible: "livret-bancaire", assurance: "unites-de-compte", bourse: "fonds", metaux: "platine", projets: "crowdlending", immobilier: "fractionne", retraite: "prefon", crypto: "altcoin", objets: "autre" };
const BASE_ENV = { pea: "fonds", cto: "fonds", "assurance-vie": "unites-de-compte", per: "unites-de-compte", crypto: "altcoin", crowdfunding: "crowdlending", scpi: "scpi", metaux: "platine", "private-equity": "private-equity", autre: "fonds" };
/** La classe derrière un type libre, d'après sa famille ou le portefeuille où il va. */
export const classeLibre = ({ groupe = null, enveloppe = null, a = null }) => { const id = (enveloppe && BASE_ENV[enveloppe]) || BASE[groupe] || "autre"; return a && aParts(a) && PAR_ID[id].contrat ? "fonds" : id; };
/** Un nom écrit à la main qui est déjà un type connu. */
export const classeDitePar = (nom, C = CLASSES) => { const n = plat(nom); return !n ? null : C.find((c) => plat(c.nom) === n || plat(c.nom.replace(/\(.*$/, "")) === n || plat(/\(([^)]*)\)/.exec(c.nom)?.[1]) === n || c.id.replace(/-/g, " ") === n) || null; };

/** Vrai tant que la ligne n'a pas vraiment sa place : ni type, ni portefeuille. « C'est bien sa place » (a.range) met fin à la question. */
export const aRanger = (a) => { const c = classeDe(a); return !c.dette && !a.range && ((a.classe === "autre" || !PAR_ID[a.classe]) ? !a.genre : !a.enveloppe && places(c).length > 0 && enveloppeDe(a) === "autre"); };
/** Ce que son nom laisse deviner, ou null. */
export const deviner = (a, C) => { const id = devinerClasse({ nom: a.nom, isin: a.ref?.type === "isin" ? a.ref.code : a.isin, symbole: a.symbole, quantite: a.quantite }, a.enveloppe); return id && id !== "autre" && C.some((c) => c.id === id) ? id : null; };

/** Change la place d'un actif. Rend le nouvel actif, ou null s'il n'existe plus. */
export function deplacer(E, id, { classe, genre, enveloppe, plateforme, qui } = {}) {
  const i = E.actifs.findIndex((a) => a.id === id); if (i < 0) return null; const v = E.actifs[i], premier = E.personnes?.[0]?.id || "", avant = clePortefeuille(v, premier), a = { ...v };
  if (classe && PAR_ID[classe] && !PAR_ID[classe].dette) { a.classe = classe; delete a.genre; delete a.range; } if (genre !== undefined) { const g = propre(genre, 40); if (g) a.genre = g; else delete a.genre; }
  const c = classeDe(a), P = places(c); if (enveloppe !== undefined) a.enveloppe = enveloppe || null; if (a.enveloppe && !P.includes(a.enveloppe)) a.enveloppe = null; a.enveloppe ||= naturelle(P);
  if (plateforme !== undefined) a.plateforme = propre(plateforme, 40); if (qui) a.qui = qui; if (c.groupe !== "disponible") delete a.compteMois;
  E.actifs = E.actifs.map((x, k) => (k === i ? a : x)); suivreContrat(E, avant, a); suivrePlans(E, a);
  if (Array.isArray(E.portefeuilles)) { const n = clePortefeuille(a, premier); E.portefeuilles = E.portefeuilles.filter((x) => clePortefeuille({ classe: "autre", ...x }, premier) !== n); }
  return a;
}
// Les versements prévus vers cette ligne vont où elle va. Un versement déjà coché reste écrit comme il a été fait.
function suivrePlans(E, a) {
  const e = enveloppeDe(a); for (const [k, m] of Object.entries(E.mois || {})) if (k >= (E.courant || "")) for (const l of [...(m?.plan?.lignes || []), ...(m?.plan?.garde || [])]) { if ((l.vers || l.actif) !== a.id || l.fait) continue; l.enveloppe = ENVELOPPES.some((x) => x.id === e) ? e : "autre"; l.plateforme = a.plateforme || ""; if (a.qui) l.qui = a.qui; l.classe = a.classe; }
}

// --- les portefeuilles -------------------------------------------------------------------------------------------------
const NOMS = { immobilier: "Immobilier", retraite: "Retraite et salariale", objets: "Objets de valeur", livret: "Comptes et livrets" }, FAM_ENV = { pea: "bourse", cto: "bourse", "assurance-vie": "assurance", per: "retraite", crypto: "crypto", crowdfunding: "projets", scpi: "immobilier", metaux: "metaux", "private-equity": "projets", autre: "bourse" };
export const nomEnveloppe = (e) => (e === "autre" ? "Autre" : envNom(e) || NOMS[e] || "Autre");
/** Tous les endroits où il a déjà quelque chose, et ceux qu'il a créés d'avance. -> [{ cle, enveloppe, plateforme, qui, n, vide }] */
export function endroits(E) {
  const premier = E.personnes?.[0]?.id || "", G = new Map(); for (const a of E.actifs || []) { if (classeDe(a).dette) continue; const cle = clePortefeuille(a, premier), e = enveloppeDe(a); if (!envNom(e) || e === "livret" || (e === "autre" && !a.plateforme)) continue; const g = G.get(cle) ?? G.set(cle, { cle, enveloppe: e, plateforme: nomPlateforme(a.plateforme), qui: a.qui || premier, n: 0, vide: false }).get(cle); g.n++; }
  for (const x of portefeuillesVides(E)) if (!G.has(x.cle)) G.set(x.cle, { ...x, n: 0, vide: true }); return [...G.values()].sort((a, b) => b.n - a.n);
}
export const portefeuillesVides = (E) => { const premier = E.personnes?.[0]?.id || ""; return relirePortefeuilles(E.portefeuilles).map((x) => ({ ...x, qui: x.qui || premier, cle: clePortefeuille({ classe: "autre", ...x }, premier) })).filter((x, i, L) => L.findIndex((y) => y.cle === x.cle) === i); };
/** Crée un portefeuille vide. Faux s'il existe déjà. */
export function creer(E, { enveloppe, plateforme = "", qui = "" }) { const [x] = relirePortefeuilles([{ enveloppe, plateforme, qui }]); if (!x) return false; const cle = clePortefeuille({ classe: "autre", ...x }, E.personnes?.[0]?.id || ""); if (endroits(E).some((y) => y.cle === cle)) return false; E.portefeuilles = [...relirePortefeuilles(E.portefeuilles), x]; return true; }
export function oublier(E, cle) { const premier = E.personnes?.[0]?.id || ""; E.portefeuilles = relirePortefeuilles(E.portefeuilles).filter((x) => clePortefeuille({ classe: "autre", ...x }, premier) !== cle); }
// Les espèces d'un PEA ou d'un compte-titres restent avec lui : son total est le même ici et sur la page Patrimoine.
/** L'arbre : d'abord ce qui attend sa place, puis famille, portefeuille, lignes. positions : { id, a, valeur, portefeuille }. */
export function arbre(E, positions) {
  const premier = E.personnes?.[0]?.id || "", attend = positions.filter((p) => aRanger(p.a)), F = new Map(), dans = (f, cle, x) => { const B = F.get(f) ?? F.set(f, new Map()).get(f); return B.get(cle) ?? B.set(cle, { cle, enveloppe: x.enveloppe, plateforme: nomPlateforme(x.plateforme), qui: x.qui || premier, L: [], total: 0 }).get(cle); };
  for (const p of positions) { if (aRanger(p.a)) continue; const b = dans((p.a.classe === "especes-titres" && FAM_ENV[enveloppeDe(p.a)]) || familleDe(p.a), clePortefeuille(p.a, premier), { enveloppe: enveloppeDe(p.a), plateforme: p.a.plateforme, qui: p.a.qui }); b.L.push(p); b.total += p.valeur; }
  for (const x of portefeuillesVides(E)) dans(FAM_ENV[x.enveloppe], x.cle, x); const somme = (L, f) => L.reduce((t, x) => t + f(x), 0);
  return { attend, familles: GROUPES.filter((g) => F.has(g.id)).map((g) => { const B = [...F.get(g.id).values()].map((b) => ({ ...b, L: b.L.sort((x, y) => y.valeur - x.valeur) })).sort((x, y) => y.total - x.total); return { ...g, B, total: somme(B, (b) => b.total), n: somme(B, (b) => b.L.length) }; }).sort((x, y) => y.total - x.total) };
}

// --- demandé à une IA ----------------------------------------------------------------------------------------------------
const TETE = "MON CAP RANGEMENT", EXEMPLE = /valeurs invent[ée]es [àa] ne pas recopier/i, BOUT = /là où tu as pris ce message|C’est tout\./, sansDettes = (E) => (E.actifs || []).filter((a) => !classeDe(a).dette);
/** Les lignes qu'une IA peut ranger : celles qui attendent d'abord. Leur numéro est leur place dans la liste de la personne, il ne change pas quand une autre se range. */
export const rangeables = (E) => sansDettes(E).map((a, i) => ({ n: i + 1, id: a.id, nom: a.nom || classeDe(a).nom, a, attend: aRanger(a) })).sort((x, y) => y.attend - x.attend || x.n - y.n);
export function demander(E, { jour, seuls = null, direct = false, web = false, net = (x) => x } = {}) {
  const L = rangeables(E).filter((x) => !seuls || seuls.has(x.id)), types = GROUPES.filter((g) => g.id !== "dettes").map((g) => `- ${g.nom} : ${CLASSES.filter((c) => c.groupe === g.id).map((c) => c.nom).join(", ")}`);
  return `Aide-moi à ranger mon patrimoine dans Mon Cap, mon site de budget. Nous sommes le ${jour}.

TA MISSION
Pour chaque ligne de la liste, dis-moi quel type de bien ou de placement c’est, et dans quel compte il est${web ? ", en cherchant sur internet quand tu ne connais pas le nom" : direct ? ", d’après son nom" : ", avec ce que tu sais de moi et de ces produits, et une recherche sur internet si tu peux"}.

TES RÈGLES
1. N’invente rien. Tu n’es pas sûr d’une ligne : ne l’écris pas, je la rangerai moi-même.
2. Écris seulement les lignes qui changent ou qui sont marquées « à ranger ».
3. Aucun montant, aucun conseil, aucun avis sur mes placements : seulement leur place.
4. Le type : un nom de la liste, écrit pareil. Si aucun ne convient, écris le bon nom en trois mots au plus, et ajoute « famille= » avec une famille de la liste.
5. Le compte : un nom de la liste, écrit pareil. Un logement, un objet ou un livret n’en a pas : laisse vide.
6. L’établissement : la banque, le courtier ou la plateforme, seulement si tu le sais.

LES TYPES, PAR FAMILLE
${types.join("\n")}

LES COMPTES
${ENVELOPPES.filter((e) => !["livret", "autre"].includes(e.id)).map((e) => e.nom).join(", ")}, Autre

MES LIGNES (numéro, nom, type noté, compte, établissement)
${L.map((x) => [x.n, propre(net(x.nom)), x.attend && x.a.classe === "autre" ? "?" : classeDe(x.a).nom, nomCompte(x.a), propre(net(x.a.plateforme)), ...(x.attend ? ["à ranger"] : [])].join(" | ")).join("\n")}

LE FORMAT DE TA RÉPONSE
Un seul bloc de code, sans rien dedans que ces lignes. La première est ${TETE}, la dernière est FIN. Garde mes numéros. Voici un exemple, avec des valeurs inventées à ne pas recopier :

\`\`\`
${TETE}
LIGNE | 901 | type=Crowdfunding immobilier | compte=Crowdfunding | etablissement=Plateforme Exemple | nom=Projet Exemple
LIGNE | 902 | type=Montre | compte= | etablissement= | nom=Montre Exemple
FIN
\`\`\`

${direct ? "C’est tout. Réponds par le bloc, et rien d’autre." : "Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »"}`;
}
const nomCompte = (a) => { const e = enveloppeDe(a); return envNom(e) && !["livret", "autre"].includes(e) ? envNom(e) : ""; };
export const estDemande = (t) => /Aide-moi à ranger mon patrimoine dans Mon Cap/.test(String(t ?? "")) && EXEMPLE.test(String(t ?? ""));
/** La réponse d'une IA : { L: [{ n, nom, type, famille, compte, etablissement }], coupe }, ou null si ce n'en est pas une. */
export function lire(texte) {
  let t = String(texte ?? ""); const i = t.search(EXEMPLE); if (i >= 0) { const j = t.slice(i).search(BOUT); t = j < 0 ? "" : t.slice(i + j); }
  const X = t.split(/\r?\n/).map((l) => l.replace(/^[\s>*`•-]+/, "").replace(/`+\s*$/, "").trim()), d = X.findIndex((l) => /^mon cap rangement\b/.test(plat(l))); if (d < 0) return null; const reste = X.slice(d + 1), f = reste.findIndex((l) => /^fin\W*$/i.test(l)), L = [];
  for (const l of f < 0 ? reste : reste.slice(0, f)) {
    const c = l.split("|").map((x) => x.trim()); if (!/^ligne$/i.test(c[0]) || c.length < 3) continue; const r = { n: /^\d{1,3}$/.test(c[1]) ? +c[1] : null, nom: "", type: "", famille: "", compte: "", etablissement: "" };
    for (const x of c.slice(2)) { const m = /^([^\s=]{2,14})\s*=\s*(.*)$/s.exec(x), k = m && plat(m[1]).replace(/^(?:plateforme|courtier|banque)$/, "etablissement").replace(/^(?:enveloppe|portefeuille)$/, "compte"); if (k && k in r && k !== "n") r[k] = propre(m[2]); } if (r.type || r.compte || r.etablissement) L.push(r);
  }
  return { L: L.slice(0, 300), coupe: f < 0 };
}
const RIEN = /^(?:|aucune?|vide|non|inconnue?|\?|-|n a|sans)$/, ENV_DIT = Object.fromEntries([...ENVELOPPES.map((e) => [plat(e.nom), e.id]), ["cto", "cto"], ["compte titre", "cto"], ["compte titres ordinaire", "cto"], ["plan d epargne en actions", "pea"], ["pea pme", "pea"], ["per individuel", "per"], ["financement participatif", "crowdfunding"], ["non cote", "private-equity"], ["capital investissement", "private-equity"], ["scpi", "scpi"], ["crypto", "crypto"], ["autre", "autre"]]);
/** Ce que la réponse change vraiment, ligne par ligne. -> { L: [{ id, nom, faire, avant, apres }], perdus: [des lignes demandées et restées sans réponse] } */
export function proposer(E, lus, { demandees = null, net = (x) => x } = {}) {
  const R = rangeables(E), par = new Map(R.map((x) => [x.n, x])), L = [], vus = new Set(), dit = (a) => ({ type: classeDe(a).nom, lieu: [nomCompte(a), nomPlateforme(a.plateforme)].filter(Boolean).join(", ") });
  for (const r of lus) {
    const n = plat(r.nom), noms = (x) => [plat(x.nom), plat(net(x.nom))], parNom = R.filter((x) => noms(x).includes(n)), y = par.get(r.n), x = y && (!n || noms(y).some((m) => m === n || (m && (m.includes(n) || n.includes(m))))) ? y : parNom.length === 1 ? parNom[0] : null; if (!x || vus.has(x.id)) continue;
    const C = classesPour(x.a), faire = {}, sansType = RIEN.test(plat(r.type)), c = sansType ? null : classeDitePar(r.type, C), g = !c && !sansType && GROUPES.find((z) => z.id !== "dettes" && plat(z.nom) === plat(r.famille)), env = ENV_DIT[plat(r.compte)];
    if (c && c.id !== "autre") { if (c.id !== x.a.classe || x.a.genre) faire.classe = c.id; } else if (g && r.type.length <= 40 && !classeDitePar(r.type)) { const k = classeLibre({ groupe: g.id, a: x.a }); if (k !== x.a.classe || plat(r.type) !== plat(x.a.genre)) Object.assign(faire, { classe: k, genre: r.type }); }
    const futur = PAR_ID[faire.classe] || classeDe(x.a), P = places(futur); if (env && P.includes(env) && env !== (faire.classe ? null : enveloppeDe(x.a))) faire.enveloppe = env;
    if (!RIEN.test(plat(r.etablissement)) && !plat(x.a.plateforme)) faire.plateforme = propre(r.etablissement, 40); if (!Object.keys(faire).length) continue;
    const essai = { actifs: [{ ...x.a }], personnes: E.personnes, mois: {} }, a = deplacer(essai, x.id, faire), avant = dit(x.a), apres = dit(a); if (avant.type === apres.type && avant.lieu === apres.lieu && !x.attend) continue; vus.add(x.id); L.push({ id: x.id, nom: x.nom, faire, avant, apres, attend: x.attend });
  }
  return { L, perdus: R.filter((x) => (demandees ? demandees.has(x.id) : x.attend) && !vus.has(x.id) && x.attend) };
}
