// Brut, impôt, net : ce qu'il resterait si l'on vendait aujourd'hui une ligne, un portefeuille, les placements, ou tout. Une estimation, jamais un conseil : le site dit la règle et le chiffre, pas quoi faire.
//
// contexte(E, { jour, cours, positions }) -> C, calculé une fois : les contrats entiers, les foyers, les ventes déjà faites cette année.
// vendre(C, L) -> le résultat de la vente de ces lignes-là, le même jour : { brut, gain, impot, frais, net, inconnus: [parts sans chiffre], parts, fraisParts, fraisSans }. net : le brut, moins l'impôt, moins les frais de vente notés.
//   parts : [{ regime, cle, ids, brut, gain (frais de vente retirés, quand la règle le veut : frais), impot, taux, manque: { quoi: [...], actif, cle }, suppose: [mots], ... }]. impot null : il manque quelque chose, ou le site ne connaît pas la règle. Jamais un chiffre inventé.
//   impot (le total) additionne ce qui est connu : net est donc un maximum tant que inconnus n'est pas vide.
// detail(C, L) -> { total, rangs, effet } : chaque portefeuille vendu seul, puis l'écart quand tout est vendu la même année (une perte réduit un gain, l'abattement ne sert qu'une fois). Les rangs et l'écart font toujours le total.
import { positions, portefeuilles } from "./performance.js";
import { enveloppeDe, contratsA, clePortefeuille, etatDe, jourDe, remunere } from "./mouvements.js";
import { contratPour, impotTitres, rachatsDe } from "./effets.js";
import { acquisRestant, compteur, gainDesVentes, SEUIL } from "./fiscal-crypto.js";
import { foyers } from "./profil.js";
import { trancheEstimee } from "./revenus-impot.js";
import { anneesPleines, dansAns, venteImmo, venteMetal, venteObjet, venteParts, lotsRestants } from "./impot-vente.js";
import { retraitPea, rachatsAssurance, abattementAssurance, sortiePer, sortieSalariale, gainDuRetrait, surGain } from "./impot-contrat.js";
import { fraisVente } from "./frais-vente.js";
import { FISCAL } from "../contenu/taux.js";
import { somme } from "./budget.js"; import { avisDe } from "./avis-impot.js"; import { auBareme } from "./op2.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), dans = (...L) => new Set(L);
const LIBRES = dans("livret-a", "ldds", "lep", "livret-jeune"), COMPTES = dans("compte-courant", "especes", "neobanque", "especes-titres"), PRETS = dans("crowdfunding-immo", "crowdlending", "compte-courant-associe", "pret-proche", "creance"), USAGE = dans("voiture", "meubles", "materiel"), PRECIEUX = dans("montre", "bijoux", "art", "collection"), MEUBLE = dans("vin", "moto", "bateau", "mode", "musique"), SANS_REGLE = dans("nft", "stock-options", "nue-propriete", "viager", "foret", "droits", "autre");
/** La règle d'impôt d'une ligne, trouvée d'après son enveloppe puis son type. */
export function regimeDe(p) {
  const e = enveloppeDe(p.a), g = p.groupe, c = p.c.id; if (["pea", "per"].includes(e)) return e; if (e === "assurance-vie") return "assurance"; if (LIBRES.has(c)) return "libre"; if (COMPTES.has(c)) return "compte";
  if (c === "cel" || c === "pel") return "logement"; if (g === "disponible" || remunere(p.a)) return "interets"; if (c === "residence") return "residence"; if (SANS_REGLE.has(c)) return "inconnu"; if (c === "fonds-euros" || c === "unites-de-compte") return "sans-contrat";
  if (g === "retraite") return ["pee", "perco"].includes(c) ? "salariale" : "inconnu"; if (e === "cto" || c === "or-papier" || c === "opci" || c === "fractionne") return "titres"; if (g === "metaux") return "metaux"; if (g === "crypto") return "crypto"; if (PRETS.has(c)) return "pret"; if (g === "projets") return "titres";
  if (g === "immobilier") return c === "scpi" || c === "sci" ? "parts" : "immobilier"; if (g === "objets") return USAGE.has(c) ? "usage" : PRECIEUX.has(c) || MEUBLE.has(c) ? "objet" : "inconnu"; return "titres";
}

