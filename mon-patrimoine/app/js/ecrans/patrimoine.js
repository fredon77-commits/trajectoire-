import { plafondDe } from "../calculs/plafonds.js";
import { E, M, maj, photo, id, auj, bilanDe, noterPatrimoine } from "../etat.js";
import { synthese, mesurer, classeDe, partsTexte } from "../calculs/patrimoine.js";
import { valoriser, changerValeur, verserOuGagner, aParts } from "../calculs/mouvements.js";
import { debutDe } from "../calculs/performance.js";
import { constats, noterConstat } from "../calculs/constats.js";
import { sources } from "../services/cours.js";
import { somme } from "../calculs/budget.js";
import { PROFILS } from "../calculs/repartition.js";
import { GROUPES, CLASSES } from "../contenu/classes.js";
import { h, ico, eur, pct, agir, faire, bouton, aller, rendre, pluie, vibrer, nav, montant, lire, saisie, dire, secouer, ouvrir, fermer, feuille, pastille, pluriel, jourLocal, barre, mention } from "../ui.js";
import { pepite, parle, meteoDessin } from "../pepite.js";
import { empile, trajet, mosaique, anneau, sens } from "./graphes.js";
import { planResume, ACC, depensesMois } from "./plan.js";
import { fiscalResume } from "./fiscal.js";
import { G, V, PERIODES, prixDe, lignes, periode, portefeuilles, bouclier, cle, quand, gain, pc, pourquoiVide, barrePeriodes, periodesVues, ligneActif, ligneDette, vendue, petit, prenom, quiVu, mouvant, vieuxPrix, joursDepuis, familleCrypto, CRYPTOS, combien, allerBloc } from "./periodes.js";
import { ouvrirNeuf, enorme, avecDoute } from "./actif.js";
import { cartePepite, ideePour } from "./pepite-accueil.js";
import { chezMoi } from "./recherche.js";
import { patrimoinePlus } from "./patrimoine-plus.js";
import { entreeRelais } from "./relais.js";

const S = { ouvert: {}, total: "", tri: "gros", q: "", tous: false, pf: false };

// Le patrimoine net se suit photo après photo. C'est une évolution, versements compris : jamais présentée comme un gain.
function netVu(net, c, maintenant = Date.now()) {
  const L = E.histo.map((x) => ({ t: +jourLocal(x.d), v: x.net })).filter((x) => x.t < maintenant - 6e4), d0 = debutDe(c, maintenant), t0 = d0 ? +jourLocal(d0) : -Infinity, avant = L.filter((x) => x.t <= t0).pop(), serie = [...(avant ? [{ t: t0, v: avant.v }] : []), ...L.filter((x) => x.t > t0), { t: maintenant, v: net }];
  return serie.length < 2 ? { g: null, p: null, serie: [], raison: "photo" } : { g: net - serie[0].v, p: null, serie, complet: !!avant || !d0, depuis: L.length ? new Date(serie[0].t) : null, raison: null };
}
const VUES = { placements: ["Placements", "Livrets, assurance vie, bourse, crypto… tout ce que tu as mis de côté."], net: ["Patrimoine net", "Tout ce que tu as, moins ce que tu dois."], biens: ["Tous mes biens", "Placements, logements et objets, sans enlever les crédits."] };

// Ce que l'écran compte en ce moment : le filtre crypto, la personne et le montant choisis. Le total, la courbe, les familles et « ce qui manque » partent tous d'ici.
function visibles() {
  const qui = quiVu(), tout = lignes("tout"); if (V.vue !== "tout" && (!tout.some((p) => p.groupe === "crypto") || tout.every((p) => p.groupe === "crypto"))) V.vue = "tout";
  const crypto = tout.filter((p) => p.groupe === "crypto"), L = V.vue === "tout" ? tout : V.vue === "crypto" ? crypto : tout.filter((p) => p.groupe !== "crypto"), B = V.vue === "crypto" ? crypto : lignes("biens").filter((p) => V.vue === "tout" || p.groupe !== "crypto");
  const s = synthese(E.actifs.filter((a) => qui === "tous" || (a.qui || E.personnes[0]?.id) === qui)), P = somme(L, (p) => p.valeur), total = somme(B, (p) => p.valeur);
  const T = V.vue === "crypto" ? { placements: P } : { ...(P || (L.length && !s.dette) ? { placements: P } : {}), ...(s.dette || !P ? { net: total - s.dette } : {}), ...(total !== P ? { biens: total } : {}) }, choix = T[E.reglages.total] !== undefined ? E.reglages.total : Object.keys(T)[0];
  return { tout, crypto, L, B, s, T, choix, base: choix === "placements" ? L : B, dettes: V.vue !== "crypto" && choix === "net" ? s.dettes : [], c: cle(L.length ? L : B) };
}
const duTotal = (choix) => (choix === "placements" ? "placements" : "biens");
// L'âge des prix, et les lignes qui n'en ont aucun : on le dit, on ne le devine pas.
function etatPrix(base) {
  const sans = base.filter((p) => p.inconnue), M = base.filter((p) => mouvant(p) && p.prixJour), vieux = M.filter(vieuxPrix), N = M.map((p) => joursDepuis(p.prixJour)), n = Math.max(0, ...N), pareil = N.every((x) => x === n);
  const age = !M.length ? "" : vieux.length ? `${vieux.length === M.length ? "Prix" : `${vieux.length} prix`} de plus de 2 mois` : !n ? "Prix d’aujourd’hui" : pareil ? (n === 1 ? "Prix d’hier" : `Prix d’il y a ${n} jours`) : `Prix de moins de ${n + 1} jours`;
  return `${sans.length ? `<button class="p-etat fort" data-k="sans" data-a="pat-sans">${ico("circle-alert", 16)}<span>${pluriel(sans.length, "ligne sans prix, pas comptée", "lignes sans prix, pas comptées")}</span></button>` : ""}${age ? `<button class="p-etat ${vieux.length ? "fort" : ""}" data-k="age" data-a="actualiser" aria-label="${age}. Actualiser">${ico("refresh-cw", 16)}<span>${age}</span></button>` : ""}`;
}
const faitCrypto = (L) => {
  const K = L.filter((p) => p.latent !== null && p.quantite !== 0), j = periode(L, "1j"), sur = K.length < L.filter((p) => !vendue(p)).length ? ` (${K.length} sur ${L.filter((p) => !vendue(p)).length})` : "", g = somme(K, (p) => p.latent); if (!K.length) return "";
  return `<div class="p-vues faits"><span><small>Payé${sur}</small><b>${eur(somme(K, (p) => p.cout), { rond: true })}</b></span><span><small>Gain${sur}</small><b class="${sens(g)}">${eur(g, { signe: true, rond: true })}</b></span>${j.p === null || !j.complet ? "" : `<span><small>En 1 jour</small><b class="${sens(j.g)}">${pc(j.p)}</b></span>`}</div>`;
};

