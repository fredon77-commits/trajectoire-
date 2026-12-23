// Petit moteur d'affichage : on écrit du HTML, seules les différences touchent la page. Le clavier, le focus et les animations restent en place.
import { ico } from "./icones.js";
import { E } from "./etat.js";

export { ico };
export const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const pluriel = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;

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
export const dateCourte = (d) => jourLocal(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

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
export const saisie = (c, fin = 0) => (c === null || c === undefined ? "" : (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 + fin }).replace("-", "\u2212"));

// --- rapprochement du HTML -------------------------------------------------
const cle = (n) => (n.nodeType === 1 ? n.getAttribute("data-k") : null);
const pareil = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && cle(a) === cle(b);
function noeud(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === "open" && a.nodeName === "DETAILS") && name !== "data-pret") a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === "style" && a.hasAttribute("data-libre"))) a.setAttribute(name, value);
  if (a.nodeName === "INPUT") {
    if (a.type === "checkbox" || a.type === "radio") a.checked = b.hasAttribute("checked");
    else if (document.activeElement !== a || a.type === "range") { const v = b.getAttribute("value") ?? ""; if (a.value !== v) a.value = v; }
    return;
  }
  if (a.nodeName === "TEXTAREA") { if (document.activeElement !== a && a.value !== b.textContent) a.value = b.textContent; return; }
  if (a.hasAttribute("data-n") || a.hasAttribute("data-libre")) return;
  enfants(a, b);
  if (a.nodeName === "SELECT") { const o = [...a.options].find((x) => x.hasAttribute("selected")); if (o) a.value = o.value; }
}
function enfants(a, b) {
  const cles = new Map();
  for (const n of a.childNodes) { const k = cle(n); if (k) cles.set(k, n); }
  let i = a.firstChild;
  for (const nb of [...b.childNodes]) {
    const k = cle(nb), cible = k ? cles.get(k) : i && !cle(i) ? i : null;
    if (cible && pareil(cible, nb)) { if (cible === i) i = i.nextSibling; else a.insertBefore(cible, i); noeud(cible, nb); }
    else a.insertBefore(nb, i);
  }
  while (i) { const n = i.nextSibling; i.remove(); i = n; }
}
export function poser(racine, html) { const t = document.createElement("template"); t.innerHTML = html; enfants(racine, t.content); }

// --- nombres qui défilent ---------------------------------------------------
// <b data-n="12345"> affiche des euros ; data-f="pct" un pourcentage. Sur un bouton, data-n est un simple paramètre.
export function nombres(racine) {
  for (const el of racine.querySelectorAll("[data-n]:not(button)")) {
    const but = +el.dataset.n, ecrire = (v) => { el.textContent = el.dataset.f === "pct" ? pct(v) : eur(v, { rond: el.dataset.rond !== undefined && Math.abs(but) >= 100000 }); };
    if (el._but === but) { if (!el._anim) ecrire(but); continue; }
    const de = el._but ?? (el.dataset.de !== undefined ? +el.dataset.de : but); el._but = but; cancelAnimationFrame(el._anim); el._anim = 0;
    if (de === but || calme() || document.hidden || E.reglages.discret) { ecrire(but); continue; }
    const t0 = performance.now(), D = 650;
    const pas = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 4; if (k < 1) { ecrire(Math.round((de + (but - de) * e) / 100) * 100); el._anim = requestAnimationFrame(pas); } else { el._anim = 0; ecrire(but); } };
    ecrire(de); el._anim = requestAnimationFrame(pas);
  }
}

// --- actions ----------------------------------------------------------------
const actions = {};
export const agir = (o) => { for (const k in o) { if (actions[k]) console.warn("action en double", k); actions[k] = o[k]; } };
export const faire = (nom, d = {}, el = null, ev = null) => actions[nom]?.(d, el, ev);
export const connue = (nom) => nom in actions;

