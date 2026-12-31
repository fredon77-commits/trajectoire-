// « À chacun » : ce que possède chaque personne du foyer. Les mêmes montants que le total : ses lignes, ses comptes du mois, moins ses crédits.
import { E, avoir } from "../etat.js";
import { somme } from "../calculs/budget.js";
import { h, ico, agir, ouvrir, feuille } from "../ui.js";
import { lignes, ligneDette, vendue } from "./periodes.js";
import { rangeur, ligneCompte, gros } from "./patrimoine-vues.js";

/** -> [{ p, v, L, C, D }], la plus grosse part d'abord. La somme des parts est le total de la page. */
export function parts(s) {
  const un = E.personnes[0]?.id, de = (q) => (E.personnes.some((p) => p.id === q) ? q : un);
  return E.personnes.map((p) => { const L = s.lignes.filter((l) => !l.c.dette && de(l.a.qui) === p.id), C = s.comptes.filter((c) => de(c.personne) === p.id), D = s.dettes.filter((l) => de(l.a.qui) === p.id); return { p, L, C, D, v: somme([...L, ...C.map((c) => ({ valeur: c.solde }))], (x) => x.valeur) - somme(D, (l) => l.valeur) }; }).filter((x) => x.L.length || x.C.length || x.D.length).sort((a, b) => b.v - a.v);
}
export function aChacun(s) {
  const P = parts(s); if (P.length < 2) return ""; const T = somme(P, (x) => Math.max(0, x.v));
  return `<div class="titre-bloc" data-k="ach-t"><h2>À chacun</h2></div><div class="carte familles" data-k="ach"><div class="f-rangs">${P.map(({ p, v }) => `<button class="f-rang" data-k="ach-${h(p.id)}" data-a="a-chacun" data-v="${h(p.id)}"><span class="avatar a${p.couleur}">${p.commun ? ico("users", 18) : h((p.nom || "?")[0].toUpperCase())}</span><span>${h(p.nom || "Sans nom")}</span><b>${gros(v)}<small>${T > 0 && v > 0 ? `${Math.round((v / T) * 100)} %` : ""}</small></b>${ico("chevron-right", 18)}</button>`).join("")}</div></div>`;
}
let qui = null;
function detail() {
  const s = avoir(), x = parts(s).find((y) => y.p.id === qui); if (!x) return feuille("À chacun", `<p class="doux">Il n’y a plus rien ici.</p>`); const { rang, vaut } = rangeur(s), ids = new Set(x.L.map((l) => l.a.id)), B = lignes("biens", "tous").filter((p) => ids.has(p.id) && !vendue(p)).sort((a, b) => vaut(b) - vaut(a));
  return feuille(h(x.p.nom || "Sans nom"), `<div class="ac-total"><small>${x.D.length ? "Ses comptes et ses biens, moins ses crédits" : "Ses comptes et ses biens"}</small><b class="tres-gros" data-n="${x.v}"></b></div><div class="liste">${x.C.map(ligneCompte).join("")}${B.map((p) => rang(p, { note: s.duMois[p.id] ? "suit ton mois" : "" })).join("")}${x.D.map(ligneDette).join("")}</div><p class="aide">${ico("info", 16)} <span>Une ligne est à la mauvaise personne ? Ouvre-la, puis « Modifier », et choisis à qui elle est.</span></p>`);
}
agir({ "a-chacun": (d) => { qui = d.v; ouvrir("a-chacun", detail); } });