function tete({ L, base, s, T, c, choix }) {
  const seul = Object.keys(T).length < 2, net = choix === "net", suivi = V.qui === "tous" && V.vue === "tout", r = net ? (suivi ? netVu(s.net, c) : { g: null, p: null, serie: [], raison: "photo" }) : periode(base, c), a = !net && c !== "achat" ? periode(base, "achat") : null;
  const vide = net && !suivi ? `La courbe du patrimoine net suit ${V.qui === "tous" ? "tout ton argent, crypto comprise" : "tout le foyer"}.` : net ? "Ta courbe commence aujourd’hui. Elle se dessine à chaque mise à jour." : r.raison === "mise" ? "Ajoute tes prix d’achat pour savoir ce que tu as gagné." : r.raison === "interets" ? "Un livret ne baisse pas. Note tes intérêts reçus pour voir ce qu’il te rapporte." : r.raison === "date" ? "Ajoute tes dates d’achat et la courbe se dessine." : "Pas encore de cours ici. Mets tes prix à jour et la courbe se dessine.";
  const titre = V.vue === "crypto" ? "Ma crypto" : `${VUES[choix][0]}${V.vue === "sans-crypto" ? " sans crypto" : ""}`, courbe = trajet(r.serie, { ton: net ? "nul" : sens(r.g), cle: `${choix}-${V.vue}-${V.qui}-${c}`, nom: titre }), aucun = !T[choix] && base.length > 0 && base.every((p) => p.inconnue);
  return `<div class="carte-net pt-tete" data-suivi><button class="p-total" data-a="pat-total"><small>${titre}${ico("info", 16)}</small>${aucun ? `<b class="tres-gros note" data-k="aucun">Prix à compléter</b>` : `<b class="tres-gros" data-k="total" data-n="${T[choix]}" data-rond></b>`}</button>
  <div class="p-gain">${r.g === null ? `<span>${net ? "" : pourquoiVide(r)}</span>` : net ? `<b>${eur(r.g, { signe: true, rond: Math.abs(r.g) >= 100000 })}</b> <span>${c === "achat" ? "depuis le début du suivi" : r.complet ? quand({ g: 0, complet: true }, c) : "depuis le début du suivi"}, versements compris</span>` : `<b class="${sens(r.g)}">${gain(r)}</b> <span>${base.every((p) => p.nature === "garanti") ? `d’intérêts ${c === "achat" ? "depuis le début" : quand(r, c)}` : quand(r, c)}${r.manquent?.length ? `, sur <button class="p-lien" data-a="pat-manque">${Math.max(1, Math.min(99, Math.round(r.part * 100)))} % de tes ${duTotal(choix)}</button>` : ""}</span>`}</div>
  ${a && a.g !== null ? `<div class="p-achat" data-k="depuis-achat">Depuis l’achat : <b class="${sens(a.g)}">${gain(a)}</b></div>` : ""}<div class="p-etats" data-k="etats">${etatPrix(base)}</div><div class="s-lu" data-k="s-lu" data-libre="lu" aria-hidden="true"></div>
  ${courbe || `<p class="p-vide">${ico("chart-line", 18)}<span>${vide}</span></p>`}${barrePeriodes(c, net ? PERIODES.map((x) => x[0]).filter((x) => suivi && netVu(s.net, x).g !== null) : periodesVues(base))}
  ${V.vue === "crypto" ? faitCrypto(L) : seul ? "" : `<div class="p-vues" role="radiogroup" aria-label="Montant affiché">${Object.keys(T).map((k) => `<button role="radio" aria-checked="${k === choix}" data-a="pat-vue-total" data-v="${k}"><small>${VUES[k][0]}</small><b>${eur(T[k], { rond: true })}</b></button>`).join("")}</div>`}</div>`;
}

