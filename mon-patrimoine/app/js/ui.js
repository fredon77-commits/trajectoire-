// Petit moteur d'affichage : on écrit du HTML, seules les différences touchent la page. Le clavier, le focus et les animations restent en place.
import { ico } from "./icones.js";
import { E, M } from "./etat.js";
import { pepite } from "./pepite.js";
import { recentrer, versAnnuler, surAnnuler } from "./gestes.js";

export { ico };
export const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const pluriel = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;
// Un « ? » ou un « € » ne passe jamais seul à la ligne. Appliqué à tout texte affiché, jamais au contenu des champs.
export const typo = (t) => t.replace(/ (?=[?!:;»€%])/g, "\u00a0").replace(/« /g, "«\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0"); // « 22 950 € » ne se coupe pas

const F0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }), F2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
// Les centimes ne s'affichent que s'il y en a.
export const eur = (c, { rond = false, signe = false, clair = false } = {}) => {
  if (c === null || c === undefined || !Number.isFinite(c)) return "–";
  if (E.reglages.discret && !clair) return "•••\u00a0€";
  const v = Math.round(c), t = (rond || v % 100 === 0 ? F0 : F2).format((rond ? Math.round(v / 100) * 100 : v) / 100);
  return (signe && v > 0 ? "+" : "") + t.replace("-", "\u2212");
};
export const euros = (x, o) => eur(Math.round(x * 100), { rond: true, ...o });
export const pct = (x, { signe = false, d = 1 } = {}) => (x === null || !Number.isFinite(x) ? "–" : (signe && x > 0 ? "+" : "") + x.toLocaleString("fr-FR", { maximumFractionDigits: d }).replace("-", "\u2212") + "\u00a0%");
// "2026-12-23" se lit à l'heure du téléphone : lu en heure universelle, il reculerait d'un jour aux Antilles.
export const jourLocal = (d) => new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? `${d}T00:00` : d);
// Le premier du mois s'écrit « 1er janvier », ce que le téléphone ne sait pas faire seul.
export const premier = (t) => t.replace(/(^|\s)1(?=\s\p{L})/u, "$11er");
export const dateCourte = (d) => premier(jourLocal(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }));
export const dateLongue = (d) => premier(jourLocal(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }));

// "1 234,56", "12+8,5", "-20" vers des centimes. null = vide, NaN = illisible.
export function lire(t, fin = 0) {
  const s = String(t ?? "").replace(/[\s\u00a0\u202f€]/g, "").replace(/\u2212/g, "-");
  if (!s) return null;
  const termes = s.match(/[+-]?[^+-]+/g); if (!termes) return NaN;
  let total = 0;
  for (let x of termes) {
    if (x.includes(",") && x.includes(".")) x = x.lastIndexOf(",") > x.lastIndexOf(".") ? x.replaceAll(".", "").replace(",", ".") : x.replaceAll(",", "");
    else if (!fin && /^[+-]?\d{1,3}(\.\d{3})+$/.test(x)) x = x.replaceAll(".", ""); // 1.234 : mille deux cent trente-quatre
    else x = x.replace(",", ".");
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(x)) return NaN;
    total += Math.round(+(x + "e" + (2 + fin)));
  }
  total /= 10 ** fin;
  return Math.abs(total) > 1e11 ? NaN : total;
}
export const nombre = (t) => { const s = String(t ?? "").replace(/[\s\u00a0\u202f%]/g, "").replace(",", "."); return s === "" ? null : /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN; };
// Un montant illisible (« 12..5 », « 50e ») n'est jamais gardé, ni à moitié : le texte reste affiché en rouge, la donnée revient à ce qu'elle était avant la frappe.
const chiffre = (el) => el?.dataset?.euro !== undefined || el?.dataset?.nombre !== undefined;
const lisible = (el) => !/[^•]/.test(el.value) || !Number.isNaN(el.dataset.euro !== undefined ? lire(el.value, +el.dataset.euro || 0) : nombre(el.value));
function marquer(el, oui) { el._faux = oui; if (oui) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); el.closest(".euro")?.classList.toggle("faux", oui); }
export const entrer = (el) => { if (chiffre(el) && !el._faux) { el._depart = el.value; el._ecrit = el.getAttribute("value") ?? ""; } };
export function saisir(el, ev) {
  if (!chiffre(el)) return true; const oui = lisible(el); if (oui) { if (el._faux) marquer(el, false); return true; }
  if (!el._faux) { const avant = el._depart ?? el.getAttribute("value") ?? ""; faire(el.dataset.i, { ...el.dataset }, new Proxy(el, { get: (t, k) => (k === "value" ? avant : typeof t[k] === "function" ? t[k].bind(t) : t[k]), set: (t, k, v) => { if (k !== "value") t[k] = v; return true; } }), ev); }
  marquer(el, true); return false;
}
export const MAL_LU = "Montant illisible, je n’ai rien noté. Écris par exemple 45,50.";
/** Un bouton qui enregistre ne passe pas tant qu'un champ du même écran est illisible. */
export function bloquee(b) {
  if (!b.matches(".btn:not(.creux):not(.danger)")) return false;
  const x = [...(b.closest(".feuille") || document.getElementById("app")).querySelectorAll("input")].find((e) => e._faux); if (!x) return false;
  secouer(b); x.focus(); dire(`« ${x.value} » est illisible. Corrige ou efface ce champ d’abord.`, { ton: "non" }); return true;
}
const enClair = (c, fin = 0) => (c === null || c === undefined ? "" : (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 + fin }).replace("-", "\u2212"));
// Œil fermé : un champ montre des points tant qu'on n'est pas dedans. « ••• » est illisible pour lire(), il ne peut donc pas être enregistré.
const POINTS = "•••";
export const saisie = (c, fin = 0) => (E.reglages.discret && enClair(c, fin) ? POINTS : enClair(c, fin));

