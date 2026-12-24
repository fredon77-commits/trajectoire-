// La recherche d'un actif : d'abord les types de placement (toujours là), puis les titres et les cryptos (listes de app/donnees/, faites par outils/catalogue.mjs).
//
// ouvrir() : charge les listes, à appeler quand l'écran de recherche s'ouvre. Rend une promesse ; surProgres est appelée à chaque liste prête.
// chercher(texte, { max = 20 }) -> [{ id, nom, classe, code, symbole, ref: { type, code } | null, enveloppes, detail, saisir }], immédiat. [] si rien.
//   enveloppes : [] quand on ne sait pas laquelle accepte ce titre. saisir : true pour un type (« SCPI ») : le nom reste à écrire.
//   classe : null quand la personne a tapé un code ISIN que les listes ne connaissent pas.
// chercherChezMoi(E, texte) -> [actif], les lignes déjà saisies. etat() -> "vide" | "charge" | "pret" | "partiel" (une liste n'a pas pu s'ouvrir).
import { CLASSES, GROUPES } from "../contenu/classes.js";

const LISTES = ["cryptos", "etf-europe", "actions-europe", "actions-usa", "etf-usa"];
const TYPES = { a: ["action", "Action", ["cto"]], p: ["action", "Action", ["pea", "cto"]], e: ["etf", "ETF", []], r: ["obligations", "ETF d’obligations", []], m: ["monetaire", "ETF monétaire", []], o: ["or-papier", "Or coté en bourse", []], l: ["derives", "Produit à effet de levier ou inversé", []], b: ["bitcoin", "Crypto", ["crypto"]], h: ["ethereum", "Crypto", ["crypto"]], s: ["stablecoin", "Crypto stable", ["crypto"]], c: ["altcoin", "Crypto", ["crypto"]] };
// Ce que les gens tapent pour un type de placement, en plus de son nom.
const MOTS = {
  scpi: "une scpi pierre papier immobilier parts", "unites-de-compte": "un fonds de mon assurance vie uc opcvm sicav fcp support", "fonds-euros": "un fonds en euros euro garanti", fonds: "un fonds opcvm sicav fcp", etf: "tracker trackers indiciel msci world cac sp nasdaq", action: "une action bourse titre entreprise", pee: "epargne salariale entreprise fcpe interessement participation", perco: "pereco epargne salariale retraite", per: "retraite plan epargne",
  or: "piece pieces lingot napoleon krugerrand physique", argent: "piece pieces lingot metal", residence: "maison appartement logement principale", locatif: "appartement studio location loyer", lep: "livret epargne populaire", ldds: "livret developpement durable", cel: "compte epargne logement", pel: "plan epargne logement", "crowdfunding-immo": "financement participatif immobilier", crowdlending: "pret participatif entreprises", "private-equity": "capital investissement non cote", opci: "immobilier", voiture: "auto vehicule", "compte-a-terme": "cat depot", structure: "autocall produit", altcoin: "crypto cryptomonnaie", bitcoin: "crypto cryptomonnaie btc", ethereum: "crypto cryptomonnaie eth",
};
// Minuscules, sans accent ; tout signe sépare (« L’Oréal » devient « l oreal »), sauf l'esperluette qui colle (« s&p » devient « sp »).
export const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "").replace(/œ/g, "oe").replace(/[^a-z0-9€$]+/g, " ").trim();
const GROUPE = Object.fromEntries(GROUPES.map((g) => [g.id, g.nom]));
const FIXES = CLASSES.map((c) => ({ cle: ` ${plat(`${c.nom} ${MOTS[c.id] || ""}`)} `, nom: ` ${plat(c.nom)} `, r: { id: `classe:${c.id}`, nom: c.nom, classe: c.id, code: null, symbole: null, ref: null, enveloppes: [], detail: c.dette ? "Crédit ou dette" : GROUPE[c.groupe] || "Placement", saisir: true } }));

let L = [], K = [], N = [], mots = new Set(), situation = "vide", enCours = null; // L : les lignes brutes, K : prêtes à comparer, N : notoriété, 0 très connu
// Par petits paquets : l'écran répond entre deux, même sur un téléphone lent.
async function ajouter(texte) {
  const T = texte.split("\n");
  for (let i = 0; i < T.length; i += 800) { for (const l of T.slice(i, i + 800)) { if (l[2] !== "\t") continue; const k = plat(l.slice(3)); L.push(l); N.push(+l[1]); K.push(` ${k} `); for (const x of k.split(" ")) if (x.length > 2 && !/^\d/.test(x)) mots.add(x); } await new Promise((r) => setTimeout(r)); }
}
export const etat = () => situation;
const lireListe = async (n) => { const r = await fetch(`donnees/${n}.txt`); if (!r.ok) throw new Error(n); return r.text(); };
export function ouvrir(surProgres, lire = lireListe) {
  if (situation === "pret") return Promise.resolve(situation); if (enCours) return enCours; situation = "charge"; L = []; K = []; N = []; mots = new Set();
  return (enCours = (async () => {
    let rate = 0; for (const n of LISTES) { try { await ajouter(await lire(n)); surProgres?.(n); } catch { rate++; } } // une à la fois : l'écran reste fluide
    situation = rate ? "partiel" : "pret"; enCours = null; return situation;
  })());
}
const fiche = (l) => { const [t, nom, isin, syms] = l.split("\t"), [classe, quoi, enveloppes] = TYPES[t[0]] || TYPES.a, symbole = syms.split(" ")[0], crypto = "bhsc".includes(t[0]); return { id: crypto ? `crypto:${symbole}` : `titre:${isin || symbole}`, nom, classe, code: isin || symbole, symbole, ref: crypto ? { type: "crypto", code: symbole } : isin ? { type: "isin", code: isin } : null, enveloppes: /\bPEA\b/.test(nom) ? ["pea"] : enveloppes, detail: `${quoi} · ${isin || symbole}`, saisir: false }; };

