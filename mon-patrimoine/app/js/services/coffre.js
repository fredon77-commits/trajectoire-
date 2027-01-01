// Le coffre : ce que Mon Cap écrit sur le téléphone, chiffré dès que la personne a choisi un mot de passe (AES-GCM 256, cryptographie du navigateur).
// La clé des données est tirée au hasard. Le mot de passe, chaque code de secours et l'empreinte n'ouvrent que cette clé : en changer ne réécrit pas les données.
// Trois états : en clair (pas de mot de passe), fermé (rien n'est lisible, rien ne s'écrit), ouvert (les textes sont en mémoire, chaque changement part chiffré).
const BASE = "mon-patrimoine", EXT = ":chiffre", TEXTES = [BASE, `${BASE}:pepite`, `${BASE}:cours`, `${BASE}:illisible`, `${BASE}:reprise`, `${BASE}:versions`, `${BASE}:partage`, `${BASE}:ou`];
export const FICHE = `${BASE}:verrou`;
const disque = () => { try { return globalThis.localStorage ?? globalThis.window?.localStorage ?? null; } catch { return null; } };
export const fiche = () => { try { return JSON.parse(disque().getItem(FICHE)); } catch { return null; } };
export const ficher = (v) => { try { const t = JSON.stringify(v); disque().setItem(FICHE, t); return disque().getItem(FICHE) === t; } catch { return false; } };
export const sansFiche = () => { try { disque().removeItem(FICHE); } catch { /* rien à retirer */ } };

/* --- outils --- */
export const enTexte = (o) => { let s = ""; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s); };
export const enOctets = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export const hasard = (n) => crypto.getRandomValues(new Uint8Array(n));
const importer = (brute) => crypto.subtle.importKey("raw", brute, "AES-GCM", false, ["encrypt", "decrypt"]);
/** La clé qui ouvre la clé : tirée d'un mot de passe ou d'un code, lentement exprès (PBKDF2, SHA-256). */
export async function deriver(secret, sel, tours) {
  const b = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: tours }, b, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/** Chiffre des octets. « quoi » dit à quoi ils servent : un paquet déplacé ailleurs ne s'ouvre plus. */
export async function emballer(cle, octets, quoi) {
  const iv = hasard(12), c = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(quoi) }, cle, octets); return `1.${enTexte(iv)}.${enTexte(new Uint8Array(c))}`;
}
/** @returns {Promise<Uint8Array|null>} null si la clé n'est pas la bonne ou si le paquet est abîmé. */
export async function deballer(cle, paquet, quoi) {
  try { const [v, iv, c] = String(paquet).split("."); if (v !== "1") return null; return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: enOctets(iv), additionalData: new TextEncoder().encode(quoi) }, cle, enOctets(c))); } catch { return null; }
}
export const cleDe = importer;
const sceller = (cle, k, texte) => emballer(cle, new TextEncoder().encode(texte), k);
const desceller = async (cle, k, paquet) => { const o = await deballer(cle, paquet, k); return o && new TextDecoder().decode(o); };

/* --- l'état --- */
let K = null, tour = 0, plein = false; // K : la clé des données, une fois ouverte. tour : change à chaque ouverture ou fermeture, une écriture partie avant ne compte plus.
const vif = new Map(), aEcrire = new Set(), suiveurs = new Set(), attendent = new Set(); let ecrit = Promise.resolve(), occupe = false;
export const chiffre = () => !!fiche()?.chiffre;
let mode = chiffre(); // ce que cette page croit : sert à voir qu'un autre onglet a tout changé
export const ferme = () => !K && chiffre();
/** Le dernier changement n'a pas pu être écrit (mémoire du téléphone pleine). */
export const deborde = () => plein;
/** Prévenu quand le contenu change d'un coup : à l'ouverture du coffre, ou quand tout est effacé. */
export const suivre = (f) => { suiveurs.add(f); };
const prevenir = (quoi) => suiveurs.forEach((f) => f(quoi));
/** Lance f tout de suite, ou à la première ouverture si le coffre est fermé : avant, les données ne sont pas là. */
export const quandOuvert = (f) => { if (ferme()) attendent.add(f); else f(); };
const liberer = () => { const L = [...attendent]; attendent.clear(); L.forEach((f) => f()); };

/* --- l'étagère : mêmes gestes que localStorage. En clair, elle le laisse faire. --- */
export const etagere = (ls) => ({
  getItem: (k) => (chiffre() ? vif.get(k) ?? null : ls.getItem(k)),
  setItem: (k, v) => { if (!chiffre()) return ls.setItem(k, v); if (!K) return; vif.set(k, String(v)); aEcrire.add(k); vider(); }, // fermé : ce qui est en mémoire n'est pas à la personne, on n'écrit rien
  removeItem: (k) => { vif.delete(k); aEcrire.delete(k); ls.removeItem(k); ls.removeItem(k + EXT); },
});
// Une écriture à la fois, toujours la dernière valeur.
function vider() {
  if (occupe) return; occupe = true;
  ecrit = (async () => {
    while (aEcrire.size) {
      const [k] = aEcrire, v = vif.get(k), n = tour; aEcrire.delete(k); let t = null; try { t = await sceller(K, k, v); } catch { plein = true; continue; }
      if (n !== tour || !vif.has(k)) continue; try { disque().setItem(k + EXT, t); plein = false; } catch { plein = true; }
    }
    occupe = false;
  })();
}
/** Relit un texte sans ouvrir le coffre : rien n'est gardé, rien ne s'écrit. null si la clé n'est pas la bonne. */
export async function regarder(brute, k = BASE) { try { return await desceller(await importer(brute), k, disque().getItem(k + EXT)); } catch { return null; } }
/** Attend que tout soit écrit. */
export const fini = () => ecrit;

