// « Ton année à bord » : le bilan animé de l'année, raconté par Pépite, un chapitre à la fois. Il se montre du 26 décembre au 31 janvier, et nulle part le reste du temps.
import { E, maj, photo, auj, moisNom, parcours, avoir, enDemo, histoire as photosDuTotal } from "../etat.js";
import { saison, raconter } from "../calculs/annee.js";
import { dividendes } from "../calculs/rapporte.js";
import { rang } from "../calculs/niveaux.js";
import { h, ico, eur, agir, aller, retour, rendre, nav, bouton, pastille, pluriel, vibrer, pluie, dire, dateCourte, dateLongue } from "../ui.js";
import { pepite } from "../pepite.js";
import { lignes } from "./periodes.js";
import { niveauxVus } from "./niveaux.js";
import { moi } from "./plus.js";
import { selon } from "../sans-ia.js";

const V = { i: 0 }, maj1 = (s) => s[0].toUpperCase() + s.slice(1), budget = () => parcours() === "budget", cote = () => (budget() ? "à part" : "de côté");
/** L'histoire de l'année qui finit, ou null hors saison ou quand il n'y a pas assez à raconter. */
export function histoire() {
  const an = E.parcours ? saison(auj()) : null; if (an === null) return null; const tout = parcours() === "patrimoine", N = niveauxVus() && !enDemo() ? rang(moi()) : null;
  const R = raconter(E, an, auj(), { net: tout ? avoir().net : null, ...(tout ? { photos: photosDuTotal() } : {}), recu: tout ? dividendes(lignes("biens", "tous"), an, auj()).recu : 0, lecons: enDemo() ? 0 : Object.keys(E.chemin.lues).length, niveau: N && N.haut > 0 ? { n: N.n, nom: N.grade.nom, icone: N.grade.icone } : null });
  return R.assez ? R : null;
}
export const anneePrete = () => !!histoire();

/** En haut de « Mon mois », jusqu'à ce que la personne l'ait regardée ou rangée. */
export function carteAnnee() {
  const an = saison(auj()); if (an === null || E.vus.annee === an) return ""; const R = histoire(); if (!R) return "";
  return `<section class="carte an-carte" data-k="annee"><button class="an-ouvre" data-a="annee">${bateau(74)}<span><small>${selon(`Pépite raconte ${an}`, `${an} en images`)}</small><b>Ton année à bord</b></span>${ico("play", 22)}</button><button class="rond sobre" data-a="annee-ranger" aria-label="Ranger">${ico("x", 18)}</button></section>`;
}
/** Dans « Mes mois » : la revoir, tant que c'est la saison. */
export const revoirAnnee = () => { const an = saison(auj()); return an !== null && E.vus.annee === an && anneePrete() ? `<button class="lien" data-a="annee">Revoir ton année ${an} à bord</button>` : ""; };

// --- le décor ---
export const bateau = (t) => `<span class="an-bateau" aria-hidden="true"><svg class="an-coque" width="${t}" height="${t * 1.1}" viewBox="0 0 100 110"><path d="M52 8v64" stroke="#F2C24B" stroke-width="4" stroke-linecap="round"/><path d="M56 12c20 14 28 32 28 52H56Z" fill="#fff"/><path d="M48 22C36 34 28 48 26 64h22Z" fill="#E58A6A"/><path d="M8 74h84c-4 18-14 28-28 28H34C20 102 12 92 8 74Z" fill="#B4673A"/><path d="M8 74h84l-2 8H10Z" fill="#F2C24B"/></svg>${pepite({ t: t * 0.42 })}</span>`;
const vague = (c, d) => `<svg class="an-vague ${c}" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="${d}"/></svg>`;
const ONDE = "M0 26Q75 6 150 26T300 26T450 26T600 26T750 26T900 26T1050 26T1200 26V60H0Z";

