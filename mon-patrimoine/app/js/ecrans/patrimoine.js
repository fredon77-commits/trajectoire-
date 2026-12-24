import { E, M, maj, photo, id, auj, bilanDe, noterPatrimoine } from "../etat.js";
import { synthese, mesurer, classeDe, partsTexte } from "../calculs/patrimoine.js";
import { valoriser, changerValeur, verserOuGagner, aParts } from "../calculs/mouvements.js";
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
import { G, V, PERIODES, prixDe, lignes, periode, portefeuilles, bouclier, cle, quand, gain, pc, pourquoiVide, barrePeriodes, periodesVues, ligneActif, ligneDette, vendue, petit, prenom, quiVu } from "./periodes.js";
import { ouvrirNeuf } from "./actif.js";
import { cartePepite, ideePour } from "./pepite-accueil.js";

const S = { ouvert: {}, total: "", tri: "gros", q: "", tous: false, pf: false };
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const J = { "1j": 1, "7j": 7, "1m": 30, "1a": 365, "5a": 1826, "10a": 3652 };

// Le patrimoine net se suit photo après photo. C'est une évolution, versements compris : jamais présentée comme un gain.
function netVu(net, c, maintenant = Date.now()) {
  const L = E.histo.map((x) => ({ t: +jourLocal(x.d), v: x.net })).filter((x) => x.t < maintenant - 6e4), t0 = J[c] ? maintenant - J[c] * 864e5 : -Infinity, avant = L.filter((x) => x.t <= t0).pop(), serie = [...(avant ? [{ t: t0, v: avant.v }] : []), ...L.filter((x) => x.t > t0), { t: maintenant, v: net }];
  return serie.length < 2 ? { g: null, p: null, serie: [], raison: "photo" } : { g: net - serie[0].v, p: null, serie, complet: !!avant || !J[c], depuis: L.length ? new Date(serie[0].t) : null, raison: null };
}
const VUES = { placements: ["Placements", "Livrets, assurance vie, bourse, crypto… tout ce que tu as mis de côté."], net: ["Patrimoine net", "Tout ce que tu as, moins ce que tu dois."], biens: ["Tous mes biens", "Placements, logements et objets, sans enlever les crédits."] };

function tete(L, X) {
  const { s, T, c, choix } = X, seul = Object.keys(T).length < 2, r = choix === "net" ? netVu(s.net, c) : periode(choix === "biens" ? X.B : L, c), a = choix !== "net" && c !== "achat" ? periode(choix === "biens" ? X.B : L, "achat") : null, foyer = V.qui === "tous";
  const vide = choix === "net" && !foyer ? "La courbe du patrimoine net suit tout le foyer." : choix === "net" ? "Ta courbe commence aujourd’hui. Elle se dessine à chaque mise à jour." : r.raison === "mise" ? "Ajoute tes prix d’achat pour savoir ce que tu as gagné." : r.raison === "interets" ? "Un livret ne baisse pas. Note tes intérêts reçus pour voir ce qu’il te rapporte." : r.raison === "date" ? "Ajoute tes dates d’achat et la courbe se dessine." : "Pas encore de cours ici. Mets tes prix à jour et la courbe se dessine.";
  const net = choix === "net", courbe = net && !foyer ? "" : trajet(r.serie, { ton: net ? "nul" : sens(r.g), cle: `${choix}-${V.vue}-${V.qui}-${c}`, nom: VUES[choix][0] });
  return `<div class="carte-net pt-tete" data-suivi><button class="p-total" data-a="pat-total"><small>${V.vue === "crypto" ? "Ma crypto" : V.vue === "sans-crypto" ? "Mes placements sans crypto" : VUES[choix][0]}${ico("info", 16)}</small><b class="tres-gros" data-n="${T[choix]}" data-rond></b></button>
  <div class="p-gain">${r.g === null ? `<span>${net ? "" : pourquoiVide(r)}</span>` : net ? `<b>${eur(r.g, { signe: true, rond: Math.abs(r.g) >= 100000 })}</b> <span>${c === "achat" ? "depuis le début du suivi" : r.complet ? quand({ g: 0, complet: true }, c) : "depuis le début du suivi"}, versements compris</span>` : `<b class="${sens(r.g)}">${gain(r)}</b> <span>${L.every((p) => p.nature === "garanti") ? `d’intérêts ${c === "achat" ? "depuis le début" : quand(r, c)}` : quand(r, c)}${r.raison === "partiel" ? `, sur <button class="p-lien" data-a="pat-manque">${Math.max(1, Math.min(99, Math.round(r.part * 100)))} % de tes placements</button>` : ""}</span>`}</div>
  ${a && a.g !== null ? `<div class="p-achat">Depuis l’achat : <b class="${sens(a.g)}">${gain(a)}</b></div>` : ""}<div class="s-lu" data-libre="lu"></div>
  ${courbe || `<p class="p-vide">${ico("chart-line", 18)}<span>${vide}</span></p>`}${barrePeriodes(c, net ? PERIODES.map((x) => x[0]).filter((x) => foyer && netVu(s.net, x).g !== null) : periodesVues(choix === "biens" ? X.B : L))}
  ${seul ? "" : `<div class="p-vues" role="radiogroup" aria-label="Montant affiché">${Object.keys(T).map((k) => `<button role="radio" aria-checked="${k === choix}" data-a="pat-vue-total" data-v="${k}"><small>${VUES[k][0]}</small><b>${eur(T[k], { rond: true })}</b></button>`).join("")}</div>`}</div>`;
}

