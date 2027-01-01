// Le détail en chiffres : les quatre tris d'une liste, et tout ce qu'on peut calculer sur ses lignes. Le même bloc sert pour une famille, un portefeuille et tous les placements.
// Un chiffre qu'on ne connaît pas ne s'affiche pas. Rien ne dit quoi acheter, vendre ou garder.
import { E, auj } from "../etat.js";
import { TRIS, trier, chiffres, parGroupe } from "../calculs/chiffres.js";
import { dividendes, rapporte, loyerDe } from "../calculs/rapporte.js";
import { nomPlateforme } from "../calculs/lecture/contrat.js";
import { somme } from "../calculs/budget.js";
import { h, ico, eur, pct, agir, bouton, barre, vibrer, rendre, pluriel, jourLocal } from "../ui.js";
import { sens, prixUnite } from "./graphes.js";
import { tableau, versesParMois } from "./frais.js";
import { PERIODES, periode, gainLigne, periodesVues, portefeuilles, gain, pc, prenom, ligneActif, enLettres, quand } from "./periodes.js"; import { partager } from "../calculs/a-deux.js";

export const lire = (L, { c = "achat", vaut = (p) => p.valeur } = {}) => L.map((p) => ({ p, r: gainLigne(p, c), v: vaut(p) }));
const deux = (g, p) => gain({ g, p }), part = (x) => (x === null ? "" : x > 0 && x < 1 ? "< 1\u00a0%" : pct(x, { d: x < 10 ? 1 : 0 }));

// --- une liste qu'on trie : « Plus gros », « Meilleurs », « Moins bons », « Gain en € » -------------------------------
// Chaque liste garde son tri. ou : la famille, un portefeuille, la page.
const S = {}, etat = (ou) => (S[ou] ??= { tri: "gros", tous: false }), VUS = 8;
export const poserTri = (ou, tri = "gros") => { S[ou] = { tri, tous: false }; };
/** T : ce que lire() rend. rang(y, o) écrit une ligne. court : la liste s'arrête à huit lignes, avec un bouton pour la suite. */
export function listeTriee(ou, T, { c = "achat", rang = (y, o) => ligneActif(y.p, c, o), court = false, carte = true } = {}) {
  const s = etat(ou), choix = T.length > 2 && T.some((y) => y.r.g !== null), { L, hors } = trier(T, choix ? s.tri : "gros"), vus = !court || s.tous || L.length <= VUS + 1 ? L : L.slice(0, VUS), trie = !choix || s.tri === "gros" ? null : s.tri === "gain" ? "eur" : "pct", n = hors.filter((y) => y.r.g === null && y.p.nature === "variable" && !y.p.inconnue).length;
  return `${choix ? `<div class="tris" role="radiogroup" aria-label="Dans quel ordre">${TRIS.map(([v, t]) => `<button class="puce ${s.tri === v ? "on" : ""}" role="radio" aria-checked="${s.tri === v}" data-a="tri" data-v="${v}" data-o="${h(ou)}">${t}</button>`).join("")}</div>` : ""}
  ${L.length ? `<div class="${carte ? "carte " : ""}liste">${vus.map((y) => rang(y, { trie })).join("")}</div>` : `<p class="op-dit">${ico("info", 18)}<span>Aucun gain connu ${quand({ g: 0, complet: true }, c)}.</span></p>`}${n ? `<p class="aide">${ico("info", 16)} <span>${n > 1 ? `${n} lignes sans gain connu ne sont pas classées` : "Une ligne sans gain connu n’est pas classée"} : il manque un prix.</span></p>` : ""}${vus.length < L.length ? bouton(`Voir les ${L.length} lignes`, "tri-tous", { cl: "creux", d: { o: ou } }) : court && s.tous && L.length > VUS + 1 ? bouton("Réduire", "tri-tous", { cl: "creux", d: { o: ou } }) : ""}`;
}