// L'argent né dans l'enveloppe et resté dedans : un dividende ou le gain d'une vente gardés en espèces, ou replacés. Ce n'est pas un versement, l'impôt le compte comme du gain.
function nesDedans(E, cle, premier) {
  const D = (E.actifs || []).filter((a) => clePortefeuille(a, premier) === cle), ids = new Set(D.map((a) => a.id)), reste = (o) => (o.lie || []).some((l) => l.t === "actif" && ids.has(l.id));
  return somme(D, (a) => { const V = (a.ops || []).filter((o) => o.t === "vente"), e = V.length && V.every(reste) ? etatDe(a).encaisse || 0 : 0; return e + somme((a.ops || []).filter((o) => o.t === "revenu" && reste(o)), (o) => o.montant || 0); });
}
export function contexte(E, { jour = jourDe(), cours = null, positions: P = null } = {}) {
  P ??= positions(E, { vue: "biens", cours }); const annee = +jour.slice(0, 4), premier = E.personnes?.[0]?.id || "", F = foyers(E), foyerDe = (q) => F.find((f) => f.gens.includes(q || premier)) || F[0], K = new Map();
  for (const p of P) if (["pea", "per", "assurance", "salariale"].includes(regimeDe(p))) K.set(p.portefeuille, [...(K.get(p.portefeuille) || []), p]);
  // Une enveloppe entière : sa valeur, ce qui y a été versé, son âge. verse estimé avec le prix d'achat des lignes quand la personne ne l'a pas dit.
  const contrats = new Map([...K].map(([cle, L]) => {
    const c = contratPour(E, { portefeuille: cle }), brut = contratsA(E, cle)[0], valeur = somme(L, (p) => p.valeur), couts = L.map((p) => (p.c.id === "especes-titres" ? p.valeur : p.cout)), connu = couts.every((x) => nb(x) !== null), verse = c?.verse ?? (connu ? Math.max(0, somme(couts, (x) => x) - nesDedans(E, cle, premier)) : null), ouverture = c?.ouverture || (L.length === 1 && L[0].c.contrat ? L[0].depuis : null), seuil = cle.startsWith("pea") ? FISCAL.peaDuree.valeur : 8;
    const ans = anneesPleines(ouverture, jour), vieux = ans === null && anneesPleines(L.map((p) => p.depuis).filter(Boolean).sort()[0] || null, jour) >= seuil, dit = typeof brut?.mur === "boolean" && (brut.mur || (Date.parse(jour) - Date.parse(brut.murLe || jour)) / 864e5 < 366) ? brut.mur : null, euros = somme(L.filter((p) => p.c.id === "fonds-euros"), (p) => Math.max(0, p.latent || 0));
    return [cle, { cle, qui: L[0].qui, valeur, verse, estime: c?.verse === null || !c ? verse !== null : false, ouverture, ans, mur: ans === null ? dit ?? (vieux || null) : ans >= seuil, tranche: c?.tranche ?? null, euros, flouEuros: L.some((p) => p.c.id === "fonds-euros" && nb(p.latent) === null) }];
  }));
  const deja = new Map(F.map((f) => {
    const T = f.gens.map((q) => impotTitres(E, annee, q)), L = P.filter((p) => regimeDe(p) === "crypto" && f.gens.includes(p.qui)), seul = F.length > 1 && f.gens.length === 1 ? f.gens[0] : null, k = compteur(E, { annee, qui: seul, jour, cours }), R = L.length ? acquisRestant(E, { qui: seul, jour, cours }) : { vendu: 0 }, lignes = L.some((p) => nb(p.cout) === null && p.valeur) ? null : somme(L, (p) => p.cout || 0);
    return [f.id, { gains: somme(T, (x) => x.gains), pris: rachatsDe(E, annee, f.gens), crypto: { valeur: somme(L, (p) => p.valeur), cout: lignes === null ? null : R.vendu ? R.acquis ?? lignes : lignes, approche: lignes !== null && !!R.vendu && R.acquis === null, sans: L.filter((p) => nb(p.cout) === null && p.valeur).map((p) => p.id), ventes: k.total, gain: k.estimation ? k.estimation.gain : 0, sous: L.length && !k.estimation && k.total ? gainDesVentes(E, { annee, qui: seul, cours }) : 0, taxe: k.etat === "depasse" } }];
  }));
  // Le seuil des 150 000 € d'une assurance vie se compte par personne, tous ses contrats ensemble.
  const verseAv = (q) => somme([...contrats.values()].filter((c) => c.cle.startsWith("assurance-vie") && c.qui === q), (c) => c.verse || 0);
  return { E, P, jour, annee, foyers: F, foyerDe, contrats, deja, verseAv, tranches: new Map(), sur: new Map() };
}
const tranche = (C, q) => { if (!C.tranches.has(q)) C.tranches.set(q, trancheEstimee(C.E, q, C.annee)); return C.tranches.get(q); };
// L'impôt d'un gain sur des titres : au taux fixe, ou avec la tranche du foyer s'il l'a demandé (case 2OP).
const surTitres = (C, f) => { if (!C.sur.has(f)) C.sur.set(f, auBareme(C.E, C.foyers.find((y) => y.id === f), C.annee)); return C.sur.get(f); };
const part = (regime, L, o) => ({ regime, cle: null, ids: L.map((p) => p.id), brut: somme(L, (p) => p.valeur), gain: null, impot: 0, manque: null, suppose: [], ...o });
const grouper = (L, f) => { const M = new Map(); for (const x of L) { const k = f(x); M.set(k, [...(M.get(k) || []), x]); } return [...M]; };

