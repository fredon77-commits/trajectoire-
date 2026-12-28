// Le DCA : le même montant, versé régulièrement, sur des supports que la personne a choisis. Ici : où elle en est, ce qu'elle versait les mois d'avant, ce que ses relevés montrent déjà, et la lecture de ses documents.
// Rien ici ne choisit un support, un montant ou une répartition à sa place.
import { somme } from "./budget.js";
import { classer, SORTES } from "./classement.js";
import { devinerClasse, ressemble } from "./rapprocher.js";
import { classeDe, enveloppeDe } from "./mouvements.js";
import { classeDuNom, classeSupport, pocheDe } from "./patrimoine.js";
import { CLASSES } from "../contenu/classes.js";
import { codeDans } from "./lecture/ecran.js";
import { FOIS, rythmeDans } from "./lecture/programme.js";
import { fermer as clore, lieuDe, ouvrir as rouvrir, ranger } from "./lieux-dca.js";

const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Où elle en est : 0 le montant, 1 et 2 la répartition, 3 la check-list. Un plan plus ancien se retrouve là où il en était. */
export const pasDe = (p) => (!p ? 0 : p.valide ? 3 : Number.isInteger(p.pas) ? Math.max(0, Math.min(2, p.pas)) : p.lignes.length ? 2 : p.montant > 0 && p.ecrit ? 1 : 0);
export const verse = (p) => somme((p?.lignes || []).filter((l) => l.fait), (l) => l.montant);

// --- ce que le relevé montre déjà ----------------------------------------------------------------------------------
const nomLigne = (l, actifs) => [l.nom, ...actifs.filter((a) => a.id === (l.actif || l.vers)).map((a) => a.nom)];
/** Les achats lus dans un relevé qui sont ceux d'une ligne du DCA -> Map(id de la ligne, [versements]). Un achat ne compte que pour une ligne. */
export function vusAuReleve(p, m, actifs = []) {
  const R = new Map(), libres = (m?.versements || []).filter((v) => v.sig && !v.ligne);
  for (const l of p?.lignes || []) { const siens = (m?.versements || []).filter((v) => v.ligne === l.id), N = nomLigne(l, actifs).filter((n) => plat(n)), T = l.fait ? [] : libres.filter((v) => plat(v.nom) && N.some((n) => ressemble(n, v.nom))); for (const v of T) libres.splice(libres.indexOf(v), 1); if (siens.length || T.length) R.set(l.id, [...siens, ...T]); }
  // Un autre nom, mais le même total, et une seule ligne possible : c'est la même. La personne le voit avant de cocher.
  const G = new Map(); for (const v of libres) if (plat(v.nom)) G.set(plat(v.nom), [...(G.get(plat(v.nom)) || []), v]);
  const vides = (p?.lignes || []).filter((l) => !l.fait && !R.has(l.id) && l.montant > 0); for (const T of G.values()) { const s = somme(T, (v) => v.montant), L = vides.filter((l) => l.montant === s); if (L.length === 1 && [...G.values()].filter((x) => somme(x, (v) => v.montant) === s).length === 1) R.set(L[0].id, T); }
  return R;
}

