import { h, eur, euros, pct, ico, premier } from "../ui.js";
import { E } from "../etat.js";
import { partsTexte } from "../calculs/patrimoine.js";
import { eclaircir } from "../calculs/fiche.js";
import { cadre, grand } from "../grand.js";

// Barre empilée avec sa légende chiffrée : l'identité ne repose jamais sur la couleur seule.
export function empile(parts, { total, part = false, action } = {}) {
  const T = total || parts.reduce((t, p) => t + p.valeur, 0) || 1, L = parts.filter((p) => p.valeur > 0), P = partsTexte(L.map((p) => p.valeur), T);
  return `<div class="empile" role="img" aria-label="${h(L.map((p, i) => `${p.nom} ${P[i]}`).join(", "))}">${L.map((p) => `<i class="s${p.serie}" style="flex-grow:${((p.valeur / T) * 100).toFixed(2)}"></i>`).join("")}</div>
  <div class="empile-l">${L.map((p, i) => `<${action ? `button data-a="${action}" data-v="${h(p.id)}"` : "div"}><i class="s${p.serie}"></i><span>${h(p.nom)}</span><b>${part ? h(P[i]) : `${eur(p.valeur, { rond: true })} <small>${h(P[i])}</small>`}</b></${action ? "button" : "div"}>`).join("")}</div>`;
}

