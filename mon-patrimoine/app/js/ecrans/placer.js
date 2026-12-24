import { E, B, M, auChangement } from "../etat.js";
import { PLACEMENTS, VERIFIE } from "../contenu/taux.js";
import { gainPlafonne } from "../calculs/simulations.js";
import { h, ico, eur, euros, agir, aller, montant, lire, rendre, segments, feuille, ouvrir, mention, pastille, pct, dateCourte } from "../ui.js";
import { parle } from "../pepite.js";

// Le guide du parcours 2 : où mettre l'argent, et combien ça peut rapporter. Rien de plus.
const ICONES = { "livret-a": "piggy-bank", ldds: "leaf", lep: "heart", "livret-jeune": "graduation-cap", cel: "house-plus", pel: "house-plus", "fonds-euros": "umbrella", "pea-monde": "globe", "cto-monde": "chart-line", per: "palmtree", scpi: "building-2", or: "gem", crowdfunding: "hand-coins", crypto: "bitcoin" };
const S = { montant: null, rythme: "une", quand: "vite" };
const neuf = () => Object.assign(S, { montant: null, rythme: "une" });
auChangement(neuf);
// Tant que rien n'est tapé, on part de son propre mois : ce qui reste à mettre de côté, ou ce que le mois dégage à chaque fois.
const conseil = () => (M()?.genere ? (S.rythme === "mois" ? B().parMois : B().resteAPlacer) : 0);
const base = () => S.montant ?? (conseil() || 10000);
const pourquoi = () => {
  const c = conseil(), b = M()?.genere && B(), ex = `Voici un exemple avec ${eur(10000, { clair: true })}.`;
  if (S.montant !== null) return c && c !== S.montant ? `<button class="lien" data-a="placer-conseil">Revenir à ${eur(c)}</button>` : "";
  if (c) return `<p class="aide centre">${b.gel && S.rythme === "une" ? "C’est ton épargne gelée ce mois-ci." : S.rythme === "mois" ? "C’est ce que ton mois dégage, selon tes chiffres." : "C’est ton épargne conseillée ce mois-ci."}</p>`;
  return `<p class="aide">${ico("info", 16)} ${!b ? "Génère ton mois pour connaître ton montant." : S.rythme === "mois" ? "Pour l’instant, ton mois ne dégage rien en plus." : b.dejaPlace ? "Tu as déjà mis de côté tout ce qui était prévu, bravo." : b.finApres < 0 ? "Ce mois-ci, il n’y a rien à placer : on remet d’abord le mois à l’équilibre." : "Ce mois-ci, il n’y a rien à placer : ton matelas passe d’abord."} ${ex}</p>`;
};
const DISPO = { immediate: "Disponible tout de suite", jours: "Quelques jours pour le récupérer", annees: "Bloqué ou lent à récupérer" };
export const risque = (n) => `<span class="risque" role="img" aria-label="Risque ${n} sur 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on r" + n : ""}"></i>`).join("")}</span>`;
export const placement = (id) => PLACEMENTS.find((p) => p.id === id);

// Ce qu'un placement ajoute, en euros, au bout de n années.
const gain = (p, c, n) => {
  const un = (t) => gainPlafonne({ versement: c / 100, mensuel: S.rythme === "mois", taux: t, annees: n, plafond: p.plafond });
  if (p.taux !== null) return [un(p.taux)];
  return p.fourchette ? p.fourchette.map(un) : null;
};
// Sur un an, un placement qui bouge peut aussi finir plus bas : une fourchette de gains serait trompeuse.
const gainTexte = (p, c, n) => {
  if (n === 1 && p.risque >= 3 && p.fourchette) return "Gain ou perte possible";
  const g = gain(p, c, n); if (!g) return "Impossible à prévoir";
  return E.reglages.discret ? eur(0) : g.length === 1 ? `+${euros(g[0])}` : `${g[0] < 0.5 ? "0\u00a0€" : `+${euros(g[0])}`} à +${euros(g[1])}`;
};
const gainVu = (p, c, n) => { const t = gainTexte(p, c, n); return `<b class="${/^[+0•]/.test(t) ? "" : "flou"}">${t}</b>`; };

export function placer() {
  const c = base(), quand = S.quand;
  const L = PLACEMENTS.filter((p) => quand === "tout" || (quand === "vite" ? p.dispo === "immediate" && p.risque === 1 && p.id !== "livret-jeune" : quand === "moyen" ? p.risque <= 2 && p.dispo !== "immediate" : p.risque >= 3 || p.id === "fonds-euros"));
  return `<section class="page-placer"><h1>Où placer cet argent ?</h1>
  ${parle("Règle simple : d’abord un livret, jusqu’à 3 à 6 mois de dépenses. Ensuite seulement, on regarde plus loin.")}
  <div class="carte"><div class="centre">${montant("placer-montant", c, { gros: true, nom: "Montant à placer" })}</div>${segments("placer-rythme", [["une", "Une seule fois"], ["mois", "Chaque mois"]], S.rythme, { nom: "Rythme" })}${pourquoi()}</div>
  <h3>Tu en auras besoin quand ?</h3>${segments("placer-quand", [["vite", "N’importe quand"], ["moyen", "2 à 5 ans"], ["long", "Plus tard"], ["tout", "Tout voir"]], quand, { nom: "Horizon" })}
  <div class="liste-cartes">${L.map((p) => `<button class="carte place" data-k="${p.id}" data-a="placement" data-v="${p.id}">${pastille(ICONES[p.id] || "coins", p.risque === 1 ? 3 : p.risque < 4 ? 4 : 8, 46)}<span class="pl-c"><b>${h(p.nom)}</b><small>${h(p.phrase)}</small><span class="pl-g">${p.taux === null && !p.fourchette ? `<span><small>Gain</small>${gainVu(p, c, 5)}</span>` : `<span><small>En 1 an</small>${gainVu(p, c, 1)}</span><span><small>En 5 ans</small>${gainVu(p, c, 5)}</span>`}<span><small>Risque</small>${risque(p.risque)}</span></span></span></button>`).join("")}</div>
  <p class="mention">${ico("info", 16)}<span>Taux relevés le ${dateCourte(VERIFIE)} et supposés constants, avant impôt. Une fourchette est une hypothèse, pas une promesse. Ce sont des repères, pas un conseil personnalisé.</span></p></section>`;
}

function fiche(id) {
  const p = placement(id), c = base();
  const l = (i, t, x) => (x ? `<div class="fiche-l">${ico(i, 20)}<div><b>${t}</b><p>${h(x)}</p></div></div>` : "");
  return feuille(h(p.nom), `<p class="doux">${h(p.phrase)}</p><div class="trio"><div><small>Rendement</small><b>${p.taux !== null ? pct(p.taux, { d: 2 }) : p.fourchette ? `${p.fourchette[0]} à ${pct(p.fourchette[1])}` : "Variable"}</b></div><div><small>Plafond</small><b>${p.plafond ? euros(p.plafond, { clair: true }) : "Aucun"}</b></div><div><small>Risque</small>${risque(p.risque)}</div></div>
  <div class="carte bleu-clair"><small>Avec ${eur(c)} ${S.rythme === "mois" ? "par mois" : "une fois"}</small><p>En 1 an : <b>${gainTexte(p, c, 1)}</b><br>En 5 ans : <b>${gainTexte(p, c, 5)}</b><br>En 10 ans : <b>${gainTexte(p, c, 10)}</b></p>${p.plafond && (c / 100) * (S.rythme === "mois" ? 120 : 1) > p.plafond ? `<p>Le plafond de ${euros(p.plafond, { clair: true })} serait atteint avant : j’arrête de compter tes versements à ce moment-là.</p>` : ""}</div>
  ${l("clock", "Récupérer ton argent", DISPO[p.dispo])}${l("landmark", "Impôt", p.impot)}${l("badge-check", "Conditions", p.conditions)}${l("map-pin", "Où l’ouvrir", p.ou)}
  <p class="source">Source : <a href="${h(p.source)}" target="_blank" rel="noopener">${h(new URL(p.source).hostname.replace("www.", ""))}</a>, vérifié le ${dateCourte(p.verifie)}</p>${mention()}`);
}
agir({
  "vers-placer": () => { neuf(); aller("placer", {}, { racine: true }); }, "placer-conseil": () => { S.montant = null; rendre(); },
  "placer-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (v !== null && !Number.isNaN(v)) { S.montant = Math.abs(v); rendre(); } },
  "placer-rythme": (d) => { S.rythme = d.o; rendre(); }, "placer-quand": (d) => { S.quand = d.o; rendre(); },
  placement: (d) => ouvrir("placement", () => fiche(d.v)),
});