// --- rapprochement du HTML -------------------------------------------------
const cle = (n) => (n.nodeType === 1 ? n.getAttribute("data-k") : null);
const QUI = ["data-i", "data-a", "data-v", "data-l", "data-ou"], qui = (n) => QUI.map((k) => n.getAttribute(k) ?? "").join("|");
// Un champ ne devient jamais un autre champ : le texte tapé dans l'un s'afficherait dans l'autre.
const pareil = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && cle(a) === cle(b) && (!/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName) || qui(a) === qui(b));
// Le champ où l'on écrit (el), son double dans le nouvel écran (neuf), et tout ce qui les contient : ces morceaux-là se retrouvent toujours, sans jamais bouger.
let vif = { el: null, neuf: null, A: new Set(), B: new Set() };
const lignee = (n, haut) => { const L = []; for (let x = n; x && x !== haut; x = x.parentNode) L.push(x); return L; }, chemin = (L) => L.map(cle).filter(Boolean).join(">");
function viser(racine, t) {
  vif = { el: null, neuf: null, A: new Set(), B: new Set() }; const el = document.activeElement; if (!el || el === racine || !racine.contains?.(el)) return;
  const A = lignee(el, racine), ou = chemin(A), memes = (r) => [...r.querySelectorAll(el.nodeName)].filter((x) => qui(x) === qui(el) && chemin(lignee(x, r)) === ou), L = memes(t), neuf = L[memes(racine).indexOf(el)] || L[0] || null;
  vif = { el, neuf, A: new Set(A), B: new Set(neuf ? lignee(neuf, t) : []) };
}
const poids = (a, b) => (!pareil(a, b) ? 0 : vif.neuf && vif.A.has(a) !== vif.B.has(b) ? 0.5 : vif.neuf && vif.A.has(a) ? 1e6 : a.nodeType !== 1 ? (a.data === b.data ? 3 : 1) : qui(a) === qui(b) && (a.getAttribute("class") || "").split(" ")[0] === (b.getAttribute("class") || "").split(" ")[0] ? 3 : 1);
// Quel ancien morceau devient quel nouveau : par sa clé, sinon dans l'ordre et au plus ressemblant. Un bandeau qui apparaît ne décale donc plus ce qui le suit.
function apparier(A, B) {
  const R = B.map(() => null), cles = new Map(); for (const n of A) if (cle(n)) cles.set(cle(n), n);
  B.forEach((n, i) => { const x = cles.get(cle(n)); if (x && pareil(x, n)) { R[i] = x; cles.delete(cle(n)); } });
  let U = A.filter((n) => !cle(n)), V = B.flatMap((n, i) => (cle(n) ? [] : [i])), d = 0, f = 0; const max = Math.min(U.length, V.length);
  while (d < max && poids(U[d], B[V[d]]) >= 3) { R[V[d]] = U[d]; d++; }
  while (f < max - d && poids(U.at(-1 - f), B[V.at(-1 - f)]) >= 3) { R[V.at(-1 - f)] = U.at(-1 - f); f++; }
  U = U.slice(d, U.length - f); V = V.slice(d, V.length - f); const n = U.length, m = V.length; if (!n || !m) return R;
  if (n * m > 2e5) { let j = 0; for (const i of V) { while (j < n && !poids(U[j], B[i])) j++; if (j < n) R[i] = U[j++]; } return R; } // très longue liste sans clé : au premier qui va
  const T = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), P = U.map((x) => V.map((i) => poids(x, B[i])));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = Math.max(T[i + 1][j], T[i][j + 1], P[i][j] ? T[i + 1][j + 1] + P[i][j] : 0);
  for (let i = 0, j = 0; i < n && j < m; ) { if (P[i][j] && T[i][j] === T[i + 1][j + 1] + P[i][j]) R[V[j++]] = U[i++]; else if (T[i][j] === T[i + 1][j]) i++; else j++; }
  return R;
}
function noeud(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === "open" && a.nodeName === "DETAILS") && name !== "data-pret") a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === "style" && a.hasAttribute("data-libre"))) a.setAttribute(name, value);
  if (a.nodeName === "INPUT") {
    if (a.type === "checkbox" || a.type === "radio") a.checked = b.hasAttribute("checked");
    else if (a._faux && (document.activeElement === a || (b.getAttribute("value") ?? "") === a._ecrit)) marquer(a, true);
    else if (document.activeElement !== a || a.type === "range") { const v = b.getAttribute("value") ?? ""; if (a.value !== v) a.value = v; a._faux = false; }
    return;
  }
  if (a.nodeName === "TEXTAREA") { if (document.activeElement !== a && a.value !== b.textContent) a.value = b.textContent; return; }
  if ((a.hasAttribute("data-n") && a.nodeName !== "BUTTON") || a.hasAttribute("data-libre")) return; // un nombre qui défile s'écrit tout seul ; un bouton, lui, change de nom (« Annuler », « Remettre »)
  enfants(a, b);
  if (a.nodeName === "SELECT") { const o = [...a.options].find((x) => x.hasAttribute("selected")); if (o) a.value = o.value; }
}
function enfants(a, b) {
  const A = [...a.childNodes], B = [...b.childNodes], R = apparier(A, B), gardes = new Set(R);
  for (const n of A) if (!gardes.has(n)) n.remove();
  let i = a.firstChild;
  B.forEach((nb, k) => {
    const n = R[k]; if (!n) return void a.insertBefore(nb, i);
    // Déplacer un champ lui fait perdre le clavier : ce qui le contient reste en place, ce sont les autres qui bougent.
    if (n !== i && vif.A.has(n)) while (i !== n) { const s = i.nextSibling; a.append(i); i = s; }
    if (n === i) i = i.nextSibling; else a.insertBefore(n, i);
    noeud(n, nb);
  });
}
// L'écran a tellement changé que le champ a dû être refait : la main, le texte et le curseur passent au nouveau.
function reprendre() {
  const { el, neuf } = vif; vif = { el: null, neuf: null, A: new Set(), B: new Set() }; if (!el || document.activeElement === el) return;
  const x = el.isConnected ? el : neuf?.isConnected ? neuf : null; if (!x) return; const ecrit = "value" in el && x.nodeName !== "BUTTON", D = el.selectionStart, F = el.selectionEnd, poserCurseur = () => { try { if (ecrit && document.activeElement === x) x.setSelectionRange(D, F); } catch { /* ce champ n'a pas de curseur */ } };
  if (x !== el && ecrit) { x.value = el.value; for (const k of ["_faux", "_depart", "_ecrit", "_vu"]) if (el[k] !== undefined) x[k] = el[k]; if (el._faux) marquer(x, true); }
  x.focus?.({ preventScroll: true }); poserCurseur(); setTimeout(poserCurseur, 0); // entrer dans un montant le sélectionne : la frappe suivante l'effacerait
}
// Un nom sans aucun espace (« AMUNDI_MSCI_WORLD_SWAP ») ne doit pas élargir la page : dans le texte, jamais dans un attribut ni dans un champ, il peut se couper tous les dix signes.
export const secable = (html) => html.replace(/[^\s<>"'=]{19,}(?=[^<>]*<(?!\/textarea))/g, (m) => m.replace(/(?:&[a-z\d#]+;|[^&]){10}(?=.)/gi, "$&<wbr>"));
export function poser(racine, html) {
  const t = document.createElement("template"); t.innerHTML = secable(html);
  const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.parentNode.nodeName !== "TEXTAREA") { const v = typo(n.data); if (v !== n.data) n.data = v; } }
  viser(racine, t.content); enfants(racine, t.content); reprendre();
}