export function patrimoine() {
  const m = M(), dm = m ? bilanDe(m) : null;
  if (!E.actifs.length) return debut(m, dm);
  const X = visibles(), { tout, crypto, L, B, base, dettes, s, c } = X, mixte = crypto.length > 0 && crypto.length < tout.length, C = V.qui === "tous" && V.vue === "tout" ? constats(E, { depensesMois: depensesMois(), jour: auj(), eur }).filter((x) => x.regle !== DEJA[ideePour("patrimoine")?.sujet]) : [];
  const blocs = [["argent", "Où est l’argent", argent(base, dettes, c) + patrimoinePlus()], ["pf", "Portefeuilles", ranges(B, V.vue === "crypto" ? [] : s.dettes, c)], ["actifs", "Actifs", L.length ? actifs(L, c) : ""], ["meteo", "Météo", meteo(L, c)], ["bouclier", "Bouclier", parade(L)], ["fiscal", "Ventes et impôt", V.vue === "crypto" ? "" : fiscalResume(V.vue)], ["plan", "Plan du mois", m ? planResume(m, dm) || bouton(m.plan ? "Reprendre ma répartition" : "Répartir une somme", "vers-plan", { cl: "creux", icone: "chart-pie" }) : ""]].filter((x) => x[2]);
  return `<section class="page-patrimoine">${E.personnes.length > 1 ? `<div class="puces glisse">${[["tous", "Tout le foyer"], ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])].map(([v, t]) => `<button class="puce ${V.qui === v ? "on" : ""}" data-a="pat-qui" data-v="${v}" aria-pressed="${V.qui === v}">${h(t)}</button>`).join("")}</div>` : ""}
  ${mixte ? `<div class="p-filtre" role="radiogroup" aria-label="Avec ou sans crypto">${[["tout", "Tout", tout], ["sans-crypto", "Sans crypto", tout.filter((p) => p.groupe !== "crypto")], ["crypto", "Crypto", crypto]].map(([v, t, Q]) => { const r = periode(Q, c); return `<button role="radio" aria-checked="${V.vue === v}" data-a="pat-filtre" data-v="${v}"><b>${t}</b><small class="${sens(r.g)}">${r.p === null ? "–" : pc(r.p)}</small></button>`; }).join("")}</div>` : ""}
  ${tete(X)}${V.vue === "crypto" ? fiscalResume("crypto") : ""}
  ${cartePepite("patrimoine")}<div class="duo">${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}${bouton("Actualiser", "actualiser", { cl: "creux", icone: "refresh-cw" })}</div>
  ${C.length ? `<div class="titre-bloc"><h2>À remarquer</h2></div><div class="conseils ${C.length > 1 ? "plusieurs" : ""}">${C.map(conseil).join("")}</div>` : ""}
  ${B.length > 7 && blocs.length > 3 ? `<nav class="puces glisse sauts" aria-label="Aller à">${blocs.map(([v, t]) => `<button class="puce" data-a="pat-aller" data-v="${v}">${t}</button>`).join("")}</nav>` : ""}
  ${blocs.map(([v, , corps]) => `<div class="p-bloc" data-k="bl-${v}" data-bloc="${v}">${corps}</div>`).join("")}${blocProfil()}
  ${entreeRelais()}${lectures()}${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}</section>`;
}
// Des lectures de plus, branchées par la version d'essai privée. Rien dans l'appli publiée.
const lectures = () => sources.filter((x) => !x.remplace).map((x) => [x, x.detail()]).filter(([, t]) => t !== null).map(([x, t]) => `<button class="carte vers-pf" data-k="so-${x.id}" data-a="${x.action}">${pastille(x.icone, 3, 44)}<span><b>${h(x.nom)}</b><small>${h(t)}</small></span>${ico("chevron-right", 20)}</button>`).join("");
// Un plan validé avant la première ligne se coche ici aussi : on revient de sa banque, on retrouve ses versements.
const debut = (m, dm) => `<section class="page-patrimoine">${m ? planResume(m, dm) : ""}<div class="etat-vide">${pepite({ t: 132, humeur: "content", cl: "flotte" })}<h1>Ton patrimoine commence ici</h1><p class="doux">Une seule ligne suffit pour démarrer. Par quoi tu commences ?</p></div>
  <div class="grille-familles">${[["disponible", "Un livret ou un compte"], ["bourse", "Des actions, un ETF"], ["crypto", "De la crypto"], ["immobilier", "Un logement"]].map(([g, t]) => `<button class="famille" data-a="aller" data-v="ajouter" data-g="${g}">${pastille(G[g].icone, G[g].serie, 52)}<b>${t}</b></button>`).join("")}</div>
  ${entreeRelais()}${bouton("Chercher par son nom", "chercher", { icone: "search", d: { v: "ajout" } })}${bouton("Voir toutes les familles", "actif-ajouter", { cl: "creux", icone: "plus" })}${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}${lectures()}${blocProfil()}</section>`;
const blocProfil = () => {
  const p = E.profil && PROFILS[E.profil.niveau - 1];
  return `<button class="carte profil-ligne" data-a="vers-profil">${pepite({ t: 54, humeur: "clin", acc: p ? ACC[p.niveau] : "" })}<span><b>${p ? `${p.nom} · ${p.mot}` : "Quel investisseur es-tu ?"}</b><small>${p ? "Voir ma répartition type" : "7 questions pour trouver ton rythme"}</small></span>${ico("chevron-right", 20)}</button>`;
};

// --- les conseils -----------------------------------------------------------------------------------------
// Ce que la carte de Pépite dit déjà ne se répète pas dans « À remarquer ».
const DEJA = { "livret-plein": "livret-plafond", valeurs: "prix-anciens" };
const TON = { ok: "circle-check", info: "lightbulb", alerte: "triangle-alert" };
const conseil = (c) => `<button class="carte constat ${c.ton}" data-k="co-${h(c.id)}" data-a="constat" data-v="${h(c.id)}">${ico(TON[c.ton], 22)}<span><b>${h(c.titre)}</b><small>${h(c.texte)}</small><em>Pourquoi ?</em></span></button>`;
const tousConseils = () => constats(E, { depensesMois: depensesMois(), jour: auj(), eur, tous: true });
const feuilleConseil = (c) => feuille(h(c.titre), `<div class="co-tete ${c.ton}">${ico(TON[c.ton], 24)}<p>${h(c.texte)}</p></div><h3>Pourquoi ?</h3>${h(c.pourquoi).split("\n\n").map((t) => `<p class="doux">${t}</p>`).join("")}${mention()}`, { pied: (c.action ? bouton(h(c.action.texte), "constat-faire", { d: { v: c.id } }) : "") + bouton("C’est noté", "constat-note", { cl: "creux", d: { v: c.id } }) });

