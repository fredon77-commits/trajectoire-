import { E, M, abonner, auChangement, auj } from "../etat.js";
import { synthese } from "../calculs/patrimoine.js";
import { somme } from "../calculs/budget.js";
import { bouclier } from "../calculs/performance.js";
import { tauxDe } from "../calculs/rapporte.js"; import { tableauFrais } from "../calculs/frais.js";
import { lignes, position } from "./periodes.js";
import { revenu } from "../calculs/revenu.js";
import { projection, objectif, credit, capitaliser, borner, effort, creditsConnus, rendementVoulu, retraits, rapprocher } from "../calculs/simulations.js";
import { FISCAL } from "../contenu/taux.js";
import { GROUPES } from "../contenu/classes.js";
import { h, ico, eur, euros, pct, agir, aller, pluie, rendre, nav, nombre, inter, vibrer, pluriel, data, bouton, barre } from "../ui.js";
import { courbe, empile } from "./graphes.js";
import { vueRevenu, barreRevenu, COMBIEN, QUAND, dureeDite, dansMois } from "./simuler-revenu.js";
import { taxeur, carteBrutNet } from "./simuler-net.js";
import { regimeDe } from "../calculs/net.js"; import { viserNet } from "../calculs/net-futur.js"; import { surGain } from "../calculs/impot-contrat.js"; import { gainsVentes } from "../calculs/fiche.js"; import { opsDe, aParts } from "../calculs/mouvements.js"; import { impotVentesDe } from "../calculs/fiscal-crypto.js"; import { foyers } from "../calculs/profil.js"; import { instantane } from "../services/cours.js";
import { cols } from "../grand.js";
import { CASES, SECTIONS } from "../calculs/sections-ia.js";
import { vueChaine, enchainer } from "./simuler-chaine.js";
import { baguetteDe } from "./avec-ia.js";

// Les six calculs de la page « Mon patrimoine », plus l'emprunt, et de quoi les mettre à la suite. nom : la pastille. dit : la phrase sous le titre.
const OUTILS = [
  { id: "projection", nom: "Projection", dit: "Ce que deviennent ton capital et tes versements, année après année." },
  { id: "revenu", nom: "Me verser un revenu", dit: "Tu investis, puis tu te verses un revenu tout en continuant à investir. Change une case : tout se recalcule." },
  { id: "objectif", nom: "Objectif", dit: "Combien verser, combien de temps, ou quel rendement pour atteindre une somme." },
  { id: "retrait", plus: true, nom: "Retraits", dit: "Combien de temps ton capital pourrait te verser un revenu." },
  { id: "equilibre", plus: true, nom: "Répartir", titre: "Répartir mon versement", dit: "Où irait ton prochain versement pour te rapprocher des parts que tu choisis, sans rien vendre." },
  { id: "bouclier", plus: true, nom: "Argent récupéré", dit: "La part de ta mise que tes ventes t’ont déjà rendue, sur un placement." },
  { id: "credit", nom: "Emprunter", titre: "Emprunter pour un logement", dit: "La mensualité, le coût total et la part de tes revenus." },
  { id: "chaine", nom: "Enchaîner", titre: "Enchaîner des étapes", dit: "Un objectif, puis un revenu, puis un autre objectif… Chaque étape part de là où la précédente s’arrête." },
];
// Les valeurs d'un outil : un exemple, remplacé par les chiffres de la personne quand ils existent, puis par ce qu'elle tape.
// Le versement mensuel n'a pas d'exemple : il vient du plan qu'elle a écrit, ou elle l'écrit ici.
const EXEMPLE = {
  projection: { capital: 0, versement: null, annees: 10, taux: 5, frais: 0.5, hausse: 0 }, objectif: { cible: 100000, capital: 0, versement: null, annees: 10, taux: 4.5 },
  revenu: { capital: 0, versement: null, taux: 5, frais: 0.5, debut: 10, cible: 200000, pct: 4, retrait: 800, suite: null, pendant: 20, inflation: 2, voulu: 1000 }, retrait: { capital: 50000, retrait: 500, taux: 3, inflation: 2 },
  equilibre: { versement: null }, bouclier: { mise: 1000, recu: 350, gain: null }, credit: { montant: 200000, annees: 20, taux: 3.5, assurance: 0.3, revenus: 0, autres: 0 },
};
const PERSO = new Set(["montant", "cible", "taux", "frais", "pct", "retrait", "inflation", "voulu", "mise", "recu"]); // les chiffres qui méritent l'étiquette « exemple »
const S = {}, vider = () => Object.assign(S, { tape: {}, limite: null, sans: {}, loyer: false, quand: "date", combien: "depart", parts: false, ligne: null, venu: {}, plus: false });
vider(); auChangement(vider); // aucun chiffre ne passe de la démo aux vraies données
const ronds = (c) => Math.round(c / 100), deux = (x) => Math.round(x * 100) / 100;
const DORT = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]); // l'argent de tous les jours n'est pas placé
const places = () => synthese(E.actifs).lignes.filter((l) => l.c.financier && !l.c.dette && !DORT.has(l.c.id) && l.valeur > 0), enAttente = () => somme(synthese(E.actifs).lignes.filter((l) => l.c.id === "especes-titres" && l.valeur > 0), (l) => l.valeur);
// Ce que la personne verse chaque mois : les lignes de son plan, hors crédits. Un plan « une seule fois » ne revient pas.
const duPlan = () => { const p = M()?.plan; return !p || p.rythme === "une" ? 0 : somme(p.lignes.filter((l) => l.poche !== "dette" && l.montant > 0), (l) => l.montant); };
/** Les familles qu'elle possède, de la plus grosse à la plus petite. */
const familles = () => { const G = new Map(); for (const l of places()) G.set(l.c.groupe, (G.get(l.c.groupe) || 0) + l.valeur); return [...G].map(([id, valeur]) => ({ id, valeur, nom: id === "disponible" ? "Livrets" : GROUPES.find((g) => g.id === id)?.nom || id })).sort((a, b) => b.valeur - a.valeur); };
/** Ses frais notés dans « Frais », rapportés à tout ce qui est placé. Une ligne sans frais noté garde ceux de l'exemple, et l'écran le dit. Null si rien n'est noté. */
function mesFrais(L, place, ex) {
  const T = tableauFrais(E, lignes("tout", "tous")); if (!T.pf.some((g) => g.contrat.note || g.lignes.some((l) => l.f))) return null;
  const D = new Map(T.pf.flatMap((g) => g.lignes.map((l) => [l.id, l]))); let mixte = false;
  const pris = somme(L, (l) => { const f = D.get(l.a.id); if (!f) return 0; if (f.t === null) { mixte = true; return (l.valeur * ex) / 100; } return (f.an || 0) + (f.contrat || 0); }) + somme(T.pf, (g) => g.contrat.fixe || 0);
  return { frais: deux((pris / place) * 100), mixte };
}
/** Les placements dont une vente a déjà rendu de l'argent. */
const rendus = () => bouclier(places().map((l) => position(l.a.id)).filter(Boolean)).lignes.filter((x) => x.recupere > 0);
// Une page lit ses chiffres dix fois : ils ne se calculent qu'une fois par passage. Tout changement les efface.
const lu = new Map(), oublier = () => lu.clear(); auChangement(oublier); abonner(oublier);
function miennes(o) { const k = `${o} ${S.ligne}`; if (!lu.has(k)) { if (!lu.size) queueMicrotask(oublier); lu.set(k, desTiens(o)); } return lu.get(k); }
function desTiens(o) {
  const m = M(), r = {}, plan = ["projection", "objectif", "revenu", "equilibre"].includes(o) ? duPlan() : 0; if (plan > 0) r.versement = ronds(plan);
  if (["projection", "objectif", "revenu", "retrait"].includes(o)) { const L = places(), place = somme(L, (l) => l.valeur); if (place > 0) r.capital = ronds(place);
    // Un livret grandit à son taux, sans frais, jamais à celui de l'exemple. Le reste prend les chiffres de l'exemple, et l'écran le dit.
    const T = L.map((l) => { const p = position(l.a.id); return (p && tauxDe(p)?.taux) ?? null; }), su = T.some((t) => t !== null); if (su) { r.taux = deux(L.reduce((t, l, i) => t + l.valeur * (T[i] ?? EXEMPLE[o].taux), 0) / place); if (T.includes(null)) r.mixte = true; if (EXEMPLE[o].frais !== undefined) r.frais = deux((somme(L.filter((_, i) => T[i] === null), (l) => l.valeur) / place) * EXEMPLE[o].frais); }
    const f = place > 0 && EXEMPLE[o].frais !== undefined ? mesFrais(L, place, EXEMPLE[o].frais) : null; if (f) { r.frais = f.frais; r.fraisSus = !f.mixte; } }
  if (o === "credit" && m) { const x = somme(m.revenus.filter((y) => !y.unefois), (y) => y.montant); if (x > 0) r.revenus = ronds(x); }
  if (o === "equilibre") { const F = familles(), T = somme(F, (f) => f.valeur); for (const f of F) r[`p-${f.id}`] = (f.valeur / T) * 100; }
  if (o === "bouclier") { const L = rendus(), x = L.find((y) => y.p.id === S.ligne) || L[0]; if (x) { r.mise = x.mise / 100; r.recu = x.recupere / 100; } }
  return r;
}
function valeurs(o) { const v = { ...EXEMPLE[o], ...miennes(o), ...S.tape[o] }; if (o === "revenu" && v.suite === null) v.suite = v.versement; return v; }

