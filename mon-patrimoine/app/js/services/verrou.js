// Le verrou de Mon Cap : un code à 4 chiffres ou un mot de passe, et en plus, si la personne le veut, l'empreinte et une double authentification.
// Un code à 4 chiffres protège des regards, pas d'un voleur équipé : il se devine avec un ordinateur. Un vrai mot de passe chiffre aussi les données (coffre.js).
// Rangé à part des données : jamais en clair, jamais dans une sauvegarde. Aucune porte dérobée : sans mot de passe, code de secours ni empreinte, rien ne s'ouvre.
//
// La fiche : { sel, tours, hache } pour un code à 4 chiffres, comme depuis le début ; { genre: "mdp", sel, tours, cle } pour un mot de passe.
//   cle      la clé des données, fermée par le mot de passe. Un code à 4 chiffres n'en a une que s'il porte une empreinte, une double authentification ou des codes de secours.
//   temoin   sert à vérifier qu'une clé rendue par l'empreinte est la bonne.   double, secours, empreinte, delai   les options.
import * as Coffre from "./coffre.js";
import * as Totp from "./totp.js";
import * as Empreinte from "./empreinte.js";
import { normaliser, juger } from "./motdepasse.js";
const { hasard, enTexte, enOctets, deriver, emballer, deballer, cleDe } = Coffre;
const TOURS = 150000, TOURS_MDP = 600000, TOURS_SECOURS = 100000, JOUR = 864e5;
export const ESSAIS = 5, PAUSES = [30, 60, 300, 900, 3600]; // secondes d'attente, à partir du cinquième essai raté
export const DELAIS = [0, 60, 300], RAPPEL = 14 * JOUR;      // délais proposés avant de redemander ; au bout de 14 jours, l'empreinte laisse la place au mot de passe pour qu'il ne s'oublie pas
const lire = Coffre.fiche, ecrire = Coffre.ficher;
const hexa = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), octets = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
async function hacher(code, sel, tours) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
  return hexa(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: octets(sel), iterations: tours }, cle, 256));
}
const temoinDe = async (cle) => hexa(await crypto.subtle.digest("SHA-256", new Uint8Array([...new TextEncoder().encode("moncap-temoin"), ...cle])));
let cle = null, tenue = false; // la clé des données, entre la bonne réponse et la fin du geste en cours
const changer = (x) => { const v = lire(); return !!v && ecrire({ ...v, ...x }); };

export const possible = () => !!globalThis.crypto?.subtle;
export const valable = (code) => /^\d{4}$/.test(code);
export const actif = () => { const v = lire(); return !!(v?.hache || v?.cle); };
/** « code », « mdp », ou null sans verrou. */
export const genre = () => { const v = lire(); return v?.genre === "mdp" ? "mdp" : v?.hache ? "code" : null; };