// --- place : rien ne se coupe -------------------------------------------------
// Un grand montant trop long pour sa place rapetisse (--r, lu par app.css) ; les autres passent sous leur nom, par le CSS seul.
const AJUSTES = ".tres-gros, .gros:not(.euro), .euro.gros input, .onglets, .h-titre";
const place = (e) => { if (!e.matches(".onglets")) return [e.clientWidth, e.scrollWidth]; let p = [1, 1]; for (const x of e.querySelectorAll("span")) if (x.scrollWidth * p[0] > x.clientWidth * p[1]) p = [x.clientWidth, x.scrollWidth]; return p; };
export function tenir(L) {
  for (const e of L) { e.style.removeProperty("--r"); let r = 1; for (let i = 0; i < 4; i++) { const [a, b] = place(e); if (!a || b <= a) break; r *= Math.min(0.98, (a - 1) / b); e.style.setProperty("--r", r.toFixed(3)); } }
}
// Texte agrandi dans les réglages du téléphone : Android grossit les caractères, pas les boîtes. On empile alors nom et montant partout.
function loupe() { const e = document.createElement("i"); e.className = "loupe"; e.textContent = "0"; document.body.append(e); document.documentElement.toggleAttribute("data-grand", e.offsetHeight > 23); e.remove(); }