const affiche = (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const MIEN = { revenus: "tes revenus du mois", taux: "le taux de tes livrets", frais: "tes livrets", versement: "ton plan" };
/** Une case : son nom, son unité, ses limites. La valeur hors limites est ramenée dedans, et la case le dit. */
const caseDe = (o, k, nom, unite, min, max) => {
  const v = valeurs(o)[k] ?? null, X = miennes(o), tape = S.tape[o]?.[k] !== undefined, mien = !tape && X[k] !== undefined, cache = mien && E.reglages.discret && unite === "€", exemple = !tape && (!mien || (k === "taux" && X.mixte) || (k === "frais" && (X.fraisSus === undefined ? X.mixte : !X.fraisSus))) && PERSO.has(k), lim = S.limite?.o === o && S.limite.k === k ? S.limite.texte : "";
  const etiq = exemple ? `<small class="etiq">exemple</small>` : mien ? `<small class="etiq moi">${k.startsWith("p-") ? "aujourd’hui" : k === "frais" && X.fraisSus ? "tes frais notés" : MIEN[k] || "tes chiffres"}</small>` : "";
  return `<div class="sim-case" data-k="${o}-${k}"><label for="s-${o}-${k}"><span>${nom}</span>${etiq}</label><span class="euro"><input id="s-${o}-${k}" inputmode="decimal" autocomplete="off" maxlength="12" value="${cache || v === null ? "" : affiche(v)}"${cache ? ' placeholder="•••"' : v === null ? ' placeholder="À écrire"' : ""}${data({ i: "sim", c: "sim-fin", o, k, min, max, u: unite })}><b>${unite}</b></span>${lim ? `<small class="limite" role="status">${lim}</small>` : k === "capital" && mien && !cache && enAttente() >= 100 ? `<small class="doux">Sans les ${eur(enAttente(), { rond: true })} en attente dans tes portefeuilles.</small>` : ""}</div>`;
};
const MAX = 1e8, cases = (...L) => `<div class="sim-cases">${L.join("")}</div>`, etape = (t) => `<h3 class="sim-tout">${t}</h3>`;
const choix = (a, L, on, nom) => `<div class="puces sim-tout" role="group" aria-label="${nom}">${L.map(([v, t]) => `<button type="button" class="puce ${v === on ? "on" : ""}" aria-pressed="${v === on}"${data({ a, v })}>${t}</button>`).join("")}</div>`;
// Le résultat : une petite ligne, un grand chiffre, puis les faits en grille.
const grand = (nom, contenu) => `<p class="sim-nom">${nom}</p>${contenu}`, somme0 = (x) => `<b class="tres-gros" data-n="${Math.round(x) * 100}" data-rond></b>`;
const faits = (L) => `<div class="sim-faits">${L.filter(Boolean).map(([n, v, cl = ""]) => `<div><small>${n}</small><b class="${cl}">${v}</b></div>`).join("")}</div>`;
const info = (t) => `<p class="aide">${ico("info", 16)} <span>${t}</span></p>`;
const ansOu = (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.");
// L'hypothèse se lit avec le résultat, jamais en bas de page, et la phrase de prudence avec elle.
const PRUDENCE = "Un calcul, pas une promesse : tu peux gagner moins, ou perdre de l’argent.", TOT = "Si ça baisse au début, ton argent peut s’épuiser bien plus tôt.";
const hypo = (o, v, plus = "") => {
  const x = miennes(o), libre = S.tape[o]?.taux === undefined, mien = libre && x.taux !== undefined && !x.mixte, exemple = libre && !mien, frais = v.frais ? `, moins ${pct(v.frais, { d: 2 })} de frais` : "";
  return info(`${exemple ? "Un exemple, avec " : "Avec "}<b>${pct(v.taux, { d: 2 })} par an</b>${mien ? ", le taux de tes livrets aujourd’hui" : ""}${frais}${exemple && x.mixte ? ` : la moyenne de tes livrets, à leur vrai taux, et du reste, à ${pct(EXEMPLE[o].taux, { d: 1 })} pour l’exemple` : ""}, pareil chaque année. ${mien ? "Un calcul, pas une promesse : ce taux change avec le temps." : PRUDENCE}${plus ? ` ${plus}` : ""}`);
};

export function simuler() {
  oublier();
  const x = OUTILS.find((y) => y.id === nav.p.o) || OUTILS[0], o = x.id;
  return `<section class="page-outil page-sim" data-k="sim-${o}"><div class="bande sim-bande"><p>Avec tes chiffres au départ, modifiables sans rien toucher à ton patrimoine.</p><nav class="puces" aria-label="Simulateurs">${OUTILS.filter((y) => !y.plus || S.plus || x.plus).map((y) => `<button class="puce ${y.id === o ? "on" : ""}" data-a="sim-outil" data-v="${y.id}"${y.id === o ? ' aria-current="true"' : ""}>${y.nom}</button>`).join("")}${S.plus || x.plus ? "" : `<button class="puce" data-a="sim-plus" aria-expanded="false">Plus…</button>`}</nav></div><div class="sim-titre"><div class="titre-bag"><h1>${x.titre || x.nom}</h1>${SECTIONS[o]?.outil ? baguetteDe(o) : ""}</div><p class="doux">${x.dit}</p></div>${venu(o)}${VUES[o]()}</section>`;
}
// Ce que la baguette vient de remplir : la case, son chiffre, et d'où il vient. Un chiffre trouvé sur internet garde son lien.
const enClair = (c, v) => (c.unite === "€" ? euros(v) : c.unite === "%" ? pct(v, { d: 2 }) : pluriel(v, "an"));
const venu = (o) => { const L = S.venu[o]; return !L?.length ? "" : `<div class="carte sim-venu" data-k="sim-venu" role="status"><b>${ico("wand-sparkles", 18)} Rempli par la baguette</b><ul>${L.map((x) => { const c = CASES[o][x.k], n = c.nom[0].toUpperCase() + c.nom.slice(1); return `<li><span>${h(n)}</span><b>${enClair(c, x.v)}</b>${x.url || (x.dit && !/moi|dit/i.test(x.dit)) ? `<small>${h(x.dit)}${x.url ? ` <a href="${h(x.url)}" target="_blank" rel="noopener">Voir la source</a>` : ""}</small>` : ""}</li>`; }).join("")}</ul>${o === "credit" && L.some((x) => x.k === "taux" && x.url) ? `<p class="aide">${ico("info", 16)} <span>Un taux moyen n’est ni une offre, ni une promesse : le tien dépendra de ton dossier. Il ne compte ni l’assurance, ni les frais de dossier et de garantie : demande le TAEG.</span></p>` : ""}<div class="puces"><button class="puce" data-a="sim-venu-non">Remettre comme avant</button><button class="puce" data-a="sim-venu-ok">C’est bon</button></div></div>`; };
/** Le simulateur ouvert, si la baguette sait le remplir. */
export const outilOuvert = () => { const o = (OUTILS.find((x) => x.id === nav.p.o) || OUTILS[0]).id; return SECTIONS[o]?.outil ? o : null; };
/** La baguette remplit les cases d'un simulateur. Rend le nombre de cases remplies. L : [{ k, v, dit, url }] */
export function remplirCases(o, L) {
  if (!OUTILS.some((x) => x.id === o) || !L.length) return 0; const avant = { tape: { ...S.tape[o] }, quand: S.quand, combien: S.combien }; S.limite = null; for (const { k, v } of L) taper(o, k, v);
  if (o === "revenu") { const a = (k) => L.some((x) => x.k === k); if (a("cible") && a("debut")) S.quand = "deux"; else if (a("cible")) S.quand = "somme"; else if (a("debut")) S.quand = "date"; if (a("retrait")) S.combien = "fixe"; }
  S.venu[o] = L; S.venu.avant = { ...S.venu.avant, [o]: avant }; vibrer([12, 40, 20]); if (nav.page === "simuler") { nav.p = { ...nav.p, o }; rendre(); } else aller("simuler", { o }); setTimeout(() => pluie(16, document.querySelector(".sim-venu")), 80); document.scrollingElement?.scrollTo?.({ top: 0 }); return L.length;
}
// Le capital de départ vient du patrimoine tant que la personne n'a rien tapé à la place : on sait alors combien il a coûté.
const sien = (o) => S.tape[o]?.capital === undefined && miennes(o).capital !== undefined;
const suite = (o) => bouton("Et après ? Enchaîner une étape", "sim-suite", { cl: "creux", icone: "link", d: { v: o } });
// Les cases d'abord, le résultat juste après : côte à côte dès qu'il y a la place.
const page = (avant, apres) => cols(avant, `<div class="sim-res" id="sim-res">${apres}</div>`);

// Au téléphone, le résultat reste en bas tant qu'on change les cases. Dès qu'il y a la place, il est déjà à côté.
const enBas = (dit) => `<button type="button" class="sim-barre" data-a="sim-voir"><span>${dit}</span><b>Voir</b></button>`;
// Les réglages fins se rangent. Ils s'ouvrent seuls quand la personne y a écrit quelque chose.
const affiner = (o, K, nom, dedans) => `<details class="sim-plus" data-k="plus-${o}"${K.some((k) => S.tape[o]?.[k] !== undefined) ? " open" : ""}><summary>${ico("settings", 18)}<span>${nom}</span>${ico("chevron-down", 18)}</summary>${cases(...dedans)}</details>`;

// L'argent déjà récupéré sur un placement : le brut, l'impôt de ces ventes, le net. Dans un PEA ou une assurance vie, rien n'est dû tant que l'argent y reste.
function venteDe(p, v) {
  const carte = (impot, dit) => `<div class="carte sim-net" data-k="sim-net"><p class="sim-nom">Ce que tes ventes t’ont rendu</p><div class="fi-res"><span><small>Brut</small><b>${euros(v.recu)}</b></span><span><small>Impôt estimé</small><b>${impot === null ? "à compléter" : impot >= 0.5 ? `−\u00a0${euros(impot)}` : euros(0)}</b></span><span class="fort"><small>Net estimé</small><b>${impot === null ? "à compléter" : euros(v.recu - impot)}</b></span></div>${info(dit)}${bouton("Ma fiscalité", "fiscalite", { cl: "creux", icone: "landmark" })}</div>`;
  if (!p) return v.gain === null ? carte(null, "Écris la part de gain dans ce que tu as récupéré. L’impôt ne touche que le gain.") : carte(surGain(Math.min(v.gain, v.recu) * 100) / 100, `${pct(FISCAL.pfu.valeur)} sur les gains, comme sur un compte-titres.`);
  const r = regimeDe(p); if (["pea", "assurance", "per", "salariale"].includes(r)) return carte(0, "Cet argent est resté dans l’enveloppe : l’impôt attend que tu le sortes."); if (r === "crypto") { // le gain d'une vente se calcule avec toutes les cryptos de la déclaration, pas avec cette seule ligne
    const F = foyers(E), f = F.find((x) => (x.tous || x.gens).includes(p.a.qui || E.personnes[0]?.id)), impot = impotVentesDe(E, p.a.id, { qui: F.length > 1 && f?.gens.length === 1 ? f.gens[0] : null, jour: auj(), cours: instantane() });
    return impot === null ? carte(null, "Il me manque un prix, une date ou un achat sur tes cryptos. « Ma fiscalité » dit lequel.") : carte(impot / 100, impot ? "Un impôt par année de vente, sur un gain calculé avec l’ensemble de tes cryptos, comme le demande la règle officielle." : `Pas d’impôt : pas plus de ${euros(FISCAL.cryptoSeuil.valeur)} de ventes dans l’année, ou pas de gain.`);
  }
  const G = gainsVentes(opsDe(p.a), aParts(p.a)), g = opsDe(p.a).filter((x) => x.t === "vente").map((x) => G[x.id]);
  return g.some((x) => x === null || x === undefined) ? carte(null, "Le prix d’achat manque sur une de ces ventes.") : r !== "titres" ? carte(null, "Ce type de placement a sa propre règle. Elle est dans « Ma fiscalité ».") : carte(surGain(somme(g, (x) => x)) / 100, "Un impôt par année de vente, sur les gains moins les pertes.");
}
const VUES = {
  projection() {
    const o = "projection", v = valeurs(o), r = projection({ ...v, versement: v.versement ?? 0 }), rien = !v.capital && !v.versement, T = rien ? null : taxeur({ mien: sien(o), capital: v.capital, apports: r.verse - v.capital }), taxe = T ? T.impot({ retrait: r.final, valeur: r.final, verse: r.verse - v.capital + T.mise, mois: v.annees * 12 }) : 0;
    return page(cases(caseDe(o, "capital", "Capital de départ", "€", 0, MAX), caseDe(o, "versement", "Versement par mois", "€", 0, MAX), caseDe(o, "annees", "Durée", "ans", 1, 60), caseDe(o, "taux", "Rendement par an", "%", -50, 50)) + affiner(o, ["frais", "hausse"], "Affiner : frais, hausse des versements", [caseDe(o, "frais", "Frais par an", "%", 0, 10), caseDe(o, "hausse", "Hausse des versements par an", "%", 0, 50)]) + (rien ? "" : enBas(`<b>${euros(r.final)}</b> dans ${pluriel(v.annees, "an")}, environ`)),
      rien ? info("Écris ce que tu as déjà, ou combien tu verses par mois : le calcul s’affiche ici.") : `${grand(`Dans ${pluriel(v.annees, "an")}, environ`, somme0(r.final))}${v.versement === null ? info("Pour l’instant, je compte sans rien verser de plus. Écris combien tu verses par mois.") : ""}${hypo(o, v)}
      ${carteBrutNet(T, { titre: `Si tu sortais tout dans ${pluriel(v.annees, "an")}`, brut: r.final, impot: taxe, mois: v.annees * 12 })}
      ${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: r.points.map((p) => ({ x: p.an, y: p.valeur })) }, { nom: "Versé", serie: 2, valeurs: r.points.map((p) => ({ x: p.an, y: p.verse })) }], { demi: true, x: ansOu })}
      ${faits([["Total versé", euros(r.verse)], ["Gain estimé", euros(r.gain, { signe: true }), r.gain < -0.5 ? "moins" : ""], ["Frais", euros(r.frais)]])}
      ${suite(o)}`);
  },
  revenu() {
    const o = "revenu", v = valeurs(o), rien = !v.capital && !v.versement, x = { ...v, versement: v.versement ?? 0, suite: v.suite ?? 0 }, mode = { quand: S.quand, combien: S.combien };
    if (!rien) { const d = revenu(x, mode).debut || 0, T = taxeur({ mien: sien(o), capital: v.capital, apports: x.versement * d }); Object.assign(x, { mise: T.mise, T, taxe: (y) => T.impot(y) }); }
    return page(`${cases(etape("1. Tu investis"), caseDe(o, "capital", "Capital de départ", "€", 0, MAX), caseDe(o, "versement", "Versement par mois", "€", 0, MAX), caseDe(o, "taux", "Rendement par an", "%", -50, 50), caseDe(o, "frais", "Frais par an", "%", 0, 10),
      etape("2. Quand commencer à retirer ?"), choix("sim-quand", QUAND, S.quand, "Début des retraits"), S.quand === "somme" ? "" : caseDe(o, "debut", "Dans", "ans", 0, 60), S.quand === "date" ? "" : caseDe(o, "cible", S.quand === "deux" ? "Et dès que j’atteins" : "Dès que j’atteins", "€", 1, MAX),
      etape("3. Combien te verser ?"), choix("sim-combien", COMBIEN.map(([a, b]) => [a, b]), S.combien, "Façon de retirer"), `<p class="doux sim-tout">${COMBIEN.find(([a]) => a === S.combien)[2]}</p>`, S.combien === "fixe" ? caseDe(o, "retrait", "Retrait par mois", "€", 1, MAX) : caseDe(o, "pct", "Retrait par an", "%", 0.1, 100), caseDe(o, "suite", "Versement que tu continues", "€", 0, MAX), caseDe(o, "pendant", "Pendant encore", "ans", 0, 60), caseDe(o, "inflation", "Hausse des prix par an", "%", -5, 30),
      etape("4. Le revenu que tu vises"), caseDe(o, "voulu", "Je voudrais, par mois", "€", 1, MAX))}${rien ? "" : barreRevenu(x, mode)}`,
      rien ? info("Écris ce que tu as déjà, ou combien tu verses par mois : le calcul s’affiche ici.") : `${vueRevenu(x, mode, hypo(o, v, TOT))}${S.combien === "annuel" ? "" : suite(o)}`);
  },
  objectif() {
    const o = "objectif", v = valeurs(o), x = { ...v, versement: v.versement ?? 0 }, r = objectif(x), n = r.mois, t = rendementVoulu(x);
    // La courbe montre ce qu'il faudrait verser ; ce que la personne verse vraiment vient à côté, quand elle l'a écrit.
    const pts = (m) => Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: capitaliser(v.capital, m, v.taux, a * 12) })), deja = r.necessaire <= 0, faut = { nom: deja ? "Sans rien verser" : `Avec ${euros(Math.ceil(r.necessaire))} par mois`, valeurs: pts(r.necessaire) }, quand = n === null ? "dans plus de 60 ans" : `vers <b>${dansMois(n)}</b>`;
    const mois = v.annees * 12, verse = Math.ceil(r.necessaire) * mois, T = taxeur({ mien: sien(o), capital: v.capital, apports: verse }), bout = Math.max(v.cible, pts(r.necessaire).at(-1).y), sortie = (b, w) => T.impot({ retrait: b, valeur: b, verse: w + T.mise, mois }), taxe = sortie(bout, verse);
    // Pour garder la somme visée après impôt : viser plus haut, donc verser plus, et l'impôt suit.
    const vise = taxe < 0.5 || T.manque.size ? null : viserNet(v.cible, (b) => sortie(b, objectif({ ...x, cible: b }).necessaire * mois)), plusHaut = vise ? `Pour garder ${euros(v.cible)} après impôt, il faudrait viser environ <b>${euros(vise)}</b>, soit ${euros(Math.ceil(objectif({ ...x, cible: vise }).necessaire))} par mois.` : "";
    return page(cases(caseDe(o, "cible", "Capital visé", "€", 1, MAX), caseDe(o, "capital", "Capital de départ", "€", 0, MAX), caseDe(o, "versement", "Versement par mois", "€", 0, MAX), caseDe(o, "annees", "Durée", "ans", 1, 60), caseDe(o, "taux", "Rendement par an, frais retirés", "%", -50, 50)) + enBas(`<b>${euros(Math.ceil(r.necessaire))}</b> par mois à verser`),
      `${grand(`À verser par mois pour ${euros(v.cible)} dans ${pluriel(v.annees, "an")}`, somme0(Math.ceil(r.necessaire)))}<p>${v.capital >= v.cible ? "Tu as déjà cette somme." : deja && !v.versement ? `Ce que tu as déjà suffirait, si ça rapporte bien ${pct(v.taux, { d: 2 })} chaque année.` : v.versement === null ? "Écris ce que tu peux verser par mois : je te dis quand tu y serais." : r.necessaire <= v.versement ? `Avec ${euros(v.versement)} par mois, tu y serais ${quand}.` : `Avec ${euros(v.versement)} par mois, tu y serais ${quand}. Il te manque ${euros(r.necessaire - v.versement)} par mois pour tenir ta date.`}</p>${hypo(o, v)}
      ${v.capital >= v.cible ? "" : carteBrutNet(T, { titre: `Si tu sortais tout dans ${pluriel(v.annees, "an")}`, brut: bout, impot: taxe, mois, plus: plusHaut })}
      ${courbe(v.versement === null ? [{ ...faut, serie: 1, aire: true }] : [{ nom: `Avec tes ${euros(v.versement)}`, serie: 1, aire: true, valeurs: pts(v.versement) }, { ...faut, serie: 2 }], { demi: true, x: ansOu, repere: { y: v.cible, nom: `Objectif ${euros(v.cible)}` } })}
      ${v.versement === null || v.capital >= v.cible ? "" : `${faits([[`Avec ${euros(v.versement)} par mois`, n === null ? "plus de 60 ans" : dureeDite(n)], ["Capital au bout", euros(r.aEcheance)], ["Rendement qu’il faudrait", t === null ? "plus de 100 % par an" : t === 0 ? "aucun, tes versements suffisent" : `${pct(t, { d: 2 })} par an`]])}${t === 0 ? "" : info("Ce taux est un calcul, pas un but. Plus un placement promet, plus tu risques de perdre.")}`}${v.versement === null || v.capital >= v.cible ? "" : suite(o)}`);
  },
  retrait() {
    const o = "retrait", v = valeurs(o), T = taxeur({ mien: sien(o), capital: v.capital }), r = retraits({ ...v, mise: T.mise, taxe: (y) => T.impot(y) }), L = r.ans.filter((p) => r.mois !== null || p.an <= 40);
    return page(cases(caseDe(o, "capital", "Capital disponible", "€", 1, MAX), caseDe(o, "retrait", "Retrait par mois", "€", 1, MAX), caseDe(o, "taux", "Rendement par an, frais retirés", "%", -50, 50), caseDe(o, "inflation", "Hausse des prix par an", "%", -10, 50)) + enBas(`Il tiendrait <b>${r.mois === null ? "plus de 100 ans" : dureeDite(r.mois)}</b>, environ`),
      `${grand("Ton capital tiendrait environ", `<b class="gros sim-duree">${r.mois === null ? "plus de 100 ans" : dureeDite(r.mois)}</b>`)}${S.tape.retrait?.capital === undefined && miennes(o).capital === undefined ? info(`Un exemple, avec ${euros(v.capital)}. Écris ton capital.`) : ""}${hypo(o, v, TOT)}
      ${carteBrutNet(T, { titre: "Par mois, la première année", brut: r.an1.retire / r.an1.mois, impot: r.an1.impot / r.an1.mois, plus: r.mois === null ? "" : `En tout, tu retirerais ${euros(r.ans.at(-1).retire)}, soit environ <b>${euros(r.ans.at(-1).retire - r.ans.at(-1).impot)}</b> après impôt.` })}
      ${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: L.map((p) => ({ x: p.an, y: p.valeur })) }], { demi: true, x: (a) => (Number.isInteger(a) ? ansOu(a) : dureeDite(Math.round(a * 12))) })}
      ${faits([["Retrait la première année", euros(v.retrait * 12)], ["Par mois, l’année suivante", eur(Math.round(r.apres * 100))]])}`);
  },
  equilibre() {
    const o = "equilibre", F = familles(), v = valeurs(o); if (F.length < 2) return `<div class="carte constat">${ico("layers", 22)}<div><b>Il faut au moins deux familles de placements</b><p>Par exemple des livrets et de la bourse. Ajoute-les dans ton patrimoine, et reviens ici.</p>${bouton("Ajouter une ligne", "actif-ajouter", { cl: "creux" })}</div></div>`;
    const T = somme(F, (f) => v[`p-${f.id}`]), R = rapprocher(F.map((f) => ({ ...f, valeur: f.valeur / 100, part: v[`p-${f.id}`] })), v.versement || 0), tapees = Object.keys(S.tape[o] || {}).some((k) => k.startsWith("p-"));
    const suite = !v.versement ? info("Écris combien tu veux verser : le calcul s’affiche ici.") : !R ? info("Donne au moins une part.") : !S.parts ? `<div class="carte constat">${ico("chart-pie", 22)}<div><b>${tapees ? "Ces parts sont bien les tiennes ?" : "À toi de choisir tes parts"}</b><p>${tapees ? "Dis-le-moi, et je fais le calcul." : "Pour l’instant, les cases montrent ta répartition d’aujourd’hui. Écris les parts que toi tu veux, puis dis-le-moi."}</p>${bouton("Ce sont mes parts", "sim-parts", { cl: "creux" })}</div></div>`
      : `${grand("Pour te rapprocher de tes parts", `<b class="tres-gros" data-n="${Math.round(v.versement * 100)}"></b>`)}<div class="sim-parts">${R.map((x) => `<div><p><span>${h(x.nom)}</span><b>${x.plus >= 0.005 ? eur(Math.round(x.plus * 100)) : "Rien"}</b></p>${barre(x.apres)}<small>Ta part : ${pct(x.voulue)}. Après ce versement : ${pct(x.apres)}.</small></div>`).join("")}</div>`;
    return page(cases(etape("1. Ton versement"), caseDe(o, "versement", "Versement à répartir", "€", 0, MAX), etape("2. Tes parts"), ...F.map((f) => caseDe(o, `p-${f.id}`, h(f.nom), "%", 0, 100)), Math.abs(T - 100) > 0.05 ? `<p class="aide sim-tout">${ico("info", 16)} <span>Tes parts font ${pct(T)} en tout. Je les ramène à 100 % pour le calcul.</span></p>` : ""),
      `${suite}${info("Ces parts sont les tiennes. Mon Cap ne les propose pas et ne les juge pas : elle fait juste le calcul.")}${info("Verser ne déclenche aucun impôt : le brut et le net sont pareils. L’impôt vient seulement quand tu vends.")}`);
  },
  bouclier() {
    const o = "bouclier", v = valeurs(o), L = rendus(), p = v.mise > 0 ? (v.recu / v.mise) * 100 : 0, mien = L.length && !S.tape[o], a = L.find((x) => x.p.id === S.ligne) || L[0], V = venteDe(mien ? a.p : null, v);
    return page(`${L.length ? `<div class="sim-lignes"><p class="sim-nom">Tes placements déjà vendus en partie</p>${choix("sim-ligne", L.slice(0, 8).map((x) => [x.p.id, h(x.p.nom)]), mien ? a.p.id : null, "Mes placements")}</div>` : ""}${cases(caseDe(o, "mise", "Mise totale", "€", 0.01, MAX), caseDe(o, "recu", "Argent récupéré", "€", 0, MAX), mien ? "" : caseDe(o, "gain", "Dont ton gain", "€", 0, MAX))}`,
      `${grand(mien ? `Mise récupérée sur « ${h(a.p.nom)} »` : "Mise récupérée", `<b class="tres-gros">${pct(p)}</b>`)}${barre(p)}${mien || S.tape[o] ? "" : info("Un exemple. Écris ce que tu as mis, et ce que tes ventes t’ont rendu.")}
      ${faits([["Reste à récupérer", eur(Math.round(Math.max(0, v.mise - v.recu) * 100))], v.recu > v.mise && ["Au-delà de la mise", eur(Math.round((v.recu - v.mise) * 100))]])}${V}${info("Ce que tu gardes peut encore baisser.")}`);
  },
  chaine: () => vueChaine(miennes("projection")),
  credit() {
    const o = "credit", v = valeurs(o), r = credit(v), max = FISCAL.tauxEffort?.valeur.part ?? 35, { credits, loyers, inconnus } = creditsConnus(E.actifs, M()?.charges || []), comptes = credits.filter((c) => !S.sans[c.id]), loyer = S.loyer ? somme(loyers, (l) => l.montant) : 0;
    const deja = (somme(comptes, (c) => c.montant) + loyer) / 100 + v.autres, e = effort({ mensualite: r.mensualite, revenus: v.revenus, credits: deja, max });
    // Tant que la somme à emprunter est un exemple, on ne juge rien : le repère des banques attend les chiffres de la personne.
    const sien = S.tape.credit?.montant !== undefined, phrase = e && (e.ton === "ok" ? `C’est dans le repère des banques : ${max} % au plus, tous crédits compris.` : `${e.ton === "alerte" ? "C’est un peu au-dessus" : "C’est bien au-dessus"} du repère des banques : ${max} % au plus, tous crédits compris. Emprunter moins, ou plus longtemps, fait baisser ce taux.`);
    return page(`${cases(caseDe(o, "montant", "J’emprunte", "€", 1000, MAX), caseDe(o, "annees", "Sur", "ans", 1, 30), caseDe(o, "taux", "Taux du crédit", "%", 0, 30), caseDe(o, "assurance", "Assurance", "%", 0, 5), caseDe(o, "revenus", "Mes revenus par mois", "€", 0, MAX), caseDe(o, "autres", credits.length ? "Un autre crédit, par mois" : "Mes crédits actuels, par mois", "€", 0, MAX))}
    ${credits.length || loyers.length ? `<div class="titre-bloc"><h2>Ce que tu paies déjà</h2></div><div class="carte">${credits.map((c) => inter("sim-credit", !S.sans[c.id], h(c.nom), { d: { v: c.id }, aide: `${eur(c.montant)} par mois${S.sans[c.id] ? ", pas compté" : ""}` })).join("")}${loyers.length ? inter("sim-loyer", S.loyer, "Compter aussi mon loyer", { aide: `${eur(somme(loyers, (l) => l.montant))} par mois. Oui si tu restes locataire, non si ce crédit le remplace.` }) : ""}</div>` : ""}
    ${inconnus.length ? `<p class="aide alerte">${ico("triangle-alert", 16)} Sans mensualité, je ne peux pas compter : ${h(inconnus.join(", "))}. Ajoute-la dans ton patrimoine, ou écris-la avec tes autres crédits.</p>` : ""}${enBas(`<b>${eur(Math.round(r.mensualite * 100))}</b> par mois`)}`,
      `${grand("Mensualité, assurance comprise", `<b class="tres-gros" data-n="${Math.round(r.mensualite * 100)}"></b>`)}${sien ? "" : info(`Un exemple, avec ${euros(v.montant)} empruntés sur ${pluriel(v.annees, "an")}. Écris la somme qu’il te faut.`)}
    ${faits([["Intérêts", euros(r.interets)], ["Assurance", euros(r.assurance)], ["Remboursé au total", euros(r.total)]])}
    ${!sien ? (e ? `<div class="carte constat">${ico("info", 22)}<div><b>${pct(e.total)} de tes revenus</b><p>Avec cet exemple${deja ? " et tes crédits actuels" : ""}. Le repère des banques : ${max} % au plus, tous crédits compris.</p></div></div>` : "") : e ? `<div class="carte constat ${e.ton === "rouge" ? "conseil-rouge" : e.ton}">${ico(e.ton === "ok" ? "circle-check" : "triangle-alert", 22)}<div><b>${pct(e.total)} de tes revenus${deja ? ", avec tes crédits actuels" : ""}</b><p>${phrase}</p>${deja ? `<p>Ce crédit seul : ${pct(e.seul)}. Tes crédits actuels : ${eur(Math.round(deja * 100))} par mois.</p>` : ""}<p>${e.reste < 0 ? "Il ne te resterait rien pour vivre." : `Reste à vivre : <b>${euros(e.reste)}</b> par mois, avant toutes tes autres dépenses.`}</p></div></div>` : info("Écris tes revenus par mois pour voir ton taux d’effort.")}
    ${empile([{ nom: "Capital emprunté", valeur: v.montant * 100, serie: 1 }, { nom: "Intérêts", valeur: r.interets * 100, serie: 2 }, { nom: "Assurance", valeur: r.assurance * 100, serie: 3 }])}<p class="mention">${ico("info", 16)}<span>Assurance calculée sur le capital emprunté. Hors frais de dossier et de garantie : demande toujours le TAEG. Un emprunt n’est pas un revenu : pas d’impôt dessus.</span></p>`);
  },
};
// Une simulation devient le début d'un scénario : mêmes chiffres, mêmes dates. Un objectif se compte frais retirés, il n'en a donc pas d'autres.
function commencer(o) {
  const v = valeurs(o), ver = v.versement ?? 0; if (o === "projection") return [{ capital: v.capital, taux: v.taux, frais: v.frais }, [{ t: "verser", versement: ver, annees: v.annees }]]; if (o === "objectif") return [{ capital: v.capital, taux: v.taux, frais: 0 }, [{ t: "objectif", cible: v.cible, versement: ver }]];
  const x = revenu({ ...v, versement: ver, suite: v.suite ?? 0 }, { quand: S.quand, combien: S.combien }), d = { capital: v.capital, taux: v.taux, frais: v.frais, inflation: v.inflation }; if (x.debut === null) return [d, [{ t: "objectif", cible: v.cible, versement: ver }]];
  const n = v.suite > 0 ? v.pendant : 0, r = { t: "revenu", retrait: x.brut }; return [d, [...(!x.debut ? [] : S.quand !== "somme" && x.debut === v.debut * 12 ? [{ t: "verser", versement: ver, annees: v.debut }] : [{ t: "objectif", cible: v.cible, versement: ver }]), ...(n ? [{ ...r, annees: n, suite: v.suite }] : []), ...(n < 60 ? [{ ...r, retrait: x.brut * (1 + v.inflation / 100) ** n }] : [])]];
}
// Toucher une case sélectionne son chiffre : on tape le sien par-dessus, sans rien effacer.
document.addEventListener("focusin", (e) => { const x = e.target; if (["sim", "ch"].includes(x?.dataset?.i)) setTimeout(() => { if (document.activeElement === x) x.select(); }, 30); });
const taper = (o, k, v) => { S.tape[o] = { ...S.tape[o], [k]: v }; };
const retenir = (d, x) => borner(d.u === "ans" ? Math.round(x) : x, { min: +d.min, max: +d.max, unite: d.u });
agir({
  // Les pastilles du haut passent d'un simulateur à l'autre.
  "sim-outil": (d) => { if (nav.p.o === d.v) return; nav.p = { o: d.v }; rendre(); document.scrollingElement?.scrollTo({ top: 0 }); },
  // Une valeur posée d'un geste : une ligne des tableaux, ou les chiffres dits à Pépite.
  "sim-c": (d, el) => { S.limite = null; taper(d.o, d.k, +(d.n ?? el.value)); if (d.o === "revenu" && d.k === "debut" && d.n !== undefined && S.quand === "somme") S.quand = "date"; rendre(); },
  sim: (d, el) => { const x = nombre(el.value); if (x === null || Number.isNaN(x)) return; const r = retenir(d, x); S.limite = r.limite ? { o: d.o, k: d.k, texte: r.limite } : null; taper(d.o, d.k, r.v); rendre(); },
  "sim-fin": (d, el) => { const x = nombre(el.value); if (x === null && S.tape[d.o]) delete S.tape[d.o][d.k]; const v = valeurs(d.o)[d.k] ?? null; el.value = v === null ? "" : E.reglages.discret && d.u === "€" && S.tape[d.o]?.[d.k] === undefined && miennes(d.o)[d.k] !== undefined ? "" : affiche(v); rendre(); }, // le champ montre toujours la valeur vraiment calculée
  "sim-quand": (d) => { S.quand = d.v; vibrer(6); rendre(); }, "sim-combien": (d) => { S.combien = d.v; vibrer(6); rendre(); },
  "sim-plus": () => { S.plus = true; vibrer(8); rendre(); },
  "sim-venu-ok": (d, el) => { const o = nav.p.o || OUTILS[0].id; delete S.venu[o]; vibrer(8); rendre(); void el; }, "sim-venu-non": () => { const o = nav.p.o || OUTILS[0].id, a = S.venu.avant?.[o]; delete S.venu[o]; if (a) { S.tape[o] = a.tape; S.quand = a.quand; S.combien = a.combien; } vibrer(8); rendre(); },
  "sim-voir": () => document.getElementById("sim-res")?.scrollIntoView({ behavior: "smooth", block: "start" }),
  // Le capital de la projection devient le départ du revenu, avec les mêmes chiffres.
  "sim-suite": (d) => enchainer(...commencer(d.v)),
  "sim-parts": () => { S.parts = true; vibrer(8); rendre(); },
  "sim-ligne": (d) => { S.ligne = d.v; delete S.tape.bouclier; S.limite = null; vibrer(6); rendre(); },
  "sim-credit": (d) => { S.sans[d.v] = !S.sans[d.v]; vibrer(6); rendre(); }, "sim-loyer": () => { S.loyer = !S.loyer; vibrer(6); rendre(); },
});
