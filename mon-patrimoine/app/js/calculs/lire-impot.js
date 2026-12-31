// Lire un papier d'impôt : l'avis, le bulletin de paie de décembre, le document fiscal d'une banque, ou une page de la déclaration en ligne. Module pur : il reçoit des lignes de texte, il rend quelques montants.
// Seules les cases de cette liste sont gardées. Le reste du texte est oublié aussitôt : jamais de numéro fiscal, de nom, d'adresse, de RIB, de don, de syndicat ni d'invalidité.
import { banqueDe } from "./lecture/banques.js";
import { sansAccents, hacher } from "./lecture/texte.js";

/** Les cases que le site sait lire : [formulaire, nom, plus]. */
export const CASES = {
  "1AJ": ["2042", "Salaires"], "1BJ": ["2042", "Salaires, déclarant 2"], "1AP": ["2042", "Chômage, préretraite"], "1BP": ["2042", "Chômage, préretraite, déclarant 2"], "1AK": ["2042", "Frais réels"], "1BK": ["2042", "Frais réels, déclarant 2"], "1AS": ["2042", "Retraites"], "1BS": ["2042", "Retraites, déclarant 2"], "1AI": ["2042", "Sortie du PER, tes versements"],
  "2DC": ["2042", "Dividendes"], "2TR": ["2042", "Intérêts"], "2TT": ["2042", "Intérêts de prêts à des entreprises"], "2CH": ["2042", "Assurance vie de plus de 8 ans, versements d’avant septembre 2017"], "2VV": ["2042", "Assurance vie de plus de 8 ans"], "2ZZ": ["2042", "Assurance vie de moins de 8 ans"], "2TZ": ["2042", "Sortie du PER, les gains"], "2BH": ["2042", "Revenus déjà soumis aux prélèvements sociaux"], "2CG": ["2042", "Autres revenus déjà soumis aux prélèvements sociaux"], "2CK": ["2042", "Impôt déjà retenu par ta banque"],
  "3VG": ["2042 C", "Gain sur tes ventes de titres"], "3VH": ["2042 C", "Perte sur tes ventes de titres"], "3VT": ["2042 C", "PEA fermé avant 5 ans"], "3AN": ["2042 C", "Gain sur tes ventes de crypto"], "3BN": ["2042 C", "Perte sur tes ventes de crypto"], "3VZ": ["2042 C", "Vente d’un bien immobilier"],
  "4BE": ["2042", "Loyers d’une location vide"], "4BA": ["2042 et 2044", "Revenus de tes locations"], "5NI": ["2042 C PRO", "Loyers d’une location meublée"], "5NH": ["2042 C PRO", "Location de courte durée, non classée"],
  "6NS": ["2042", "Versements sur un PER"], "6NT": ["2042", "Versements sur un PER, déclarant 2"], "7DB": ["2042 RICI", "Emploi à domicile"], "7GA": ["2042 RICI", "Garde, enfant 1"], "7GB": ["2042 RICI", "Garde, enfant 2"], "7GC": ["2042 RICI", "Garde, enfant 3"], "7GE": ["2042 RICI", "Garde alternée, enfant 1"], "7GF": ["2042 RICI", "Garde alternée, enfant 2"], "7GG": ["2042 RICI", "Garde alternée, enfant 3"],
  "8HV": ["2042", "Impôt déjà retiré de tes paies"], "8IV": ["2042", "Impôt déjà retiré, déclarant 2"],
};
const CODE = /(?<![\p{L}\d])([1-8])\s?([A-Z]{2})(?![\p{L}\d])/gu, plat = (s) => sansAccents(String(s ?? "")).replace(/[’'`]/g, " ").replace(/\s+/g, " ").trim();
// Un lecteur d'images prend parfois un O pour un zéro ou un l pour un 1 : seulement entre deux chiffres.
const propre = (s) => String(s ?? "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\d(?:[ .-]?\d){12,}/g, " "); // treize chiffres et plus : un numéro, jamais un montant
const NOMBRE = /(?<![\p{L}\d.,/])(-?\s?\d{1,3}(?:[ .]\d{3})+(?:,\d{1,2})?|-?\s?\d+(?:[.,]\d{1,2})?)(?![\p{L}\d/]|[.,]\d)(\s?(?:€|eur|%))?/giu;
export const enCents = (t) => { const n = Number(String(t).replace(/[ .](?=\d{3}(?:\D|$))/g, "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) ? Math.round(n * 100) : null; };
/** Les montants d'un texte : [{ i, c (centimes), sur (écrit avec € ou des centimes) }]. Ni pourcentage, ni année seule, ni date. */
function montants(s) {
  const t = propre(s).replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, (x) => " ".repeat(x.length)), R = []; for (const m of t.matchAll(NOMBRE)) { if (/%/.test(m[2] || "")) continue; const c = enCents(m[1]), sur = /€|eur/i.test(m[2] || "") || /[.,]\d{2}$/.test(m[1]); if (c === null || (!sur && /^\s?(?:19|20)\d{2}$/.test(m[1]))) continue; R.push({ i: m.index, c, sur }); } return R;
}
const texteDe = (l) => (Array.isArray(l) ? l.join("  ") : String(l ?? ""));

export function sorteDe(t) {
  if (/avis d ?(?:impot|imposition)|avis de situation declarative|avis d impot etabli/.test(t)) return "avis"; if (/imprime fiscal unique|\bifu\b|\b2561\b|recapitulati(?:f|ve) (?:fiscal|des operations)/.test(t)) return "banque";
  if (/bulletin de (?:paie|salaire|paye)|net a payer avant impot|cumul (?:net )?imposable|net imposable/.test(t)) return "paie"; if (/declaration (?:des|de vos|de) revenus|impots?\.gouv|\b2042\b/.test(t)) return "declaration"; return "autre";
}
function anneeDe(t, sorte) { for (const r of [/revenus? (?:de l annee |percus en |de |perçus en )?(20\d\d)/, /annee(?: fiscale| des revenus| civile)? ?:? ?(20\d\d)/, /(?:exercice|millesime|au titre de(?: l annee)?) ?:? ?(20\d\d)/, ...(sorte === "paie" ? [/decembre (20\d\d)/, /31[/. ]12[/. ](20\d\d)/, /12[/.](20\d\d)/] : [/31[/. ]12[/. ](20\d\d)/])]) { const m = r.exec(t); if (m) return +m[1]; } return null; }

const A_PAYER = /reste a payer|restant a payer|(?:montant|somme|solde) a payer|il vous reste a payer|total a payer|net a payer/, RENDU = /rembours|restitu/, RIEN = /rien a payer|n avez rien a payer|vous n etes pas imposable|montant nul/;
function lireAvis(L) {
  const chercher = (r) => { const V = []; L.forEach((l, i) => { const t = plat(l); if (!r.test(t)) return; let M = montants(l.slice(0)).filter((x) => x.c > 0); if (!M.length && L[i + 1] && !/\p{L}{4}/u.test(L[i + 1])) M = montants(L[i + 1]).filter((x) => x.c > 0); const S = M.filter((x) => x.sur); const x = (S.length ? S : M).at(-1); if (x) V.push(x.c); }); return [...new Set(V)]; };
  const tout = plat(L.join(" ")), P = chercher(A_PAYER), R = chercher(RENDU); if (P.length === 1 && !R.length) return { reste: P[0] }; if (R.length === 1 && !P.length) return { reste: -R[0] }; if (!P.length && !R.length) return RIEN.test(tout) ? { reste: 0 } : null; return { reste: null, choix: [...P, ...R.map((x) => -x)].slice(0, 4) };
}
function lirePaie(L) {
  const de = (r, sans = /$^/) => { const T = L.map((l, i) => ({ t: plat(l), l, i })).filter((x) => r.test(x.t) && !sans.test(x.t)), M = (X) => X.flatMap((x) => { const m = montants(x.l).filter((y) => y.c > 0); return m.length ? m : L[x.i + 1] && !/\p{L}{4}/u.test(L[x.i + 1]) ? montants(L[x.i + 1]).filter((y) => y.c > 0) : []; }).map((y) => y.c), C = M(T.filter((x) => /cumul|annuel|annee/.test(x.t))), V = C.length ? C : M(T); return V.length ? { c: Math.max(...V), sur: new Set(V).size === 1 || C.length === 1 } : null; };
  const imposable = de(/(?:net|cumul|salaire) (?:fiscal )?imposable|net fiscal|imposable/, /non imposable/), retenu = de(/preleve(?:ment)? a la source|impot sur le revenu|\bpas\b/, /avant impot|net a payer|taux/); return imposable ? { imposable, retenu: retenu && retenu.c < imposable.c ? retenu : null } : null;
}
/** lignes : [texte] ou [[cellules]]. plateformes : les banques de la personne, cherchées dans le texte en premier. -> { sorte, annee, src, cases: [{ c, montant, doute }], avis, paie } */
export function lireImpot(lignes, { plateformes = [] } = {}) {
  const L = lignes.map(texteDe).map(propre).filter((l) => l.trim()), t = plat(L.join("\n")), sorte = sorteDe(t), V = new Map(), noter = (c, x, doute) => { const p = V.get(c); if (!p) V.set(c, { c, montant: x.c, doute }); else if (p.montant !== x.c) p.doute = true; };
  L.forEach((l, i) => {
    const K = [...l.matchAll(CODE)].map((m) => ({ c: m[1] + m[2], i: m.index, f: m.index + m[0].length })).filter((k) => CASES[k.c]); if (!K.length) return; const M = montants(l.replace(CODE, (x) => " ".repeat(x.length))).filter((x) => x.c >= 0);
    const pris = new Set(); K.forEach((k, n) => { const fin = K[n + 1]?.i ?? Infinity, apres = M.filter((x) => x.i >= k.f && x.i < fin && !pris.has(x)), x = apres.at(-1); if (x) { pris.add(x); k.x = x; k.doute = apres.length > 1; } });
    for (const k of K) if (!k.x && K.length === 1) { const avant = M.filter((x) => x.i < k.i && !pris.has(x)); if (avant.length) { k.x = avant.at(-1); k.doute = avant.length > 1 || !k.x.sur; } }
    const vides = K.filter((k) => !k.x); if (vides.length && vides.length === K.length && L[i + 1] && !/\p{L}{3}/u.test(L[i + 1])) { const S = montants(L[i + 1]); if (S.length === K.length) K.forEach((k, n) => { k.x = S[n]; }); }
    for (const k of K) if (k.x && k.x.c > 0) noter(k.c, k.x, !!k.doute);
  });
  const sienne = sorte === "banque" ? plateformes.filter((p) => p && ` ${t.replace(/[^a-z0-9]+/g, " ")} `.includes(` ${plat(p).replace(/[^a-z0-9]+/g, " ").trim()} `)) : [], src = sienne.length === 1 ? sienne[0] : (sorte === "banque" || sorte === "autre" ? banqueDe({ texte: L.slice(0, 60).join("\n") }) : "") || `doc${String(hacher(t)).slice(0, 10)}`;
  return { sorte, annee: anneeDe(t, sorte), src: typeof src === "string" ? src : src?.nom || "", cases: sorte === "avis" ? [] : [...V.values()], avis: sorte === "avis" ? lireAvis(L) : null, paie: sorte === "paie" ? lirePaie(L) : null };
}
/** La réponse d'une IA, une case par ligne : « 2DC = 120,50 ». Rien d'autre n'est lu. */
export function lireReponse(t) { const R = []; for (const l of String(t ?? "").split(/\r?\n/)) { const m = /^[\s*•`>-]*([1-8][A-Z]{2})[\s*`]*[=:|][\s*`]*(-?[\d .\u00a0\u202f]+(?:,\d{1,2}|\.\d{1,2})?)\s*(?:€|eur(?:os)?)?/iu.exec(l), c = m?.[1].toUpperCase(); if (!m || !CASES[c]) continue; const v = enCents(propre(m[2]).trim()); if (v > 0 && !R.some((x) => x.c === c)) R.push({ c, montant: v, doute: true }); } return R; }
