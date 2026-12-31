// Le compteur fiscal des cryptos : ventes et paiements de l'année, en montants bruts, face au seuil de contenu/taux.js. Commun au foyer fiscal.
// Comptent : une vente contre une monnaie officielle, un achat payé en crypto. Ne compte pas : une crypto contre une autre, stablecoins compris.
//
// D'où viennent les ventes : les mouvements « vente » des actifs crypto (op.contre : absent ou "euros", "paiement", "echange", "non"), et E.cessions, notées à la main pour ce que l'appli ne suit pas :
//   { id, d, annee, contre: "euros" | "paiement" | "echange" | "inconnu" (nature à confirmer : toujours « à vérifier »), montant (centimes ou null), statut: "fait" | "prevu" | "verif", nom, plateforme, qui? }
//
// compteur(E, { annee, qui, jour, cours }) -> { annee, seuil, total, part, reste, etat, prevu, aVerifier, liste, annees, estimation }
//   qui : null pour tout le foyer (le cas normal), ou l'id d'une personne qui déclare seule. total, prevu, aVerifier, reste : centimes. reste est négatif si le seuil est dépassé.
//   part : en % du seuil, non arrondie : c'est etat qui décide, jamais un arrondi. etat : "tranquille", "proche" (dès 80 %) ou "depasse" (au-dessus de 305 €, pas à 305 € pile).
//   liste : les plus récentes d'abord, [{ id, source: "actif" | "main", actif (id ou null), nom, plateforme, qui, d, annee, contre, montant, statut, compte }]. compte : vrai si la ligne entre dans total.
//     statut "verif" : je ne sais pas encore si elle compte (quantité baissée sans mouvement, montant ou date à préciser, NFT). Jamais comptée, montrée à part.
//   annees : [2026, 2025…], l'année en cours toujours comprise.
//   estimation : null tant que le seuil n'est pas dépassé. Sinon { gain, impot, detail: [{ id, gain, globale, acquisition }], manque: [] }, ou { gain: null, impot: null, detail: [], manque: [{ quoi, actif, nom, d }] }.
//     quoi : "prix" (le prix de cette crypto le jour d'une vente), "cout" (un prix d'achat), "date" (une date d'achat), "suivi" (une vente d'une crypto hors de l'appli), "echange" (ce qui a été reçu en échange), "verif" (une ligne à vérifier), "plusieurs" (cryptos au nom de plusieurs personnes), "nft".
//     Les frais ne sont pas retirés et toutes les cryptos doivent être dans l'appli : c'est un ordre de grandeur, pas une déclaration.
// verifier(c, { jour }) -> { ok, champ, erreur }. noter, modifier, supprimer(E, …) : à appeler dans maj(). jumelle(E, c) -> une ligne qui ressemble (même vente notée deux fois ?), ou null.
// marquer(E, idActif, idOp, { contre, globale }) : dit contre quoi une vente suivie a été faite, sans toucher aux quantités.
// tableau(E, annee, qui) -> les lignes d'un export CSV, titres compris.
import { classeDe, opsDe, relireCessions, jourDe } from "./mouvements.js";
import { positions } from "./performance.js";
import { FISCAL } from "../contenu/taux.js";
import { somme } from "./budget.js";

export const SEUIL = FISCAL.cryptoSeuil.valeur * 100, PROCHE = 0.8;
export const CONTRE = { euros: "Vente en euros", paiement: "Achat payé en crypto", echange: "Échange contre une autre crypto", non: "Ni vente, ni paiement", inconnu: "Nature à confirmer" };
const estCrypto = (a) => classeDe(a).groupe === "crypto", imposable = (c) => c.contre === "euros" || c.contre === "paiement", ecart = (a, b) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 864e5), recentes = (a, b) => ((a.d || "") < (b.d || "") ? 1 : (a.d || "") > (b.d || "") ? -1 : 0);