// --- nombres qui défilent ---------------------------------------------------
// <b data-n="12345"> affiche des euros ; data-f="pct" un pourcentage. Sur un bouton, data-n est un simple paramètre.
export function nombres(racine) {
  for (const el of racine.querySelectorAll("[data-n]:not(button)")) {
    const but = +el.dataset.n, ecrire = (v) => { el.textContent = el.dataset.f === "pct" ? pct(v) : eur(v, { rond: el.dataset.rond !== undefined && Math.abs(but) >= 100000 }); };
    const tient = () => { if (el._long !== el.textContent.length && el.matches(AJUSTES)) { el._long = el.textContent.length; tenir([el]); } };
    if (el._but === but) { if (!el._anim) ecrire(but); continue; }
    const de = el._but ?? (el.dataset.de !== undefined ? +el.dataset.de : but); el._but = but; cancelAnimationFrame(el._anim); el._anim = 0;
    if (de === but || calme() || document.hidden || E.reglages.discret) { ecrire(but); continue; }
    const t0 = performance.now(), D = 650;
    const pas = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 4; if (k < 1) { ecrire(Math.round((de + (but - de) * e) / 100) * 100); el._anim = requestAnimationFrame(pas); } else { el._anim = 0; ecrire(but); } tient(); };
    ecrire(de); el._anim = requestAnimationFrame(pas);
  }
}

// --- actions ----------------------------------------------------------------
const actions = {};
export const agir = (o) => { for (const k in o) { if (actions[k]) console.warn("action en double", k); actions[k] = o[k]; } };
export const faire = (nom, d = {}, el = null, ev = null) => { if (bulles.length) bulles = bulles.filter((b) => b.ton !== "non"); return actions[nom] ? actions[nom](d, el, ev) : tardif.geste?.(nom, d, el, ev); }; // un geste de plus : l'ancien refus s'efface
// Un geste dont le code n'est pas encore arrivé (Pépite, juste après l'ouverture) : main.js le charge, puis le rejoue.
export const tardif = { geste: null };
export const connue = (nom) => nom in actions;

// --- navigation : pages, feuilles, retour Android ----------------------------
const N = { page: "mois", p: {}, pile: [], feuilles: [], sens: "", avant: [], fonds: new Set() }; // avant : les onglets d’où l’on vient ; fonds : les pages qui sont des onglets
export const nav = N;
let rendu = () => {};
export const brancher = (f) => (rendu = f);
let prevu = false;
export function rendre() { if (prevu) return; prevu = true; queueMicrotask(() => { prevu = false; rendu(); }); }
// Le retour du téléphone fait comme le bouton de l'écran : question d'avant dans le questionnaire, page d'avant dans la visite.
const bouRetour = () => document.querySelector('#app .haut [aria-label="Retour"], #app [data-a="intro-avant"]');
const ouvertes = () => N.feuilles.filter((f) => !f.sort);
// En démo, le premier écran a encore un retour : il ramène à ses vrais chiffres au lieu de quitter le site.
const sortieDemo = () => document.querySelector('#app .demo-bande [data-a="demo-quitter"]');
const profondeur = () => N.pile.length + ouvertes().length + N.avant.length + (!N.pile.length && bouRetour() ? 1 : 0) + (sortieDemo() ? 1 : 0);
// La flèche retour du téléphone recule dans l'historique du navigateur : il lui faut des crans, sinon elle ferme le site. Chaque toucher en pose un, jusqu'à trois d'avance.
// Un cran posé sans toucher ne sert à rien : Chrome le saute. D'où la réserve, et un cran remis juste après un retour seulement s'il n'en reste aucun.
let crans = globalThis.history?.state?.mp || 0, muet = false;
const poserCran = () => { try { history.pushState({ mp: crans + 1 }, ""); crans++; } catch { /* bac à sable */ } };
addEventListener("click", (ev) => { if (ev.isTrusted) setTimeout(() => { if (!muet && crans < Math.min(profondeur() + 3, 24)) poserCran(); }, 0); });
// Le retour du téléphone sur une saisie commencée : la première fois on la garde, la deuxième ferme.
let retenu = 0; const GARDE = "Je garde ce que tu as écrit.";
export function retenir(geste = "Refais retour") {
  if (!saisieEnCours() || Date.now() - retenu < 5000) { retenu = 0; bulles = bulles.filter((b) => !b.texte.startsWith(GARDE)); return false; }
  retenu = Date.now(); secouer([...document.querySelectorAll(".voile:not(.sort) .feuille")].pop()); dire(`${GARDE} ${geste} pour fermer sans enregistrer.`); return true;
}
export function arriere() {
  if (document.documentElement.hasAttribute("data-verrou")) return false; // verrouillée : rien ne bouge dessous
  if (ouvertes().length) return !!ouvertes().at(-1).recul?.() || retenir() || fermer(); // une feuille en plusieurs questions revient d’abord à celle d’avant
  const b = bouRetour() || (N.pile.length || N.avant.length ? null : sortieDemo()); if (!b) return retour() || ongletDavant();
  faire(b.dataset.a, { ...b.dataset }, b); return true;
}
// Échap ferme la feuille du dessus, sans jeter non plus une saisie commencée.
export const echapper = () => { if (ouvertes().length && !document.documentElement.hasAttribute("data-verrou") && !ouvertes().at(-1).recul?.() && !retenir("Refais Échap")) fermer(); };
addEventListener("popstate", (ev) => {
  const n = ev.state?.mp || 0, recule = n < crans; crans = n; if (muet) return void (muet = false); if (!recule) return;
  if (arriere()) return void setTimeout(() => { if (!crans) poserCran(); }, 0);
  if (crans) { muet = true; history.go(-crans); } dire("Refais retour pour quitter le site."); // plus rien derrière : les crans en trop s'en vont, le prochain retour quitte
});
try { history.scrollRestoration = "manual"; } catch { /* bac à sable */ } // sinon le navigateur remet la page à l'ancienne hauteur, après nous
const haut = () => document.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });

export function aller(page, p = {}, { racine = false } = {}) {
  N.feuilles = [];
  if (racine) { const f = N.pile[0] || { page: N.page, p: N.p, y: globalThis.scrollY ?? 0 }; if (N.fonds.has(f.page) && f.page !== page) N.avant = [...N.avant.filter((x) => x.page !== f.page && x.page !== page), f].slice(-8); N.pile = []; } else N.pile.push({ page: N.page, p: N.p, y: globalThis.scrollY ?? 0 });
  oublierQuestion(); N.page = page; N.p = p; N.sens = racine ? "fond" : "avant"; rendu(); haut(); replacer();
}
export function retour() {
  const f = N.feuilles.filter((x) => !x.sort).pop();
  if (f) return fermer(f.cle);
  return revenirSur(N.pile.pop());
}
function revenirSur(x) {
  if (!x) return false;
  oublierQuestion(); N.page = x.page; N.p = x.p; N.sens = "arriere"; rendu(); requestAnimationFrame(() => scrollTo({ top: x.y, behavior: "instant" })); return true;
}
// Sur un onglet, le retour du téléphone ramène à l'onglet d'où l'on vient.
const ongletDavant = () => revenirSur(N.avant.pop());
export function ouvrir(cle, vue, o = {}) {
  const deja = N.feuilles.find((f) => f.cle === cle && !f.sort);
  N.feuilles = N.feuilles.filter((f) => f.cle !== cle); N.feuilles.push({ cle, vue, dou: deja?.dou || document.activeElement, rang: deja?.rang ?? ++nb, ...o }); if (!deja) { ouverte = Date.now(); setTimeout(placerBulle, 340); } rendu();
}
// Un double appui sur « Enregistrer » ne doit pas toucher ce qui se trouvait sous la feuille, ni refermer la feuille qui vient de s'ouvrir.
let refermee = 0, ouverte = 0;
export const traverse = (el) => (el.closest(".voile") ? Date.now() - ouverte < (el.closest(".f-corps, .f-pied") ? 250 : 500) : Date.now() - refermee < 350);
export function fermer(cle) {
  const f = cle ? N.feuilles.find((x) => x.cle === cle) : N.feuilles.filter((x) => !x.sort).pop();
  if (!f) return false;
  f.sort = true; refermee = Date.now(); f.auRevoir?.(); rendu();
  const d = f.dou; if (d?.isConnected && d.matches("button, a, summary") && !d.closest("[inert]")) d.focus({ preventScroll: true }); // le lecteur d'écran reprend où il en était
  setTimeout(() => { N.feuilles = N.feuilles.filter((x) => x !== f); rendu(); }, calme() ? 0 : 200);
  return true;
}