// --- les mois d'avant : ce qui a été versé, à côté de ce qui est prévu ce mois-ci --------------------------------------
const racine = (i) => String(i).replace(/-\d{4}-\d\d$/, "");
/** La même ligne dans un autre mois : le même versement reporté, la même ligne du patrimoine, sinon le même nom au même endroit. */
const laMeme = (l, L) => L.find((x) => racine(x.id) === racine(l.id)) || L.find((x) => (l.vers || l.actif) && [x.vers, x.actif].filter(Boolean).includes(l.vers || l.actif)) || L.find((x) => plat(x.nom) && plat(x.nom) === plat(l.nom) && (x.enveloppe || "") === (l.enveloppe || "")) || null;
const validees = (m) => (m?.plan?.valide ? m.plan.lignes.filter((l) => l.montant > 0 || l.voulu > 0) : []), prevu = (l) => l.voulu ?? l.montant;
/** Ce qu'un mois dit d'une ligne -> { montant, etat: "fait", "prevu" ou "releve" }, ou null. Sans DCA noté, les achats lus dans le relevé font foi. */
function dansMois(m, l, actifs) {
  const x = laMeme(l, validees(m)); if (x) return { montant: prevu(x), etat: x.fait ? "fait" : "prevu" }; if (m?.plan?.valide || !m?.versements?.length) return null;
  const V = vusAuReleve({ lignes: [{ ...l, fait: false, montant: 0 }] }, m, actifs).get(l.id); return V?.length ? { montant: somme(V, (v) => v.montant), etat: "releve" } : null;
}
/** Le dernier mois où un DCA a été noté, ou lu dans un relevé -> { cle, de: Map(id de la ligne, montant), partis: [les lignes d'alors qui n'y sont plus], total }, ou null. */
export function dernierDca(tous, cle, lignes, actifs = []) {
  for (const k of Object.keys(tous).filter((x) => x < cle).sort().reverse()) {
    const m = tous[k], V = validees(m), de = new Map(lignes.map((l) => [l.id, dansMois(m, l, actifs)?.montant ?? 0])); if (!V.length && ![...de.values()].some((x) => x > 0)) continue;
    const pris = new Set(lignes.map((l) => laMeme(l, V)?.id).filter(Boolean)), partis = V.filter((l) => !pris.has(l.id)).map((l) => ({ ...l, montant: prevu(l) })); return { cle: k, de, partis, total: somme([...de.values()], (x) => x) + somme(partis, (l) => l.montant) };
  }
  return null;
}
/** Mois après mois, ce qu'une ligne a reçu, du plus récent au plus ancien : [{ cle, montant, etat }]. Un mois sans rien compte 0 €, mais on ne remonte pas avant son premier versement. */
export function historiqueDca(tous, cle, l, actifs = [], n = 12) {
  const K = Object.keys(tous).filter((k) => k < cle && (validees(tous[k]).length || tous[k].versements?.length)).sort().reverse().slice(0, n), L = K.map((k) => ({ cle: k, ...(dansMois(tous[k], l, actifs) || { montant: 0, etat: "rien" }) })); while (L.length && !L.at(-1).montant) L.pop(); return L;
}

// --- lire un DCA dans ses documents ---------------------------------------------------------------------------------
// Le nom sans son code, et un livret par son vrai nom.
const LIVRETS = ["livret-a", "ldds", "lep", "livret-jeune", "pel", "cel"], nommer = (nom) => { const c = classeDuNom(nom); if (LIVRETS.includes(c)) return CLASSES.find((x) => x.id === c)?.nom || nom; const n = String(nom).replace(/\b[a-z]{2}[a-z0-9]{9}\d\b/i, "").replace(/^\W+/, "").replace(/\s+/g, " ").trim(); return /\p{L}{2}/u.test(n) ? n : String(nom); };
const ARRONDIS = /round ?ups?|saveback|arrondi/i, mois = (d) => String(d).slice(0, 7);
/** Les achats réguliers d'un relevé : [{ nom, isin, montant (par mois), fois, chaque, sur, quand }]. Le mois le mieux rempli des deux derniers fait foi, celui en cours est souvent incomplet. */
export function duReleve(ops, ctx = {}) {
  const O = classer(ops.filter((o) => o.montant < 0 && !ARRONDIS.test(`${o.type || ""} ${o.libelle}`)), ctx).filter((o) => o.genre === "epargne"), K = [...new Set(O.map((o) => mois(o.date)))].sort().slice(-2), G = new Map();
  for (const o of O) { const k = codeDans(o.libelle) || plat(o.nom), c = mois(o.date); if (!k || !K.includes(c)) continue; const g = G.get(k) ?? G.set(k, { nom: nommer(o.nom), isin: codeDans(o.libelle), par: {}, dca: false }).get(k); (g.par[c] ??= []).push(-o.montant); if (o.sorte === SORTES[1]) g.dca = true; }
  return [...G.values()].map((g) => { const [quand, L] = Object.entries(g.par).sort((a, b) => somme(b[1], (x) => x) - somme(a[1], (x) => x) || b[0].localeCompare(a[0]))[0], n = L.length, egal = L.every((x) => x === L[0]), deux = Object.keys(g.par).length > 1; return { nom: g.nom, isin: g.isin, montant: somme(L, (x) => x), unite: egal ? L[0] : null, fois: n, chaque: egal && n >= 4 && n <= 5 ? "semaine" : egal && n === 2 ? "quinzaine" : "mois", sur: g.dca || (deux && egal), quand }; });
}
/** Les lignes d'un écran de versements programmés, ramenées au mois. Un rythme trimestriel ou quotidien ne se ramène pas tout seul : la personne écrit le montant. */
export const duProgramme = (P) => P.lignes.map((x) => { const fois = x.chaque ? FOIS[x.chaque] ?? null : 1; return { nom: x.nom, isin: x.isin, montant: fois ? x.montant * fois : null, unite: x.montant, fois: fois || 1, chaque: x.chaque || "mois", sur: x.sur && !!fois, ...(x.enveloppe ? { enveloppe: x.enveloppe } : {}), ...(x.plateforme ? { plateforme: x.plateforme } : {}), ...(x.titulaire ? { titulaire: x.titulaire } : {}), ...(x.pause ? { pause: true } : {}) }; });
/** Un tableau à soi, « Nom | Montant » : une ligne par support. Une liste avec des quantités est un portefeuille, pas un DCA. */
export const duTableau = (lu) => (lu.lignes.some((l) => l.quantite > 0) ? [] : lu.lignes.filter((l) => l.valeur > 0 && l.nom).map((l) => ({ nom: l.nom, isin: l.isin || null, montant: l.valeur, unite: l.valeur, fois: 1, chaque: "mois", sur: true })));