function toutes(E, qui) {
  const premier = E.personnes?.[0]?.id || "", suivies = E.actifs.filter(estCrypto).flatMap((a) => opsDe(a).filter((o) => o.t === "vente").map((o) => {
    const flou = (o.auto && !o.contre) || o.montant === null || (a.classe === "nft" && !o.contre), c = { id: `${a.id}:${o.id}`, source: "actif", actif: a.id, op: o.id, nom: a.nom || classeDe(a).nom, plateforme: a.plateforme || "", qui: a.qui || premier, d: o.d, annee: o.d ? +o.d.slice(0, 4) : null, contre: o.contre || "euros", montant: o.montant, statut: flou ? "verif" : "fait" };
    return { ...c, compte: c.statut === "fait" && imposable(c) };
  })), main = relireCessions(E.cessions).map((c) => { const x = { ...c, source: "main", actif: null, qui: c.qui || premier, statut: c.statut === "fait" && c.montant === null && imposable(c) ? "verif" : c.statut }; return { ...x, compte: x.statut === "fait" && imposable(x) }; });
  return [...suivies, ...main].filter((c) => !qui || c.qui === qui);
}
export function compteur(E, { annee, qui = null, jour = jourDe(), cours = null } = {}) {
  const T = toutes(E, qui), an = +jour.slice(0, 4); annee ??= an; const liste = T.filter((c) => c.annee === annee).sort(recentes), total = somme(liste.filter((c) => c.compte), (c) => c.montant), brut = (s) => somme(liste.filter((c) => c.statut === s && (imposable(c) || c.contre === "inconnu")), (c) => c.montant || 0);
  const etat = total > SEUIL ? "depasse" : total >= SEUIL * PROCHE ? "proche" : "tranquille";
  return { annee, seuil: SEUIL, total, part: (total / SEUIL) * 100, reste: SEUIL - total, etat, prevu: brut("prevu"), aVerifier: brut("verif"), liste, annees: [...new Set([an, annee, ...T.map((c) => c.annee).filter(Boolean)])].sort((a, b) => b - a), estimation: etat === "depasse" ? estimer(E, annee, T, { qui, cours }) : null };
}