export function patrimoine() {
  quiVu(); const m = M(), dm = m ? bilanDe(m) : null;
  if (!E.actifs.length) return debut(m, dm);
  const tout = lignes("tout"); if (V.vue !== "tout" && (!tout.some((p) => p.groupe === "crypto") || tout.every((p) => p.groupe === "crypto"))) V.vue = "tout";
  const L = V.vue === "tout" ? tout : lignes(V.vue), B = lignes("biens"), s = synthese(E.actifs.filter((a) => V.qui === "tous" || (a.qui || E.personnes[0]?.id) === V.qui)), P = somme(L, (p) => p.valeur), total = somme(B, (p) => p.valeur);
  const T = V.vue !== "tout" ? { placements: P } : { ...(P ? { placements: P } : {}), ...(s.dette || !P ? { net: total - s.dette } : {}), ...(total !== P ? { biens: total } : {}) }, choix = T[E.reglages.total] !== undefined ? E.reglages.total : Object.keys(T)[0], c = cle(L);
  const crypto = tout.filter((p) => p.groupe === "crypto"), mixte = crypto.length > 0 && crypto.length < tout.length, C = V.qui === "tous" && V.vue === "tout" ? constats(E, { depensesMois: depensesMois(), jour: auj(), eur }).filter((x) => x.regle !== DEJA[ideePour("patrimoine")?.sujet]) : [];
  return `<section class="page-patrimoine">${E.personnes.length > 1 ? `<div class="puces glisse">${[["tous", "Tout le foyer"], ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])].map(([v, t]) => `<button class="puce ${V.qui === v ? "on" : ""}" data-a="pat-qui" data-v="${v}" aria-pressed="${V.qui === v}">${h(t)}</button>`).join("")}</div>` : ""}
  ${mixte ? `<div class="p-filtre" role="radiogroup" aria-label="Avec ou sans crypto">${[["tout", "Tout", tout], ["sans-crypto", "Sans crypto", tout.filter((p) => p.groupe !== "crypto")], ["crypto", "Crypto", crypto]].map(([v, t, Q]) => { const r = periode(Q, c); return `<button role="radio" aria-checked="${V.vue === v}" data-a="pat-filtre" data-v="${v}"><b>${t}</b><small class="${sens(r.g)}">${r.p === null ? "–" : pc(r.p)}</small></button>`; }).join("")}</div>` : ""}
  ${tete(L, { s, T, B, c, choix })}
  ${cartePepite("patrimoine")}<div class="duo">${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}${bouton("Actualiser", "actualiser", { cl: "creux", icone: "refresh-cw" })}</div>
  ${C.length ? `<div class="titre-bloc"><h2>À remarquer</h2></div><div class="conseils ${C.length > 1 ? "plusieurs" : ""}">${C.map(conseil).join("")}</div>` : ""}
  ${argent(V.vue === "tout" ? B : L, V.vue === "tout" ? s : { dettes: [], dette: 0 }, c)}${L.length ? ranges(L, c) + actifs(L, c) + meteo(L, c) + parade(L) : ""}${fiscalResume(V.vue)}
  ${m ? planResume(m, dm) || bouton(m.plan ? "Reprendre ma répartition" : "Répartir une somme", "vers-plan", { cl: "creux", icone: "chart-pie" }) : ""}${blocProfil()}
  ${lectures()}${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}</section>`;
}
// Des lectures de plus, branchées par la version d'essai privée. Rien dans l'appli publiée.
const lectures = () => sources.map((x) => [x, x.detail()]).filter(([, t]) => t !== null).map(([x, t]) => `<button class="carte vers-pf" data-k="so-${x.id}" data-a="${x.action}">${pastille(x.icone, 3, 44)}<span><b>${h(x.nom)}</b><small>${h(t)}</small></span>${ico("chevron-right", 20)}</button>`).join("");
const debut = () => `<section class="page-patrimoine"><div class="etat-vide">${pepite({ t: 132, humeur: "content", cl: "flotte" })}<h1>Ton patrimoine commence ici</h1><p class="doux">Une seule ligne suffit pour démarrer. Par quoi tu commences ?</p></div>
  <div class="grille-familles">${[["disponible", "Un livret ou un compte"], ["bourse", "Des actions, un ETF"], ["crypto", "De la crypto"], ["immobilier", "Un logement"]].map(([g, t]) => `<button class="famille" data-a="aller" data-v="ajouter" data-g="${g}">${pastille(G[g].icone, G[g].serie, 52)}<b>${t}</b></button>`).join("")}</div>
  ${bouton("Chercher par son nom", "chercher", { icone: "search", d: { v: "ajout" } })}${bouton("Voir toutes les familles", "actif-ajouter", { cl: "creux", icone: "plus" })}${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}${lectures()}${blocProfil()}</section>`;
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
function argent(B, s, c) {
  const F = new Map(); for (const p of B) F.set(p.groupe, [...(F.get(p.groupe) || []), p]);
  const L = [...F].map(([g, P]) => ({ g, P, v: somme(P, (p) => p.valeur) })).sort((a, b) => b.v - a.v), T = somme(L, (x) => x.v), parts = partsTexte(L.map((x) => x.v), T); if (!s.dettes.length && (!L.length || (L.length === 1 && B.every((p) => p.c.financier)))) return ""; // une seule famille : la liste des actifs suffit
  const rang = (g, nom, serie, v, part, corps) => { const o = !!S.ouvert[g]; return `<div class="f-rang ${o ? "on" : ""}" data-k="f-${g}"><button data-a="pat-plier" data-v="${g}" aria-expanded="${o}"><i class="s${serie}"></i><span>${nom}</span><b>${eur(v, { rond: Math.abs(v) >= 1000000 })}<small>${part}</small></b>${ico("chevron-down", 18)}</button>${o ? `<div class="liste">${corps()}</div>` : ""}</div>`; };
  return `<div class="titre-bloc"><h2>Où est l’argent</h2></div><div class="carte familles">${T ? `<div class="empile" role="img" aria-label="${h(L.map((x, i) => `${G[x.g].nom} ${parts[i]}`).join(", "))}">${L.filter((x) => x.v > 0).map((x) => `<i class="s${G[x.g].serie}" style="flex-grow:${((x.v / T) * 100).toFixed(2)}"></i>`).join("")}</div>` : ""}
  ${L.map((x, i) => rang(x.g, G[x.g].nom, G[x.g].serie, x.v, parts[i], () => [...x.P].sort((a, b) => b.valeur - a.valeur).map((p) => ligneActif(p, c)).join(""))).join("")}
  ${s.dettes.length ? rang("dettes", G.dettes.nom, "0 dette", -s.dette, "à rembourser", () => [...s.dettes].sort((a, b) => b.valeur - a.valeur).map(ligneDette).join("")) : ""}</div>`;
}

