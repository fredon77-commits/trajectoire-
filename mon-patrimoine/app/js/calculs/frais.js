// Les frais que coûtent ses placements, chaque année et sur plusieurs années. Module pur : rien ne part d'ici, et rien n'est écrit sauf par noterFrais, à appeler dans maj().
//
// Où c'est rangé : le frais d'un support sur sa ligne, a.fraisAn = { t, url, src, le } ; ceux d'un contrat avec ce qu'on sait déjà de lui, dans E.contrats : c.frais = { t, fixe, v, url, src, le }. Ils suivent donc un renommage et une suppression.
//   t : en % par an. fixe : en centimes par an. v : en % de chaque versement. url, src : d'où ça vient. le : le jour où c'est noté.
// tableauFrais(E, positions) -> { pf: [portefeuille], an, valeur, taux, connus, attendus, manquent, payes } : inconnu reste inconnu, jamais zéro.
// simuler(T, { taux, verse, annees }) -> [{ an, frais, sans, avec, ecart }]. verse : Map(id de ligne -> centimes par mois).
// demander(T, { jour, direct, noms }) -> le message pour son IA ; lire(texte) -> { L, coupe } ou null ; rapprocher(T, L) -> ce que ça change ; noterFrais(E, cible, { t, fixe, v, url, src }, { jour, id }).
import { classeDe, clePortefeuille, contratsA, enveloppeDe } from "./mouvements.js";
import { nombreDit } from "./sections-ia.js";
import { pourLaDirecte } from "./demande-ia.js";

