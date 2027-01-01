// Ce que mon argent me rapporte : les revenus notés (dividendes, loyers, intérêts), mois par mois et par ligne. Montants en centimes.
// Pour un livret dont le taux est connu, les intérêts de l'année en cours sont estimés au 31 décembre, tant que la personne n'a pas noté les vrais.
import { PLACEMENTS } from "../contenu/taux.js";
import { somme } from "./budget.js";
import { aParts, etatDe, finDAn, interetsNotes, opsDe, remunere } from "./mouvements.js";
const PAR = Object.fromEntries(PLACEMENTS.map((p) => [p.id, p])), SANS = new Set(["compte-courant", "especes", "neobanque", "especes-titres", "compte-a-terme"]); // compte à terme : versé au trimestre, à la fin ou jamais, l'estimer serait souvent faux
export const tauxValable = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 20;
/** Le livret rapporte des intérêts connus d'avance. */
export const estLivret = (p) => !SANS.has(p.c.id) && (p.groupe === "disponible" || p.c.id === "pel") && !p.parts;
/** Son taux : celui de la personne, sinon celui publié. Un PEL garde le taux de son ouverture : sans date de 2026, on ne devine pas. */
export function tauxDe(p) {
  if (!estLivret(p)) return null; if (tauxValable(p.a.taux)) return { taux: p.a.taux, sien: true }; const t = p.c.taux && PAR[p.c.taux];
  return !t || t.taux === null || (t.id === "pel" && !(p.depuis >= "2026-01-01")) ? null : { taux: t.taux, sien: false, source: t.source, verifie: t.verifie };
}
/** En janvier : les livrets déjà là au 31 décembre, dont les intérêts ne sont pas encore notés. Un compte relié se met à jour tout seul. */
export const interetsANoter = (P, jour) => { const an = finDAn(jour); return jour.slice(5, 7) !== "01" ? [] : P.filter((p) => p.valeur > 0 && !p.a.lien && tauxDe(p)?.taux > 0 && p.a.suivi?.[0]?.[0] <= `${an}-12-31` && !interetsNotes(p.a, an)); };
const GENRE = { immobilier: "Loyers", bourse: "Dividendes", disponible: "Intérêts", assurance: "Intérêts", projets: "Intérêts", crypto: "Récompenses" };
export const genreDe = (p) => (p.c.id === "pel" || remunere(p.a) ? "Intérêts" : GENRE[p.groupe] || "Revenus");
const revenus = (p) => p.ops.filter((o) => o.t === "revenu" && o.montant > 0 && /^\d{4}-\d\d/.test(o.d || ""));
export const anneesDe = (P, annee) => [...new Set([annee, ...P.flatMap((p) => revenus(p).map((o) => +o.d.slice(0, 4)))])].filter((a) => a <= annee).sort((a, b) => b - a);

// --- un bien loué -----------------------------------------------------------------------------------------
/** Les biens qui peuvent toucher un loyer. Champs facultatifs de l'actif, en centimes par mois : loyer, charges (sans le crédit ni les impôts). */
export const LOUES = ["locatif", "parking", "commerce", "sci", "nue-propriete"];
export const seLoue = (a) => LOUES.includes(a?.classe);
const vendu = (e) => !e.valeur && e.recupere > 0;
/** Le rendement d'un bien loué, sur un an, avant crédit et impôts.
 * brut : un an de loyers ÷ ce que le bien a coûté (achat et travaux). net : la même chose, charges retirées. En pour cent, null si une information manque.
 * loyers : le loyer du mois × 12 s'il est donné, sinon ceux notés ces 12 derniers mois, quand le bien est là depuis un an. charges : celles du mois × 12 si elles sont données, sinon les frais notés sur les mêmes 12 mois ; aucune : null, et pas de net.
 * -> null (pas un bien loué, ou vendu) ou { base, loyers, charges, brut, net, loyersDe: "mois" | "notes" | null, chargesDe, manque: ["loyer", "cout", "charges"] } */