// --- où est l'argent ----------------------------------------------------------------------------------------
function argent(B, dettes, c) {
  const parPiece = V.vue === "crypto", de = (p) => (parPiece ? familleCrypto(p) : p.groupe), nom = (g) => (parPiece ? CRYPTOS[g][0] : G[g].nom), teinte = (g) => (parPiece ? CRYPTOS[g][1] : G[g].serie);
  const F = new Map(); for (const p of B) if (!vendue(p)) F.set(de(p), [...(F.get(de(p)) || []), p]);
  const L = [...F].map(([g, P]) => ({ g, P, v: somme(P, (p) => p.valeur) })).sort((a, b) => b.v - a.v), T = somme(L, (x) => x.v), parts = partsTexte(L.map((x) => x.v), T); if (!dettes.length && (!L.length || (L.length === 1 && (parPiece || B.every((p) => p.c.financier))))) return ""; // une seule famille : la liste des actifs suffit
  const rang = (g, t, serie, v, part, corps) => { const o = !!S.ouvert[g]; return `<div class="f-rang ${o ? "on" : ""}" data-k="f-${g}"><button data-a="pat-plier" data-v="${g}" aria-expanded="${o}"><i class="s${serie}"></i><span>${t}</span><b>${eur(v, { rond: Math.abs(v) >= 1000000 })}<small>${part}</small></b>${ico("chevron-down", 18)}</button>${o ? `<div class="liste">${corps()}</div>` : ""}</div>`; };
  return `<div class="titre-bloc"><h2>${parPiece ? "Mes cryptos par famille" : "Où est l’argent"}</h2></div><div class="carte familles">${T ? `<div class="empile" role="img" aria-label="${h(L.map((x, i) => `${nom(x.g)} ${parts[i]}`).join(", "))}">${L.filter((x) => x.v > 0).map((x) => `<i class="s${teinte(x.g)}" style="flex-grow:${((x.v / T) * 100).toFixed(2)}"></i>`).join("")}</div>` : ""}
  ${L.map((x, i) => rang(x.g, nom(x.g), teinte(x.g), x.v, parts[i], () => [...x.P].sort((a, b) => b.valeur - a.valeur).map((p) => ligneActif(p, c)).join(""))).join("")}
  ${dettes.length ? rang("dettes", G.dettes.nom, "0 dette", -somme(dettes, (l) => l.valeur), "à rembourser", () => [...dettes].sort((a, b) => b.valeur - a.valeur).map(ligneDette).join("")) : ""}</div>`;
}

// --- portefeuilles, rangés par groupes ------------------------------------------------------------------------
const RANGS = [["comptes", "Comptes et livrets", ["livret"]], ["places", "Placements", null], ["crypto", "Crypto", ["crypto"]], ["murs", "Immobilier", ["immobilier"]], ["objets", "Autres biens", ["objets"]]], RANGE = RANGS.flatMap((x) => x[2] || []), PAR = 3;
function ranges(B, dettes, c) {
  const P = portefeuilles(B.filter((p) => !vendue(p))), Q = RANGS.map(([k, nom, env]) => ({ k, nom, L: P.filter((x) => (env ? env.includes(x.enveloppe) : !RANGE.includes(x.enveloppe))) })).filter((g) => g.L.length); if (P.length + dettes.length < 2) return "";
  const un = (x, max) => { const r = periode(x.positions, c), sous = [x.plateforme && x.plateforme !== x.nom ? x.plateforme : "", V.qui === "tous" ? prenom(x.qui) : "", pluriel(x.positions.length, "ligne")].filter(Boolean).join(" · "), vides = x.positions.filter((p) => p.inconnue).length; return `<button class="actif pf-l" data-k="pf-${h(x.cle)}" data-a="portefeuille" data-v="${h(x.cle)}"><span><b>${h(x.nom)}</b><small>${h(sous)}${vides ? `, <em>${pluriel(vides, "prix à noter", "prix à noter")}</em>` : ""}</small></span><span class="a-v"><b>${vides === x.positions.length ? "prix à noter" : eur(x.valeur, { rond: x.valeur >= 1000000 })}</b>${x.positions.every((p) => p.nature === "usage" || p.inconnue) ? "" : petit(r)}</span>${max ? barre((x.valeur / max) * 100, { nom: `${h(x.nom)}, ${eur(x.valeur, { rond: true })}` }) : ""}</button>`; };
  const bloc = (k, nom, v, corps, n) => { const reste = S.pf ? [] : corps.slice(PAR); return `<div class="r-groupe" data-k="rg-${k}">${nom ? `<p><b>${nom}</b><span>${n > 1 ? eur(v, { rond: Math.abs(v) >= 1000000 }) : ""}</span></p>` : ""}${(S.pf ? corps : corps.slice(0, PAR)).join("")}${reste.length ? `<button class="lien" data-a="pat-pf">Voir ${reste.length} de plus</button>` : ""}</div>`; };
  const corps = Q.map((g) => { const max = g.L.length > 1 ? g.L[0].valeur || 1 : 0, direct = ["murs", "objets"].includes(g.k); const R = direct ? g.L.flatMap((x) => x.positions).sort((a, b) => b.valeur - a.valeur).map((p) => ligneActif(p, c)) : g.L.map((x) => un(x, max)); return bloc(g.k, !direct && g.k !== "places" && g.L.length === 1 ? "" : g.nom, somme(g.L, (x) => x.valeur), R, R.length); });
  if (dettes.length) corps.push(bloc("dettes", "Crédits et dettes", -somme(dettes, (l) => l.valeur), [...dettes].sort((a, b) => b.valeur - a.valeur).map(ligneDette), dettes.length));
  return `<div class="titre-bloc"><h2>Portefeuilles</h2><span>gains ${quand({ g: 0, complet: true }, c)}</span></div><div class="carte liste ranges">${corps.join("")}</div>${S.pf ? bouton("Réduire", "pat-pf", { cl: "creux" }) : ""}`;
}