export const HORIZONS = [1, 5, 10, 15, 20], MAX = { t: 20, fixe: 1e7, v: 20 };
const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), entre = (x, k) => { const n = nb(x); return n === null || n < 0 || n > MAX[k] ? null : n; }, somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0);
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), propre = (s, n = 120) => String(s ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const lien = (u) => (/^https:\/\/[^\s"'<>]{4,400}$/i.test(String(u ?? "")) ? String(u) : null);

// Ce qu'on détient en direct ne coûte rien chaque année : une action, un livret, une pièce d'or, un bitcoin. Tout ce qui est géré par quelqu'un a des frais.
const DIRECT = new Set(["action", "siic", "especes-titres", "or", "argent", "platine", "crowdfunding-immo", "crowdlending", "parts-societe", "compte-courant-associe", "stock-options", "pret-proche", "pel"]), TOUS = new Set(["disponible", "crypto"]);
export const sansFrais = (c) => DIRECT.has(c.id) || TOUS.has(c.groupe);
// Un contrat a ses propres frais : ceux de l'assureur, ou la garde des titres. Ailleurs, on ne les demande pas.
export const AVEC_CONTRAT = new Set(["assurance-vie", "per", "pea", "cto"]);
/** Les frais notés d'un support : { t, url, src, le }, ou null. */
export function fraisSupport(a) { const f = a?.fraisAn, t = entre(f?.t, "t"); return t === null ? null : { t, url: lien(f.url), src: propre(f.src, 90), le: /^\d{4}-\d\d-\d\d$/.test(f.le || "") ? f.le : null }; }
/** Ceux d'un contrat : { t, fixe, v, url, src, le }, chaque valeur inconnue vaut null. */
export function fraisContrat(E, cle) { const f = contratsA(E, cle).find((c) => c.frais)?.frais; return { t: entre(f?.t, "t"), fixe: entre(f?.fixe, "fixe"), v: entre(f?.v, "v"), url: lien(f?.url), src: propre(f?.src, 90), le: /^\d{4}-\d\d-\d\d$/.test(f?.le || "") ? f.le : null }; }

export function tableauFrais(E, positions) {
  const G = new Map(); for (const p of positions) { if (p.c.dette || p.c.financier === false || p.groupe === "disponible") continue; if (!(p.valeur > 0) && !p.inconnue) continue; const g = G.get(p.portefeuille) ?? G.set(p.portefeuille, []).get(p.portefeuille); g.push(p); }
  const pf = [...G].map(([cle, L]) => {
    const enveloppe = cle.split("|")[0], c = fraisContrat(E, cle), attendu = AVEC_CONTRAT.has(enveloppe), valeur = somme(L, (p) => p.valeur), sait = c.t !== null || c.fixe !== null;
    // Les frais du contrat ne se prennent pas une deuxième fois sur le fonds en euros : lui a les siens, notés sur sa ligne.
    const lignes = L.map((p) => { const auto = sansFrais(p.c), f = fraisSupport(p.a), t = f ? f.t : auto ? 0 : null, tc = p.c.id === "fonds-euros" ? 0 : c.t; return { id: p.id, a: p.a, c: p.c, nom: p.nom, valeur: p.valeur, inconnue: p.inconnue, t, auto: auto && !f, f, tc, an: t === null ? null : (p.valeur * t) / 100, contrat: tc === null ? null : (p.valeur * tc) / 100 }; }).sort((x, y) => y.valeur - x.valeur);
    const partC = somme(lignes, (l) => l.contrat) + (c.fixe || 0), partS = somme(lignes, (l) => l.an), manque = lignes.filter((l) => l.t === null).length;
    return { cle, enveloppe, plateforme: L[0].a.plateforme || "", qui: L[0].qui, valeur, contrat: { ...c, attendu, sait, an: sait ? partC : null }, lignes, an: partC + partS, supports: partS, taux: valeur ? ((partC + partS) / valeur) * 100 : null, manquent: manque + (attendu && !sait ? 1 : 0), attendus: lignes.length + (attendu ? 1 : 0), payes: somme(L, (p) => p.frais) };
  }).sort((x, y) => y.valeur - x.valeur);
  const an = somme(pf, (g) => g.an), valeur = somme(pf, (g) => g.valeur), manquent = somme(pf, (g) => g.manquent), attendus = somme(pf, (g) => g.attendus);
  return { pf, an, valeur, taux: valeur ? (an / valeur) * 100 : null, attendus, manquent, connus: attendus - manquent, payes: somme(pf, (g) => g.payes) };
}

/** Mois par mois, support par support : ce que les frais connus prennent, et ce qu'il y aurait sans eux. taux : le rendement avant frais, en % par an. */
export function simuler(T, { taux = 0, verse = new Map(), annees = HORIZONS } = {}) {
  const g = Math.pow(1 + Math.max(-99, taux) / 100, 1 / 12), R = [], P = T.pf.map((x) => ({ fixe: (x.contrat.fixe || 0) / 12, v: (x.contrat.v || 0) / 100, L: x.lignes.map((l) => ({ sans: l.valeur, avec: l.valeur, t: ((l.t || 0) + (l.tc || 0)) / 1200, d: verse.get(l.id) || 0 })) })); let pris = 0;
  for (let m = 1; m <= annees.at(-1) * 12; m++) {
    for (const p of P) {
      for (const l of p.L) { const f = l.d * p.v; l.sans += l.d; l.avec += l.d - f; pris += f; l.sans *= g; l.avec *= g; const x = l.avec * l.t; l.avec -= x; pris += x; }
      const tout = somme(p.L, (l) => l.avec), x = Math.min(p.fixe, tout); if (x > 0) { pris += x; for (const l of p.L) l.avec -= (l.avec / tout) * x; }
    }
    if (m % 12 === 0 && annees.includes(m / 12)) { const sans = somme(P, (p) => somme(p.L, (l) => l.sans)), avec = somme(P, (p) => somme(p.L, (l) => l.avec)); R.push({ an: m / 12, frais: pris, sans, avec, ecart: sans - avec }); }
  }
  return R;
}

// --- le message pour son IA -----------------------------------------------------------------------------------------------
const NOMS = { pea: "PEA", cto: "Compte-titres", "assurance-vie": "Assurance vie", per: "PER", crypto: "Compte crypto", crowdfunding: "Crowdfunding", scpi: "SCPI en direct", metaux: "Métaux précieux", retraite: "Épargne retraite" };
export const nomContrat = (g) => `${NOMS[g.enveloppe] || "Portefeuille"}${g.plateforme ? `, ${g.plateforme}` : ""}`;
/** Ce qu'on peut chercher : un contrat ou un support, une seule fois même s'il est à plusieurs endroits. -> [{ n, t: "contrat" | "support", nom, isin, cles | ids, sait }] */
export function cherchables(T) {
  const L = [], vus = new Map(); for (const g of T.pf) if (g.contrat.attendu) { const nom = nomContrat(g), k = `c|${plat(nom)}`; if (vus.has(k)) { const x = vus.get(k); x.cles.push(g.cle); x.sait &&= g.contrat.sait; } else { const x = { t: "contrat", nom, isin: "", cles: [g.cle], sait: g.contrat.sait }; vus.set(k, x); L.push(x); } }
  for (const g of T.pf) for (const l of g.lignes) { if (l.auto || !plat(l.nom)) continue; const isin = l.a.ref?.type === "isin" ? l.a.ref.code : "", k = isin || `s|${plat(l.nom)}`; if (vus.has(k)) { const x = vus.get(k); x.ids.push(l.id); x.sait &&= l.t !== null; } else { const x = { t: "support", nom: l.nom, isin, euros: l.c.id === "fonds-euros", ids: [l.id], sait: l.t !== null }; vus.set(k, x); L.push(x); } }
  return L.map((x, i) => ({ n: i + 1, ...x }));
}
const FORME = `MON CAP FRAIS
CONTRAT | 1 | Assurance vie, Assureur Exemple | 0,55 | 0 | 0 | Conditions générales du contrat | https://exemple.fr/contrat.pdf
SUPPORT | 2 | Fonds Exemple | 0,25 | Document d’informations clés | https://exemple.fr/fonds.pdf
FIN`;
/** seuls : les numéros à chercher (tous si vide). noms : faux quand la liste ne doit pas partir. direct : { mots, dits }, pour l'IA connectée. web : une recherche sur internet, sans rien d'autre. */
export function demander(T, { jour, direct = null, seuls = null, noms = true, web = false, net = (x) => x } = {}) {
  const L = noms ? cherchables(T).filter((x) => !seuls || seuls.has(x.n)) : [];
  return `Aide-moi à noter les frais de mes placements dans Mon Cap, mon site de budget. Nous sommes le ${jour}.

TA MISSION
Trouve ce que chaque contrat et chaque support coûte par an, ${direct ? "avec ce que je te dis" : web ? "en cherchant sur internet" : "avec ce que tu sais déjà de moi, les documents que je t’ai donnés, et une recherche sur internet si tu peux"}.

TES RÈGLES
1. N’invente rien et n’estime rien. Un frais que tu ne trouves pas : n’écris pas sa ligne.
2. ${direct ? "Prends seulement les frais que je te dis." : "Seulement un document officiel : le document d’informations clés (DIC) ou la fiche du fonds chez sa société de gestion, les conditions ou les tarifs du contrat chez l’assureur, la banque ou le courtier. Pas un comparateur, pas un forum. Donne toujours le lien."}
3. Pour un support : ses frais courants par an (« frais de gestion et autres coûts récurrents »), sans les frais du contrat. Pour un fonds en euros : les frais de gestion du contrat sur le fonds en euros.
4. Pour un contrat : ses frais par an sur les unités de compte ou la garde des titres, ses frais fixes en euros par an, puis ses frais sur chaque versement. Zéro seulement si c’est écrit.
5. Aucun avis, aucun conseil, aucun placement à acheter ou à vendre, aucun contrat à choisir.
${L.length ? `
CE QUE J’AI
${L.map((x) => `${x.n}. ${x.t === "contrat" ? "CONTRAT" : "SUPPORT"} : ${net(x.nom)}${x.isin ? ` (ISIN ${x.isin})` : ""}${x.euros ? " (fonds en euros)" : ""}`).join("\n")}
` : ""}
LE FORMAT DE TA RÉPONSE FINALE
Un seul bloc de code, sans rien dedans que ces lignes. La première est MON CAP FRAIS, la dernière est FIN.
CONTRAT | numéro${L.length ? " de ma liste" : ", ou rien"} | nom | % par an | euros fixes par an | % sur chaque versement | source en quelques mots | lien
SUPPORT | numéro${L.length ? " de ma liste" : ", ou rien"} | nom | % par an | source en quelques mots | lien
Une case que tu ne connais pas reste vide. Voici un exemple, avec des valeurs inventées à ne pas recopier :

\`\`\`
${FORME}
\`\`\`

${direct ? pourLaDirecte(direct) : web ? "Réponds seulement par ce bloc." : "Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »"}`;
}
const EXEMPLE = /valeurs invent[ée]es [àa] ne pas recopier/i, BOUT = /là où tu as pris ce message|COMMENT RÉPONDRE|Réponds seulement par ce bloc/;
export const estDemandeFrais = (t) => /Aide-moi à noter les frais de mes placements/.test(String(t ?? "")) && EXEMPLE.test(String(t ?? ""));
/** La réponse d'une IA : { L: [{ t: "contrat" | "support", n, nom, taux, fixe, v, src, url }], coupe }, ou null si ce n'est pas une réponse sur les frais. */
export function lire(texte) {
  let t = String(texte ?? ""); const i = t.search(EXEMPLE); if (i >= 0) { const j = t.slice(i).search(BOUT); t = j < 0 ? "" : t.slice(i + j); }
  const X = t.split(/\r?\n/).map((l) => l.replace(/^[\s>*`•-]+/, "").replace(/`+\s*$/, "").trim()), d = X.findIndex((l) => /^mon cap frais\b/i.test(plat(l))); if (d < 0) return null; const reste = X.slice(d + 1), f = reste.findIndex((l) => /^fin\W*$/i.test(l)), L = [];
  for (const l of f < 0 ? reste : reste.slice(0, f)) {
    const c = l.split("|").map((x) => propre(x, 400)), t = /^contrat$/i.test(c[0]) ? "contrat" : /^support$/i.test(c[0]) ? "support" : null; if (!t || c.length < 4) continue; const n = /^\d{1,3}$/.test(c[1]) ? +c[1] : null, taux = entre(nombreDit(c[3]), "t"), url = c.slice(4).map(lien).find(Boolean) || null;
    const x = t === "contrat" ? { t, n, nom: c[2].slice(0, 80), taux, fixe: nombreDit(c[4]) === null ? null : entre(Math.round(nombreDit(c[4]) * 100), "fixe"), v: entre(nombreDit(c[5]), "v"), src: lien(c[6]) ? "" : propre(c[6], 90), url } : { t, n, nom: c[2].slice(0, 80), taux, fixe: null, v: null, src: lien(c[4]) ? "" : propre(c[4], 90), url };
    if (x.taux === null && x.fixe === null && x.v === null) continue; L.push(x);
  }
  return { L: L.slice(0, 200), coupe: f < 0 };
}
const proche = (a, b) => { const x = plat(a), y = plat(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); }, commun = (a, b) => { const A = plat(a).split(" ").filter((m) => m.length > 2), B = new Set(plat(b).split(" ")); return A.filter((m) => B.has(m)).length; };
/** Chaque ligne lue retrouve son contrat ou ses supports. Le nom exact d'abord, puis le numéro si le nom va avec, puis un nom proche s'il n'y en a qu'un. -> { L: [{ cle, x, t, nom, avant, apres }], perdus: [nom] } */
export function rapprocher(T, lus) {
  const C = cherchables(T), L = [], perdus = [], pris = new Set(), S = new Map(T.pf.flatMap((g) => g.lignes.map((l) => [l.id, l]))), G = new Map(T.pf.map((g) => [g.cle, g]));
  for (const r of lus) {
    const M = C.filter((x) => x.t === r.t), num = M.find((x) => x.n === r.n), parNom = M.filter((x) => proche(x.nom, r.nom)), exact = M.filter((x) => plat(x.nom) === plat(r.nom)), x = (exact.length === 1 && exact[0]) || (num && (!r.nom || proche(num.nom, r.nom) || commun(num.nom, r.nom) > 0) && num) || (parNom.length === 1 && parNom[0]) || null;
    if (!x || pris.has(x)) { if (!x) perdus.push(r.nom); continue; } pris.add(x);
    const avant = x.t === "contrat" ? G.get(x.cles[0]).contrat : { t: S.get(x.ids[0]).f?.t ?? null, fixe: null, v: null }, apres = { t: r.taux, fixe: r.fixe, v: r.v, src: r.src, url: r.url }, pareil = ["t", "fixe", "v"].every((k) => apres[k] === null || apres[k] === avant[k]);
    if (!pareil) L.push({ cle: `${x.t}-${x.n}`, t: x.t, nom: x.nom, cles: x.cles, ids: x.ids, avant, apres });
  }
  return { L, perdus };
}
/** Écrit les frais d'un support ({ actif }) ou d'un contrat ({ portefeuille }). Une valeur absente ne change rien, null efface. À appeler dans maj(). Rend vrai si c'est noté. */
export function noterFrais(E, { actif = null, portefeuille = null }, neuf, { jour, id } = {}) {
  const poser = (f, K) => { const r = { ...f }; for (const k of K) if (neuf[k] !== undefined) { const v = neuf[k] === null ? null : entre(neuf[k], k); if (neuf[k] !== null && v === null) return null; if (v === null) delete r[k]; else r[k] = k === "fixe" ? Math.round(v) : v; } if (!K.some((k) => nb(r[k]) !== null)) return {}; delete r.url; delete r.src; if (lien(neuf.url)) r.url = neuf.url; if (propre(neuf.src, 90)) r.src = propre(neuf.src, 90); r.le = jour; return r; };
  if (actif) { const a = E.actifs.find((x) => x.id === actif), r = a && poser(a.fraisAn, ["t"]); if (!r) return false; if (r.le) a.fraisAn = r; else delete a.fraisAn; return true; }
  const premier = E.personnes?.[0]?.id || "", dedans = E.actifs.find((x) => !classeDe(x).dette && clePortefeuille(x, premier) === portefeuille); if (!dedans) return false; if (!Array.isArray(E.contrats)) E.contrats = [];
  let c = contratsA(E, portefeuille).find((x) => x.frais) || contratsA(E, portefeuille)[0]; const r = poser(c?.frais, ["t", "fixe", "v"]); if (!r) return false; if (!c) { if (!r.le) return true; E.contrats.push((c = { id: id(), enveloppe: enveloppeDe(dedans), plateforme: dedans.plateforme || "", qui: dedans.qui || premier })); }
  if (r.le) c.frais = r; else { delete c.frais; if (!Object.keys(c).some((k) => !["id", "enveloppe", "plateforme", "qui"].includes(k))) E.contrats = E.contrats.filter((x) => x !== c); } return true;
}

// --- ce que le scan vérifie ---------------------------------------------------------------------------------------------------
/** Les frais qui manquent, qui ont vieilli ou qui ont l'air faux. La même forme que calculs/scan.js. dit(x) : un taux en clair. */
export function scannerFrais(E, T, { jour, vu = () => false, dit = (x) => `${x} %` }) {
  const L = [], P = [], ajouter = (point, t) => { if (!vu(t.cle)) L.push({ point, ...t }); }, vieux = (d) => d && (Date.parse(jour) - Date.parse(d)) / 864e5 > 370, noter = (id, nom, d) => P.push({ id, nom, dit: d, n: L.filter((x) => x.point === id).length });
  for (const g of T.pf) { const n = nomContrat(g), S = g.lignes.filter((l) => l.t === null), C = g.contrat.attendu && !g.contrat.sait; if (S.length || C) ajouter("manque", { cle: `fr-manque|${g.cle}|${S.length}${C ? "c" : ""}`, nom: n, dit: [C && "les frais du contrat", S.length && (S.length > 1 ? `les frais de ${S.length} supports` : `les frais de « ${S[0].nom} »`)].filter(Boolean).join(" et "), action: ["frais-voir", { v: g.cle }, "Compléter"] }); }
  noter("manque", "Tous les frais sont notés", `${T.connus} sur ${T.attendus}`);
  for (const g of T.pf) { if (g.contrat.t > 3) ajouter("faux", { cle: `fr-fort|${g.cle}|${g.contrat.t}`, nom: nomContrat(g), dit: `${dit(g.contrat.t)} par an pour un contrat : une virgule oubliée ?`, action: ["frais-modifier", { c: g.cle }, "Vérifier"] }); if (g.contrat.v > 5) ajouter("faux", { cle: `fr-vers|${g.cle}|${g.contrat.v}`, nom: nomContrat(g), dit: `${dit(g.contrat.v)} sur chaque versement : une virgule oubliée ?`, action: ["frais-modifier", { c: g.cle }, "Vérifier"] }); for (const l of g.lignes) if (l.f?.t > 5) ajouter("faux", { cle: `fr-fort|${l.id}|${l.f.t}`, nom: l.nom, dit: `${dit(l.f.t)} par an : une virgule oubliée ?`, action: ["frais-modifier", { v: l.id }, "Vérifier"] }); }
  noter("faux", "Aucun chiffre bizarre", "");
  // Le même support, à deux endroits, avec deux frais différents : l'un des deux est faux.
  const M = new Map(); for (const g of T.pf) for (const l of g.lignes) if (l.f) { const k = l.a.ref?.type === "isin" ? l.a.ref.code : plat(l.nom); (M.get(k) ?? M.set(k, []).get(k)).push(l); }
  for (const [k, S] of M) if (new Set(S.map((l) => l.f.t)).size > 1) ajouter("pareil", { cle: `fr-pareil|${k}|${S.map((l) => l.f.t).join("|")}`, nom: S[0].nom, dit: `Noté à ${[...new Set(S.map((l) => dit(l.f.t)))].join(" et à ")} : le même support a les mêmes frais partout`, action: ["frais-modifier", { v: S[1].id }, "Corriger"] });
  noter("pareil", "Un support, un seul frais", "");
  for (const g of T.pf) { if (vieux(g.contrat.le)) ajouter("vieux", { cle: `fr-vieux|${g.cle}|${g.contrat.le}`, nom: nomContrat(g), dit: "Noté il y a plus d’un an : ces frais ont pu changer", action: ["frais-modifier", { c: g.cle }, "Revoir"] }); for (const l of g.lignes) if (vieux(l.f?.le)) ajouter("vieux", { cle: `fr-vieux|${l.id}|${l.f.le}`, nom: l.nom, dit: "Noté il y a plus d’un an : ces frais ont pu changer", action: ["frais-modifier", { v: l.id }, "Revoir"] }); }
  noter("vieux", "Des frais à jour", "notés il y a moins d’un an");
  return { vus: T.attendus, L, points: P };
}

// --- les moyennes officielles ------------------------------------------------------------------------------------------------
/** Seulement l'AMF, l'ESMA et la Banque de France : refusé par le code, pas seulement par la consigne. */
export const OFFICIELS = /^https:\/\/(?:[a-z0-9-]+\.)*(?:amf-france\.org|esma\.europa\.eu|banque-france\.fr)(?:\/|$)/i;
export const demanderMoyennes = (M) => `Cherche les derniers frais annuels moyens publiés pour les placements des particuliers en France. Cherche seulement sur les sites de l'AMF (amf-france.org), de la Banque de France (banque-france.fr, rapport de l'Observatoire des produits d'épargne financière) et de l'ESMA (esma.europa.eu).
Voici les catégories, avec leur code :
${M.map((m) => `- ${m.id} : ${m.nom}, ${m.dit}`).join("\n")}
Réponds seulement par une ligne pour chaque catégorie trouvée, sans rien d'autre, avec le vrai chiffre lu :
MOYENNE | code | valeur en pour cent par an | année du chiffre | adresse de la page ou du document
N'estime rien. Une catégorie absente de ces trois sites : n'écris pas sa ligne.`;
/** Ce qui est gardé et encore bon : une mémoire abîmée ne s'affiche pas. */
export const moyennesGardees = (x) => Object.fromEntries(Object.entries(x?.m || {}).filter(([, v]) => entre(v?.t, "t") && Number.isInteger(v.an) && OFFICIELS.test(lien(v.url) || "")));
/** -> { [id]: { t, an, url } }. Un chiffre très loin du précédent, trop vieux ou d'un autre site est refusé. */
export function lireMoyennes(texte, M, annee) {
  const R = {}; for (const l of String(texte ?? "").split(/\r?\n/)) { const c = l.replace(/^[\s>*`•-]+/, "").replace(/[*`]/g, "").split("|").map((x) => x.trim()); if (!/^moyenne$/i.test(c[0]) || c.length < 5) continue; const m = M.find((x) => x.id === c[1].toLowerCase()), t = nombreDit(c[2]), an = +(/\b20\d\d\b/.exec(c[3]) || [])[0], url = c.slice(4).map(lien).find((u) => u && OFFICIELS.test(u)); if (!m || !(t > 0) || t > m.t * 2.5 || t < m.t / 2.5 || !(an >= m.an) || an > annee || !url || R[m.id]) continue; R[m.id] = { t, an, url }; }
  return R;
}
