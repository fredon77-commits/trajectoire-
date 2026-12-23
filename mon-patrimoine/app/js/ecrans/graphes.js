import { h, eur, euros, pct, ico } from "../ui.js";
import { E } from "../etat.js";
import { partsTexte } from "../calculs/patrimoine.js";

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

// Courbes en euros. series : [{nom, serie, valeurs:[{x, y}], aire}]. Le doigt suit la courbe et lit les valeurs.
let nb = 0;
export function courbe(series, { x = (v) => v, zero = true, haut = 190, repere } = {}) {
  const W = 340, H = haut, g = 46, d = 12, t = 12, b = 24, tous = series.flatMap((s) => s.valeurs), xs = tous.map((p) => p.x), ys = tous.map((p) => p.y).concat(repere ? [repere.y] : []);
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
  ${series.map((s) => `${s.aire ? `<path d="${tr(s)}L${px(s.valeurs[s.valeurs.length - 1].x)} ${py(y0)}L${px(s.valeurs[0].x)} ${py(y0)}Z" class="aire f${s.serie}"/>` : ""}<path d="${tr(s)}" class="trait c${s.serie}" pathLength="1"/><circle cx="${px(s.valeurs[s.valeurs.length - 1].x)}" cy="${py(s.valeurs[s.valeurs.length - 1].y)}" r="4.5" class="bout f${s.serie}"/>`).join("")}
  <g class="viseur"><line y1="${t}" y2="${H - b}" class="vl"/>${series.map((s) => `<circle r="5" class="bout f${s.serie}"/>`).join("")}</g></svg>
  ${series.length > 1 ? `<figcaption>${series.map((s) => `<span><i class="s${s.serie}"></i>${h(s.nom)}</span>`).join("")}</figcaption>` : ""}<div class="infobulle" hidden data-libre="${idc}"></div></figure>`;
}
function viser(ev) {
  const f = ev.target.closest?.(".graphe"); if (!f || ev.pointerType === "mouse" ? !f : !f) return;
  const D = JSON.parse(f.dataset.graphe), svg = f.querySelector("svg"), r = svg.getBoundingClientRect(), k = 340 / r.width, X = (ev.clientX - r.left) * k;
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

export const evolution = (g, p) => (g === null ? "" : `<span class="evo ${g < 0 ? "moins" : "plus"}">${ico(g < 0 ? "trending-down" : "trending-up", 16)}${eur(g, { signe: true, rond: Math.abs(g) >= 100000 })}${p === null || p === undefined ? "" : ` (${pct(p, { signe: true })})`}</span>`);