const jolis = (min, max, n = 3) => {
  const brut = (max - min) / n || 1, p = 10 ** Math.floor(Math.log10(brut)), k = brut / p, pas = (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p;
  const L = []; for (let v = Math.floor(min / pas) * pas; v <= max + pas * 0.999; v += pas) L.push(+v.toFixed(6)); return L;
};
export const court = (v) => { if (E.reglages.discret) return "•••"; const a = Math.abs(v); return (a >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M€` : a >= 1e4 ? `${Math.round(v / 1e3).toLocaleString("fr-FR")} k€` : `${Math.round(v).toLocaleString("fr-FR")} €`).replace("-", "\u2212"); };

// borne : un trait debout, à une date. bornes : plusieurs, chacune avec un nom très court ; un nom qui toucherait le précédent ne s'écrit pas.
// Courbes en euros. series : [{nom, serie, valeurs:[{x, y}], aire}]. Le doigt suit la courbe et lit les valeurs.
let nb = 0;
export function courbe(series, { x = (v) => v, zero = true, haut = 190, repere, borne, bornes = [], demi } = {}) {
  const [W, H] = cadre(haut, demi), g = 46, d = 12, t = borne || bornes.length ? 26 : 12, b = 24, tous = series.flatMap((s) => s.valeurs), xs = tous.map((p) => p.x), ys = tous.map((p) => p.y).concat(repere ? [repere.y] : []);
  if (tous.length < 2) return "";
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y = jolis(zero ? Math.min(0, ...ys) : Math.min(...ys), Math.max(...ys, zero ? 1 : -Infinity)), y0 = y[0], y1 = y[y.length - 1];
  const px = (v) => g + ((v - x0) / (x1 - x0 || 1)) * (W - g - d), py = (v) => H - b - ((v - y0) / (y1 - y0 || 1)) * (H - t - b);
  const tr = (s) => s.valeurs.map((p, i) => `${i ? "L" : "M"}${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join("");
  const base = series[0].valeurs, pas = Math.max(1, Math.ceil((base.length - 1) / 4)), bout = base[base.length - 1], marques = [];
  // Jamais deux dates identiques ni collées sous la courbe : la dernière passe devant.
  for (const q of [...base.filter((_, i) => i % pas === 0 && i < base.length - 1), bout]) {
    while (marques.length > 1 && q === bout && px(q.x) - px(marques[marques.length - 1].x) < 62) marques.pop();
    const avant = marques[marques.length - 1]; if (!avant || (x(avant.x) !== x(q.x) && px(q.x) - px(avant.x) >= 52)) marques.push(q);
  }
  const donnees = JSON.stringify(series.map((s) => ({ n: s.nom, s: s.serie, v: s.valeurs.map((p) => [+px(p.x).toFixed(1), +py(p.y).toFixed(1), Math.round(p.y), x(p.x)]) })));
  const idc = `g${++nb}`;
  return `<figure class="graphe" data-graphe="${h(donnees)}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(series.map((s) => `${s.nom} : de ${euros(s.valeurs[0].y)} à ${euros(s.valeurs[s.valeurs.length - 1].y)}`).join(". "))}">
  ${y.map((v) => `<line x1="${g}" x2="${W - d}" y1="${py(v)}" y2="${py(v)}" class="gl"/><text x="${g - 6}" y="${py(v) + 4}" text-anchor="end">${court(v)}</text>`).join("")}
  ${marques.map((p) => `<text x="${px(p.x)}" y="${H - 6}" text-anchor="${p === bout ? "end" : p === base[0] ? "start" : "middle"}">${x(p.x)}</text>`).join("")}
  ${repere ? `<line x1="${g}" x2="${W - d}" y1="${py(repere.y)}" y2="${py(repere.y)}" class="rep"/><text x="${g + 4}" y="${py(repere.y) - 5}" class="rt">${h(repere.nom)}</text>` : ""}
  ${borne ? `<line x1="${px(borne.x)}" x2="${px(borne.x)}" y1="${t - 8}" y2="${H - b}" class="rep"/><text x="${px(borne.x) + (px(borne.x) > W * 0.6 ? -5 : 5)}" y="12" text-anchor="${px(borne.x) > W * 0.6 ? "end" : "start"}" class="rt">${h(borne.nom)}</text>` : ""}
  ${bornes.length ? `<g class="rn">${bornes.map((q, i) => `<line x1="${px(q.x)}" x2="${px(q.x)}" y1="${t - 8}" y2="${H - b}" class="rep"/>${i && px(q.x) - px(bornes[i - 1].x) < 16 ? "" : `<text x="${px(q.x)}" y="12" text-anchor="middle">${h(q.nom)}</text>`}`).join("")}</g>` : ""}
  ${series.map((s) => `${s.aire ? `<path d="${tr(s)}L${px(s.valeurs[s.valeurs.length - 1].x)} ${py(y0)}L${px(s.valeurs[0].x)} ${py(y0)}Z" class="aire f${s.serie}"/>` : ""}<path d="${tr(s)}" class="trait c${s.serie}" pathLength="1"/><circle cx="${px(s.valeurs[s.valeurs.length - 1].x)}" cy="${py(s.valeurs[s.valeurs.length - 1].y)}" r="4.5" class="bout f${s.serie}"/>`).join("")}
  <g class="viseur"><line y1="${t}" y2="${H - b}" class="vl"/>${series.map((s) => `<circle r="5" class="bout f${s.serie}"/>`).join("")}</g></svg>
  ${series.length > 1 ? `<figcaption>${series.map((s) => `<span><i class="s${s.serie}"></i>${h(s.nom)}</span>`).join("")}</figcaption>` : ""}<div class="infobulle" hidden data-libre="${idc}"></div></figure>`;
}
function viser(ev) {
  const f = ev.target.closest?.(".graphe"); if (!f || ev.pointerType === "mouse" ? !f : !f) return;
  const D = JSON.parse(f.dataset.graphe), svg = f.querySelector("svg"), r = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / r.width, X = (ev.clientX - r.left) * k;
  const b = D[0].v; let i = 0; for (let j = 1; j < b.length; j++) if (Math.abs(b[j][0] - X) < Math.abs(b[i][0] - X)) i = j;
  const v = svg.querySelector(".viseur"), info = f.querySelector(".infobulle"); v.classList.add("on");
  v.querySelector("line").setAttribute("x1", b[i][0]); v.querySelector("line").setAttribute("x2", b[i][0]);
  v.querySelectorAll("circle").forEach((c, j) => { const p = D[j].v[i]; if (p) { c.setAttribute("cx", p[0]); c.setAttribute("cy", p[1]); } });
  info.hidden = false; info.innerHTML = `<small>${h(b[i][3])}</small>${D.map((s) => (s.v[i] ? `<span><i class="s${s.s}"></i>${h(s.n)} <b>${euros(s.v[i][2])}</b></span>` : "")).join("")}`;
  const w = info.offsetWidth; info.style.left = `${Math.max(0, Math.min(r.width - w, b[i][0] / k - w / 2))}px`;
}
const lacher = (ev) => { if (ev.type === "pointerleave" || ev.type === "pointercancel" || !ev.target.closest?.(".graphe")) document.querySelectorAll(".graphe").forEach((f) => { f.querySelector(".viseur").classList.remove("on"); f.querySelector(".infobulle").hidden = true; }); };
document.addEventListener("pointermove", (ev) => (ev.target.closest?.(".graphe") ? viser(ev) : lacher(ev)));
document.addEventListener("pointerdown", (ev) => (ev.target.closest?.(".graphe") ? viser(ev) : lacher(ev)));

// Le gain en mots et en couleur : vert, rouge, et gris quand rien n'a bougé.
export const sens = (g) => (Math.round(g || 0) > 0 ? "plus" : Math.round(g || 0) < 0 ? "moins" : "nul");
export const evolution = (g, p) => (g === null || g === undefined ? "" : `<span class="evo ${sens(g)}">${ico({ plus: "trending-up", moins: "trending-down", nul: "minus" }[sens(g)], 16)}${eur(g, { signe: true, rond: Math.abs(g) >= 100000 })}${p === null || p === undefined ? "" : ` (${pct(p, { signe: true, d: Math.abs(p) < 10 ? 2 : 1 })})`}</span>`);

// --- la courbe qu'on suit du doigt ----------------------------------------------------------------------------
// mini : la plus petite hauteur d'échelle. Par défaut 10 % de la valeur : une baisse de 1,5 % ne doit pas ressembler à une falaise. signe : la série est un gain, écrit avec + ou −.
// serie : [{ t: ms, v: centimes }]. Pas d'échelle : le montant et la date se lisent sous le doigt, dans la zone data-suivi la plus proche.
const jourLong = (t, heure) => premier(new Date(t).toLocaleDateString("fr-FR", heure ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "long", year: "numeric" }));
export const jourBref = (t, ref = Date.now()) => { const d = new Date(t), j = new Date(ref); return d.toDateString() === j.toDateString() ? "aujourd’hui" : premier(d.toLocaleDateString("fr-FR", (j - d) / 864e5 > 330 ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" })); };
export function trajet(serie, { ton = "nul", cle = "", haut = 150, repere, points = [], nom = "Valeur", unite = false, mini = null, signe = false } = {}) {
  const S = eclaircir(serie || []); if (S.length < 2) return "";
  const [W, H] = cadre(haut), m = 10, hb = 14, V0 = S.map((x) => x.v), b0 = Math.min(...V0), h0 = Math.max(...V0), ecartV = (h0 - b0) || h0 * 0.1 || 1, loin = !!repere && (repere.v < b0 - ecartV * 0.8 || repere.v > h0 + ecartV * 0.8), V = V0.concat(repere && !loin ? [repere.v] : [], points.filter((x) => x.v >= b0 - ecartV && x.v <= h0 + ecartV).map((x) => x.v)); // un prix d’achat très loin écraserait la courbe : on l’écrit sans le tracer
  let bas = Math.min(...V), max = Math.max(...V); const t0 = S[0].t, t1 = S[S.length - 1].t, marge = (max - bas) * 0.06 || Math.abs(max) * 0.02 || 1; bas -= marge; max += marge;
  const manque = (mini ?? Math.max(...V0.map(Math.abs)) * 0.1) - (max - bas); if (manque > 0) { bas -= manque / 2; max += manque / 2; }
  const px = (t) => m + ((t - t0) / (t1 - t0 || 1)) * (W - 2 * m), py = (v) => H - hb - ((v - bas) / (max - bas)) * (H - 2 * hb), P = S.map((x, i) => [+px(x.t).toFixed(1), +py(x.v).toFixed(1), x.v, x.t, unite ? (repere?.v ? (x.v / repere.v - 1) * 100 : null) : i && x.g !== undefined ? x.g : null]);
  const d = P.map((x, i) => `${i ? "L" : "M"}${x[0]} ${x[1]}`).join(""), f = P[P.length - 1], heure = t1 - t0 < 3 * 864e5, dire = (v) => montre(v, unite, signe), id = `d${++nb}`, V2 = S.map((x) => x.v);
  const lu = `${nom}, du ${jourLong(t0)} au ${jourLong(t1)} : de ${dire(V2[0])} à ${dire(V2[V2.length - 1])}, au plus bas ${dire(Math.min(...V2))}, au plus haut ${dire(Math.max(...V2))}.`;
  return `<figure class="trajet ${ton}" data-k="tr-${h(cle)}" data-trajet="${h(JSON.stringify({ P, heure, unite, signe }))}"><svg viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="${h(lu)}" aria-valuemin="0" aria-valuemax="${P.length - 1}" aria-valuenow="${P.length - 1}" aria-valuetext="${h(`${dire(f[2])}, ${jourLong(f[3])}`)}">
  <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
  <path d="${d}L${f[0]} ${H}L${P[0][0]} ${H}Z" fill="url(#${id})" class="t-aire"/>
  ${repere && !loin ? `<line x1="${m}" x2="${W - m}" y1="${py(repere.v).toFixed(1)}" y2="${py(repere.v).toFixed(1)}" class="t-rep"/>` : ""}
  <path d="${d}" class="t-trait" pathLength="1"/>${points.filter((x) => x.t >= t0 && x.t <= t1 && x.v >= bas && x.v <= max).map((x) => `<circle cx="${px(x.t).toFixed(1)}" cy="${py(x.v).toFixed(1)}" r="5" class="t-op ${x.type}"/>`).join("")}
  <g class="t-doigt"><line y1="0" y2="${H}"/><circle r="6.5"/></g><circle cx="${f[0]}" cy="${f[1]}" r="6" class="t-bout"/></svg>
  <figcaption><span>${jourBref(t0)}</span><span>${jourBref(t1)}</span></figcaption>${repere ? `<p class="t-leg">${loin ? "" : "<i></i>"}${h(repere.nom)}${loin ? `, ${repere.v < b0 ? "bien en dessous" : "bien au-dessus"} de la courbe` : ""}</p>` : ""}</figure>`;
}
// Un prix à l'unité peut être minuscule (0,00000349 €) : on garde alors ses chiffres utiles.
export const prixUnite = (c) => { if (c === null || c === undefined || !Number.isFinite(c)) return "–"; if (E.reglages.discret) return eur(c); const x = Math.abs(c / 100); return x >= 10 || !x ? eur(c) : x >= 1 ? `${(c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}\u00a0€` : `${(c / 100).toLocaleString("fr-FR", { maximumSignificantDigits: 4, maximumFractionDigits: 10 })}\u00a0€`; };
const montre = (v, unite, signe) => (unite ? prixUnite(v) : eur(v, { signe, rond: Math.abs(v) >= 100000 }));
// Sous le doigt (ou avec les flèches du clavier), la zone « suivi » voisine montre la valeur et la date de ce point.
function pointer(f, i) {
  const { P, heure, unite, signe } = JSON.parse(f.dataset.trajet), svg = f.querySelector("svg"), x = P[Math.max(0, Math.min(P.length - 1, i))], g = f.querySelector(".t-doigt"), zone = f.closest("[data-suivi]"), v = montre(x[2], unite, signe), q = jourLong(x[3], heure);
  f.classList.add("on"); for (const a of ["x1", "x2"]) g.querySelector("line").setAttribute(a, x[0]); g.querySelector("circle").setAttribute("cx", x[0]); g.querySelector("circle").setAttribute("cy", x[1]);
  svg.setAttribute("aria-valuenow", P.indexOf(x)); svg.setAttribute("aria-valuetext", `${v}, ${q}`);
  const b = zone?.querySelector(".s-lu"); if (b) { zone.classList.add("suivi"); const T = zone.querySelector(".tres-gros"), n = x[4]; b.innerHTML = `<small>${h(q)}</small><b>${h(v)}</b> ${n === null ? "" : `<em class="${unite ? (n > 0 ? "plus" : n < 0 ? "moins" : "nul") : sens(n)}">${unite ? pct(n, { signe: true, d: 1 }) : eur(n, { signe: true, rond: Math.abs(n) >= 100000 })}</em> <span>${unite ? "sur le prix d’achat moyen" : `depuis le ${h(jourLong(P[0][3]))}`}</span>`}`; if (T) b.children[1].style.fontSize = `${Math.floor(parseFloat(getComputedStyle(T).fontSize) * Math.min(1, (T.textContent.length + 1) / v.length))}px`; }
}
function lacherTrajet() { const L = document.querySelectorAll(".trajet.on"); L.forEach((f) => { f.classList.remove("on"); const z = f.closest("[data-suivi]"), b = z?.querySelector(".s-lu"); z?.classList.remove("suivi"); if (b) b.innerHTML = ""; }); }
const surTrajet = (ev) => {
  const f = ev.target.closest?.(".trajet svg")?.closest(".trajet"); if (!f) return lacherTrajet();
  const svg = f.querySelector("svg"), r = svg.getBoundingClientRect(), X = ((ev.clientX - r.left) * svg.viewBox.baseVal.width) / r.width, { P } = JSON.parse(f.dataset.trajet); let i = 0;
  for (let j = 1; j < P.length; j++) if (Math.abs(P[j][0] - X) < Math.abs(P[i][0] - X)) i = j; pointer(f, i);
};
document.addEventListener("pointermove", surTrajet); document.addEventListener("pointerdown", surTrajet);
for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (ev) => { if (ev.pointerType !== "mouse") lacherTrajet(); });
document.addEventListener("keydown", (ev) => { const f = ev.target.closest?.(".trajet"), s = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10, Home: -1e6, End: 1e6 }[ev.key]; if (!f || !s) return; ev.preventDefault(); pointer(f, +f.querySelector("svg").getAttribute("aria-valuenow") + s); });
document.addEventListener("focusout", (ev) => { if (ev.target.closest?.(".trajet")) lacherTrajet(); });
