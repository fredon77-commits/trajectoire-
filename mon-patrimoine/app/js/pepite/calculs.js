// Les petits calculs posés d'un trait : une opération nue, un prix moyen, la hausse qu'il faut après une baisse, un coupon, un écart de frais.
// calcul(phrase) -> { texte } ou null. Seulement ses nombres à elle, et tous ceux de la phrase : s'il en reste un de côté, elle ne calcule pas.
import { reperer, sans } from "./nombres.js";
import { eur as ecrire } from "../ui.js";

const N = "(\\d{1,3}(?: \\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)", E = "(?: ?(?:€|euros?|e|balles)(?![a-z]))?", lit = (x) => parseFloat(x.replace(/ /g, "").replace(",", ".")), eur = (x) => ecrire(Math.round(x * 100), { clair: true });
const net = (x, d = 4) => (x < 0 ? "−" : "") + Math.abs(+x.toFixed(d)).toLocaleString("fr-FR", { maximumFractionDigits: d }), dire = (texte) => ({ texte });
/** « cinquante », « deux euros » : les nombres dits en lettres passent en chiffres, le reste ne bouge pas. */
function chiffrer(phrase) {
  let p = String(phrase ?? ""); for (const x of reperer(p).reverse()) { const dit = p.slice(x.debut, x.fin), v = x.type === "montant" ? x.centimes / 100 : x.type === "nombre" || x.type === "taux" ? x.valeur : null; if (v === null || /\d/.test(dit)) continue; p = `${p.slice(0, x.debut)}${String(v).replace(".", ",")}${x.type === "taux" ? " %" : x.devise ? " euros" : ""}${p.slice(x.fin)}`; }
  return sans(p).replace(/[’']/g, " ").replace(/pour ?cents?\b/g, "%").replace(/[\u00a0\u202f\s]+/g, " ").trim();
}
const nombres = (s) => [...s.matchAll(new RegExp(N, "g"))].map((x) => lit(x[1]));

/* --- une opération nue --- */
const POSE = /\b(?:combien|cb|calcule\w*|calcul|resultat|egale?|ca (?:fait|donne)|font)\b|=|\?/, SIGNES = [[/\b(?:multiplies? par|fois)\b/g, "*"], [/\bdivises? (?:par|en)\b/g, "/"], [/\bplus\b/g, "+"], [/\bmoins\b/g, "-"], [/[×]/g, "*"], [/[÷:]/g, "/"], [/[−–]/g, "-"]];
function operation(s) {
  let t = s; for (const [de, en] of SIGNES) t = t.replace(de, en); t = t.replace(/(\d) ?x ?(?=[\d(])/g, "$1*"); const pose = POSE.test(t);
  t = t.replace(/\b(?:et|si|je|tu|peux|pepite|dis|moi|stp|svp|combien|cb|calcule\w*|me|calcul|le|resultat|de|est|egale?|ca|fait|donne|font|chez toi|c|quoi|alors)\b/g, " ").replace(/[=?!.]+\s*$/g, " ").replace(/=/g, " ").replace(/(\d) (?=\d{3}(?!\d))/g, "$1").replace(/,/g, ".").replace(/\s+/g, "");
  if (!/^[\d.+\-*/()]+$/.test(t) || !/\d[+\-*/]+\(?\d/.test(t) || (!pose && !/\*/.test(t)) || t.length > 80) return null;
  let i = 0; const facteur = () => { if (t[i] === "-") { i++; return -facteur(); } if (t[i] === "(") { i++; const v = somme(); if (t[i] !== ")") throw 0; i++; return v; } const m = /^\d+(?:\.\d+)?/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
  const produit = () => { let v = facteur(); while (t[i] === "*" || t[i] === "/") { const o = t[i++], w = facteur(); if (o === "/" && !w) throw 1; v = o === "*" ? v * w : v / w; } return v; }, somme = () => { let v = produit(); while (t[i] === "+" || t[i] === "-") { const o = t[i++], w = produit(); v = o === "+" ? v + w : v - w; } return v; };
  try { const v = somme(); if (i !== t.length || !Number.isFinite(v) || Math.abs(v) > 1e15) return null; const cents = /\.\d\d(?!\d)/.test(t) && !/\.\d{3}/.test(t), prix = (x) => (cents && x % 1 ? net(x, 6).replace(/,(\d)$/, ",$10") : net(x, 6)), beau = t.replace(/\d+(?:\.\d+)?/g, (x) => prix(+x)).replace(/\*/g, " × ").replace(/\//g, " ÷ ").replace(/\+/g, " + ").replace(/(?<=[\d)])-/g, " − "), arrondi = Math.abs(v - +v.toFixed(4)) > 1e-9; return dire(`${beau} ${arrondi ? "≈" : "="} ${arrondi ? net(v) : prix(+v.toFixed(4))}.`); } catch (e) { return e === 1 ? dire("On ne peut pas diviser par zéro : il n’y a pas de résultat.") : null; }
}

/* --- les calculs de placement --- */
const PAIRE = new RegExp(`${N} ?(?:(?:de plus|autres?|nouvelles?|parts?|actions?|titres?|jetons?|unites?|btc|eth) ?){0,3}(?:a|@|au cours de|au prix de|pour) ?${N}${E}(?: (?:piece|l une?|chacune?|la part|l unite))?`, "g");
function prixMoyen(s) {
  if (!/\b(?:prix (?:d achat )?moyen|prix de revient|pru|moyenne|moyen)\b/.test(s)) return null; const P = [...s.matchAll(PAIRE)].map((x) => [lit(x[1]), lit(x[2])]); if (P.length < 2 || nombres(s).length !== P.length * 2 || P.some(([q, p]) => !(q > 0) || !(p > 0))) return null;
  const q = P.reduce((n, x) => n + x[0], 0), t = P.reduce((n, x) => n + x[0] * x[1], 0); return dire(`Tu aurais ${net(q, 6)} parts pour ${eur(t)} : un prix moyen de ${eur(t / q)}. C’est sans les frais d’achat.`);
}
function remonter(s) {
  const L = nombres(s).filter((x) => x > 0); if (L.length !== 1 || !(L[0] > 0 && L[0] < 100) || !/\d ?%/.test(s) || !/\b(?:pertes?|perdu\w*|perds|baiss\w*|chut\w*|recul\w*|en moins|moins|tomb\w*)\b|- ?\d/.test(s) || !/\b(?:remont\w*|hausse|regagn\w*|revenir|retrouver|recuper\w*|rattrap\w*|monter|remonte)\b/.test(s) || !/\b(?:zero|equilibre|depart|mise|niveau|initiale?|prix d achat|perte|combler|effacer|annuler|retrouver|recuper\w*|rattrap\w*|regagn\w*)\b/.test(s)) return null;
  const p = L[0], h = (p / (100 - p)) * 100; return dire(`Après une baisse de ${net(p, 2)} %, il faut une hausse de ${net(h, 1)} % pour revenir au point de départ. C’est plus que la baisse, car la hausse part d’une somme plus petite.`);
}
function coupon(s) {
  const x = new RegExp(`${N} (?:titres?|actions?|parts?)\\b.*\\b(?:coupons?|dividendes?)\\b[^\\d]{0,12}${N}`).exec(s) || null; if (!x || nombres(s).length !== 2 || /%/.test(s) || !/\b(?:combien|cb|ca (?:me )?fait|calcul\w*|total|touche\w*|recoi\w*)\b/.test(s)) return null; const n = lit(x[1]), c = lit(x[2]); return dire(`${net(n, 6)} titres à ${eur(c)} chacun : ${eur(n * c)}, avant impôt.`);
}
function ecartFrais(s) {
  if (!/\bfrais\b/.test(s)) return null; const x = new RegExp(`${N} ?%? (?:de frais |de frais par an )?(?:contre|au lieu de|vs|versus|ou|et|plutot que) ${N} ?%?(?: de frais)?(?: par an)? .*?\\bsur ${N}${E}`).exec(s); if (!x || nombres(s).length !== 3) return null;
  const [a, b, c] = [lit(x[1]), lit(x[2]), lit(x[3])]; if (a > 10 || b > 10 || c < 50 || a === b) return null; return dire(`Sur ${eur(c)}, ${net(a, 3)} % de frais font ${eur((c * a) / 100)} par an, et ${net(b, 3)} % font ${eur((c * b) / 100)}. L’écart : ${eur((c * Math.abs(a - b)) / 100)} par an.`);
}
const PAR = { jour: 365, semaine: 52, mois: 12, an: 1 };
function ordres(s) {
  const x = new RegExp(`${N} (ordres?|allers?[ -]?retours?|trades?|transactions?)\\b.{0,12}?\\b(?:par|chaque|/) ?(jour|semaine|mois|an)\\b.*?${N}${E}`).exec(s); if (!x || nombres(s).length !== 2 || /%/.test(s) || !/\b(?:frais|cout\w*|mange\w*|combien|cb)\b/.test(s)) return null;
  const n = lit(x[1]), tour = /retour/.test(x[2]) && /\bordres?\b/.test(s), k = tour ? n * 2 : n, f = lit(x[4]), u = x[3]; return dire(`${tour ? `${net(n)} allers-retours, c’est ${net(k)} ordres : un achat et une vente à chaque fois. ` : ""}${net(k)} × ${eur(f)}, ça fait ${eur(k * f)} de frais par ${u}${u === "an" ? "" : `, soit ${eur(k * f * PAR[u])} par an`}.`);
}
function pourcent(s) {
  if (!/\b(?:combien|cb|quel\w*|ca (?:fait|donne)|c est) ?(?:de |en |comme )?(?:%|pourcentage|pourcents?)|\ben (?:%|pourcentage|pourcents?)|\bquel pourcentage\b/.test(s) || nombres(s).length !== 2) return null;
  let x = new RegExp(`\\bde ${N}${E} (?:a|vers) ${N}`).exec(s); if (x) { const a = lit(x[1]), b = lit(x[2]), v = ((b - a) / a) * 100; return a > 0 ? dire(`De ${net(a)} à ${net(b)}, c’est ${v > 0 ? "+" : ""}${net(v, 2)} %.`) : null; }
  x = new RegExp(`${N}${E} (?:sur|par rapport a) (?:un total de )?${N}`).exec(s); if (x && lit(x[2]) > 0) return dire(`${net(lit(x[1]))} sur ${net(lit(x[2]))}, c’est ${net((lit(x[1]) / lit(x[2])) * 100, 2)} %.`); return null;
}
// « 100 euros à 10 % par semaine, ça fait combien dans un an ? » : le calcul, et surtout ce qu'il cache.
const FOU = { jour: 0.2, semaine: 1, mois: 3 };
function promesse(s) {
  const x = new RegExp(`${N}${E}.{0,25}?${N} ?% (?:par|chaque|/|la|le) ?(jour|semaine|mois)\\b`).exec(s); if (!x || nombres(s).length !== 2 || !/\b(?:un an|une annee|l annee|fin d annee|combien|cb)\b/.test(s)) return null; const c = lit(x[1]), t = lit(x[2]), u = x[3]; if (t < FOU[u]) return null; const f = c * (1 + t / 100) ** PAR[u];
  return { ...dire(`Sur le papier, ${eur(c)} à ${net(t, 2)} % par ${u} pendant un an, ${f < 1e9 ? `ça ferait ${eur(f)}` : "ça ferait des milliards"}. En vrai, personne ne tient ce rythme : quand quelqu’un le promet, c’est presque toujours une arnaque, et le viser peut faire tout perdre très vite.`), suites: ["reperer-arnaque"] };
}

export function calcul(phrase) {
  if (!/\d/.test(phrase) && !reperer(String(phrase ?? "")).length) return null; const s = chiffrer(phrase); if (s.length > 260) return null;
  for (const f of [prixMoyen, remonter, coupon, ecartFrais, ordres, pourcent, promesse]) { const r = f(s); if (r) return r; } if (/€|\beuros?\b/.test(s)) return null; const tete = /^([\d.,+\-*/() ×÷x]+?) (?:chez toi |pour toi )?(?:ca|c|cela) (?:fait|donne|est)\b/.exec(s); return operation(s) || (tete && operation(`${tete[1]} = ?`));
}
