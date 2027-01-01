// « Mes frais », juste sous le DCA : ce que chaque support et chaque contrat coûte par an, le total, et ce que ça fait sur 1, 5, 10, 15 et 20 ans.
// Les frais se notent à la main, ou avec la baguette (ecrans/avec-ia.js) : elle les cherche, la personne vérifie ici, puis ils s'écrivent. Aucun jugement, aucun classement : des chiffres et leur source.
import { E, M, maj, photo, auj, id, auChangement } from "../etat.js";
import { MAX, EUROS, BOURSE, DU_CONTRAT, DU_SUPPORT, cherchables, demanderMoyennes, lireMoyennes, moyennesGardees, fraisSupport, noterFrais, nomContrat, rapprocher, sansFrais, simuler, tableauFrais } from "../calculs/frais.js";
import { planRepris, somme } from "../calculs/budget.js";
import { nomPf } from "../calculs/mouvements.js";
import { MOYENNES, SANS_MOYENNE } from "../contenu/moyennes-frais.js";
import { garder } from "../services/versions.js";
import * as IA from "../services/ia.js";
import { h, ico, eur, pct, agir, aller, barre, bouton, champ, data, dateCourte, dire, feuille, fermer, inter, nav, nombre, ouvrir, pastille, pluie, pluriel, rendre, secouer, vibrer } from "../ui.js";
import { lateral, grand, cols } from "../grand.js";
import { lignes } from "./periodes.js"; import { datee, fLignes } from "./fraicheur.js"; import { mesure } from "../calculs/fraicheur.js";
import { sansIA, selon } from "../sans-ia.js";

const S = {}, F = {}, R = {}; const vider = () => { Object.assign(S, { taux: null, dca: true, tous: false }); Object.assign(R, { L: [], perdus: [], non: new Set() }); }; vider(); auChangement(vider);
export const tableau = () => { const P = lignes("tout", "tous"); return tableauFrais(E, P, { verse: verse(P) }); };
const EXEMPLE = 5, deux = (x) => pct(x, { d: 2 }), prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === qui)?.nom) || "", an = (c) => eur(Math.round(c), { rond: c >= 10000 });
/** Le DCA et les frais sont deux feuilles du même endroit. Sur le côté, la barre les montre déjà toutes les deux. */
export const onglets = (on) => (lateral() || nav.pile.length ? "" : `<div class="dca-onglets" data-k="dca-onglets" role="group" aria-label="DCA ou frais">${[["dca", "repeat", "DCA"], ["frais", "badge-percent", "Frais"]].map(([v, i, t]) => `<button class="${on === v ? "on" : ""}" ${on === v ? 'aria-current="page"' : ""} data-a="aller" data-v="${v}" data-racine="1">${ico(i, 18)}${t}</button>`).join("")}</div>`);

// Ce que le DCA verse chaque mois sur chaque ligne. Un DCA d'une seule fois ne revient pas.
function verse(P) { const p = M()?.plan || planRepris(E.mois, M()?.cle), V = new Map(), ici = new Set(P.map((l) => l.id)); if (p && p.rythme !== "une") for (const l of p.lignes) { const a = l.actif || l.vers; if (l.montant > 0 && l.poche !== "dette" && ici.has(a)) V.set(a, (V.get(a) || 0) + l.montant); } return V; }
export { verse as versesParMois };
const manque = (n) => `${pluriel(n, "frais", "frais")} à trouver`;

