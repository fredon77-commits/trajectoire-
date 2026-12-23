import { cleMois, decaler, moisVide, bilan } from "./calculs/budget.js";
import { synthese, archiver } from "./calculs/patrimoine.js";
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
  const x = typeof brut === "string" ? JSON.parse(brut) : brut;
  if (!x || typeof x !== "object" || x.v !== VERSION || typeof x.mois !== "object" || !Array.isArray(x.actifs)) throw new Error("format");
  const e = fusion(neuf(), x);
  const nombre = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null);
  for (const k of Object.keys(e.mois)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) { delete e.mois[k]; continue; }
    const m = (e.mois[k] = { ...moisVide(k), ...e.mois[k], cle: k });
    for (const l of ["comptes", "charges", "depenses", "revenus", "versements"]) m[l] = (Array.isArray(m[l]) ? m[l] : []).filter((o) => o && typeof o === "object").map((o) => ({ ...o, id: String(o.id ?? id()) }));
    m.comptes.forEach((c) => (c.solde = nombre(c.solde)));
    [...m.charges, ...m.revenus].forEach((c) => (c.montant = nombre(c.montant)));
    m.depenses.forEach((d) => { d.budget = nombre(d.budget); d.inclus = nombre(d.inclus) || 0; d.ops = (Array.isArray(d.ops) ? d.ops : []).map((o) => ({ ...o, montant: nombre(o.montant) || 0 })); });
    m.matelas = nombre(m.matelas);
  }
  if (!["budget", "epargne", "patrimoine", null].includes(e.parcours)) e.parcours = null;
  if (!e.mois[e.courant]) e.courant = Object.keys(e.mois).sort().pop() || null;
  if (e.parcours && !e.courant) { e.courant = cleMois(); e.mois[e.courant] = moisVide(e.courant); }
  e.actifs = e.actifs.filter((a) => a && a.classe).map((a) => ({ ...a, id: String(a.id ?? id()) }));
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
export function entrerDemo() { if (!reel) { reel = E; E = exemple(neuf(), id); E.reglages = { ...reel.reglages }; E.salon = reel.salon; } }
export function quitterDemo() { if (reel) { const r = E.reglages, s = E.salon; E = reel; E.reglages = { ...r }; E.salon = s; reel = null; } }
export function remplacer(x) { reel = null; E = x; enregistrer(true); }

let attente = 0, sujets = new Set(), souci = false;
export const abonner = (f) => sujets.add(f);
export const stockagePlein = () => souci;
export function enregistrer(tout_de_suite) {
  clearTimeout(attente);
  const ecrire = () => { try { stock?.setItem(CLE, JSON.stringify(reel || E)); souci = false; } catch { souci = true; } };
  if (tout_de_suite) ecrire(); else attente = setTimeout(ecrire, 120);
}
addEventListener("pagehide", () => enregistrer(true));
document.addEventListener("visibilitychange", () => document.hidden && enregistrer(true));

export function maj(f) { const r = f?.(E); enregistrer(); sujets.forEach((s) => s()); return r; }
export const photo = () => { const s = JSON.stringify(E); return () => maj(() => { E = relire(s); }); };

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
