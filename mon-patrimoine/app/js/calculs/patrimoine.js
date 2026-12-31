import { somme } from "./budget.js";
import { CLASSES } from "../contenu/classes.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { plafondDe, plafondDeClasse } from "./plafonds.js";
import { connu } from "../pepite/titres-connus.js";
import { classeDe, clePortefeuille, etatDe, enPlacement, enveloppeDe, ajouterOp, retirerOp, jourDe, suivre, accorder, prixCompte } from "./mouvements.js";

const PAR_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export { classeDe };

// Un actif se renseigne de trois façons : une valeur globale, une quantité avec un prix, ou ses achats et ses ventes.
// Le prix actuel est facultatif : à défaut on compte au prix d'achat, et on n'annonce aucune plus-value.
export function mesurer(a) { const e = etatDe(a); return { ...e, gain: e.latent, pct: e.latentPct }; }
// La fiche garde les deux saisies en mémoire, mais une seule compte.
export const enMode = (a, mode) => (mode === "quantite" ? { ...a, ops: null, valeur: null, cout: null } : { ...a, ops: null, quantite: null, prix: null, prixAchat: null });
export const quantite = (q) => (q === null || q === undefined ? "" : q.toLocaleString("fr-FR", { maximumFractionDigits: 8, useGrouping: false }));

// Pourcentages entiers qui font bien 100 au total : les plus gros restes prennent l'arrondi.
export function pourcents(valeurs, total) {
  const T = total || somme(valeurs), L = valeurs.map((v, i) => { const x = T ? (v / T) * 100 : 0, n = Math.floor(x + 1e-9); return { i, n, r: x - n }; });
  let reste = Math.round(T ? (somme(valeurs) / T) * 100 : 0) - somme(L, (l) => l.n);
  for (const l of [...L].sort((a, b) => b.r - a.r)) { if (reste <= 0) break; l.n++; reste--; }
  return L.map((l) => l.n);
}
export const partsTexte = (valeurs, total) => { const N = pourcents(valeurs, total), autres = valeurs.filter((v) => v > 0).length > 1; return N.map((n, i) => `${n === 0 && valeurs[i] > 0 ? "< 1" : n === 100 && autres ? "> 99" : n}\u00a0%`); };

export function synthese(actifs) {
  const lignes = actifs.map((a) => ({ a, c: classeDe(a), ...mesurer(a) }));
  const biens = lignes.filter((l) => !l.c.dette), dettes = lignes.filter((l) => l.c.dette);
  const brut = somme(biens, (l) => l.valeur), dette = somme(dettes, (l) => l.valeur);
  const connus = biens.filter((l) => l.gain !== null), cout = somme(connus, (l) => l.cout), gain = somme(connus, (l) => l.gain);
  const groupes = {};
  for (const l of biens) (groupes[l.c.groupe] ??= { id: l.c.groupe, valeur: 0, lignes: [] }), groupes[l.c.groupe].valeur += l.valeur, groupes[l.c.groupe].lignes.push(l);
  const parGroupe = Object.values(groupes).sort((x, y) => y.valeur - x.valeur).map((g) => ({ ...g, part: brut ? (g.valeur / brut) * 100 : 0 }));
  const place = biens.filter((l) => l.c.risque), base = somme(place, (l) => l.valeur);
  return {
    brut, dette, net: brut - dette, lignes, dettes, parGroupe,
    financier: somme(biens.filter((l) => enPlacement(l.c)), (l) => l.valeur),
    // La crypto se vend vite, mais ce n'est pas une épargne de secours.
    disponible: somme(biens.filter((l) => l.c.groupe === "disponible" && l.c.dispo === "immediate"), (l) => l.valeur),
    gain: connus.length ? gain : null, pct: connus.length && cout ? (gain / cout) * 100 : null, connus: connus.length,
    risque: base ? somme(place, (l) => l.valeur * l.c.risque) / base : null,
  };
}