/* --- poser, changer, retirer --- */
const zero = { essais: 0, pause: 0, jusqua: 0, essais2: 0, pause2: 0, jusqua2: 0, essais3: 0, pause3: 0, jusqua3: 0 };
// Ce qui suit la personne quand elle change de code ou de mot de passe. Même genre et clé connue : tout reste. Autre genre : clé neuve, donc empreinte et codes de secours à refaire.
const garder = (v, tout) => Object.fromEntries(["delai", ...(tout ? ["temoin", "double", "secours", "empreinte"] : [])].filter((k) => v?.[k] !== undefined).map((k) => [k, v[k]]));
async function neuve(ancienne, v) {
  const k = hasard(32), x = { temoin: await temoinDe(k) }; if (!v?.double) return [k, x]; if (!ancienne) return null; // jamais une double authentification perdue en silence
  const s = await deballer(await cleDe(ancienne), v.double.s, "double"); return s ? [k, { ...x, double: { ...v.double, s: await emballer(await cleDe(k), s, "double") } }] : null;
}
const fermer = async (code, k, tours) => { const sel = hasard(16); return { sel, cle: await emballer(await deriver(code, sel, tours), k, "cle") }; };
/** Enregistre un code à 4 chiffres. Rend false si le téléphone n'a pas pu l'écrire : mieux vaut pas de verrou qu'un faux. */
export async function poser(code) {
  if (!possible() || !valable(code)) return false;
  const v = lire(), mdp = v?.genre === "mdp", sel = hexa(hasard(16)); let f = { sel, hache: await hacher(code, sel, TOURS), tours: TOURS, essais: 0, jusqua: 0, revu: Date.now() };
  if (v?.cle && !cle) return false; // il faut d'abord avoir prouvé qui on est
  const outils = !!v?.cle; let k = cle, plus = garder(v, outils && !mdp);
  if (mdp && v.double) { const n = await neuve(cle, v); if (!n) return false; k = n[0]; plus = { ...plus, ...n[1] }; }
  if (outils && (!mdp || v.double)) { const x = await fermer(code, k, TOURS); Object.assign(f, { selCle: enTexte(x.sel), cle: x.cle }); }
  f = { ...f, ...plus }; const ok = mdp ? Coffre.dechiffrer(f) : ecrire(f); if (ok && mdp) { cle = f.cle ? k : null; Empreinte.oublier(); } if (ok) { Empreinte.noter(""); Empreinte.voiler(true); }
  return ok && actif();
}
/** Enregistre un mot de passe et chiffre les données. Rend « ok », « faible », ou « plein » si rien n'a pu être écrit (tout reste alors comme avant). */
export async function poserMotDePasse(brut, mots = []) {
  if (!possible() || !juger(brut, mots).ok) return "faible";
  const v = lire(), deja = v?.genre === "mdp", mdp = normaliser(brut); if (v?.cle && !cle) return "plein"; let k = cle, plus = garder(v, deja);
  if (!deja) { const n = await neuve(cle, v); if (!n) return "plein"; k = n[0]; plus = { ...plus, ...n[1] }; }
  const x = await fermer(mdp, k, TOURS_MDP), f = { genre: "mdp", chiffre: true, sel: enTexte(x.sel), tours: TOURS_MDP, cle: x.cle, ...zero, ...plus, revu: Date.now() };
  if (!(await ouvreAvec(f, mdp))) return "plein"; // relu avant d'être gardé
  const ok = deja ? ecrire(f) : await Coffre.chiffrer(k, f); if (ok) { cle = k; Empreinte.noter(""); Empreinte.voiler(true); if (!deja) Empreinte.oublier(); } return ok ? "ok" : "plein";
}
const ouvreAvec = async (v, mdp) => deballer(await deriver(mdp, enOctets(v.sel), v.tours), v.cle, "cle");
/** Retire le verrou et remet les données en clair. Faux si le coffre est fermé, ou si la place manque pour les réécrire : rien ne change alors. */
export function retirer() {
  if (Coffre.chiffre() && !Coffre.dechiffrer(null)) return false;
  Coffre.sansFiche(); cle = null; Empreinte.oublier(); Empreinte.noter(""); Empreinte.voiler(false); return true;
}
/** Efface le verrou et tout ce que l'appli a écrit : pour repartir de zéro, ou mettre une sauvegarde à la place. */
export function effacer() { cle = null; Coffre.effacer(); Empreinte.oublier(); Empreinte.noter(""); Empreinte.voiler(false); }

/* --- les essais. Trois comptes séparés : réussir une étape ne rend pas d'essais à une autre. « » le code ou le mot de passe, 2 la double authentification, 3 les codes de secours. --- */
/** Temps restant avant le prochain essai, en millisecondes. Une horloge reculée ne rallonge pas l'attente. */
export function attente(t = Date.now(), q = "") {
  const v = lire(), fin = v?.["jusqua" + q]; if (!fin || fin <= t) return 0;
  if (fin - t > v["pause" + q]) { ecrire({ ...v, ["jusqua" + q]: t + v["pause" + q] }); return v["pause" + q]; }
  return fin - t;
}
const comptes = () => { const v = lire() || {}; return JSON.stringify(Object.fromEntries(Object.keys(zero).map((k) => [k, v[k] || 0]))); };
// L'essai est compté avant le calcul : fermer l'appli au bon moment n'en offre pas un de plus.
async function compter(q, t) {
  const v = lire(), n = (v["essais" + q] || 0) + 1, pause = n < ESSAIS ? 0 : PAUSES[Math.min(n - ESSAIS, PAUSES.length - 1)] * 1000;
  changer({ ["essais" + q]: n, ["pause" + q]: pause, ["jusqua" + q]: pause ? t + pause : 0 }); await Empreinte.noter(comptes());
  return { ok: false, attente: pause, reste: Math.max(0, ESSAIS - n) };
}
async function reussi(q, x = {}) { changer({ ["essais" + q]: 0, ["pause" + q]: 0, ["jusqua" + q]: 0, ...x }); await Empreinte.noter(comptes()); return { ok: true }; }
/** Au lancement : si Android a retenu plus d'essais ratés que la page (appli coupée net), c'est lui qui a raison. */
export async function relever() {
  const v = lire(); if (!v) return; let n; try { n = JSON.parse(await Empreinte.relire()); } catch { return; }
  for (const q of ["", "2", "3"]) if ((n?.["essais" + q] || 0) > (lire()["essais" + q] || 0)) changer(Object.fromEntries(["essais", "pause", "jusqua"].map((k) => [k + q, +n[k + q] || 0])));
}