// Une lettre en trop, en moins, changée, ou deux lettres inversées. debut : le mot de la liste peut continuer.
export function presque(a, b) {
  const n = a.length; if (n < 4 || b.length < n - 1) return false; let i = 0; while (i < n && a[i] === b[i]) i++; if (i === n) return true;
  const suite = (x, y) => b.startsWith(a.slice(x), y); return suite(i + 1, i + 1) || suite(i + 1, i) || suite(i, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && suite(i + 2, i + 2));
}
const voisins = (m, S) => { const R = []; for (const x of S) if (presque(m, x)) { R.push(` ${x}`); if (R.length > 30) break; } return R; };
// Q : pour chaque mot tapé, les débuts de mots acceptés. Un code exact d'abord, puis la notoriété, avec un bonus au nom qui commence comme la recherche.
function trier(Q, p, max) {
  const R = Array.from({ length: 16 }, () => []), entier = ` ${p} `, debut = ` ${p}`, code = !p.includes(" ") || /^[a-z0-9]+ [a-z]{1,3}$/.test(p);
  for (let i = 0; i < K.length; i++) {
    const k = K[i]; let ok = true; for (const q of Q) { let vu = false; for (const m of q) if (k.includes(m)) { vu = true; break; } if (!vu) { ok = false; break; } } if (!ok) continue;
    const t = k.includes(entier), r = t && code && L[i].toLowerCase().indexOf(p.replace(" ", "."), L[i].indexOf("\t", 3)) > 0 ? 0 : 1 + N[i] + (k.startsWith(debut) ? 0 : t ? 2 : 4); if (R[r].length < max) R[r].push(i);
  }
  return R.flat().slice(0, max);
}
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
export const isinValide = (s) => ISIN.test(s) && [...[...s].map((c) => parseInt(c, 36)).join("")].reverse().reduce((t, c, i) => { const n = +c * (i % 2 ? 2 : 1); return t + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;

export function chercher(texte, { max = 20 } = {}) {
  const p = plat(texte); if (!p) return [];
  const m = p.split(" "), types = FIXES.map((f, i) => [f, i]).filter(([f]) => m.every((x) => f.cle.includes(` ${x}`))).sort(([a, i], [b, j]) => b.nom.startsWith(` ${p}`) - a.nom.startsWith(` ${p}`) || i - j).map(([f]) => f.r);
  const Q = m.map((x) => [` ${x}`, ...(/^[a-z]{2,}\d+$/.test(x) ? [` ${x.replace(/(\d+)$/, " $1")}`] : [])]); let R = trier(Q, p, max); // « sp500 » vaut « sp 500 »
  if (!R.length && !types.length) {
    const flous = m.filter((x) => x.length > 3 && !mots.has(x)), F = flous.length ? flous : m.filter((x) => x.length > 3); // les mots inconnus d'abord : ce sont eux les fautes
    if (K.length && F.length) R = trier(m.map((x, i) => [...Q[i], ...(F.includes(x) ? voisins(x, mots) : [])]).sort((a, b) => a.length - b.length), p, max);
    types.push(...FIXES.filter((f) => m.every((x) => f.cle.includes(` ${x}`) || f.cle.split(" ").some((y) => presque(x, y)))).map((f) => f.r));
  }
  const code = String(texte).toUpperCase().replace(/\s/g, ""); if (!R.length && isinValide(code)) return [{ id: `titre:${code}`, nom: "", classe: null, code, symbole: null, ref: { type: "isin", code }, enveloppes: [], detail: `Code ISIN ${code}`, saisir: true }];
  // Un type nommé exactement passe devant ; sinon les titres d'abord, avec quelques types à la suite.
  const titres = R.map((i) => fiche(L[i])), net = types.filter((t) => plat(t.nom).startsWith(p)), autres = types.filter((t) => !net.includes(t)); return [...net.slice(0, 4), ...titres, ...autres.slice(0, titres.length ? 3 : max)].slice(0, max);
}
export function chercherChezMoi(E, texte) {
  const m = plat(texte).split(" ").filter(Boolean); if (!m.length) return []; const nom = Object.fromEntries(CLASSES.map((c) => [c.id, c.nom]));
  return E.actifs.filter((a) => { const k = ` ${plat(`${a.nom} ${nom[a.classe] || ""} ${a.plateforme || ""} ${a.enveloppe || ""} ${a.ref?.code || ""}`)} `; return m.every((x) => k.includes(` ${x}`) || (x.length > 3 && k.split(" ").some((y) => presque(x, y)))); });
}