// --- navigation : pages, feuilles, retour Android ----------------------------
const N = { page: "mois", p: {}, pile: [], feuilles: [], sens: "" };
export const nav = N;
let rendu = () => {}, garde = false;
export const brancher = (f) => (rendu = f);
let prevu = false;
export function rendre() { if (prevu) return; prevu = true; queueMicrotask(() => { prevu = false; rendu(); }); }
const profondeur = () => N.pile.length + N.feuilles.filter((f) => !f.sort).length;
const garder = () => { if (profondeur() && !garde) { try { history.pushState({ mp: 1 }, ""); garde = true; } catch { /* bac à sable */ } } };
addEventListener("popstate", () => { garde = false; retour(); garder(); });
const haut = () => document.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });

export function aller(page, p = {}, { racine = false } = {}) {
  N.feuilles = [];
  if (racine) N.pile = []; else N.pile.push({ page: N.page, p: N.p, y: scrollY });
  N.page = page; N.p = p; N.sens = racine ? "fond" : "avant"; garder(); rendu(); haut();
}
export function retour() {
  const f = N.feuilles.filter((x) => !x.sort).pop();
  if (f) return fermer(f.cle);
  const x = N.pile.pop();
  if (x) { N.page = x.page; N.p = x.p; N.sens = "arriere"; rendu(); requestAnimationFrame(() => scrollTo({ top: x.y, behavior: "instant" })); return true; }
  return false;
}
export function ouvrir(cle, vue, o = {}) { N.feuilles = N.feuilles.filter((f) => f.cle !== cle); N.feuilles.push({ cle, vue, ...o }); garder(); rendu(); }
// Un double appui sur « Enregistrer » ne doit pas toucher ce qui se trouvait sous la feuille.
let refermee = 0;
export const traverse = (el) => Date.now() - refermee < 350 && !el.closest(".feuille");
export function fermer(cle) {
  const f = cle ? N.feuilles.find((x) => x.cle === cle) : N.feuilles.filter((x) => !x.sort).pop();
  if (!f) return false;
  f.sort = true; refermee = Date.now(); f.auRevoir?.(); rendu();
  setTimeout(() => { N.feuilles = N.feuilles.filter((x) => x !== f); rendu(); }, calme() ? 0 : 200);
  return true;
}

// --- retours : bulle, vibration, confettis -----------------------------------
let bulle = null, tb = 0;
export const bulleVue = () => (bulle ? `<div class="bulle ${bulle.ton || ""}" data-k="b${bulle.t}" role="status">${ico(bulle.ton === "non" ? "circle-alert" : "check", 20)}<span>${h(bulle.texte)}</span>${bulle.annuler ? `<button data-a="bulle-annuler">Annuler</button>` : ""}</div>` : "");
export const taire = () => { bulle = null; clearTimeout(tb); };
export function dire(texte, { annuler, ton } = {}) { bulle = { texte, annuler, ton, t: Date.now() }; clearTimeout(tb); tb = setTimeout(() => { bulle = null; rendre(); }, annuler ? 6000 : 3200); rendre(); }
agir({ "bulle-annuler": () => { const f = bulle?.annuler; bulle = null; f?.(); rendre(); } });
export const vibrer = (m = 12) => { if (E.reglages.vibre) try { navigator.vibrate?.(m); } catch { /* refusé */ } };

export function pluie(n = 26, pres) {
  if (calme()) return;
  const r = pres?.getBoundingClientRect(), x0 = r ? r.left + r.width / 2 : innerWidth / 2, y0 = r ? r.top + r.height / 2 : innerHeight * 0.35;
  const zone = document.createElement("div"); zone.className = "pluie"; document.body.append(zone);
  const teintes = ["#FFCB2E", "#2A3BEB", "#0E9F5B", "#FF6B57", "#F2A900"];
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i"), piece = i % 3 === 0, a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 130;
    p.className = piece ? "piece" : ""; if (!piece) p.style.background = teintes[i % 5]; zone.append(p);
    const x = Math.cos(a) * v, y = Math.sin(a) * v - 90;
    p.animate([{ transform: `translate(${x0}px,${y0}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x0 + x}px,${y0 + y}px) rotate(${Math.random() * 360}deg) scale(1)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${x0 + x * 1.3}px,${y0 + y + 260}px) rotate(${Math.random() * 720}deg) scale(.8)`, opacity: 0 }], { duration: 1000 + Math.random() * 500, easing: "cubic-bezier(.2,.8,.4,1)", fill: "forwards" });
  }
  setTimeout(() => zone.remove(), 1600);
}
export const secouer = (el) => { if (el && !calme()) el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 320 }); vibrer([20, 40, 20]); };

