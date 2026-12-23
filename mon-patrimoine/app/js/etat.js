import { cleMois, decaler, moisVide, bilan } from "./calculs/budget.js";
import { synthese, archiver } from "./calculs/patrimoine.js";
import { assainir, defaire } from "./calculs/surete.js";
import { exemple } from "./demo.js";

const CLE = "mon-patrimoine", VERSION = 1;
export const id = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const auj = (d = new Date()) => `${cleMois(d)}-${String(d.getDate()).padStart(2, "0")}`;

export const neuf = () => ({
  v: VERSION, parcours: null, intro: false, prenom: "",
  personnes: [], mois: {}, courant: null,
  profil: null, reponses: {}, actifs: [], histo: [], objectifs: [], majAuto: true,
  reglages: { theme: "auto", discret: false, voix: false, vibre: true, rappel: null, enligne: null },
  abo: { actif: false, source: null, base: null, expire: null, vu: null },
  serie: { mois: [], medailles: {} }, salon: { compte: null, jeton: null, local: null, bloques: [] }, vus: {}, sauvegarde: null,
});

const fusion = (base, x) => {
  const r = { ...base };
  for (const k in x) r[k] = base[k] && typeof base[k] === "object" && !Array.isArray(base[k]) && x[k] && typeof x[k] === "object" && !Array.isArray(x[k]) && !["mois", "vus", "reponses"].includes(k) ? fusion(base[k], x[k]) : x[k];
  return r;
};

// Vérifie une sauvegarde venue d'ailleurs avant de s'en servir.
export function relire(brut) {
  const x = assainir(typeof brut === "string" ? JSON.parse(brut) : brut);
  if (!x || typeof x !== "object" || x.v !== VERSION || typeof x.mois !== "object" || !Array.isArray(x.actifs)) throw new Error("format");
  const e = fusion(neuf(), x);
  const nombre = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null);
  for (const k of Object.keys(e.mois)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) { delete e.mois[k]; continue; }
    const m = (e.mois[k] = { ...moisVide(k), ...e.mois[k], cle: k });
    for (const l of ["comptes", "charges", "depenses", "revenus", "versements"]) m[l] = (Array.isArray(m[l]) ? m[l] : []).filter((o) => o && typeof o === "object").map((o) => ({ ...o, id: String(o.id ?? id()) }));
    m.comptes.forEach((c) => (c.solde = nombre(c.solde)));
    [...m.charges, ...m.revenus].forEach((c) => (c.montant = nombre(c.montant)));
    m.depenses.forEach((d) => { let dedans = nombre(d.inclus) || 0; delete d.inclus; d.budget = nombre(d.budget); d.ops = (Array.isArray(d.ops) ? d.ops : []).filter((o) => o && typeof o === "object").map((o) => { const v = nombre(o.montant) || 0, y = { ...o, id: String(o.id ?? id()), montant: v }; if (dedans > 0 && !o.inclus) { y.inclus = true; dedans -= v; } return y; }); });
    if (!m.etapes || typeof m.etapes !== "object") m.etapes = {};
    if (!m.plan || !Array.isArray(m.plan.lignes)) m.plan = null; else m.plan.lignes = m.plan.lignes.filter((l) => l && typeof l === "object").map((l) => ({ ...l, id: String(l.id ?? id()), montant: nombre(l.montant) || 0 }));
    m.matelas = nombre(m.matelas);
  }
  if (!["budget", "epargne", "patrimoine", null].includes(e.parcours)) e.parcours = null;
  if (!e.mois[e.courant]) e.courant = Object.keys(e.mois).sort().pop() || null;
  if (e.parcours && !e.courant) { e.courant = cleMois(); e.mois[e.courant] = moisVide(e.courant); }
  const reelOuNul = (n) => (typeof n === "number" && Number.isFinite(n) ? n : null);
  e.actifs = e.actifs.filter((a) => a && a.classe).map((a) => { const r = { ...a, id: String(a.id ?? id()) }; for (const k of ["valeur", "cout", "quantite", "prix", "prixAchat", "mensualite", "taux"]) if (k in r) r[k] = reelOuNul(r[k]); return r; });
  for (const k of ["personnes", "objectifs", "histo"]) e[k] = (Array.isArray(e[k]) ? e[k] : []).filter((o) => o && typeof o === "object");
  e.personnes = e.personnes.map((p) => ({ ...p, id: String(p.id ?? id()), couleur: nombre(p.couleur) || 1 }));
  e.objectifs = e.objectifs.map((o) => ({ ...o, id: String(o.id ?? id()), cible: nombre(o.cible) || 0, deja: nombre(o.deja) || 0 }));
  if (!(e.profil?.niveau >= 1 && e.profil.niveau <= 5)) e.profil = null; else e.profil.niveau = Math.round(e.profil.niveau);
  e.histo = e.histo.filter((o) => /^\d{4}-\d\d-\d\d$/.test(o.d) && Number.isFinite(o.net));
  return e;
}

