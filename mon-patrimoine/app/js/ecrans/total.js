// Le total de la personne, expliqué : ce qui l'a fait bouger. Des photos gardées sur le site, jamais une estimation. Date par date : ecrans/historique.js.
import { E, avoir, auj, moisNom, histoire } from "../etat.js";
import { bouge, versementsDca } from "../calculs/total.js";
import { somme } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, feuille, ouvrir, vibrer } from "../ui.js";
import { choisie, PERIODES, quandPeriode, enLettres } from "./periodes.js";
import { totalDepuis } from "../calculs/performance.js";
import "./graphes.js";
import { serre, tuile } from "./mes-chiffres.js";

const rond = (v, o = {}) => eur(v, { rond: Math.abs(v) >= 100000, ...o }), signe = (v) => rond(v, { signe: true }), net = (v) => eur(v, { signe: true, rond: true }), cap = (t) => t[0].toUpperCase() + t.slice(1);
const periodeVue = (s) => { const P = PERIODES.map((p) => p[0]).filter((c) => totalDepuis(histoire(s), s, c)); return P.length ? choisie(P) : null; };

/** Sous la courbe du total : deux portes, chacune seulement quand il y a de quoi répondre. */
export const portesTotal = (t) => { const a = t?.g ? `<button data-a="tt-bouge">${ico("diff", 18)}D’où ça vient ?</button>` : "", b = histoire().length ? `<button data-a="hi-ouvrir" data-v="tout">${ico("clock", 18)}Historique</button>` : ""; return a || b ? `<div class="tt-portes" data-k="tt-portes">${a}${b}</div>` : ""; };

// --- d'où ça vient ? ------------------------------------------------------------------------------------------------
const MOTS = {
  gagne: (v, x) => [v > 0 ? "trending-up" : "trending-down", `${x.biens ? "Tes biens et placements" : "Tes placements"} ont ${v > 0 ? "pris" : "perdu"} de la valeur`, "Sans compter ce que tu y mets"],
  revenus: () => ["hand-coins", "Dividendes, loyers et intérêts", "Ce que ton argent t’a versé"],
  verse: (v) => (v > 0 ? ["arrow-right", "Mis sur tes livrets et placements", "Tes versements et tes achats, moins tes retraits"] : ["arrow-left", "Repris sur tes livrets et placements", "Tes retraits et tes ventes, moins tes versements"]),
  comptes: (v, x) => ["wallet", "Tes comptes courants", `Ce qui est entré, moins ce qui est sorti${x.recu ? ", dividendes à part" : ""}`],
  credits: (v) => (v > 0 ? ["landmark", "Crédits remboursés", "Tu dois moins qu’au départ"] : ["landmark", "Crédits en plus", "Un nouveau crédit, ou noté depuis"]),
  reste: () => ["pen-line", "Ajouté, retiré ou corrigé sur le site", "Ni un gain ni une perte"],
};
// Ce qui a changé sur le site sans changer ce que la personne possède : compté pareil au départ et aujourd'hui.
const noms = (L) => L.map((x) => `« ${h(x.nom)} »`).join(L.length > 2 ? ", " : " et ");
function horsTotal({ plus, neuves: N, comptes: C, apart: A }) {
  const neufs = [...N, ...C], T = [neufs.length && (neufs.length > 3 ? `${neufs.length} lignes n’étaient pas encore notées ce jour-là` : `${noms(neufs)} ${neufs.length > 1 ? "n’étaient pas encore notés" : "n’était pas encore noté"} ce jour-là`), A.length && `${noms(A)} ${A.length > 1 ? "sont maintenant" : "est maintenant"} à part`].filter(Boolean);
  if (!T.length && Math.abs(plus) < 10000) return ""; return `<p class="aide" data-k="tt-hors">${ico("info", 16)} <span>${T.length ? `${T.join(", et ")}.` : "Des montants ont été corrigés sur le site depuis."} J’en tiens compte dès le départ : ce n’est ni un gain ni une perte.</span></p>`;
}
function feuilleBouge() {
  const s = avoir(), c = periodeVue(s), b = c && bouge(E, s, c, { H: histoire(s) }); if (!b?.L.length) return feuille("D’où ça vient ?", `<p class="doux">Ton total n’a pas bougé sur cette période.</p>${b ? horsTotal(b.hors) : ""}`);
  const max = Math.max(...b.L.map((x) => Math.abs(x.v))), quand = b.complet ? quandPeriode(c) : `depuis le ${enLettres(b.depuis)}`, a = (k) => b.L.some((x) => x.cle === k);
  return feuille("D’où ça vient ?", `<p class="tt-total">Ton total : <b>${signe(b.total)}</b> ${quand}</p>
  <div class="tt-lignes">${b.L.map((x) => { const [i, nom, dit] = MOTS[x.cle](x.v, x), l = ((Math.abs(x.v) / max) * 50).toFixed(1); return `<div class="tt-l" data-k="tt-${x.cle}${x.nom ? `-${h(x.nom)}` : ""}">${ico(i, 20)}<span><b>${nom}</b><small>${dit}</small></span><strong class="${x.cle === "gagne" ? (x.v > 0 ? "plus" : "moins") : ""}">${signe(x.v)}</strong><i class="tt-b ${x.v > 0 ? "" : "bas"}" aria-hidden="true"><u style="width:${l}%"></u></i></div>`; }).join("")}</div>
  <p class="tt-somme"><span>En tout</span><b>${signe(b.total)}</b></p>
  ${horsTotal(b.hors)}${a("verse") && a("comptes") ? `<p class="aide">${ico("info", 16)} <span>Un versement sort de tes comptes et entre dans tes placements : à lui seul, il ne change pas ton total.</span></p>` : ""}${b.manquent && a("reste") ? `<p class="aide">${ico("info", 16)} <span>${b.manquent > 1 ? `Je ne connais pas la valeur de ${b.manquent} lignes ce jour-là : elles sont` : "Je ne connais pas la valeur d’une ligne ce jour-là : elle est"} dans la dernière ligne.</span></p>` : ""}`, { pied: bouton("Voir l’historique", "hi-ouvrir", { cl: "creux", icone: "clock", d: { v: "tout" } }) });
}