// Un tableau fait à la main : une colonne « Nom », une colonne « Montant », et si elles y sont la fréquence, le compte, le courtier, le code ISIN. Avec une colonne de dates ou de quantités, ce n'est pas un DCA.
const COL = { nom: /^(?:nom|support|placement|libelle|titre|fonds|actif|ligne|produit|investissement|versement|ou)$|^nom /, montant: /montant|somme|par mois|mensuel|euros?|dca|versement|€|^eur$/, chaque: /frequence|rythme|periodicite/, compte: /compte|enveloppe|portefeuille/, chez: /courtier|plateforme|banque|chez|etablissement/, isin: /isin|code/, titulaire: /titulaire|proprietaire|^personne|^a qui/ }, NON = /date|quantite|\bparts\b|nombre|solde|debit|credit|valeur|prix/;
const COMPTES = [["pea", /\bpea\b/], ["cto", /compte titres|\bcto\b/], ["assurance-vie", /assurance vie|\bav\b/], ["per", /\bper\b/], ["livret", /livret|\bldds?\b|\blep\b/], ["crypto", /crypto|bitcoin/], ["crowdfunding", /crowd/], ["scpi", /\bscpi\b/]];
const sou = (s) => { const m = /^\D{0,3}(\d[\d\s\u00a0\u202f.]*?)(?:[.,](\d{1,2}))?\s*(?:€|eur|euros)?$/i.exec(String(s ?? "").trim()); return m ? +m[1].replace(/\D/g, "") * 100 + (m[2] ? +m[2].padEnd(2, "0") : 0) : null; };
/** Les lignes brutes d'un tableau -> la même forme qu'un écran de versements programmés, ou null. */
export function lireTableau(rangs) {
  const R = (rangs || []).map((r) => r.map((c) => String(c ?? "").trim())).filter((r) => r.some(Boolean)).slice(0, 400), p = (s) => plat(String(s).replace("€", " euros ")); let t = -1, C = null;
  for (let i = 0; i < Math.min(8, R.length) && !C; i++) { const T = R[i].map(p); if (T.some((x) => NON.test(x))) return null; const trouve = (k, sauf = []) => T.findIndex((x, j) => x && !sauf.includes(j) && COL[k].test(x)), nom = trouve("nom"), montant = trouve("montant", [nom]); if (nom >= 0 && montant >= 0 && sou(R[i][montant]) === null) { t = i; C = { nom, montant, chaque: trouve("chaque", [nom, montant]), compte: trouve("compte", [nom, montant]), chez: trouve("chez", [nom, montant]), isin: trouve("isin", [nom, montant]), titulaire: trouve("titulaire", [nom, montant]) }; } }
  if (!C) { const L = R.filter((r) => r.filter(Boolean).length === 2); if (L.length !== R.length || !R.length || !R.every((r) => { const V = r.filter(Boolean); return /\p{L}{2}/u.test(V[0]) && sou(V[1]) > 0; })) return null; return { dit: true, lignes: R.map((r) => r.filter(Boolean)).map(([nom, m]) => ({ nom, montant: sou(m), chaque: null, sur: true })).filter((x) => !/^(?:total|sous total)\b/.test(plat(x.nom))) }; }
  // Avec son portefeuille à côté, un support sans versement compte aussi : il se note à 0 €.
  const a = (r, k) => (C[k] >= 0 ? r[C[k]] || "" : ""), vaut = (r) => { const s = String(r[C.montant] ?? ""), v = sou(s); return v === null && !/[\p{L}\d]/u.test(s) && (a(r, "compte") || a(r, "chez")) ? 0 : v; }, L = R.slice(t + 1).filter((r) => r[C.nom] && !/^(?:total|sous total)\b/.test(plat(r[C.nom])) && (vaut(r) > 0 || (vaut(r) === 0 && (a(r, "compte") || a(r, "chez")))));
  return L.length ? { dit: true, lignes: L.map((r) => ({ nom: r[C.nom].slice(0, 60), isin: codeDans(a(r, "isin")) || codeDans(r[C.nom]) || null, montant: vaut(r), chaque: vaut(r) ? rythmeDans(a(r, "chaque")) || rythmeDans(R[t][C.montant]) : null, sur: true, ...(a(r, "titulaire") ? { titulaire: a(r, "titulaire") } : {}), enveloppe: COMPTES.find(([, x]) => x.test(p(a(r, "compte"))))?.[0] || "", plateforme: a(r, "chez") })) } : null;
}