// --- briques communes ---------------------------------------------------------
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}${v === true ? "" : `="${h(v)}"`}`).join("");
export const data = (o) => attrs(Object.fromEntries(Object.entries(o).map(([k, v]) => ["data-" + k, v])));
export const bouton = (texte, a, { cl = "plein", icone, d = {}, off = false, large = true, type = "button" } = {}) => `<button type="${type}" class="btn ${cl} ${large ? "large" : ""}"${data({ a, ...d })}${off ? ' aria-disabled="true"' : ""}>${icone ? ico(icone, 20) : ""}<span>${texte}</span></button>`;
export const pastille = (icone, teinte = 1, t = 44) => `<span class="pastille t${teinte}" style="--t:${t}px">${ico(icone, Math.round(t * 0.5))}</span>`;
export const champ = (etiquette, corps, aide = "") => `<label class="champ"><span class="et">${etiquette}</span>${corps}${aide ? `<small>${aide}</small>` : ""}</label>`;
export const texte = (i, valeur, { ph = "", max = 40, d = {}, type = "text", auto = "off", focus } = {}) => `<input class="saisie" type="${type}" value="${h(valeur)}" placeholder="${h(ph)}" maxlength="${max}" autocomplete="${auto}"${data({ i, focus, ...d })}>`;
export const montant = (i, c, { d = {}, ph = "0", focus, gros = false, fin = 0, nom = "Montant en euros" } = {}) => `<span class="euro ${gros ? "gros" : ""}"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="${h(nom)}" placeholder="${h(ph)}" value="${h(saisie(c, fin))}" maxlength="24"${data({ i, focus, euro: fin || true, ...d })}><b>€</b></span>`;
export const inter = (a, on, etiquette, { aide = "", d = {} } = {}) => `<button type="button" class="inter" role="switch" aria-checked="${!!on}"${data({ a, ...d })}><span><b>${etiquette}</b>${aide ? `<small>${aide}</small>` : ""}</span><i></i></button>`;
export const segments = (a, choix, actif, { d = {}, nom = "" } = {}) => `<div class="segments" role="radiogroup" aria-label="${h(nom)}">${choix.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === actif}"${data({ a, o: v, ...d })}>${t}</button>`).join("")}</div>`;
export const barre = (part, { cl = "", nom = "" } = {}) => `<span class="barre ${cl}" role="img" aria-label="${h(nom)}"><i style="width:${Math.max(0, Math.min(100, part)).toFixed(1)}%"></i></span>`;
export const mention = (t = "Repères pédagogiques, pas un conseil personnalisé. Un placement peut perdre de la valeur.") => `<p class="mention">${ico("info", 16)}<span>${t}</span></p>`;
export const feuille = (titre, corps, { pied = "", sous = "" } = {}) => `<div class="f-tete"><div><h2>${titre}</h2>${sous ? `<p>${sous}</p>` : ""}</div><button class="rond" data-a="fermer" aria-label="Fermer">${ico("x", 20)}</button></div><div class="f-corps">${corps}</div>${pied ? `<div class="f-pied">${pied}</div>` : ""}`;
agir({ fermer: () => fermer(), retour: () => retour() || aller("mois", {}, { racine: true }), aller: (d) => aller(d.v, { ...d }, { racine: d.racine !== undefined }) });

// Confirmation maison : la boîte native est refusée dans certains lecteurs.
export function confirmer({ titre, texte: t, oui = "Supprimer", ton = "danger" }, suite) {
  ouvrir("confirmer", () => feuille(h(titre), `<p class="doux">${h(t)}</p>`, { pied: bouton(h(oui), "confirmer-oui", { cl: ton }) + bouton("Annuler", "fermer", { cl: "creux" }) }), { petite: true });
  actions["confirmer-oui"] = () => { fermer("confirmer"); suite(); };
}