const remplacer = (a, x) => { for (const k in a) if (!(k in x)) delete a[k]; return Object.assign(a, x); };
// Le prix ou la valeur de chaque ligne ce jour-là, pour ses performances. Une ligne qui n'a pas bougé garde sa date.
export function photographier(actifs, jour) { for (const a of actifs) { const x = suivre(accorder(a, jour), jour); if (x !== a) remplacer(a, x); } }
// Une photo par jour au plus. net et brut : les lignes du patrimoine. comptes : ce que les comptes courants du mois ajoutent à ce net ; une vieille photo ne l'a pas.
export function archiver(historique, s, jour, seules = s) {
  const point = { d: jour, net: seules.net, brut: seules.brut, ...(s === seules ? {} : { comptes: s.net - seules.net, cpt: (s.comptes || []).map((c) => c.id) }) }; // cpt : quels comptes, pour ne pas prendre un compte ajouté plus tard pour une rentrée d'argent
  const reste = historique.filter((h) => h.d !== jour);
  const L = [...reste, point].sort((a, b) => (a.d < b.d ? -1 : 1)); if (L.length <= 730) return L;
  const an = `${+jour.slice(0, 4) - 1}${jour.slice(4)}`; return L.filter((h, i) => h.d >= an || h.d.slice(0, 7) !== L[i + 1]?.d.slice(0, 7)).slice(-730); // au-delà d'un an, la dernière photo de chaque mois suffit : dix ans tiennent
}

// Une valeur notée par erreur était dans les photos depuis ce jour-là : on la retire de l'histoire, il n'y a ni gain ni perte.
export function corrigerHisto(E, des, dif) { if (dif && Array.isArray(E.histo)) E.histo = E.histo.map((h) => (des && h.d < des ? h : { ...h, net: h.net + dif, ...(typeof h.brut === "number" ? { brut: h.brut + dif } : {}) })); }

// --- le patrimoine vu par la répartition ---------------------------------------------------------------
// Dans quelle poche tombe une ligne. null : on ne sait pas (contrat entier, PER) ou ça ne se complète pas chaque mois (logement).
export function pocheDe(classe, nom = "") {
  const c = PAR_ID[classe]; if (!c || c.dette) return null;
  if (c.groupe === "disponible") return "livret";
  if (["fonds-euros", "pel"].includes(c.id)) return "euros";
  if (["obligations", "monetaire"].includes(c.id)) return "oblig";
  if (["scpi", "opci", "fractionne"].includes(c.id)) return "scpi";
  if (c.groupe === "metaux") return "or";
  if (c.groupe === "crypto") return "crypto";
  return c.groupe === "bourse" ? (/[ée]mergent|emerging/i.test(nom) ? "emergents" : "monde") : null;
}
const CHERES = ["decouvert", "revolving", "credit-conso", "autre-dette"];
// Ce qui a été versé sur le PEA d'une personne : son total s'il est noté, sinon ce qu'ont coûté ses lignes. null : aucun PEA. Le PEA-PME a son propre plafond.
export function versePea(actifs, contrats, qui, premier = "") {
  const c = (contrats || []).find((x) => x.enveloppe === "pea" && (x.qui || premier) === qui), L = actifs.filter((a) => enveloppeDe(a) === "pea" && a.classe !== "pea-pme" && !classeDe(a).dette && (a.qui || premier) === qui); if (typeof c?.verse === "number") return { verse: c.verse, estime: false };
  return L.length ? { verse: somme(L, (a) => { const e = etatDe(a); return e.cout ?? e.valeur; }), estime: true } : null;
}
const PEA = plafondDeClasse("pea").max;
// Parts en % du patrimoine hors résidence principale, place restante sur les livrets et les PEA, crédits chers. contrats : E.contrats.
export function existant(actifs, { personnes = [], contrats = [] } = {}) {
  const s = synthese(actifs), biens = s.lignes.filter((l) => !l.c.dette && l.c.id !== "residence"), base = somme(biens, (l) => l.valeur), parts = {};
  for (const l of biens) {
    let k = pocheDe(l.a.classe, l.a.nom); if (k === "monde" || k === "emergents") k = "actions"; if (!k && l.c.groupe === "immobilier") k = "scpi";
    if (k && base) parts[k] = (parts[k] || 0) + (l.valeur / base) * 100;
  }
  const P = personnes.filter((p) => !p.commun), qui = P.length ? P : [{}], premier = personnes[0]?.id;
  // Le LEP dépend des revenus : on ne compte sa place que chez qui en a déjà un.
  const places = ["livret-a", "ldds", ...(actifs.some((a) => a.classe === "lep") ? ["lep"] : [])].flatMap((classe) => { const x = PLACEMENTS.find((y) => y.id === classe); return qui.flatMap((p) => {
    const L = actifs.filter((a) => a.classe === classe && (qui.length < 2 || (a.qui || premier) === p.id)); if (classe === "lep" && !L.length) return []; return { classe, nom: x.nom, qui: qui.length > 1 ? p.id : null, de: qui.length > 1 ? p.nom || "" : "", reste: Math.max(0, x.plafond * 100 - somme(L, (a) => mesurer(a).valeur)) }; }); });
  const V = qui.map((p) => versePea(actifs, contrats, p.id ?? premier ?? "", premier ?? "")).filter(Boolean), pea = V.length ? Math.max(...V.map((v) => Math.max(0, PEA - v.verse))) : PEA; // à deux, le PEA qui a le plus de place
  return { parts, base, pea, places, dettes: somme(s.dettes.filter((l) => CHERES.includes(l.c.id)), (l) => l.valeur) };
}