// --- actifs : chercher et trier -------------------------------------------------------------------------------
const TRIS = [["gros", "Plus gros"], ["mieux", "Meilleurs"], ["moins", "Moins bons"], ["gain", "Gain en €"]];
function actifs(L, c) {
  const vendus = L.filter(vendue); L = L.filter((p) => !vendue(p)); if (!L.length && !vendus.length) return "";
  const q = S.q.trim(), ici = q && new Set(chezMoi(S.q, L.map((p) => p.a)).map((a) => a.id)), R = L.filter((p) => !q || ici.has(p.id)).map((p) => ({ p, r: periode([p], c) })), gros = (a, b) => b.p.valeur - a.p.valeur, calme = (x) => (x.r.p === null || x.p.nature === "garanti" ? 1 : 0); // livrets et lignes sans cours : ensemble, après celles qui bougent
  R.sort({ gros, mieux: (a, b) => calme(a) - calme(b) || b.r.p - a.r.p || gros(a, b), moins: (a, b) => calme(a) - calme(b) || a.r.p - b.r.p || gros(a, b), gain: (a, b) => calme(a) - calme(b) || (b.r.g || 0) - (a.r.g || 0) || gros(a, b) }[S.tri]);
  const vus = S.tous || q ? R : R.slice(0, 6);
  return `<div class="titre-bloc"><h2>Actifs</h2><span>${pluriel(L.length, "ligne")}, gains ${quand({ g: 0, complet: true }, c)}</span></div>${L.length < 3 ? "" : `<div class="p-outils"><label class="recherche">${ico("search", 20)}<input type="search" placeholder="Chercher dans mes actifs" aria-label="Chercher dans mes actifs" value="${h(S.q)}" data-i="pat-q" autocomplete="off" enterkeyhint="search"></label>
  <div class="puces glisse" role="radiogroup" aria-label="Trier">${TRIS.map(([v, t]) => `<button class="puce ${S.tri === v ? "on" : ""}" role="radio" aria-checked="${S.tri === v}" data-a="pat-tri" data-v="${v}">${t}</button>`).join("")}</div></div>`}
  ${R.length ? `<div class="carte liste">${vus.map((x) => ligneActif(x.p, c)).join("")}</div>` : !L.length ? "" : `<div class="carte rien"><p class="doux">Rien à ce nom chez toi.</p>${bouton("Le chercher pour l’ajouter", "chercher", { cl: "creux", icone: "search", d: { v: "ajout", q: S.q } })}</div>`}${!q && R.length > 6 ? bouton(S.tous ? "Réduire" : `Voir mes ${R.length} actifs`, "pat-tous", { cl: "creux" }) : ""}${vendus.length && !q ? `<details class="carte vendus" data-k="vendus"><summary><b>Déjà vendus</b><small>${pluriel(vendus.length, "ligne")}</small>${ico("chevron-down", 18)}</summary><div class="liste">${vendus.map((p) => ligneActif(p, c)).join("")}</div></details>` : ""}`;
}

// --- météo --------------------------------------------------------------------------------------------------
const FORCE = { "1j": 2, "7j": 4, "1m": 8, "3m": 12, an: 15, "1a": 20, "5a": 50, "10a": 80, achat: 25 };
function meteo(L, c) {
  const R = L.filter((p) => p.valeur > 0 && p.nature === "variable" && p.c.id !== "stablecoin").map((p) => ({ p, r: periode([p], c) })), connus = R.filter((x) => x.r.g !== null).sort((a, b) => b.p.valeur - a.p.valeur), haut = connus.filter((x) => sens(x.r.g) === "plus").length, bas = connus.filter((x) => sens(x.r.g) === "moins").length, muets = R.length - connus.length; if (connus.length < 2) return "";
  const vus = connus.slice(0, 12), T = somme(vus, (x) => x.p.valeur), [icone, mot] = !haut && !bas ? ["nuage", "Temps calme"] : haut >= bas * 2 ? ["soleil", "Grand soleil"] : bas >= haut * 2 ? ["orage", "Averses"] : ["nuage", "Temps variable"];
  const tuiles = vus.map(({ p, r }) => { const s = sens(r.g), f = Math.abs(r.p || 0) / FORCE[c]; return { id: p.id, nom: p.nom, valeur: Math.max(p.valeur, T * 0.015), teinte: s === "nul" ? "nul" : `${s}-${f > 1 ? 3 : f > 0.3 ? 2 : 1}`, texte: r.p === null ? "" : pc(r.p, { d: 1 }), lu: `${p.nom}, ${eur(p.valeur)}, ${gain(r)}` }; });
  return `<div class="titre-bloc"><h2>Météo des actifs</h2><span>${quand({ g: 0, complet: true }, c)}</span></div><div class="carte meteo-a"><p class="me-tete"><i class="me-ciel">${meteoDessin(icone, 66)}</i><span><b>${mot}</b><small>${[haut && `${haut} en hausse`, bas && `${bas} en baisse`, connus.length - haut - bas && (haut || bas) && pluriel(connus.length - haut - bas, "stable")].filter(Boolean).join(", ") || "Rien n’a bougé"}</small></span></p>${mosaique(tuiles)}<p class="me-leg"><span><i class="moins-3"></i>Baisse</span>${tuiles.some((t) => t.teinte === "nul") ? `<span><i class="nul"></i>Stable</span>` : ""}<span><i class="plus-3"></i>Hausse</span></p><small>Plus la case est grande, plus tu as d’argent dessus. Livrets et cryptos stables n’y sont pas.${connus.length > 12 ? ` Tes 12 plus grosses lignes sur ${connus.length}.` : ""}${muets ? ` ${muets > 1 ? `${muets} lignes attendent` : "1 ligne attend"} un prix assez ancien.` : ""}</small></div>`;
}

