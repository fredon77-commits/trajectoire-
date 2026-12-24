// Ma répartition : par type de bien ou par personne. Un demi-anneau pour la forme, une ligne par part pour lire et ouvrir.
import { E } from "../etat.js";
import { parType, parPersonne, arcs } from "../calculs/parts.js";
import { classeDe, partsTexte } from "../calculs/patrimoine.js";
import { h, ico, eur, agir, aller, bouton, pastille, rendre, vibrer, segments } from "../ui.js";
import { G, lignes, prenom } from "./periodes.js";
import { GROUPES } from "../contenu/classes.js";

const V = { par: "type", quoi: "biens", on: null, tout: false };
const dettes = () => E.actifs.filter((a) => classeDe(a).dette && a.valeur > 0).map((a) => ({ qui: a.qui, valeur: a.valeur }));
const parts = (P, par) => (par === "personne" ? parPersonne(P, E.personnes, V.quoi === "biens" ? dettes() : []) : parType(P, GROUPES));
// Le demi-anneau : l'identité se lit toujours dans la légende, jamais par la couleur seule.
function anneau(L, { t = 260, on = null, geste = true } = {}) {
  const A = arcs(L.map((x) => x.valeur)), D = "M18 104A86 86 0 0 1 190 104";
  return `<svg class="sv-anneau" viewBox="0 0 208 112" width="${t}" role="img" aria-label="${h(L.filter((x) => x.valeur > 0).map((x, i, X) => `${x.nom} ${partsTexte(X.map((y) => y.valeur), X.reduce((s, y) => s + y.valeur, 0))[i]}`).join(", "))}"><path class="fond" d="${D}"/>${L.map((x, i) => (A[i] ? `<path class="v${x.serie} ${on && on !== x.id ? "pale" : ""}" d="${D}" pathLength="100" stroke-dasharray="${A[i].long} 200" stroke-dashoffset="${-A[i].debut}"${geste ? ` data-a="part-voir" data-v="${h(x.id)}"` : ""}/>` : "")).join("")}</svg>`;
}
/** La carte de la page Patrimoine. */
export function carteParts() {
  const L = parts(lignes("biens", "tous"), "type"); if (!L.length) return "";
  return `<button class="carte vers-pf" data-k="ma-repartition" data-a="ma-repartition">${anneau(L, { t: 60, geste: false })}<span><b>Ma répartition</b><small>${E.personnes.length > 1 ? "Par type de bien et par personne" : "Le poids de chaque type de bien"}</small></span>${ico("chevron-right", 20)}</button>`;
}
function rang(x, i, T, max) {
  const o = V.on === x.id, X = V.tout ? x.lignes : x.lignes.slice(0, 8), net = x.dette ? x.valeur - x.dette : null;
  return `<div class="sv-part ${o ? "on" : ""}" data-k="${h(x.id)}"><button data-a="part-voir" data-v="${h(x.id)}" aria-expanded="${o}"><i class="s${x.serie}"></i><span class="sv-p-nom"><b>${h(x.nom)}</b><small>${eur(x.valeur, { rond: x.valeur >= 1000000 })}${net !== null ? ` · net ${eur(net, { rond: Math.abs(net) >= 1000000 })}` : ""}</small></span><b class="sv-p-pc">${T[i]}</b>${ico("chevron-down", 18)}<span class="barre"><i class="s${x.serie}" style="width:${max ? Math.max(x.valeur ? 1.5 : 0, (x.valeur / max) * 100).toFixed(1) : 0}%"></i></span></button>
  ${o ? `<div class="liste">${X.map((p) => `<button class="ligne-info sv-l" data-k="${h(p.id)}" data-a="actif" data-v="${h(p.id)}"><span>${h(p.nom)}<small>${h([p.c.nom !== p.nom ? p.c.nom : "", V.par === "type" && E.personnes.length > 1 ? prenom(p.qui) : ""].filter(Boolean).join(" · "))}</small></span><b>${eur(p.valeur, { rond: p.valeur >= 1000000 })}</b></button>`).join("") || `<p class="vide-texte">Rien à ce nom pour l’instant.</p>`}${X.length < x.lignes.length ? `<button class="lien" data-a="part-tout">Voir les ${x.lignes.length} lignes</button>` : ""}</div>` : ""}</div>`;
}
export function maRepartition() {
  const B = lignes("biens", "tous"), F = lignes("tout", "tous"), mixte = F.length > 0 && F.length < B.length; if (!mixte) V.quoi = "biens";
  const seule = E.personnes.length < 2, P = V.quoi === "biens" ? B : F, L = parts(P, V.par), total = L.reduce((t, x) => t + x.valeur, 0), T = partsTexte(L.map((x) => x.valeur), total), max = Math.max(...L.map((x) => x.valeur), 0), sel = L.find((x) => x.id === V.on && x.valeur > 0), d = dettes().reduce((t, x) => t + x.valeur, 0);
  if (!B.some((p) => p.valeur > 0)) return `<section class="page-parts"><h1>Ma répartition</h1><div class="etat-vide">${pastille("chart-pie", 1, 72)}<h2>Rien à répartir pour l’instant</h2><p class="doux">Ajoute un livret, un placement ou un logement : je te montre le poids de chacun.</p>${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}</div></section>`;
  return `<section class="page-parts"><h1>Ma répartition</h1>${segments("part-par", [["type", "Par type de bien"], ["personne", "Par personne"]], V.par, { nom: "Répartition" })}
  ${mixte ? `<div class="puces">${[["biens", "Tous mes biens"], ["tout", "Mes placements"]].map(([v, t]) => `<button class="puce ${V.quoi === v ? "on" : ""}" data-a="part-quoi" data-v="${v}" aria-pressed="${V.quoi === v}">${t}</button>`).join("")}</div>` : ""}
  ${V.par === "personne" && seule ? `<div class="etat-vide">${pastille("users", 1, 72)}<h2>Une seule personne ici</h2><p class="doux">Ajoute une personne dans tes comptes, puis choisis à qui est chaque bien.</p>${bouton("Ajouter une personne", "etape", { icone: "user-plus", d: { v: "comptes" } })}</div>` : `<div class="carte sv-parts"><div class="sv-demi">${anneau(L, { on: sel?.id })}<div><small>${sel ? h(sel.nom) : V.quoi === "biens" ? "Tous mes biens" : "Mes placements"}</small><b>${sel ? T[L.indexOf(sel)] : eur(total, { rond: total >= 1000000 })}</b>${sel ? `<small>${eur(sel.valeur, { rond: sel.valeur >= 1000000 })}</small>` : ""}</div></div>${L.map((x, i) => rang(x, i, T, max)).join("")}</div>
  <p class="aide">${ico("info", 16)} ${d && V.quoi === "biens" ? `Les parts sont calculées avant tes ${eur(d, { rond: true })} de crédits. ` : ""}${V.par === "personne" ? "Un bien est compté à la personne choisie dans sa fiche." : "Touche une ligne pour voir ce qu’elle contient."}</p>`}</section>`;
}
agir({
  "ma-repartition": () => { Object.assign(V, { on: null, tout: false }); aller("ma-repartition"); },
  "part-par": (d) => { Object.assign(V, { par: d.o, on: null, tout: false }); vibrer(8); rendre(); }, "part-quoi": (d) => { Object.assign(V, { quoi: d.v, on: null, tout: false }); vibrer(8); rendre(); },
  "part-voir": (d) => { V.on = V.on === d.v ? null : d.v; V.tout = false; vibrer(8); rendre(); }, "part-tout": () => { V.tout = true; rendre(); },
});
