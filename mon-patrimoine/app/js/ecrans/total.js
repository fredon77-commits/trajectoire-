// Le total de la personne, expliqué : ce qui l'a fait bouger, et ses fins de mois. Des photos gardées sur le site, jamais une estimation.
import { E, avoir, auj, moisNom } from "../etat.js";
import { bouge, finsDeMois, reperes, versementsDca } from "../calculs/total.js";
import { somme } from "../calculs/budget.js";
import { h, ico, eur, agir, aller, bouton, feuille, ouvrir, rendre, vibrer, pluriel, dateCourte } from "../ui.js";
import { choisie, PERIODES, quandPeriode, enLettres } from "./periodes.js";
import { totalDepuis } from "../calculs/performance.js";
import "./graphes.js";
import { serre, tuile } from "./mes-chiffres.js";

const S = { tout: false }, rond = (v, o = {}) => eur(v, { rond: Math.abs(v) >= 100000, ...o }), signe = (v) => rond(v, { signe: true }), net = (v) => eur(v, { signe: true, rond: true }), cap = (t) => t[0].toUpperCase() + t.slice(1);
const periodeVue = (s) => { const P = PERIODES.map((p) => p[0]).filter((c) => totalDepuis(E.histo, s, c)); return P.length ? choisie(P) : null; };
const fins = () => finsDeMois(E.histo, avoir(), auj());

/** Sous la courbe du total : deux portes, chacune seulement quand il y a de quoi répondre. */
export const portesTotal = (t) => { const a = t?.g ? `<button data-a="tt-bouge">${ico("diff", 18)}D’où ça vient ?</button>` : "", b = fins().length > 1 ? `<button data-a="tt-mois">${ico("calendar-days", 18)}Mois par mois</button>` : ""; return a || b ? `<div class="tt-portes" data-k="tt-portes">${a}${b}</div>` : ""; };

// --- d'où ça vient ? ------------------------------------------------------------------------------------------------
const MOTS = {
  gagne: (v, x) => [v > 0 ? "trending-up" : "trending-down", `${x.biens ? "Tes biens et placements" : "Tes placements"} ont ${v > 0 ? "pris" : "perdu"} de la valeur`, "Sans compter ce que tu y mets"],
  revenus: () => ["hand-coins", "Dividendes, loyers et intérêts", "Ce que ton argent t’a versé"],
  verse: (v) => (v > 0 ? ["arrow-right", "Mis sur tes livrets et placements", "Tes versements et tes achats, moins tes retraits"] : ["arrow-left", "Repris sur tes livrets et placements", "Tes retraits et tes ventes, moins tes versements"]),
  comptes: (v, x) => ["wallet", "Tes comptes courants", `Ce qui est entré, moins ce qui est sorti${x.recu ? ", dividendes à part" : ""}`],
  neuve: (v, x) => ["plus", x.n ? `${x.n} lignes ajoutées depuis` : `${h(x.nom)}, ${x.compte ? "compte ajouté" : "ligne ajoutée"} depuis`, x.compte ? "Il n’était pas encore sur le site" : "Elle n’était pas encore sur le site"].map((t, i) => (i === 2 && x.n ? "Elles n’étaient pas encore sur le site" : t)),
  apart: (v, x) => ["wallet", `${h(x.nom)}, mis à part depuis`, "Son argent n’est plus compté ici"],
  credits: (v) => (v > 0 ? ["landmark", "Crédits remboursés", "Tu dois moins qu’au départ"] : ["landmark", "Crédits en plus", "Un nouveau crédit, ou noté depuis"]),
  reste: () => ["pen-line", "Ajouté, retiré ou corrigé sur le site", "Ni un gain ni une perte"],
};
function feuilleBouge() {
  const s = avoir(), c = periodeVue(s), b = c && bouge(E, s, c); if (!b) return feuille("D’où ça vient ?", `<p class="doux">Ton total n’a pas bougé sur cette période.</p>`);
  const max = Math.max(...b.L.map((x) => Math.abs(x.v))), quand = b.complet ? quandPeriode(c) : `depuis le ${enLettres(b.depuis)}`, a = (k) => b.L.some((x) => x.cle === k);
  return feuille("D’où ça vient ?", `<p class="tt-total">Ton total : <b>${signe(b.total)}</b> ${quand}</p>
  <div class="tt-lignes">${b.L.map((x) => { const [i, nom, dit] = MOTS[x.cle](x.v, x), l = ((Math.abs(x.v) / max) * 50).toFixed(1); return `<div class="tt-l" data-k="tt-${x.cle}${x.nom ? `-${h(x.nom)}` : ""}">${ico(i, 20)}<span><b>${nom}</b><small>${dit}</small></span><strong class="${x.cle === "gagne" ? (x.v > 0 ? "plus" : "moins") : ""}">${signe(x.v)}</strong><i class="tt-b ${x.v > 0 ? "" : "bas"}" aria-hidden="true"><u style="width:${l}%"></u></i></div>`; }).join("")}</div>
  <p class="tt-somme"><span>En tout</span><b>${signe(b.total)}</b></p>
  ${a("verse") && a("comptes") ? `<p class="aide">${ico("info", 16)} <span>Un versement sort de tes comptes et entre dans tes placements : à lui seul, il ne change pas ton total.</span></p>` : ""}${b.manquent && a("reste") ? `<p class="aide">${ico("info", 16)} <span>${b.manquent > 1 ? `Je ne connais pas la valeur de ${b.manquent} lignes ce jour-là : elles sont` : "Je ne connais pas la valeur d’une ligne ce jour-là : elle est"} dans la dernière ligne.</span></p>` : ""}`, { pied: fins().length > 1 ? bouton("Voir mois par mois", "tt-mois", { cl: "creux", icone: "calendar-days" }) : "" });
}