// Méthode officielle : gain = prix de cession − prix total d'acquisition × prix de cession ÷ valeur de toutes les cryptos à ce moment. Chaque vente use sa part du prix d'acquisition, les suivantes partent du reste.
const RANG = { achat: 0, vente: 1 };
/** Le gain des ventes déjà faites dans l'année, même sous le seuil : il redevient taxable si une autre vente fait passer au-dessus. null : il manque un prix ou une date. */
export const gainDesVentes = (E, { annee, qui = null, cours = null } = {}) => estimer(E, annee, toutes(E, qui), { qui, cours }).gain;
/** Le prix total d'acquisition qu'il reste aujourd'hui, une fois retirée la part de chaque vente passée -> { vendu, acquis }. acquis : null s'il manque un prix ou un achat. vendu : le total des ventes qui comptent, toutes années. */
export function acquisRestant(E, { qui = null, jour = jourDe(), cours = null } = {}) {
  const T = toutes(E, qui), V = T.filter((c) => c.compte && (!c.d || c.d <= jour)), vendu = somme(V, (c) => c.montant); if (!V.length) return { vendu, acquis: null }; const x = estimer(E, +jour.slice(0, 4), T, { qui, cours, jusquau: jour }); return { vendu, acquis: x.manque.length ? null : x.acquis };
}
/** L'impôt des ventes d'une seule crypto, toutes années, en centimes : sa part de l'impôt de chaque année, au prorata de ses gains. 0 sous le seuil. null : il manque un prix, une date ou un achat. */
export function impotVentesDe(E, idActif, { qui = null, jour = jourDe(), cours = null } = {}) {
  const V = toutes(E, qui).filter((c) => c.actif === idActif && c.statut !== "prevu" && c.contre !== "echange" && c.contre !== "non"); if (V.some((c) => !c.compte || !c.annee)) return null; let t = 0;
  for (const annee of new Set(V.map((c) => c.annee))) {
    const K = compteur(E, { annee, qui, jour, cours }); if (K.etat !== "depasse") continue; const x = K.estimation; if (!x || x.impot === null) return null;
    const plus = (L) => somme(L, (y) => Math.max(0, y.gain)), tous = plus(x.detail); if (tous) t += (x.impot * plus(x.detail.filter((y) => V.some((c) => c.id === y.id)))) / tous;
  }
  return Math.round(t);
}
function estimer(E, annee, T, { qui, cours, jusquau = null }) {
  const manque = [], dire = (quoi, a, d = null) => { const x = { quoi, actif: a?.id ?? null, nom: a?.nom || "", d }; if (!manque.some((y) => y.quoi === x.quoi && y.actif === x.actif && y.nom === x.nom && y.d === x.d)) manque.push(x); };
  const P = positions(E, { vue: "crypto", qui: qui || "tous", cours }), comptees = T.filter((c) => c.compte && c.annee <= annee), fin = jusquau || comptees.map((c) => c.d).sort().at(-1), debut = comptees.map((c) => c.d).sort()[0];
  if (new Set(P.map((p) => p.qui)).size > 1) dire("plusieurs"); for (const c of T.filter((x) => x.source === "main" && x.statut !== "prevu" && (!x.d || x.d <= fin))) dire("suivi", { id: null, nom: c.nom }, c.d); if (P.some((p) => p.a.classe === "nft" && (p.valeur || p.ops.length))) dire("nft");
  const L = [];
  for (const p of P) for (const o of p.ops) {
    if (o.t !== "achat" && o.t !== "vente") continue; let d = o.d;
    if (!d) { if (o.initial && p.ops.some((x) => x.t === "vente" && x.d <= debut)) d = ""; else { dire("date", p); continue; } }
    if (o.auto && o.t === "achat" && d > debut) dire("date", p); if (d > fin) continue;
    if (o.t === "vente" && ((o.auto && !o.contre) || o.montant === null)) dire("verif", p, o.d); if (o.contre === "non") dire("suivi", p, o.d);
    if (o.t === "achat" && o.montant === null && o.contre !== "echange") dire("cout", p); L.push({ p, o, d });
  }
  // Une crypto reçue en échange n'est pas un achat en euros : sans cette marque, son prix compterait deux fois.
  const recus = L.filter((x) => x.o.t === "achat" && x.o.contre === "echange"); for (const x of L) if (x.o.t === "vente" && x.o.contre === "echange") { const i = recus.findIndex((y) => y.p !== x.p && ecart(y.d, x.d) <= 3 && Math.abs((y.o.montant || 0) - x.o.montant) <= x.o.montant * 0.1); if (i < 0) dire("echange", x.p, x.d); else recus.splice(i, 1); }
  L.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : RANG[a.o.t] - RANG[b.o.t]));
  const Q = new Map(P.map((p) => [p, 0])), detail = []; let acquis = 0;
  const valeur = (p, d) => { const x = p.points.findLast(([j]) => j <= d); if (!x || ecart(x[0], d) > 1) { dire("prix", p, d); return 0; } return p.parts ? Q.get(p) * x[1] : x[1]; };
  for (const { p, o, d } of L) {
    if (o.t === "achat") { Q.set(p, Q.get(p) + (o.q || 0)); if (o.contre !== "echange") acquis += o.montant || 0; continue; }
    if (!o.contre || o.contre === "euros" || o.contre === "paiement") {
      const globale = o.globale || Math.round(somme(P.filter((x) => (x.parts ? Q.get(x) > 1e-9 : x.ops.some((y) => !y.d || y.d <= d))), (x) => (x === p && p.parts ? Q.get(p) * o.prix : valeur(x, d)))), part = globale ? (acquis * o.montant) / globale : 0;
      if (!globale || o.montant > globale * 1.001) dire("prix", p, d); if (+d.slice(0, 4) === annee) detail.push({ id: `${p.id}:${o.id}`, gain: o.montant - part, globale, acquisition: Math.round(part) }); acquis = Math.max(0, acquis - part);
    }
    Q.set(p, Math.max(0, Q.get(p) - (o.q || 0)));
  }
  if (jusquau) return { acquis: Math.round(acquis), manque }; if (manque.length || !detail.length) return { gain: null, impot: null, detail: [], manque };
  const gain = Math.round(somme(detail, (x) => x.gain)); return { gain, impot: Math.max(0, Math.round((gain * FISCAL.pfu.valeur) / 100)), detail: detail.map((x) => ({ ...x, gain: Math.round(x.gain) })), manque };
}

