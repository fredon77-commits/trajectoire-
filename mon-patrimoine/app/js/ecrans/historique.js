// « Historique » : où j'en étais hier, il y a une semaine, un mois, un an… Au global, par portefeuille et par placement, avec la même mécanique partout. Le calcul est dans calculs/historique.js.
// Une date inconnue est dite inconnue. Le total compte tout (versements, dépenses) : ce n'est pas un gain, et il n'a pas de couleur. Un placement, lui, montre son gain, sans les versements.
import { avoir, auj, moisNom, histoire } from "../etat.js";
import { totalDepuis } from "../calculs/performance.js";
import { ouEnEtait, ouEnEtaitTout, connuDes, connuLe, jours, joursTout, paquets, marquants, etatLe, LOIN } from "../calculs/historique.js";
import { somme } from "../calculs/budget.js";
import { instantane } from "../services/cours.js";
import { h, ico, eur, agir, aller, bouton, nav, rendre, vibrer, pluriel, segments, pastille, jourLocal } from "../ui.js";
import { G, lignes, position, periode, gainLigne, portefeuilles, prenom, enLettres, enBref, onVerse, pc } from "./periodes.js";
import { regards } from "./patrimoine-vues.js";
import { sens, prixUnite } from "./graphes.js";
import { serre, tuile } from "./mes-chiffres.js";

const PAR = [["jours", "Jours"], ["semaines", "Semaines"], ["mois", "Mois"], ["annees", "Années"]], VUS = 10, S = { par: "jours", n: VUS, tous: false };
const rond = (v, o = {}) => eur(v, { rond: Math.abs(v) >= 1000000, ...o }), signe = (v) => rond(v, { signe: true }), cap = (t) => t[0].toUpperCase() + t.slice(1), jourDit = (d) => `${jourLocal(d).toLocaleDateString("fr-FR", { weekday: "short" })} ${enBref(d)}`, longue = (d) => `${jourLocal(d).toLocaleDateString("fr-FR", { weekday: "long" })} ${enLettres(d)}`;
const aVenir = (d) => `${enLettres(d)}${d.slice(0, 4) === auj().slice(0, 4) ? "" : ` ${d.slice(0, 4)}`}`.replace(/( \d{4})\1$/, "$1");
const garanti = (p) => p.nature === "garanti" || p.c.id === "especes-titres";

// Ce qu'on regarde. v : « tout », « placements » ou « crypto » comme en haut de Patrimoine, « pf:<clé> » un portefeuille, « a:<id> » une ligne. ecart : on montre de combien ça a changé, pas un gain.
function sujet(v = "tout") {
  if (v.startsWith("a:")) { const p = position(v.slice(2)); return p && !p.inconnue ? { v, seul: p, nom: p.nom, L: [p], G: [p], valeur: p.valeur, ecart: garanti(p) } : null; }
  const B = lignes("biens", "tous"); if (v.startsWith("pf:")) { const x = portefeuilles(B).find((y) => y.cle === v.slice(3)); return x ? { v, nom: x.nom, sous: [x.ou, prenom(x.qui), pluriel(x.positions.length, "ligne")].filter(Boolean).join(", "), L: x.positions, G: x.positions, valeur: x.valeur, ecart: x.positions.every(garanti) } : null; }
  const s = avoir(), R = regards(s, B).X, y = R.find((x) => x.v === v) || R[0]; return { v: y.v, R, s, B, tout: y.v === "tout", nom: y.v === "tout" ? "Tout ce que je possède" : y.titre, L: y.L, G: y.G || y.L, livrets: y.livrets, valeur: y.total, ecart: y.v === "tout" };
}
// Le chemin jour après jour se calcule une fois par changement, pas à chaque dessin.
let C = null;
function chemin(x) { const H = histoire(), n = somme(Object.values(instantane()), (y) => y.histo?.length || 0); if (!C || C.H !== H || C.n !== n || C.j !== auj()) C = { H, n, j: auj(), m: new Map() }; if (!C.m.has(x.v)) C.m.set(x.v, x.tout ? joursTout(H, x.s, x.B) : jours(x.L)); return C.m.get(x.v); }
function passe(x) {
  return x.tout ? ouEnEtaitTout(histoire(x.s), x.s) : ouEnEtait(x.L, periode, { G: x.G, ecart: x.ecart });
}
const depuisAchat = (x) => (x.seul ? gainLigne(x.seul, "achat") : periode(x.G, "achat"));
// « +12 € (+1,2 %) ». Un gain a sa couleur, un total n'en a pas.
const ecrit = (x, g, p) => (g === null || g === undefined ? "" : !g ? `<small>inchangé</small>` : `<small class="${x.ecart ? "" : sens(g)}">${signe(g)}${p === null || p === undefined || !Number.isFinite(p) || Math.abs(p) < 0.005 ? "" : ` (${pc(p)})`}</small>`);