/** Une ligne sous le patrimoine : ce que ses placements coûtent par an, sans changer de page. Rien si aucun n'a de frais. */
export function carteFrais() {
  const T = tableau(); if (!T.pf.length || !T.attendus) return ""; const rien = !T.pf.some((g) => g.contrat.note || g.lignes.some((l) => l.f)), tout = !T.manquent;
  return `<button class="carte vers-pf" data-k="cl-frais" data-a="aller" data-v="frais">${pastille("badge-percent", 4, 44)}<span><b>Ce que mes placements me coûtent</b><small>${rien && !tout ? `${manque(T.manquent)}${selon(", avec ton IA ou à la main")}` : `${an(T.an)} par an${T.valeur ? `, soit ${deux(T.taux)}` : ""}${tout ? "" : `. ${manque(T.manquent)}`}`}</small></span>${ico("chevron-right", 20)}</button>`;
}
const prevus = () => (M()?.plan?.lignes || []).filter((l) => l.montant > 0 && l.poche !== "dette");
export function frais() {
  const T = tableau(); if (!T.pf.length) return `<section class="page-frais">${onglets("frais")}<div class="etat-vide">${ico("badge-percent", 40)}<h1>Tes frais, en clair</h1><p class="doux">Un placement a souvent des frais, pris chaque année sans facture. ${prevus().length ? `Ton DCA prévoit ${pluriel(prevus().length, "support")}. Dès que tu coches un versement comme fait, il entre dans ton patrimoine, et tu notes ses frais ici.` : "Ajoute tes placements, et tu verras ici ce qu’ils te coûtent."}</p>${prevus().length ? bouton("Ouvrir mon DCA", "aller", { icone: "repeat", d: { v: "dca" } }) : bouton("Ajouter un placement", "actif-ajouter")}</div></section>`;
  const rien = !T.pf.some((g) => g.contrat.note || g.lignes.some((l) => l.f)), tout = !T.manquent, L = [...T.pf].sort((a, b) => !!b.manquent - !!a.manquent); // ce qui reste à trouver d’abord, puis du plus gros au plus petit
  return `<section class="page-frais" data-k="frais">
  <div class="bande dca-tete">${onglets("frais")}<div class="bl-tete"><small>${rien && !tout ? "Tes placements te coûtent chaque année" : `Tes frais par an${tout ? "" : ", au moins"}`}</small><b class="tres-gros">${rien && !tout ? "À découvrir" : an(T.an)}</b><p class="bl-mot neutre">${ico(rien && !tout ? "info" : "chart-pie", 18)}<span>${rien && !tout ? "Ils sont pris sans facture : les voici un par un" : `${deux(T.taux)} par an de ${eur(T.valeur, { rond: true })} placés${T.vers >= 100 ? `, plus ${an(T.vers)} pris sur ton DCA` : ""}`}</span></p>${rien ? "" : partage(T)}</div>
  <div class="fr-connus"><span>${tout ? "Tous tes frais sont notés" : `Notés : ${T.connus} sur ${T.attendus}`}</span>${barre((T.connus / Math.max(1, T.attendus)) * 100, { cl: "vert" })}</div>
  ${sansIA() ? "" : bouton(tout ? "Revérifier avec mon IA" : "Trouver mes frais avec mon IA", "ia-prompt", { icone: "wand-sparkles", cl: tout ? "clair" : "soleil", d: { v: "frais" } })}</div>
  ${cols((rien && !tout ? "" : annees(T)) + (grand() ? moyennes() : ""), `<div class="titre-bloc" data-k="fr-t"><h2>Portefeuille par portefeuille</h2></div><p class="doux fr-dit">Le contrat d’abord, puis chaque support. Touche une ligne pour noter ses frais, ou les changer.</p>${L.map(carte).join("")}
  ${T.payes > 0 ? `<div class="carte fr-payes" data-k="fr-payes">${ico("receipt", 22)}<span><b>${eur(T.payes)} déjà payés</b><small>Les frais d’ordre et de versement que tu as notés sur tes opérations</small></span></div>` : ""}`)}
  ${grand() ? "" : moyennes()}<p class="aide">${ico("info", 16)} <span>Un calcul, pas un conseil. Vérifie ces frais dans ton contrat ou dans le document d’informations clés de chaque support. Une moyenne ne dit pas si un placement te convient. Tu peux gagner moins, ou perdre de l’argent.</span></p></section>`;
}
/** D'où vient le total : les contrats, les supports, et ce que chaque versement laisse en route. */
function partage(T) {
  const G = T.pf, su = (L, f) => !L.length || L.some(f), dca = G.filter((g) => g.lignes.some((l) => l.versement)), L = [["file-text", "Contrats", T.contrats, su(G.filter((g) => g.contrat.attendu), (g) => g.contrat.sait)], ["layers", "Supports", T.supports, su(G.flatMap((g) => g.lignes), (l) => l.t !== null)], ...(dca.length ? [["repeat", "Versements et ordres", T.vers, su(dca.filter((g) => g.contrat.attendu), (g) => g.contrat.complet)]] : [])];
  return `<div class="fr-part">${L.map(([i, t, x, su]) => `<span>${ico(i, 16)}<small>${t}</small><b>${su ? an(x) : "?"}</b></span>`).join("")}</div>`;
}
function annees(T) {
  const V = verse(T.pf.flatMap((g) => g.lignes)), mois = somme([...V.values()], (x) => x), taux = S.taux ?? EXEMPLE, L = simuler(T, { taux, verse: S.dca ? V : new Map() }), max = Math.max(1, L.at(-1).frais), vide = !(L.at(-1).frais > 0);
  return `<div class="titre-bloc" data-k="fr-ans"><h2>Et sur plusieurs années</h2></div><div class="carte fr-ans" data-k="fr-ans-c"><div class="sim-case"><label for="fr-taux"><span>Rendement par an, avant frais</span>${S.taux === null ? `<small class="etiq">exemple</small>` : ""}</label><span class="euro"><input id="fr-taux" inputmode="decimal" autocomplete="off" maxlength="6" value="${String(taux).replace(".", ",")}"${data({ i: "fr-taux", c: "fr-taux-fin" })}><b>%</b></span></div>
  ${mois ? inter("fr-dca", S.dca, "Avec mon DCA", { aide: `${eur(mois)} par mois sur tes placements, livrets non compris` }) : ""}
  ${vide ? `<p class="aide">${ico("info", 16)} <span>${T.manquent ? "Note un premier frais, et le calcul s’affiche ici." : "Aucun frais noté : rien à compter."}</span></p>` : `<ol class="fr-h">${L.map((x) => `<li data-k="fr-h-${x.an}"><span>${pluriel(x.an, "an")}</span>${barre((x.frais / max) * 100)}<b>${an(x.frais)}</b>${x.an > 1 && x.ecart - x.frais >= 100 ? `<small>soit ${an(x.ecart)} de moins au bout, avec ce qu’ils auraient rapporté</small>` : ""}</li>`).join("")}</ol>
  <p class="aide">${ico("info", 16)} <span>${S.taux === null ? "Un exemple, avec " : "Avec "}<b>${deux(taux)} par an</b>, pareil chaque année. En vrai, ça monte et ça baisse.${S.dca && mois ? " Ton DCA s’ajoute mois après mois, alors les frais montent avec lui." : ""}${T.manquent ? ` Il manque ${pluriel(T.manquent, "frais", "frais")} : le vrai total peut être plus haut.` : ""}</span></p>`}</div>`;
}
function carte(g) {
  const q = prenom(g.qui), c = g.contrat, bourse = BOURSE.has(g.enveloppe), reste = !c.attendu || c.complet ? "" : c.sait ? `À trouver : ${bourse ? "les frais par ordre" : "les frais sur versement"}` : "À trouver";
  // Rien de noté dans ce portefeuille : une seule ligne, qui s'ouvre au toucher, au lieu de dix fois « À trouver ».
  const plie = !c.note && g.lignes.length > 1 && !g.lignes.some((l) => l.f) && g.manquent > 1, tete = `<div class="fr-tete"><span><b>${h(nomPf(E, g.cle) || nomContrat(g))}</b><small>${datee(fLignes(g.lignes), [nomPf(E, g.cle) && h(nomContrat(g)), q && h(q), eur(g.valeur, { rond: true })].filter(Boolean).join(", "))}</small></span><span><b>${g.manquent && !g.an ? "?" : an(g.an)}</b><small>${g.manquent ? manque(g.manquent) : `${deux(g.taux)} par an`}</small></span></div>`;
  const corps = `${c.attendu || c.note ? rang({ d: { c: g.cle }, nom: c.attendu ? (bourse ? "Le compte" : "Le contrat") : "La plateforme", dit: c.note ? dits(c, DU_CONTRAT, bourse) || "Aucun frais" : "", le: c.le, an: c.an, sait: c.note, reste, i: "file-text" }) : ""}${g.vers >= 1 ? rang({ d: { c: g.cle }, k: "v", nom: "Tes versements du DCA", dit: "Ce qui est pris dessus en un an", an: g.vers, sait: true, i: "repeat" }) : ""}${g.lignes.map((l) => rang({ d: { v: l.id }, nom: l.nom, dit: l.auto ? "Aucun frais chaque année" : l.f ? dits(l.f, DU_SUPPORT) || "Aucun frais" : "", le: l.auto ? null : l.f?.le, an: l.inconnue && l.t ? null : l.an, sait: l.t !== null })).join("")}
  ${c.attendu || c.note ? "" : `<button class="lien fr-plat" data-a="frais-modifier"${data({ c: g.cle })}>Cette plateforme prend des frais ? Les noter</button>`}`;
  return plie ? `<details class="carte fr-pf fr-plie" id="fr-${h(g.cle)}" data-k="fr-${h(g.cle)}-p"><summary>${tete}${ico("chevron-down", 18)}</summary>${corps}</details>` : `<div class="carte fr-pf" id="fr-${h(g.cle)}" data-k="fr-${h(g.cle)}">${tete}${corps}</div>`;
}
// Chaque frais, dit en clair. Un zéro ne se dit que pour ce qui revient chaque année.
const DITS = { t: ["par an", "par an"], g: ["par an pour l’option", "d’option, par an"], fixe: ["fixes par an", "fixes par an"], v: ["par versement", "par versement"], o: ["par ordre", "par ordre"], arb: ["par arbitrage", "par arbitrage"], s: ["à la sortie", "à la sortie"], tr: ["de transactions", "de transactions, par an"], perf: ["sur les résultats", "sur les résultats, par an"], e: ["à l’entrée", "à l’entrée"] }, dire1 = (k, x) => (EUROS.has(k) ? eur(x) : deux(x));
const dits = (f, K, bourse = false) => K.filter((k) => f[k] || (k === "t" && f[k] === 0)).map((k) => (k === "t" && !f[k] ? "aucun frais par an" : `${dire1(k, f[k])} ${k === "v" && bourse ? "par achat" : DITS[k][0]}`)).join(", ").replace(/^a/, "A");
const rang = ({ d, k = "", nom, dit, le = null, an: x, sait, reste = "", i }) => `<button class="fr-l ${sait && !reste ? "" : "manque"}" data-k="fr-l${k}-${h(d.c || d.v)}" data-a="frais-modifier"${data(d)}><span><b>${i ? ico(i, 16) : ""}${h(nom)}</b><small${sait ? ` class="su"` : ""}>${sait ? (le ? datee(mesure(le, "frais", auj()), h(dit)) : h(dit)) : reste || "À trouver"}</small>${sait && reste ? `<small>${reste}</small>` : ""}</span>${sait ? `<b>${x === null ? "–" : an(x)}</b>` : `<i>${ico("plus", 18)}</i>`}</button>`;
/** Les moyennes officielles : la même liste pour tout le monde, jamais à côté des frais de la personne. */
export function moyennes(ouvert = false) {
  const N = moyennesGardees(E.moyennesFrais), L = MOYENNES.map((m) => (N[m.id] ? { ...m, ...N[m.id], src: { url: N[m.id].url, nom: "source officielle" } } : m));
  return `<details class="carte det fr-moy" data-k="fr-moy${ouvert ? "-o" : ""}"${ouvert ? " open" : ""}><summary><span>Les frais moyens en France</span></summary><div class="fr-moyl">${L.map((m) => `<div><span><b>${m.nom}</b><small>${m.dit}, ${m.an}</small></span><b>${deux(m.t)}</b></div>`).join("")}</div><p class="aide">${ico("external-link", 16)} <span>Sources : ${[...new Map(L.map((m) => [m.src.url, m.src.nom]))].map(([u, n]) => `<a href="${h(u)}" target="_blank" rel="noopener">${h(n)}</a>`).join(" ; ")}.</span></p><p class="aide">${ico("landmark", 16)} <span>Moyennes générales, les mêmes pour tout le monde : elles ne tiennent pas compte de tes placements. Être au-dessus ou au-dessous ne dit pas si un placement te convient. ${SANS_MOYENNE}${E.moyennesFrais?.le ? ` Vérifié le ${dateCourte(E.moyennesFrais.le)}.` : ""}</span></p>${IA.accordee() && IA.cherche() ? bouton(S.cherche ? "Je cherche les derniers chiffres…" : "Chercher les derniers chiffres", "fr-moyennes", { cl: "creux", icone: "search", off: !!S.cherche }) : ""}</details>`;
}