// --- portefeuilles ------------------------------------------------------------------------------------------
function ranges(L, c) {
  const P = portefeuilles(L), max = P[0]?.valeur || 1, vus = S.pf ? P : P.slice(0, 5); if (P.length < 2 && L.length < 2) return "";
  return `<div class="titre-bloc"><h2>Portefeuilles</h2><span>${quand({ g: 0, complet: true }, c)}</span></div><div class="carte liste ranges">${vus.map((x) => { const r = periode(x.positions, c), sous = [x.plateforme && x.plateforme !== x.nom ? x.plateforme : "", V.qui === "tous" ? prenom(x.qui) : "", pluriel(x.positions.length, "ligne")].filter(Boolean).join(" · "); return `<button class="actif pf-l" data-k="pf-${h(x.cle)}" data-a="portefeuille" data-v="${h(x.cle)}"><span><b>${h(x.nom)}</b><small>${h(sous)}</small></span><span class="a-v"><b>${eur(x.valeur, { rond: x.valeur >= 1000000 })}</b>${petit(r)}</span>${barre((x.valeur / max) * 100, { nom: `${Math.round(x.part)} % de tes placements` })}</button>`; }).join("")}</div>${P.length > 5 ? bouton(S.pf ? "Réduire" : `Voir les ${P.length} portefeuilles`, "pat-pf", { cl: "creux" }) : ""}`;
}

