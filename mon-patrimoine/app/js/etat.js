import { apresCoup, cleMois, moisVide, reporterPlan, bilan, soldesDuJour, nonNote, jusquau, suivreSoldes, decaler, partsDe, sansApres, secours, dater, finSure, suivreBudgets, virementsFixes } from "./calculs/budget.js";
import { prudent, passe } from "./calculs/epargne.js";
import { synthese, archiver, photographier } from "./calculs/patrimoine.js";
import { relireActif, relireCessions, relirePortefeuilles } from "./calculs/mouvements.js";
import { possede, photoComptes, accorderComptes } from "./calculs/possede.js"; import { histoVrai } from "./calculs/total.js";
import { assainir, defaire } from "./calculs/surete.js";
import { dcaGele } from "./calculs/dca.js";
import { regleVirements } from "./calculs/repartir-comptes.js";
import { loyersCoches, suivreLoyers } from "./calculs/loyers.js"; import { photoMis, suivreMisDeCote } from "./calculs/mis-de-cote.js";
import { mensualitesCochees, suivreCredits } from "./calculs/credits.js"; import { annoncer } from "./calculs/annonce.js"; import { accorderAvis } from "./calculs/avis-impot.js";
import { exemple } from "./demo.js";
import * as Coffre from "./services/coffre.js";
import { cheminVide, relireChemin } from "./calculs/chemin.js";
import { ailleurs } from "./services/ailleurs.js";

const CLE = "mon-patrimoine", VERSION = 1;
// Jamais « qz… » : c’est ainsi que Pépite code les numéros de compte dictés.
export const id = () => (Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)).replace(/^qz/, "qa");
export const auj = (d = new Date()) => `${cleMois(d)}-${String(d.getDate()).padStart(2, "0")}`;

export const neuf = () => ({
  v: VERSION, parcours: null, intro: false, prenom: "", accord: null,
  personnes: [], mois: {}, courant: null,
  actifs: [], histo: [], objectifs: [], majAuto: true,
  reglages: { theme: "auto", discret: false, vibre: true, rappel: null, enligne: null },
  abo: { actif: false, source: null, base: null, expire: null, vu: null },
  serie: { mois: [], medailles: {} }, chemin: cheminVide(), salon: { compte: null, jeton: null, local: null, bloques: [] }, vus: {}, sauvegarde: null,
});

const fusion = (base, x) => {
  const r = { ...base };
  for (const k in x) r[k] = base[k] && typeof base[k] === "object" && !Array.isArray(base[k]) && x[k] && typeof x[k] === "object" && !Array.isArray(x[k]) && !["mois", "vus"].includes(k) ? fusion(base[k], x[k]) : x[k];
  return r;
};