// --- noter un frais à la main ----------------------------------------------------------------------------------------------
const case_ = (k, nom, aide) => champ(nom, `<span class="euro ${mauvais(k) ? "faux" : ""}"><input inputmode="decimal" autocomplete="off" maxlength="7" placeholder="Je ne sais pas" aria-label="${nom}, en ${EUROS.has(k) ? "euros" : "pour cent"}" value="${h(F.b[k] ?? "")}"${data({ i: "fr-v", v: k })}><b>${EUROS.has(k) ? "€" : "%"}</b></span>`, aide);
const lu = (k) => { const x = nombre(F.b[k]); return x === null || Number.isNaN(x) ? x : EUROS.has(k) ? Math.round(x * 100) : x; }, mauvais = (k) => { const x = lu(k); return x !== null && !(x >= 0 && x <= (MAX[k] ?? MAX.t)); }, CLES = () => (F.c ? DU_CONTRAT : DU_SUPPORT);
const autresFrais = (titre, K) => (K.length ? `<details class="carte det fr-autres" data-k="fr-autres"${F.plus ? " open" : ""}><summary><span>${titre}</span></summary>${K.map((x) => case_(...x)).join("")}</details>` : "");
/** Ce que ces cases font en euros sur un an, avec ses montants du jour. */
function enUnAn() {
  const n = (k) => { const x = lu(k); return x === null || Number.isNaN(x) || mauvais(k) ? 0 : x; }, x = F.c ? (F.uc * (n("t") + n("g")) + F.eu * (n("g") + n("fe"))) / 100 + n("fixe") + 12 * F.verse.reduce((t, d) => t + Math.min(d, (d * n("v")) / 100 + n("o")), 0) : (F.uc * (n("t") + n("tr") + n("perf"))) / 100 + 12 * F.verse.reduce((t, d) => t + (d * n("e")) / 100, 0);
  return x >= 1 ? `<p class="fr-soit" data-k="fr-soit">Soit <b>${an(x)} par an</b> avec tes montants d’aujourd’hui${F.verse.length && (n("v") || n("o") || n("e")) ? " et ton DCA" : ""}</p>` : "";
}
const sousTexte = (k, x) => enTexte(x !== null && x !== undefined && EUROS.has(k) ? x / 100 : x), enTexte = (x) => (x === null || x === undefined ? "" : String(x).replace(".", ","));
function fiche() {
  const banque = BOURSE.has(F.env), contrat = ["assurance-vie", "per"].includes(F.env), lien = F.url ? `<a class="aide" href="${h(F.url)}" target="_blank" rel="noopener">${ico("external-link", 16)} ${h(F.src || "Voir la source")}</a>` : "", pied = `${lien}${F.le ? `<button class="lien" data-a="fr-effacer">${F.c ? "Effacer ces frais" : "Effacer ses frais"}</button>` : ""}`;
  if (F.c) return feuille(banque ? "Les frais du compte" : contrat ? "Les frais du contrat" : "Les frais de la plateforme", `<p class="doux">${h(F.nom)}. Ils s’ajoutent aux frais de chaque support. Laisse vide ce que tu ne sais pas, écris 0 s’il n’y en a pas.</p>
    <h3 class="et fr-quand">Chaque année</h3>${case_("t", banque ? "Garde des titres" : contrat ? "Gestion, sur les unités de compte" : "Frais par an", banque ? "Beaucoup de courtiers en ligne n’en prennent pas." : contrat ? "Tout ce qui n’est pas le fonds en euros." : "")}${F.fe ? case_("fe", "Gestion, sur le fonds en euros", "Souvent déjà retirés du taux annoncé.") : ""}${case_("fixe", "Frais fixes", banque ? "Tenue de compte ou abonnement." : contrat ? "Frais de dossier ou d’adhésion, s’ils reviennent chaque année." : "Un abonnement, par exemple.")}
    <h3 class="et fr-quand">${contrat ? "À chaque versement" : "À chaque achat"}</h3>${case_("v", contrat ? "Sur le montant versé" : "Sur le montant acheté", "")}${contrat ? "" : case_("o", "Par ordre", "Le prix fixe d’un achat, s’il y en a un.")}
    ${autresFrais("Autres frais", [["g", "Gestion pilotée ou garantie, par an", "Seulement si tu as pris cette option."], ...(contrat || F.b.arb ? [["arb", "Par arbitrage", "Quand tu passes d’un support à un autre."]] : []), ["s", contrat ? "Retrait ou transfert" : "Sortie ou transfert", contrat ? "Arbitrage et sortie ne sont pas dans le total : ils ne tombent que si tu le demandes." : "Pas dans le total : elle ne tombe que si tu pars."]])}
    ${enUnAn()}<p class="aide">${ico("search", 16)} <span>C’est écrit dans ${banque ? "la brochure des tarifs de ta banque ou de ton courtier" : contrat ? "les conditions de ton contrat, au mot « frais »" : "la page des tarifs de la plateforme"}.</span></p>${pied}`, { pied: bouton("Enregistrer", "fr-ok") });
  return feuille(h(F.nom), `<p class="doux">${F.euros ? "Les frais que le contrat prend chaque année sur le fonds en euros." : "Ce que ce support prend, sans compter les frais du contrat."}</p>${case_("t", F.euros ? "Frais de gestion, par an" : "Frais de gestion, par an", "")}${F.euros ? "" : `<div class="puces"><button class="puce" data-a="fr-zero">Aucun frais</button></div>`}
    ${F.euros || F.auto ? "" : autresFrais("Autres frais du support", [["tr", "Transactions, par an", "« Coûts de transaction » dans son document."], ["perf", "Commission sur les résultats, par an", "Prise par certains fonds les bonnes années."], ["e", "À l’entrée", "La souscription d’une SCPI, par exemple. Pas un maximum : ce que tu paies vraiment."], ["s", "À la sortie", "Pas dans le total : elle ne tombe que si tu vends."]])}
    ${enUnAn()}<p class="aide">${ico("search", 16)} <span>${F.euros ? "C’est écrit dans les conditions de ton contrat, au mot « frais »." : "C’est écrit dans son document d’informations clés (DIC), au titre « Que va me coûter cet investissement ? »."}</span></p>${F.jumeaux ? `<p class="aide">${ico("copy", 16)} <span>Noté aussi pour ${pluriel(F.jumeaux, "autre ligne", "autres lignes")} du même support.</span></p>` : ""}${pied}`, { pied: bouton("Enregistrer", "fr-ok") });
}
// Le même support dans deux portefeuilles a les mêmes frais : on ne les écrit qu'une fois.
const memes = (T, v) => cherchables(T).find((x) => x.ids?.includes(v))?.ids || [v];
function ouvrirFiche(d) {
  const T = tableau(), g = T.pf.find((x) => (d.c ? x.cle === d.c : x.lignes.some((l) => l.id === d.v))); if (!g) return dire("Cette ligne n’est plus là.", { ton: "non" }); const l = d.c ? null : g.lignes.find((x) => x.id === d.v), f = d.c ? g.contrat : fraisSupport(l.a) || {};
  const K = d.c ? DU_CONTRAT : DU_SUPPORT, V = verse(g.lignes), eu = d.c ? g.lignes.filter((x) => x.c.id === "fonds-euros") : [], fe = eu.length ? eu.find((x) => x.f)?.f.t ?? null : null;
  Object.assign(F, { c: d.c || null, v: d.v || null, env: g.enveloppe, nom: d.c ? nomContrat(g) : l.nom, euros: l?.c.id === "fonds-euros", auto: !!l && sansFrais(l.c), avant: Object.fromEntries(K.map((k) => [k, f[k] ?? null])), b: { ...Object.fromEntries(K.map((k) => [k, sousTexte(k, f[k] ?? (k === "t" && l?.auto ? 0 : null))])), fe: enTexte(fe) }, fe: eu.length ? { ids: eu.map((x) => x.id), t: fe } : null, plus: [...(d.c ? ["g", "arb", "s"] : ["tr", "perf", "e", "s"])].some((k) => f[k]), url: f.url || null, src: f.src || "", le: f.le || null, jumeaux: l ? memes(T, l.id).length - 1 : 0,
    uc: d.c ? somme(g.lignes, (x) => (x.c.id === "fonds-euros" ? 0 : x.valeur)) : l.valeur, eu: somme(eu, (x) => x.valeur), verse: (d.c ? g.lignes : [l]).map((x) => V.get(x.id) || 0).filter(Boolean) }); vibrer(8); ouvrir("fr-fiche", fiche);
}
// Le même support ailleurs a les mêmes frais chaque année. L'entrée et la sortie dépendent du contrat : elles restent sur sa ligne.
const PARTOUT = ["t", "tr", "perf", "url", "src"];
const ecrire = (neuf, quoi) => { const r = photo(); let ok = true; maj(() => { const o = { jour: auj(), id }; ok = F.c ? noterFrais(E, { portefeuille: F.c }, neuf, o) : memes(tableau(), F.v).map((v) => noterFrais(E, { actif: v }, v === F.v ? neuf : Object.fromEntries(Object.entries(neuf).filter(([k]) => PARTOUT.includes(k))), o)).every(Boolean); if (ok && F.fe && neuf.fe !== undefined && neuf.fe !== F.fe.t) for (const v of F.fe.ids) noterFrais(E, { actif: v }, { t: neuf.fe }, o); }); if (ok) dire(quoi, { annuler: r }); return ok; };