// --- actifs : chercher et trier -------------------------------------------------------------------------------
const TRIS = [["gros", "Plus gros"], ["mieux", "Meilleurs"], ["moins", "Moins bons"], ["gain", "Gain en €"]];
function actifs(L, c) {
  const vendus = L.filter(vendue); L = L.filter((p) => !vendue(p)); if (!L.length && !vendus.length) return "";
  const q = plat(S.q.trim()), R = L.filter((p) => !q || plat(`${p.nom} ${p.a.plateforme || ""} ${p.c.nom} ${p.a.ref?.code || ""}`).includes(q)).map((p) => ({ p, r: periode([p], c) })), fin = (x) => (x === null ? -Infinity : x);
  R.sort({ gros: (a, b) => b.p.valeur - a.p.valeur, mieux: (a, b) => fin(b.r.p) - fin(a.r.p), moins: (a, b) => (a.r.p ?? Infinity) - (b.r.p ?? Infinity), gain: (a, b) => fin(b.r.g) - fin(a.r.g) }[S.tri]);
  const vus = S.tous || q ? R : R.slice(0, 6);
  return `<div class="titre-bloc"><h2>Actifs</h2><span>${pluriel(L.length, "ligne")}</span></div>${L.length < 3 ? "" : `<div class="p-outils"><label class="recherche">${ico("search", 20)}<input type="search" placeholder="Chercher dans mes actifs" aria-label="Chercher dans mes actifs" value="${h(S.q)}" data-i="pat-q" autocomplete="off" enterkeyhint="search"></label>
  <div class="puces glisse" role="radiogroup" aria-label="Trier">${TRIS.map(([v, t]) => `<button class="puce ${S.tri === v ? "on" : ""}" role="radio" aria-checked="${S.tri === v}" data-a="pat-tri" data-v="${v}">${t}</button>`).join("")}</div></div>`}
  ${R.length ? `<div class="carte liste">${vus.map((x) => ligneActif(x.p, c)).join("")}</div>` : !L.length ? "" : `<div class="carte rien"><p class="doux">Rien à ce nom chez toi.</p>${bouton("Le chercher pour l’ajouter", "chercher", { cl: "creux", icone: "search", d: { v: "ajout", q: S.q } })}</div>`}${!q && R.length > 6 ? bouton(S.tous ? "Réduire" : `Voir mes ${R.length} actifs`, "pat-tous", { cl: "creux" }) : ""}${vendus.length && !q ? `<details class="carte vendus" data-k="vendus"><summary><b>Déjà vendus</b><small>${pluriel(vendus.length, "ligne")}</small>${ico("chevron-down", 18)}</summary><div class="liste">${vendus.map((p) => ligneActif(p, c)).join("")}</div></details>` : ""}`;
}