export function rendementLoyer(a, jour) {
  if (!seLoue(a)) return null; const e = etatDe(a); if (vendu(e)) return null;
  const debut = `${+jour.slice(0, 4) - 1}${jour.slice(4)}`, L = opsDe(a).filter((o) => o.d > debut && o.d <= jour), par = (t) => somme(L.filter((o) => o.t === t), (o) => o.montant || 0), long = !!e.depuis && e.depuis <= debut, notes = par("revenu"), frais = par("frais");
  const dit = loyerDe(a), loyers = dit ? parAn(dit) : long && notes ? notes : null, charges = a.charges >= 0 && typeof a.charges === "number" ? a.charges * 12 : loyers !== null && frais ? frais : null, base = e.mise > 0 ? e.mise : null, part = (x) => (x === null || base === null ? null : (x / base) * 100);
  return { base, loyers, charges, brut: part(loyers), net: part(loyers === null || charges === null ? null : loyers - charges), loyersDe: loyers === null ? null : dit ? "mois" : "notes", chargesDe: charges === null ? null : typeof a.charges === "number" ? "mois" : "notes", manque: [loyers === null && "loyer", base === null && "cout", charges === null && "charges"].filter(Boolean) };
}

/** De l’argent prêté à une entreprise, avec un taux écrit au contrat. Ces intérêts sont prévus, jamais reçus tant qu’ils ne sont pas notés. */
export const PRETES = ["obligations-non-cotees", "crowdlending", "crowdfunding-immo"];
export const tauxContrat = (a) => (PRETES.includes(a?.classe) && tauxValable(a.taux) ? a.taux : null);