// La même ligne lue dans deux documents ne compte qu'une fois ; la première lue garde sa place, la plus complète donne son montant.
const meme = (a, b) => (a.isin && b.isin ? a.isin === b.isin : ressemble(a.nom, b.nom) && plat(a.nom).split(" ").length > 0);
export function reunir(L) { const R = []; for (const x of L) { const i = R.findIndex((y) => meme(x, y) && ["plateforme", "enveloppe", "titulaire"].every((k) => !x[k] || !y[k] || plat(x[k]) === plat(y[k]))); if (i < 0) R.push({ ...x }); else if (!(R[i].montant > 0) || (!R[i].sur && x.sur)) R[i] = { ...R[i], ...x }; } return R; }

/** Où va cette ligne : celle du patrimoine qui lui ressemble, sinon le compte écrit sur le document. enveloppe vide : il faut demander. */
export function placer(x, actifs) {
  const F = actifs.filter((a) => { const c = classeDe(a); return c.financier && !c.dette && a.classe !== "compte-courant"; }), code = (a) => String(a.ref?.code || a.isin || "").toUpperCase(), T = F.filter((a) => (x.isin && code(a) ? code(a) === x.isin : ressemble(a.nom, x.nom))), ici = T.filter((a) => (!x.enveloppe || enveloppeDe(a) === x.enveloppe) && (!x.plateforme || !a.plateforme || plat(a.plateforme) === plat(x.plateforme)) && (!x.qui || !a.qui || a.qui === x.qui));
  if (ici.length === 1) { const a = ici[0]; return { vers: a.id, nom: a.nom, classe: a.classe, enveloppe: enveloppeDe(a) || "autre", plateforme: a.plateforme || x.plateforme || "", ...(a.qui || x.qui ? { qui: a.qui || x.qui } : {}) }; }
  const classe = devinerClasse({ nom: x.nom, isin: x.isin, quantite: 1 }, x.enveloppe) || null, G = { crypto: ["bitcoin", "ethereum", "altcoin", "stablecoin"], livret: ["livret-a", "ldds", "lep", "livret-jeune", "pel", "cel", "livret-bancaire"], "assurance-vie": ["assurance-vie", "fonds-euros"], per: ["per"], scpi: ["scpi"], metaux: ["or"], crowdfunding: ["crowdfunding-immo", "crowdlending"] }, deClasse = Object.keys(G).find((e) => G[e].includes(classe));
  // Le courtier n'a qu'un seul compte dans son patrimoine : c'est celui-là.
  const chez = x.plateforme && [...new Set(F.filter((a) => plat(a.plateforme) === plat(x.plateforme)).map(enveloppeDe))]; return { nom: x.nom, classe, enveloppe: x.enveloppe || deClasse || (chez?.length === 1 ? chez[0] : ""), plateforme: x.plateforme || "", ...(x.qui ? { qui: x.qui } : {}) };
}
/** Compare ce qui est lu au DCA du mois -> { lignes: [{ ...lue, etat, id }], reste: les lignes du DCA qu'aucun document ne montre }.
 *  etat : "neuf", "change", "pareil", "fait" (versé, on n'y touche pas), "range" (versé, on note seulement chez qui c'est), "la" (déjà dans son patrimoine, sans versement : rien à noter). */
