// « La boussole » : face à la hausse des prix, est-ce que j'avance, est-ce que je tiens, est-ce que je recule ? Trois caps : ce qui rentre, mes charges, mes placements (au parcours patrimoine seulement).
// Et l'histoire du prix de chaque ligne, année par année. Les calculs sont dans calculs/inflation.js, les chiffres officiels dans contenu/inflation.js. Rien n'est jugé, rien n'est conseillé.
import { E, M, auj, avoir, id, maj, photo, moisNom, moisReel, parcours } from "../etat.js";
import { annees, cumul, dernier, finis, recent, lirePrix, hausse, comparer, estIndexe, histoire, sansMontant, indice, changements, cleLigne, prixA, noterAncien, reunir, separer, unis, erosion, livretReel, angle, cote, DEBUT } from "../calculs/inflation.js";
import { PRIX, LOYERS } from "../contenu/inflation.js";
import { decaler } from "../calculs/budget.js";
import { argentDe } from "../calculs/performance.js"; import { estLivret, tauxDe } from "../calculs/rapporte.js";
import { h, ico, eur, pct, agir, aller, bouton, champ, dire, faire, fermer, feuille, lire, montant, ouvrir, pastille, pluriel, rendre, secouer, segments, texte, vibrer, nav } from "../ui.js";
import * as IA from "../services/ia.js"; import { lienRevoir } from "./tard.js";
import { lignes, vendue } from "./periodes.js"; import { placementsVus } from "./patrimoine-vues.js";

const S = { cap: "revenus", ans: 1, panier: 5, cherche: false }, F = {}, pat = () => parcours() === "patrimoine", plus = () => E.prixLus;
const ANS = [[1, "1 an"], [2, "2 ans"], [3, "3 ans"], [5, "5 ans"]], unAn = (n) => (n === 1 ? "un an" : `${n} ans`), p1 = (x, o = {}) => pct(x, { d: 1, ...o }), rond = (c) => eur(c, { rond: true });
const leMois = () => { const r = moisReel(), K = Object.keys(E.mois).sort(); return E.mois[r] ? r : K.filter((k) => k < r).pop() ?? K[0] ?? null; };
const MOTS = { avance: ["Tu avances", "vert"], tient: ["Tu tiens le cap", "or"], recule: ["Tu recules", "rouge"] };
const compteurs = (l, n = S.ans) => { const k = leMois(); return k ? comparer(E, l, k, n, plus()) : null; };

/** Mes placements face aux prix : le gain depuis l'achat, le même que sur Bilan et Patrimoine, moins ce que les prix ont mangé depuis chaque versement. */
function lesPlacements() {
  if (!pat()) return null; const x = placementsVus(avoir()), r = x?.r, base = r?.base || 0, dedans = r ? x.L.filter((p) => !(r.manquent || []).includes(p.id)) : [], des = /^20\d\d-(0[1-9]|1[0-2])$/.test(E.placeDepuis || "") ? E.placeDepuis : null, e = erosion(dedans, argentDe, plus(), des);
  const livrets = lignes("tout", "tous").filter((p) => p.valeur > 0 && !vendue(p) && estLivret(p)).map((p) => { const t = tauxDe(p); return t && { p, sien: t.sien, ...livretReel(p.valeur, t.taux, plus()) }; }).filter(Boolean).sort((a, b) => b.p.valeur - a.p.valeur);
  return { r: base > 0 ? { g: r.g, mange: e.mange, vrai: r.g - e.mange, reel: ((r.g - e.mange) / base) * 100, sans: e.sans.length, part: e.part, des, depuis: e.depuis } : null, livrets };
}

// --- le cadran ----------------------------------------------------------------------------------------
const RAYON = 84, bord = (a, r = RAYON) => { const x = (a - 90) * Math.PI / 180; return `${(100 + r * Math.cos(x)).toFixed(1)} ${(100 + r * Math.sin(x)).toFixed(1)}`; }, arc = (a, b) => `M${bord(a)}A${RAYON} ${RAYON} 0 0 1 ${bord(b)}`;
/** a : l'angle de l'aiguille, ou null tant qu'on ne sait pas : elle cherche le nord. */
export const cadran = (a, { petit = false } = {}) => `<svg class="bs-cadran${a === null ? " cherche" : ""}${petit ? " petit" : ""}" viewBox="0 0 200 ${petit ? 112 : 118}" aria-hidden="true"><path class="r" d="${arc(-78, -14)}"/><path class="o" d="${arc(-9, 9)}"/><path class="v" d="${arc(14, 78)}"/>
  ${petit ? "" : Array.from({ length: 13 }, (_, i) => (i - 6) * 12.5).map((x) => `<path class="g" d="M${bord(x, 70)}L${bord(x, 64)}"/>`).join("")}<g class="aig" style="--a:${a ?? 0}deg"><path d="M100 34L107 100L100 108L93 100Z"/><circle cx="100" cy="100" r="7"/></g></svg>`;

const lien = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
const leChiffre = () => { const p = recent(plus()); return { t: cumul(1, plus()), mois: moisNom(dernier(plus()), { annee: true }), url: p?.url || PRIX.source }; };