// --- météo --------------------------------------------------------------------------------------------------
const FORCE = { "1j": 2, "7j": 4, "1m": 8, "1a": 20, "5a": 50, "10a": 80, achat: 25 };
function meteo(L, c) {
  const R = L.filter((p) => p.valeur > 0).map((p) => ({ p, r: periode([p], c) })), connus = R.filter((x) => x.r.g !== null && x.p.nature !== "garanti"), haut = connus.filter((x) => sens(x.r.g) === "plus").length, bas = connus.filter((x) => sens(x.r.g) === "moins").length; if (R.length < 3 || !connus.length) return "";
  const gros = [...R].sort((a, b) => b.p.valeur - a.p.valeur), vus = gros.slice(0, 12), T = somme(vus, (x) => x.p.valeur), [icone, mot] = !haut && !bas ? ["nuage", "Temps calme"] : haut >= bas * 2 ? ["soleil", "Grand soleil"] : bas >= haut * 2 ? ["orage", "Averses"] : ["nuage", "Temps variable"];
  const tuiles = vus.map(({ p, r }) => { const s = r.g === null ? "nul" : sens(r.g), f = Math.abs(r.p || 0) / FORCE[c]; return { id: p.id, nom: p.nom, valeur: Math.max(p.valeur, T * 0.012), teinte: s === "nul" ? "nul" : `${s}-${f > 1 ? 3 : f > 0.3 ? 2 : 1}`, texte: r.p === null ? "" : pc(r.p, { d: 1 }), lu: `${p.nom}, ${eur(p.valeur)}, ${r.g === null ? "pas de cours sur cette période" : gain(r)}` }; });
  return `<div class="titre-bloc"><h2>Météo des actifs</h2><span>${quand({ g: 0, complet: true }, c)}</span></div><div class="carte meteo-a"><p class="me-tete"><i class="me-ciel">${meteoDessin(icone, 66)}</i><span><b>${mot}</b><small>${[haut && `${haut} en hausse`, bas && `${bas} en baisse`].filter(Boolean).join(", ") || "Rien n’a bougé"}</small></span></p>${mosaique(tuiles)}<p class="me-leg"><span><i class="moins-3"></i>Baisse</span><span><i class="nul"></i>Stable ou garanti</span><span><i class="plus-3"></i>Hausse</span></p><small>Plus la case est grande, plus tu as d’argent dessus.${gros.length > 12 ? ` Tes 12 plus grosses lignes sur ${gros.length}.` : ""}</small></div>`;
}

