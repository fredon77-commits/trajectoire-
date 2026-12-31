// Repérer ce qui ressemble à un abonnement : dans les charges, les postes de dépense et les relevés importés.
// Le nom suffit quand l'enseigne est connue. Sinon il faut le même montant, une fois par mois, au même moment. Dans le doute, on demande.
import { CATEGORIES } from "../contenu/marchands.js";
import { plat, classer, categorieDe } from "./classement.js";
import { cleMois, decaler, dansLaSuite, estPassee, surDouze } from "./budget.js";
import { changerDort, dormeurs, endormir, prochainMois, tombe } from "./rythme.js";

export const FAMILLE = new Set(["streaming", "abonnements", "sport", "telephone", "internet", "telecom", "transports-abo"]);
// Un achat en ligne ou un loisir payé chaque mois au même montant peut être un abonnement. Des courses ou un plein, non.
const POSSIBLES = new Set(["achats", "loisirs", "culture"]);
const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x), CHOIX = new Set(["garde", "stop", "non"]);
const nomDuMois = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5) - 1, 1).toLocaleDateString("fr-FR", { month: "long" });
const DATE = /^\d{4}-\d\d-\d\d$/;

export const cleAbo = (nom) => { const p = plat(nom), x = p.replace(/ /g, "-").replace(/[^\w.:-]/g, "").replace(/^-+|-+$/g, "").slice(0, 44); if (x.length > 1) return x; let n = 5381; for (const c of p) n = ((n * 33) ^ c.codePointAt(0)) >>> 0; return `x${n.toString(36)}`; };

// Ce que dit un libellé : enseigne et rayon. Les mêmes libellés reviennent, on garde la réponse.
const SU = new Map();
export function lireNom(libelle, montant = 1000) {
  const k = String(libelle ?? "").trim(); if (!k) return null; if (SU.has(k)) return SU.get(k);
  const o = classer([{ id: "x", date: "2026-01-15", montant: -Math.max(1, Math.abs(montant) || 1), libelle: k }])[0], r = { nom: o.nom, cat: o.cat ?? null, sur: !!o.sur && !!o.cat };
  if (SU.size > 4000) SU.clear(); SU.set(k, r); return r;
}
const rayonCharge = (nom) => { const c = categorieDe(nom, "charge"); if (c) return c; const l = lireNom(nom); return l && ((l.sur && !POSSIBLES.has(l.cat)) || FAMILLE.has(l.cat)) ? l.cat : null; };

// Ce que la personne a déjà dit. Une sauvegarde abîmée ne casse rien.
export function decisions(e) {
  const r = {}; if (!objet(e.abos)) return r;
  for (const [k, x] of Object.entries(e.abos)) if (objet(x)) {
    const l = objet(x.ligne) && typeof x.ligne.nom === "string" ? { ...x.ligne, montant: Number.isFinite(x.ligne.montant) ? Math.round(x.ligne.montant) : 0 } : null, y = { ...(CHOIX.has(x.choix) ? { choix: x.choix } : {}), ...(x.rythme === "an" ? { rythme: "an" } : {}), ...(DATE.test(x.le) ? { le: x.le } : {}), ...(x.resilie === true ? { resilie: true } : {}), nom: typeof x.nom === "string" ? x.nom : l?.nom || "", ...(l ? { ligne: l } : {}) };
    if (y.choix || y.rythme) r[k] = y;
  }
  return r;
}

// Le mois sur lequel on travaille : le mois en cours, sinon le dernier déjà vécu, sinon le premier préparé.
export const moisDeRef = (e, reel = cleMois()) => { const L = Object.keys(e.mois || {}).sort(); return L.includes(reel) ? reel : L.filter((k) => k < reel).pop() ?? L[0] ?? null; };

const ecartJour = (a, b) => { const x = Math.abs(a - b); return Math.min(x, 31 - x); };
const proche = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.02;

