import { somme } from "./budget.js";
import { CLASSES } from "../contenu/classes.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { classeDe, etatDe, ajouterOp, retirerOp, jourDe, suivre, accorder } from "./mouvements.js";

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
    financier: somme(biens.filter((l) => l.c.financier), (l) => l.valeur),
    // La crypto se vend vite, mais ce n'est pas une épargne de secours.
    disponible: somme(biens.filter((l) => l.c.groupe === "disponible" && l.c.dispo === "immediate"), (l) => l.valeur),
    gain: connus.length ? gain : null, pct: connus.length && cout ? (gain / cout) * 100 : null, connus: connus.length,
    risque: base ? somme(place, (l) => l.valeur * l.c.risque) / base : null,
  };
}

// Points d'attention : des constats, jamais des ordres d'achat ou de vente.
export function constats(s, depensesMois) {
  const L = [];
  if (!s.brut) return L;
  const mois = depensesMois ? s.disponible / depensesMois : null;
  if (mois !== null) L.push(mois < 3
    ? { ton: "alerte", titre: "Épargne de secours légère", texte: `Tu as de quoi tenir ${mois < 1 ? "moins d’un mois" : `environ ${Math.floor(mois)} mois`} sans revenu. Le repère courant est de 3 à 6 mois.` }
    : { ton: "ok", titre: "Épargne de secours en place", texte: `Environ ${Math.floor(mois)} mois de dépenses disponibles tout de suite.` });
  const gros = [...s.lignes].filter((l) => !l.c.dette).sort((a, b) => b.valeur - a.valeur)[0];
  const part = gros ? (gros.valeur / s.brut) * 100 : 0;
  if (part > 50 && s.lignes.length > 1) L.push({ ton: "alerte", titre: "Une ligne pèse lourd", texte: `${gros.a.nom} représente ${part < 100 ? Math.min(99, Math.round(part)) : 100} % de tes biens. Si elle baisse, tout baisse.` });
  const crypto = s.parGroupe.find((g) => g.id === "crypto");
  if (crypto && s.financier && crypto.valeur / s.financier > 0.1) L.push({ ton: "alerte", titre: "Beaucoup de crypto", texte: `${Math.round((crypto.valeur / s.financier) * 100)} % de ton capital financier est en crypto, l’un des placements qui bougent le plus.` });
  if (s.dette && s.brut) { const e = (s.dette / s.brut) * 100; if (e > 60) L.push({ ton: "alerte", titre: "Endettement élevé", texte: `Tes crédits représentent ${Math.round(e)} % de tes biens.` }); }
  if (s.parGroupe.length >= 4 && part < 40) L.push({ ton: "ok", titre: "Bonne variété", texte: `Ton patrimoine est réparti sur ${s.parGroupe.length} familles différentes.` });
  return L;
}

const remplacer = (a, x) => { for (const k in a) if (!(k in x)) delete a[k]; return Object.assign(a, x); };
// Le prix ou la valeur de chaque ligne ce jour-là, pour ses performances. Une ligne qui n'a pas bougé garde sa date.
export function photographier(actifs, jour) { for (const a of actifs) { const x = suivre(accorder(a, jour), jour); if (x !== a) remplacer(a, x); } }
// Une photo par jour au plus, pour tracer la courbe.
export function archiver(historique, s, jour) {
  const point = { d: jour, net: s.net, brut: s.brut };
  const reste = historique.filter((h) => h.d !== jour);
  return [...reste, point].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-730);
}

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
// Parts en % du patrimoine hors résidence principale, mois de dépenses déjà de côté, place restante sur les livrets, crédits chers.
export function existant(actifs, { depensesMois = 0, personnes = [] } = {}) {
  const s = synthese(actifs), biens = s.lignes.filter((l) => !l.c.dette && l.c.id !== "residence"), base = somme(biens, (l) => l.valeur), parts = {};
  for (const l of biens) {
    let k = pocheDe(l.a.classe, l.a.nom); if (k === "monde" || k === "emergents") k = "actions"; if (!k && l.c.groupe === "immobilier") k = "scpi";
    if (k && base) parts[k] = (parts[k] || 0) + (l.valeur / base) * 100;
  }
  const P = personnes.filter((p) => !p.commun), qui = P.length ? P : [{}], premier = personnes[0]?.id;
  const places = ["livret-a", "ldds"].flatMap((classe) => { const x = PLACEMENTS.find((y) => y.id === classe); return qui.map((p) => {
    const L = actifs.filter((a) => a.classe === classe && (qui.length < 2 || (a.qui || premier) === p.id)); return { classe, nom: x.nom, qui: qui.length > 1 ? p.id : null, de: qui.length > 1 ? p.nom || "" : "", reste: Math.max(0, x.plafond * 100 - somme(L, (a) => mesurer(a).valeur)) }; }); });
  return { parts, base, secours: depensesMois > 0 ? s.disponible / depensesMois : null, places, dettes: somme(s.dettes.filter((l) => CHERES.includes(l.c.id)), (l) => l.valeur) };
}