const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const ETATS = ["inclus", "avenir", "passe"];
// Vérifie une sauvegarde venue d'ailleurs avant de s'en servir.
export function relire(brut) {
  const x = assainir(typeof brut === "string" ? JSON.parse(brut) : brut);
  if (!x || typeof x !== "object" || x.v !== VERSION || typeof x.mois !== "object" || !Array.isArray(x.actifs)) throw new Error("format");
  const base = neuf(), e = fusion(base, x);
  // Une rubrique absente ou abîmée reprend sa valeur de départ : les écrans comptent dessus.
  for (const k of ["reglages", "abo", "serie", "salon", "vus"]) if (!objet(e[k])) e[k] = base[k];
  e.chemin = relireChemin(e.chemin);
  if (!Array.isArray(e.serie.mois)) e.serie.mois = []; if (!objet(e.serie.medailles)) e.serie.medailles = {}; if (!Array.isArray(e.salon.bloques)) e.salon.bloques = [];
  if (!["auto", "clair", "sombre"].includes(e.reglages.theme)) e.reglages.theme = "auto"; if (!["gros", "tres"].includes(e.reglages.taille)) delete e.reglages.taille; delete e.reglages.photos; delete e.reglages.gains; if (typeof e.prenom !== "string") e.prenom = "";
  if (!objet(e.accord) || typeof e.accord.version !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(e.accord.date)) e.accord = null; // l'accord sur les conditions : abîmé, on le redemande
  if (e.accord?.refus && !(objet(e.accord.refus) && typeof e.accord.refus.version === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.accord.refus.fin))) delete e.accord.refus;
  if ("cessions" in e) e.cessions = relireCessions(e.cessions);
  if (objet(e.appris)) e.appris = { marchands: objet(e.appris.marchands) ? e.appris.marchands : {}, formats: objet(e.appris.formats) ? e.appris.formats : {}, ...(objet(e.appris.notes) ? { notes: Object.fromEntries(Object.entries(e.appris.notes).filter(([, v]) => typeof v === "string")) } : {}) }; else delete e.appris;
  const nombre = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null);
  for (const k of Object.keys(e.mois)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) { delete e.mois[k]; continue; }
    const m = (e.mois[k] = { ...moisVide(k), ...e.mois[k], cle: k });
    for (const l of ["comptes", "charges", "depenses", "revenus", "versements", "virementsFaits"]) m[l] = (Array.isArray(m[l]) ? m[l] : []).filter((o) => o && typeof o === "object").map((o) => ({ ...o, id: String(o.id ?? id()) }));
    m.comptes.forEach((c) => { c.solde = nombre(c.solde); if (c.estime && !m.genere) c.solde = null; delete c.estime; }); // un solde estimé par une ancienne version : il se recopie de la banque
    [...m.charges, ...m.revenus].forEach((c) => { c.montant = nombre(c.montant); if (!(Number.isInteger(c.jour) && c.jour >= 1 && c.jour <= 31)) delete c.jour; });
    m.charges.forEach((c) => { if (!ETATS.includes(c.etat)) c.etat = "avenir"; }); m.revenus.forEach((c) => { if (!ETATS.includes(c.etat)) c.etat = null; });
    m.versements.forEach((v) => { v.montant = nombre(v.montant) || 0; if (v.sorte !== undefined && !["Investissement", "DCA"].includes(v.sorte)) delete v.sorte; }); m.virementsFaits = m.virementsFaits.filter((v) => v.de && v.vers && nombre(v.montant)).map((v) => ({ ...v, de: String(v.de), vers: String(v.vers), montant: nombre(v.montant) }));
    if (m.fixesNeufs) { m.fixesNeufs = (Array.isArray(m.fixesNeufs) ? m.fixesNeufs : []).filter((v) => v?.de && v.vers && nombre(v.montant) > 0).map((v) => ({ id: String(v.id ?? id()), de: String(v.de), vers: String(v.vers), montant: nombre(v.montant), tous: true, ...(Number.isInteger(v.jour) && v.jour >= 1 && v.jour <= 31 ? { jour: v.jour } : {}) })); if (!m.fixesNeufs.length) delete m.fixesNeufs; }
    m.depenses.forEach((d) => { let dedans = nombre(d.inclus) || 0; delete d.inclus; d.budget = nombre(d.budget); d.mois = nombre(d.mois); if (!Number.isFinite(d.mois) || d.mois < 0) { delete d.mois; delete d.prorata; } if ("prorata" in d && !/^\d{4}-\d\d-\d\d$/.test(d.prorata)) delete d.prorata; d.ops = (Array.isArray(d.ops) ? d.ops : []).filter((o) => o && typeof o === "object").map((o) => { const v = nombre(o.montant) || 0, y = { ...o, id: String(o.id ?? id()), montant: v }; if (dedans > 0 && !o.inclus) { y.inclus = true; dedans -= v; } return y; }); });
    // Chaque ligne a un compte qui existe ; un poste peut en avoir plusieurs, avec la part de chacun.
    const C = new Set(m.comptes.map((c) => c.id)), un = (x) => { if (C.size && !C.has(x.compte)) x.compte = m.comptes[0].id; };
    m.charges.forEach(un); m.revenus.forEach(un);
    m.depenses = m.depenses.map((d) => {
      const L = [...new Set(Array.isArray(d.comptes) ? d.comptes : [])].filter((c) => C.has(c)); if (L.length) d.compte = L[0]; else un(d);
      d.ops.forEach((o) => { if ("compte" in o && !C.has(o.compte)) delete o.compte; });
      const { comptes, parts, ...x } = d; if (L.length < 2) return x;
      const y = { ...x, comptes: L, parts: Object.fromEntries(L.map((c) => [c, nombre(objet(parts) ? parts[c] : 0) || 0])) }; return { ...y, parts: partsDe(y) };
    });
    const s = secours(m); if (s && !s.fin) s.fin = true;
    if (!m.etapes || typeof m.etapes !== "object") m.etapes = {};
    if (!m.plan || !Array.isArray(m.plan.lignes)) m.plan = null; else m.plan.lignes = m.plan.lignes.filter((l) => l && typeof l === "object").map((l) => ({ ...l, id: String(l.id ?? id()), montant: nombre(l.montant) || 0 }));
    // Un relevé n'est gardé qu'une fois, et va au moins jusqu'à sa dernière ligne.
    if (Array.isArray(m.releves)) m.releves = [...new Map(m.releves.filter((r) => objet(r) && Array.isArray(r.ops)).map((r) => [r.id ?? id(), r])).values()].map((r) => { const der = r.ops.map((o) => String(o?.sig ?? "").slice(0, 10)).filter((d) => d.startsWith(k) && /^\d{4}-\d\d-\d\d$/.test(d)).sort().pop(); return r.au && der && r.au < der ? { ...r, au: der } : r; });
    if ("virementsGeles" in m) { const g = m.virementsGeles; if (objet(g) && Array.isArray(g.ids)) m.virementsGeles = { le: typeof g.le === "string" ? g.le : "", ids: g.ids.map(String) }; else delete m.virementsGeles; }
    m.matelas = nombre(m.matelas); m.gel = nombre(m.gel); if (!(m.gel > 0 && m.gel <= 1e11)) delete m.gel;
  }
  if (!["budget", "epargne", "patrimoine", null].includes(e.parcours)) e.parcours = null;
  if (!e.mois[e.courant]) e.courant = Object.keys(e.mois).sort().pop() || null;
  if (e.parcours && !e.courant) { e.courant = cleMois(); e.mois[e.courant] = moisVide(e.courant); }
  const reelOuNul = (n) => (typeof n === "number" && Number.isFinite(n) ? n : null);
  e.actifs = e.actifs.filter((a) => a && a.classe).map((a) => { const r = { ...a, id: String(a.id ?? id()) }; for (const k of ["valeur", "cout", "quantite", "prix", "prixAchat", "mensualite", "taux"]) if (k in r) r[k] = reelOuNul(r[k]); return relireActif(r); });
  if ("virements" in e) { const v = e.virements; if (objet(v) && Array.isArray(v.charges) && v.charges.length) e.virements = { charges: v.charges.map(String), reserve: Object.fromEntries(Object.entries(objet(v.reserve) ? v.reserve : {}).filter(([, x]) => nombre(x) > 0).map(([c, x]) => [c, nombre(x)])) }; else delete e.virements; }
  if ("portefeuilles" in e) { e.portefeuilles = relirePortefeuilles(e.portefeuilles); if (!e.portefeuilles.length) delete e.portefeuilles; }
  for (const k of ["personnes", "objectifs", "histo"]) e[k] = (Array.isArray(e[k]) ? e[k] : []).filter((o) => o && typeof o === "object");
  e.personnes = e.personnes.map((p) => ({ ...p, id: String(p.id ?? id()), couleur: nombre(p.couleur) || 1 }));
  e.objectifs = e.objectifs.map((o) => ({ ...o, id: String(o.id ?? id()), cible: nombre(o.cible) || 0, deja: nombre(o.deja) || 0 }));
  // Avant la version 6.2, l'appli gardait un profil et proposait une répartition. Tout ça part ; un plan que la personne a validé ou changé reste le sien.
  delete e.profil; delete e.reponses; delete e.vus.relais;
  for (const m of Object.values(e.mois)) if (m?.plan) { if (!m.plan.valide && !m.plan.perso && !m.plan.lignes?.some((l) => l.fait)) { if ("niveau" in m.plan) m.plan = null; } else { for (const k of ["niveau", "profil", "note"]) delete m.plan[k]; const G = Array.isArray(m.plan.garde) ? m.plan.garde.filter((l) => l && typeof l === "object" && l.id && typeof l.nom === "string" && l.veille) : []; if (G.length) m.plan.garde = G.map((l) => ({ ...l, id: String(l.id), montant: 0 })); else delete m.plan.garde; for (const l of m.plan.lignes || []) delete l.pourquoi; } }
  e.majAuto = true; delete e.puiser; // cocher un versement met toujours le patrimoine à jour : sinon l’argent sortirait du compte sans arriver nulle part
  e.histo = e.histo.filter((o) => /^\d{4}-\d\d-\d\d$/.test(o.d) && Number.isFinite(o.net));
  // Une ligne d'avant les dates de prix : son prix a été vu au plus tard le jour de la dernière photo du patrimoine.
  const vue = e.histo.at(-1)?.d; if (vue) for (const a of e.actifs) if (!a.maj && !a.suivi) a.maj = vue;
  return e;
}