// --- ce qui rentre, ce qui part ---
const CAPS = { revenus: { nom: "Ce qui rentre", icone: "hand-coins", serie: 3, sens: 1, vide: "Aucun revenu noté ce mois-ci.", etape: "comptes" }, charges: { nom: "Mes charges", icone: "receipt", serie: 7, sens: -1, vide: "Aucune charge notée ce mois-ci.", etape: "charges" } };
const SUR = 0.5; // en dessous de la moitié du montant du mois, la boussole dit d'après combien de lignes elle parle
const noms = (L) => L.map((x) => `« ${h(x.nom)} »`).join(", ");
const vieux = (x) => (x.depuis ? `En ${moisNom(x.depuis, { annee: true })}` : "Avant");
function phrase(l, c) {
  const t = c.total, x = cote(CAPS[l].sens * t.reel), d = Math.abs(t.ecart), an = unAn(c.n), sur = c.part < SUR ? `D’après ${c.sues} ${l === "revenus" ? "rentrée" : "charge"}${c.sues > 1 ? "s" : ""} sur ${c.L.length} : e` : "E", bouge = Math.abs(t.brut) < 0.05 ? "n’ont pas bougé" : t.brut < 0 ? `ont baissé de ${p1(-t.brut)}` : `ont pris ${p1(t.brut, { signe: true })}`, monte = t.brut <= -0.05 ? "ont pris " : "", arrets = c.arretees.length ? ` Ce qui s’est arrêté depuis : ${noms(c.arretees)}.` : "";
  if (l === "revenus") return `${sur}n ${an}, ${c.manquent.length + c.inconnues.length ? "ces rentrées" : "tes rentrées"} ${bouge}, et les prix ${monte}${p1(t.prix, { signe: true })}. ${x === "tient" ? "Tu achètes à peu près la même chose qu’avant." : x === "avance" ? `Chaque mois, tu peux acheter pour ${eur(d)} de plus qu’avant.` : `Pour acheter la même chose qu’avant, il faudrait ${eur(d)} de plus par mois.`}${arrets}`;
  return `${sur}n ${an}, ${c.manquent.length + c.inconnues.length ? "ces charges" : "tes charges"} ${bouge}, et les prix ${monte}${p1(t.prix, { signe: true })}. ${x === "tient" ? "Elles suivent les prix, ni plus ni moins." : x === "avance" ? `Elles montent moins vite : ${eur(d)} de moins par mois que si elles avaient suivi les prix.` : `Elles montent plus vite : ${eur(d)} de plus par mois que si elles avaient suivi les prix.`}`;
}
/** Les deux caps ensemble : ce que la hausse des prix laisse entre ce qui rentre et ce qui part. Rien tant qu'un des deux n'est pas assez connu. */
function lesDeux() {
  const R = compteurs("revenus"), C = compteurs("charges"); if (!R?.total || !C?.total || R.part < SUR || C.part < SUR) return ""; const d = R.total.ecart - C.total.ecart;
  return `<div class="carte bs-deux" data-k="bs-deux"><b>Les deux ensemble</b><p>${Math.abs(d) < 100 ? `Entre ce qui rentre et tes charges, rien n’a vraiment bougé en ${unAn(S.ans)}, une fois la hausse des prix retirée.` : `Entre ce qui rentre et tes charges, il te reste ${eur(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} par mois qu’il y a ${unAn(S.ans)}, une fois la hausse des prix retirée.`}</p></div>`;
}
const rang = (l, x, n) => `<button class="bs-rang" data-k="bs-${h(x.id)}" data-a="bs-ligne" data-l="${l}" data-v="${h(x.id)}">${pastille(x.icone || CAPS[l].icone, CAPS[l].serie, 40)}<span><b>${h(x.nom)}</b><small>${x.absente ? `Elle n’existait pas il y a ${unAn(n)}` : x.inconnue ? (x.uni ? "Un ancien montant inconnu, pas compté" : "Ancien montant inconnu, pas compté") : x.avant === null ? "Et avant, c’était combien ?" : x.ecart === 0 && x.avant === x.ici ? `Pareil qu’il y a ${unAn(n)}` : `${vieux(x)} : ${eur(x.avant)}`}</small></span><span class="bs-m"><b>${x.fini ? "arrêté" : eur(x.ici)}</b>${x.absente && l === "revenus" ? `<small class="monte">${eur(x.ici, { signe: true })}</small>` : x.fini && x.avant ? `<small class="baisse">${eur(-x.avant, { signe: true })}</small>` : x.avant === null || x.avant === x.ici ? "" : `<small class="${x.ici > x.avant ? "monte" : "baisse"}">${eur(x.ici - x.avant, { signe: true })}, ${p1(x.brut, { signe: true })}</small>`}</span>${ico("chevron-right", 18)}</button>`;
function vueMois(l) {
  const c = compteurs(l), C = CAPS[l]; if (!c?.L.length) return { a: null, mot: "Il me manque un chiffre", ton: "or", dit: `${C.vide} Dès qu’il y en a, l’aiguille se réveille.`, corps: bouton("Les noter", "bs-noter", { icone: "plus", d: { v: C.etape } }) };
  const t = c.total, [mot, ton] = t ? MOTS[cote(C.sens * t.reel)] : ["Il me manque un chiffre", "or"], quand = moisNom(c.avantLe, { annee: true }), deux = lesDeux();
  const corps = `${c.manquent.length ? `<div class="carte bs-manque" data-k="bs-manque">${pastille("clock", 4, 44)}<div><b>${t ? `${pluriel(c.manquent.length, "ligne")} sans prix d’avant` : `Combien en ${quand} ?`}</b><p>${t ? "Elles ne comptent pas encore dans l’aiguille." : "Une seule réponse suffit pour réveiller l’aiguille. Après, elle se met à jour toute seule, mois après mois."}</p>${bouton("Compléter", "bs-avant", { icone: "pencil", d: { v: l } })}</div></div>` : ""}
  <section data-k="bs-l-${l}"><div class="titre-bloc"><h2>${l === "charges" ? "L’histoire de tes charges" : "Ligne par ligne"}</h2><span>Par mois</span></div><div class="carte bs-liste">${c.L.map((x) => rang(l, x, c.n)).join("")}</div>${c.L.some((x) => x.depuis) ? `<p class="aide">${ico("info", 16)} <span>Quand je n’ai pas vu le prix d’il y a ${unAn(c.n)}, je pars du plus proche que je connais, et je compte la hausse des prix depuis ce mois-là.</span></p>` : ""}${c.inconnues.length ? `<p class="aide" data-k="bs-inconnu">${ico("circle-question-mark", 16)} <span>Montant inconnu en ${quand} : ${noms(c.inconnues)}. Inconnu ne veut pas dire zéro : ${c.inconnues.length > 1 ? "ces lignes ne comptent" : "cette ligne ne compte"} ni avant, ni maintenant.</span></p>` : ""}
  <div class="bs-gestes">${c.manquent.length ? "" : `<button class="lien" data-a="bs-avant" data-v="${l}">${ico("pencil", 16)} Changer les montants de ${quand}</button>`}${l === "revenus" ? `<button class="lien" data-a="bs-fini-neuf">${ico("plus", 16)} Ajouter un revenu qui s’est arrêté</button>` : ""}</div></section>${l === "revenus" ? parAn() : ""}${deux}`;
  return { a: t ? angle(C.sens * t.reel) : null, mot, ton, dit: t ? phrase(l, c) : `Je compare ${l === "revenus" ? "ce qui rentre" : "tes charges"} avec la hausse des prix. Dis-moi juste ce que c’était il y a ${unAn(c.n)}.`, corps };
}

/** Le total de ce qui rentrait, à chaque date connue, puis maintenant. Un total dit ce qu'il lui manque. */
function parAn() {
  const k = leMois(), L = annees(E, k, ANS.map(([n]) => n), plus()), max = Math.max(...L.map((y) => y.total), 1); if (!L.length) return "";
  return `<section data-k="bs-an"><div class="titre-bloc"><h2>Ce qui rentre, année par année</h2><span>En ${moisNom(k)}</span></div><div class="carte"><div class="bs-annees">${L.map((y) => `<div data-k="ba-${y.le}"><b>${y.le.slice(0, 4)}</b><span><i style="width:${Math.max(8, (y.total / max) * 100).toFixed(1)}%"></i></span><em>${eur(y.total)}</em><small>${y.ici ? `aujourd’hui${y.neuf ? `, dont ${eur(y.neuf)} sans ancien montant connu` : ""}` : y.inconnus ? `au moins : ${pluriel(y.inconnus, "montant")} inconnu${y.inconnus > 1 ? "s" : ""}` : "tout est connu"}</small></div>`).join("")}</div></div><p class="aide">${ico("info", 16)} <span>Chaque total ne compte que les montants notés, sans la hausse des prix. Un inconnu n’est jamais compté comme zéro.</span></p></section>`;
}

// --- les placements ---
// Sans date d'achat, une seule question pour tout l'argent concerné : depuis quand, en moyenne ? La réponse garde le mois, elle ne vieillit donc pas.
const DEPUIS = [[6, "Moins d’un an"], [12, "1 an"], [24, "2 ans"], [36, "3 ans"], [60, "5 ans"], [96, "8 ans"]], dateDe = (n) => decaler(auj().slice(0, 7), -n);
function vuePlacements() {
  const X = lesPlacements(), r = X?.r, L = X?.livrets || [], lv = L.length ? `<section data-k="bs-livrets"><div class="titre-bloc"><h2>Tes livrets face aux prix</h2><span>Sur un an</span></div><div class="carte bs-liste">${L.map((x) => `<button class="bs-rang" data-k="bl-${h(x.p.id)}" data-a="actif" data-v="${h(x.p.id)}">${pastille(x.p.c.icone || "piggy-bank", 2, 40)}<span><b>${h(x.p.nom)}</b><small>Rapporte ${p1(x.taux)}, les prix ${p1(x.prix, { signe: true })}</small></span><span class="bs-m"><b class="${x.an < 0 ? "baisse" : "monte"}">${eur(x.an, { signe: true, rond: true })}</b><small>en vrai, par an</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div>
  <p class="aide">${ico("info", 16)} <span>Un livret peut perdre un peu face aux prix. En échange, son capital est garanti et l’argent reste disponible : c’est une réserve, pas une course.</span></p></section>` : "";
  if (!r) { const somme = L.reduce((t, x) => t + x.p.valeur, 0), reel = somme ? L.reduce((t, x) => t + x.reel * x.p.valeur, 0) / somme : null, [mot, ton] = reel === null ? ["Il me manque un chiffre", "or"] : MOTS[cote(reel)]; return { a: reel === null ? null : angle(reel), mot, ton, dit: reel === null ? "Note un placement avec son prix d’achat, ou un livret : je le compare avec la hausse des prix." : `Tes livrets rapportent, les prix montent. Il reste ${eur(L.reduce((t, x) => t + x.an, 0), { signe: true, rond: true })} par an, en vrai.`, corps: lv || bouton("Ajouter un placement", "aller", { icone: "plus", d: { v: "ajouter" } }) }; }
  const vague = r.sans && !r.des && r.part > 0.1, flou = r.sans && r.des, [mot, ton] = vague && r.vrai > 0 ? ["Il me manque une date", "or"] : MOTS[cote(r.reel)];
  return { a: vague && r.vrai > 0 ? null : angle(r.reel, 12), mot, ton, dit: vague && r.vrai > 0 ? `Tu gagnes ${rond(r.g)}. Pour savoir ce que les prix en ont mangé, dis-moi depuis quand ton argent est placé.` : r.vrai >= 0 ? `Une fois la hausse des prix retirée, il te reste un vrai gain de ${rond(r.vrai)}.` : r.g > 0 ? `Tu gagnes ${rond(r.g)}, mais les prix ont mangé plus que ça.` : `Tes placements sont en baisse, et les prix ont monté pendant ce temps.`,
    corps: `<div class="carte bs-pf" data-k="bs-pf"><div class="calcul"><span>Gain depuis l’achat</span><b>${eur(r.g, { signe: true, rond: true })}</b></div><div class="calcul"><span>Mangé par la hausse des prix${vague ? ", au moins" : flou ? ", à peu près" : ""}</span><b class="baisse">${eur(-r.mange, { signe: true, rond: true })}</b></div><div class="calcul total"><span>Vrai résultat</span><b>${flou || vague ? "≈ " : ""}${eur(r.vrai, { signe: true, rond: true })} <small>(${p1(r.reel, { signe: true })})</small></b></div>
    ${r.sans ? `<div class="bs-date" data-k="bs-date"><p><b>${pluriel(r.sans, "ligne")} sans date d’achat.</b> En moyenne, cet argent est placé depuis :</p><div class="puces">${DEPUIS.map(([n, t]) => `<button class="puce ${r.des === dateDe(n) ? "on" : ""}" data-a="bs-depuis" data-v="${n}" aria-pressed="${r.des === dateDe(n)}">${t}</button>`).join("")}</div></div>` : ""}
    <p class="aide">${ico("info", 16)} <span>Chaque versement est comparé aux prix de son jour. Avant impôt et frais de vente.${r.depuis && r.depuis.slice(0, 7) < DEBUT ? ` Mes chiffres commencent en ${moisNom(DEBUT, { annee: true })}.` : ""} Un gain passé ne dit rien de la suite.</span></p></div>${lv}` };
}

// --- le panier ---
function panier() {
  const n = S.panier, c = cumul(n, plus()), k = decaler(dernier(plus()), -12 * n), v = 10000 * (1 + c / 100), pouvoir = 10000 / (1 + c / 100), max = 1 + cumul(8, plus()) / 100;
  return `<section data-k="bs-panier"><div class="titre-bloc"><h2>Le panier à 100 €</h2></div><div class="carte bs-pan">${segments("bs-panier", [["1", "1 an"], ["3", "3 ans"], ["5", "5 ans"], ["8", "8 ans"]], String(n), { nom: "Depuis quand" })}
  <div class="bs-sacs"><span style="--h:${(92 / max).toFixed(1)}px"><b>100 €</b><i>${ico("shopping-bag", 26)}</i><small>${moisNom(k, { annee: true })}</small></span><span class="ici" style="--h:${((v * 0.92) / 100 / max).toFixed(1)}px"><b>${eur(Math.round(v))}</b><i>${ico("shopping-bag", 26)}</i><small>${moisNom(dernier(plus()), { annee: true })}</small></span></div>
  <p>Le même panier, au même endroit, coûte ${eur(Math.round(v - 10000))} de plus. Ton billet de 100 € n’achète plus que ce qui valait ${eur(Math.round(pouvoir))} à l’époque.</p></div></section>`;
}

export function boussole() {
  if (S.p !== nav.p) { S.p = nav.p; if (nav.p?.cap) S.cap = nav.p.cap; }
  const caps = [["revenus", "Ce qui rentre"], ["charges", "Mes charges"], ...(pat() ? [["placements", "Placements"]] : [])]; if (!caps.some(([k]) => k === S.cap)) S.cap = "revenus";
  const X = S.cap === "placements" ? vuePlacements() : vueMois(S.cap), c = leChiffre();
  return `<section class="page-boussole"><div class="bande bs-haut">${segments("bs-cap", caps, S.cap, { nom: "Quel cap regarder" })}<div class="bs-roue" role="img" aria-label="${X.mot}">${cadran(X.a)}<div class="bs-poles"><span>Je recule</span><span>J’avance</span></div></div><h1 class="bs-mot ${X.ton}">${X.mot}</h1><p class="bs-dit">${X.dit}</p>${S.cap === "placements" ? "" : `<div class="bs-ans">${segments("bs-ans", ANS.map(([v, t]) => [String(v), t]), String(S.ans), { nom: "Comparer avec il y a" })}</div>`}</div>
  ${X.corps}${panier()}
  <div class="carte bs-source" data-k="bs-source"><p><b>Les prix : ${p1(c.t, { signe: true })} en un an</b>, en ${c.mois}. ${lien(c.url, "Insee")}</p><small>C’est une moyenne pour toute la France. Tes prix à toi peuvent monter plus, ou moins. Entre deux mois de novembre, je suppose une hausse régulière.</small>${IA.cherche() ? bouton(S.cherche ? "Je cherche…" : "Chercher un chiffre plus récent", "bs-chercher", { icone: S.cherche ? "loader-circle" : "search", cl: "creux", off: S.cherche }) : ""}</div></section>`;
}
/** La porte, sur le Bilan : l'aiguille en petit et une phrase. */
export function carteBoussole() {
  const sure = (l) => { const y = compteurs(l, 1); return y?.total && y.part >= SUR ? y.total : null; }, r = sure("revenus"), c = r ? null : sure("charges"), t = r || c, sens = r ? 1 : -1, reel = t && sens * t.reel, x = t && cote(reel), d = t && eur(Math.abs(t.ecart));
  if (!t && !E.actifs.length && !JSON.stringify(E.anciens || "").includes(":") && Object.values(E.mois).filter((m) => m.genere).length < 2) return ""; // le premier mois, elle n'a rien à dire de la personne : elle reste dans « Plus » et dans la loupe
  const dit = !t ? `Les prix : ${p1(leChiffre().t, { signe: true })} en un an. Et toi, tu avances ou tu recules ?` : x === "tient" ? "En un an, tu suis la hausse des prix." : r ? (x === "avance" ? `En un an, tes rentrées ont pris ${d} par mois de plus que les prix.` : `En un an, tes rentrées ont pris ${d} par mois de moins que les prix.`) : `En un an, tes charges montent ${x === "avance" ? "moins" : "plus"} vite que les prix.`;
  return `<button class="carte mc-porte bs-porte" data-k="vers-boussole" data-a="aller" data-v="boussole">${cadran(t ? angle(reel) : null, { petit: true })}<span><b>La boussole des prix</b><small>${dit}</small></span>${ico("chevron-right", 20)}</button>`;
}

// --- l'histoire du prix d'une ligne ---
const TRIM = (t) => `${t.slice(-1) === "1" ? "1er" : `${t.slice(-1)}e`} trimestre ${t.slice(0, 4)}`;
/** Un loyer ou une redevance : sa dernière hausse, face à l'indice des loyers. */
function motIndice(x, H) {
  const [t, , v] = LOYERS.trimestres.at(-1), a = H.at(-2), b = H.at(-1), q = a && b ? indice(x, a.montant, b.montant, b.des, b.apres) : null;
  return `<p class="aide${q?.t ? " bs-ok" : ""}">${ico(q?.t ? "circle-check" : "house", 16)} <span>${q?.t ? `Cette hausse suit l’indice des loyers du ${TRIM(q.t)} (${pct(q.v, { d: 2, signe: true })}), au centime près.` : q?.trop ? `C’est plus que l’indice des loyers de l’année (${pct(q.trop, { d: 2, signe: true })} au plus). Ton bail ou ton avis d’échéance dit comment c’est calculé.` : `L’indice des loyers : ${pct(v, { d: 2, signe: true })} en un an au ${TRIM(t)}. Ton bail dit si ce loyer le suit, et à quel trimestre.`} ${lien(LOYERS.regle, "La règle")}</span></p>`;
}
/** Le même bloc dans la fiche d'une ligne et dans la boussole. */
export function histoirePrix(l, x, { duel = false, uni = false } = {}) {
  const k = Object.keys(E.mois).sort().at(-1); if (!k || (!(x.montant > 0) && !x.fini) || x.unefois) return ""; const H = histoire(E, l, x, k), // un changement déjà préparé pour le mois prochain se voit aussi
    A = [...changements(H), ...sansMontant(E, l, x, k)].sort((a, b) => (a.des < b.des ? -1 : 1)).slice(-8).reverse(), max = Math.max(...A.map((y) => y.montant || 0), 1), un = H[0], de = H.at(-1), change = un && de && un.montant !== de.montant, prix = change ? hausse(un.des, dernier(plus()) > un.des ? dernier(plus()) : un.des, plus()) : 0;
  return `<div class="bs-h" data-k="bs-h">${A.length ? `<div class="bs-annees">${A.map((y) => !y.montant ? `<div class="vide" data-k="an-${y.des}"><b>${y.an}</b><span></span><em>${y.inconnu ? "inconnu" : "aucun"}</em><small>${y.note ? h(y.note) : `en ${moisNom(y.des)}`}</small></div>` : `<div data-k="an-${y.des}"><b>${y.an}</b><span><i style="width:${Math.max(8, (y.montant / max) * 100).toFixed(1)}%"></i></span><em>${eur(y.montant)}</em><small class="${y.d > 0 ? "monte" : y.d < 0 ? "baisse" : ""}">${y.d ? `${eur(y.d, { signe: true })} (${p1(y.pct, { signe: true })})${y.entre ? `, entre ${moisNom(y.entre[0], { annee: true })} et ${moisNom(y.entre[1], { annee: true })}` : ` en ${moisNom(y.des)}`}` : `premier ${l === "revenus" ? "montant" : "prix"} connu`}${y.note ? `<span class="n">${h(y.note)}</span>` : ""}</small></div>`).join("")}</div>` : ""}
  ${change && !x.fini && !uni && !(duel && H.length < 3) && un.des <= decaler(dernier(plus()), -6) ? `<p>Depuis ${moisNom(un.des, { annee: true })} : <b>${p1((de.montant / un.montant - 1) * 100, { signe: true })}</b>. Les prix : ${p1(prix, { signe: true })}.</p>` : ""}${l === "charges" && estIndexe(x) ? motIndice(x, H) : ""}<button class="lien" data-a="bs-ancien" data-l="${l}" data-v="${h(x.id)}">${ico("plus", 16)} Noter un ancien ${l === "revenus" ? "montant" : "prix"}</button></div>`;
}
/** Dans la fiche d'une ligne : replié, une ligne suffit. */
export const detailPrix = (l, x) => { const t = histoirePrix(l, x); return t && `<div class="dets bs-dets"><details class="det" data-k="bs-det"><summary><span>L’histoire de ce ${l === "revenus" ? "montant" : "prix"}</span>${ico("chevron-down", 18)}</summary>${t}</details></div>`; };
const fini = (v) => { const f = finis(E).find((y) => y.id === v); return f && { ...f, montant: 0, fini: true }; };
const laLigne = (l, v) => { const m = E.mois[leMois()]; return [...(m?.[l] || []), ...(m?.dort?.[l] || [])].find((y) => y.id === v) || M()?.[l]?.find((y) => y.id === v) || (l === "revenus" ? fini(v) : undefined); };
/** Ce groupe à chaque date comparée, puis maintenant : le total, et ses morceaux. Une date où il manque un morceau ne donne pas de total. */
function histoireUnie(l, v) {
  const k = leMois(), C = ANS.map(([n]) => comparer(E, l, k, n, plus())), y0 = C[0].L.find((z) => z.id === v), R = C.map((c) => ({ le: c.avantLe, y: c.L.find((z) => z.id === v) })).filter(({ y }) => y?.avant || y?.inconnue).map(({ le, y }) => ({ le, v: y.avant, X: y.uni.map((x) => [x.nom, x.avant]) })), A = [{ le: k, v: y0.ici, X: y0.uni.map((x) => [x.nom, x.ici]), ici: true }, ...R], max = Math.max(...A.map((a) => a.v || 0), 1);
  return R.length ? `<div class="bs-h" data-k="bs-hu"><div class="bs-annees">${A.map((a) => `<div class="${a.v ? "" : "vide"}" data-k="hu-${a.le}"><b>${a.le.slice(0, 4)}</b><span>${a.v ? `<i style="width:${Math.max(8, (a.v / max) * 100).toFixed(1)}%"></i>` : ""}</span><em>${a.v ? eur(a.v) : "inconnu"}</em><small>${a.X.filter(([, m]) => m).map(([n, m]) => `${h(n)} ${eur(m)}`).join(" + ")}</small></div>`).join("")}</div></div>` : "";
}
const duel = (l, y, n, accord = l === "revenus" ? "Cette rentrée" : "Cette charge") => (y?.avant && !y.fini ? `<div class="bs-duel"><span><small>${accord}</small><b>${p1(y.brut, { signe: true })}</b></span><i>${pile(y) ? "=" : y.ecart > 0 ? "&gt;" : "&lt;"}</i><span><small>Les prix</small><b>${p1(y.prix, { signe: true })}</b></span></div><p class="doux">${y.depuis ? `Depuis ${moisNom(y.depuis, { annee: true })}` : `En ${unAn(n)}`}. ${pile(y) ? (y.uni ? "Elles suivent les prix." : "Elle suit les prix.") : Math.abs(y.ecart) < 50 ? "Moins de 50 centimes d’écart par mois avec la hausse des prix." : `Soit ${eur(Math.abs(y.ecart))} ${y.ecart > 0 ? "de plus" : "de moins"} par mois que si ${y.uni ? "elles avaient" : "elle avait"} suivi les prix.`}</p>` : "");
/** Des lignes réunies : le total face aux prix, puis chaque morceau. */
function ficheUnie(l, v) {
  const c = compteurs(l), y = c?.L.find((z) => z.id === v); if (!y?.uni) return feuille("La boussole", "<p>Ces lignes ne sont plus réunies.</p>");
  return feuille(h(y.nom), `${duel(l, y, c.n, "Ensemble")}<div class="liste bs-dedans">${y.uni.map((x) => `<button class="ligne act" data-k="du-${h(x.id)}" data-a="bs-ligne" data-l="${l}" data-v="${h(x.id)}"><span class="l-nom">${h(x.nom)}<small>${x.absente ? "n’existait pas" : x.avant === null ? "ancien montant inconnu" : `${vieux(x)} : ${eur(x.avant)}`}</small></span><b>${x.fini ? "arrêté" : eur(x.ici)}</b>${ico("chevron-right", 18)}</button>`).join("")}</div>${histoireUnie(l, v)}<p class="aide">${ico("info", 16)} <span>Ces lignes se comparent comme une seule. Dans tes mois, chaque versement garde sa ligne.</span></p>${champ("Leur nom ensemble", `<input class="saisie" data-c="bs-uni-nom" data-v="${h(v)}" maxlength="40" value="${h(y.nom)}" aria-label="Le nom de ces lignes réunies">`)}`, { pied: bouton("Séparer", "bs-uni-oter", { icone: "x", cl: "creux", d: { v } }) });
}
/** Choisir avec quoi réunir une ligne. */
function feuilleUnir() {
  const l = F.l, L = compteurs(l)?.L || [], x = compteurs(l)?.lignes.find((y) => y.id === F.v); if (!x) return feuille("Réunir", ""); const T = L.filter((y) => y.id !== x.id);
  return feuille("Réunir des lignes", `<p class="doux">Une aide versée en deux morceaux, un salaire qui a changé d’employeur : ensemble, la comparaison avec avant est juste. Tes mois ne changent pas.</p><div class="champ"><span class="et">« ${h(x.nom)} » avec</span><div class="puces">${T.map((y) => `<button class="puce ${F.U.includes(y.id) ? "on" : ""}" data-a="bs-uni-choix" data-v="${h(y.id)}" aria-pressed="${F.U.includes(y.id)}">${h(y.nom)}</button>`).join("")}</div></div>${champ("Leur nom ensemble", texte("bs-uni-n", F.n, { ph: nomUni(), max: 40, nom: "Le nom de ces lignes réunies" }))}`, { pied: bouton("Réunir", "bs-uni-ok", { icone: "check", off: !F.U.length }) });
}
const nomUni = () => { const c = compteurs(F.l), N = [c.lignes.find((y) => y.id === F.v), ...c.L.filter((y) => F.U.includes(y.id))].filter(Boolean).map((y) => y.nom); return (N.length > 1 ? `${N.slice(0, -1).join(", ")} et ${N.at(-1)}` : "Exemple : mon aide").slice(0, 40); };
const pile = (y) => Math.abs(y.brut - y.prix) < 0.25;
function ficheLigne(l, v) {
  const x = laLigne(l, v); if (!x) return feuille("La boussole", "<p>Cette ligne n’existe plus.</p>"); const c = compteurs(l), y = c?.lignes.find((z) => z.id === v), n = S.ans, g = c?.L.find((z) => z.uni?.some((w) => w.id === v)), avec = g ? `<p class="aide">${ico("info", 16)} <span>Comptée avec « ${h(g.nom)} ». Seule, elle ne dit rien : c’est le total qui se compare.</span></p>` : c?.L.length > 1 ? `<button class="lien" data-a="bs-unir" data-l="${l}" data-v="${h(v)}">${ico("layers", 16)} Réunir avec une autre ${l === "revenus" ? "rentrée" : "charge"}</button>` : "";
  if (x.fini) return feuille(h(x.nom), `<p class="doux">Ce revenu s’est arrêté : il ne compte plus dans tes mois, seulement dans la comparaison avec avant.${y?.avant ? ` En ${moisNom(y.depuis || c.avantLe, { annee: true })}, il rapportait ${eur(y.avant)} par mois.` : ""}</p>${histoirePrix(l, x)}${avec}${champ("Son nom", `<input class="saisie" data-c="bs-fini-nom" data-v="${h(v)}" maxlength="40" value="${h(x.nom)}" aria-label="Le nom de ce revenu">`)}`, { pied: bouton("Supprimer", "bs-fini-oter", { icone: "trash-2", cl: "creux", d: { v } }) });
  return feuille(h(x.nom), `${g ? avec : duel(l, y, n)}${histoirePrix(l, x, { duel: !!y?.avant, uni: !!g })}${g ? "" : avec}${l === "charges" ? lienRevoir(x.id) : ""}`, { pied: bouton("Modifier la ligne", "bs-modifier", { icone: "pencil", cl: "creux", d: { l, v } }) });
}
// Un ancien prix : l'année, le montant. Rien d'autre.
function feuilleAncien() {
  const x = laLigne(F.l, F.v); if (!x) return feuille("Un ancien prix", ""); const an = +auj().slice(0, 4), H = histoire(E, F.l, x, leMois());
  return feuille("Un ancien prix", `<p class="doux">« ${h(x.nom)} », c’était combien ?</p><div class="champ"><span class="et">En</span><div class="puces">${[0, 1, 2, 3, 4, 5].map((i) => an - i).map((a) => `<button class="puce ${F.an === a ? "on" : ""}" data-a="bs-an" data-v="${a}" aria-pressed="${F.an === a}">${a === an ? `Début ${a}` : a}</button>`).join("")}</div></div>${champ("Montant", montant("bs-prix", F.m, { gros: true, focus: true, ph: eur(prixA(H, `${F.an}-12`) ?? (x.montant || H[0]?.montant || 0)).replace(/[^\d,]/g, ""), nom: "Ancien montant" }), x.tous > 1 ? "À chaque paiement." : "Par mois.")}<button class="lien" data-a="bs-ancien-inconnu">Je ne sais pas combien</button>`, { pied: bouton("Garder", "bs-ancien-ok", { icone: "check" }) });
}
// « Pareil » : le plus vieux prix que le site connaît, pas celui d'un contrat changé depuis.
const connu = (x) => x.H[0]?.montant ?? x.prixIci;
// Toutes les lignes d'un coup : « et il y a un an ? » Un champ vide veut dire « je ne sais pas », jamais zéro : pour une ligne qui n'existait pas, il y a un bouton.
const ditAvant = (x) => (F.V[x.id] !== undefined ? F.V[x.id] : x.absente ? 0 : x.prixAvant);
function feuilleAvant() {
  const l = F.l, c = compteurs(l); if (!c) return feuille("Avant", ""); const quand = moisNom(c.avantLe, { annee: true });
  return feuille(`Et en ${quand} ?`, `<p class="doux">Tu ne sais plus ? Laisse vide : la ligne ne comptera pas.</p>${c.lignes.filter((x) => ditAvant(x) === null && !x.fini).length > 2 ? `<button class="lien" data-a="bs-tout-pareil">${ico("check-check", 18)} Tout était pareil, je corrige ce qui a changé</button>` : ""}<div class="bs-avant">${c.lignes.map((x) => `<div class="bs-q" data-k="q-${h(x.id)}"><span><b>${h(x.nom)}</b><small>${x.fini ? "arrêté depuis" : `${eur(x.prixIci)} aujourd’hui`}</small></span>${montant("bs-q", ditAvant(x) || null, { ph: "?", nom: `${x.nom} en ${quand}`, d: { v: x.id } })}<div class="puces">${ditAvant(x) !== null || (x.fini && !connu(x)) ? "" : `<button class="puce" data-a="bs-pareil" data-v="${h(x.id)}">${connu(x) === x.prixIci ? "Pareil" : eur(connu(x))}</button>`}<button class="puce ${ditAvant(x) === 0 ? "on" : ""}" data-a="bs-pasla" data-v="${h(x.id)}" aria-pressed="${ditAvant(x) === 0}">N’existait pas</button></div></div>`).join("")}</div>${l === "revenus" ? `<button class="lien" data-a="bs-fini-neuf">${ico("plus", 16)} Ajouter un revenu qui s’est arrêté</button>` : ""}`, { pied: bouton("Lancer l’aiguille", "bs-avant-ok", { icone: "check" }) });
}
// Un revenu qui s'est arrêté : son nom, et ce qu'il rapportait à la date comparée. Il entre dans l'histoire, jamais dans un mois.
function feuilleFini() {
  const quand = moisNom(decaler(leMois(), -12 * S.ans), { annee: true });
  return feuille("Un revenu qui s’est arrêté", `<p class="doux">Un ancien salaire, une allocation finie… Sans lui, la comparaison avec avant serait fausse.</p>${champ("Son nom", texte("bs-fn", F.n, { ph: "Exemple : ancien salaire", max: 40, focus: true, nom: "Le nom de ce revenu" }))}${champ(`Par mois, en ${quand}`, montant("bs-fm", F.fm, { gros: true, nom: `Montant par mois en ${quand}` }), "Tu pourras noter d’autres années après.")}`, { pied: bouton("Ajouter", "bs-fini-ok", { icone: "check" }) });
}
const lu = (f) => (d, el) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", v !== null && !(v >= 0)); if (v === null || v >= 0) f(v, d); };
const MOT_PRIX = `Cherche sur le site de l'Insee (insee.fr), et nulle part ailleurs, la dernière hausse sur un an de l'indice des prix à la consommation en France, ensemble des ménages, dans une publication aux résultats définitifs.
Réponds seulement par cette ligne, sans rien d'autre, avec le vrai chiffre trouvé :
PRIX | hausse sur un an en pour cent | mois au format AAAA-MM | adresse de la page
Si tu ne le trouves pas sur ce site, réponds seulement : RIEN.`;

agir({
  "bs-cap": (d) => { S.cap = d.o; vibrer(8); rendre(); }, "bs-ans": (d) => { S.ans = +d.o; vibrer(8); rendre(); }, "bs-panier": (d) => { S.panier = +d.o; vibrer(8); rendre(); },
  "bs-depuis": (d) => { const x = dateDe(+d.v), r = photo(); maj(() => { E.placeDepuis = E.placeDepuis === x ? null : x; }); vibrer(8); dire("Noté, à peu près", { annuler: r }); },
  "bs-noter": (d) => { E.courant === leMois() || maj(() => { E.courant = leMois(); }); aller("etape", { v: d.v }); },
  "bs-ligne": (d) => (unis(E, d.l).some((g) => g.id === d.v) ? ouvrir("bs-uni", () => ficheUnie(d.l, d.v), { petite: true }) : ouvrir("bs-ligne", () => ficheLigne(d.l, d.v), { petite: true })),
  "bs-unir": (d) => { Object.assign(F, { l: d.l, v: d.v, U: [], n: "" }); ouvrir("bs-unir", feuilleUnir, { petite: true }); }, "bs-uni-choix": (d) => { F.U = F.U.includes(d.v) ? F.U.filter((y) => y !== d.v) : [...F.U, d.v]; vibrer(6); rendre(); }, "bs-uni-n": (d, el) => { F.n = el.value.slice(0, 40); },
  "bs-uni-ok": () => { if (!F.U.length) return; const r = photo(), n = (F.n || "").trim() || nomUni(), v = id(); maj(() => reunir(E, F.l, [F.v, ...F.U], n, v)); fermer("bs-unir"); fermer("bs-ligne"); vibrer(); dire("Réunies : elles se comparent ensemble", { annuler: r }); },
  "bs-uni-nom": (d, el) => { const n = el.value.trim().slice(0, 40); if (n) maj(() => { E.unis = E.unis.map((g) => (g.id === d.v ? { ...g, nom: n } : g)); }); },
  "bs-uni-oter": (d) => { const r = photo(); maj(() => separer(E, d.v)); fermer("bs-uni"); dire("Séparées", { annuler: r }); },
  "bs-modifier": (d) => { fermer("bs-ligne"); fermer("bs-uni"); const k = leMois(); if (E.courant !== k) maj(() => { E.courant = k; }); faire("ligne-ouvrir", { l: d.l, v: d.v }); },
  "bs-ancien": (d) => { Object.assign(F, { l: d.l, v: d.v, an: +auj().slice(0, 4) - 1, m: null }); ouvrir("bs-ancien", feuilleAncien, { petite: true }); }, "bs-an": (d) => { F.an = +d.v; vibrer(6); rendre(); }, "bs-prix": lu((v) => { F.m = v; }),
  "bs-ancien-ok": (d, el) => { if (!(F.m > 0)) { secouer(el); return dire("Il manque le montant.", { ton: "non" }); } const r = photo(); maj(() => noterAncien(E, F.l, F.v, `${F.an}-01`, F.m)); fermer("bs-ancien"); dire("Noté dans son histoire", { annuler: r }); },
  "bs-avant": (d) => { Object.assign(F, { l: d.v, V: {} }); ouvrir("bs-avant", feuilleAvant); }, "bs-q": lu((v, d) => { F.V[d.v] = v; }), "bs-pareil": (d) => { const x = laLigne(F.l, d.v); const y = compteurs(F.l).lignes.find((z) => z.id === d.v); F.V[d.v] = y ? connu(y) : x?.montant; vibrer(6); rendre(); },
  "bs-pasla": (d) => { const x = compteurs(F.l).lignes.find((z) => z.id === d.v); F.V[d.v] = x && ditAvant(x) === 0 ? null : 0; vibrer(6); rendre(); },
  "bs-ancien-inconnu": () => { const r = photo(); maj(() => noterAncien(E, F.l, F.v, `${F.an}-01`, "inconnu")); fermer("bs-ancien"); dire("Noté : inconnu, donc pas compté", { annuler: r }); },
  "bs-fini-neuf": () => { Object.assign(F, { n: "", fm: null }); ouvrir("bs-fini", feuilleFini, { petite: true }); }, "bs-fn": (d, el) => { F.n = el.value.slice(0, 40); }, "bs-fm": lu((v) => { F.fm = v; }),
  "bs-fini-ok": (d, el) => { const n = (F.n || "").trim(); if (!n || !(F.fm > 0)) { secouer(el); return dire(n ? "Il manque le montant." : "Donne-lui un nom.", { ton: "non" }); } const r = photo(), k = decaler(leMois(), -12 * S.ans), v = id(); maj(() => { E.finis = [...finis(E), { id: v, nom: n, icone: "clock" }]; noterAncien(E, "revenus", v, k, F.fm); }); fermer("bs-fini"); vibrer(); dire("Ajouté. La comparaison en tient compte", { annuler: r }); },
  "bs-fini-nom": (d, el) => { const n = el.value.trim().slice(0, 40); if (n) maj(() => { E.finis = finis(E).map((f) => (f.id === d.v ? { ...f, nom: n } : f)); }); },
  "bs-fini-oter": (d) => { const r = photo(); maj(() => { E.finis = finis(E).filter((f) => f.id !== d.v); if (!E.finis.length) delete E.finis; separer(E, d.v); const T = { ...E.anciens }; delete T[cleLigne("revenus", d.v)]; E.anciens = T; }); fermer("bs-ligne"); dire("Supprimé", { annuler: r }); },
  "bs-tout-pareil": () => { for (const x of compteurs(F.l).lignes) if (F.V[x.id] === undefined && !x.fini && !x.absente && x.prixAvant === null) F.V[x.id] = connu(x); vibrer(6); rendre(); },
  "bs-avant-ok": (d, el) => { const T = compteurs(F.l).lignes, dit = ditAvant, L = T.filter((x) => F.V[x.id] !== undefined || (dit(x) === null && !x.inconnue)), r = photo(), k = decaler(leMois(), -12 * S.ans); maj(() => L.forEach((x) => noterAncien(E, F.l, x.id, k, dit(x) ?? "inconnu"))); fermer("bs-avant"); vibrer(); dire(T.some((x) => dit(x) > 0) ? "L’aiguille est réglée" : "Noté. L’aiguille attend un an de recul.", { annuler: r }); },
  "bs-chercher": async () => { if (S.cherche) return; S.cherche = true; rendre(); let x = null; try { const r = await IA.chercher(MOT_PRIX); x = lirePrix(r?.texte, r?.sources); } catch { /* pas de réponse : le chiffre d'avant reste */ } S.cherche = false; if (x && x.mois > dernier(plus()) && x.mois <= auj().slice(0, 7)) { const r = photo(); maj(() => { E.prixLus = { t: x.t, mois: x.mois, page: x.page }; }); dire(`Prix de ${moisNom(x.mois)} : ${p1(x.t, { signe: true })} en un an`, { annuler: r }); } else { rendre(); dire(`Rien de plus récent que ${moisNom(dernier(plus()), { annee: true })}.`); } },
});
