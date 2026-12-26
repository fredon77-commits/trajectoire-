// Fabrique les listes de la recherche d'actifs, dans app/donnees/ : node outils/catalogue.mjs <dossier>
// <dossier> contient equities.bz2, etfs.bz2 et cryptos.bz2, à prendre dans le dossier « compression » de https://github.com/JerBouma/FinanceDatabase (licence MIT).
// Une ligne : type et notoriété (« p0 »), nom, ISIN, symboles, séparés par des tabulations.
// À refaire de temps en temps. Aucun cours là-dedans : seulement des noms, des codes et des places.
// Retirés exprès : les codes CUSIP, et tous les ISIN qui en contiennent un (États-Unis, Canada, Caïmans, Bermudes… : codes sous licence payante).
import { execFileSync } from "node:child_process"; import { writeFileSync, mkdirSync } from "node:fs"; import { join } from "node:path"; import { fileURLToPath } from "node:url"; import { gzipSync } from "node:zlib";

const dossier = process.argv[2], sortie = fileURLToPath(new URL("../app/donnees/", import.meta.url)); if (!dossier) throw new Error("Donne le dossier qui contient equities.bz2, etfs.bz2 et cryptos.bz2.");
function* lignes(t) { // un CSV avec des guillemets et des retours à la ligne dans les champs
  let champ = "", L = [], dans = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dans) { if (c !== '"') champ += c; else if (t[i + 1] === '"') { champ += '"'; i++; } else dans = false; }
    else if (c === '"') dans = true; else if (c === ",") { L.push(champ); champ = ""; } else if (c === "\n") { L.push(champ.replace(/\r$/, "")); yield L; L = []; champ = ""; } else champ += c;
  }
  if (champ || L.length) { L.push(champ); yield L; }
}
const lire = (f) => { const [tete, ...R] = lignes(execFileSync("bzip2", ["-dc", join(dossier, f)], { maxBuffer: 2 ** 30 }).toString("utf8")); return R.filter((r) => r.length === tete.length).map((r) => Object.fromEntries(tete.map((k, i) => [k, r[i].trim()]))); };