let stock = null;
try { stock = Coffre.etagere(window.localStorage); stock.getItem(CLE); } catch { stock = null; }
export const memoire = () => !!stock;

// Un mois commencé : généré, une étape validée, un solde ou une dépense notés. Des lignes reprises du mois d'avant ne suffisent pas.
export const commence = (m) => !!m && (!!m.genere || Object.values(m.etapes || {}).some(Boolean) || !!m.comptes?.some((c) => Number.isFinite(c.solde)) || !!m.depenses?.some((d) => d.ops?.length));
// À l'ouverture : le mois en cours tant qu'il n'est pas fini, même si le suivant est prêt. Pas commencé, il laisse la place à celui qu'on préparait.
// Un mois passé qu'on relisait hier ne s'impose pas.
export function moisDOuverture(e, reel = cleMois()) {
  if (commence(e.mois[reel])) return reel;
  if (e.mois[e.courant] && e.courant >= reel) return e.courant;
  return e.mois[reel] ? reel : Object.keys(e.mois).sort().pop() || null;
}
// Chaque charge du mois en cours se range d'après son jour de départ (calculs/budget.js, dater). Vrai si quelque chose a bougé.
const accorderBudgets = (e) => { for (const k of Object.keys(e.mois)) e.mois[k] = suivreBudgets(e.mois[k]); }; // un budget dit pour le mois entier suit les dépenses retrouvées après coup
// Pas revenu avant le 1er : le dernier mois se range comme à son dernier soir, tant que le suivant n'est pas commencé. Une mensualité cochée par sa date fait baisser son crédit, comme cochée à la main.
function selonLaDate(e) {
  const k = cleMois(), d = commence(e.mois[k]) ? null : Object.keys(e.mois).filter((x) => x < k && e.mois[x].genere).sort().at(-1), vieux = d && !e.mois[d].apres && !finSure(e.mois[d]) ? d : null; let bouge = false;
  for (const [cle, jour, fini] of [...(vieux ? [[vieux, new Date(+vieux.slice(0, 4), +vieux.slice(5), 0, 12), true]] : []), [k, new Date(), false]]) {
    const m = e.mois[cle], n = m && dater(fini ? m : suivreSoldes(m, e.mois[decaler(k, -1)]), jour, fini); if (!m || n === m) continue; const avant = mensualitesCochees(e); e.mois[cle] = n; suivreCredits(e, avant, auj()); bouge = true;
  }
  return bouge;
}
/** À appeler avant de montrer ce qui est passé : l'appli a pu rester ouverte depuis hier. */
export const alaDate = () => { if (selonLaDate(E)) enregistrer(); };
/** Un premier mois jamais commencé et déjà passé ne sert plus à rien : ses lignes passent au mois d'aujourd'hui. */
//   Un DCA déjà versé reste dans son mois : le mois d'aujourd'hui repart avec les mêmes lignes, à verser.
export function avancerVide(e, reel = cleMois()) {
  const K = Object.keys(e.mois).sort(), k = K.at(-1); if (!k || k >= reel || K.some((x) => commence(e.mois[x]))) return e; const m = e.mois[k], p = m.plan, verse = !!p?.lignes?.some((l) => l.fait) || !!m.versements?.length;
  const { [k]: _, ...avant } = e.mois; e.mois = { ...avant, ...(verse ? { [k]: m } : {}), [reel]: { ...m, cle: reel, ...(verse ? { versements: [], virementsFaits: [] } : {}), ...(p && (verse || p.rythme !== "une") ? { plan: reporterPlan(p, k, reel) } : {}) } }; e.courant = reel; return e;
}
function charger() {
  let t = null;
  try { t = stock?.getItem(CLE); if (t) { const e = avancerVide(relire(t)); e.courant = moisDOuverture(e); accorderComptes(e, null, auj()); selonLaDate(e); return e; } }
  catch { try { stock?.setItem(CLE + ":illisible", t); } catch { /* plein */ } }
  return neuf();
}