// --- où j'en étais ----------------------------------------------------------------------------------------------------
const NOMS = Object.fromEntries(LOIN);
// court : dans une fiche, l’essentiel ; tout le reste est à un toucher.
const verse = (x) => !!x.seul && onVerse(x.seul.a, x.seul.c);
const ESSENTIEL = ["1j", "7j", "1m", "1a", "5a", "10a"];
function rangs(x, T, court = false) {
  const a = x.tout ? null : depuisAchat(x), tous = T.filter((y) => y.v !== undefined && !(x.seul && !x.ecart && a?.depuis === y.d)), su = court && tous.length > 4 ? tous.filter((y) => ESSENTIEL.includes(y.cle)) : tous, t = x.tout ? totalDepuis(histoire(x.s), x.s, "achat") : null;
  const un = (y) => { const dedans = `<span><b>${NOMS[y.cle]}</b><small>${jourDit(y.d)}</small></span><span><b>${rond(y.v)}</b>${ecrit(x, y.g, y.p)}</span>`; return x.seul ? `<div class="tt-m" data-k="hi-${y.cle}">${dedans}</div>` : `<button class="tt-m hi-l" data-k="hi-${y.cle}" data-a="hi-jour" data-v="${h(x.v)}" data-o="${y.d}">${dedans}${ico("chevron-right", 18)}</button>`; };
  const fin = x.tout ? (t && su.at(-1)?.d !== t.depuis ? `<button class="tt-m hi-l" data-k="hi-debut" data-a="hi-jour" data-v="${h(x.v)}" data-o="${t.depuis}"><span><b>Depuis le début</b><small>première photo, ${enBref(t.depuis)}</small></span><span><b>${rond(t.serie[0].v)}</b>${ecrit(x, t.g, t.serie[0].v > 0 ? (t.g / t.serie[0].v) * 100 : null)}</span>${ico("chevron-right", 18)}</button>` : "") : a?.g !== null && a && !x.ecart ? `<div class="tt-m" data-k="hi-achat"><span><b>${verse(x) ? "Depuis le début" : "Depuis l’achat"}</b><small>${a.depuis ? `${x.seul ? "" : "premier achat, "}${enBref(a.depuis)}` : verse(x) ? "date d’ouverture pas notée" : "date d’achat pas notée"}</small></span><span>${a.base > 0 ? `<b>${rond(a.base)} ${verse(x) ? "versés" : "mis"}</b>` : ""}${ecrit(x, a.g, a.p)}</span></div>` : "";
  return su.map(un).join("") + fin;
}
// Ce que le site ne sait pas encore, et quand il le saura. Une ligne achetée après n'est pas une donnée qui manque.
function manque(x, T) {
  const I = T.filter((y) => y.inconnu), A = T.find((y) => y.avant), M = []; if (A) M.push(`${NOMS[A.cle]}, ${x.L.length > 1 ? "tu n’avais encore rien ici" : "tu ne l’avais pas encore"}.`);
  if (I.length) { const H = x.tout ? histoire(x.s)[0]?.d : connuDes(x.G), K = H ? I.map((y) => [NOMS[y.cle], connuLe(y.cle, H)]).filter(([, d]) => d > auj()).slice(0, 2) : []; M.push(H ? `Le site connaît ${x.tout ? "ton total" : x.L.length > 1 ? "toutes ces lignes" : "cette ligne"} depuis le ${enLettres(H)}.${K.length ? ` ${K.map(([n, d]) => `« ${n} » se remplira le ${aVenir(d)}`).join(", ")}.` : ""}` : "Il me manque encore des montants pour remonter plus loin."); }
  return M.length ? `<p class="aide" data-k="hi-manque">${ico("info", 16)} <span>${M.join(" ")}</span></p>` : "";
}
const part = (x, T) => { const p = Math.min(1, ...T.filter((y) => y.v !== undefined && y.part !== undefined).map((y) => y.part)); return p < 0.995 ? ` Pour les dates les plus loin, le gain est connu sur ${Math.max(1, Math.round(p * 100))} % du montant.` : ""; };