// --- bouclier -------------------------------------------------------------------------------------------------
const aAbri = (p) => p.nature === "variable" && p.parts && p.mise > 0;
function parade(L) {
  const Q = L.filter(aAbri), b = bouclier(Q); if (!Q.length || b.part === null) return "";
  const p = Math.round(b.part);
  return `<div class="titre-bloc"><h2>Bouclier</h2></div><button class="carte bouclier" data-a="pat-bouclier">${anneau(b.part, { texte: b.recupere ? `${p} %` : ico("shield", 30) })}<span><b>${b.recupere ? `${eur(b.recupere, { rond: true })} déjà récupérés` : "Rien récupéré pour l’instant"}</b><small>${b.recupere ? `sur ${eur(b.mise, { rond: true })} mis dans des placements qui bougent. ${b.part >= 100 ? "Toute ta mise est revenue : le reste, c’est du gain." : "Cette part-là est déjà revenue sur tes comptes."}` : "Quand tu vends une partie d’un placement, ce que tu encaisses est à l’abri des baisses."}</small></span>${ico("chevron-right", 20)}</button>`;
}
const feuilleBouclier = () => {
  const L = bouclier(visibles().L.filter(aAbri)).lignes;
  return feuille("Bouclier", `<p class="doux">Pour chaque placement qui bouge : la part de ta mise déjà revenue sur tes comptes grâce à des ventes. À 100 %, tu as récupéré tout ce que tu avais mis.</p><div class="liste">${L.map(({ p, ...b }) => `<button class="actif pf-l" data-k="${h(p.id)}" data-a="actif" data-v="${h(p.id)}"><span><b>${h(p.nom)}</b><small>${b.recupere >= b.mise ? `Mise revenue${b.recupere > b.mise ? `, et ${eur(b.recupere - b.mise)} en plus` : ""}` : b.recupere ? `Reste ${eur(b.mise - b.recupere)} sur ${eur(b.mise)}` : `Rien de vendu, ${eur(b.mise)} mis`}</small></span><span class="a-v"><b>${Math.round(b.part || 0)} %</b></span>${barre(b.part || 0, { cl: "verte" })}</button>`).join("")}</div>${mention("Un repère pour comprendre où tu en es, pas une invitation à vendre.")}`);
};

