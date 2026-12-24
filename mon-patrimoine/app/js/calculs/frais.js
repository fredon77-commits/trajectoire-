// Mes frais : ce que coûtent les placements par an, puis sur 10 et 20 ans. Un frais inconnu reste inconnu, il n'est jamais deviné.
// Deux étages : le contrat (frais de gestion ou de garde) et le support (frais propres du fonds). Taux en % par an, montants en centimes.
import { PLATEFORMES } from "../contenu/plateformes.js";
import { GENRES } from "./repartition.js";
import { plat } from "./classement.js";
import { somme } from "./budget.js";

const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
export const TAUX_MAX = 20;
export const tauxValable = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= TAUX_MAX;
// Les supports qui prennent leurs propres frais, en plus du contrat. Une action ou un bitcoin n'en a pas.
const INTERNES = new Set(["unites-de-compte", "etf", "fonds", "monetaire", "scpi", "opci", "or-papier", "structure", "private-equity"]);
const CONTRATS = new Set(["assurance-vie", "per", "retraite", "pea", "cto"]), SI_PLATEFORME = new Set(["crypto", "metaux", "crowdfunding"]), MARQUE = new Set(["pea", "cto", "crypto", "metaux", "crowdfunding"]);

export const cleContrat = (portefeuille) => String(portefeuille).replace(/\|/g, ":").replace(/[^\w.:-]/g, "").slice(0, 64) || "autre";
/** Les réponses de la personne, relues avec prudence. */
export function reglagesFrais(e) {
  const F = objet(e.frais) ? e.frais : {}, lire = (o, f) => Object.fromEntries(Object.entries(objet(o) ? o : {}).map(([k, x]) => [k, objet(x) ? f(x) : null]).filter(([, x]) => x && Object.keys(x).length));
  return {
    env: lire(F.env, (x) => ({ ...(tauxValable(x.pct) ? { pct: x.pct } : {}), ...(Number.isFinite(x.fixe) && x.fixe > 0 && x.fixe <= 1e11 ? { fixe: Math.round(x.fixe) } : {}), ...(typeof x.de === "string" ? { de: x.de } : {}) })), lignes: lire(F.lignes, (x) => (tauxValable(x.pct) ? { pct: x.pct } : {})),
    rendement: typeof F.rendement === "number" && F.rendement >= 0 && F.rendement <= 12 ? F.rendement : 5, cible: typeof F.cible === "number" && F.cible >= 0 && F.cible <= 5 ? F.cible : null,
  };
}

/** La plateforme écrite par la personne, si on la connaît. sure : le nom désigne bien ce contrat-là. */
export function plateformeConnue(nom, enveloppe) {
  const p = plat(nom); if (p.length < 3) return null; const L = PLATEFORMES.filter((x) => x.enveloppes.includes(enveloppe)), exact = L.find((x) => plat(x.nom) === p); if (exact) return { pf: exact, sure: true };
  const x = L.find((y) => p.length > 3 && (plat(y.id) === p || plat(y.nom).startsWith(`${p} `) || p.startsWith(`${plat(y.id)} `))); return x ? { pf: x, sure: MARQUE.has(enveloppe) } : null;
}
// Le frais de contrat publié pour ce support. null : la grille ne le dit pas.
export function publie(pf, enveloppe, c, valeur = 0) {
  if (c.contrat) return null; // un contrat entier mélange plusieurs supports : on ne tranche pas à sa place
  const genre = GENRES[c.id], va = (x) => !x.pour || x.pour.includes(genre), t = pf.calcul?.find((x) => x.env.includes(enveloppe) && va(x));
  if (t?.an !== undefined) return { pct: t.an, mini: t.garde ? t.garde * 100 : 0 };
  const g = String(pf.frais.garde ?? "").match(/^0 €(?: jusqu’à ([\d\s\u202f\u00a0]+) €)?$/); if (!g || pf.frais.gestion && !MARQUE.has(enveloppe)) return null;
  return g[1] && valeur > +g[1].replace(/\D/g, "") * 100 ? null : { pct: 0, mini: 0 };
}