let stock = null;
try { stock = window.localStorage; stock.getItem(CLE); } catch { stock = null; }
export const memoire = () => !!stock;

function charger() {
  let t = null;
  try { t = stock?.getItem(CLE); if (t) return relire(t); }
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
// Réglages, abonnement et profil du salon sont les mêmes dans la démo et en dehors.
const partager = (de, vers) => { vers.reglages = de.reglages; vers.abo = de.abo; vers.salon = de.salon; };
export function entrerDemo() { if (!reel) { reel = E; E = exemple(neuf(), id); partager(reel, E); basculer(); } }
export function quitterDemo() { if (reel) { partager(E, reel); E = reel; reel = null; basculer(); } }
export function remplacer(x) { reel = null; E = x; enregistrer(true); basculer(); }

let attente = 0, sujets = new Set(), souci = false;
export const abonner = (f) => sujets.add(f);
export const stockagePlein = () => souci;
export function enregistrer(tout_de_suite) {
  clearTimeout(attente);
  const ecrire = () => { if (reel) partager(E, reel); try { stock?.setItem(CLE, JSON.stringify(reel || E)); souci = false; } catch { souci = true; } };
  if (tout_de_suite) ecrire(); else attente = setTimeout(ecrire, 120);
}
addEventListener("pagehide", () => enregistrer(true));
document.addEventListener("visibilitychange", () => document.hidden && enregistrer(true));

let enPhoto = [];
export function maj(f) { const r = f?.(E); for (const p of enPhoto) p.apres = JSON.stringify(E); enPhoto = []; enregistrer(); sujets.forEach((s) => s()); return r; }
// À prendre juste avant un geste : rend une fonction qui défait ce geste, et lui seul.
export const photo = () => {
  const p = { avant: JSON.stringify(E), apres: null, monde }; enPhoto.push(p);
  return () => { if (p.monde !== monde || !p.apres) return; const x = relire(defaire(JSON.parse(p.avant), JSON.parse(p.apres), JSON.parse(JSON.stringify(E)))); p.apres = null; maj(() => { E = x; }); };
};

// Raccourcis de lecture
export const M = () => E.mois[E.courant];
export const B = () => bilan(M());
export const premium = () => enDemo() || (E.abo.actif && (!E.abo.expire || Date.parse(E.abo.expire) > Date.now() - 3 * 864e5));
export const parcours = () => (E.parcours === "patrimoine" && !premium() ? "epargne" : E.parcours);
export const compteNom = (cid, m = M()) => { const c = m.comptes.find((x) => x.id === cid); if (!c) return "Compte"; const p = E.personnes.find((x) => x.id === c.personne); return E.personnes.length > 1 && p ? `${p.nom} · ${c.nom}` : c.nom; };
export const moisNom = (cle, o = {}) => { const [a, m] = cle.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", ...(o.annee ? { year: "numeric" } : {}) }); };
export const moisReel = () => cleMois();
export const moisAPreparer = () => { const j = new Date(); return j.getDate() >= 25 ? decaler(cleMois(j), 1) : cleMois(j); };
export function noterPatrimoine() { const s = synthese(E.actifs); if (E.actifs.length || E.histo.length) E.histo = archiver(E.histo, s, auj()); return s; }