// --- ce que la baguette a trouvé --------------------------------------------------------------------------------------------
/** Les frais lus dans la réponse d'une IA : la personne les regarde un par un avant de les noter. Faux s'il n'y a rien de neuf. */
export function revoir(lus) {
  const x = rapprocher(tableau(), lus); Object.assign(R, { L: x.L, perdus: x.perdus, non: new Set(x.L.filter((y) => !y.apres.url).map((y) => y.cle)) }); if (!x.L.length) { dire(lus.length && !x.perdus.length ? "Ces frais sont déjà notés." : "Je n’ai pas retrouvé ces lignes dans tes placements.", { ton: lus.length && !x.perdus.length ? undefined : "non" }); return false; }
  if (nav.page !== "frais") aller("frais", {}, { racine: true }); vibrer([12, 40, 20]); ouvrir("fr-revue", revue); return true;
}
const change = (x) => (x.t === "contrat" ? DU_CONTRAT : DU_SUPPORT).filter((k) => x.apres[k] !== null).map((k) => `<span class="bag-va">${x.avant[k] !== null && x.avant[k] !== x.apres[k] ? `<s>${dire1(k, x.avant[k])}</s>${ico("arrow-right", 15)}` : ""}<b>${dire1(k, x.apres[k])}</b> ${DITS[k][1]}</span>`).join("");
const revue = () => { const n = R.L.filter((x) => !R.non.has(x.cle)).length; return feuille(`${pluriel(R.L.length, "frais", "frais")} à vérifier`, `<p class="doux">Une IA peut se tromper. Ouvre le lien, compare, et éteins ce qui n’est pas bon.</p><div class="liste">${R.L.map((x) => `<div class="mr bag-t" data-k="fr-r-${x.cle}">${inter("fr-oui", !R.non.has(x.cle), h(x.nom), { aide: `${change(x)}${x.apres.src ? `<br>${h(x.apres.src)}` : ""}`, d: { v: x.cle } })}${x.apres.url ? `<a class="lien" href="${h(x.apres.url)}" target="_blank" rel="noopener">Voir la source</a>` : `<small class="fc-verif">Sans lien : active-le seulement si tu l’as vérifié</small>`}</div>`).join("")}</div>${R.perdus.length ? `<p class="aide">${ico("info", 16)} <span>Pas retrouvé chez toi : ${h(R.perdus.slice(0, 5).join(", "))}.</span></p>` : ""}`, { pied: bouton(n ? `Noter ${pluriel(n, "frais", "frais")}` : "Active au moins un frais", "fr-noter", { icone: "check", off: !n }) }); };

