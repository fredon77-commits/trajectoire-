// Le total de la personne au fil du temps : ce qui l'a fait bouger, et ses fins de mois. Tout part des photos gardées (E.histo) et des montants notés ligne par ligne, rien n'est estimé.
import { positions, totalDepuis, depuisLe, valeurLe } from "./performance.js";
import { synthese } from "./patrimoine.js";
import { jourDe, seauDe } from "./mouvements.js";
import { somme } from "./budget.js";
import { aPart } from "./a-part.js";

const valeur = (x) => x.net + (x.comptes || 0), dette = (x) => (typeof x.brut === "number" ? x.brut - x.net : null);
// Ce qui restait à rembourser ce jour-là. Un crédit dont on n'a pas l'histoire : la photo le dit, si l'écart avec aujourd'hui tient dans ses mensualités (un dixième par mois quand on ne les connaît pas). Sinon il a été ajouté ou corrigé depuis sur le site, et il compte dès le départ. Un crédit pris pour un bien acheté depuis n'existait pas encore.
const ROULE = ["voiture", "moto", "bateau"], SORTE = { "credit-immo": (p) => p.groupe === "immobilier" && !p.c.financier, "credit-auto": (p) => ROULE.includes(p.c.id) };
function detteLe(h, dettes, L, jour) {
  const su = (l) => l.a.suivi?.findLast(([d]) => d <= h.d), K = dettes.filter(su), U = dettes.filter((l) => !su(l)), connu = somme(K, (l) => su(l)[1]), du = dette(h), rendu = du === null ? -1 : du - connu - somme(U, (l) => l.valeur), mois = (+jour.slice(0, 4) - +h.d.slice(0, 4)) * 12 + +jour.slice(5, 7) - +h.d.slice(5, 7) + 1;
  if (rendu >= 0 && rendu <= somme(U, (l) => l.a.mensualite || l.valeur * 0.1) * mois) return du;
  const neuf = (l) => { if (l.a.depuis > h.d) return true; const B = SORTE[l.a.classe] ? L.filter((p) => SORTE[l.a.classe](p) && p.valeur) : []; return B.length > 0 && B.every((p) => p.depuis > h.d); };
  return connu + somme(U, (l) => (neuf(l) ? 0 : l.valeur));
}
/** Les photos du total, avec les lignes d'aujourd'hui : une ligne notée après coup, un crédit ajouté, un doublon enlevé ou un compte mis à part ne font plus une marche dans la courbe. s : ce que rend possede().
 * -> [{ d, net, brut, comptes, cpt, plus }], comme E.histo ; plus : ce que ces corrections ajoutent à la photo de ce jour-là. Au-delà de six semaines, une photo par semaine, puis par mois : celles dont chaque ligne a encore son prix. */
export function histoVrai(E, s, { maintenant = Date.now() } = {}) {
  const jour = jourDe(maintenant), H = (E.histo || []).filter((x) => x.d < jour); if (!H.length || !E.actifs.length) return H;
  const L = positions(E, { vue: "biens" }), seules = synthese(E.actifs), A = aPart(E).filter((x) => x.sorti);
  return H.filter((h, i) => !i || i === H.length - 1 || seauDe(h.d, jour) !== seauDe(H[i + 1].d, jour)).map((h) => {
    const du = detteLe(h, seules.dettes, L, jour), net = seules.brut - somme(L, (p) => p.valeur - valeurLe(p, h.d, jour)) - du, C = Array.isArray(h.cpt), comptes = typeof h.comptes === "number" ? h.comptes + (C ? somme((s.comptes || []).filter((c) => c.solde && !h.cpt.includes(c.id)), (c) => c.solde) - somme(A.filter((x) => h.cpt.includes(x.id)), (x) => x.sorti) : 0) : undefined;
    return { ...h, net, brut: net + du, ...(comptes === undefined ? {} : { comptes }), plus: net + (comptes || 0) - valeur(h) };
  });
}

/** Ce qui a fait bouger le total sur une période. s : ce que rend possede(). H : les photos de histoVrai, si elles sont déjà calculées.
 * -> null, ou { depuis, complet, total, L: [{ cle, v, biens? }], manquent, hors } ; les montants de L font exactement le total.
 * hors : { plus, neuves: [{ id, nom, v }], comptes: [{ id, nom, v }], apart: [{ id, nom, v }] }, ce qui a changé sur le site sans être ni un gain ni une perte : compté dès le départ, donc absent du total. */