/* --- première étape : le code, le mot de passe, ou l'empreinte --- */
/** « outils » : après un code à 4 chiffres, prépare la clé dont l'empreinte, la double authentification et les codes de secours ont besoin.
 *  @returns {Promise<{ok: boolean, attente?: number, reste?: number}>} */
export async function verifier(code, t = Date.now(), { outils = false } = {}) {
  const v = lire(); if (!v?.hache && !v?.cle) return { ok: true };
  const a = attente(t); if (a) return { ok: false, attente: a, reste: 0 }; const r = await compter("", t);
  if (v.genre === "mdp") { const k = String(code ?? "").length > 1000 ? null : await ouvreAvec(v, normaliser(code)); if (!k) return r; cle = k; return reussi("", { revu: t }); }
  if (!valable(code) || (await hacher(code, v.sel, v.tours)) !== v.hache) return r;
  if (v.cle) cle = await deballer(await deriver(code, enOctets(v.selCle), v.tours), v.cle, "cle");
  else if (outils) { const k = hasard(32), x = await fermer(code, k, TOURS); changer({ selCle: enTexte(x.sel), cle: x.cle, temoin: await temoinDe(k) }); cle = k; }
  return reussi("", { revu: t });
}
/** L'empreinte est-elle à proposer ? Tous les 14 jours, le mot de passe est redemandé. */
export const empreinte = (t = Date.now()) => { const v = lire(); return !!v?.empreinte && t - (v.revu || 0) < RAPPEL && t >= (v.revu || 0) - JOUR; };
export const empreintePosee = () => !!lire()?.empreinte;
export async function poserEmpreinte() { if (!cle) return { ok: false, raison: "absent" }; const r = await Empreinte.confier(enTexte(cle)); if (r.ok) changer({ empreinte: true }); return r; }
export async function retirerEmpreinte() { changer({ empreinte: false }); await Empreinte.oublier(); }
/** Ouvre avec l'empreinte. Si celles du téléphone ont changé, elle est désactivée : quelqu'un a pu ajouter la sienne. */
export async function verifierEmpreinte() {
  const v = lire(), r = v?.empreinte ? await Empreinte.demander() : { ok: false, raison: "absent" };
  if (!r.ok) { if (r.raison === "changee") await retirerEmpreinte(); return r; }
  let k = null; try { k = enOctets(r.secret); } catch { /* illisible */ }
  if (!k || (await temoinDe(k)) !== v.temoin) { await retirerEmpreinte(); return { ok: false, raison: "changee" }; }
  cle = k; return reussi("");
}