export let E = charger();
let reel = null;                       // les vraies données, mises de côté pendant la démo
export const enDemo = () => reel !== null;
export const vraies = () => reel || E;
// Les écrans gardent des brouillons (discussion, simulateur…) : ils se vident quand les données changent de propriétaire.
const bascules = new Set(); let monde = 0;
export const auChangement = (f) => bascules.add(f);
const basculer = () => { monde++; enPhoto = []; bascules.forEach((f) => f()); };
// Réglages, abonnement, leçons lues et profil du salon sont les mêmes dans la démo et en dehors.
const partager = (de, vers) => { vers.chemin = de.chemin; vers.reglages = de.reglages; vers.abo = de.abo; vers.salon = de.salon; };
export function entrerDemo() { if (!reel) { reel = E; E = exemple(neuf(), id); partager(reel, E); basculer(); } }
export function quitterDemo() { if (reel) { partager(E, reel); E = reel; reel = null; basculer(); } }
export function remplacer(x) { reel = null; E = x; E.courant = moisDOuverture(E); selonLaDate(E); enregistrer(true); basculer(); }

let attente = 0, aSauver = false, sujets = new Set(), souci = false;
export const abonner = (f) => sujets.add(f);
export const stockagePlein = () => souci || Coffre.deborde();
export function enregistrer(tout_de_suite) {
  clearTimeout(attente); aSauver = true;
  const ecrire = () => { aSauver = false; if (reel) partager(E, reel); try { stock?.setItem(CLE, JSON.stringify(reel || E)); souci = false; } catch { souci = true; } };
  if (tout_de_suite || Coffre.chiffre()) ecrire(); else attente = setTimeout(ecrire, 120);
}
// En partant, on n'écrit que s'il reste quelque chose à écrire : un vieil onglet effacerait sinon ce qui vient d'être noté dans un autre.
const partir = () => { if (aSauver) enregistrer(true); };
addEventListener("pagehide", partir);
document.addEventListener("visibilitychange", () => { if (document.hidden) partir(); else if (selonLaDate(E)) { enregistrer(); sujets.forEach((s) => s()); } });
// Avec un mot de passe, les données n'arrivent qu'une fois le coffre ouvert.
Coffre.suivre((quoi) => {
  if (quoi === "ouvert") { reel = null; E = charger(); basculer(); }
  if (quoi === "ailleurs") { clearTimeout(attente); aSauver = false; const x = charger(); if (JSON.stringify(x) === JSON.stringify(vraies())) return; if (reel) reel = x; else { E = x; basculer(); } sujets.forEach((s) => s()); } // un autre onglet a écrit
});