/** Tous les contrats, leurs lignes et leurs frais. P : les positions (calculs/performance.js, vue « tout »). */
export function fraisDe(e, P, noms = {}) {
  const R = reglagesFrais(e), G = new Map();
  for (const p of P) { if (p.groupe === "disponible" || !(p.valeur > 0)) continue; const k = cleContrat(p.portefeuille); if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
  const contrats = [...G].map(([cle, L]) => {
    const enveloppe = L[0].portefeuille.split("|")[0], plateforme = L[0].a.plateforme || "", valeur = somme(L, (p) => p.valeur), dit = R.env[cle] || {}, choisi = dit.de && PLATEFORMES.find((x) => x.id === dit.de && x.enveloppes.includes(enveloppe)), k = choisi ? { pf: choisi, sure: true } : plateformeConnue(plateforme, enveloppe), sien = dit.pct !== undefined, demande = CONTRATS.has(enveloppe) || (SI_PLATEFORME.has(enveloppe) && !!plateforme);
    const lignes = L.map((p) => {
      const pub = !sien && k?.sure ? publie(k.pf, enveloppe, p.c, valeur) : null, env = sien ? dit.pct : pub ? pub.pct : null, pct = R.lignes[p.id]?.pct ?? null, interne = INTERNES.has(p.c.id);
      return { id: p.id, nom: p.nom, classe: p.c, valeur: p.valeur, env, mini: pub?.mini || 0, pct, interne, manque: (demande && env === null ? 1 : 0) + (interne && pct === null ? 1 : 0), taux: (env || 0) + (pct || 0), su: env !== null || pct !== null };
    }).sort((a, b) => b.valeur - a.valeur);
    // Un minimum par an remplace le pourcentage quand il est plus élevé.
    const mini = Math.max(0, ...lignes.map((l) => l.mini)), gestion = somme(lignes, (l) => (l.valeur * (l.env || 0)) / 100), minimum = mini > gestion ? mini : 0; if (minimum) for (const l of lignes) { l.taux -= l.env || 0; l.env = 0; }
    const fixe = (dit.fixe || 0) + minimum, T = [...new Set(lignes.map((l) => l.env).filter((x) => x !== null))].sort((a, b) => a - b), manqueEnv = demande && !fixe && lignes.some((l) => l.env === null);
    for (const l of lignes) l.parAn = Math.round((l.valeur * l.taux) / 100 + (fixe * l.valeur) / valeur);
    const su = fixe > 0 || lignes.some((l) => l.su);
    return { cle, enveloppe, nom: noms[enveloppe] || enveloppe, plateforme, qui: L[0].qui, valeur, lignes, fixe, fixeDit: dit.fixe || null, minimum, demande, pct: sien ? dit.pct : null, taux: T, origine: sien ? "toi" : T.length ? "publie" : null, pf: k?.sure ? k.pf : null, propose: !sien && k && !k.sure ? k.pf : null, manqueEnv, su, manque: (manqueEnv ? 1 : 0) + lignes.filter((l) => l.interne && l.pct === null).length, parAn: somme(lignes, (l) => l.parAn) };
  }).sort((a, b) => b.parAn - a.parAn || b.valeur - a.valeur);
  const valeur = somme(contrats, (c) => c.valeur), base = somme(contrats, (c) => (c.fixe ? c.valeur : somme(c.lignes.filter((l) => l.su), (l) => l.valeur))), parAn = somme(contrats, (c) => c.parAn), manque = somme(contrats, (c) => c.manque);
  return { contrats, valeur, base, parAn, manque, demandes: manque + somme(contrats, (c) => (c.demande && !c.manqueEnv ? 1 : 0) + c.lignes.filter((l) => l.interne && l.pct !== null).length), taux: base ? (parAn / base) * 100 : null, rendement: R.rendement, cible: R.cible };
}

/** Ce que les frais font perdre en n années, au même rendement avant frais, sans nouveau versement. cible : taux au-delà duquel on suppose être descendu. */
export function perte(contrats, n, rendement, cible = null) {
  const r = rendement / 100, g = (1 + r) ** n, rente = r ? (g - 1) / r : n; let t = 0;
  for (const c of contrats) for (const l of c.lignes) {
    const part = c.valeur ? (c.fixe * l.valeur) / c.valeur : 0, entier = l.taux + (l.valeur ? (part / l.valeur) * 100 : 0), baisse = cible !== null && entier > cible, f = Math.min(100, baisse ? cible : l.taux) / 100;
    t += l.valeur * g * (1 - (1 - f) ** n) + (baisse ? 0 : part * rente);
  }
  return Math.round(t);
}
/** Ce que vaudrait le tout dans n années. */
export const avenirNet = (contrats, n, rendement, cible = null) => Math.max(0, Math.round(somme(contrats, (c) => c.valeur) * (1 + rendement / 100) ** n) - perte(contrats, n, rendement, cible));

// --- écrire ---------------------------------------------------------------------------------------------
const poser = (e, ou, cle, f) => { const F = objet(e.frais) ? e.frais : {}, L = objet(F[ou]) ? F[ou] : {}, x = f(objet(L[cle]) ? L[cle] : {}), { [cle]: _, ...reste } = L; e.frais = { ...F, [ou]: Object.keys(x).length ? { ...reste, [cle]: x } : reste }; };
const mettre = (x, k, v) => { const { [k]: _, ...r } = x; return v === null || v === undefined ? r : { ...r, [k]: v }; };
export const noterContrat = (e, cle, champ, v) => poser(e, "env", cle, (x) => (champ === "de" ? mettre(mettre(x, "pct", null), "de", v) : mettre(x, champ, v)));
export const noterSupport = (e, id, pct) => poser(e, "lignes", id, (x) => mettre(x, "pct", pct));
export const reglerFrais = (e, champ, v) => { e.frais = { ...(objet(e.frais) ? e.frais : {}), [champ]: v }; };
/** Les frais payés en une fois et notés dans le journal, sur les douze derniers mois. */
export const fraisNotes = (P, depuis) => somme(P.flatMap((p) => p.ops.filter((o) => o.t === "frais" && o.d && o.d > depuis)), (o) => o.montant || 0);