/** Ce que valaient toutes les cryptos juste avant une vente, d'après les prix notés sur le site ce jour-là ou avant. -> { valeur, vieux (jours du prix le plus ancien), sans: [noms sans prix], jumeau (un achat le même jour) } ou null. Une proposition à vérifier, jamais écrite toute seule. */
export function valeurAvant(E, idActif, idOp, { qui = null, cours = null } = {}) {
  const P = positions(E, { vue: "crypto", qui: qui || "tous", cours }).filter((p) => p.a.classe !== "nft"), v = P.find((p) => p.id === idActif)?.ops.find((o) => o.id === idOp); if (!v?.d) return null; let valeur = 0, vieux = 0, jumeau = false; const sans = [];
  for (const p of P) {
    const avant = p.ops.filter((o) => !o.d || o.d < v.d); if (p.ops.some((o) => o.t === "achat" && o.d === v.d)) jumeau = true;
    const q = avant.reduce((n, o) => (o.t === "achat" ? n + (o.q || 0) : o.t === "vente" ? Math.max(0, n - (o.q || 0)) : n), 0), x = p.points.findLast(([j]) => j <= v.d), prix = p.id === idActif && v.prix > 0 ? v.prix : x?.[1];
    if (p.parts ? !(q > 1e-9) : !avant.length) continue; if (!(prix > 0)) { sans.push(p.nom); continue; } valeur += p.parts ? q * prix : prix; if (!(p.id === idActif && v.prix > 0)) vieux = Math.max(vieux, ecart(x[0], v.d));
  }
  return valeur > 0 ? { valeur: Math.round(valeur), vieux, sans, jumeau } : null;
}

// --- noter à la main ------------------------------------------------------------------------------------
const non = (champ, erreur) => ({ ok: false, champ, erreur });
export function verifier(c, { jour = jourDe() } = {}) {
  const x = relireCessions([{ ...c, id: c.id ?? "x" }])[0], flou = c.statut === "verif";
  if (!x.montant && !flou && x.contre !== "echange") return non("montant", "Indique le montant brut en euros, avant les frais."); if (x.montant > 1e11) return non("montant", "Ce montant est trop grand.");
  if (!x.d && !flou) return non("d", "Indique la date."); if (x.d && x.d < "2009-01-01") return non("d", "Cette date est trop ancienne."); if (x.d > jour && c.statut === "fait") return non("d", "Cette date est à venir : note l’opération comme prévue.");
  if (!x.d && !x.annee) return non("d", "Indique au moins l’année."); return { ok: true, c: x };
}
export function noter(E, c, o) { const r = verifier(c, o); if (r.ok) (E.cessions ??= []).push(r.c); return r; }
export function modifier(E, id, c, o) { const i = (E.cessions || []).findIndex((x) => x.id === id); if (i < 0) return non("id", "Cette opération n’existe plus."); const r = verifier({ ...E.cessions[i], ...c, id }, o); if (r.ok) E.cessions[i] = r.c; return r; }
export function supprimer(E, id) { E.cessions = (E.cessions || []).filter((x) => x.id !== id); if (!E.cessions.length) delete E.cessions; }
export function jumelle(E, c) {
  return toutes(E).find((x) => x.id !== c.id && x.annee === (c.d ? +c.d.slice(0, 4) : c.annee) && imposable(x) && imposable(c) && (x.statut === "prevu" && c.statut === "fait" ? (x.plateforme || "").toLowerCase() === (c.plateforme || "").toLowerCase() && (!x.d || !c.d || ecart(x.d, c.d) <= 15) : x.montant && c.montant && Math.abs(x.montant - c.montant) <= 200 && x.d && c.d && ecart(x.d, c.d) <= 3)) || null;
}
export function marquer(E, idActif, idOp, { contre, globale } = {}) {
  const a = E.actifs.find((x) => x.id === idActif), o = a?.ops?.find((x) => x.id === idOp && (x.t === "vente" || (x.t === "achat" && contre === "echange") || (x.t === "achat" && contre === null))); if (!o) return false;
  if (contre !== undefined) { if (contre) o.contre = contre; else delete o.contre; } if (globale !== undefined) { if (globale > 0) o.globale = Math.round(globale); else delete o.globale; } return true;
}
export function tableau(E, annee, qui = null) {
  const S = { fait: "Réalisée", prevu: "Prévue", verif: "À vérifier" }, m = (c) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
  return [["Date", "Crypto ou opération", "Plateforme", "Type", "Montant brut (EUR)", "Statut", "Compte dans le seuil"], ...toutes(E, qui).filter((c) => c.annee === annee).sort((a, b) => -recentes(a, b)).map((c) => [c.d || "", c.nom, c.plateforme, CONTRE[c.contre], m(c.montant), S[c.statut], c.compte ? "Oui" : "Non"])];
}