// --- les chiffres --------------------------------------------------------------------------------------------------
/** Une information, son montant, et son explication quand on la touche. */
export const fait = (nom, valeur, aide, cl = "", sous = "") => `<details class="det"><summary><span>${nom}</span><b class="${cl}">${valeur}</b>${sous ? `<small>${sous}</small>` : ""}</summary><p>${aide}</p></details>`;
// Une ligne nommée : le chiffre, son nom dessous, et sa fiche au toucher.
const versLigne = (nom, y, valeur, cl = "") => `<button class="det det-l" data-a="actif" data-v="${h(y.p.id)}"><span>${nom}</span><b class="${cl}">${valeur}</b><small>${h(y.p.nom)}</small></button>`;
const bloc = (t, corps, cl = "dets") => (corps ? `<div class="chi-t"><h3>${t}</h3></div><div class="carte ${cl}">${corps}</div>` : "");

// Un bien loué depuis des années, dont on n'a noté que les derniers loyers : son rendement paraît minuscule à côté du vrai.
const loyersOublies = (p) => { const l = loyerDe(p.a), n = l && p.depuis ? (Date.parse(auj()) - Date.parse(p.depuis)) / 2629800000 : 0; return n >= 12 && (p.revenus || 0) < (l.montant / l.mois) * n * 0.7; };
/** Ce qu'on sait de plus d'une seule ligne : son poids dans son portefeuille, depuis quand, son rythme, ses prix extrêmes, son DCA et ses frais. */
export function chiffresLigne(p, { pf = null, simple = false, rythme = null } = {}) {
  const X = p.parts ? p.points.filter(([d, v]) => v > 0 && !(p.depuis > d)) : [], haut = X.reduce((a, x) => (x[1] >= (a?.[1] ?? 0) ? x : a), null), bas = X.reduce((a, x) => (x[1] <= (a?.[1] ?? Infinity) ? x : a), null), mois = versesParMois([p]).get(p.id) || 0, F = p.valeur > 0 ? fraisDe([p]) : null;
  return [
    pf && pf.positions.length > 1 && pf.valeur > 0 && !p.inconnue ? fait("Part de son portefeuille", part((p.valeur / pf.valeur) * 100), "Le poids de cette ligne dans le portefeuille où elle est rangée.") : "",
    p.depuis ? fait(simple ? "Ouvert depuis" : "Détenu depuis", duree(p.depuis), `Depuis le ${enLettres(p.depuis)}, d’après la première date notée.`) : "",
    rythme !== null ? fait("Rendement par an", pc(rythme), RYTHME, sens(rythme * 100), loyersOublies(p) ? "Sans les loyers d’avant : ils ne sont pas notés ici" : "") : "",
    X.length > 2 && haut[1] > bas[1] ? fait("Prix le plus haut", prixUnite(haut[1]), `Le ${enLettres(haut[0])}, parmi les prix notés depuis ton premier achat.`) + fait("Prix le plus bas", prixUnite(bas[1]), `Le ${enLettres(bas[0])}, parmi les prix notés depuis ton premier achat.`) : "",
    mois ? fait("Ton DCA dessus", `${eur(mois)} par mois`, `Ce que ton DCA du mois verse ici, soit ${eur(mois * 12, { rond: true })} sur un an.`) : "",
    F ? fait("Frais par an", `≈ ${eur(Math.round(F.an), { rond: F.an >= 10000 })}`, "Le contrat et le support, d’après « Mes frais ».") : "",
  ].join("");
}
/** Le gain sur chaque période connue, d'un seul coup d'œil. */
function blocPeriodes(L) {
  const tout = periode(L, "achat"), P = periodesVues(L).filter((c) => { if (c === "achat") return false; const r = periode(L, c); return r.g !== tout.g || r.p !== tout.p; }); if (!P.length) return ""; // une période qui couvre tout redirait le gain déjà écrit en haut
  return bloc("Gain par période", `<div class="chi-p">${P.map((c) => { const r = periode(L, c); return `<div data-k="chi-${c}"><small>${PERIODES.find((x) => x[0] === c)[1]}</small><b class="${sens(r.g)}">${eur(r.g, { signe: true, rond: Math.abs(r.g) >= 1000000 })}</b>${r.p === null ? "" : `<em class="${sens(r.g)}">${pc(r.p)}</em>`}</div>`; }).join("")}</div>`, "chi-per");
}
export const periodesSeules = (L) => { const b = blocPeriodes(L); return b && `<div class="chi" data-k="chi-seul">${b}</div>`; };
/** Combien de temps, en clair : « 2 ans et 3 mois ». */
export function duree(d, jour = auj()) { const a = jourLocal(d), b = jourLocal(jour), n = Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0)), an = Math.floor(n / 12), m = n % 12; return !n ? "moins d’un mois" : [an && pluriel(an, "an"), m && `${m} mois`].filter(Boolean).join(" et "); }
export const RYTHME = "Ton gain ramené à une année, en tenant compte des dates de tes achats, de tes ventes et de tes revenus, avant impôt. C’est le passé : il ne dit rien de la suite.";