// --- les dividendes -----------------------------------------------------------------------------------------
/** Ce qui peut verser un dividende, ou un revenu de parts (SCPI). Un PEA ou un compte-titres noté en un seul montant aussi : la personne écrit le total. */
export const VERSEURS = ["action", "etf", "fonds", "siic", "scpi", "opci", "parts-societe", "pea", "pea-pme", "cto", "unites-de-compte", "crowdfunding-immo", "crowdlending", "obligations-non-cotees", "fractionne"];
/** Un contrat noté en un seul montant : ce qu'il y a dedans et qui verse (une SCPI, par exemple) s'écrit à part, dans son champ verse : [{ id, nom, montant, mois }]. montant : ce qui tombe tous les « mois » mois (1, 3, 6 ou 12), en centimes. */
export const CONTRATS = ["assurance-vie", "capitalisation", "assurance-vie-lux", "per"];
export const sourcesDe = (a) => (Array.isArray(a?.verse) ? a.verse : []);
export const parAn = (s) => Math.round((s.montant * 12) / s.mois);
/** Une ligne à part dans « Mes dividendes », avec ce qu'elle verse et tous les combien : un bien loué, ou un autre bien ajouté à la main (« Autre bien » avec un champ verse). */
export const aLoyer = (a) => seLoue(a) || (a?.classe === "autre" && sourcesDe(a).length > 0);
/** Ce qu'elle verse : { montant, mois }, en centimes tous les « mois » mois. Un compte rémunéré change à chaque fois : dès deux versements notés, c'est leur moyenne, sur un an au plus. Écrit dans « Mes dividendes » (son champ verse), sinon son loyer du mois. null : inconnu. */
export function loyerDe(a) { if (!aLoyer(a)) return null; const s = sourcesDe(a)[0]; if (s && remunere(a)) { const N = opsDe(a).filter((o) => o.t === "revenu" && o.montant > 0 && o.d).sort((x, y) => (x.d < y.d ? -1 : 1)).slice(-12 / s.mois); if (N.length > 1) return { montant: Math.round(somme(N, (o) => o.montant) / N.length), mois: s.mois, moyenne: N.length }; } return s ? { montant: s.montant, mois: s.mois } : a.loyer > 0 ? { montant: a.loyer, mois: 1 } : null; }
/** Ce que rapporte un bien en une année : { notes, reste }, en centimes. notes : les loyers notés. reste : ce qui manque pour que son rythme tienne toute l'année, ou depuis son achat. Rien sans rythme connu, ni pour un bien vendu. */
export function loyersDe(a, annee) {
  const notes = somme(opsDe(a).filter((o) => o.t === "revenu" && o.montant > 0 && +(o.d || "").slice(0, 4) === annee), (o) => o.montant), l = loyerDe(a), e = etatDe(a); if (!l || vendu(e)) return { notes, reste: 0 };
  const an = e.depuis ? +e.depuis.slice(0, 4) : 0, mois = !an || an < annee ? 12 : an > annee ? 0 : 13 - +e.depuis.slice(5, 7);
  return { notes, reste: Math.max(0, Math.round((l.montant * mois) / l.mois) - notes) };
}
/** La même chose pour des parts (SCPI) : ce que la personne a écrit pour un an, une fois retiré ce qui est noté. Sans chiffre écrit, rien n'est prévu. */
export function partsDe(a, annee) {
  const notes = somme(opsDe(a).filter((o) => o.t === "revenu" && o.montant > 0 && +(o.d || "").slice(0, 4) === annee), (o) => o.montant), e = etatDe(a), dit = aParts(a) ? (a.divPart > 0 && e.q > 0 ? a.divPart * e.q : 0) : a.divAn > 0 && a.valeur > 0 ? a.divAn : 0; if (!dit) return { notes, reste: 0 };
  const an = e.depuis ? +e.depuis.slice(0, 4) : 0, mois = !an || an < annee ? 12 : an > annee ? 0 : 13 - +e.depuis.slice(5, 7); return { notes, reste: Math.max(0, Math.round((dit * mois) / 12) - notes) };
}
/** Le prochain loyer attendu, "AAAA-MM" : le dernier reçu, plus son rythme. null sans rythme ou sans loyer reçu. */
export function prochainLoyer(a) { const l = loyerDe(a), d = opsDe(a).filter((o) => o.t === "revenu" && o.montant > 0 && o.d).map((o) => o.d).sort().at(-1); if (!l || !d) return null; const n = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + l.mois; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; }
/** Les loyers attendus d'ici n mois : [{ cle, total, L: [{ id, nom, montant }] }]. Seulement un rythme dit et un premier versement noté, jamais une supposition. Ce mois-ci en fait partie tant que rien n'est noté, un retard non. */
export function loyersAVenir(P, jour, n = 4) {
  const m = (c) => +c.slice(0, 4) * 12 + +c.slice(5, 7) - 1, cle = (k) => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`, ici = m(jour), M = Array.from({ length: n }, (_, i) => ({ cle: cle(ici + i), total: 0, L: [] }));
  for (const p of P) { const l = loyerDe(p.a), d = prochainLoyer(p.a); if (!l || !d || vendu(etatDe(p.a)) || remunere(p.a)) continue; for (let k = m(d); k < ici + n; k += l.mois) if (k >= ici) { const x = M[k - ici]; x.total += l.montant; x.L.push({ id: p.id, nom: p.nom, montant: l.montant }); } }
  return M.filter((x) => x.L.length);
}
/** Les lignes à montrer dans « Mes dividendes ». Un bien loué dès que son loyer est connu, ou noté une fois. */
export const verseDividende = (p) => !remunere(p.a) && ((aLoyer(p.a) && (loyerDe(p.a) || revenus(p).length > 0)) || VERSEURS.includes(p.c.id) || (genreDe(p) === "Dividendes" && revenus(p).length > 0) || sourcesDe(p.a).length > 0 || revenus(p).some((o) => o.src));
/** Les positions de « Mes dividendes ». D'un contrat, seulement ce qui vient de ses SCPI : ses intérêts à lui n'en sont pas. */
export const quiVersent = (P) => P.filter(verseDividende).map((p) => (CONTRATS.includes(p.c.id) ? { ...p, ops: p.ops.filter((o) => o.src) } : p));
const court = (d) => `${+d.slice(0, 4) - 1}${d.slice(4)}`;
// Un seul loyer noté ne dit pas l’année : on demande tous les combien.
function loyerLigne(p, annee, jour) { const T = revenus(p), l = loyerDe(p.a), tenue = !vendu(etatDe(p.a)), douze = somme(T.filter((o) => o.d > court(jour) && o.d <= jour), (o) => o.montant); return { p, s: null, loue: true, nom: p.nom, recu: somme(T.filter((o) => +o.d.slice(0, 4) === annee), (o) => o.montant), douze, dit: l?.montant ?? null, mois: l?.mois ?? null, moyenne: l?.moyenne || 0, prevu: !tenue ? null : l ? parAn(l) : T.some((o) => o.d <= `${court(jour).slice(0, 7)}-31`) ? douze || null : null, rend: null, tenue }; }
/** Les comptes qui versent des intérêts, à part des dividendes et des loyers. */
export const comptesRemuneres = (P, annee, jour) => P.filter((p) => remunere(p.a)).map((p) => loyerLigne(p, annee, jour));
/** Les dividendes, à part. Champs facultatifs de l'actif, en centimes par an : divPart (une part), divAn (toute la ligne, sans nombre de parts).
 * recu : noté cette année-là. douze : noté ces 12 derniers mois. prevu : sur un an, ce que la personne a écrit, sinon ce qu'elle a reçu ces 12 derniers mois ; null si rien n'est connu. Rien n'est deviné.
 * s : la SCPI d'un contrat (voir CONTRATS), qui a sa propre ligne. loue : un bien loué, ou ajouté à la main (dit : ce qui tombe tous les « mois » mois).
 * seul : un seul versement noté, rien d'écrit. On demande tous les combien il revient, sans le deviner.
 * -> { L: [{ p, s, nom, recu, douze, dit, prevu, rend, tenue }], recu, prevu, suivi } ; suivi : au moins une ligne en dit quelque chose. */
export function dividendes(P, annee, jour) {
  const L = quiVersent(P).flatMap((p) => {
    if (aLoyer(p.a)) return [loyerLigne(p, annee, jour)];
    const S = sourcesDe(p.a), T = revenus(p), global = CONTRATS.includes(p.c.id), an = (O) => somme(O.filter((o) => +o.d.slice(0, 4) === annee), (o) => o.montant);
    const dedans = S.map((s) => { const O = T.filter((o) => o.src === s.id); return { p, s, nom: s.nom, recu: an(O), douze: 0, dit: s.montant, prevu: p.valeur > 0 ? parAn(s) : null, rend: null, tenue: p.valeur > 0 }; }), R = T.filter((o) => !S.some((s) => s.id === o.src));
    if (global && !R.length && (p.a.divAn ?? null) === null) return dedans;
    const n = p.quantite, dit = aParts(p.a) ? p.a.divPart ?? null : p.a.divAn ?? null, douze = somme(R.filter((o) => o.d > court(jour) && o.d <= jour), (o) => o.montant), tout = aParts(p.a) ? n > 0 : p.valeur > 0;
    const tx = dit === null ? tauxContrat(p.a) : null, prevu = !tout ? null : dit !== null ? Math.round(aParts(p.a) ? dit * n : dit) : tx !== null ? Math.round((p.valeur * tx) / 100) : global ? null : douze || null;
    return [...dedans, { p, s: null, nom: p.nom, recu: an(R), douze, dit, contrat: tx, prevu, rend: prevu && p.valeur > 0 ? (prevu / p.valeur) * 100 : null, tenue: tout, ...(tout && dit === null && tx === null && !global && R.filter((o) => o.d <= jour).length === 1 && douze ? { seul: douze } : {}) }];
  }).filter((x) => x.recu || x.tenue).sort((a, b) => (b.prevu ?? -1) - (a.prevu ?? -1) || b.recu - a.recu || b.p.valeur - a.p.valeur);
  return { L, recu: somme(L, (x) => x.recu), prevu: somme(L, (x) => x.prevu || 0), suivi: L.some((x) => x.recu || x.prevu) };
}

/** Un seul chiffre pour tout le site : ce que l'argent rapporte sur un an. Les dividendes et loyers prévus, plus les intérêts des livrets sur une année pleine, au solde d'aujourd'hui. -> { verses, interets, total } */
export function surUnAn(P, annee, jour) {
  const verses = dividendes(P, annee, jour).prevu, interets = somme(comptesRemuneres(P, annee, jour), (x) => x.prevu || 0) + somme(P.filter((p) => p.valeur > 0 && estLivret(p)), (p) => { const t = tauxDe(p), d = somme(revenus(p).filter((o) => o.d > court(jour) && o.d <= jour), (o) => o.montant); return t ? Math.round((p.valeur * t.taux) / 100) : d; }); return { verses, interets, total: verses + interets };
}
/** P : les positions (vue « biens »). jour : aujourd'hui, "AAAA-MM-JJ". */
export function rapporte(P, annee, jour) {
  const reel = +jour.slice(0, 4), mois = Array.from({ length: 12 }, (_, i) => ({ i, note: 0, estime: 0 })), sources = [], inconnus = [];
  for (const p of P) {
    const L = revenus(p).filter((o) => +o.d.slice(0, 4) === annee), m = Array(12).fill(0); for (const o of L) m[+o.d.slice(5, 7) - 1] += o.montant;
    let estime = 0, couru = 0, taux = null; if (annee === reel && !L.length && p.valeur > 0 && estLivret(p)) {
      taux = tauxDe(p); if (!taux) inconnus.push(p);
      else { const part = p.depuis > `${annee}-01-01` ? Math.max(0, (Date.UTC(annee + 1, 0, 1) - Date.parse(p.depuis)) / 864e5 / 365) : 1; const passe = (o) => Math.min(1, Math.max(0, (Date.parse(o.d) - Date.UTC(annee, 0, 1)) / 864e5 / 365)), V = part === 1 ? p.ops.filter((o) => ["achat", "vente"].includes(o.t) && !o.initial && o.montant > 0 && o.d >= `${annee}-01-01` && o.d <= jour) : [], jusque = p.valeur * Math.min(1, part) - somme(V, (o) => (o.t === "achat" ? 1 : -1) * o.montant * passe(o)); estime = Math.max(0, Math.round((jusque * taux.taux) / 100)); // couru : la même chose, arrêtée à aujourd’hui
        const f = (Date.parse(jour) - Date.UTC(annee, 0, 1)) / 864e5 / 365, la = p.valeur * Math.max(0, Math.min(1, f) - (1 - Math.min(1, part))) - (part === 1 ? p.valeur - jusque : 0); couru = Math.max(0, Math.min(estime, Math.round((la * taux.taux) / 100))); }
    }
    const note = somme(m); m.forEach((x, i) => { mois[i].note += x; }); mois[11].estime += estime; if (note || estime) sources.push({ id: p.id, nom: p.nom, p, genre: L.length && L.every((o) => o.src) ? "Dividendes" : genreDe(p), groupe: p.groupe, note, estime, couru, total: note + estime, taux, mois: m, ops: L });
  }
  const note = somme(sources, (s) => s.note), estime = somme(sources, (s) => s.estime), limite = `${annee - 1}${annee === reel ? jour.slice(4) : "-12-31"}`, avant = somme(P.flatMap((p) => revenus(p).filter((o) => o.d >= `${annee - 1}-01-01` && o.d <= limite)), (o) => o.montant);
  return { annee, mois, sources: sources.sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr")), inconnus, note, estime, total: note + estime, avant };
}
/** Un mois : ce qui est tombé, ligne par ligne. */
export const duMois = (r, i) => r.sources.flatMap((s) => [...s.ops.filter((o) => +o.d.slice(5, 7) - 1 === i).map((o) => ({ s, o, montant: o.montant })), ...(i === 11 && s.estime ? [{ s, o: null, montant: s.estime }] : [])]).sort((a, b) => (a.o?.d || "9") < (b.o?.d || "9") ? -1 : 1);
/** Les genres (loyers, dividendes…) et leur total. */
export function parGenre(r) { const G = new Map(); for (const s of r.sources) { const g = G.get(s.genre) || { genre: s.genre, groupe: s.groupe, total: 0, estime: 0 }; g.total += s.total; g.estime += s.estime; G.set(s.genre, g); } return [...G.values()].sort((a, b) => b.total - a.total); }