// --- bouclier -------------------------------------------------------------------------------------------------
function parade(L) {
  const Q = L.filter((p) => p.nature === "variable" && p.mise > 0), b = bouclier(Q); if (!Q.length || b.part === null) return "";
  const p = Math.round(b.part);
  return `<div class="titre-bloc"><h2>Bouclier</h2></div><button class="carte bouclier" data-a="pat-bouclier">${anneau(b.part, { texte: b.recupere ? `${p} %` : ico("shield", 30) })}<span><b>${b.recupere ? `${eur(b.recupere, { rond: true })} déjà récupérés` : "Rien récupéré pour l’instant"}</b><small>${b.recupere ? `sur ${eur(b.mise, { rond: true })} mis dans des placements qui bougent. ${b.part >= 100 ? "Toute ta mise est revenue : le reste, c’est du gain." : "Cette part-là est déjà revenue sur tes comptes."}` : "Quand tu vends une partie d’un placement, ce que tu encaisses est à l’abri des baisses."}</small></span>${ico("chevron-right", 20)}</button>`;
}
const feuilleBouclier = () => {
  const L = lignes().filter((p) => p.nature === "variable" && p.mise > 0).map((p) => ({ p, b: bouclier([p]) })).sort((a, b) => (b.b.part || 0) - (a.b.part || 0));
  return feuille("Bouclier", `<p class="doux">Pour chaque placement qui bouge : la part de ta mise déjà revenue sur tes comptes grâce à des ventes. À 100 %, tu as récupéré tout ce que tu avais mis.</p><div class="liste">${L.map(({ p, b }) => `<button class="actif pf-l" data-k="${h(p.id)}" data-a="actif" data-v="${h(p.id)}"><span><b>${h(p.nom)}</b><small>${eur(b.recupere)} sur ${eur(b.mise)}</small></span><span class="a-v"><b>${Math.round(b.part || 0)} %</b></span>${barre(b.part || 0, { cl: "verte" })}</button>`).join("")}</div>${mention("Un repère pour comprendre où tu en es, pas une invitation à vendre.")}`);
};