// --- cocher un versement : quelle ligne du patrimoine l'accueille ? ------------------------------------------
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const cleSupport = (nom) => plat(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "sans-nom";
const MOTS = [["lep", /\blep\b|epargne populaire/], ["ldds", /\bldds?\b|developpement durable/], ["livret-jeune", /livret jeune/], ["livret-a", /livret a\b/], ["pel", /\bpel\b/], ["cel", /\bcel\b/], ["fonds-euros", /fonds? (en )?euros?\b/],
  ["obligations", /obligation/], ["scpi", /\bscpi\b/], ["bitcoin", /bitcoin|\bbtc\b/], ["ethereum", /ethereum|\beth\b/], ["or", /\bor\b|\bgold\b/], ["per", /\bper\b/], ["action", /\bactions?\b/], ["etf", /\betf\b|tracker|msci|s&p|nasdaq|stoxx/]];
// La classe annoncée par le nom. Un nom qui en cite plusieurs (« Livret A, LDDS ou LEP ») n'en désigne aucune.
export function classeDuNom(nom) { const L = MOTS.filter(([, r]) => r.test(plat(nom))).map(([c]) => c), x = L.filter((c) => c !== "etf" && !(c === "action" && L.includes("etf"))); return x.length === 1 ? x[0] : !x.length && L.length ? "etf" : null; }
const CLASSE_ENV = { livret: "livret-a", pea: "etf", cto: "etf", "assurance-vie": "unites-de-compte", per: "per", crypto: "altcoin", crowdfunding: "crowdfunding-immo", scpi: "scpi", metaux: "or", autre: "autre" };
export const classeSupport = (l) => { const c = classeDuNom(l.nom) || l.classe || CLASSE_ENV[l.enveloppe] || "autre"; return c === "or" && l.enveloppe === "cto" ? "or-papier" : c; };
const PROCHES = [["livret-a", "ldds", "lep", "livret-jeune", "cel", "livret-bancaire", "compte-a-terme"], ["fonds-euros", "assurance-vie", "capitalisation", "assurance-vie-lux"], ["obligations", "monetaire", "fonds", "unites-de-compte"], ["scpi", "opci", "fractionne"],
  ["etf", "fonds", "unites-de-compte"], ["or", "or-papier"], ["bitcoin", "ethereum", "altcoin", "staking"], ["per", "madelin", "prefon"], ["crowdfunding-immo", "crowdlending"]];
const CONTRATS = { pea: ["pea", "pea-pme"], cto: ["cto"], "assurance-vie": ["assurance-vie", "capitalisation", "assurance-vie-lux"], per: ["per"] };

// { choix : lignes du même type, cible : ligne retenue ou null (à créer), conseil : présélection, demander : la personne doit-elle trancher ? }
export function destination(l, actifs, cibles = {}) {
  const dette = l.poche === "dette", c = classeSupport(l), types = new Set([c, ...PROCHES.filter((x) => x.includes(c)).flat(), ...(CONTRATS[l.enveloppe] || [])]), meme = (a) => plat(a.nom) === plat(l.nom);
  const choix = actifs.filter((a) => (dette ? CHERES.includes(a.classe) || a.classe === "credit-auto" : !classeDe(a).dette && (types.has(a.classe) || meme(a)))).sort((a, b) => meme(b) - meme(a) || (b.classe === c) - (a.classe === c));
  const memo = cibles?.[cleSupport(l.nom)], retenue = actifs.find((a) => a.id === memo);
  if (retenue) return { choix, cible: retenue.id, conseil: retenue.id, demander: false };
  const exact = choix.filter(meme), seul = dette ? choix : exact;
  if (memo !== null && seul.length === 1) return { choix, cible: seul[0].id, conseil: seul[0].id, demander: false };
  return { choix, cible: null, conseil: (dette ? choix[0] : choix.find((a) => meme(a) || a.classe === c))?.id ?? null, demander: choix.length > 0 };
}

// Coche ou décoche : le versement est noté dans le mois et, si voulu, dans le patrimoine. cible : l'id de la ligne, null pour en créer une.
export function cocherLigne(E, m, l, { cible, id, jour = jourDe() }) {
  l.fait = !l.fait;
  if (!l.fait) return decocher(E, m, l);
  m.versements.push({ id: l.id, montant: l.montant });
  if (!E.majAuto) return;
  let a = E.actifs.find((x) => x.id === cible);
  if (!a && l.poche === "dette") return;
  if (!a) {
    const classe = classeSupport(l), dit = classeDuNom(l.nom), nom = / ou /.test(l.nom) && !dit ? PAR_ID[classe].nom : l.nom.replace(/ \(.* ou .*\)$/, "");
    a = { id: id(), classe, nom, enveloppe: l.enveloppe, plateforme: l.plateforme || "", valeur: 0, cout: l.enveloppe === "livret" ? null : 0, ...(l.qui ? { qui: l.qui } : {}) }; E.actifs.push(a); l.cree = true;
  }
  l.actif = a.id; E.cibles = { ...E.cibles, [cleSupport(l.nom)]: a.id };
  const prix = a.prix || a.prixAchat;
  if (classeDe(a).dette) { l.avant = { valeur: a.valeur }; a.valeur = Math.max(0, (a.valeur || 0) - l.montant); l.apres = { valeur: a.valeur }; }
  else { // un achat daté : la performance ne prendra jamais ce versement pour un gain
    const r = ajouterOp(a, { id: `v${l.id}`, d: jour, t: "achat", q: a.quantite > 0 && prix ? l.montant / prix : null, prix: a.quantite > 0 && prix ? prix : null, montant: l.montant }, { jour, prix: false });
    if (r.ok) remplacer(a, r.a); else if (!(a.quantite > 0)) a.valeur = (a.valeur || 0) + l.montant;
  }
  // L'argent sort du compte courant : s'il est aussi dans le patrimoine, il ne doit pas y rester.
  const compte = E.puiser === false ? null : comptes(E.actifs, a.id).sort((x, y) => y.valeur - x.valeur)[0];
  if (compte) { l.pris = { id: compte.id, montant: Math.min(compte.valeur, l.montant) }; compte.valeur -= l.pris.montant; }
}
export const comptes = (actifs, sauf) => actifs.filter((x) => x.classe === "compte-courant" && x.id !== sauf && x.valeur > 0);
function decocher(E, m, l) {
  m.versements = m.versements.filter((v) => v.id !== l.id);
  const a = E.actifs.find((x) => x.id === l.actif), pareil = (k) => (a[k] ?? null) === (l.apres?.[k] ?? null);
  if (a) {
    const r = a.ops?.some((o) => o.id === `v${l.id}`) && retirerOp(a, `v${l.id}`);
    if (r) { if (r.ok) remplacer(a, r.a); } // sinon des ventes ont suivi : l'achat reste, il se corrige dans la fiche
    else if (classeDe(a).dette) a.valeur = l.avant && pareil("valeur") ? l.avant.valeur : (a.valeur || 0) + l.montant;
    else if (l.parts && l.apres && pareil("quantite") && pareil("prixAchat")) Object.assign(a, l.avant); // rien n'a bougé depuis : retour exact
    else if (l.parts) { const q = +(a.quantite - l.parts).toFixed(10); if (a.prixAchat && l.avant?.prixAchat) a.prixAchat = q > 0 ? Math.max(0, (a.quantite * a.prixAchat - l.montant) / q) : l.avant.prixAchat; a.quantite = Math.max(0, q); }
    else { a.valeur = Math.max(0, (a.valeur || 0) - l.montant); if (a.cout) a.cout = Math.max(0, a.cout - l.montant); }
    E.cibles = { ...E.cibles, [cleSupport(l.nom)]: null }; // la prochaine fois, on repose la question
    if (l.cree && !a.valeur && !a.quantite) E.actifs = E.actifs.filter((x) => x !== a);
  }
  const compte = l.pris && E.actifs.find((x) => x.id === l.pris.id); if (compte) compte.valeur = (compte.valeur || 0) + l.pris.montant;
  for (const k of ["parts", "avant", "apres", "pris"]) delete l[k];
  l.actif = null; l.cree = false;
}
