// Geler un montant du DCA : un support, ou tout un portefeuille. Pour ce mois-ci seulement, ou pour ce mois et les suivants. Il se change ou se dégèle à tout moment.
import { E, M, maj, photo, moisNom } from "../etat.js";
import { somme } from "../calculs/budget.js"; import { partager } from "../calculs/repartition.js"; import { geler, laLigne, moisApres } from "../calculs/portee-dca.js"; import { dernierDca } from "../calculs/dca.js";
import { h, ico, eur, agir, montant, lire, feuille, ouvrir, fermer, dire, rendre, secouer, vibrer } from "../ui.js";
import { baseDe, gelTout, lieuDit, motGel, nomLigne, oublierTouche, sesLieux } from "./plan.js";

// ids : les lignes visées. v : le montant à geler, null s'il manque. base : ce que valait chaque ligne avant qu'on y touche.
const G = { ids: [], nom: "", v: null, base: new Map() }, lignes = () => G.ids.map((i) => laLigne(E, M()?.plan, i)).filter(Boolean), cap = (t) => t[0].toUpperCase() + t.slice(1), lu = (el) => lire(el.value, 0);
const avantDca = (L) => { const m = M(), D = dernierDca(E.mois, m.cle, m.plan.lignes, E.actifs); return D ? { cle: D.cle, de: D.de, total: somme(L, (l) => D.de.get(l.id) || 0) } : null; };
// Le montant de chaque support, quand celui du portefeuille change : ceux du mois dernier si le total est le même, sinon ses proportions.
function parts(L) {
  const D = avantDca(L); if (L.length === 1) return [[L[0].id, G.v]]; if (G.v === somme(L, (l) => l.montant)) return L.map((l) => [l.id, l.montant]); if (D?.total === G.v) return L.map((l) => [l.id, D.de.get(l.id) || 0]);
  return partager(G.v, L.map((l) => ({ id: l.id, poids: l.montant }))).map((l) => [l.id, l.montant]);
}
function laFeuille() {
  const m = M(), L = lignes(); if (!L.length) return ""; const g = gelTout(L), s = L.length > 1, verses = L.filter((l) => l.fait), tous = verses.length === L.length, D = avantDca(L), usuel = somme(L, (l) => G.base.get(l.id)?.usuel || 0), une = m.plan.rythme === "une", apres = moisNom(moisApres(m.cle));
  const choix = (v, t, d, i) => `<button class="reponse cible ${g === v ? "on" : ""}" data-k="gel-${v || "non"}" data-a="dca-geler-ok" data-o="${v}">${ico(i, 20)}<span>${t}<small>${d}</small></span></button>`;
  return feuille(g ? `« ${h(G.nom)} » est gelé` : `Geler « ${h(G.nom)} »`, `<p class="doux">${g ? `${eur(somme(L, (l) => l.montant))}, ${motGel(g)}. ` : ""}Un montant gelé ne bouge plus quand ton DCA monte ou baisse.</p>
  ${verses.length ? "" : `<div class="champ">${montant("dca-gel-montant", G.v, { gros: true, nom: "Le montant à geler" })}${s ? `<small>${D?.total && D.total === G.v ? `Chaque support reprend son montant de ${moisNom(D.cle)}.` : `Partagé entre ses ${L.filter((l) => l.montant > 0).length} supports, dans les mêmes proportions.`}</small>` : ""}</div>${D?.total && D.total !== G.v ? `<div class="puces centre"><button class="puce" data-a="dca-gel-avant" data-v="${D.total}">Comme en ${moisNom(D.cle)}, ${eur(D.total)}</button></div>` : ""}`}
  <div class="reponses dca-gel-choix">${une ? "" : choix("tous", tous ? "Les prochains mois" : "Ce mois-ci et les suivants", `${G.v ? `${eur(G.v)} tous les mois, sans rien refaire.` : "Le même montant tous les mois."} Tu pourras le changer quand tu veux.`, "lock")}
  ${tous ? "" : choix("ici", `${cap(moisNom(m.cle))} seulement`, une ? "Il ne bouge plus ce mois-ci." : usuel && usuel !== G.v ? `En ${apres}, il revient à ${eur(usuel)}.` : `En ${apres}, il suivra de nouveau ton total.`, "calendar-days")}
  ${g ? choix("", "Dégeler", "Il suit de nouveau ton total, et tu peux écrire un autre montant.", "lock-open") : ""}</div>`, { petite: true });
}
const fait = (L, quand, P) => { const r = photo(), cle = M().cle, t = somme(P, (x) => x[1]); maj(() => { for (const [i, v] of P) if (!(quand === "ici" && laLigne(E, M().plan, i)?.fait)) geler(E, cle, i, quand, v, G.base.get(i)); }); oublierTouche(); vibrer([12, 30, 20]); dire(quand ? `${eur(t)} ${quand === "tous" ? "gelés tous les mois" : `gelés en ${moisNom(cle)}`}` : `« ${G.nom} » est dégelé`, { annuler: r }); };
const viser = (L, nom) => Object.assign(G, { ids: L.map((l) => l.id), nom, v: somme(L, (l) => l.montant) || null, base: new Map(L.map((l) => [l.id, baseDe(l)])) });

agir({
  "dca-geler": (d, el) => {
    const p = M()?.plan; if (!p) return; const g = d.pf && sesLieux(p).find((x) => x.cle === d.v), l = !d.pf && laLigne(E, p, d.v), D = g && avantDca(g.lignes), L = g ? g.lignes.filter((x) => x.montant > 0 || D?.de.get(x.id) > 0) : l ? [l] : []; if (!L.length) return secouer(el); // un support à 0 € ce mois-ci, mais versé le mois dernier, revient avec « comme le mois dernier »
    viser(L, g ? lieuDit(g) : nomLigne(l) || "Ce support"); ouvrir("dca-gel", laFeuille, { petite: true });
  },
  "dca-gel-montant": (d, el) => { const v = lu(el); if (Number.isNaN(v)) return; G.v = v > 0 ? v : null; rendre(); }, "dca-gel-avant": (d) => { G.v = +d.v; vibrer(6); rendre(); },
  "dca-geler-ok": (d, el) => { const L = lignes(); if (!L.length) return; if (d.o && !(G.v > 0)) { secouer(el); return dire("Écris d’abord le montant à geler.", { ton: "non" }); } fermer("dca-gel"); fait(L, d.o, d.o && !L.some((l) => l.fait) ? parts(L) : L.map((l) => [l.id, l.fait ? l.habituel ?? l.montant : l.montant])); },
  // Sous un montant qu'on vient d'écrire : la durée est déjà choisie.
  "dca-geler-vite": (d) => { const l = laLigne(E, M()?.plan, d.v); if (!l || !(l.montant > 0)) return; viser([l], nomLigne(l) || "Ce support"); fait([l], Number.isFinite(l.habituel) || l.seul ? "ici" : "tous", [[l.id, l.montant]]); },
});