/* --- passer du clair au chiffré, et l'inverse --- */
/** Chiffre tout ce qui est en clair, relit chaque copie, puis seulement efface l'original. Au moindre doute, rien ne change. */
export async function chiffrer(brute, nouvelle) {
  const ls = disque(), cle = await importer(brute), present = () => TEXTES.map((k) => [k, ls.getItem(k)]).filter(([, v]) => v !== null), renoncer = () => { for (const k of TEXTES) try { ls.removeItem(k + EXT); } catch { /* rien */ } return false; };
  if (chiffre()) return false;
  try {
    for (let essai = 0; essai < 5; essai++) {
      const L = present();
      for (const [k, v] of L) { const t = await sceller(cle, k, v); ls.setItem(k + EXT, t); if (ls.getItem(k + EXT) !== t || (await desceller(cle, k, t)) !== v) return renoncer(); }
      const M = present(); if (M.length !== L.length || M.some(([k, v], i) => L[i][0] !== k || L[i][1] !== v)) continue; // un chiffre a changé pendant le calcul : on recommence
      // D'ici à la fin, rien ne s'intercale.
      if (!ficher(nouvelle)) return renoncer();
      tour++; K = cle; mode = true; plein = false; vif.clear(); aEcrire.clear(); L.forEach(([k, v]) => { vif.set(k, v); ls.removeItem(k); }); return true;
    }
  } catch { /* mémoire pleine */ }
  return renoncer();
}
/** Remet tout en clair, d'un seul geste. Faux si la place manque : le coffre reste alors comme il était. */
export function dechiffrer(nouvelle) {
  const ls = disque(); if (!K) return false; const avant = fiche(), faits = [];
  try { for (const [k, v] of vif) { faits.push(k); ls.setItem(k, v); if (ls.getItem(k) !== v) throw 0; } if (!ficher(nouvelle)) throw 0; }
  catch { faits.forEach((k) => ls.removeItem(k)); ficher(avant); return false; }
  for (const k of TEXTES) ls.removeItem(k + EXT); tour++; K = null; mode = false; vif.clear(); aEcrire.clear(); return true;
}
/** Ouvre le coffre. « abime » : la clé est bonne mais les données ne se relisent pas ; elles restent où elles sont. */
export async function ouvrir(brute) {
  if (K) return "ok"; if (!chiffre()) return "clair";
  const ls = disque(), cle = await importer(brute), L = [];
  for (const k of TEXTES) {
    const p = ls.getItem(k + EXT), v = ls.getItem(k); let t = p === null ? null : await desceller(cle, k, p);
    // Une coupure au pire moment peut laisser l'original sans sa copie : il est repris, chiffré, relu, et seulement ensuite effacé.
    if (t === null && v !== null) { const n = await sceller(cle, k, v); try { ls.setItem(k + EXT, n); } catch { return "abime"; } t = v; }
    if (t !== null) L.push([k, t]); else if (p !== null && k === BASE) return "abime";
  }
  if (K) return "ok"; tour++; K = cle; vif.clear(); L.forEach(([k, t]) => { vif.set(k, t); ls.removeItem(k); }); prevenir("ouvert"); liberer(); return "ok";
}
/** Efface tout ce que l'appli a écrit ici, verrou compris. */
export function effacer() { const ls = disque(); tour++; K = null; mode = plein = false; vif.clear(); aEcrire.clear(); for (const k of [...TEXTES, FICHE]) try { ls.removeItem(k); ls.removeItem(k + EXT); } catch { /* rien */ } prevenir("efface"); liberer(); }

// Deux onglets ouverts (navigateur seulement) : si l'autre pose ou retire le mot de passe, celui-ci repart de ce qui est écrit, sinon il réécrirait en clair.
// S'il a noté ou effacé quelque chose, celui-ci reprend ce qui est écrit : sa copie d'avant ne doit jamais revenir par-dessus.
globalThis.addEventListener?.("storage", async (e) => {
  if (e.key === FICHE && mode !== chiffre()) return globalThis.location?.reload?.();
  const k = TEXTES.slice(0, 2).find((x) => e.key === x || e.key === x + EXT); if (e.key !== null && !k) return;
  if (chiffre()) { if (!K || e.key !== k + EXT || !e.newValue) return; const n = tour, t = await desceller(K, k, e.newValue); if (t === null || n !== tour || vif.get(k) === t) return; vif.set(k, t); aEcrire.delete(k); }
  prevenir("ailleurs");
});