// Les frais de vente notés baissent le gain taxé : le prix de vente se compte net des frais payés par le vendeur (titres, cryptos, parts). Dans un contrat, ils restent dedans : ce qui en sort est plus petit d'autant.
// Un logement garde l'estimation prudente : ses frais notés comprennent aussi ceux de la banque, qui ne se déduisent pas. L'or et les objets sont taxés sur leur prix.
const DEDUITS = dans("titres", "crypto", "pea", "assurance", "per", "salariale", "parts"), fraisDe = (C, L) => somme(L, (p) => C.frais?.get(p.id) || 0);
const netDe = (C, X, contrat) => { const f = fraisDe(C, X); return f && contrat ? { ...contrat, valeur: contrat.valeur - f } : contrat; };
const REGLES = {
  // Titres hors PEA : les pertes et les gains de l'année se compensent dans le foyer, puis le taux unique.
  titres(C, L) {
    return grouper(L, (p) => C.foyerDe(p.qui).id).flatMap(([f, X]) => {
      const sus = X.filter((p) => nb(p.latent) !== null), sans = X.filter((p) => nb(p.latent) === null && p.valeur), gain = somme(sus, (p) => p.latent) - fraisDe(C, sus), deja = C.deja.get(f).gains, op = surTitres(C, f), sur = op || surGain, impot = Math.max(0, sur(deja + gain) - sur(deja));
      const suppose = [X.some((p) => enveloppeDe(p.a) === "autre") && "titres", X.some((p) => p.c.id === "fractionne") && "fractionne", X.some((p) => p.c.id === "private-equity") && "fonds"].filter(Boolean);
      return [...(sus.length ? [part("titres", sus, { gain, impot, foyer: f, deja, suppose, ...(op ? { op: true } : {}) })] : []), ...sans.map((p) => part("titres", [p], { impot: null, foyer: f, manque: { quoi: ["cout"], actif: p.id } }))];
    });
  },
  // Cryptos : le gain se calcule sur toutes les cryptos du foyer, chaque vente passée ayant déjà pris sa part du prix d'achat total, et rien n'est dû tant que les ventes de l'année restent sous le seuil.
  crypto(C, L) {
    return grouper(L, (p) => C.foyerDe(p.qui).id).map(([f, X]) => {
      const k = C.deja.get(f).crypto, vendu = somme(X, (p) => p.valeur), gagne = () => vendu - fraisDe(C, X) - Math.round((k.cout * vendu) / k.valeur); if (!vendu) return part("crypto", X, { gain: 0, foyer: f }); if (k.ventes + vendu <= SEUIL) return part("crypto", X, { foyer: f, petit: true, gain: k.cout === null ? null : gagne() });
      if (k.cout === null) return part("crypto", X, { impot: null, foyer: f, manque: { quoi: ["cout"], actif: k.sans[0], actifs: k.sans } }); if (k.gain === null) return part("crypto", X, { impot: null, foyer: f, manque: { quoi: ["ventes"] } });
      // Les ventes déjà faites sous le seuil n'étaient pas taxées : passer au-dessus les rend toutes taxables.
      const gain = gagne(), g0 = k.taxe ? k.gain : k.sous || 0; return part("crypto", X, { gain, foyer: f, impot: Math.max(0, surGain(g0 + gain) - (k.taxe ? surGain(g0) : 0)), avant: k.taxe ? 0 : g0, suppose: k.approche ? ["crypto"] : [], ...(k.sous === null ? { sansAvant: true } : {}) });
    });
  },
  pea(C, L) {
    return grouper(L, (p) => p.portefeuille).map(([cle, X]) => {
      const c = netDe(C, X, C.contrats.get(cle)), retrait = somme(X, (p) => p.valeur) - fraisDe(C, X), quoi = [c.mur === null && "ouverture", c.verse === null && "verse"].filter(Boolean), gain = c.verse === null ? null : gainDuRetrait(retrait, c.valeur, c.verse); if (!retrait) return part("pea", X, { cle, contrat: c, gain: 0 });
      if (gain === 0 && c.verse >= c.valeur) return part("pea", X, { cle, contrat: c, gain: retrait - Math.round((c.verse * retrait) / c.valeur), suppose: c.estime ? ["verse"] : [] }); if (quoi.length) return part("pea", X, { cle, contrat: c, gain, impot: null, manque: { quoi, cle } });
      const r = retraitPea({ retrait, valeur: c.valeur, verse: c.verse, mur: c.mur }), tout = r.impot + r.sociaux; // avant 5 ans, sortir une ligne ferme le plan : on montre sa part, et l'impôt du plan entier à côté
      return part("pea", X, { cle, contrat: c, gain: r.gain, impot: r.ferme && retrait < c.valeur ? Math.round((tout * retrait) / c.valeur) : tout, ferme: r.ferme, plan: tout, suppose: c.estime ? ["verse"] : [] });
    });
  },
  assurance(C, L) {
    return grouper(L, (p) => C.foyerDe(p.qui).id).flatMap(([f, X]) => {
      const F = C.foyers.find((y) => y.id === f), libre = Math.max(0, abattementAssurance(F.couple) - C.deja.get(f).pris), K = grouper(X, (p) => p.portefeuille).map(([cle, Y]) => { const c = netDe(C, Y, C.contrats.get(cle)), retrait = somme(Y, (p) => p.valeur) - fraisDe(C, Y), gain = c.verse === null ? null : gainDuRetrait(retrait, c.valeur, c.verse), perte = c.verse !== null && c.verse >= c.valeur, quoi = [!perte && c.mur === null && "ouverture", c.verse === null && "verse"].filter(Boolean); return { cle, Y, c, retrait, gain, perte, quoi, part75: Math.min(1, (FISCAL.assuranceVieApres8Ans.valeur.jusqua * 100) / Math.max(1, C.verseAv(c.qui))) }; });
      const ok = K.filter((k) => !k.quoi.length && !k.perte), R = rachatsAssurance(ok.map((k) => ({ gain: k.gain, euros: k.c.valeur ? (Math.min(k.c.euros, k.c.valeur - k.c.verse) * k.retrait) / k.c.valeur : 0, mur: k.c.mur, part75: k.part75 })), libre);
      return K.map((k) => { if (k.perte) return part("assurance", k.Y, { cle: k.cle, contrat: k.c, gain: k.retrait - Math.round((k.c.verse * k.retrait) / (k.c.valeur || 1)), suppose: k.c.estime ? ["verse"] : [] }); if (k.quoi.length) return part("assurance", k.Y, { cle: k.cle, contrat: k.c, gain: k.gain, impot: null, manque: { quoi: k.quoi, cle: k.cle } });
        const r = R[ok.indexOf(k)]; return part("assurance", k.Y, { cle: k.cle, contrat: k.c, foyer: f, gain: k.gain, impot: r.impot + r.sociaux, detail: r, libre, suppose: [k.c.estime && "verse", !F.sur && k.c.mur && "foyer", k.c.flouEuros && "euros"].filter(Boolean) }); });
    });
  },
  per(C, L) {
    return grouper(L, (p) => p.portefeuille).map(([cle, X]) => {
      const c = netDe(C, X, C.contrats.get(cle)), retrait = somme(X, (p) => p.valeur) - fraisDe(C, X), t = c.tranche ?? tranche(C, c.qui)?.tranche ?? null, gain = c.verse === null ? null : gainDuRetrait(retrait, c.valeur, c.verse), quoi = [c.verse === null && "verse", t === null && "tranche"].filter(Boolean); if (quoi.length && retrait) return part("per", X, { cle, contrat: c, gain, impot: null, manque: { quoi, cle } }); if (!retrait) return part("per", X, { cle, contrat: c, gain: 0 });
      const r = sortiePer({ retrait, valeur: c.valeur, verse: Math.min(c.verse, c.valeur), tranche: t }); return part("per", X, { cle, contrat: c, gain: retrait - Math.round((c.verse * retrait) / c.valeur), impot: r.impot + r.sociaux, tranche: t, suppose: ["deduit", c.estime && "verse"].filter(Boolean) });
    });
  },
  salariale(C, L) {
    return grouper(L, (p) => p.portefeuille).map(([cle, X]) => { const c = netDe(C, X, C.contrats.get(cle)), retrait = somme(X, (p) => p.valeur) - fraisDe(C, X), sans = X.find((p) => nb(p.cout) === null); if (c.verse === null && retrait) return part("salariale", X, { cle, impot: null, manque: { quoi: ["cout"], actif: sans?.id } }); const r = sortieSalariale({ retrait, valeur: c.valeur, verse: c.verse }); return part("salariale", X, { cle, contrat: c, gain: retrait ? retrait - Math.round((c.verse * retrait) / c.valeur) : 0, impot: r.sociaux }); });
  },
  metaux: (C, L) => L.map((p) => { const x = venteMetal({ prix: p.valeur, achat: nb(p.cout), ans: anneesPleines(p.depuis, C.jour) }); return part("metaux", [p], { gain: nb(p.latent), impot: x.libre ? 0 : x.forfait, autre: x.libre ? null : x.reel, libre: x.libre, le: p.depuis ? dansAns(p.depuis, 22) : null, nom: p.nom }); }),
  immobilier: (C, L) => L.map((p) => bien(C, p, false)), parts: (C, L) => L.map((p) => bien(C, p, true)),
  objet: (C, L) => L.map((p) => { const x = venteObjet({ prix: p.valeur, achat: nb(p.cout), ans: anneesPleines(p.depuis, C.jour), genre: PRECIEUX.has(p.c.id) ? "precieux" : "meuble" }); return part("objet", [p], { gain: nb(p.latent), impot: x.impot, petit: x.petit, autre: x.reel, manque: x.impot === null ? { quoi: ["cout"], actif: p.id } : null }); }),
  inconnu: (C, L) => L.map((p) => part("inconnu", [p], { gain: nb(p.latent), impot: p.valeur ? null : 0 })), "sans-contrat": (C, L) => L.map((p) => part("sans-contrat", [p], { gain: nb(p.latent), impot: p.valeur ? null : 0, manque: p.valeur ? { quoi: ["contrat"], actif: p.id } : null })),
};
function bien(C, p, societe) {
  const regime = societe ? "parts" : "immobilier", ans = anneesPleines(p.depuis, C.jour); if (!p.valeur) return part(regime, [p], { gain: 0 }); if (nb(p.cout) === null || (ans === null && p.cout < p.valeur)) return part(regime, [p], { gain: nb(p.latent), impot: null, manque: { quoi: ["cout"], actif: p.id, date: nb(p.cout) !== null } });
  const lots = societe && p.parts ? lotsRestants(p.ops) : null, prix = p.valeur - (societe ? fraisDe(C, [p]) : 0), x = lots ? venteParts({ lots, prix, q: p.partie ? p.quantite * p.partie : null, jour: C.jour }) : venteImmo({ prix, achat: p.cout, ans: ans ?? 0, societe, bati: p.c.id !== "terrain" }); return part(regime, [p], { gain: prix - p.cout, impot: x.total, detail: x, ans, suppose: [!societe && "travaux", p.c.id === "sci" && "sci"].filter(Boolean) });
}

