// Le patrimoine quand il est fourni : le filtre du haut, où est l'argent, et une seule liste qui se lit par compte ou ligne par ligne.
// Avec peu de lignes, la page reste une simple liste (patrimoine.js). Chaque bloc se tait quand il n'a rien à dire.
import { E, auj, avoir } from "../etat.js";
import { bouclier } from "../calculs/performance.js";
import { partsTexte } from "../calculs/patrimoine.js";
import { familleDe } from "../calculs/mouvements.js";
import { somme } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, faire, rendre, vibrer, ouvrir, feuille, pastille, pluriel, barre, mention, segments } from "../ui.js";
import { sens } from "./graphes.js";
import { carteRangement } from "./ranger-actif.js";
import { G, V, lignes, periode, portefeuilles, cle, quand, gain, pc, petit, pourquoiVide, periodesVues, barrePeriodes, pasEncore, gainsEn, ligneActif, ligneDette, vendue, prenom, courbeGain, horsGain, familleCrypto, CRYPTOS, rangement, combien } from "./periodes.js";

const S = { lecture: "compte", tri: "gros", tous: false, pf: {}, fam: null };
export const RICHE = 6, moisDe = (k) => new Date(`${k}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long" }), de = (x) => (/^[aeiouyéh]/i.test(x) ? `d’${x}` : `de ${x}`), gros = (v) => eur(v, { rond: Math.abs(v) >= 1000000 });
const bougeant = (p) => p.nature === "variable" && !p.inconnue; const parValeur = (a, b) => b.valeur - a.valeur, restent = (L) => L.filter((p) => !vendue(p)), enPlace = (p) => p.c.financier && p.groupe !== "disponible";

// Un compte du mois n'a pas de fiche : une petite feuille montre le même montant que la liste, et le met à jour.
export const ligneCompte = (c) => `<button class="actif" data-k="cm-${h(c.id)}" data-a="compte-mois" data-v="${h(c.id)}">${pastille("wallet", G.disponible.serie, 40)}<span><b>${h(c.nom)}</b><small>${h([c.cle < auj().slice(0, 7) ? `ton solde ${de(moisDe(c.cle))}` : "de ton mois", prenom(c.personne)].filter(Boolean).join(", "))}</small></span><span class="a-v"><b>${gros(c.solde)}</b></span></button>`;
// La même banque des deux côtés ? On demande : le même argent ne doit pas compter deux fois.
export const doute = (x) => { const a = E.actifs.find((y) => y.id === x.actif); return `<div class="p-doute" data-k="dt-${h(a.id)}"><p>« ${h(a.nom)} », ${eur(a.valeur)} : c’est un des comptes de ton mois ? En attendant, je ne le compte pas.</p><div class="puces">${x.comptes.map((c) => `<button class="puce" data-a="pat-lier" data-v="${h(a.id)}" data-o="${h(c.id)}">Oui, « ${h(c.nom)} »</button>`).join("")}<button class="puce" data-a="pat-lier" data-v="${h(a.id)}" data-o="autre">Non, un compte en plus</button></div></div>`; };
export const dejaCompte = (a) => `<button class="actif" data-k="${h(a.id)}" data-a="actif" data-v="${h(a.id)}">${pastille("wallet", 0, 40)}<span><b>${h(a.nom)}</b><small>déjà compté avec ton compte</small></span></button>`;
// Le montant d'une ligne est celui que le total compte. Deux lignes que rien ne distingue à l'écran : on les numérote.
export function rangeur(s) {
  const T = new Map(s.lignes.map((l) => [l.a.id, l.valeur])), vus = {}, vaut = (p) => T.get(p.id) ?? 0;
  const rang = (p, { c = "achat", ...o } = {}) => { const k = [p.nom, rangement(p.a, p.c), prenom(p.a.qui), o.sous === false ? combien(p.quantite) : ""].join("|"), n = (vus[k] = (vus[k] || 0) + 1); return ligneActif(p, c, { montre: T.has(p.id) ? vaut(p) : p.valeur, ...o, note: [o.note, n > 1 ? `ligne ${n}` : ""].filter(Boolean).join(", ") }); };
  return { rang, vaut };
}

// --- le filtre : tout, les placements, et la crypto à part quand il y a aussi autre chose -----------------------
export function regards(s, B) {
  const P = B.filter(enPlace), C = P.filter((p) => p.groupe === "crypto"), A = P.filter((p) => p.groupe !== "crypto"), mixte = restent(C).length > 0 && restent(A).length > 0, tout = { v: "tout", nom: "Tout", titre: "Ce que je possède vraiment", L: B, total: s.net }, X = [tout];
  const un = (v, nom, titre, L) => X.push({ v, nom, titre, L, total: somme(L, (p) => p.valeur) });
  if (restent(P).length) un("placements", restent(A).length ? "Placements" : "Crypto", restent(A).length ? "Mes placements" : "Ma crypto", P);
  if (mixte) un("crypto", "Crypto", "Ma crypto", C);
  return { X, x: X.find((y) => y.v === V.vue) || tout, P, C };
}
export const filtre = ({ X, x }) => (X.length < 2 ? "" : `<div class="p-filtre" style="--n:${X.length}" role="radiogroup" aria-label="Ce que je regarde">${X.map((y) => `<button role="radio" aria-checked="${y === x}" data-a="pat-filtre" data-v="${y.v}"><b>${y.nom}</b><small>${eur(y.total, { rond: true })}</small></button>`).join("")}</div>`);
// Dans « Tout », une ligne dit ce que les placements ont gagné, et y mène.
const gagne = ({ X, P }) => { const y = X.find((z) => z.v === "placements"), r = y && periode(P, "achat"); return r && r.g !== null ? { y, r } : null; };
/** Le même chiffre sur Bilan : -> { titre, g, dit } ou null. */
export const gainDesPlacements = (s) => { const x = gagne(regards(s, lignes("biens", "tous"))); return x && { titre: x.y.titre, g: x.r.g, dit: gain(x.r) }; };
export function gainPlaces(R) {
  const x = gagne(R); if (!x) return ""; const { y, r } = x;
  return `<button class="p-achat" data-k="gain-places" data-a="pat-filtre" data-v="placements"><span>${y.titre} depuis l’achat</span><b class="${sens(r.g)}">${gain(r)}</b>${ico("chevron-right", 18)}</button>`;
}
export function teteRegard(x, etats) {
  const c = cle(x.L), r = periode(x.L, c), a = c === "achat" ? null : periode(x.L, "achat"), P = periodesVues(x.L), part = r.manquent?.length ? `, sur ${Math.max(1, Math.min(99, Math.round(r.part * 100)))} % du montant` : "", dort = somme(x.L.filter((p) => p.c.id === "especes-titres"), (p) => p.valeur), hors = [horsGain(x.L, r, c), dort && r.g !== null && r.p !== null ? `Les ${eur(dort, { rond: dort % 100 === 0 })} pas encore placés ne comptent pas dans ce pourcentage.` : ""].filter(Boolean).join(" "), courbe = r.g !== null && r.serie.length > 1 ? courbeGain(x.L, r, c, { cle: `vue-${x.v}` }) : "";
  return `<div class="carte-net pt-tete" data-k="vue-${x.v}"><small class="p-titre">${x.titre}</small><b class="tres-gros" data-k="total" data-n="${x.total}" data-rond></b><div class="p-etats" data-k="etats">${etats}</div>
  <div class="p-courbe" data-suivi><p class="p-gain">${r.g === null ? `<span>${pourquoiVide(r)}</span>` : `<b class="${sens(r.g)}">${gain(r)}</b> <span>${quand(r, c)}${part}</span>`}</p><div class="s-lu" data-k="s-lu" data-libre="lu" aria-hidden="true"></div>${pasEncore(P, "de valeur", `Voici ${quand(r, c)}.`)}${courbe}${barrePeriodes(c, P)}
  ${a && a.g !== null ? `<p class="p-achat simple"><span>Depuis l’achat</span><b class="${sens(a.g)}">${gain(a)}</b></p>` : ""}${hors ? `<p class="p-hors">${hors}</p>` : ""}</div></div>`;
}

// --- où est l'argent ----------------------------------------------------------------------------------------
function familles(s, x, D) {
  const F = new Map(), { vaut } = rangeur(s), pieces = x.v === "crypto" || x.L.every((p) => p.groupe === "crypto"), de = (p) => (pieces ? familleCrypto(p) : familleDe(p.a)); for (const p of restent(x.L)) if (!D.has(p.id)) F.set(de(p), [...(F.get(de(p)) || []), p]);
  if (x.v === "tout" && s.comptes.length && !F.has("disponible")) F.set("disponible", []);
  return [...F].map(([g, P]) => { const C = x.v === "tout" && g === "disponible" ? s.comptes : []; return { g, P: [...P].sort(parValeur), C, nom: pieces ? CRYPTOS[g][0] : G[g].nom, teinte: pieces ? CRYPTOS[g][1] : G[g].serie, icone: pieces ? "bitcoin" : G[g].icone, v: somme(P, vaut) + somme(C, (c) => c.solde) }; }).sort((a, b) => b.v - a.v);
}
const enDoute = (s) => new Set(s.doutes.map((y) => y.actif));
export function argent(s, x) {
  const F = familles(s, x, enDoute(s)), D = x.v === "tout" ? s.dettes : [], T = somme(F.filter((f) => f.v > 0), (f) => f.v), parts = partsTexte(F.map((f) => Math.max(0, f.v)), T); if (F.length + (D.length ? 1 : 0) < 2) return "";
  const rang = (g, i, nom, v, part) => `<button class="f-rang" data-k="f-${g}" data-a="pat-famille" data-v="${g}"><i class="${i}"></i><span>${nom}</span><b>${gros(v)}<small>${part}</small></b>${ico("chevron-right", 18)}</button>`;
  return `<div class="titre-bloc"><h2>Où est l’argent</h2></div><div class="carte familles">${T ? `<div class="empile" role="img" aria-label="${h(F.map((f, i) => `${f.nom} ${parts[i]}`).join(", "))}">${F.filter((f) => f.v > 0).map((f) => `<i class="s${f.teinte}" style="flex-grow:${((f.v / T) * 100).toFixed(2)}"></i>`).join("")}</div>` : ""}
  <div class="f-rangs">${F.map((f, i) => rang(f.g, `s${f.teinte}`, f.nom, f.v, parts[i])).join("")}${D.length ? rang("dettes", "dette", G.dettes.nom, -s.dette, "à rembourser") : ""}</div></div>`;
}
const LOGE = ["pea", "cto", "assurance-vie", "per", "retraite", "crypto", "crowdfunding", "scpi"];
function feuilleFamille() {
  const s = avoir(), x = regards(s, lignes("biens", "tous")).x, { rang, vaut } = rangeur(s); if (S.fam === "dettes") return feuille(G.dettes.nom, `<div class="ac-total"><small>À rembourser</small><b class="tres-gros" data-n="${-s.dette}"></b></div><div class="liste">${[...s.dettes].sort(parValeur).map(ligneDette).join("")}</div>`);
  const f = familles(s, x, enDoute(s)).find((y) => y.g === S.fam); if (!f) return feuille("Où est l’argent", `<p class="doux">Il n’y a plus rien ici.</p>`);
  // Des lignes logées dans un compte se rangent sous ce compte, avec son total : un compte-titres et un PEA ne se mélangent pas.
  const K = portefeuilles(f.P).sort(parValeur), logees = K.some((y) => LOGE.includes(y.enveloppe) && y.positions.length > 1), ligne = (o) => (p) => rang(p, { note: s.duMois[p.id] ? "suit ton mois" : "", ...o }), seules = logees ? K.filter((y) => !LOGE.includes(y.enveloppe)).flatMap((y) => y.positions).sort(parValeur) : f.P;
  const compte = (y, i, T) => { const r = periode(y.positions, "achat"), vides = y.positions.filter((p) => p.inconnue).length, tout = portefeuilles(x.L).find((z) => z.cle === y.cle)?.positions.filter((p) => !vendue(p)).length || 0, ailleurs = tout - y.positions.length;
    return `<details class="f-compte" data-k="fc-${h(y.cle)}" ${T.length === 1 ? "open" : ""}><summary>${pastille(y.enveloppe === "crypto" ? "bitcoin" : "folder", y.enveloppe === "crypto" ? G.crypto.serie : G.bourse.serie, 40)}<span><b>${h([y.nom, y.plateforme !== y.nom ? y.plateforme : ""].filter(Boolean).join(" "))}</b><small>${h([prenom(y.qui), pluriel(y.positions.length, "ligne")].filter(Boolean).join(", "))}${vides ? `, <em>${vides} prix à noter</em>` : ""}</small></span><span class="a-v"><b>${gros(somme(y.positions, vaut))}</b>${petit(r)}</span>${ico("chevron-down", 18)}</summary><div class="liste">${y.positions.sort(parValeur).map(ligne({ sous: false })).join("")}</div><button class="lien" data-a="portefeuille" data-v="${h(y.cle)}">${ailleurs > 0 ? `Voir tout ce compte (${pluriel(tout, "ligne")})` : "Voir ce compte"}</button></details>`; };
  return feuille(f.nom, `<div class="ac-total"><small>${pluriel(f.P.length + f.C.length, "ligne")}</small><b class="tres-gros" data-n="${f.v}"></b></div>${carteRangement(new Set(f.P.map((p) => p.id)))}${E.vus.rangement || !f.P.length ? "" : `<p class="aide">${ico("hand", 16)} <span>Reste appuyé sur une ligne pour la déplacer.</span></p>`}${f.P.some(bougeant) ? gainsEn() : ""}${logees ? `<div class="f-comptes">${K.filter((y) => LOGE.includes(y.enveloppe)).map(compte).join("")}</div>` : ""}${f.C.length || seules.length ? `<div class="liste">${f.C.map(ligneCompte).join("")}${seules.map(ligne()).join("")}</div>` : ""}`);
}

// --- la liste, par compte ------------------------------------------------------------------------------------
// Quand la crypto a son propre groupe, l'autre le dit : le mot « Placements » n'a qu'un seul montant sur la page.
const RANGS = [["comptes", "Comptes et épargne", (p) => p.groupe === "disponible"], ["places", "Placements", (p) => enPlace(p) && p.groupe !== "crypto"], ["crypto", "Crypto", (p) => p.groupe === "crypto"], ["murs", "Immobilier", (p) => !p.c.financier && p.groupe === "immobilier"], ["objets", "Autres biens", (p) => !p.c.financier && !["immobilier", "disponible"].includes(p.groupe)]], PAR = 5;
function ranges(s, x, c) {
  const { rang, vaut } = rangeur(s), D = enDoute(s), tout = x.v === "tout", L = restent(x.L).filter((p) => !D.has(p.id)), corps = [], cryptos = L.some((p) => p.groupe === "crypto");
  const pf = (y) => { const r = periode(y.positions, c), vides = y.positions.filter((p) => p.inconnue).length, sous = [y.plateforme && y.plateforme !== y.nom ? y.plateforme : "", prenom(y.qui), pluriel(y.positions.length, "ligne")].filter(Boolean).join(", "); return `<button class="actif pf-l" data-k="pf-${h(y.cle)}" data-a="portefeuille" data-v="${h(y.cle)}">${pastille(y.enveloppe === "crypto" ? "bitcoin" : "folder", y.enveloppe === "crypto" ? G.crypto.serie : G.bourse.serie, 40)}<span><b>${h(y.nom)}</b><small>${h(sous)}${vides ? `, <em>${vides} prix à noter</em>` : ""}</small></span><span class="a-v"><b${vides === y.positions.length ? ' class="note"' : ""}>${vides === y.positions.length ? "prix à noter" : gros(y.valeur)}</b>${vides === y.positions.length ? "" : petit(r)}</span></button>`; };
  const groupe = (k, nom, v, R, fin = "") => { if (!R.length && !fin) return; const vus = S.pf[k] || R.length <= PAR + 1 ? R : R.slice(0, PAR); corps.push(`<div class="r-famille" data-k="rg-${k}"><p class="r-titre"><b>${nom}</b><b>${gros(v)}</b></p>${vus.join("")}${vus.length < R.length ? `<button class="lien" data-a="pat-pf" data-v="${k}">Voir les ${R.length - vus.length} autres</button>` : ""}${fin}</div>`); };
  for (const [k, nom, est] of RANGS) {
    const Q = L.filter(est).sort((a, b) => vaut(b) - vaut(a)), C = k === "comptes" && tout ? s.comptes : [], total = somme(Q, vaut) + somme(C, (y) => y.solde), doutes = k === "comptes" && tout ? s.doutes.map(doute).join("") : "";
    if (!["places", "crypto"].includes(k)) { groupe(k, nom, total, [...C.map(ligneCompte), ...Q.map((p) => rang(p, { c, note: s.duMois[p.id] ? "suit ton mois" : "" }))], doutes); continue; }
    groupe(k, k === "places" && cryptos ? "Placements hors crypto" : nom, total, portefeuilles(Q).sort(parValeur).map((y) => (y.positions.length === 1 ? rang(y.positions[0], { c }) : pf(y))));
  }
  const deja = tout ? E.actifs.filter((a) => s.deja.includes(a.id)) : []; if (tout && (s.dettes.length || deja.length)) groupe("dettes", "Crédits et dettes", -s.dette, [...[...s.dettes].sort(parValeur).map(ligneDette), ...deja.map(dejaCompte)]);
  return corps.length ? `<div class="carte liste ranges familles-l">${corps.join("")}</div>` : "";
}

// --- la liste, ligne par ligne : ce qui pèse, ce qui monte, ce qui baisse ---------------------------------------
const TRIS = [["gros", "Plus gros"], ["mieux", "En hausse"], ["moins", "En baisse"]], VUS = 8, bouge = (y) => y.r.g !== null && y.r.p !== null && y.p.nature === "variable" && y.p.c.id !== "stablecoin";
const parGain = (P, c) => restent(P).map((p) => ({ p, r: periode([p], c) }));
function unParUn(P, c) {
  const T = parGain(P, c), g = (a, b) => b.p.valeur - a.p.valeur, R = { gros: () => T.sort(g), mieux: () => T.filter((y) => bouge(y) && y.r.g > 0).sort((a, b) => b.r.p - a.r.p || g(a, b)), moins: () => T.filter((y) => bouge(y) && y.r.g < 0).sort((a, b) => a.r.p - b.r.p || g(a, b)) }[S.tri]();
  const vus = S.tous || R.length <= VUS + 1 ? R : R.slice(0, VUS);
  return `<div class="puces glisse" role="radiogroup" aria-label="Montrer">${TRIS.map(([v, t]) => `<button class="puce ${S.tri === v ? "on" : ""}" role="radio" aria-checked="${S.tri === v}" data-a="pat-tri" data-v="${v}">${t}</button>`).join("")}</div>
  ${R.length ? `<div class="carte liste">${vus.map((y) => ligneActif(y.p, c, { part: S.tri !== "gros" })).join("")}</div>` : `<p class="op-dit">${ico("info", 18)}<span>${S.tri === "moins" ? "Rien n’est en baisse" : "Rien n’est en hausse"} ${quand({ g: 0, complet: true }, c)}.</span></p>`}${vus.length < R.length ? bouton(`Voir les ${R.length} lignes`, "pat-tous", { cl: "creux" }) : S.tous && R.length > VUS + 1 ? bouton("Réduire", "pat-tous", { cl: "creux" }) : ""}`;
}
/** Une seule liste, deux façons de la lire. Les lignes vendues restent en dessous. */
export function tousMesBiens(s, x) {
  const tout = x.v === "tout", c = tout ? "achat" : cle(x.L), D = enDoute(s), Q = x.L.filter((p) => !D.has(p.id)), vendus = x.L.filter(vendue), deux = restent(Q).length > 2, un = deux && S.lecture === "ligne";
  return `<div class="p-bloc" data-bloc="liste"><div class="titre-bloc"><h2>${tout ? "Tout ce que j’ai" : "Dedans"}</h2></div>${deux ? segments("pat-lecture", [["compte", "Par compte"], ["ligne", "Ligne par ligne"]], un ? "ligne" : "compte", { nom: "Façon de lire la liste" }) : ""}${Q.some(bougeant) ? gainsEn(`gains ${quand({ g: 0, complet: true }, c)}`) : ""}${un ? unParUn(Q, c) : ranges(s, x, c)}
  ${vendus.length ? `<details class="carte vendus" data-k="vendus"><summary><b>Déjà vendus</b><small>${pluriel(vendus.length, "ligne")}</small>${ico("chevron-down", 18)}</summary><div class="liste">${vendus.map((p) => ligneActif(p, c)).join("")}</div></details>` : ""}</div>`;
}
// Ce qui baisse depuis l'achat, avec son nom : la réponse est écrite, et un geste montre la liste.
export function enBaisse(P) {
  const L = parGain(P, "achat").filter((y) => bouge(y) && y.r.g < 0).sort((a, b) => a.r.p - b.r.p), n = L.length; if (!n) return "";
  return `<button class="p-achat" data-k="en-baisse" data-a="pat-baisse"><span>En baisse depuis l’achat : ${h(L.slice(0, 2).map((y) => y.p.nom).join(n === 2 ? " et " : ", "))}${n > 2 ? ` et ${n - 2} de plus` : ""}</span>${ico("chevron-right", 18)}</button>`;
}

// --- la part de la mise déjà revenue par des ventes : une ligne en bas de page, et le détail derrière -------------
const aAbri = (p) => p.nature === "variable" && p.parts && p.mise > 0;
/** Le détail d'une ligne « Argent déjà récupéré », ou rien si rien n'a été vendu. */
export function recupere(P) { const b = bouclier(P.filter(aAbri)); return !b.recupere || b.part === null ? "" : `${eur(b.recupere, { rond: true })} rendus par tes ventes, sur ${eur(b.mise, { rond: true })} mis`; }
const feuilleBouclier = () => {
  const { P } = regards(avoir(), lignes("biens", "tous")), L = bouclier(P.filter(aAbri)).lignes;
  return feuille("Argent déjà récupéré", `<p class="doux">Pour chaque placement qui bouge : la part de ta mise que tes ventes t’ont déjà rendue. À 100 %, elles ont rendu autant que ta mise, avant impôt. Ce que tu gardes peut encore baisser.</p><div class="liste">${L.map(({ p, ...b }) => `<button class="actif pf-l" data-k="${h(p.id)}" data-a="actif" data-v="${h(p.id)}"><span><b>${h(p.nom)}</b><small>${b.recupere >= b.mise ? `Mise revenue${b.recupere > b.mise ? `, et ${eur(b.recupere - b.mise)} en plus` : ""}` : b.recupere ? `Reste ${eur(b.mise - b.recupere)} sur ${eur(b.mise)}` : `Rien de vendu, ${eur(b.mise)} mis`}</small></span><span class="a-v"><b>${Math.round(b.part || 0)} %</b></span>${barre(b.part || 0, { cl: "verte" })}</button>`).join("")}</div>${mention("Un repère pour comprendre, pas une invitation à vendre ni à garder.")}`);
};

agir({
  "pat-filtre": (d) => { if (V.vue === d.v) return; V.vue = d.v; S.tous = false; S.tri = "gros"; vibrer(8); rendre(); },
  "pat-famille": (d, el, ev) => { // une seule ligne dans la famille : sa fiche, sans feuille entre les deux
    const s = avoir(), f = familles(s, regards(s, lignes("biens", "tous")).x, enDoute(s)).find((y) => y.g === d.v); if (f && f.P.length + f.C.length === 1) return f.P[0] ? faire("actif", { v: f.P[0].id }, el, ev) : faire("compte-mois", { v: f.C[0].id }, el, ev);
    S.fam = d.v; ouvrir("famille", feuilleFamille);
  },
  "pat-pf": (d) => { S.pf[d.v] = true; rendre(); }, "pat-lecture": (d) => { S.lecture = d.o; S.tri = "gros"; vibrer(6); rendre(); },
  "pat-tri": (d) => { S.tri = d.v; S.tous = false; vibrer(6); rendre(); }, "pat-tous": () => { S.tous = !S.tous; rendre(); },
  "pat-baisse": () => { Object.assign(S, { lecture: "ligne", tri: "moins", tous: false }); vibrer(6); rendre(); requestAnimationFrame(() => document.querySelector('.page-patrimoine [data-bloc="liste"]')?.scrollIntoView({ block: "start" })); },
  "pat-bouclier": () => ouvrir("bouclier", feuilleBouclier),
});