// --- les fins de mois -------------------------------------------------------------------------------------------------
const VUS = 12, jourBref = (d) => dateCourte(d).replace(/\.$/, "");
export function totalMois() {
  const s = avoir(), L = finsDeMois(E.histo, s, auj()), titre = "<h1>Mon total, mois par mois</h1>"; if (L.length < 2) return `<section class="page-total" data-k="tt">${titre}<div class="etat-vide"><h2>Il me faut deux mois</h2><p class="doux">Je garde une photo de ton total chaque jour où tu passes. Reviens le mois prochain, tu verras le chemin fait.</p>${bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 } })}</div></section>`;
  const R = reperes(E.histo, s, auj()), T = L.filter((x) => x.ecart !== null).slice(0, VUS).reverse(), max = Math.max(...T.map((x) => Math.abs(x.ecart)), 1), Z = serre(T, max), vus = S.tout ? L : L.slice(0, VUS), ici = auj().slice(0, 7), an = R.an && s.net - R.an.v;
  return `<section class="page-total" data-k="tt">${titre}<p class="doux">La dernière photo de chaque mois. L’écart compte tout : gains, versements, dépenses et corrections.</p>
  <div class="mc-tuiles">${tuile("trophy", "Ton plus haut", rond(R.haut.v), R.haut.d === auj() ? "c’est aujourd’hui" : `le ${enLettres(R.haut.d)}`)}${R.an ? tuile("clock", "Il y a un an", rond(R.an.v), an ? `${net(an)} depuis` : "comme aujourd’hui") : tuile("calendar-days", "Suivi depuis", cap(moisNom(L.at(-1).cle, { annee: true })), pluriel(L.length, "mois en photo", "mois en photo"))}</div>
  ${T.length > 1 ? `<section data-k="tt-ecarts"><div class="titre-bloc"><h2>De combien il a bougé</h2></div><div class="carte mc-carte"><div class="mc-barres seul${Z.cl}" style="--n:${T.length}" role="img" aria-label="${T.map((x) => `${moisNom(x.cle, { annee: true })} : ${signe(x.ecart)}`).join(", ")}">${T.map((x, i) => `<div><b>${Z.mot(x.ecart, i)}</b><span><i class="${x.ecart < 0 ? "repris" : "cote"}" style="height:${((Math.abs(x.ecart) / max) * 100).toFixed(1)}%"></i></span><small>${Z.nom(x.cle)}</small></div>`).join("")}</div>${T.some((x) => x.ecart < 0) ? `<small class="mc-note">Une barre rayée : le total a baissé ce mois-là.</small>` : ""}</div></section>` : ""}
  <section data-k="tt-table"><div class="titre-bloc"><h2>Tes fins de mois</h2><span>${pluriel(L.length, "photo")}</span></div><div class="carte liste tt-table">${vus.map((x) => `<div class="tt-m" data-k="tt-${x.cle}"><span><b>${cap(moisNom(x.cle, { annee: true }))}</b><small>${x.cle === ici ? "Aujourd’hui" : `Photo du ${jourBref(x.d)}`}${x.dette ? `, ${rond(x.dette)} de dettes` : ""}</small></span><span><b>${rond(x.v)}</b><small>${x.ecart === null ? "le départ" : `${x.ecart ? net(x.ecart) : "inchangé"}${x.sur ? ` depuis ${moisNom(x.sur)}` : ""}`}</small></span></div>`).join("")}</div>${vus.length < L.length ? bouton(`Voir les ${L.length} mois`, "tt-tout", { cl: "creux" }) : ""}</section>
  ${periodeVue(s) ? bouton("D’où vient le dernier changement ?", "tt-bouge", { cl: "creux", icone: "diff" }) : ""}</section>`;
}