let enPhoto = [];
// Une ligne « compte courant » du patrimoine et son compte du mois portent toujours le même montant (calculs/possede.js).
// Le total bouge aussi depuis « Mon mois » : la photo du jour suit, sinon la courbe perdrait un creux déjà affiché.
function suivreTotal() { const x = E.parcours === "patrimoine" && E.histo.at(-1); if (!x) return; const s = avoir(); if (x.net + (x.comptes || 0) !== s.net) E.histo = archiver(E.histo, s, auj(), synthese(E.actifs)); }
let comptesAvant = null; const accorder = () => { accorderComptes(E, comptesAvant, auj()); comptesAvant = photoComptes(E, auj()); };
let vues = null;
export function maj(f) { vues = null; comptesAvant = photoComptes(E, auj()); const coches = loyersCoches(E), credits = mensualitesCochees(E), mis = photoMis(E), ici = E, r = f?.(E); suivreLoyers(E, coches, auj()); if (E === ici) { suivreMisDeCote(E, mis, auj()); accorderBudgets(E); suivreCredits(E, credits, auj()); accorderAvis(E, auj()); selonLaDate(E); annoncer(E.mois[moisReel()], auj(), bilanDe); } /* un retour en arrière a déjà remis le crédit */ accorder(); suivreTotal(); for (const p of enPhoto) p.apres = JSON.stringify(E); enPhoto = []; enregistrer(); sujets.forEach((s) => s()); return r; }
// À prendre juste avant un geste : rend une fonction qui défait ce geste, et lui seul. La défaire rend à son tour de quoi le remettre, ou null s'il n'y avait plus rien à défaire.
export const photo = () => {
  const p = { avant: JSON.stringify(E), apres: null, monde }; enPhoto.push(p);
  const retour = () => { if (p.monde !== monde || !p.apres) return null; const remettre = revenir(JSON.parse(p.avant), JSON.parse(p.apres)); p.apres = null; return remettre; };
  retour.paire = () => (p.apres ? [JSON.parse(p.avant), JSON.parse(p.apres)] : null); return retour; // de quoi y revenir plus tard : services/versions.js
};
/** Met x à la place des données, comme si la page venait de s'ouvrir dessus : rien n'est compté deux fois, les brouillons restent. x est déjà passé par relire(). */
export function poser(x) { comptesAvant = null; if (reel) reel = x; else E = x; selonLaDate(x); if (!reel) { accorder(); suivreTotal(); } enregistrer(); sujets.forEach((s) => s()); }
/** Défait ce qui a changé entre avant et apres, et garde tout ce qui a bougé depuis. Rend de quoi le remettre. */
export function revenir(avant, apres) { const remettre = photo(), x = relire(defaire(avant, apres, JSON.parse(JSON.stringify(E)))); maj(() => { E = x; }); return remettre; }

