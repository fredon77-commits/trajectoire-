// Les petits calculs posés d'un trait : une opération nue, un prix moyen, la hausse qu'il faut après une baisse, un coupon, un écart de frais.
// calcul(phrase) -> { texte } ou null. Seulement ses nombres à elle, et tous ceux de la phrase : s'il en reste un de côté, elle ne calcule pas.
import { reperer, sans } from "./nombres.js";
import { eur as ecrire } from "../ui.js";

const N = "(\\d{1,3}(?: \\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)", E = "(?: ?(?:€|euros?|e|balles)(?![a-z]))?", lit = (x) => parseFloat(x.replace(/ /g, "").replace(",", ".")), eur = (x) => ecrire(Math.round(x * 100), { clair: true });
const net = (x, d = 4) => (x < 0 ? "−" : "") + Math.abs(+x.toFixed(d)).toLocaleString("fr-FR", { maximumFractionDigits: d }), dire = (texte) => ({ texte });
/** « cinquante », « deux euros » : les nombres dits en lettres passent en chiffres, le reste ne bouge pas. */
export function chiffrer(phrase) {
  let p = String(phrase ?? ""); for (const x of reperer(p).reverse()) { const dit = p.slice(x.debut, x.fin), v = x.type === "montant" ? x.centimes / 100 : x.type === "nombre" || x.type === "taux" ? x.valeur : null; if (v === null || /\d/.test(dit)) continue; p = `${p.slice(0, x.debut)}${String(v).replace(".", ",")}${x.type === "taux" ? " %" : x.devise ? " euros" : ""}${p.slice(x.fin)}`; }
  return sans(p).replace(/(?<=[a-z])-(?=[a-z])/g, " ").replace(/[’']/g, " ").replace(/pour ?cents?\b/g, "%").replace(/[\u00a0\u202f\s]+/g, " ").trim();
}
const nombres = (s) => [...s.matchAll(new RegExp(N, "g"))].map((x) => lit(x[1]));

/* --- une opération nue --- */
const POSE = /\b(?:combien|cb|calcule\w*|calcul|resultat|egale?|ca (?:fait|donne)|font)\b|=|\?/, SIGNES = [[/\b(?:multiplies? par|fois)\b/g, "*"], [/\bdivises? (?:par|en)\b/g, "/"], [/\bplus\b/g, "+"], [/\bmoins\b/g, "-"], [/[×]/g, "*"], [/[÷:]/g, "/"], [/[−–]/g, "-"]];
function operation(s) {
  let t = s.replace(/\b(?:parts?|actions?|titres?|jetons?|unites?)\b(?= ?[×x*])/g, "").replace(/\barrondi\w*(?: au (?:centime|cent))?\b|\bquel (?:est le )?resultat\b|\baffiches? tu\b|\best ce que?\b|\bbien\b/g, " "); for (const [de, en] of SIGNES) t = t.replace(de, en); t = t.replace(/(\d) ?x ?(?=[\d(])/g, "$1*"); const pose = POSE.test(t);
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
  // « loyer 700, salaire 2100, combien de pourcent » : ce qui sort, rapporté à ce qui rentre, dans l'ordre où c'est dit
  const SORT = "(loyer|credit|charges|mensualites?|courses|epargne|pret)", RENTRE = "(salaire|revenus?|paie|paye)", y = new RegExp(`\\b${SORT} (?:de |a )?${N}${E},? (?:et |pour |sur )?(?:un |mon |des )?${RENTRE} (?:de |a )?${N}`).exec(s), z = !y && new RegExp(`\\b${RENTRE} (?:de |a )?${N}${E},? (?:et |pour )?(?:un |mon |des )?${SORT} (?:de |a )?${N}`).exec(s), c = y ? [y[1], y[2], y[3], y[4]] : z ? [z[3], z[4], z[1], z[2]] : null;
  if (c && lit(c[3]) > 0) return dire(`${{ credit: "Crédit", epargne: "Épargne", mensualite: "Mensualité", mensualites: "Mensualités", pret: "Prêt" }[c[0]] || c[0][0].toUpperCase() + c[0].slice(1)} ${eur(lit(c[1]))} sur ${c[2]} ${eur(lit(c[3]))}, c’est ${net((lit(c[1]) / lit(c[3])) * 100, 1)} %.`);
  let x = new RegExp(`\\bde ${N}${E} (?:a|vers) ${N}`).exec(s); if (x) { const a = lit(x[1]), b = lit(x[2]), v = ((b - a) / a) * 100; return a > 0 ? dire(`De ${net(a)} à ${net(b)}, c’est ${v > 0 ? "+" : ""}${net(v, 2)} %.`) : null; }
  x = new RegExp(`${N}${E} (?:sur|par rapport a) (?:un total de )?${N}`).exec(s); if (x && lit(x[2]) > 0) return dire(`${net(lit(x[1]))} sur ${net(lit(x[2]))}, c’est ${net((lit(x[1]) / lit(x[2])) * 100, 2)} %.`); return null;
}
// « 100 euros à 10 % par semaine, ça fait combien dans un an ? » : le calcul, et surtout ce qu'il cache.
const FOU = { jour: 0.2, semaine: 1, mois: 3 };
function promesse(s) {
  const x = new RegExp(`${N}${E}.{0,25}?${N} ?% (?:par|chaque|/|la|le) ?(jour|semaine|mois)\\b`).exec(s); if (!x || nombres(s).length !== 2 || !/\b(?:un an|une annee|l annee|fin d annee|combien|cb)\b/.test(s)) return null; const c = lit(x[1]), t = lit(x[2]), u = x[3]; if (t < FOU[u]) return null; const f = c * (1 + t / 100) ** PAR[u];
  return { ...dire(`Sur le papier, ${eur(c)} à ${net(t, 2)} % par ${u} pendant un an, ${f < 1e9 ? `ça ferait ${eur(f)}` : "ça ferait des milliards"}. En vrai, personne ne tient ce rythme : quand quelqu’un le promet, c’est presque toujours une arnaque, et le viser peut faire tout perdre très vite.`), suites: ["reperer-arnaque"] };
}

/* --- les petits calculs du quotidien, quand tous les chiffres sont dans la phrase --- */
const MILLE = (s) => s.replace(/(\d+(?:[.,]\d+)?) ?(?:mille|k)\b(?! ?(?:m|b))/g, (_, n) => String(Math.round(lit(n) * 1000)));
// « L'inflation à 2,1 et un livret à 1,7 : rendement réel ? »
function reel(s) {
  if (!/\binflation\b/.test(s) || !/\b(?:reel\w*|vraiment|formule)\b/.test(s)) return null; const L = nombres(s); if (L.length !== 2 || L.some((x) => x > 30)) return null;
  const x = new RegExp(`\\binflation\\b[^\\d]{0,14}${N}`).exec(s), i = x ? lit(x[1]) : L[1], r = L[0] === i ? L[1] : L[0], v = ((1 + r / 100) / (1 + i / 100) - 1) * 100; return dire(`(1 + ${net(r / 100, 5)}) ÷ (1 + ${net(i / 100, 5)}) − 1 = ${v > 0 ? "+" : ""}${net(v, 2)} %. ${v < 0 ? "Ton argent garde son montant, mais il achète un peu moins de choses." : "Une fois la hausse des prix enlevée, il te reste ce gain."} Avant impôt, s’il y en a un.`);
}
// « Un call strike 50 payé 3, l'action finit à 58 »
function option(s) {
  const t = /\b(call|put)s?\b/.exec(s)?.[1], k = t && new RegExp(`\\bstrike\\b[^\\d]{0,8}${N}`).exec(s), p = t && new RegExp(`\\b(?:paye\\w*|prime|achete\\w*|coute\\w*)\\b[^\\d]{0,8}${N}`).exec(s), f = t && new RegExp(`\\b(?:action|titre|cours|sous jacent|finit|termine|echeance)\\b[^\\d]{0,18}${N}(?!.*\\bstrike\\b)`).exec(s.replace(k?.[0] ?? "", " ").replace(p?.[0] ?? "", " ")); if (!k || !p || !f || nombres(s).length !== 3) return null;
  const K = lit(k[1]), P = lit(p[1]), F = lit(f[1]), v = Math.max(0, t === "call" ? F - K : K - F), g = v - P; return dire(`À l’échéance, ton ${t} vaut ${eur(v)}. Tu l’as payé ${eur(P)} : ${g > 0 ? `${eur(g)} de gain` : g < 0 ? `${eur(-g)} de perte` : "ni gain ni perte"} par action, avant frais et impôt. Multiplie par le nombre d’actions de ton contrat, souvent 100.${v ? "" : " Une option qui finit sans valeur, c’est toute la mise perdue."}`);
}
// « 650 de loyer pour un bien payé 128 000, ça donne quoi en brut ? »
function brut(s) {
  if (!/\bloyers?\b|\bloue\w*\b/.test(s) || !/\b(?:brut\w*|rendement|rentabilite|rentable|rapporte\w*)\b/.test(s) || /\b(?:net|charges|impots?|taxe)\b/.test(s)) return null; const L = nombres(s).sort((a, b) => a - b); if (L.length !== 2 || L[0] < 50 || L[1] < 10000 || L[1] / L[0] < 8) return null;
  const an = /\b(?:par an|l an|annuels?|a l annee)\b/.test(s), l = an ? L[0] : L[0] * 12; return dire(`${an ? "" : `${eur(L[0])} × 12 = ${eur(l)} de loyers par an. `}${eur(l)} ÷ ${eur(L[1])}, ça fait ${net((l / L[1]) * 100, 2)} % brut par an. En vrai il en reste moins : il faut enlever la taxe foncière, les charges, les mois sans locataire et l’impôt.`);
}
function mensuel(s) {
  const x = /\btaux mensuel\b/.test(s) && new RegExp(`${N} ?%[^\\d]{0,8}\\b(?:annuel|par an|l an|sur un an)`).exec(s); if (!x) return null; const t = lit(x[1]), v = ((1 + t / 100) ** (1 / 12) - 1) * 100; return t > 0 && t < 100 ? dire(`${net(v, 4)} % par mois : 12 mois à ce taux, intérêts sur intérêts compris, font bien ${net(t, 4)} % sur l’année. ${net(t / 12, 4)} %, c’est le taux annuel simplement divisé par 12 : il sert pour les crédits, mais il dépasse un peu ${net(t, 4)} % sur un an.`) : null;
}
function regle72(s) {
  const x = /\b72\b/.test(s) && /\b(?:regle|doubl\w*)\b/.test(s) && new RegExp(`${N} ?%`).exec(s); if (!x) return null; const t = lit(x[1]); if (!(t > 0 && t < 60) || t === 72) return null; const v = Math.log(2) / Math.log(1 + t / 100); return dire(`72 ÷ ${net(t, 2)} = ${net(72 / t, 2)} ans. Le calcul exact donne ${net(v, 2)} ans : l’écart est de ${net(Math.abs(72 / t - v), 2)} an, la règle est donc une bonne approximation. Ça suppose un taux qui ne bouge jamais, ce qui n’arrive pas en bourse.`);
}
// « La facture fait 2640, j'ai déjà donné 900, je lui dois encore combien ? »
function solde(s) {
  if (!/\bdeja (?:donne|paye|verse|regle|rembourse|avance)\w*\b|\b(?:donne|paye|verse|regle|avance) (?:un )?acompte\b|\bacompte de\b/.test(s) || !/\b(?:reste\w*|encore|doi[st]?)\b.*\b(?:combien|cb)\b|\b(?:combien|cb)\b.*\b(?:reste\w*|encore|doi[st]?)\b/.test(s) || /%/.test(s)) return null;
  const L = nombres(s), d = new RegExp(`(?:deja (?:donne|paye|verse|regle|rembourse|avance)\\w*|acompte)(?: de)?[^\\d]{0,10}${N}`).exec(s), v = d && lit(d[1]); if (L.length !== 2 || !d) return null; const t = L[0] === v ? L[1] : L[0]; return t >= v ? dire(`${net(t, 2)} − ${net(v, 2)} = ${net(t - v, 2)}. Il reste ${eur(t - v)} à payer.`) : null;
}
// « On est trois frères et sœurs, la maison est estimée 270 mille, ça fait combien chacun ? »
const COMBIEN_D = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 };
function chacun(phrase) {
  const s = sans(phrase).replace(/[’'-]/g, " ").replace(/[\u00a0\u202f\s]+/g, " "); if (!/\b(?:chacune?|ma part|pour ma part|par (?:tete|personne)|a chaque enfant)\b/.test(s)) return null; const n = /\b(?:on est|nous sommes|on (?:etait|sera)|entre|divise\w* (?:par|entre)|partag\w* (?:a|entre|en)) (\d|deux|trois|quatre|cinq|six|sept|huit)\b(?! ?(?:euros?|e|%|cent|mille))/.exec(s); if (!n || /%/.test(s)) return null;
  const k = COMBIEN_D[n[1]] || +n[1], t = MILLE(chiffrer(phrase.slice(0, 0) + s.replace(n[0], " "))), L = nombres(t).filter((x) => x >= 10), gros = /\b(?:heritage|herit\w*|maison|succession|freres?|soeurs?|estime\w*|appart\w*)\b/.test(s); if (k < 2 || L.length !== 1) return null;
  return dire(`${eur(L[0])} à ${k}, ça fait ${eur(L[0] / k)} chacun, à parts égales.${gros ? " Pour un héritage, le notaire enlève d’abord les dettes et les frais, et les parts peuvent changer s’il y a un conjoint ou un testament." : ""}`);
}
// « J'achète à 100, ça fait -50 % puis +50 %, je suis remboursé ? »
function puis(s) {
  const x = new RegExp(`([-−+]|\\b(?:perd\\w*|baiss\\w*|chut\\w*|moins|gagn\\w*|mont\\w*|remont\\w*|plus|prend\\w*)\\b[^\\d%]{0,8}) ?${N} ?%[^\\d%+−-]{0,22}\\b(?:puis|et|ensuite|apres)\\b[^\\d%+−-]{0,16}([-−+]|\\b(?:perd\\w*|baiss\\w*|chut\\w*|moins|gagn\\w*|mont\\w*|remont\\w*|plus|prend\\w*)\\b[^\\d%]{0,8}) ?${N} ?%`).exec(s); if (!x) return null; const bas = (y) => /[-−]|perd|baiss|chut|moins/.test(y), R = nombres(s).filter((y) => y !== lit(x[2]) && y !== lit(x[4])), d = R.length === 1 ? R[0] : !R.length ? 100 : 0; if (!d) return null;
  const a = lit(x[2]) * (bas(x[1]) ? -1 : 1), b = lit(x[4]) * (bas(x[3]) ? -1 : 1), m = d * (1 + a / 100), f = m * (1 + b / 100), signe = (v) => `${v < 0 ? "−" : "+"}${net(Math.abs(v), 2)} %`; if (a <= -100) return null; return dire(`${Math.abs(f - d) < 0.005 ? "Oui." : "Non."} En partant de ${eur(d)} : ${signe(a)}, il reste ${eur(m)}, puis ${signe(b)} de ces ${eur(m)}, ça fait ${eur(f)}. ${f < d - 0.005 ? "La hausse part d’une somme plus petite, elle ne rattrape donc pas la même baisse." : "Chaque pourcentage s’applique à la somme du moment, pas à celle du départ."}`);
}
// « Un billet de 100 francs, ça fait combien en euros ? »
function francs(s) {
  const x = new RegExp(`${N} (?:anciens |nouveaux |vieux )?francs?\\b(?! ?(?:suisses?|cfa|belges?|pacifique|cfp|luxembourg\\w*))`).exec(s); if (!x || nombres(s).length !== 1 || !/\b(?:euros?|combien|cb|vaut|vaudrait|fait|ferait|converti\\w*)\b/.test(s) || /\b(?:suisse|cfa|senegal|mali|cameroun|ivoire|belge)\b/.test(s)) return null; const v = lit(x[1]), vieux = /\banciens? francs?\b/.test(s); return dire(`${net(v, 2)} ${vieux ? "anciens francs" : "francs"}, au taux officiel de 6,55957 francs pour 1 euro${vieux ? " et 100 anciens francs pour 1 franc" : ""}, ça fait ${eur(v / 6.55957 / (vieux ? 100 : 1))}. C’est juste un calcul : la Banque de France n’échange plus les francs depuis février 2012.`);
}
// « 2 700 par an, ça fait combien par mois ? »
function lisse(s) {
  const x = new RegExp(`${N}${E} (?:par an|l an|a l annee|par annee|annuels?)\\b`).exec(s); if (!x || nombres(s).length !== 1 || !/\b(?:par mois|mensuel\w*|au mois)\b/.test(s) || !/\b(?:combien|cb|divis\w*|ca (?:fait|donne)|calcul\w*)\b/.test(s) || /%|\b(?:mets?|mettre|ajoute\w*|note\w*|charges?)\b/.test(s)) return null; const v = lit(x[1]); return dire(`${eur(v)} ÷ 12 = ${eur(v / 12)} par mois.`);
}
// « J'ai 900 devant moi et 780 de charges fixes »
function tenue(s) {
  const x = new RegExp(`\\bj ai ${N}${E} (?:devant moi|sur (?:mon|le) compte|en poche|en tout|pour (?:finir|tenir|le mois))\\b.*?${N}${E} de (?:charges?|loyer|factures?|frais)(?: fixes?)?`).exec(s); if (!x || nombres(s).length > 3) return null; const a = lit(x[1]), b = lit(x[2]); return dire(`${eur(a)} − ${eur(b)} = ${a < b ? `il manque ${eur(b - a)} pour couvrir tes charges` : eur(a - b)}. ${a < b ? "Appelle vite ceux que tu dois payer : on accorde plus facilement un délai avant la date qu’après." : `C’est ce qu’il te reste pour manger, te déplacer et les imprévus${/\b(?:sans (?:mission|boulot|travail|salaire|revenu)|chomage)\b/.test(s) ? ", tant que rien d’autre ne rentre" : ""}.`}`, );
}

export function calcul(phrase) {
  if (!/\d/.test(phrase) && !reperer(String(phrase ?? "")).length) return null; const s = chiffrer(phrase); if (s.length > 260) return null; const p = chacun(String(phrase)); if (p) return p;
  for (const f of [prixMoyen, option, reel, mensuel, regle72, puis, remonter, coupon, ecartFrais, ordres, brut, solde, francs, lisse, tenue, pourcent, promesse]) { const r = f(s); if (r) return r; } const fois = new RegExp(`(?:^|\\D )${N} ?(?:parts?|actions?|titres?|jetons?|unites?)? ?(?:[×*]|x(?= ?\\d)|fois) ?${N}${E}(?![\\d.,])`).exec(s); if (fois && nombres(s).length === 2 && (/\b(?:combien|cb|calcul\w*|resultat|ca (?:fait|donne)|font|egale?|total)\b|=|\?/.test(s) || /^[\d.,\s×*x]+(?:€|euros?)?$/.test(s) || /\b(?:parts?|actions?|titres?) ?[×*]/.test(s))) { const x = lit(fois[1]), y = lit(fois[2]), v = x * y, argent = /€|\beuros?\b/.test(s), cents = /[.,]\d\d(?!\d)/.test(s) && !/[.,]\d{3}/.test(s), n6 = (w) => (cents && w % 1 ? net(w, 6).replace(/,(\d)$/, (a, d) => `,${d}0`) : net(w, 6)); return dire(`${n6(x)} × ${n6(y)} = ${argent ? eur(v) : net(v, 6)}${argent && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? ", arrondi au centime" : ""}.`); }
  if (/€|\beuros?\b/.test(s)) return null; const tete = /^(?:(?:et|dis|pepite|alors) )*(?:est ce que )?([\d.,+\-*/() ×÷x]+?) (?:chez toi |pour toi )?(?:ca|c|cela) (?:fait|donne|est)\b(?: bien)?/.exec(s); return operation(s) || (tete && operation(`${tete[1]} = ?`));
}