// --- le DCA, mois par mois ----------------------------------------------------------------------------------------------
/** Sous « Mon DCA » : ce qui a été versé chaque mois. Verser moins est un choix : rien ne le commente. */
export function versesDca() {
  const T = versementsDca(E.mois, auj()); if (T.length < 2 || !T.some((x) => x.fait)) return ""; const ici = auj().slice(0, 7), max = Math.max(...T.map((x) => Math.max(x.fait, x.prevu)), 1), Z = serre(T.map((x) => ({ ...x, v: x.fait })), Math.max(...T.map((x) => x.fait))), finis = T.filter((x) => x.cle < ici), an = T.filter((x) => x.cle.slice(0, 4) === ici.slice(0, 4)), H = (v) => ((Math.max(0, v) / max) * 100).toFixed(1), x = T.at(-1);
  return `<section data-k="tt-dca"><div class="titre-bloc"><h2>Tes versements, mois par mois</h2></div><div class="carte mc-carte"><div class="mc-barres seul${Z.cl}" style="--n:${T.length}" role="img" aria-label="${T.map((y) => `${moisNom(y.cle)} : ${rond(y.fait)}`).join(", ")}">${T.map((y, i) => `<div class="${y.cle === ici ? "on" : ""}"><b>${Z.mot(y.fait, i)}</b><span>${y.prevu > y.fait ? `<i class="repris" style="height:${H(y.prevu - y.fait)}%"></i>` : ""}${y.fait ? `<i class="cote" style="height:${H(y.fait)}%"></i>` : ""}</span><small>${Z.nom(y.cle)}</small></div>`).join("")}</div>
  <div class="mc-tuiles">${finis.length ? tuile("repeat", "En moyenne", eur(Math.round(somme(finis, (y) => y.fait) / finis.length), { rond: true }), "par mois fini") : ""}${tuile("calendar-days", "Depuis janvier", rond(somme(an, (y) => y.fait)), "coché dans ton DCA")}</div>${x.prevu ? `<p class="mc-dit">${cap(moisNom(x.cle))} : ${rond(x.fait)} versés sur ${rond(x.prevu)} prévus.</p>` : ""}${T.some((y) => y.prevu > y.fait) ? `<small class="mc-note">En rayé : prévu, pas coché.</small>` : ""}</div></section>`;
}

agir({ "tt-bouge": () => { vibrer(6); ouvrir("tt-bouge", feuilleBouge); }, "tt-mois": () => { S.tout = false; aller("total-mois"); }, "tt-tout": () => { S.tout = true; vibrer(6); rendre(); } });