// --- le DCA, mois par mois ----------------------------------------------------------------------------------------------
/** Sous « Mon DCA » : ce qui a été versé chaque mois. Verser moins est un choix : rien ne le commente. */
export function versesDca() {
  const T = versementsDca(E.mois, auj()); if (T.length < 2 || !T.some((x) => x.fait)) return ""; const ici = auj().slice(0, 7), max = Math.max(...T.map((x) => Math.max(x.fait, x.prevu)), 1), Z = serre(T.map((x) => ({ ...x, v: x.fait })), Math.max(...T.map((x) => x.fait))), finis = T.filter((x) => x.cle < ici), an = T.filter((x) => x.cle.slice(0, 4) === ici.slice(0, 4)), H = (v) => ((Math.max(0, v) / max) * 100).toFixed(1), x = T.at(-1);
  return `<section data-k="tt-dca"><div class="titre-bloc"><h2>Tes versements, mois par mois</h2></div><div class="carte mc-carte"><div class="mc-barres seul${Z.cl}" style="--n:${T.length}" role="img" aria-label="${T.map((y) => `${moisNom(y.cle)} : ${rond(y.fait)}`).join(", ")}">${T.map((y, i) => `<div class="${y.cle === ici ? "on" : ""}"><b>${Z.mot(y.fait, i)}</b><span>${y.prevu > y.fait ? `<i class="repris" style="height:${H(y.prevu - y.fait)}%"></i>` : ""}${y.fait ? `<i class="cote" style="height:${H(y.fait)}%"></i>` : ""}</span><small>${Z.nom(y.cle)}</small></div>`).join("")}</div>
  <div class="mc-tuiles">${finis.length ? tuile("repeat", "En moyenne", eur(Math.round(somme(finis, (y) => y.fait) / finis.length), { rond: true }), "par mois fini") : ""}${tuile("calendar-days", "Depuis janvier", rond(somme(an, (y) => y.fait)), "coché dans ton DCA")}</div>${x.prevu ? `<p class="mc-dit">${cap(moisNom(x.cle))} : ${rond(x.fait)} versés sur ${rond(x.prevu)} prévus.</p>` : ""}${T.some((y) => y.prevu > y.fait) ? `<small class="mc-note">En rayé : prévu, pas coché.</small>` : ""}</div></section>`;
}

agir({ "tt-bouge": () => { vibrer(6); ouvrir("tt-bouge", feuilleBouge); } });