export function bouge(E, s, cle, { maintenant = Date.now(), H = histoVrai(E, s, { maintenant }) } = {}) {
  const t = totalDepuis(H, s, cle, maintenant), h = t && H.findLast((x) => x.d === t.depuis); if (!h || (!t.g && !h.plus)) return null;
  const seules = synthese(E.actifs), r = depuisLe(positions(E, { vue: "biens" }), t.depuis, maintenant), C = Array.isArray(h.cpt), credits = dette(h) - seules.dette;
  // Un dividende arrivé sur un compte est déjà dans sa ligne à lui : on ne le compte pas deux fois.
  const comptes = s.net - seules.net - (h.comptes || 0) + r.courants - r.sortis, reste = t.g - r.gagne - r.revenus - r.verse - comptes - credits;
  return { depuis: t.depuis, complet: t.complet, total: t.g, manquent: r.manquent.length, L: [{ cle: "gagne", v: r.gagne, biens: r.biens }, { cle: "revenus", v: r.revenus }, { cle: "verse", v: r.verse }, { cle: "comptes", v: comptes, ...(r.sortis > 0 ? { recu: true } : {}) }, { cle: "credits", v: credits }, { cle: "reste", v: reste }].filter((x) => x.v),
    hors: { plus: h.plus || 0, neuves: r.neuves.sort((a, b) => b.v - a.v), comptes: C ? (s.comptes || []).filter((c) => c.solde && !h.cpt.includes(c.id)).map((c) => ({ id: c.id, nom: c.nom, v: c.solde })) : [], apart: C ? aPart(E).filter((x) => x.sorti && h.cpt.includes(x.id)).map((x) => ({ id: x.id, nom: x.nom, v: x.sorti })) : [] } };
}

/** Les fins de mois : la dernière photo de chaque mois, de la plus récente à la plus ancienne. Le mois en cours porte le total d'aujourd'hui.
 * -> [{ cle, d, v, dette, ecart, sur }] ; ecart : avec la photo d'avant, null pour la première ; sur : le mois de cette photo d'avant quand il en manque entre les deux. */
export function finsDeMois(histo, s, jour) {
  const seul = !s.comptes.length && !Object.keys(s.duMois).length, G = new Map();
  for (const x of histo || []) if (x.d < jour && (seul || typeof x.comptes === "number")) { const k = x.d.slice(0, 7), y = G.get(k); if (!y || y.d <= x.d) G.set(k, { cle: k, d: x.d, v: valeur(x), dette: dette(x) }); }
  G.set(jour.slice(0, 7), { cle: jour.slice(0, 7), d: jour, v: s.net, dette: s.dette });
  const L = [...G.values()].sort((a, b) => (a.cle < b.cle ? -1 : 1)), rang = (k) => +k.slice(0, 4) * 12 + +k.slice(5);
  return L.map((x, i) => ({ ...x, ecart: i ? x.v - L[i - 1].v : null, sur: i && rang(x.cle) - rang(L[i - 1].cle) > 1 ? L[i - 1].cle : null })).reverse();
}

/** Les versements du DCA, mois par mois : [{ cle, fait, prevu }], du plus ancien au plus récent, douze mois au plus, à partir du premier mois validé. Un mois sans DCA validé compte zéro. */
export function versementsDca(tous, jour, n = 12) {
  const K = Object.keys(tous).filter((k) => k <= jour.slice(0, 7) && tous[k].plan?.valide).sort(); if (K.length < 2) return [];
  const rang = (k) => +k.slice(0, 4) * 12 + +k.slice(5) - 1, cle = (r) => `${Math.floor(r / 12)}-${String((r % 12) + 1).padStart(2, "0")}`, de = Math.max(rang(K[0]), rang(jour.slice(0, 7)) - n + 1), L = [];
  for (let r = de; r <= rang(jour.slice(0, 7)); r++) { const p = tous[cle(r)]?.plan, X = p?.valide ? p.lignes : []; L.push({ cle: cle(r), fait: somme(X.filter((l) => l.fait), (l) => l.montant), prevu: somme(X, (l) => l.voulu ?? l.montant) }); }
  return L;
}

const LIVRETS = [["livret-a", "Livret A", /\blivret a\b/], ["ldds", "LDDS", /\bldds?\b|\blivret de developpement/], ["lep", "LEP", /\blep\b|\blivret d.?epargne populaire/], ["livret-jeune", "Livret Jeune", /\blivret jeune/]], sobre = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Les livrets vus dans les relevés, vers lesquels de l'argent est parti, et qui manquent au patrimoine. -> [{ classe, nom, montant, n }] */
export function livretsVus(E) {
  const V = Object.values(E.mois || {}).flatMap((m) => (m.versements || []).filter((v) => v.sig && v.montant > 0 && !v.ligne)), a = new Set((E.actifs || []).map((x) => x.classe));
  return LIVRETS.filter(([c, , re]) => !a.has(c) && !(E.actifs || []).some((x) => re.test(sobre(x.nom)))).map(([classe, nom, re]) => { const L = V.filter((v) => re.test(sobre(v.nom))); return { classe, nom, montant: somme(L, (v) => v.montant), n: L.length }; }).filter((x) => x.n);
}