// --- les chapitres ---
export const gros = (v) => `<b class="tres-gros" data-n="${v}" data-de="0"${Math.abs(v) >= 1e6 ? " data-rond" : ""}></b>`, nomMois = (k) => moisNom(k);
const barres = (L, haut) => { const m = Math.max(...L.map((x) => x.v), 1); return `<div class="an-barres" role="img" aria-label="${maj1(nomMois(haut))} est le plus haut de tes ${L.length} mois finis">${L.map((x, i) => `<span class="${x.cle === haut ? "ici" : ""}" style="--i:${i}"><i style="height:${Math.max(5, Math.round((Math.max(0, x.v) / m) * 100))}%"></i><em>${nomMois(x.cle)[0].toUpperCase()}</em></span>`).join("")}</div>`; };
function trait(S) {
  const T = S.map((x) => Date.parse(x.d)), a = T[0], z = T.at(-1), v = S.map((x) => x.v), b = Math.min(...v), H = Math.max(...v), P = S.map((x, i) => [Math.round(((T[i] - a) / (z - a || 1)) * 3000) / 10, Math.round((H === b ? 45 : 82 - ((v[i] - b) / (H - b)) * 74) * 10) / 10]), d = P.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  return `<svg class="an-trait" viewBox="-6 0 312 92" aria-hidden="true"><path class="an-aire" d="${d}V92H0Z"/><path class="an-ligne" pathLength="1" d="${d}"/><circle cx="${P.at(-1)[0]}" cy="${P.at(-1)[1]}" r="5"/></svg>`;
}
const CHAPITRE = {
  debut: (R) => ({ mot: "Ton année à bord", titre: R.an, corps: `<p>${R.mois > 1 ? `${R.mois} mois notés ensemble. Je te raconte ?` : `Un premier mois noté ensemble, en ${nomMois(R.de)}. Je te raconte ?`}</p>`, suite: "Embarquer" }),
  cote: (R, x) => ({ mot: `Tu as mis ${cote()}`, corps: `${gros(x.total)}<p>${x.haut ? `Sur ${pluriel(x.mois, "mois", "mois")}. ${maj1(nomMois(x.haut.cle))} en a apporté le plus : ${eur(x.haut.v)}.` : "Chaque euro compte."}</p><small>D’après ce que tu as noté${x.repris ? ", ce que tu as repris est déduit" : ""}.</small>`, humeur: "fete" }),
  mois: (R, x) => ({ mot: "Ton meilleur mois", titre: maj1(nomMois(x.cle)), corps: `<p>Il est entré ${x.sur ? "" : "environ "}<b>${eur(x.v, { rond: !x.sur })}</b> de plus qu’il n’en est sorti.</p>${barres(x.tous, x.cle)}` }),
  depense: (R, x) => ({ mot: "Ta plus grosse dépense", corps: `${gros(x.v)}<p>« ${h(x.nom)} »${x.poste && x.poste !== x.nom ? `, dans ${h(x.poste)}` : ""}, ${x.date ? `le ${dateLongue(x.date).replace(/ \d{4}$/, "")}` : `en ${nomMois(x.mois)}`}.</p><small>Hors charges fixes. Je raconte, je ne juge pas.</small>`, humeur: "clin" }),
  patrimoine: (R, x) => ({ mot: x.le ? `Ton patrimoine le ${dateCourte(x.le)}` : "Ton patrimoine aujourd’hui", corps: `${gros(x.v)}${x.g === null ? "<p>Dettes déduites. L’an prochain, je te montrerai le chemin parcouru.</p>" : `<p>${x.g ? `${eur(x.g, { signe: true, rond: Math.abs(x.g) >= 1e6 })} depuis le ${dateLongue(x.de)}` : `Comme le ${dateLongue(x.de)}`}, versements, retraits et ajouts compris.</p>${trait(x.serie)}`}` }),
  bref: (R) => ({ mot: "Et aussi", corps: `<ul class="an-bref">${R.bref.map((y, i) => { const [icone, a, b] = BREF[y.id](y); return `<li style="--i:${i}">${pastille(icone, i + 1, 44)}<span><b>${a}</b><small>${b}</small></span></li>`; }).join("")}</ul>` }),
  fin: (R) => ({ mot: "Terre en vue", titre: `Cap sur ${R.an + 1}`, corps: `<p>Merci pour cette année. On continue, à ton rythme.</p><p class="an-slogan">Va loin sans ramer.</p>`, humeur: "fete", suite: "Terminer" }),
};
const BREF = {
  notees: (y) => ["pen-line", `${pluriel(y.n, "dépense notée", "dépenses notées")}`, y.mois > 1 ? `sur ${y.mois} mois` : "en un mois"], poste: (y) => [y.icone || "tag", `${h(y.nom)} : ${eur(y.v, { rond: true })}`, "ta plus grosse catégorie, hors charges fixes"],
  recu: (y) => ["hand-coins", `${eur(y.v)} reçus`, "de dividendes ou de loyers"], lecons: (y) => ["book-open", pluriel(y.n, "leçon lue", "leçons lues"), "une minute à chaque fois"], niveau: (y) => [y.icone, y.nom, `ton grade aujourd’hui, palier ${y.n}`],
};
/** Une page qui se raconte : le fil en haut, le mot au milieu, le bateau qui avance, et les deux boutons. nom : son titre. a : le début du nom de ses actions. c : { mot, titre, corps, suite }. */
export const planche = ({ nom, a, ids, i, c }) => { const id = ids[i]; return `<section class="page-annee" aria-label="${nom}"><header><div class="an-fil" role="img" aria-label="Page ${i + 1} sur ${ids.length}">${ids.map((_, k) => `<i class="${k <= i ? "ok" : ""}"></i>`).join("")}</div><button class="rond" data-a="${a}-fermer" aria-label="Fermer">${ico("x", 20)}</button></header>
  <div class="an-corps" data-k="an-${id}"><h1 tabindex="-1"><small>${c.mot}</small>${c.titre ? `<span>${c.titre}</span>` : ""}</h1>${c.corps}</div>
  <div class="an-mer" aria-hidden="true">${vague("loin", ONDE)}<div class="an-place" style="--ou:${ids.length > 1 ? Math.round((i / (ids.length - 1)) * 100) : 0}">${bateau(118)}</div>${vague("pres", ONDE)}</div>
  <footer>${i ? `<button class="btn creux an-avant" data-a="${a}-avant" aria-label="Page d’avant">${ico("arrow-left", 20)}</button>` : ""}${bouton(c.suite || "La suite", `${a}-suite`, { icone: id === "fin" ? "check" : id === "debut" ? "sailboat" : "arrow-right", cl: "soleil" })}</footer></section>`; };