/** Les derniers chiffres officiels, cherchés par l'IA connectée. Rien de la personne ne part, et un autre site que l'AMF, l'ESMA ou la Banque de France est refusé. */
async function actualiser() {
  if (S.cherche) return; S.cherche = true; vibrer(12); rendre(); let r = null, rate = false; try { r = await IA.chercher(demanderMoyennes(MOYENNES)); } catch { rate = true; } S.cherche = false;
  if (!r) { rendre(); return dire(rate ? "La recherche n’a pas abouti. Les chiffres affichés restent bons." : "La recherche sur internet n’est pas possible ici.", { ton: "non" }); }
  const N = lireMoyennes(r.texte, MOYENNES, +auj().slice(0, 4)), avant = moyennesGardees(E.moyennesFrais), n = Object.entries(N).filter(([k, v]) => (avant[k] || MOYENNES.find((m) => m.id === k)).t !== v.t).length, p = photo(); maj(() => { E.moyennesFrais = { le: auj(), m: { ...avant, ...N } }; }); dire(n ? `${pluriel(n, "moyenne")} mise${n > 1 ? "s" : ""} à jour` : "Rien de plus récent : ces chiffres sont les derniers.", n ? { annuler: p } : {});
}
agir({
  "fr-moyennes": actualiser,
  "frais-modifier": ouvrirFiche,
  "frais-voir": (d) => { aller("frais", {}, { racine: true }); setTimeout(() => { const x = document.getElementById(`fr-${d.v}`); if (x?.tagName === "DETAILS") x.open = true; x?.scrollIntoView?.({ block: "start", behavior: "smooth" }); }, 80); },
  "fr-taux": (d, el) => { const x = nombre(el.value); if (x === null || Number.isNaN(x) || x < -50 || x > 50) return; S.taux = x; rendre(); }, "fr-taux-fin": (d, el) => { const x = nombre(el.value); S.taux = x === null || Number.isNaN(x) ? null : Math.max(-50, Math.min(50, x)); el.value = enTexte(S.taux ?? EXEMPLE); rendre(); },
  "fr-dca": () => { S.dca = !S.dca; vibrer(8); rendre(); },
  "fr-v": (d, el) => { F.b[d.v] = el.value; F.plus ||= !!document.querySelector?.(".fr-autres[open]"); rendre(); },
  "fr-zero": () => { F.b.t = "0"; vibrer(8); rendre(); },
  "fr-ok": (d, el) => {
    const K = CLES(), faux = [...K, "fe"].find(mauvais); if (faux) { secouer(el); return dire(EUROS.has(faux) ? "Ce montant est à revoir." : `Un frais s’écrit entre 0 et ${MAX.t} %.`, { ton: "non" }); }
    const neuf = Object.fromEntries(K.map((k) => [k, lu(k)])), fe = F.fe ? { fe: lu("fe") } : {}; if (K.every((k) => neuf[k] === null) && !F.le && (fe.fe ?? null) === (F.fe?.t ?? null)) { secouer(el); return dire("Écris un frais, ou ferme cette fiche.", { ton: "non" }); } const meme = K.every((k) => neuf[k] === F.avant[k]); // un chiffre changé à la main n’a plus la source de l’ancien
    if (ecrire({ ...neuf, ...fe, ...(meme ? { url: F.url, src: F.src } : {}) }, "C’est noté")) { vibrer(); fermer("fr-fiche"); }
  },
  "fr-effacer": () => { if (ecrire(Object.fromEntries(CLES().map((k) => [k, null])), "Effacé")) fermer("fr-fiche"); },
  "fr-oui": (d) => { if (!R.non.delete(d.v)) R.non.add(d.v); vibrer(8); rendre(); },
  "fr-noter": (d, el) => {
    const L = R.L.filter((x) => !R.non.has(x.cle)); if (!L.length) return; const r = photo(); let n = 0; maj(() => { const o = { jour: auj(), id }; for (const x of L) { const neuf = Object.fromEntries(Object.entries(x.apres).filter(([k, v]) => v !== null || ["url", "src"].includes(k))); const f = (x.t === "contrat" ? x.cles.map((c) => noterFrais(E, { portefeuille: c }, neuf, o)) : x.ids.map((v) => noterFrais(E, { actif: v }, neuf, o))); if (f.some(Boolean)) n++; } });
    const revient = n ? garder(r, { quoi: "Frais notés", cle: M()?.cle }) : r; fermer("fr-revue"); vibrer([12, 40, 20]); if (!tableau().manquent) pluie(24, el); dire(`${pluriel(n, "frais", "frais")} noté${n > 1 ? "s" : ""}`, { annuler: revient });
  },
});