// --- jour après jour ----------------------------------------------------------------------------------------------------
const titreDe = (y, par) => (par === "jours" ? (y.d === auj() ? "Aujourd’hui" : cap(jourDit(y.d))) : par === "semaines" ? `Semaine du ${enBref(y.cle)}` : par === "mois" ? cap(moisNom(y.cle, { annee: true })) : y.cle);
function jourApresJour(x) {
  const J = chemin(x), P = Object.fromEntries(PAR.map(([k]) => [k, paquets(J, k)])), choix = PAR.filter(([k]) => k === "jours" || P[k].length > 1), par = choix.some(([k]) => k === S.par) ? S.par : "jours", T = P[par]; if (J.length < 2) return "";
  const vus = T.slice(0, S.n), champ = x.ecart ? "m" : "g", B = par === "mois" ? T.filter((y) => y[champ] !== null && !y.debut).slice(0, 12).map((y) => ({ cle: y.cle, v: y[champ] })).reverse() : [], max = Math.max(...B.map((y) => Math.abs(y.v)), 1), Z = serre(B.map((y) => ({ ...y, ecart: y.v })), max);
  const sous = (y) => { const f = y.m === null ? 0 : y.m - y.g; return [x.seul?.parts && y.prix ? `${prixUnite(y.prix)}${y.q ? ` × ${y.q.toLocaleString("fr-FR", { maximumFractionDigits: 4 })}` : ""}` : "", par !== "jours" && y.d !== auj() ? `au ${enBref(y.d)}` : "", x.ecart ? (x.tout && y.g ? `biens et placements ${signe(y.g)}` : "") : Math.abs(f) >= 100 ? `${f > 0 ? "versé" : "retiré"} ${rond(Math.abs(f))}` : ""].filter(Boolean).join(", "); };
  return `<section class="hi-s" data-k="hi-jours"><div class="titre-bloc"><h2>Jour après jour</h2></div>${choix.length > 1 ? segments("hi-par", choix, par, { nom: "Regrouper par" }) : ""}
  ${B.length > 1 ? `<div class="carte mc-carte"><div class="mc-barres seul${Z.cl}" style="--n:${B.length}" role="img" aria-label="${B.map((y) => `${moisNom(y.cle, { annee: true })} : ${signe(y.v)}`).join(", ")}">${B.map((y, i) => `<div><b>${Z.mot(y.v, i)}</b><span><i class="${y.v < 0 ? "repris" : "cote"}" style="height:${((Math.abs(y.v) / max) * 100).toFixed(1)}%"></i></span><small>${Z.nom(y.cle)}</small></div>`).join("")}</div>${B.some((y) => y.v < 0) ? `<small class="mc-note">Une barre rayée : ${x.ecart ? "le total a baissé" : "une perte"} ce mois-là.</small>` : ""}</div>` : ""}
  <div class="carte liste tt-table">${vus.map((y) => { const v = y[champ], av = y.v - (y.m || 0), petit = sous(y); return `<div class="tt-m" data-k="hj-${y.cle}"><span><b>${titreDe(y, par)}</b>${petit ? `<small>${petit}</small>` : ""}</span><span><b>${rond(y.v)}</b>${y.m === null ? `<small>le départ</small>` : ecrit(x, v, av > 0 ? (v / av) * 100 : null)}</span></div>`; }).join("")}</div>
  ${vus.length < T.length ? bouton(`Voir plus loin (${T.length - vus.length})`, "hi-plus", { cl: "creux" }) : ""}</section>`;
}

// --- les repères --------------------------------------------------------------------------------------------------------
function reperes(x) {
  const J = chemin(x), prix = x.seul?.parts, R = marquants(J, prix ? "prix" : "v"); if (!R || x.ecart && !x.tout) return ""; const le = (d) => (d === auj() ? "c’est aujourd’hui" : `le ${enLettres(d)}`), v = (y) => (prix ? prixUnite(y.prix) : rond(y.v)), loin = prix && R.haut.prix > 0 && x.seul.prix ? ((x.seul.prix - R.haut.prix) / R.haut.prix) * 100 : 0;
  const K = [tuile("arrow-up", prix ? "Prix le plus haut" : "Ton plus haut", v(R.haut), le(R.haut.d)), tuile("arrow-down", prix ? "Prix le plus bas" : "Ton plus bas", v(R.bas), le(R.bas.d)), R.mieux ? tuile("trending-up", "Meilleur jour", signe(R.mieux.g), le(R.mieux.d)) : "", R.pire ? tuile("trending-down", "Moins bon jour", signe(R.pire.g), le(R.pire.d)) : ""].filter(Boolean);
  return `<section class="hi-s" data-k="hi-reperes"><div class="titre-bloc"><h2>Repères</h2></div><div class="mc-tuiles">${K.join("")}</div><p class="aide">${ico("info", 16)} <span>${loin < -0.05 ? `Aujourd’hui, le prix est à ${pc(loin)} de son plus haut connu. ` : ""}${R.plus + R.moins > 1 ? `${pluriel(R.plus, "jour en hausse", "jours en hausse")}, ${R.moins} en baisse` : ""}${R.plus + R.moins > 1 ? `, sur les jours que le site connaît.` : "Sur les dates que le site connaît."}</span></p></section>`;
}