// Ce que ces lignes coûtent par an, d'après « Mes frais ». Les frais fixes d'un contrat comptent seulement si tout le contrat est là.
function fraisDe(L) {
  const ids = new Set(L.map((p) => p.id)), T = tableau(); let an = 0, sait = 0, sur = 0;
  for (const g of T.pf) { const D = g.lignes.filter((l) => ids.has(l.id)); if (!D.length) continue; const tout = D.length === g.lignes.length; sur += D.length; for (const l of D) { an += (l.an || 0) + (l.contrat || 0) + l.vers; if (l.t !== null) sait++; } if (tout) an += g.contrat.fixe || 0; }
  return sur && an >= 1 ? { an, manque: sur - sait } : null;
}
const rangs = (X) => X.map((x) => `<div class="chi-g"><span>${h(x.nom)}</span><b>${eur(x.v, { rond: Math.abs(x.v) >= 100000 })}<small>${part(x.part)}</small></b>${barre(x.part)}</div>`).join("");
const parmi = (t, X) => { const G = parGroupe(X); return G.length > 1 ? bloc(t, rangs(G), "chi-gs") : ""; };

/** Les chiffres d'un détail : { haut, suite }. haut : l'essentiel, au-dessus de la liste. suite : tout le reste, en dessous. L : les positions. vaut : le montant que la liste montre. comptes : les comptes du mois montrés avec. total : ce dont ces lignes sont une part, { v, nom, dit }. */
export function blocChiffres(L, { vaut, comptes = [], total = null, pf = true } = {}) {
  const T = lire(L, { vaut }), C = chiffres(T, { jour: auj(), soldes: comptes.map((c) => c.solde) }); if (C.n + C.vendues < 1) return { haut: "", suite: "" };
  const r = periode(L, "achat"), autre = C.latent !== null && r.g !== null && C.latent !== r.g, D = dividendes(L, +auj().slice(0, 4), auj()), I = rapporte(L, +auj().slice(0, 4), auj()), F = fraisDe(L), V = versesParMois(L), mois = somme(L, (p) => V.get(p.id) || 0), ids = L.filter((p) => !p.inconnue), K = portefeuilles(ids), ou = (p) => nomPlateforme(p.a.plateforme) || "Pas de nom noté", chez = new Set(ids.map(ou));
  const classes = C.gagnent + C.perdent + C.egales, sur = C.manque ? ` Il manque le prix d’achat de ${pluriel(C.manque, "ligne")}, pas comptée${C.manque > 1 ? "s" : ""} ici.` : "";
  const varie = L.some((p) => p.nature === "variable"), bilan = varie && classes > 1 ? `<div class="chi-b" data-k="chi-b"><div class="chi-j" aria-hidden="true">${[["plus", C.gagnent], ["nul", C.egales], ["moins", C.perdent]].filter((x) => x[1]).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join("")}</div><p>${C.gagnent ? `<b class="plus">${C.gagnent} en gain</b>` : ""}${C.perdent ? `<b class="moins">${C.perdent} en perte</b>` : ""}${C.egales ? `<span>${C.egales} sans changement</span>` : ""}${C.manque ? `<span>${C.manque} sans prix d’achat</span>` : ""}</p></div>` : "";
  const haut = [
    C.cout ? fait("Investi", eur(C.cout), `Ce que tu as payé pour ce que tu as encore.${sur}`) : "",
    autre ? fait("Si tu vendais tout", deux(C.latent, C.latentPct), "Ton gain ou ta perte sur ce que tu as encore, aux derniers prix notés, avant frais et impôt. Le gain du haut compte aussi tes ventes, tes revenus et tes frais.", sens(C.latent)) : "",
    C.encaisse !== null ? fait("Gain déjà encaissé", eur(C.encaisse, { signe: true }), "Le gain ou la perte sur tout ce que tu as vendu : prix de vente moins prix d’achat moyen.", sens(C.encaisse)) : "",
    varie && C.meilleure && C.pire ? versLigne("Meilleure ligne", C.meilleure, pc(C.meilleure.r.p), sens(C.meilleure.r.g)) + versLigne("Moins bonne ligne", C.pire, pc(C.pire.r.p), sens(C.pire.r.g)) : "",
    total && total.v > 0 && C.valeur > 0 ? fait(`Part ${total.nom}`, part((C.valeur / total.v) * 100), `Le poids de ces lignes dans ${total.dit}.`) : "",
    C.un !== null && C.grosse ? versLigne("La plus grosse", C.grosse, part(Math.min(100, (C.grosse.v / C.valeur) * 100))) : "",
  ].join("");
  const suite = [
    blocPeriodes(L),
    bloc("Gains et pertes", [
      C.plusGagne && C.gagnent > 1 ? versLigne("Plus gros gain", C.plusGagne, eur(C.plusGagne.r.g, { signe: true }), "plus") : "", C.plusPerdu && C.gagnent + C.perdent > 1 ? versLigne("Plus grosse perte", C.plusPerdu, eur(C.plusPerdu.r.g, { signe: true }), "moins") : "",
      C.gagne && C.perdu ? fait("Tous les gains", eur(C.gagne, { signe: true }), "Le total des lignes en gain, sans les pertes.", "plus") + fait("Toutes les pertes", eur(C.perdu, { signe: true }), "Le total des lignes en perte, sans les gains.", "moins") : "",
      C.parAn !== null ? fait("Rendement par an", pc(C.parAn), RYTHME, sens(C.parAn * 100)) : C.gagnent + C.perdent ? fait("Rendement par an", "plus tard", "Il me faut un an de recul en moyenne, et une date et un montant pour chaque versement.") : "",
      C.bouclier.recupere && C.bouclier.mise ? fait("Bouclier investi", part(C.bouclier.part), `Tes ventes ont rendu ${eur(C.bouclier.recupere)}, sur ${eur(C.bouclier.mise)} mis dans tes placements qui bougent.`) : "",
    ].join("")),
    bloc("Taille des lignes", [
      C.moyenne !== null ? fait("Montant moyen", eur(C.moyenne), `Le total divisé par ${pluriel(C.n - C.sansPrix, "ligne")}.`) : "",
      C.trois !== null ? fait("Les 3 plus grosses", part(C.trois), "Leur poids dans le total. Un simple constat, pas un avis.") : "", C.cinq !== null ? fait("Les 5 plus grosses", part(C.cinq), "Leur poids dans le total. Un simple constat, pas un avis.") : "",
    ].join("")),
    bloc("Ce que ça rapporte et ce que ça coûte", [
      C.revenus ? fait("Revenus reçus", eur(C.revenus, { signe: true }), "Dividendes, loyers et intérêts que tu as notés, depuis le début.", "plus") : "",
      D.prevu ? fait("Revenus sur un an", `≈ ${eur(D.prevu, { rond: true })}`, "D’après ce que tu as écrit dans « Mes dividendes », ou reçu ces 12 derniers mois. Rien n’est promis.", "", C.valeur > 0 ? `${pct((D.prevu / C.valeur) * 100, { d: 2 })} du montant` : "") : "", I.estime ? fait(`Intérêts de ${auj().slice(0, 4)}`, `≈ ${eur(I.estime, { rond: true })}`, "Une estimation avec les taux connus de tes livrets. Les vrais tombent en fin d’année.") : "",
      C.frais ? fait("Frais déjà payés", eur(-C.frais), "Les frais que tu as notés sur tes opérations.", "moins") : "", F ? fait("Frais par an", `≈ ${eur(Math.round(F.an), { rond: F.an >= 10000 })}`, `Contrats et supports, d’après « Mes frais ».${F.manque ? ` Il en manque pour ${pluriel(F.manque, "ligne")} : le vrai total peut être plus haut.` : ""}`, "", C.valeur > 0 ? `${pct((F.an / C.valeur) * 100, { d: 2 })} du montant` : "") : "",
      mois ? fait("Ton DCA ici", `${eur(mois)} par mois`, "Ce que ton DCA du mois verse sur ces lignes.", "", `${eur(mois * 12, { rond: true })} sur un an`) : "",
    ].join("")),
    bloc("Tes opérations", [
      C.premier ? fait("Première opération", enLettres(C.premier), "Ton premier achat ou ton premier versement, d’après les dates notées.", "", `il y a ${duree(C.premier)}`) : "", C.dernier && C.dernier !== C.premier ? fait("Dernière opération", enLettres(C.dernier), "Ton dernier achat, versement, retrait ou ta dernière vente.") : "",
      C.achats ? fait(varie ? "Achats notés" : "Versements notés", String(C.achats), "Sans compter ce que tu avais déjà en ajoutant la ligne.") : "", C.ventes ? fait(varie ? "Ventes notées" : "Retraits notés", String(C.ventes), "Les ventes et les retraits de ces lignes.") : "", C.vendues ? fait("Lignes tout vendues", String(C.vendues), "Leurs gains et leurs pertes comptent encore dans le total des gains.") : "",
    ].join("")),
    parmi("Par type", [...ids.map((p) => [p.c.nom, vaut ? vaut(p) : p.valeur]), ...comptes.map((c) => ["Compte courant", c.solde])]),
    pf ? parmi("Par portefeuille", K.map((y) => [[y.nom, y.ou, !y.dit && prenom(y.qui)].filter(Boolean).join(", "), somme(y.positions, vaut || ((p) => p.valeur))])) : "",
    pf && chez.size < K.length ? parmi("Par banque ou plateforme", ids.map((p) => [ou(p), vaut ? vaut(p) : p.valeur])) : "",
    E.personnes.length > 1 ? parmi("Par personne", [...ids.flatMap((p) => partager(p.a, E, vaut ? vaut(p) : p.valeur).map(([q, v]) => [prenom(q) || "Sans nom", v])), ...comptes.map((c) => [prenom(c.personne) || "Sans nom", c.solde])]) : "",
  ].join("");
  return { haut: haut || bilan ? `<div class="chi" data-k="chi">${bilan}${haut ? `<div class="carte dets">${haut}</div>` : ""}${suite ? `<button class="lien chi-v" data-a="chi-voir">${ico("chart-column", 18)} Tous les chiffres, plus bas</button>` : ""}</div>` : "", suite: suite ? `<div class="chi" data-k="chi-s" data-suite><div class="titre-bloc"><h2>Tous les chiffres</h2></div>${suite}</div>` : "" };
}

agir({
  tri: (d) => { S[d.o] = { tri: d.v, tous: false }; vibrer(6); rendre(); }, "tri-tous": (d) => { const s = etat(d.o); s.tous = !s.tous; rendre(); },
  "chi-voir": (d, el) => { vibrer(6); (el?.closest(".f-corps, section") || document).querySelector("[data-suite]")?.scrollIntoView({ block: "start", behavior: "smooth" }); },
});