const pages = (R) => ["debut", ...R.chapitres.map((x) => x.id), ...(R.bref.length > 1 ? ["bref"] : []), "fin"];

export function annee() {
  const R = histoire(); if (!R) return `<section class="page-annee vide"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>Ton année à bord</h1><p>Elle se raconte entre le 26 décembre et le 31 janvier, quand au moins deux mois sont notés.</p>${bouton("Voir mon mois", "annee-fermer", { icone: "calendar-days" })}</div></section>`;
  const L = pages(R), i = Math.min(V.i, L.length - 1), id = L[i], c = CHAPITRE[id](R, R.chapitres.find((x) => x.id === id));
  return planche({ nom: "Ton année à bord", a: "annee", ids: L, i, c });
}

const vue = () => { const an = saison(auj()); if (an !== null && E.vus.annee !== an) maj(() => { E.vus.annee = an; }); }, dehors = () => { V.i = 0; if (nav.pile.length) retour(); else aller("mois", {}, { racine: true }); };
const tourner = (n) => { V.i = n; rendre(); globalThis.scrollTo?.(0, 0); document.querySelector(".an-corps h1")?.focus?.({ preventScroll: true }); };
agir({
  annee: () => { V.i = 0; vibrer(12); aller("annee"); },
  "annee-suite": () => { const R = histoire(); if (!R) return dehors(); const n = pages(R).length; if (V.i >= n - 1) { vue(); return dehors(); } vibrer(8); tourner(V.i + 1); if (V.i === n - 1) { vue(); vibrer([12, 40, 24]); setTimeout(() => pluie(34), 250); } },
  "annee-avant": () => { vibrer(8); tourner(Math.max(0, V.i - 1)); }, "annee-fermer": () => { vue(); dehors(); },
  "annee-ranger": () => { const r = photo(); vibrer(8); vue(); dire("Rangée. Tu la retrouves avec la loupe jusqu’au 31 janvier.", { annuler: r }); },
});