// --- l'index --------------------------------------------------------------------------------------------------------------
const COURT = { "7j": "1 sem.", "1m": "1 mois", "1a": "1 an", achat: "achat" };
function index(x) {
  if (x.seul) return ""; const pf = x.v.startsWith("pf:"), T = pf ? [...x.L].filter((p) => !p.inconnue && p.valeur).map((p) => ({ v: `a:${p.id}`, nom: p.nom, L: [p], valeur: p.valeur, p, serie: G[p.groupe].serie, icone: G[p.groupe].icone })) : portefeuilles(x.L).filter((y) => y.valeur).map((y) => ({ v: y.positions.length > 1 ? `pf:${y.cle}` : `a:${y.positions[0].id}`, nom: y.positions.length > 1 ? y.nom : y.positions[0].nom, sous: [y.ou, prenom(y.qui)].filter(Boolean).join(", "), L: y.positions, valeur: y.valeur, serie: G[y.positions[0].groupe].serie, icone: y.positions.length > 1 ? "folder" : G[y.positions[0].groupe].icone })); if (T.length < (pf ? 2 : 1)) return "";
  T.sort((a, b) => b.valeur - a.valeur); const vus = S.tous ? T : T.slice(0, 6);
  const puces = (y) => { if (y.L.every(garanti)) return ""; const K = Object.keys(COURT).map((c) => [c, c === "achat" && y.p ? gainLigne(y.p, c) : periode(y.L, c)]).filter(([c, r]) => r.g && r.p !== null && (c === "achat" || (r.depuis && r.depuis <= debut(c) && (c !== "7j" || r.complet)))); return K.length ? `<em>${K.slice(-3).map(([c, r]) => `<span>${COURT[c]} <i class="${sens(r.g)}">${pc(r.p)}</i></span>`).join("")}</em>` : ""; };
  return `<section class="hi-s" data-k="hi-index"><div class="titre-bloc"><h2>${pf ? "Ligne par ligne" : "Index"}</h2><span>${pluriel(T.length, pf ? "ligne" : "nom")}</span></div><div class="liste hi-index">${vus.map((y) => `<button class="actif" data-k="hx-${h(y.v)}" data-a="hi-ouvrir" data-v="${h(y.v)}">${pastille(y.icone, y.serie, 40)}<span><b>${h(y.nom)}</b>${y.sous ? `<small>${h(y.sous)}</small>` : ""}${puces(y)}</span><span class="a-v"><b>${rond(y.valeur)}</b></span></button>`).join("")}</div>${vus.length < T.length ? bouton(`Voir les ${T.length}`, "hi-tous", { cl: "creux" }) : ""}</section>`;
}
const DEBUT = {}; const debut = (c) => (DEBUT[auj()] ??= Object.fromEntries(ouEnEtait([], () => ({ g: null })).map((y) => [y.cle, y.d])))[c];