export function comparer(p, lues, actifs) {
  const P = [...(p?.lignes || []), ...(p?.garde || [])], pris = new Set(), ou = (y) => lieuDe(y, actifs), pareil = (a, b) => !a || !b || plat(a) === plat(b), lignes = lues.map((x) => { const o = placer(x, actifs), libre = P.filter((y) => !pris.has(y.id)), memes = libre.filter((y) => ressemble(y.nom, o.nom) && (!x.enveloppe || !y.enveloppe || y.enveloppe === x.enveloppe) && pareil(x.plateforme, ou(y).plateforme) && pareil(x.qui, ou(y).qui)), l = libre.find((y) => o.vers && (y.vers === o.vers || y.actif === o.vers)) || memes.find((y) => y.enveloppe === o.enveloppe) || memes[0]; if (l) pris.add(l.id); return { ...x, ...o, ...(l ? { id: l.id, avant: l.montant, enveloppe: x.enveloppe || l.enveloppe || o.enveloppe } : {}), etat: !l ? (x.montant === 0 && o.vers ? "la" : "neuf") : l.fait ? (x.plateforme && !ou(l).plateforme ? "range" : "fait") : l.montant === x.montant ? "pareil" : "change" }; });
  return { lignes, reste: (p?.lignes || []).filter((l) => !pris.has(l.id) && (l.montant > 0 || l.fait)) };
}
/** Écrit le DCA : les montants lus remplacent ceux du plan, les nouvelles lignes s'ajoutent, celles à retirer partent. Un versement déjà coché ce mois-ci ne bouge pas. Rend le plan. */
export function ecrire(p, choisies, { id, retirer = [], E = null }) {
  if (p) p = rouvrir(p); const lignes = (p?.lignes || []).filter((l) => l.fait || !retirer.includes(l.id)).map((l) => ({ ...l }));
  for (const x of choisies) {
    if (!(x.montant >= 0) || x.montant === null) continue; const la = lignes.find((y) => y.id === x.id), lieu = { enveloppe: x.enveloppe || la?.enveloppe || "autre", plateforme: x.plateforme || "", qui: x.qui || la?.qui || "" };
    // Chez qui, et à qui : on le note seulement là où la personne ne l'avait pas dit.
    if (la && x.plateforme && E && !lieuDe(la, E.actifs).plateforme) ranger(E, { lignes }, [la.id], lieu); if (x.etat === "range") continue; const fois = FOIS[x.chaque] > 1 && x.fois === FOIS[x.chaque] ? { fois: x.fois } : {}; const l = lignes.find((y) => y.id === x.id); if (l?.fait) continue; if (l) { Object.assign(l, fois, { montant: x.montant, fixe: true }); if (x.montant) delete l.veille; else l.veille = true; delete l.base; if (x.enveloppe) l.enveloppe = x.enveloppe; if (!l.plateforme && x.plateforme) l.plateforme = x.plateforme; continue; }
    const n = { id: id(), nom: x.nom, enveloppe: x.enveloppe || "autre", plateforme: x.plateforme || (x.enveloppe === "livret" ? "Ma banque" : ""), montant: x.montant, ...fois, ...(x.montant ? { fixe: true } : { veille: true }), fait: false, actif: null, ...(x.vers ? { vers: x.vers } : {}), ...(x.qui ? { qui: x.qui } : {}), ...(x.classe ? { classe: x.classe } : {}) }; n.poche = pocheDe(classeSupport(n), n.nom) || null; lignes.push(n);
  }
  const montant = somme(lignes, (l) => l.montant); const q = { rythme: "mois", ...p, montant, lignes, ecrit: true, perso: true, valide: false, pas: 2 }; return montant > 0 ? clore(q) : q;
}
