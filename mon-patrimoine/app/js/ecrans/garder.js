// « Combien garder ? » : à son compte, une part de ce que les clients paient n'est pas à soi. L'Urssaf, l'impôt, et ce qu'il reste vraiment. Rien n'est enregistré, sauf l'activité choisie.
import { E, maj, auj, parcours } from "../etat.js"; import { monActivite } from "../calculs/revenus-impot.js";
import { METIERS, URSSAF_MICRO as U, TVA_MICRO, revenuDe } from "../contenu/fiscalite.js";
import { h, ico, eur, pct, agir, faire, champ, feuille, lire, montant, ouvrir, rendre, segments, vibrer } from "../ui.js";

const G = { m: "services", libre: null, v: null, t: null }, TRANCHES = () => revenuDe(U.annee).tranches.map(([, x]) => x);
/** Sur v centimes encaissés : { urssaf, impot, reste }. impot null : on ne sait pas encore le compter. tranche en %, libere : l'impôt part avec les cotisations. */
export function partager(v, metier, { libere = null, tranche = null } = {}) {
  const M = METIERS[metier], urssaf = Math.round((v * U[metier]) / 100), impot = libere ? Math.round((v * M.libere) / 100) : libere === false && tranche !== null ? Math.round((v * (1 - M.abattement / 100) * tranche) / 100) : null; return { urssaf, impot, reste: v - urssaf - (impot || 0) };
}
const limite = (x) => eur(x * 100, { rond: true });
/** Au-dessus des seuils, la TVA arrive : on le dit avec le montant tapé. an : l'année du montant, quand on la connaît. */
export function tvaDit(v, metier, an = 0) {
  const [bas, haut] = TVA_MICRO[metier] || TVA_MICRO.services, x = (v || 0) / 100; if (x <= bas) return ""; const si = an ? "" : "Si c’est ton total de l’année, tu";
  return `<p class="op-dit" data-k="tva">${ico("triangle-alert", 18)}<span>${si || "Tu"} dépasses ${limite(x > haut ? haut : bas)}, la limite sans TVA. ${x > haut ? "Tu la factures dès le jour où tu l’as dépassée" : `Tu la factures à partir du 1er janvier ${an ? an + 1 : "suivant"}`}. <a href="${TVA_MICRO.source}" target="_blank" rel="noopener">La règle officielle</a></span></p>`;
}
const ligne = (k, nom, dit, v) => `<div class="gd-l" data-k="gd-${k}"><span><b>${nom}</b><small>${dit}</small></span><strong>${v}</strong></div>`;
function vue() {
  const an = +auj().slice(0, 4), A = monActivite(E, an), libre = G.libre ?? A?.libere ?? null, sue = A?.metier === G.m && !A.libere && A.tranche !== null, t = G.t ?? (sue ? A.tranche : null), M = METIERS[G.m], v = G.v || 0, x = partager(v, G.m, { libere: libre, tranche: t }), [bas, haut] = TVA_MICRO[G.m], puce = (on, a, o, t) => `<button class="puce ${on ? "on" : ""}" aria-pressed="${!!on}" data-a="${a}" data-o="${o}">${t}</button>`;
  return feuille("Combien garder ?", `<p class="doux">En micro-entreprise, une part de ce que tes clients te paient est déjà due. Mets-la à part dès que l’argent arrive.</p>
  <div class="champ"><span class="et">Ton activité</span>${segments("gd-metier", Object.entries(METIERS).map(([k, m]) => [k, m.nom]), G.m, { nom: "Ton activité" })}<p class="doux">${M.dit}.</p></div>
  ${champ("Encaissé, avant de rien retirer", montant("gd-montant", G.v, { gros: true, focus: !G.v, nom: "Encaissé" }))}${A?.metier === G.m && G.v !== A.ca ? `<button class="lien" data-a="gd-annee" data-v="${A.ca}">Toute mon année ${an} : ${eur(A.ca, { rond: true })}</button>` : ""}
  <div class="champ"><span class="et">Ton impôt part avec tes cotisations ?</span><div class="puces">${puce(libre === true, "gd-libre", "1", "Oui, versement libératoire")}${puce(libre === false, "gd-libre", "0", "Non, ou je ne sais pas")}</div></div>
  ${libre === false ? `<div class="champ"><span class="et">Ta tranche d’impôt</span><div class="puces">${TRANCHES().map((y) => puce(t === y, "gd-tranche", y, pct(y))).join("")}</div>${sue && t === A.tranche ? `<p class="doux">Estimée dans « Mes impôts », avec ce que tu y as noté.</p>` : ""}</div>` : ""}
  ${v > 0 ? `<div class="carte gd">${ligne("urssaf", "Pour l’Urssaf", `${pct(U[G.m], { d: 1 })} de cotisations`, eur(x.urssaf))}${ligne("impot", "Pour l’impôt", libre ? `${pct(M.libere, { d: 1 })}, payé avec l’Urssaf` : x.impot === null ? (libre === null ? "Réponds juste au-dessus" : "Choisis ta tranche") : `À peu près : ${pct(t)} de ${eur(Math.round(v * (1 - M.abattement / 100)))}`, x.impot === null ? "?" : eur(x.impot))}${ligne("reste", "Il te reste", x.impot === null ? "Avant l’impôt" : "Avant tes frais", eur(x.reste))}</div>${tvaDit(v, G.m)}${!A && libre !== null && parcours() === "patrimoine" ? `<button class="lien" data-a="gd-noter">${ico("landmark", 18)} C’est toute mon année ${an} : le noter dans « Mes impôts »</button>` : ""}` : ""}
  <details class="det"><summary><span>La TVA, jusqu’où je n’en facture pas ?</span></summary><p class="aide">Tant que tu encaisses ${eur(bas * 100, { rond: true })} au plus dans l’année, tu restes sans TVA. Entre ${eur(bas * 100, { rond: true })} et ${eur(haut * 100, { rond: true })}, elle arrive au 1er janvier suivant. Au-dessus, tout de suite. La première année, ces limites se comptent au prorata. <a href="${TVA_MICRO.source}" target="_blank" rel="noopener">La règle officielle</a></p></details>
  <p class="aide">${ico("info", 16)} <span>Estimation avec les taux ${U.annee}. Une petite contribution à la formation s’ajoute. Avec l’Acre, tu paies moins au début.${G.m === "liberal" ? ` À la Cipav, c’est ${pct(U.cipav, { d: 1 })}.` : ""} <a href="${U.source}" target="_blank" rel="noopener">Les taux officiels</a></span></p>`);
}
agir({
  garder: (d) => { Object.assign(G, { m: METIERS[d.m] ? d.m : METIERS[E.vus.garder] ? E.vus.garder : monActivite(E, +auj().slice(0, 4))?.metier || "services", libre: d.l === "1" ? true : d.l === "0" ? false : null, t: d.t !== undefined && d.t !== "" ? +d.t : null, v: null }); ouvrir("garder", vue); },
  "gd-metier": (d) => { G.m = d.o; vibrer(6); maj((e) => { e.vus.garder = d.o; }); }, "gd-libre": (d) => { G.libre = d.o === "1"; vibrer(6); rendre(); }, "gd-tranche": (d) => { G.t = +d.o; vibrer(6); rendre(); },
  "gd-annee": (d) => { G.v = +d.v; vibrer(6); rendre(); }, "gd-noter": () => { faire("im-an", { v: auj().slice(0, 4) }); faire("im-rev", { v: "", o: "compte", ca: G.v, m: G.m, l: G.libre ? "libere" : "micro" }); },
  "gd-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (!faux) { G.v = v; rendre(); } },
});
/** Le lien vers la feuille. m : l'activité, l : "1" quand l'impôt part avec les cotisations, t : la tranche, s'il y a lieu. */
export const lienGarder = ({ m = "", l = "", t = "" } = {}) => `<button class="lien" data-a="garder" data-m="${h(m)}" data-l="${l}" data-t="${t ?? ""}">${ico("landmark", 18)} Combien garder pour l’Urssaf et l’impôt ?</button>`;