// --- retours : bulle, vibration, confettis -----------------------------------
let bulles = [], nb = 0;
// Une feuille ouverte après une bulle a besoin de tous ses boutons : la bulle attend dessous, « Annuler » revient à la fermeture.
const attend = (b) => N.feuilles.some((f) => !f.sort && f.rang > b.t);
// Ce qui manque dans une feuille s'écrit au-dessus de son bouton : une bulle cacherait la question à laquelle il faut répondre.
export const nonVue = () => { const b = bulles.filter((x) => x.ton === "non" && !attend(x)).at(-1); return b ? `<p class="f-non" data-k="non${b.t}" role="alert">${ico("circle-alert", 18)}<span>${h(b.texte)}</span></p>` : ""; };
export const bulleVue = (sansNon) => bulles.filter((b) => !attend(b) && !(sansNon && b.ton === "non")).map((b) => `<div class="bulle ${b.ton || ""}" data-k="b${b.t}">${ico(b.ton === "non" ? "circle-alert" : b.ton === "demande" ? "circle-question-mark" : "check", 20)}<span>${h(b.texte)}</span>${b.annuler ? `<button data-a="bulle-annuler">${b.mot || "Annuler"}</button>` : ""}</div>`).join("");
/** Le dernier geste qu'« Annuler » peut rendre. */
export const rangAnnuler = () => bulles.find((b) => b.annuler)?.t ?? 0;
export const taire = () => { bulles = []; };
// Une question ou un « c'est ajouté » n'ont plus de sens sur la page suivante. Un message né avec le changement de page, lui, reste.
export const oublierQuestion = () => { bulles = bulles.filter((b) => b.ton !== "demande" && (b.annuler || Date.now() - b.ne < 600)); };
// « Annuler » reste 8 secondes, même si un autre message arrive entre-temps.
export function dire(texte, { annuler, ton, mot } = {}) {
  const b = { texte, annuler, ton, mot, ne: Date.now(), t: ++nb, avant: annuler ? bulles.find((x) => x.annuler) : null }; bulles = annuler ? [b] : [...bulles.filter((x) => x.annuler), b]; montrer(b);
}
function montrer(b) {
  const finir = () => { if (bulles.includes(b) && b.annuler && (attend(b) || surAnnuler())) return void setTimeout(finir, 4000); bulles = bulles.filter((x) => x !== b); rendre(); };
  setTimeout(finir, b.annuler ? 8000 : b.ton === "non" ? 7000 : Math.max(2200, b.texte.length * 60)); rendre(); setTimeout(placerBulle, 340); if (b.annuler) setTimeout(versAnnuler, 30);
}
// Annulé par erreur ? La bulle propose de remettre. Deux suppressions coup sur coup : après avoir rendu la dernière, « Annuler » propose de rendre celle d'avant.
agir({ "bulle-annuler": () => { const b = bulles.find((x) => x.annuler); taire(); const refaire = b?.annuler(); if (typeof refaire === "function" && !b.avant) return dire(b.mot ? "C’est remis" : "C’est annulé", { annuler: refaire, mot: b.mot ? "" : "Remettre" }), void setTimeout(recentrer, 30); if (b?.avant) { b.avant.t = ++nb; bulles = [b.avant]; montrer(b.avant); } else { rendre(); setTimeout(recentrer, 30); } } });
// La bulle se pose là où elle ne cache aucun bouton : au-dessus de la barre du bas, sinon un peu plus haut, sinon sous la tête (ou au-dessus de la feuille ouverte).
const replacer = () => { if (bulles.length) setTimeout(() => { const z = document.getElementById("bulles"); if (z) z._k = null; placerBulle(); }, 340); }; // la page a changé dessous
function placerBulle() {
  const z = document.getElementById("bulles"), k = z?.firstElementChild?.dataset.k; if (!k) return; const H = z.offsetHeight; if (z._k !== k) { z._k = k; z._y = NaN; }
  const f = [...document.querySelectorAll(".voile:not(.sort) .feuille")].pop(), zone = f || document.getElementById("app"), R = (e) => e.getBoundingClientRect();
  const bas = Math.min(innerHeight, ...[...zone.querySelectorAll(f ? ".f-pied, .chat-saisie" : document.body.classList.contains("avec-cote") ? ".collant > :first-child, .repondre" : ".onglets, .onglets *, .collant > :first-child, .repondre")].map((e) => R(e).top).filter((y) => y > innerHeight / 3)) - H - 10;
  const tete = f ? R(f).top - H - 10 : (zone.querySelector(".haut") ? R(zone.querySelector(".haut")).bottom : 0) + 8;
  const poids = (e) => (e.matches("input, select, textarea, .recherche") ? 30 : e.matches("h1, h2, .gros, .tres-gros") ? 25 : 10);
  const C = [...zone.querySelectorAll("button, a[href], input, select, textarea, summary, h1, h2, .gros, .tres-gros")].map((e) => [R(e), e]).filter(([b]) => b.width && b.bottom > 0 && b.top < innerHeight).map(([b, e]) => [b, poids(e)]);
  const caches = (y) => C.reduce((n, [b, p]) => n + (b.top < y + H && b.bottom > y ? p : 0), 0);
  const Y = [z._y, ...Array.from({ length: 16 }, (_, i) => bas - i * 12), ...Array.from({ length: f ? 1 : 10 }, (_, i) => tete + i * 12)].filter((y) => y >= 8 && y <= bas); if (!Y.length) Y.push(Math.max(8, bas));
  z._y = Y.reduce((m, y) => (caches(y) < caches(m) ? y : m)); z.style.top = `${z._y}px`;
}
export const vibrer = (m = 12) => { if (E.reglages.vibre) try { navigator.vibrate?.(m); } catch { /* refusé */ } };

export function pluie(n = 26, pres) {
  if (calme()) return;
  const r = pres?.getBoundingClientRect(), x0 = r ? r.left + r.width / 2 : innerWidth / 2, y0 = r ? r.top + r.height / 2 : innerHeight * 0.35;
  const zone = document.createElement("div"); zone.className = "pluie"; document.body.append(zone);
  const teintes = ["#F5C04A", "#1C4454", "#8FE0B1", "#E58A6A", "#7FB4C4"];
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i"), piece = i % 3 === 0, a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 130;
    p.className = piece ? "piece" : ""; if (!piece) p.style.background = teintes[i % 5]; zone.append(p);
    const x = Math.cos(a) * v, y = Math.sin(a) * v - 90;
    p.animate([{ transform: `translate(${x0}px,${y0}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x0 + x}px,${y0 + y}px) rotate(${Math.random() * 360}deg) scale(1)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${x0 + x * 1.3}px,${y0 + y + 260}px) rotate(${Math.random() * 720}deg) scale(.8)`, opacity: 0 }], { duration: 1000 + Math.random() * 500, easing: "cubic-bezier(.2,.8,.4,1)", fill: "forwards" });
  }
  setTimeout(() => zone.remove(), 1600);
}
export const secouer = (el) => { if (el?.closest?.(".f-corps")) el.scrollIntoView?.({ block: "center", behavior: "instant" }); if (el && !calme()) el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 320 }); vibrer([20, 40, 20]); };