// --- cocher un versement : quelle ligne du patrimoine l'accueille ? ------------------------------------------
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const cleSupport = (nom) => plat(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "sans-nom";
const MOTS = [["lep", /\blep\b|epargne populaire/], ["ldds", /\bldds?\b|developpement durable/], ["livret-jeune", /livret jeune/], ["livret-a", /livret a\b/], ["pel", /\bpel\b/], ["cel", /\bcel\b/], ["fonds-euros", /fonds? (en )?euros?\b/],
  ["obligations-non-cotees", /obligations? (?:convertibles? |simples? )?(?:en actions )?non cotees?|obligations? convertibles?|\boca\b/], ["obligations", /obligation(?!s? (?:convertible|non cotee|simples? non))/], ["scpi", /\bscpi\b/], ["bitcoin", /bitcoin|\bbtc\b/], ["ethereum", /ethereum|\beth\b/], ["or", /\bor\b|\bgold\b/], ["per", /\bper\b/], ["action", /\bactions?\b/], ["etf", /\betf\b|tracker|msci|s&p|nasdaq|stoxx/]];
// La classe annoncée par le nom. Un nom qui en cite plusieurs (« Livret A, LDDS ou LEP ») n'en désigne aucune.
export function classeDuNom(nom) { const L = MOTS.filter(([, r]) => r.test(plat(nom))).map(([c]) => c), x = L.filter((c) => c !== "etf" && !(c === "action" && L.includes("etf"))); return x.length === 1 ? x[0] : !x.length && L.length ? "etf" : null; }
const CLASSE_ENV = { livret: "livret-a", pea: "etf", cto: "etf", "assurance-vie": "unites-de-compte", per: "per", crypto: "altcoin", crowdfunding: "crowdfunding-immo", scpi: "scpi", metaux: "or", "private-equity": "private-equity", autre: "autre" };
// « Nvidia » dans un compte-titres est une action, pas un ETF : le nom d'une entreprise connue le dit.
const entreprise = (l) => { const t = ["cto", "pea"].includes(l.enveloppe) ? connu(l.nom) : null; return t && !t.approche && t.net && t.genre === "action" ? "action" : null; };
export const classeSupport = (l) => { const c = classeDuNom(l.nom) || l.classe || entreprise(l) || CLASSE_ENV[l.enveloppe] || "autre"; return c === "or" && l.enveloppe === "cto" ? "or-papier" : c; };
const PROCHES = [["livret-a", "ldds", "lep", "livret-jeune", "cel", "livret-bancaire", "compte-a-terme"], ["fonds-euros", "assurance-vie", "capitalisation", "assurance-vie-lux"], ["obligations", "monetaire", "fonds", "unites-de-compte"], ["scpi", "opci", "fractionne"],
  ["etf", "fonds", "unites-de-compte"], ["or", "or-papier"], ["bitcoin", "ethereum", "altcoin", "staking"], ["per", "madelin", "prefon"], ["crowdfunding-immo", "crowdlending"]];
// Un Livret A, il n'y en a qu'un. Un ETF, une action ou un fonds, on en a plusieurs : un autre nom est un autre support, jamais proposé d'avance.
const PLUSIEURS = new Set(["etf", "action", "fonds", "unites-de-compte", "obligations", "scpi", "altcoin", "crowdfunding-immo", "crowdlending", "private-equity", "obligations-non-cotees", "autre"]);
const CONTRATS = { pea: ["pea", "pea-pme"], cto: ["cto"], "assurance-vie": ["assurance-vie", "capitalisation", "assurance-vie-lux"], per: ["per"] };

// { choix : lignes du même type, cible : ligne retenue ou null (à créer), conseil : présélection, demander : la personne doit-elle trancher ? }
export function destination(l, actifs, cibles = {}) {
  const dette = l.poche === "dette", c = classeSupport(l), types = new Set([c, ...PROCHES.filter((x) => x.includes(c)).flat(), ...(CONTRATS[l.enveloppe] || [])]), meme = (a) => plat(a.nom) === plat(l.nom);
  const choix = actifs.filter((a) => (dette ? CHERES.includes(a.classe) || a.classe === "credit-auto" : !classeDe(a).dette && (types.has(a.classe) || meme(a)))).sort((a, b) => meme(b) - meme(a) || (b.classe === c) - (a.classe === c));
  // Le même support chez un autre courtier n'est pas la même ligne : on ne range jamais là sans demander.
  const sien = !dette && actifs.find((a) => a.id === l.vers); if (sien) return { choix, cible: sien.id, conseil: sien.id, demander: false }; // choisie dans son patrimoine, au moment d'écrire le plan
  const ailleurs = (a) => !!plat(l.plateforme) && !!plat(a.plateforme) && plat(a.plateforme) !== plat(l.plateforme), ici = cibles?.[cleLigne(l)], memo = ici === undefined ? cibles?.[cleSupport(l.nom)] : ici, retenue = actifs.find((a) => a.id === memo);
  if (retenue && (ici !== undefined || !ailleurs(retenue))) return { choix, cible: retenue.id, conseil: retenue.id, demander: false };
  const exact = choix.filter((a) => meme(a) && !ailleurs(a)), seul = dette ? choix : exact;
  // Une assurance vie ou un PER noté en un seul montant : le contrat contient déjà ce support, le versement va dedans.
  const contrat = !dette && !exact.length && memo === undefined && ["assurance-vie", "per"].includes(l.enveloppe) && plat(l.plateforme) ? actifs.filter((a) => a.classe === l.enveloppe && plat(a.plateforme) === plat(l.plateforme) && (!l.qui || !a.qui || l.qui === a.qui)) : []; if (contrat.length === 1) return { choix, cible: contrat[0].id, conseil: contrat[0].id, demander: false };
  if (memo !== null && seul.length === 1) return { choix, cible: seul[0].id, conseil: seul[0].id, demander: false };
  return { choix, cible: null, conseil: (dette ? choix[0] : choix.find((a) => (meme(a) || (a.classe === c && !PLUSIEURS.has(c))) && !ailleurs(a)))?.id ?? null, demander: choix.length > 0 };
}

// Ce qui rentre encore là où va ce versement : { place, max, nom, sur: "solde" | "versements" }, ou null s'il n'y a pas de plafond. cible : comme dans cocherLigne.
export function placeVersement(E, l, cible = null) {
  if (l.poche === "dette") return null; const a = E.actifs.find((x) => x.id === cible) || { id: null, classe: classeSupport(l), enveloppe: l.enveloppe, ...(l.qui ? { qui: l.qui } : {}) }, premier = E.personnes?.[0]?.id || "";
  if (enveloppeDe(a) === "pea" && a.classe !== "pea-pme") { const v = versePea(E.actifs, E.contrats, a.qui || premier, premier); return { place: Math.max(0, PEA - (v?.verse || 0)), max: PEA, nom: "PEA", sur: "versements" }; }
  const p = a.quantite > 0 ? null : plafondDe(a, E.actifs, premier); return p?.sur === "solde" ? { place: p.place, max: p.legal, nom: p.nom, sur: "solde" } : null;
}
const enEuros = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 });
const phrasePlafond = (P, v, eur) => (P.sur === "versements" ? (P.place ? `D’après ce que tu as noté, tu peux encore verser ${eur(P.place)} sur ton PEA, pas ${eur(v)} : le plafond est de ${eur(P.max)} de versements.` : `D’après ce que tu as noté, ton PEA a atteint son plafond de ${eur(P.max)} de versements.`) : P.place ? `Le plafond du ${P.nom} est de ${eur(P.max)} : tu peux encore y mettre ${eur(P.place)}, pas ${eur(v)}.` : `Ton ${P.nom} est déjà au plafond de ${eur(P.max)} : ce versement n’y rentre pas.`);