// Raccourcis de lecture
export const M = () => E.mois[E.courant];
// Un mois passé est fini : seul ce qui a été noté compte. Sauf s'il a été rempli après coup, ses budgets disent alors ce qui a été dépensé.
export const moisFini = (m) => m.cle < cleMois() && !apresCoup(m);
// Le bilan d'un mois tel que l'appli le montre partout. Ni matelas ni épargne gelée dans le parcours Budget.
const vu = (m) => [parcours() === "budget" ? { ...m, matelas: null, gel: null } : m, { fini: moisFini(m), personnes: E.personnes, partage: E.reglages.partage, dca: parcours() === "patrimoine" && m.cle >= cleMois() ? dcaGele(E, m) : null, regle: m.cle >= cleMois() ? regleVirements(E.virements, m.comptes) : null, fixes: virementsFixes(E.mois, m) }];
/** Les options des calculs du mois : les mêmes pour tous les écrans. */
export const optionsDe = (m = M()) => vu(m)[1];
// L'épargne conseillée y est celle que les comptes peuvent donner sans passer sous le matelas avant la prochaine paye (calculs/epargne.js) : la même à l'écran et chez Pépite.
export const bilanDe = (m, { sansDca = false } = {}) => { const V = vu(sansApres(m)); if (sansDca) V[1].dca = null; const b = bilan(...V); return parcours() === "budget" || !m.genere ? b : m.cle < cleMois() ? passe(b) : prudent(b, V[0]); };
/** Ce qu'il y a sur chaque compte aujourd'hui, d'après ce qui est coché et noté. */
export const soldesDuJourDe = (m = M()) => soldesDuJour(...vu(m));
/** Pareil, compte par compte, même quand l'un d'eux n'a pas encore son solde (null) : les autres gardent leur vrai chiffre du jour. */
export const soldesConnusDe = (m = M()) => { const J = soldesDuJourDe(m); return Object.fromEntries(m.comptes.map((c) => [c.id, Number.isFinite(c.solde) ? J[c.id] : null])); };
/** Ce qui est parti des comptes sans être noté, quand la personne recopie ses soldes. */
export const nonNoteDe = (m, soldes, passes) => { const [x, o] = vu(m); return nonNote(x, soldes, passes, o); };
export const B = () => bilanDe(M());
// Est-ce qu'on tient jusqu'au prochain revenu, ou jusqu'au jour « au » ? Voir jusquau dans calculs/budget.js.
export const jusquauDe = (m = M(), au = null) => jusquau(m, { au, b: bilanDe(m) });
// Trois jours de marge pour un abonnement payé, le temps d'un prélèvement en retard. Les mois offerts s'arrêtent à leur date.
export const premium = () => enDemo() || (E.abo.actif && (!E.abo.expire || Date.parse(E.abo.expire) > Date.now() - (["offert", "annuel"].includes(E.abo.base) ? 0 : 3 * 864e5)));
export const parcours = () => (E.parcours === "patrimoine" && !premium() ? "epargne" : E.parcours);
export const compteNom = (cid, m = M()) => { const c = m.comptes.find((x) => x.id === cid); if (!c) return "Compte"; const p = E.personnes.find((x) => x.id === c.personne); const de = p?.nom ?? c.de; return (E.personnes.length > 1 && p) || (!p && de) ? `${de} · ${c.nom}` : c.nom; };
export const moisNom = (cle, o = {}) => { const [a, m] = cle.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", ...(o.annee ? { year: "numeric" } : {}) }); };
export const deMois = (cle) => { const n = moisNom(cle); return /^[ao]/.test(n) ? `d’${n}` : `de ${n}`; }; // d'avril, d'août, d'octobre
export const moisReel = () => cleMois();
// Changer de téléphone sans copie fait tout perdre : on le rappelle une fois le premier mois généré, puis une fois par mois au plus.
const instant = (x) => (typeof x === "number" ? x : Date.parse(x) || 0);
export const copieAProposer = (e, jour = new Date()) => !ailleurs.ligne && Object.values(e.mois).some((m) => m.genere && jour.getTime() - instant(m.genere) >= 3 * 864e5) && jour.getTime() - Math.max(instant(e.sauvegarde), instant(e.vus.copie)) >= 30 * 864e5;
/** Le seul grand chiffre du patrimoine, comptes courants compris : le même sur tous les écrans. */
export const avoir = () => possede(E, { jour: auj() });
/** Les photos du total, comptées avec les lignes d'aujourd'hui (histoVrai) : une ligne ajoutée au site n'y fait pas une marche. Gardées jusqu'au prochain changement. */
export function histoire(s = avoir()) { const k = `${auj()}|${s.net}`; if (!vues || vues.k !== k || vues.a !== E.actifs || vues.h !== E.histo) vues = { k, a: E.actifs, h: E.histo, L: histoVrai(E, s) }; return vues.L; }
export function noterPatrimoine() { accorder(); photographier(E.actifs, auj()); const s = avoir(); if (E.actifs.length || E.histo.length) E.histo = archiver(E.histo, s, auj(), synthese(E.actifs)); return s; }