// --- briques communes ---------------------------------------------------------
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}${v === true ? "" : `="${h(v)}"`}`).join("");
export const data = (o) => attrs(Object.fromEntries(Object.entries(o).map(([k, v]) => ["data-" + k, v])));
export const bouton = (texte, a, { cl = "plein", icone, d = {}, off = false, large = true, type = "button" } = {}) => `<button type="${type}" class="btn ${cl} ${large ? "large" : ""}"${data({ a, ...d })}${off ? ' aria-disabled="true"' : ""}>${icone ? ico(icone, 20) : ""}<span>${texte}</span></button>`;
export const pastille = (icone, teinte = 1, t = 44) => `<span class="pastille t${teinte}" style="--t:${t}px">${ico(icone, Math.round(t * 0.5))}</span>`;
export const champ = (etiquette, corps, aide = "") => `<label class="champ"><span class="et">${etiquette}</span>${corps}${aide ? `<small>${aide}</small>` : ""}</label>`;
const SEULS = { prenom: "Ton prénom", "personne-nom": "Prénom", "compte-nom": "Nom du compte" }; // champs sans étiquette visible : leur nom pour le lecteur d'écran
export const texte = (i, valeur, { ph = "", max = 40, d = {}, type = "text", auto = "off", focus, nom = SEULS[i] } = {}) => `<input class="saisie" type="${type}" value="${h(valeur)}"${attrs({ "aria-label": nom })} placeholder="${h(ph)}" maxlength="${max}" autocomplete="${auto}"${data({ i, focus, ...d })}>`;
export const montant = (i, c, { d = {}, ph = "0", focus, gros = false, fin = 0, nom = "Montant en euros", moins = false } = {}) => `<span class="euro ${gros ? "gros" : ""} ${moins ? "moins" : ""}"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="${h(nom)}" placeholder="${h(ph)}" value="${h(saisie(c, fin))}" maxlength="24"${data({ i, focus, euro: fin || true, vrai: E.reglages.discret ? enClair(c, fin) : null, ...d })}><b>€</b></span>`;
/** Un solde tapé dans un champ qui a son bouton « Découvert ». Le signe vit dans S[k] : tapé avec un moins, le bouton s'allume ; allumé, il reste sur le montant suivant. */
export function lireSolde(el, S, k) { const t = String(el.value ?? ""), tape = /^\s*[-−–]/.test(t), nu = t.replace(/^\s*[-−–]/, ""), v = lire(nu); if (tape) { S[k] = true; if (el.matches && !E.reglages.discret) el.value = nu; } return v === null || Number.isNaN(v) ? v : S[k] ? -Math.abs(v) : v; }
export const inter = (a, on, etiquette, { aide = "", d = {} } = {}) => `<button type="button" class="inter" role="switch" aria-checked="${!!on}"${data({ a, ...d })}><span><b>${etiquette}</b>${aide ? `<small>${aide}</small>` : ""}</span><i></i></button>`;
export const segments = (a, choix, actif, { d = {}, nom = "" } = {}) => `<div class="segments" role="radiogroup" aria-label="${h(nom)}">${choix.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === actif}"${data({ a, o: v, ...d })}>${t}</button>`).join("")}</div>`;
export const barre = (part, { cl = "", nom = "" } = {}) => `<span class="barre ${cl}" ${nom ? `role="img" aria-label="${h(nom)}"` : 'aria-hidden="true"'}><i style="width:${Math.max(0, Math.min(100, part)).toFixed(1)}%"></i></span>`;
export const mention = (t = "Repères pédagogiques, pas un conseil personnalisé. Un placement peut perdre de la valeur.") => `<p class="mention">${ico("info", 16)}<span>${t}</span></p>`;
// Pépite reste joignable depuis une feuille : elle s'ouvre par-dessus, la saisie attend dessous.
const PIECE = `<span class="f-pep"><button data-a="pepite" aria-label="Ouvrir Pépite">${pepite({ t: 32 })}</button></span>`;
/** Une saisie en cours dans la feuille du dessus, avec un bouton pour l'enregistrer : un doigt à côté ne doit pas la jeter. */
export function saisieEnCours() {
  const f = ouvertes().pop(); if (f?.pleine?.()) return true; if (!f?.touchee) return false; const v = document.querySelector(`.voile[data-k="${CSS.escape(f.cle)}"]`);
  return !!v?.querySelector(".f-pied .btn.plein, .f-pied .btn.danger") && [...v.querySelectorAll("input:not([type=range]), textarea")].some((e) => e.value && e.isConnected);
}
/** Ce que la personne regarde : la page, et l'élément de la feuille la plus haute qui en connaît un. */
export function ouvertSur() {
  const c = { page: N.page, actif: N.page === "actif" ? N.p.v : null, ligne: null, liste: null, enveloppe: null, portefeuille: N.page === "portefeuille" ? N.p.v : null, ...(N.page === "etape" && { etape: N.p.v === "comptes" && M()?.comptes.every((x) => Number.isFinite(x.solde)) ? "revenus" : N.p.v }) }; // les soldes sont là : ce qu'on écrit sur cette page parle de ce qui rentre
  for (const f of ouvertes()) { const x = f.sur?.() || {}; if (x.actif || x.portefeuille) { c.actif = c.portefeuille = null; } if (x.actif || x.enveloppe || x.ligne || x.portefeuille) Object.assign(c, { ligne: null, liste: null, enveloppe: null }); for (const k in x) if (x[k]) c[k] = x[k]; if (!c.ligne) c.liste = null; }
  return c;
}
// Pépite a pu changer la ligne pendant qu'une feuille attendait dessous : on garde ce que la personne a tapé, posé sur la version à jour.
export const rebaser = (base, brouillon, neuf) => ({ ...neuf, ...Object.fromEntries(Object.entries(brouillon).filter(([k, v]) => v !== base?.[k])) });
export const relire = () => ouvertes().forEach((f) => f.relire?.());
export const feuille = (titre, corps, { pied = "", sous = "" } = {}) => `<div class="f-tete"><div><h2>${titre}</h2>${sous ? `<p>${sous}</p>` : ""}</div><span class="f-droite">${E.parcours ? PIECE : ""}<button class="rond" data-a="fermer" aria-label="Fermer">${ico("x", 20)}</button></span></div><div class="f-corps">${corps}</div>${pied ? `<div class="f-pied">${pied}</div>` : ""}`;
// La croix prévient elle aussi une fois. Un bouton « Annuler » ferme tout de suite.
agir({ fermer: (d, el) => { if (!(el?.matches?.(".f-tete .rond") && retenir("Touche encore la croix"))) fermer(); }, retour: () => retour() || aller("mois", {}, { racine: true }), aller: (d) => aller(d.v, { ...d }, { racine: d.racine !== undefined }) });