// null si la somme rentre, sinon { ok: false, place, max, nom, sur, texte }. eur : celui de ui.js, pour le mode discret.
export function refusPlafond(E, l, cible = null, montant = l.montant, eur = enEuros) { const P = placeVersement(E, l, cible); return P && montant > P.place ? { ok: false, ...P, texte: phrasePlafond(P, montant, eur) } : null; }

// Coche ou décoche : le versement est noté dans le mois et, si voulu, dans le patrimoine. cible : l'id de la ligne, null pour en créer une.
const cleLigne = (l) => cleSupport([l.nom, l.plateforme, l.qui].filter(Boolean).join(" "));
// Le compte d'où part un versement. E.payeur retient la réponse de la personne : une par propriétaire de la ligne, un couple a souvent un compte chacun.
const payePour = (E, l, cible) => ((E.personnes || []).length > 1 ? E.actifs.find((a) => a.id === cible)?.qui || l.qui || "" : "");
/** { compte : celui qui paie, ou null, demander : plusieurs comptes sont possibles et la personne n'a rien dit }. cible : comme dans cocherLigne. */
export function payeurDe(E, m, l, cible = null) {
  const C = m.comptes || [], dit = E.payeur?.[payePour(E, l, cible)], retenu = C.find((c) => c.id === l.compte) || C.find((c) => c.id === dit); // l.compte : dit pour ce support-là
  if (retenu || C.length < 2) return { compte: (retenu || C[0])?.id ?? null, demander: false };
  return { compte: [...C].sort((a, b) => (b.solde || 0) - (a.solde || 0))[0].id, demander: !l.inclus };
}
// compte : celui d'où part l'argent, dit par la personne et retenu. Sans lui, payeurDe choisit, et le même compte baisse sur tous les écrans.
// releve : les ids des versements lus dans un relevé qui sont ceux de cette ligne (voir vusAuReleve dans dca.js).
// Rend { ok: true }. Au-dessus d'un plafond, rien n'est noté : { ok: false, place, max, nom, texte }. Ensuite, montant : la somme acceptée (la place qui reste) ; sur : true si la personne l'a vraiment versé.
export function cocherLigne(E, m, l, { cible, id, jour = jourDe(), montant = null, sur = false, eur, compte: dit = null, releve = [], dejaNote = false }) {
  const refus = l.fait || sur ? null : refusPlafond(E, l, cible, montant ?? l.montant, eur); if (refus) return refus;
  l.fait = !l.fait;
  if (!l.fait) { decocher(E, m, l); if (l.voulu) { l.montant = l.voulu; delete l.voulu; } return { ok: true }; }
  if (montant !== null && montant !== l.montant) { l.voulu = l.montant; l.montant = montant; } // le reste du plan reste à placer
  if (dit) E.payeur = { ...E.payeur, [payePour(E, l, cible)]: dit }; const de = dit || payeurDe(E, m, l, cible).compte;
  // Des achats du relevé sont ceux de cette ligne : ils sont déjà partis du compte. Seul ce qui manque s'ajoute.
  const vus = new Set(releve), siens = m.versements.filter((v) => vus.has(v.id) && !v.ligne); for (const v of siens) v.ligne = l.id; const manque = l.montant - somme(siens, (v) => v.montant);
  if (manque > 0) m.versements.push({ id: l.id, montant: manque, ...(jour.startsWith(m.cle) ? { date: jour } : {}), ...(de ? { compte: de } : {}), ...(l.inclus ? { inclus: true } : {}) }); // inclus : déjà parti quand le solde a été recopié
  if (!E.majAuto || dejaNote) return { ok: true }; // dejaNote : cet achat est déjà dans le patrimoine, noté à la main ou par une IA
  let a = E.actifs.find((x) => x.id === cible);
  if (!a && l.poche === "dette") return { ok: true };
  if (!a) {
    const classe = classeSupport(l), dit = classeDuNom(l.nom), nom = / ou /.test(l.nom) && !dit ? PAR_ID[classe].nom : l.nom.replace(/ \(.* ou .*\)$/, "");
    a = { id: id(), classe, nom, enveloppe: l.enveloppe, plateforme: l.plateforme || "", valeur: 0, cout: l.enveloppe === "livret" ? null : 0, ...(l.qui ? { qui: l.qui } : {}) }; E.actifs.push(a); l.cree = true;
  }
  l.actif = a.id; E.cibles = { ...E.cibles, [cleLigne(l)]: a.id };
  if (classeDe(a).dette) { l.avant = { valeur: a.valeur }; a.valeur = Math.max(0, (a.valeur || 0) - l.montant); l.apres = { valeur: a.valeur }; }
  else { // un achat daté : la performance ne prendra jamais ce versement pour un gain
    const { q, prix } = partsAchetees(a, l.montant), r = ajouterOp(a, { id: `v${l.id}`, d: jour, t: "achat", q, prix, montant: l.montant, ...(a.quantite > 0 && !q ? { attente: true } : {}), ...(q ? { estime: true } : {}) }, { jour, prix: false });
    if (r.ok) remplacer(a, r.a); else if (!(a.quantite > 0)) a.valeur = (a.valeur || 0) + l.montant;
  }
  verserContrat(E, a, l);
  // L'argent sort du compte courant : s'il est aussi dans le patrimoine, il ne doit pas y rester. Quand le mois a ses soldes, c'est lui qui le compte (possede.js), une seule fois.
  const compte = m.comptes?.some((c) => typeof c.solde === "number") ? null : comptes(E.actifs, a.id).sort((x, y) => y.valeur - x.valeur)[0];
  if (compte) { l.pris = { id: compte.id, montant: Math.min(compte.valeur, l.montant) }; compte.valeur -= l.pris.montant; }
  return { ok: true };
}
// Le total versé d'un PEA, d'une assurance vie ou d'un PER, quand la personne l'a noté, monte avec le versement : sinon l'impôt prendrait cet argent pour un gain.
function verserContrat(E, a, l) {
  const un = E.personnes?.[0]?.id || "", cle = clePortefeuille(a, un), c = (Array.isArray(E.contrats) ? E.contrats : []).find((x) => x && Number.isFinite(x.verse) && clePortefeuille({ classe: "autre", ...x }, un) === cle);
  if (c && l.montant > 0 && !classeDe(a).dette) { c.verse += l.montant; l.contrat = { id: c.id, montant: l.montant }; }
}
// Les parts achetées avec ce montant, au dernier prix connu : le total ne bouge pas d'un centime, et la personne corrige la quantité dans la fiche si elle veut. Sans aucun prix, le montant attend.
function partsAchetees(a, montant) { const prix = a.quantite > 0 ? prixCompte(a) : null; return prix ? { q: montant / prix, prix } : { q: null, prix: null }; }
export const comptes = (actifs, sauf) => actifs.filter((x) => x.classe === "compte-courant" && x.id !== sauf && x.valeur > 0);
// La ligne a été corrigée ou reclassée depuis : l'achat ne dit plus de combien il l'avait fait monter. Si elle vaut toujours, au centime, ce qu'elle valait avant plus ce versement, c'est bien lui qui s'en va.
function sansLui(a, x, l) {
  const o = a.ops.find((y) => y.id === `v${l.id}`), S = a.suivi || [], [jour, v] = S.at(-1) || []; if (a.quantite > 0 || !o || o.dv || jour !== o.d || v !== a.valeur || x.valeur !== a.valeur) return x;
  const w = S.length > 1 ? S.at(-2)[1] : l.cree ? 0 : null; return w !== null && w + o.montant === a.valeur ? { ...x, valeur: w, suivi: S.slice(0, -1) } : x;
}
function decocher(E, m, l) {
  m.versements = m.versements.filter((v) => v.id !== l.id || v.sig).map((v) => { if (v.id === l.id) return { ...v, id: `lu-${v.id}` }; // vu sur le relevé : l'argent est bien parti, même décoché
     if (v.ligne !== l.id) return v; const { ligne, ...x } = v; return x; }); if (E.payeur) { const { [payePour(E, l, l.actif)]: _, ...reste } = E.payeur; E.payeur = reste; } // la prochaine fois, on redemande quel compte paie
  const a = E.actifs.find((x) => x.id === l.actif), pareil = (k) => (a[k] ?? null) === (l.apres?.[k] ?? null);
  if (a) {
    const r = a.ops?.some((o) => o.id === `v${l.id}`) && retirerOp(a, `v${l.id}`);
    if (r) { if (r.ok) remplacer(a, sansLui(a, r.a, l)); } // sinon des ventes ont suivi : l'achat reste, il se corrige dans la fiche
    else if (classeDe(a).dette) a.valeur = l.avant && pareil("valeur") ? l.avant.valeur : (a.valeur || 0) + l.montant;
    else if (l.parts && l.apres && pareil("quantite") && pareil("prixAchat")) Object.assign(a, l.avant); // rien n'a bougé depuis : retour exact
    else if (l.parts) { const q = +(a.quantite - l.parts).toFixed(10); if (a.prixAchat && l.avant?.prixAchat) a.prixAchat = q > 0 ? Math.max(0, (a.quantite * a.prixAchat - l.montant) / q) : l.avant.prixAchat; a.quantite = Math.max(0, q); }
    else { a.valeur = Math.max(0, (a.valeur || 0) - l.montant); if (a.cout) a.cout = Math.max(0, a.cout - l.montant); }
    E.cibles = { ...E.cibles, [cleLigne(l)]: null }; // la prochaine fois, on repose la question
    if (l.cree && !a.valeur && !a.quantite) E.actifs = E.actifs.filter((x) => x !== a);
  }
  const compte = l.pris && E.actifs.find((x) => x.id === l.pris.id); if (compte) compte.valeur = (compte.valeur || 0) + l.pris.montant;
  const k = l.contrat && E.contrats?.find((x) => x.id === l.contrat.id); if (k && Number.isFinite(k.verse)) k.verse = Math.max(0, k.verse - l.contrat.montant);
  for (const k of ["parts", "avant", "apres", "pris", "contrat"]) delete l[k];
  l.actif = null; l.cree = false;
}