/** Une partie seulement de chaque ligne, dans la même proportion. f : de 0 à 1. */
export const reduire = (L, f) => (f >= 1 ? L : L.map((p) => { const x = (v) => (nb(v) === null ? v : Math.round(v * f)), valeur = x(p.valeur), cout = x(p.cout); return { ...p, partie: f, valeur, cout, latent: nb(p.latent) === null ? null : valeur - cout }; }));
/** Le même contrat, une fois son cap d'années passé. null : il l'a déjà passé, ou sa date manque. -> { C, le } */
export function apresLeCap(C, cle) {
  const c = C.contrats.get(cle), ans = cle.startsWith("pea") ? FISCAL.peaDuree.valeur : cle.startsWith("assurance-vie") ? 8 : 0; if (!c || !ans || c.mur !== false || !c.ouverture) return null;
  return { ans, le: dansAns(c.ouverture, ans), C: { ...C, contrats: new Map([...C.contrats, [cle, { ...c, mur: true }]]) } };
}
export function vendre(C0, L) {
  const F = fraisVente(C0.E, L), C = { ...C0, frais: F.ligne }, parts = grouper(L, regimeDe).flatMap(([r, X]) => (REGLES[r] ? REGLES[r](C, X) : [part(r, X, { gain: somme(X, (p) => p.latent || 0) })])).map((x) => ({ ...x, frais: DEDUITS.has(x.regime) ? somme(x.ids, (i) => F.ligne.get(i) || 0) : 0 })), brut = somme(L, (p) => p.valeur), impot = somme(parts, (x) => x.impot || 0), inconnus = parts.filter((x) => x.impot === null && x.brut);
  return { brut, gain: parts.some((x) => x.gain === null && x.brut) ? null : somme(parts, (x) => x.gain || 0), impot, frais: F.total, net: brut - impot - F.total, inconnus, parts, fraisParts: F.parts, fraisSans: F.sans };
}
export function detail(C, L) {
  const total = vendre(C, L), rangs = portefeuilles(L).map((y) => ({ ...y, regime: regimeDe(y.positions[0]), regimes: [...new Set(y.positions.map(regimeDe))], ...vendre(C, y.positions) })).filter((r) => r.brut).sort((a, b) => b.brut - a.brut); return { total, rangs, effet: total.impot - somme(rangs, (r) => r.impot) };
}
/** L'impôt des ventes déjà faites (titres, crypto) et pas encore payé : cette année, et l'année d'avant jusqu'au prélèvement de septembre. À part du net, qui ne parle que de ce qu'on a encore. -> [{ annee, montant }] */
export function dejaDu(E, { jour = jourDe(), cours = null } = {}) {
  const an = +jour.slice(0, 4); return (jour.slice(5) < "09-25" ? [an - 1, an] : [an]).map((annee) => {
    const F = foyers(E, annee).filter((f) => !avisDe(E, annee, f.id)); return { annee, montant: somme(F, (f) => { const seul = F.length > 1 && f.gens.length === 1 ? f.gens[0] : null, k = compteur(E, { annee, qui: seul, jour, cours }); return (auBareme(E, f, annee) || surGain)(somme(f.gens, (q) => impotTitres(E, annee, q).gains)) + (k.etat === "depasse" ? k.estimation?.impot || 0 : 0); }) };
  }).filter((x) => x.montant);
}
/** L'impôt de chaque ligne quand elle est vendue, et l'argent sorti, seule cette année. */
export const parLigne = (C, L) => new Map(L.map((p) => [p.id, vendre(C, [p])]));
export { clePortefeuille };