// --- un jour précis ----------------------------------------------------------------------------------------------------------
function unJour(x, o) {
  const J = chemin(x), i = J.findLastIndex((y) => y.d <= o), y = J[i], d = y && (x.tout ? y.d : o), av = J[y?.d === o ? i - 1 : i]?.d, ap = J[i + 1]?.d;
  const barre = `<div class="hi-date"><button class="rond nu" data-a="hi-pas" data-o="${av || ""}" aria-label="Date d’avant"${av ? "" : ` aria-disabled="true"`}>${ico("arrow-left", 22)}</button><input class="saisie ac-date" type="date" aria-label="Choisir une date" value="${o}" min="${J[0].d}" max="${auj()}" data-c="hi-date"><button class="rond nu" data-a="hi-pas" data-o="${ap || ""}" aria-label="Date d’après"${ap ? "" : ` aria-disabled="true"`}>${ico("arrow-right", 22)}</button></div>`;
  const tete = (corps) => `<section class="page-total page-histo" data-k="hi-un"><h1>${cap(longue(d || o))}</h1><p class="doux">${h(x.nom)}</p>${barre}${corps}</section>`;
  if (!y) return tete(`<div class="etat-vide"><h2>Je ne connais pas ce jour-là</h2><p class="doux">Le site connaît ${x.tout ? "ton total" : "ces lignes"} depuis le ${enLettres(J[0].d)}.</p></div>`);
  const X = etatLe(x.tout ? x.B : x.L, d), vu = x.tout ? y.v : X.total, dif = x.valeur - vu, gains = somme(X.la, (z) => z.g) + somme(X.apres, (p) => p.latent || 0), flou = X.la.filter((z) => !z.su).length, K = new Map(X.la.map((z) => [z.p.id, z]));
  const ligne = (z) => `<button class="actif" data-k="hz-${h(z.p.id)}" data-a="hi-ouvrir" data-v="a:${h(z.p.id)}"><span><b>${h(z.p.nom)}</b><small>${[z.su ? "" : "premier montant connu", z.prix && z.q ? `${prixUnite(z.prix)} × ${z.q.toLocaleString("fr-FR", { maximumFractionDigits: 4 })}` : ""].filter(Boolean).join(", ") || "montant noté"}</small></span><span class="a-v"><b>${rond(z.v)}</b>${garanti(z.p) ? ecrit({ ecart: true }, z.p.valeur - z.v, null) : ecrit({}, z.g, z.v > 0 ? (z.g / z.v) * 100 : null)}</span></button>`;
  const groupes = portefeuilles(X.la.map((z) => z.p)).map((g) => ({ nom: g.positions.length > 1 ? g.nom : g.positions[0].nom, Z: g.positions.map((p) => K.get(p.id)).sort((a, b) => b.v - a.v) })).map((g) => ({ ...g, v: somme(g.Z, (z) => z.v), e: somme(g.Z, (z) => z.p.valeur - z.v), g: somme(g.Z, (z) => z.g), fixe: g.Z.every((z) => garanti(z.p)) })).sort((a, b) => b.v - a.v);
  const dette = x.tout ? y.dette || 0 : 0, comptes = x.tout ? vu - X.total + dette : 0, avec = x.tout ? x.s.net - (somme(x.B, (p) => p.valeur) - x.s.dette) : 0, simple = (k, icone, nom, v, e) => `<div class="tt-m" data-k="${k}"><span><b>${nom}</b></span><span><b>${rond(v)}</b>${ecrit({ ecart: true }, e, null)}</span></div>`;
  return tete(`<div class="carte ac-total hi-tete"><small>${d === auj() ? "Aujourd’hui" : x.tout && d !== o ? `Ta photo la plus proche, le ${enLettres(d)}` : "Ce jour-là"}</small><b class="tres-gros" data-k="grand" data-n="${vu}"></b>${d === auj() ? "" : `<p>Aujourd’hui : <b>${rond(x.valeur)}</b>, soit <b>${dif ? signe(dif) : "pareil"}</b>${dif ? " depuis" : ""}.${gains && !x.ecart ? ` Tes gains : <b class="${sens(gains)}">${signe(gains)}</b>.` : gains && x.tout ? ` Dont gains de tes biens et placements : <b class="${sens(gains)}">${signe(gains)}</b>.` : ""}</p>`}</div>
  ${x.tout && (comptes || avec) ? `<div class="carte liste tt-table">${simple("hi-cc", "wallet", "Comptes courants", comptes, avec - comptes)}${dette || x.s.dette ? simple("hi-dt", "landmark", "Crédits à rembourser", -dette, dette - x.s.dette) : ""}</div>` : ""}
  <div class="hi-groupes">${groupes.map((g) => (g.Z.length > 1 && (x.tout || groupes.length > 1) ? `<details class="hi-pf" data-k="hg-${h(g.nom)}"><summary><span><b>${h(g.nom)}</b><small>${pluriel(g.Z.length, "ligne")}</small></span><span class="a-v"><b>${rond(g.v)}</b>${g.fixe ? ecrit({ ecart: true }, g.e, null) : ecrit({}, g.g, g.v > 0 ? (g.g / g.v) * 100 : null)}</span>${ico("chevron-down", 18)}</summary><div class="liste">${g.Z.map(ligne).join("")}</div></details>` : `<div class="liste">${g.Z.map(ligne).join("")}</div>`)).join("")}</div>
  ${X.apres.length ? `<p class="aide">${ico("info", 16)} <span>${X.apres.length > 3 ? `${X.apres.length} lignes` : X.apres.map((p) => `« ${h(p.nom)} »`).join(", ")} : ${X.apres.length > 1 ? "achetées" : "achetée"} après ce jour-là.</span></p>` : ""}${flou ? `<p class="aide">${ico("info", 16)} <span>« Premier montant connu » : le site n’avait pas encore ${flou > 1 ? "ces lignes" : "cette ligne"}. ${flou > 1 ? "Elles comptent" : "Elle compte"} dès le départ, sans gain.</span></p>` : ""}`);
}