const feuilleTotal = () => {
  const { L, B, s, base } = visibles(), dedans = new Set(L.map((p) => p.id)), hors = B.filter((p) => !dedans.has(p.id)), P = somme(L, (p) => p.valeur), T = somme(B, (p) => p.valeur), comptes = somme(hors.filter((p) => p.c.financier), (p) => p.valeur), murs = T - P - comptes, sans = base.filter((p) => p.inconnue).length, d = V.vue === "crypto" ? 0 : s.dette, rang = (t, v, sous = "", cl = "") => `<div class="calcul ${cl}"><span><b>${t}</b>${sous ? `<small>${sous}</small>` : ""}</span><em>${v}</em></div>`;
  return feuille("D’où vient ce total ?", `${rang(V.vue === "crypto" ? "Mes cryptos" : "Mes placements", eur(P), V.vue === "crypto" ? "Le reste de ton argent est dans « Tout »" : `Livrets, assurance vie, bourse${V.vue === "sans-crypto" ? "" : ", crypto"}…`, V.vue === "crypto" ? "fort" : "")}${comptes ? rang("Comptes et espèces", eur(comptes, { signe: true }), "L’argent de tous les jours") : ""}${murs ? rang("Logements et objets", eur(murs, { signe: true }), "Ce que tu pourrais revendre, à la valeur que tu as notée") : ""}${T !== P ? rang("Tous mes biens", eur(T), "", "fort") : ""}${d ? rang("Ce que je dois", eur(-d), pluriel(s.dettes.length, "crédit ou dette", "crédits et dettes")) : ""}${V.vue === "crypto" ? "" : rang("Patrimoine net", eur(T - d), "Ce qu’il resterait si tu vendais tout et remboursais tout", "fort")}${sans ? `<p class="aide">${ico("circle-alert", 16)} ${pluriel(sans, "ligne n’a", "lignes n’ont")} aucun prix : je ne ${sans > 1 ? "les" : "la"} compte pas.</p>` : ""}<p class="aide">${ico("info", 16)} Chaque ligne compte à son dernier prix connu. Touche « Actualiser » pour tout revoir d’un coup.</p><p class="aide">${ico("chart-line", 16)} Une marche dans la courbe, c’est de l’argent ajouté ou retiré, pas un gain ni une perte.</p>`, { pied: bouton("Actualiser mes valeurs", "actualiser", { icone: "refresh-cw" }) });
};
// Ce qui manque, et la feuille où le mettre. Un prix d'il y a un mois ne se rattrape pas en écrivant celui d'aujourd'hui.
const remede = (p, r) => (r.raison === "date" ? ["actif-date", "Compléter"] : r.raison === "mise" ? ["actif-achat", "Compléter"] : p.parts && p.prix === null ? ["actif-prix", "Compléter", "Prix du jour à noter"] : ["actif", "Voir", "Pas de prix noté au début de la période"]);
// Les lignes laissées de côté dans le gain, et ce qu'il leur manque.
const feuilleManque = () => {
  const { base: L, c } = visibles(), r = periode(L, c), M = L.filter((p) => r.manquent.includes(p.id)).map((p) => ({ p, r: periode([p], c) }));
  return feuille("Pour un gain complet", `<p class="doux">Il me manque une information sur ${M.length > 1 ? "ces lignes" : "cette ligne"} pour ${PERIODES.find((x) => x[0] === c)[3].toLowerCase()}. Le reste est bien compté.</p><div class="liste">${M.map(({ p, r }) => `<button class="actif" data-k="${h(p.id)}" data-a="${remede(p, r)[0]}" data-v="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${remede(p, r)[2] || pourquoiVide(r)}</small></span><span class="p-lien">${remede(p, r)[1]}</span></button>`).join("")}</div>`);
};

const feuilleSans = () => { const L = visibles().base.filter((p) => p.inconnue); return feuille("Il manque un prix", L.length ? `<p class="doux">Sans prix, je ne compte pas ${L.length > 1 ? "ces lignes" : "cette ligne"} dans ton total. Note ${L.length > 1 ? "leur" : "son"} prix du jour et c’est réglé.</p><div class="liste">${L.map((p) => `<button class="actif" data-k="${h(p.id)}" data-a="actif-prix" data-v="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${h(p.parts ? combien(p.quantite) : p.c.nom)}</small></span><span class="p-lien">Compléter</span></button>`).join("")}</div>` : `<p class="op-dit">${ico("check", 18)}<span>Toutes tes lignes ont un prix.</span></p>`); };

// --- ajouter : famille, puis classe, puis fiche -----------------------------------------------
export function ajouter() {
  const g = nav.p.g && G[nav.p.g];
  if (!g) return `<section class="page-ajouter" data-k="aj"><h1>Qu’est-ce que tu ajoutes ?</h1><button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Un nom, un code ISIN, un symbole…</span></button><p class="doux">Ou choisis une famille, je te montre tout ce qui existe dedans.</p><div class="grille-familles">${GROUPES.map((x) => { const n = E.actifs.filter((a) => classeDe(a).groupe === x.id).length; return `<button class="famille" data-a="aller" data-v="ajouter" data-g="${x.id}">${pastille(x.icone, x.serie, 56)}<b>${x.nom}</b><small>${n ? pluriel(n, "ligne") : x.phrase}</small></button>`; }).join("")}</div>${entreeRelais()}</section>`;
  return `<section class="page-ajouter" data-k="aj-${g.id}"><h1>${g.nom}</h1><p class="doux">${g.phrase}</p>${["bourse", "crypto", "metaux", "assurance"].includes(g.id) ? `<button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Chercher par nom ou par code</span></button>` : ""}<div class="grille-classes">${CLASSES.filter((c) => c.groupe === g.id).map((c) => `<button class="classe" data-a="actif-classe" data-v="${c.id}">${pastille(c.icone, g.serie, 44)}<b>${c.nom}</b></button>`).join("")}</div></section>`;
}

// --- actualiser : tous les prix sur un seul écran ------------------------------------------------
// La saisie reste un brouillon jusqu'à « C'est à jour » : une valeur qui change peut être un gain ou un versement, on demande si on ne sait pas.
const B = { v: {}, ou: {}, libre: {}, coupe: {} }, soldeMax = (a) => { const l = a.quantite > 0 ? null : plafondDe(a, E.actifs, E.personnes[0]?.id); return l?.sur === "solde" ? l.max : null; };
const age = (d) => { if (!d) return "jamais vu"; const n = Math.round((+jourLocal(auj()) - +jourLocal(d)) / 864e5); return n < 1 ? "vu aujourd’hui" : n === 1 ? "vu hier" : n < 45 ? `vu il y a ${n} jours` : n < 700 ? `vu il y a ${Math.round(n / 30.4)} mois` : `vu il y a ${Math.round(n / 365)} ans`; };
const vieux = (a) => !a.maj || jourLocal(auj()) - jourLocal(a.maj) > 25 * 864e5 || (a.quantite > 0 && !a.prix);
function ligneAct({ a, c }) {
  const parts = a.quantite > 0, avant = parts ? a.prix : a.valeur, neuf = B.v[a.id], v = neuf !== undefined ? neuf : avant, q = question(a), ecart = neuf && avant ? (neuf / avant - 1) * 100 : 0;
  const etat = !ecart ? `<span class="${vieux(a) ? "vieux" : ""}">${parts ? `${prixDe(c).toLowerCase()}, ` : c.dette ? "reste dû, " : ""}${age(a.maj)}</span>` : Math.abs(ecart) > 60 ? `<span class="vieux">${pct(ecart, { signe: true, d: 0 })}, tu es sûr ?</span>` : `<span class="${sens(c.dette ? -ecart * 100 : ecart * 100)}">${pct(ecart, { signe: true, d: 1 })}</span>`;
  return `<div class="ligne act ${saisie(v, 8).length > 9 ? "long" : ""}" data-k="${h(a.id)}">${pastille(c.icone, G[c.groupe].serie, 40)}<span class="l-nom"><b>${h(a.nom)}</b><span class="mini-etat">${etat}</span></span>${montant("act-valeur", v, { d: { v: a.id }, nom: a.nom, fin: parts ? 8 : 0, ph: parts ? "Prix" : "0" })}${q ? `<div class="act-q"><small>${eur(q.d, { signe: true })} : ça vient d’où ?</small><div class="segments" role="radiogroup" aria-label="Origine de la différence">${[["versement", q.d > 0 ? "Un versement" : "Un retrait"], ["gain", q.d > 0 ? "Un gain" : "Une baisse"]].map(([k, t]) => `<button type="button" role="radio" aria-checked="${B.ou[a.id] === k}" data-a="act-ou" data-v="${h(a.id)}" data-o="${k}">${t}</button>`).join("")}</div></div>` : ""}${B.coupe[a.id] ? `<div class="act-q"><small>Bloqué au plafond, ${eur(soldeMax(a), { clair: true })}.</small><button class="puce" data-a="act-interets" data-v="${h(a.id)}">C’est plus, avec les intérêts</button></div>` : ""}</div>`;
}
export function actualiser() {
  const rang = (c) => GROUPES.findIndex((g) => g.id === c.groupe), L = E.actifs.filter((a) => !(a.ops?.length && aParts(a) && !(a.quantite > 0))).map((a) => ({ a, c: classeDe(a), ...mesurer(a) })).sort((x, y) => rang(x.c) - rang(y.c)), A = L.filter((l) => vieux(l.a)), D = L.filter((l) => !vieux(l.a));
  const net = somme(L, (l) => { const v = B.v[l.a.id], x = v === undefined || v === null ? l.valeur : l.a.quantite > 0 ? Math.round(l.a.quantite * v) : Math.round(v); return l.c.dette ? -x : x; });
  const bloc = (t, X) => (X.length ? `${A.length && D.length ? `<div class="titre-bloc"><h2>${t}</h2><span>${pluriel(X.length, "ligne")}</span></div>` : ""}<div class="carte liste">${X.map(ligneAct).join("")}</div>` : "");
  return `<section class="page-actualiser"><h1>Actualiser mes valeurs</h1>${parle(A.length ? "Ouvre l’appli de ta banque ou de ton courtier, et change ce qui a bougé. Une fois par mois suffit." : "Tout est frais ! Change seulement ce qui a bougé depuis.")}
  ${E.vus?.relais?.maj || sources.some((x) => x.remplace) ? entreeRelais() : ""}
  ${bloc("À revoir", A)}${bloc("Vu récemment", D)}
  <div class="total"><span>Patrimoine net</span><b data-n="${net}"></b></div><div class="collant">${bouton("C’est à jour", "act-ok", { icone: "check" })}</div></section>`;
}
const question = (a) => { const v = B.v[a.id]; if (v === undefined || v === null || a.quantite > 0 || classeDe(a).dette) return null; const d = Math.round(v) - mesurer(a).valeur; return d && verserOuGagner(a, Math.round(v), auj()) === "demander" ? { d } : null; };
const revue = (a) => { const v = B.v[a.id], vue = v === undefined || v === null ? (a.quantite > 0 ? a.prix : a.valeur) : v; if (vue === null || vue === undefined) return a; if (a.quantite > 0 || classeDe(a).dette) return valoriser(a, vue, auj()); const r = changerValeur(a, Math.round(vue), B.ou[a.id] || verserOuGagner(a, Math.round(vue), auj()), id(), auj()); return r.ok ? r.a : a; };

agir({
  "actif-ajouter": () => aller("ajouter"),
  "actif-classe": (d) => ouvrirNeuf({ classe: d.v }),
  "pat-plier": (d) => { S.ouvert[d.v] = !S.ouvert[d.v]; rendre(); },
  "pat-qui": (d) => { V.qui = d.v; rendre(); },
  "pat-filtre": (d) => { V.vue = d.v; S.tous = S.pf = false; vibrer(6); rendre(); },
  "pat-vue-total": (d) => maj(() => { E.reglages.total = d.v; }),
  "pat-total": () => ouvrir("total", feuilleTotal), "pat-manque": () => ouvrir("manque", feuilleManque), "pat-sans": () => ouvrir("sans", feuilleSans), "pat-aller": (d) => allerBloc(d.v), "pat-bouclier": () => ouvrir("bouclier", feuilleBouclier),
  "pat-tri": (d) => { S.tri = d.v; rendre(); }, "pat-q": (d, el) => { S.q = el.value; rendre(); }, "pat-tous": () => { S.tous = !S.tous; rendre(); }, "pat-pf": () => { S.pf = !S.pf; rendre(); },
  constat: (d) => { const c = tousConseils().find((x) => x.id === d.v); if (c) ouvrir("constat", () => feuilleConseil(c)); },
  "constat-faire": (d, el, ev) => { const c = tousConseils().find((x) => x.id === d.v); fermer("constat"); if (c?.action) faire(c.regle === "achat-manquant" ? "actif-achat" : c.action.a, { ...c.action.d }, el, ev); },
  "constat-note": (d) => { const r = photo(); maj(() => noterConstat(E, d.v, auj())); fermer("constat"); dire("C’est noté, je n’en reparle pas avant 3 mois", { annuler: r }); },
  actualiser: () => { Object.assign(B, { v: {}, ou: {}, coupe: {}, libre: Object.fromEntries(E.actifs.filter((a) => soldeMax(a) !== null && a.valeur > soldeMax(a)).map((a) => [a.id, true])) }); aller("actualiser"); },
  "act-interets": (d, el) => { B.libre[d.v] = true; delete B.coupe[d.v]; el.closest(".act")?.querySelector("input")?.focus(); rendre(); },
  "act-valeur": (d, el) => { const a = E.actifs.find((x) => x.id === d.v), brut = a && lire(el.value, a.quantite > 0 ? 8 : 0); if (!a) return; const max = soldeMax(a), coupe = max !== null && !B.libre[a.id] && brut > max, v = coupe ? max : brut; if (coupe) { el.value = saisie(max); B.coupe[a.id] = true; vibrer(12); } else delete B.coupe[a.id]; el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (v !== null && v >= 0) B.v[a.id] = v; else delete B.v[a.id]; rendre(); },
  "act-ou": (d) => { B.ou[d.v] = d.o; rendre(); },
  "act-ok": (d, el) => {
    if (document.querySelector(".page-actualiser .euro.faux")) { secouer(el); return dire("Un montant est négatif ou illisible. Pour un découvert, ajoute une ligne « Découvert ».", { ton: "non" }); }
    const sans = E.actifs.find((a) => question(a) && !B.ou[a.id]); if (sans) { const q = document.querySelector(`.page-actualiser [data-k="${sans.id}"]`); q?.scrollIntoView({ block: "center", behavior: "smooth" }); secouer(q); return dire(`Dis-moi d’où vient la différence sur « ${sans.nom} »`, { ton: "non" }); }
    const fous = E.actifs.filter((a) => B.v[a.id] !== undefined && enorme(a.quantite > 0 ? a.prix : a.valeur, B.v[a.id], a.quantite > 0));
    avecDoute(fous.length ? [`${fous.slice(0, 3).map((a) => { const x = a.quantite > 0 ? a.prix : a.valeur; return `« ${a.nom} » change de ${pct((B.v[a.id] / x - 1) * 100, { signe: true, d: 0 })}`; }).join(", ")}${fous.length > 3 ? ` et ${fous.length - 3} de plus` : ""}.`] : [], () => {
      const r = photo(); maj(() => { E.actifs = E.actifs.map(revue); noterPatrimoine(); }); B.v = {}; B.ou = {};
      vibrer(); pluie(16, el); aller("patrimoine", {}, { racine: true }); dire("Patrimoine à jour", { annuler: r });
    });
  },
});