/* --- deuxième étape : l'appli d'authentification --- */
export const double = () => { const d = lire()?.double; return d ? { tous: d.tous } : null; };
/** Faut-il demander le deuxième code ? À chaque fois, ou quand le délai choisi est passé. Une horloge reculée le redemande. */
export const doubleDu = (t = Date.now()) => { const d = lire()?.double; return !!d && (!d.tous || t - d.vu >= d.tous * JOUR || t < d.vu); };
/** « compteur » : celui du code tapé pour confirmer. Il ne resservira pas. */
export async function poserDouble(secret, compteur, t = Date.now()) { return !!cle && changer({ double: { s: await emballer(await cleDe(cle), Totp.deBase32(secret), "double"), dernier: compteur, tous: 0, vu: t }, essais2: 0, pause2: 0, jusqua2: 0 }); }
export const reglerDouble = (jours) => { const d = lire()?.double; if (d) changer({ double: { ...d, tous: jours } }); };
export const retirerDouble = () => changer({ double: null });
export async function verifierDouble(code, t = Date.now()) {
  const v = lire(); if (!v?.double) return { ok: true }; if (!cle) return { ok: false, attente: 0, reste: 0 };
  const a = attente(t, "2"); if (a) return { ok: false, attente: a, reste: 0 }; const r = await compter("2", t);
  const s = await deballer(await cleDe(cle), v.double.s, "double"), x = s ? await Totp.verifier(Totp.base32(s), code, { t, dernier: v.double.dernier }) : { ok: false };
  return x.ok ? reussi("2", { double: { ...v.double, dernier: x.compteur, vu: t } }) : { ...r, deja: !!x.deja };
}

/* --- les codes de secours : 60 bits de hasard chacun, à usage unique. Un code remplace une étape, la première ou la deuxième. --- */
const LETTRES = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // sans I, L, O ni U, qui se confondent
const net = (c) => String(c ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
export const codesNeufs = (n = 8) => Array.from({ length: n }, () => [...hasard(12)].map((x) => LETTRES[x & 31]).join("").match(/.{4}/g).join("-"));
export const codesRestants = () => lire()?.secours?.L.length || 0;
/** Range les codes sans jamais les écrire : chacun ferme une copie de la clé. Les anciens ne marchent plus. */
export async function garderCodes(codes) {
  if (!cle) return false; const sel = hasard(16), L = []; for (const c of codes) L.push(await emballer(await deriver(net(c), sel, TOURS_SECOURS), cle, "secours"));
  return changer({ secours: { sel: enTexte(sel), tours: TOURS_SECOURS, L }, essais3: 0, pause3: 0, jusqua3: 0 });
}
/** « etape » : "cle" remplace le mot de passe, "double" remplace l'appli d'authentification. Le code est retiré aussitôt. */
export async function utiliserCode(code, etape, t = Date.now()) {
  const v = lire(), a = attente(t, "3"); if (!v?.secours) return { ok: false, attente: 0, reste: 0 }; if (a) return { ok: false, attente: a, reste: 0 };
  const r = await compter("3", t), c = net(code); if (c.length !== 12) return r;
  const k = await deriver(c, enOctets(v.secours.sel), v.secours.tours); let brute = null, i = 0; for (; i < v.secours.L.length && !brute; i++) brute = await deballer(k, v.secours.L[i], "secours");
  if (!brute || (await temoinDe(brute)) !== v.temoin) return r; if (etape === "double" && !cle) return r;
  const x = { secours: { ...v.secours, L: v.secours.L.filter((_, j) => j !== i - 1) } }; if (etape === "double") x.double = { ...v.double, dernier: Totp.compteurDe(t), vu: t }; else cle = brute;
  return reussi("3", x);
}

/* --- quand demander, et entrer --- */
export const delai = () => { const d = lire()?.delai; return DELAIS.includes(d) ? d : 60; };
export const reglerDelai = (s) => changer({ delai: s });
/** Après un code de secours, l'appli est encore fermée : les prénoms servent seulement à refuser un nouveau mot de passe trop facile. */
export async function prenoms() { if (!cle || !Coffre.ferme()) return []; try { const e = JSON.parse(await Coffre.regarder(cle)); return [e?.prenom, ...(e?.personnes || []).map((p) => p?.nom)].filter((x) => typeof x === "string" && x.length > 2); } catch { return []; } }
/** Les deux étapes sont passées : le coffre s'ouvre s'il était fermé. « ok » ou « abime ». */
export async function entrer() { const r = !Coffre.ferme() ? "ok" : cle ? await Coffre.ouvrir(cle) : "abime"; if (r !== "abime" && !tenue) cle = null; return r === "abime" ? r : "ok"; }
/** Un réglage en plusieurs écrans garde la clé jusqu'au bout, même si l'appli se verrouille entre-temps. Puis elle ne traîne pas. */
export const tenir = () => { tenue = true; };
export const lacher = () => { tenue = false; cle = null; };