const feuilleTotal = () => {
  const s = synthese(E.actifs.filter((a) => V.qui === "tous" || (a.qui || E.personnes[0]?.id) === V.qui)), P = somme(lignes("tout"), (p) => p.valeur), T = somme(lignes("biens"), (p) => p.valeur), rang = (t, v, sous = "", cl = "") => `<div class="calcul ${cl}"><span><b>${t}</b>${sous ? `<small>${sous}</small>` : ""}</span><em>${v}</em></div>`;
  return feuille("D’où vient ce total ?", `${rang("Mes placements", eur(P), "Livrets, assurance vie, bourse, crypto…")}${T !== P ? rang("Logements et objets", eur(T - P, { signe: true }), "Ce que tu pourrais revendre, à la valeur que tu as notée") : ""}${rang("Tous mes biens", eur(T), "", "fort")}${s.dette ? rang("Ce que je dois", eur(-s.dette), pluriel(s.dettes.length, "crédit ou dette", "crédits et dettes")) : ""}${rang("Patrimoine net", eur(T - s.dette), "Ce qu’il resterait si tu vendais tout et remboursais tout", "fort")}<p class="aide">${ico("info", 16)} Une ligne sans prix à jour compte à son dernier prix connu. Touche « Actualiser » pour tout revoir d’un coup.</p><p class="aide">${ico("chart-line", 16)} Une marche dans la courbe, c’est de l’argent ajouté ou retiré, pas un gain ni une perte.</p>`, { pied: bouton("Actualiser mes valeurs", "actualiser", { icone: "refresh-cw" }) });
};
// Les lignes laissées de côté dans le gain, et ce qu'il leur manque.
const feuilleManque = () => {
  const L = lignes(), c = cle(L), r = periode(L, c), M = L.filter((p) => r.manquent.includes(p.id)).map((p) => ({ p, r: periode([p], c) }));
  return feuille("Pour un gain complet", `<p class="doux">Il me manque une information sur ${M.length > 1 ? "ces lignes" : "cette ligne"} pour ${PERIODES.find((x) => x[0] === c)[3].toLowerCase()}. Le reste est bien compté.</p><div class="liste">${M.map(({ p, r }) => `<button class="actif" data-k="${h(p.id)}" data-a="${r.raison === "date" ? "actif-date" : r.raison === "mise" ? "actif-modifier" : "actif-prix"}" data-v="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${pourquoiVide(r)}</small></span><span class="p-lien">Compléter</span></button>`).join("")}</div>`);
};

// --- ajouter : famille, puis classe, puis fiche -----------------------------------------------
export function ajouter() {
  const g = nav.p.g && G[nav.p.g];
  if (!g) return `<section class="page-ajouter" data-k="aj"><h1>Qu’est-ce que tu ajoutes ?</h1><button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Un nom, un code ISIN, un symbole…</span></button><p class="doux">Ou choisis une famille, je te montre tout ce qui existe dedans.</p><div class="grille-familles">${GROUPES.map((x) => { const n = E.actifs.filter((a) => classeDe(a).groupe === x.id).length; return `<button class="famille" data-a="aller" data-v="ajouter" data-g="${x.id}">${pastille(x.icone, x.serie, 56)}<b>${x.nom}</b><small>${n ? pluriel(n, "ligne") : x.phrase}</small></button>`; }).join("")}</div></section>`;
  return `<section class="page-ajouter" data-k="aj-${g.id}"><h1>${g.nom}</h1><p class="doux">${g.phrase}</p>${["bourse", "crypto", "metaux", "assurance"].includes(g.id) ? `<button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Chercher par nom ou par code</span></button>` : ""}<div class="grille-classes">${CLASSES.filter((c) => c.groupe === g.id).map((c) => `<button class="classe" data-a="actif-classe" data-v="${c.id}">${pastille(c.icone, g.serie, 44)}<b>${c.nom}</b></button>`).join("")}</div></section>`;
}

// --- actualiser : tous les prix sur un seul écran ------------------------------------------------
// La saisie reste un brouillon jusqu'à « C'est à jour » : une valeur qui change peut être un gain ou un versement, on demande si on ne sait pas.
const B = { v: {}, ou: {} };
const age = (d) => { if (!d) return "jamais vu"; const n = Math.round((+jourLocal(auj()) - +jourLocal(d)) / 864e5); return n < 1 ? "vu aujourd’hui" : n === 1 ? "vu hier" : n < 45 ? `vu il y a ${n} jours` : n < 700 ? `vu il y a ${Math.round(n / 30.4)} mois` : `vu il y a ${Math.round(n / 365)} ans`; };
const vieux = (a) => !a.maj || jourLocal(auj()) - jourLocal(a.maj) > 25 * 864e5 || (a.quantite > 0 && !a.prix);
function ligneAct({ a, c }) {
  const parts = a.quantite > 0, avant = parts ? a.prix : a.valeur, neuf = B.v[a.id], v = neuf !== undefined ? neuf : avant, q = question(a), ecart = neuf && avant ? (neuf / avant - 1) * 100 : 0;
  const etat = !ecart ? `<span class="${vieux(a) ? "vieux" : ""}">${parts ? `${prixDe(c).toLowerCase()}, ` : c.dette ? "reste dû, " : ""}${age(a.maj)}</span>` : Math.abs(ecart) > 60 ? `<span class="vieux">${pct(ecart, { signe: true, d: 0 })}, tu es sûr ?</span>` : `<span class="${sens(c.dette ? -ecart * 100 : ecart * 100)}">${pct(ecart, { signe: true, d: 1 })}</span>`;
  return `<div class="ligne act ${saisie(v, 8).length > 9 ? "long" : ""}" data-k="${h(a.id)}">${pastille(c.icone, G[c.groupe].serie, 40)}<span class="l-nom"><b>${h(a.nom)}</b><span class="mini-etat">${etat}</span></span>${montant("act-valeur", v, { d: { v: a.id }, nom: a.nom, fin: parts ? 8 : 0, ph: parts ? "Prix" : "0" })}${q ? `<div class="act-q"><small>${eur(q.d, { signe: true })} : ça vient d’où ?</small><div class="segments" role="radiogroup" aria-label="Origine de la différence">${[["versement", q.d > 0 ? "Un versement" : "Un retrait"], ["gain", q.d > 0 ? "Un gain" : "Une baisse"]].map(([k, t]) => `<button type="button" role="radio" aria-checked="${B.ou[a.id] === k}" data-a="act-ou" data-v="${h(a.id)}" data-o="${k}">${t}</button>`).join("")}</div></div>` : ""}</div>`;
}
export function actualiser() {
  const rang = (c) => GROUPES.findIndex((g) => g.id === c.groupe), L = E.actifs.filter((a) => !(a.ops?.length && aParts(a) && !(a.quantite > 0))).map((a) => ({ a, c: classeDe(a), ...mesurer(a) })).sort((x, y) => rang(x.c) - rang(y.c)), A = L.filter((l) => vieux(l.a)), D = L.filter((l) => !vieux(l.a));
  const net = somme(L, (l) => { const v = B.v[l.a.id], x = v === undefined || v === null ? l.valeur : l.a.quantite > 0 ? Math.round(l.a.quantite * v) : Math.round(v); return l.c.dette ? -x : x; });
  const bloc = (t, X) => (X.length ? `${A.length && D.length ? `<div class="titre-bloc"><h2>${t}</h2><span>${pluriel(X.length, "ligne")}</span></div>` : ""}<div class="carte liste">${X.map(ligneAct).join("")}</div>` : "");
  return `<section class="page-actualiser"><h1>Actualiser mes valeurs</h1>${parle(A.length ? "Ouvre l’appli de ta banque ou de ton courtier, et change ce qui a bougé. Une fois par mois suffit." : "Tout est frais ! Change seulement ce qui a bougé depuis.")}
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
  "pat-filtre": (d) => { V.vue = d.v; vibrer(6); rendre(); },
  "pat-vue-total": (d) => maj(() => { E.reglages.total = d.v; }),
  "pat-total": () => ouvrir("total", feuilleTotal), "pat-manque": () => ouvrir("manque", feuilleManque), "pat-bouclier": () => ouvrir("bouclier", feuilleBouclier),
  "pat-tri": (d) => { S.tri = d.v; rendre(); }, "pat-q": (d, el) => { S.q = el.value; rendre(); }, "pat-tous": () => { S.tous = !S.tous; rendre(); }, "pat-pf": () => { S.pf = !S.pf; rendre(); },
  constat: (d) => { const c = tousConseils().find((x) => x.id === d.v); if (c) ouvrir("constat", () => feuilleConseil(c)); },
  "constat-faire": (d, el, ev) => { const c = tousConseils().find((x) => x.id === d.v); fermer("constat"); if (c?.action) faire(c.action.a, { ...c.action.d }, el, ev); },
  "constat-note": (d) => { const r = photo(); maj(() => noterConstat(E, d.v, auj())); fermer("constat"); dire("C’est noté, je n’en reparle pas avant 3 mois", { annuler: r }); },
  actualiser: () => { B.v = {}; B.ou = {}; aller("actualiser"); },
  "act-valeur": (d, el) => { const a = E.actifs.find((x) => x.id === d.v), v = a && lire(el.value, a.quantite > 0 ? 8 : 0); if (!a) return; el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (v !== null && v >= 0) B.v[a.id] = v; else delete B.v[a.id]; rendre(); },
  "act-ou": (d) => { B.ou[d.v] = d.o; rendre(); },
  "act-ok": (d, el) => {
    if (document.querySelector(".page-actualiser .euro.faux")) { secouer(el); return dire("Un montant est négatif ou illisible. Pour un découvert, ajoute une ligne « Découvert ».", { ton: "non" }); }
    const sans = E.actifs.find((a) => question(a) && !B.ou[a.id]); if (sans) { const q = document.querySelector(`.page-actualiser [data-k="${sans.id}"]`); q?.scrollIntoView({ block: "center", behavior: "smooth" }); secouer(q); return dire(`Dis-moi d’où vient la différence sur « ${sans.nom} »`, { ton: "non" }); }
    const r = photo(); maj(() => { E.actifs = E.actifs.map(revue); noterPatrimoine(); }); B.v = {}; B.ou = {};
    vibrer(); pluie(16, el); aller("patrimoine", {}, { racine: true }); dire("Patrimoine à jour", { annuler: r });
  },
});