// --- la page ------------------------------------------------------------------------------------------------------------------
export function historique() {
  const x = sujet(nav.p?.v || "tout"), vide = (t, d) => `<section class="page-total page-histo" data-k="hi"><h1>Historique</h1><div class="etat-vide"><h2>${t}</h2><p class="doux">${d}</p>${bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 } })}</div></section>`;
  if (!x) return vide("Cette ligne n’est plus là", "Elle a été vendue, renommée ou supprimée."); if (chemin(x).length < 2) return vide("L’histoire commence demain", "Le site garde une photo de tes montants chaque jour où tu passes. Dès la deuxième, tu verras le chemin fait.");
  if (nav.p?.o) return unJour(x, nav.p.o); const T = passe(x), R = rangs(x, T);
  const dit = x.tout ? "Ton total ce jour-là, et de combien il a changé depuis : gains, versements et dépenses compris." : x.ecart ? "Le montant ce jour-là, et ce qui est entré ou sorti depuis." : `La valeur ce jour-là, puis ${x.seul ? "son gain" : "le gain"} depuis, sans compter ce que tu as versé.${x.livrets ? " Tes livrets n’ont pas de gain ici." : ""}${part(x, T)}`;
  return `<section class="page-total page-histo" data-k="hi"><div class="hi-nom"><small>Historique</small><h1>${h(x.nom)}</h1><p class="doux">${[x.sous && h(x.sous), `${rond(x.valeur)} aujourd’hui`].filter(Boolean).join(" : ")}</p></div>
  ${x.R?.length > 1 ? segments("hi-vue", x.R.map((y) => [y.v, y.nom]), x.v, { nom: "Ce que je regarde" }) : ""}
  <section class="hi-s" data-k="hi-avant"><div class="titre-bloc"><h2>Où j’en étais</h2></div><p class="doux">${dit}</p>${R ? `<div class="carte liste tt-table">${R}</div>` : ""}${manque(x, T)}</section>
  ${index(x)}${jourApresJour(x)}${reperes(x)}${x.seul ? bouton("Voir sa fiche", "actif", { cl: "creux", d: { v: x.seul.id } }) : ""}</section>`;
}
/** Dans la fiche d'un placement ou d'un portefeuille : son histoire, tout de suite sous sa courbe. v : « a:<id> » ou « pf:<clé> ». */
export function carteHisto(v) {
  const x = sujet(v); if (!x || chemin(x).length < 2) return ""; const T = passe(x), R = rangs(x, T, true); if (!R) return "";
  return `<section class="hi-s" data-k="hi-carte"><div class="titre-bloc"><h2>${x.ecart ? "Son histoire" : "Sa performance, date par date"}</h2></div><div class="carte liste tt-table">${R}</div>${manque(x, T)}${bouton("Tout l’historique", "hi-ouvrir", { cl: "creux", icone: "chart-line", d: { v } })}</section>`;
}

const ici = (p) => { vibrer(6); nav.p = { ...nav.p, ...p }; rendre(); };
agir({
  "hi-ouvrir": (d) => { Object.assign(S, { n: VUS, tous: false }); aller("historique", { v: d.v || "tout" }); }, "hi-jour": (d) => { vibrer(6); aller("historique", { v: d.v || "tout", o: d.o }); },
  "hi-vue": (d) => { Object.assign(S, { n: VUS, tous: false }); ici({ v: d.o }); }, "hi-par": (d) => { S.par = d.o; S.n = VUS; vibrer(6); rendre(); }, "hi-plus": () => { S.n += 30; vibrer(6); rendre(); }, "hi-tous": () => { S.tous = true; vibrer(6); rendre(); },
  "hi-pas": (d) => { if (d.o) ici({ o: d.o }); }, "hi-date": (d, el) => { if (/^\d{4}-\d\d-\d\d$/.test(el.value)) ici({ o: el.value > auj() ? auj() : el.value }); },
});
