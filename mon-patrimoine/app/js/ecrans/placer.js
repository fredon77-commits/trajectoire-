import { E, auChangement } from "../etat.js";
import { PLACEMENTS, VERIFIE } from "../contenu/taux.js";
import { gainPlafonne } from "../calculs/simulations.js";
import { h, ico, eur, euros, agir, aller, bouton, montant, lire, rendre, segments, feuille, ouvrir, mention, pastille, pct, dateCourte } from "../ui.js";
import { parle } from "../pepite.js";

// Le guide des placements : ce qui existe, comment ça marche, et un exemple chiffré. Il ne part jamais des chiffres de la personne et ne lui dit pas où mettre son argent.
const ICONES = { "livret-a": "piggy-bank", ldds: "leaf", lep: "heart", "livret-jeune": "graduation-cap", cel: "house-plus", pel: "house-plus", "fonds-euros": "umbrella", "pea-monde": "globe", "cto-monde": "chart-line", per: "palmtree", scpi: "building-2", or: "gem", crowdfunding: "hand-coins", crypto: "bitcoin" };
const EXEMPLE = 100000; // 1 000 €, un exemple : jamais l'épargne du mois
const S = { montant: null, rythme: "une", famille: "tout" };
const neuf = () => Object.assign(S, { montant: null, rythme: "une", famille: "tout" });
auChangement(neuf);
const base = () => S.montant ?? (S.rythme === "mois" ? EXEMPLE / 10 : EXEMPLE);
// Trois familles, selon le placement lui-même, jamais selon la personne.
const FAMILLES = { tout: () => true, livrets: (p) => p.dispo === "immediate" && p.risque === 1, calmes: (p) => p.risque <= 2 && p.dispo !== "immediate", bougent: (p) => p.risque >= 3 };
const DISPO = { immediate: "Disponible tout de suite", jours: "Quelques jours pour le récupérer", annees: "Bloqué ou lent à récupérer" };
export const risque = (n) => `<span class="risque" role="img" aria-label="Risque ${n} sur 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on r" + n : ""}"></i>`).join("")}</span>`;
export const placement = (id) => PLACEMENTS.find((p) => p.id === id);

// Ce qu'un placement ajoute, en euros, au bout de n années.
const gain = (p, c, n) => {
  const un = (t) => gainPlafonne({ versement: c / 100, mensuel: S.rythme === "mois", taux: t, annees: n, plafond: p.plafond });
  if (p.taux !== null) return [un(p.taux)];
  return p.fourchette ? p.fourchette.map(un) : null;
};
// Sur un an ou cinq, un placement qui bouge peut aussi finir plus bas : une fourchette de gains serait trompeuse.
const gainTexte = (p, c, n) => {
  if (n <= 5 && p.risque >= 3 && p.fourchette) return "Gain ou perte possible";
  const g = gain(p, c, n); if (!g) return "Impossible à prévoir";
  return E.reglages.discret ? eur(0) : g.length === 1 ? `+${euros(g[0])}` : `${g[0] < 0.5 ? "0\u00a0€" : `+${euros(g[0])}`} à +${euros(g[1])}`;
};
const gainVu = (p, c, n) => { const t = gainTexte(p, c, n); return `<b class="${/^[+0•]/.test(t) ? "" : "flou"}">${t}</b>`; };

export function placer() {
  const c = base(), P = PLACEMENTS.filter(FAMILLES[S.famille]), L = S.famille === "tout" && !S.tout ? P.slice(0, 3) : P;
  return `<section class="page-placer"><h1>Les placements, en clair</h1>
  ${parle("Voici ce qui existe, et comment ça marche. Je t’explique, et c’est toi qui choisis.")}
  <div class="carte"><div class="centre">${montant("placer-montant", c, { gros: true, nom: "Montant de l’exemple" })}</div>${segments("placer-rythme", [["une", "Une seule fois"], ["mois", "Chaque mois"]], S.rythme, { nom: "Rythme" })}<p class="aide centre">Un montant d’exemple, pour comparer. Change-le si tu veux.</p></div>
  ${segments("placer-famille", [["tout", "Tout"], ["livrets", "Livrets"], ["calmes", "Calmes"], ["bougent", "Risqués"]], S.famille, { nom: "Famille de placements" })}
  <div class="liste-cartes">${L.map((p) => `<button class="carte place" data-k="${p.id}" data-a="placement" data-v="${p.id}">${pastille(ICONES[p.id] || "coins", p.risque === 1 ? 3 : p.risque < 4 ? 4 : 8, 46)}<span class="pl-c"><b>${h(p.nom)}</b><small>${h(p.phrase)}</small><span class="pl-g">${(p.taux === null && !p.fourchette) || (p.risque >= 3 && p.fourchette) ? `<span><small>En 5 ans</small>${gainVu(p, c, 5)}</span>` : `<span><small>En 1 an</small>${gainVu(p, c, 1)}</span><span><small>En 5 ans</small>${gainVu(p, c, 5)}</span>`}<span><small>Risque</small>${risque(p.risque)}</span></span></span></button>`).join("")}</div>${L.length < P.length ? bouton(`Voir les ${P.length - L.length} autres`, "placer-tout", { cl: "creux", icone: "chevron-down" }) : ""}
  <p class="mention">${ico("info", 16)}<span>Taux relevés le ${dateCourte(VERIFIE)} et supposés constants, avant impôt. Une fourchette est une hypothèse, pas une promesse. Cette page est la même pour tout le monde : elle ne tient pas compte de ta situation, et ce n’est pas un conseil personnalisé.</span></p></section>`;
}

function fiche(id) {
  const p = placement(id), c = base();
  const l = (i, t, x) => (x ? `<div class="fiche-l">${ico(i, 20)}<div><b>${t}</b><p>${h(x)}</p></div></div>` : "");
  return feuille(h(p.nom), `<p class="doux">${h(p.phrase)}</p><div class="trio"><div><small>Rendement</small><b>${p.taux !== null ? pct(p.taux, { d: 2 }) : p.fourchette ? `${p.fourchette[0]} à ${pct(p.fourchette[1])}` : "Variable"}</b></div><div><small>Plafond</small><b>${p.plafond ? euros(p.plafond, { clair: true }) : "Aucun"}</b></div><div><small>Risque</small>${risque(p.risque)}</div></div>
  <div class="carte bleu-clair"><small>Avec ${eur(c)} ${S.rythme === "mois" ? "par mois" : "une fois"}</small><p>En 1 an : <b>${gainTexte(p, c, 1)}</b><br>En 5 ans : <b>${gainTexte(p, c, 5)}</b><br>En 10 ans : <b>${gainTexte(p, c, 10)}</b>${p.risque >= 3 && p.fourchette ? ", si tout se passe comme dans l’hypothèse. Une perte reste possible, même après 10 ans." : ""}</p>${p.plafond && (c / 100) * (S.rythme === "mois" ? 120 : 1) > p.plafond ? `<p>Le plafond de ${euros(p.plafond, { clair: true })} serait atteint avant : j’arrête de compter tes versements à ce moment-là.</p>` : ""}</div>
  ${l("clock", "Récupérer ton argent", DISPO[p.dispo])}${l("landmark", "Impôt", p.impot)}${l("badge-check", "Conditions", p.conditions)}${l("map-pin", "Où l’ouvrir", p.ou)}
  <p class="source">Source : <a href="${h(p.source)}" target="_blank" rel="noopener">${h(new URL(p.source).hostname.replace("www.", ""))}</a>, vérifié le ${dateCourte(p.verifie)}</p>${p.risque === 1 && p.dispo === "immediate" ? mention("Repères pédagogiques, pas un conseil personnalisé. Le montant versé ne baisse pas. Le taux, lui, peut changer.") : mention()}`);
}
agir({
  "vers-placer": () => { neuf(); aller("placer", {}, { racine: true }); }, 
  "placer-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (v !== null && !Number.isNaN(v)) { S.montant = Math.abs(v); rendre(); } },
  "placer-rythme": (d) => { S.rythme = d.o; rendre(); }, "placer-famille": (d) => { S.famille = d.o; rendre(); }, "placer-tout": () => { S.tout = true; rendre(); },
  placement: (d) => ouvrir("placement", () => fiche(d.v)),
});