// --- après chaque affichage ------------------------------------------------------
let entree = null, zoom = false;
export function apres() {
  if (!zoom) { zoom = true; loupe(); }
  const v = [...document.querySelectorAll(".voile:not(.sort)")].pop() || null;
  document.getElementById("app").inert = !!v;
  if (v !== entree) { entree = v; if (v && !v.contains(document.activeElement) && !v.querySelector("[data-focus]")) v.querySelector("h2")?.focus({ preventScroll: true }); }
  tenir([...document.querySelectorAll(AJUSTES)]); placerBulle();
}
addEventListener("resize", () => { tenir([...document.querySelectorAll(AJUSTES)]); placerBulle(); }); document.addEventListener("scrollend", placerBulle, true);
document.addEventListener("focusin", ({ target: e }) => { if (e.dataset?.vrai !== undefined && e.value === POINTS) e.value = e.dataset.vrai; });
document.addEventListener("input", ({ target: e }) => { const v = e.closest?.(".voile"), f = v && N.feuilles.find((x) => x.cle === v.dataset.k); if (f) f.touchee = true; });
document.addEventListener("input", ({ target: e }) => { if (e.dataset?.euro === undefined) return; if (E.reglages.discret) e.dataset.vrai = e.value; if (e.matches(AJUSTES)) tenir([e]); });

// Confirmation maison : la boîte native est refusée dans certains lecteurs.
// coche : pour ce qui ne se rattrape pas, une case à cocher avant. Deux appuis au même endroit ne peuvent plus suffire.
export function confirmer({ titre, texte: t, oui = "Supprimer", non = "Annuler", ton = "danger", coche = "", sinon = null }, suite) {
  let vu = !coche;
  ouvrir("confirmer", () => feuille(h(titre), `<p class="doux">${h(t)}</p>${coche ? inter("confirmer-coche", vu, h(coche)) : ""}`, { pied: bouton(h(oui), "confirmer-oui", { cl: vu ? ton : "creux", off: !vu }) + bouton(h(non), sinon ? "confirmer-non" : "fermer", { cl: "creux" }) }), { petite: true });
  actions["confirmer-non"] = () => { fermer("confirmer"); sinon?.(); };
  actions["confirmer-coche"] = () => { vu = !vu; vibrer(8); rendre(); };
  actions["confirmer-oui"] = (d, el) => { if (!vu) return secouer(el?.closest(".feuille")?.querySelector(".inter")); fermer("confirmer"); suite(); };
}