// Les dépenses notées ou importées, regroupées par enseigne, sur les six derniers mois.
function groupes(e, ref) {
  const G = new Map(), debut = decaler(ref, -5);
  for (const cle of Object.keys(e.mois).sort()) {
    if (cle < debut || cle > ref) continue;
    for (const d of e.mois[cle].depenses || []) for (const o of d.ops || []) {
      if (!(o.montant > 0) || typeof o.date !== "string" || !DATE.test(o.date)) continue;
      const libelle = typeof o.sig === "string" && o.sig.split("|").length > 2 ? o.sig.split("|").slice(2).join("|").replace(/#\d+$/, "") : o.note, l = lireNom(libelle, o.montant) ?? lireNom(o.note, o.montant); if (!l || !l.nom) continue; if (!l.sur) { const c = categorieDe(o.note || l.nom, "depense"); if (c && !POSSIBLES.has(c)) continue; }
      const nom = o.sig && l.sur ? l.nom : String(o.note || l.nom), k = cleAbo(l.sur ? l.nom : nom); if (!G.has(k)) G.set(k, { cle: k, nom: l.sur ? l.nom : nom, cat: l.cat, sur: l.sur, ops: [] });
      G.get(k).ops.push({ id: o.id, montant: o.montant, date: o.date, mois: cle, jour: +o.date.slice(8), poste: d.id, compte: o.compte ?? d.compte });
    }
  }
  return G;
}

// Les paiements d'un groupe qui reviennent une fois par mois, au même montant, vers le même jour, au moins deux mois de suite.
// Une enseigne peut en avoir plusieurs (deux forfaits, un stockage et une musique) : une série par montant.
function series(ops) {
  const S = [], pris = new Set();
  for (const o of ops) {
    if (pris.has(o)) continue; const L = ops.filter((x) => !pris.has(x) && proche(x.montant, o.montant)); L.forEach((x) => pris.add(x));
    const mois = [...new Set(L.map((x) => x.mois))].sort(); if (mois.length !== L.length || !L.every((x) => ecartJour(x.jour, o.jour) <= 6)) continue;
    if (mois.some((k, i) => i && decaler(mois[i - 1], 1) === k)) S.push(L.sort((a, b) => (a.date < b.date ? -1 : 1)));
  }
  return S.sort((a, b) => b.length - a.length || b[0].montant - a[0].montant);
}

/** Tout ce que l'écran montre. surs : comptés dans le total. doutes : à confirmer. arretes et non : ce que la personne a décidé. */
export function reperer(e, reel = cleMois()) {
  const vide = { ref: null, surs: [], doutes: [], arretes: [], non: [], parMois: 0, parAn: 0 }, ref = moisDeRef(e, reel); if (!ref) return vide;
  const D = decisions(e), m = e.mois[ref], K = Object.keys(e.mois).sort(), avant = K.filter((k) => k < ref).pop(), T = new Map();
  const dort = dormeurs(m, "charges"), noms = [...m.charges, ...dort, ...m.depenses].map((x) => cleAbo(x.nom)), double = (k) => noms.filter((x) => x === k).length > 1;
  const poser = (x) => { const d = D[x.cle] || {}, n = d.rythme === "an" ? 12 : x.tous || 1; T.set(x.cle, { ...x, choix: d.choix || null, rythme: n === 12 ? "an" : n > 1 ? String(n) : "mois", le: d.le, resilie: !!d.resilie, parMois: Math.round(x.montant / n), parAn: x.an ?? Math.round((x.montant * 12) / n) }); };
  const cleDe = (x) => { const k = cleAbo(x.nom); return double(k) ? `${k}:${String(x.id).replace(/[^\w.:-]/g, "").slice(0, 18)}` : k; };
  const memeAvant = (l, x) => (avant ? e.mois[avant][l].find((y) => y.id === x.id) ?? e.mois[avant][l].find((y) => plat(y.nom) === plat(x.nom)) : null);
  const vues = (l, x) => K.filter((k) => k <= ref && e.mois[k][l].some((y) => (y.id === x.id || plat(y.nom) === plat(x.nom)) && proche(y.montant || 0, x.montant || 0))).length;

  // 1. Les charges : le nom dit presque tout.
  // Une cotisation du trimestre ou de l'année compte à son vrai rythme, même les mois où elle ne tombe pas.
  for (const x of [...m.charges, ...dort]) {
    if (!(x.montant > 0)) continue; const cat = rayonCharge(x.nom) || (x.icone === "tv" ? "streaming" : null), cle = cleDe(x), dit = D[cle], connu = cat && FAMILLE.has(cat); if (!connu && !dit && (cat || vues("charges", x) < 2)) continue;
    const attend = dort.includes(x), y = x.tous ? null : memeAvant("charges", x), ecart = y?.montant > 0 && !proche(y.montant, x.montant) ? x.montant - y.montant : 0;
    poser({ cle, nom: x.nom, icone: x.icone || CATEGORIES[cat]?.icone || "refresh-cw", montant: x.montant, source: "charge", id: x.id, jour: x.jour ?? null, fin: !!x.unefois, sur: !!connu, ecart, ...(x.suite && !x.tous && !dit?.rythme ? { an: surDouze(x, ref) } : {}), ...(x.tous ? { tous: x.tous, du: x.du } : {}), raison: attend ? `Prochaine fois en ${nomDuMois(prochainMois(x, ref))}` : connu ? "Dans tes charges" : "Une charge qui revient chaque mois" });
  }
  // 2. Ce qui a été payé, noté à la main ou lu dans un relevé.
  const postes = new Set();
  for (const g of groupes(e, ref).values()) {
    if (T.has(g.cle) || (g.cat && g.sur && !FAMILLE.has(g.cat) && !POSSIBLES.has(g.cat))) continue;
    const connu = g.sur && FAMILLE.has(g.cat), dernier = g.ops.map((x) => x.mois).sort().pop(), R = series(g.ops).filter((s) => s.at(-1).mois >= decaler(ref, -1)), derniers = R.length ? (connu ? R : R.slice(0, 1)).map((s) => s.at(-1)) : connu ? g.ops.filter((o) => o.mois === dernier) : []; if (!derniers.length) continue;
    const d = derniers.at(-1); if (d.mois < decaler(ref, -1)) continue; // plus payé depuis deux mois : fini
    const montant = derniers.reduce((t, o) => t + o.montant, 0), moisVus = new Set(g.ops.map((o) => o.mois)).size, P = connu ? [...new Set(g.ops.map((o) => o.mois))].sort().slice(-2) : [], somme = (k) => g.ops.filter((o) => o.mois === k).reduce((t, o) => t + o.montant, 0), ecart = P.length === 2 && somme(P[0]) > 0 && !proche(somme(P[0]), somme(P[1])) ? somme(P[1]) - somme(P[0]) : 0;
    postes.add(d.poste);
    poser({ cle: g.cle, nom: g.nom, icone: CATEGORIES[g.cat]?.icone && connu ? CATEGORIES[g.cat].icone : "refresh-cw", montant, source: "depense", id: null, jour: d.jour, date: d.date, compte: d.compte, op: { id: d.id, poste: d.poste, mois: d.mois }, fin: false, sur: connu && moisVus > 1, ecart, raison: moisVus > 1 ? `Payé ${moisVus} mois, ${R.length ? "au même montant" : "chez la même enseigne"}` : "Vu une seule fois" });
  }
  // 3. Un poste prévu qui s'appelle « Abonnements », si rien n'y a été reconnu ligne par ligne.
  for (const x of m.depenses) {
    if (!(x.budget > 0) || x.fin || postes.has(x.id)) continue; const cat = categorieDe(x.nom, "charge"); if (!cat || !FAMILLE.has(cat) || cat === "sport") continue; const cle = cleDe(x); if (T.has(cle)) continue;
    poser({ cle, nom: x.nom, icone: x.icone || CATEGORIES[cat].icone, montant: x.budget, source: "poste", id: x.id, jour: null, fin: !!x.unefois, sur: true, ecart: 0, raison: "Une catégorie de tes dépenses" });
  }
  // 4. Ce qui n'apparaît plus dans le mois mais dont la personne a parlé : payé une fois par an, ou arrêté.
  for (const [cle, d] of Object.entries(D)) {
    if (T.has(cle) || !d.ligne || !(d.ligne.montant > 0) || !(d.choix === "stop" || (d.rythme === "an" && d.choix !== "non"))) continue;
    poser({ cle, nom: d.nom || d.ligne.nom, icone: d.ligne.icone || "refresh-cw", montant: d.ligne.montant, source: "memoire", id: null, jour: d.ligne.jour ?? null, fin: true, sur: true, ecart: 0, raison: d.rythme === "an" ? "Payé une fois par an" : "" });
  }
  // Arrêté, et pourtant encore payé un mois suivant.
  for (const x of T.values()) if (x.choix === "stop" && x.le) {
    const apres = x.le.slice(0, 7), y = x.source === "depense" ? (x.date.slice(0, 7) > apres ? x.date : null) : x.source === "charge" && ref > apres && !x.fin && estPassee(m.charges.find((c) => c.id === x.id) || {}) ? `${ref}-${String(x.jour || 1).padStart(2, "0")}` : null;
    if (y) x.encore = y;
  }
  const L = [...T.values()].sort((a, b) => b.parMois - a.parMois || (a.nom < b.nom ? -1 : 1)), surs = L.filter((x) => x.choix === "garde" || (!x.choix && x.sur));
  return { ref, surs, doutes: L.filter((x) => !x.choix && !x.sur), arretes: L.filter((x) => x.choix === "stop"), non: Object.entries(D).filter(([, d]) => d.choix === "non").map(([cle, d]) => ({ cle, nom: d.nom || d.ligne?.nom || cle })), parMois: surs.reduce((t, x) => t + x.parMois, 0), parAn: surs.reduce((t, x) => t + x.parAn, 0) };
}

/** Les abonnements qui ont augmenté depuis le mois d'avant, le plus fort d'abord. Une réponse déjà donnée ne se redemande pas, et une variation de quelques centimes ne compte pas. */
export const hausses = (r) => r.surs.filter((x) => x.ecart >= 50 && x.rythme !== "an" && !x.choix).sort((a, b) => b.ecart - a.ecart);

// --- décider ----------------------------------------------------------------------------------------
const LISTE = { charge: "charges", poste: "depenses" };
// La ligne du mois, ou celle qui attend son tour.
const laLigne = (m, x) => { const l = LISTE[x.source]; return l && [...m[l], ...dormeurs(m, l)].find((y) => y.id === x.id); };
// Les mois à venir : ceux d'après le mois en cours. Un mois déjà vécu n'est jamais retouché.
const suite = (ref, reel) => decaler(ref > reel ? ref : reel, 1);
const memoriser = (x, l) => ({ nom: x.nom, icone: x.icone, montant: x.montant, ...(x.jour ? { jour: x.jour } : {}), ...(l?.compte ? { compte: l.compte } : {}), ...(l?.tous ? { tous: l.tous, du: l.du } : {}), ...(x.source === "poste" ? { poste: true } : {}), ...(x.source === "depense" ? { vu: true } : {}) });

// Enlever une ligne des mois à venir : elle reste dans le mois en cours, où elle peut encore être prélevée.
function sortir(e, x, ref, reel) {
  const l = LISTE[x.source]; if (!l) return; const s = suite(ref, reel);
  for (const k of Object.keys(e.mois)) if (k >= ref && k < s) e.mois[k][l] = e.mois[k][l].map((y) => (y.id === x.id ? { ...y, unefois: true } : y));
  if (l === "charges") for (const k of Object.keys(e.mois)) if (k >= ref) e.mois[k] = changerDort(e.mois[k], l, x.id, () => null);
  dansLaSuite(e.mois, s, (m) => ({ ...m, [l]: m[l].filter((y) => y.id !== x.id) }));
}
// La remettre : dans le mois en cours et dans les mois déjà préparés après lui.
function rentrer(e, x, ligne, ref, reel, id) {
  const l = ligne?.poste || x.source === "poste" ? "depenses" : "charges", s = suite(ref, reel); if (ligne?.vu) return; // seulement vu dans les dépenses : rien n'avait été enlevé
  let base = null;
  for (const k of Object.keys(e.mois)) if (k >= ref && k < s) e.mois[k][l] = e.mois[k][l].map((y) => { if (y.id !== x.id && plat(y.nom) !== plat(x.nom)) return y; const { unefois, ...z } = y; return (base = z); });
  if (!base) { const { poste, montant, ...r } = ligne || {}, C = e.mois[ref].comptes, compte = C.some((c) => c.id === r.compte) ? r.compte : C[0]?.id; base = poste ? { ...r, id, budget: montant, ops: [], compte } : { ...r, id, montant, compte, etat: "avenir" }; if (tombe(base, ref)) e.mois[ref][l] = [...e.mois[ref][l], base]; else e.mois[ref] = endormir(e.mois[ref], l, base); }
  dansLaSuite(e.mois, s, (m) => (m[l].some((y) => y.id === base.id) || dormeurs(m, l).some((y) => y.id === base.id) ? m : !tombe(base, m.cle) ? endormir(m, l, { ...base, etat: "avenir" }) : { ...m, [l]: [...m[l], l === "depenses" ? { ...base, ops: [] } : { ...base, etat: "avenir" }] }));
}

/** Note la décision de la personne, et l'applique aux mois à venir. x : une ligne rendue par reperer. */
export function decider(e, x, choix, { reel = cleMois(), le, id }) {
  const ref = moisDeRef(e, reel), avant = decisions(e)[x.cle] || {}, l = laLigne(e.mois[ref], x), ligne = l || !avant.ligne ? memoriser(x, l) : avant.ligne, sorti = avant.choix === "stop";
  if (choix === "stop") sortir(e, x, ref, reel);
  if (sorti && choix !== "stop" && avant.rythme !== "an" && (l || x.source === "memoire")) rentrer(e, x, ligne, ref, reel, id);
  const D = objet(e.abos) ? e.abos : {}, { [x.cle]: _, ...reste } = D;
  e.abos = choix || avant.rythme ? { ...reste, [x.cle]: { ...(choix ? { choix } : {}), ...(avant.rythme ? { rythme: avant.rythme } : {}), le, nom: x.nom, ligne } } : reste;
}
// Une charge notée « tous les trois mois » ou « une fois par an » revient chaque mois, dès ce mois-ci.
function chaqueMois(e, x, ref) {
  const nu = ({ tous, du, ...y }) => y; for (const k of Object.keys(e.mois)) if (k >= ref) { const d = dormeurs(e.mois[k], "charges").find((y) => y.id === x.id), m = changerDort(e.mois[k], "charges", x.id, () => null); e.mois[k] = { ...m, charges: d ? [...m.charges, { ...nu(d), etat: "avenir" }] : m.charges.map((y) => (y.id === x.id ? nu(y) : y)) }; }
}
/** Payé chaque mois ou une fois par an. Une fois par an : la ligne n'est pas reprise le mois suivant. */
export function rythmer(e, x, rythme, { reel = cleMois(), le, id }) {
  const ref = moisDeRef(e, reel), avant = decisions(e)[x.cle] || {}, l = laLigne(e.mois[ref], x), ligne = l || !avant.ligne ? memoriser(x, l) : avant.ligne; if ((avant.rythme || "mois") === rythme) return rythme === "mois" && x.tous ? chaqueMois(e, x, ref) : undefined;
  if (avant.choix !== "stop") { if (rythme === "an") sortir(e, x, ref, reel); else if (l || x.source === "memoire") rentrer(e, x, ligne, ref, reel, id); }
  const { [x.cle]: _, ...reste } = objet(e.abos) ? e.abos : {}, y = { ...(avant.choix ? { choix: avant.choix } : {}), ...(rythme === "an" ? { rythme: "an" } : {}), le: avant.le || le, nom: x.nom, ligne };
  e.abos = y.choix || y.rythme ? { ...reste, [x.cle]: y } : reste;
}
/** « C'est résilié » : la personne a prévenu le fournisseur. */
export const resilier = (e, cle, oui) => { if (!objet(e.abos?.[cle])) return; const { resilie, ...x } = e.abos[cle]; e.abos = { ...e.abos, [cle]: oui ? { ...x, resilie: true } : x }; };
/** « Ce n'en est pas un » : on oublie la réponse, la ligne revient dans la liste si elle y a sa place. */
export const oublier = (e, cle) => { const { [cle]: _, ...reste } = objet(e.abos) ? e.abos : {}; e.abos = reste; };