// Les places, de la plus utile à un particulier en France à la moins utile : à nom égal, la première donne le symbole affiché.
const EUROPE = ["XPAR", "ALXP", "XAMS", "XBRU", "XETR", "XMIL", "XMAD", "XLIS", "XDUB", "XHEL", "XWBO", "XSWX", "XLON", "XSTO", "XCSE", "XOSL", "XWAR", "XATH", "XPRA", "XBUD", "XICE"], USA = ["XNAS", "XNYS", "ARCX", "XASE", "BATS"], PLACES = [...EUROPE, ...USA];
const EEE = new Set("France Germany Netherlands Belgium Italy Spain Portugal Ireland Finland Austria Sweden Denmark Norway Poland Greece Luxembourg Hungary Iceland Romania Bulgaria Croatia Slovenia Slovakia Estonia Latvia Lithuania Malta Cyprus Liechtenstein".split(" ").concat("Czech Republic", "Czechia"));
const TAILLES = ["Mega Cap", "Large Cap", "Mid Cap", "Small Cap", "Micro Cap", "Nano Cap"], net = (s) => s.replace(/[\t\n\r]+/g, " ").replace(/ {2,}/g, " ").trim();
const valide = (isin) => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin) && [...[...isin].map((c) => parseInt(c, 36)).join("")].reverse().reduce((s, c, i) => { const n = +c * (i % 2 ? 2 : 1); return s + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
const interdit = (isin) => /^(US|CA)/.test(isin), cache = (isin) => /^(US|CA|PR|VI|BM|KY|VG|MH|LR|PA|BS|AN|CW|BB|BZ|AG|VC|TC)/.test(isin);

function titres(f, etf) {
  const G = new Map();
  for (const x of lire(f)) {
    const r = PLACES.indexOf(x.mic); if (r < 0 || !x.name || !x.symbol || /\.IL$/.test(x.symbol) || /^(true|1)$/i.test(x.delisted)) continue;
    const isin = valide(x.isin) ? x.isin : "", nom = net(x.name), cle = isin || `${nom.toLowerCase()}|${USA.includes(x.mic) ? "us" : x.symbol}`, g = G.get(cle);
    // Une entreprise américaine garde son symbole américain, même si elle est aussi cotée en Europe.
    const rang = interdit(isin) ? (USA.includes(x.mic) ? r - 100 : r) : r, t = TAILLES.indexOf(x.market_cap), un = { nom, isin, sym: x.symbol, rang, taille: t < 0 ? 9 : t, pays: x.country || "", us: USA.includes(x.mic), dev: x.currency, groupe: `${x.category_group} ${x.category}` };
    if (!g) G.set(cle, { ...un, syms: [x.symbol], places: 1, eur: x.currency === "EUR" }); else { const syms = [...new Set([...g.syms, x.symbol])]; G.set(cle, { ...(rang < g.rang ? un : g), taille: Math.min(g.taille, un.taille), syms, places: g.places + 1, eur: g.eur || x.currency === "EUR" }); }
  }
  // code du type : a action, p action d'une entreprise de l'Espace économique européen, e ETF, o or papier, l produit à levier ou inversé, r obligations, m monétaire
  const type = (g) => {
    if (!etf) return EEE.has(g.pays) ? "p" : "a"; const n = g.nom;
    if (/(^|[\s(])(-\d(\.\d+)?x|[2-5](\.\d+)?x)\b|\bleveraged?\b|\binverse\b|\bultra(pro)?short\b|\bbear\b/i.test(n) || (/\bshort\b/i.test(n) && !/term|duration|matur|bond|treasur|credit|gilt|dated|yield|corp|income|govt|government|aggregate/i.test(n))) return "l";
    if (/\b(physical(ly)?|xetra|euwax)[ -](swiss )?gold\b|\bgold (bullion|etc)\b|^wisdomtree gold$/i.test(n)) return "o";
    return /money market|overnight|€str|\bestr\b|eonia/i.test(`${n} ${g.groupe}`) ? "m" : /fixed income|bond/i.test(g.groupe) ? "r" : "e";
  };
  // Notoriété, de 0 (très connu) à 9 : la taille pour une entreprise, le nombre de places où il est coté pour un ETF. Les produits à levier passent toujours en dernier.
  const connu = (g) => (g.t === "l" ? 9 : etf ? (g.us ? 7 : Math.max(0, Math.min(8, 7 - g.places - (/\bPEA\b/.test(g.nom) ? 3 : 0) - (g.eur ? 1 : 0) + (g.isin ? 0 : 3)))) : [0, 1, 3, 5, 7, 8][g.taille] ?? 8);
  const L = [...G.values()].map((g) => { const x = { ...g, us: g.rang < 0 || g.rang >= EUROPE.length }; x.t = type(x); return { ...x, connu: connu(x) }; }).sort((a, b) => a.connu - b.connu || a.rang - b.rang || a.nom.length - b.nom.length || (a.nom < b.nom ? -1 : 1));
  // Le symbole affiché d'abord, puis deux autres au plus.
  const texte = (g) => [g.t + g.connu, g.nom, cache(g.isin) ? "" : g.isin, [g.sym, ...g.syms.filter((s) => s !== g.sym)].slice(0, 3).join(" ")].join("\t"); return { europe: L.filter((g) => !g.us).map(texte), usa: L.filter((g) => g.us).map(texte) };
}
const STABLES = new Set("USDT USDC DAI EURC EURT EURS USDE FDUSD PYUSD TUSD USDP GUSD USDD FRAX LUSD USDS BUSD RLUSD USD1 EURI EURCV".split(" ")), ALIAS = { GRAM: "TON" }, CONNUES = "BTC ETH USDT BNB SOL USDC XRP DOGE ADA TRX AVAX LINK GRAM DOT LTC BCH XLM ATOM UNI AAVE NEAR SUI HYPE PAXG EURC".split(" ");
function cryptos() {
  const G = new Map(); for (const x of lire("cryptos.bz2")) if (x.cryptocurrency && (!G.has(x.cryptocurrency) || x.currency === "EUR")) G.set(x.cryptocurrency, net(x.name.replace(new RegExp(`\\s+${x.currency}$`), "")));
  const r = (s) => { const i = CONNUES.indexOf(s); return i < 0 ? 99 : i; }; return [...G].sort(([a, n], [b, m]) => r(a) - r(b) || (n < m ? -1 : 1)).map(([s, n]) => [(s === "BTC" ? "b" : s === "ETH" ? "h" : STABLES.has(s) ? "s" : "c") + (r(s) < 9 ? 0 : r(s) < 99 ? 1 : 6), n, "", ALIAS[s] ? `${s} ${ALIAS[s]}` : s].join("\t"));
}
const a = titres("equities.bz2", false), e = titres("etfs.bz2", true), F = { cryptos: cryptos(), "etf-europe": e.europe, "actions-europe": a.europe, "actions-usa": a.usa, "etf-usa": e.usa };
mkdirSync(sortie, { recursive: true });
for (const [n, L] of Object.entries(F)) { const t = L.join("\n"); if (t.split("\n").some((l) => cache(l.split("\t")[2]))) throw new Error(`Code sous licence resté dans ${n}`); writeFileSync(join(sortie, `${n}.txt`), t); console.log(`${n} : ${L.length} lignes, ${Math.round(t.length / 1024)} Ko, ${Math.round(gzipSync(t).length / 1024)} Ko compressés`); }
