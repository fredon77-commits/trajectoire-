// « Mes frais », juste sous le DCA : ce que chaque support et chaque contrat coûte par an, le total, et ce que ça fait sur 1, 5, 10, 15 et 20 ans.
// Les frais se notent à la main, ou avec la baguette (ecrans/avec-ia.js) : elle les cherche, la personne vérifie ici, puis ils s'écrivent. Aucun jugement, aucun classement : des chiffres et leur source.
import { E, M, maj, photo, auj, id, auChangement } from "../etat.js";
import { MAX, cherchables, demanderMoyennes, lireMoyennes, moyennesGardees, fraisSupport, noterFrais, nomContrat, rapprocher, simuler, tableauFrais } from "../calculs/frais.js";
import { planRepris, somme } from "../calculs/budget.js";
import { MOYENNES, SANS_MOYENNE } from "../contenu/moyennes-frais.js";
import { garder } from "../services/versions.js";
import * as IA from "../services/ia.js";
import { h, ico, eur, pct, agir, aller, barre, bouton, champ, data, dateCourte, dire, feuille, fermer, inter, montant, nav, nombre, ouvrir, lire, pluie, pluriel, rendre, secouer, vibrer } from "../ui.js";
import { lateral, grand, cols } from "../grand.js";
import { lignes } from "./periodes.js";

const S = {}, F = {}, R = {}; const vider = () => { Object.assign(S, { taux: null, dca: true, tous: false }); Object.assign(R, { L: [], perdus: [], non: new Set() }); }; vider(); auChangement(vider);
export const tableau = () => tableauFrais(E, lignes("tout", "tous"));
const EXEMPLE = 5, deux = (x) => pct(x, { d: 2 }), prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === qui)?.nom) || "", an = (c) => eur(Math.round(c), { rond: c >= 10000 });
/** Le DCA et les frais sont deux feuilles du même endroit. Sur le côté, la barre les montre déjà toutes les deux. */
export const onglets = (on) => (lateral() || nav.pile.length ? "" : `<div class="dca-onglets" data-k="dca-onglets" role="group" aria-label="DCA ou frais">${[["dca", "repeat", "DCA"], ["frais", "badge-percent", "Frais"]].map(([v, i, t]) => `<button class="${on === v ? "on" : ""}" ${on === v ? 'aria-current="page"' : ""} data-a="aller" data-v="${v}" data-racine="1">${ico(i, 18)}${t}</button>`).join("")}</div>`);

// Ce que le DCA verse chaque mois sur chaque ligne. Un DCA d'une seule fois ne revient pas.
function verse(T) { const p = M()?.plan || planRepris(E.mois, M()?.cle), V = new Map(), ici = new Set(T.pf.flatMap((g) => g.lignes.map((l) => l.id))); if (p && p.rythme !== "une") for (const l of p.lignes) { const a = l.actif || l.vers; if (l.montant > 0 && l.poche !== "dette" && ici.has(a)) V.set(a, (V.get(a) || 0) + l.montant); } return V; }
const manque = (n) => `${pluriel(n, "frais", "frais")} à trouver`;

export function frais() {
  const T = tableau(); if (!T.pf.length) return `<section class="page-frais">${onglets("frais")}<div class="etat-vide">${ico("badge-percent", 40)}<h1>Tes frais, en clair</h1><p class="doux">Un placement a souvent des frais, pris chaque année sans facture. Ajoute tes placements, et tu verras ici ce qu’ils te coûtent.</p>${bouton("Ajouter un placement", "actif-ajouter")}</div></section>`;
  const rien = !T.pf.some((g) => g.contrat.sait || g.lignes.some((l) => l.f)), tout = !T.manquent;
  return `<section class="page-frais" data-k="frais">
  <div class="bande dca-tete">${onglets("frais")}<div class="bl-tete"><small>${rien && !tout ? "Tes placements te coûtent chaque année" : `Tes frais par an${tout ? "" : ", au moins"}`}</small><b class="tres-gros">${rien && !tout ? "À découvrir" : an(T.an)}</b><p class="bl-mot ${tout ? "vert" : "neutre"}">${ico(tout ? "circle-check" : "info", 18)}<span>${rien && !tout ? "Ils sont pris sans facture : les voici un par un" : `${deux(T.taux)} de ${eur(T.valeur, { rond: true })} placés`}</span></p></div>
  <div class="fr-connus"><span>${tout ? "Tous tes frais sont notés" : `Notés : ${T.connus} sur ${T.attendus}`}</span>${barre((T.connus / Math.max(1, T.attendus)) * 100, { cl: "vert" })}</div>
  ${bouton(tout ? "Revérifier avec mon IA" : "Trouver mes frais avec mon IA", "ia-prompt", { icone: "wand-sparkles", cl: tout ? "clair" : "soleil", d: { v: "frais" } })}</div>
  ${cols(annees(T) + (grand() ? moyennes() : ""), `<div class="titre-bloc" data-k="fr-t"><h2>Portefeuille par portefeuille</h2></div><p class="doux fr-dit">Touche une ligne pour noter son frais, ou le changer.</p>${T.pf.map(carte).join("")}
  ${T.payes > 0 ? `<div class="carte fr-payes" data-k="fr-payes">${ico("receipt", 22)}<span><b>${eur(T.payes)} déjà payés</b><small>Les frais d’ordre et de versement que tu as notés sur tes opérations</small></span></div>` : ""}`)}
  ${grand() ? "" : moyennes()}<p class="aide">${ico("info", 16)} <span>Un calcul, pas un conseil. Vérifie ces frais dans ton contrat ou dans le document d’informations clés de chaque support. Une moyenne ne dit pas si un placement te convient. Tu peux gagner moins, ou perdre de l’argent.</span></p></section>`;
}
function annees(T) {
  const V = verse(T), mois = somme([...V.values()], (x) => x), taux = S.taux ?? EXEMPLE, L = simuler(T, { taux, verse: S.dca ? V : new Map() }), max = Math.max(1, L.at(-1).frais), vide = !(L.at(-1).frais > 0);
  return `<div class="titre-bloc" data-k="fr-ans"><h2>Et sur plusieurs années</h2></div><div class="carte fr-ans" data-k="fr-ans-c"><div class="sim-case"><label for="fr-taux"><span>Rendement par an, avant frais</span>${S.taux === null ? `<small class="etiq">exemple</small>` : ""}</label><span class="euro"><input id="fr-taux" inputmode="decimal" autocomplete="off" maxlength="6" value="${String(taux).replace(".", ",")}"${data({ i: "fr-taux", c: "fr-taux-fin" })}><b>%</b></span></div>
  ${mois ? inter("fr-dca", S.dca, "Avec mon DCA", { aide: `${eur(mois)} par mois, sur tes lignes d’aujourd’hui` }) : ""}
  ${vide ? `<p class="aide">${ico("info", 16)} <span>${T.manquent ? "Note un premier frais, et le calcul s’affiche ici." : "Aucun frais noté : rien à compter."}</span></p>` : `<ol class="fr-h">${L.map((x) => `<li data-k="fr-h-${x.an}"><span>${pluriel(x.an, "an")}</span>${barre((x.frais / max) * 100)}<b>${an(x.frais)}</b>${x.an > 1 && x.ecart - x.frais >= 100 ? `<small>soit ${an(x.ecart)} de moins au bout, avec ce qu’ils auraient rapporté</small>` : ""}</li>`).join("")}</ol>
  <p class="aide">${ico("info", 16)} <span>${S.taux === null ? "Un exemple, avec " : "Avec "}<b>${deux(taux)} par an</b>, pareil chaque année. En vrai, ça monte et ça baisse.${T.manquent ? ` Il manque ${pluriel(T.manquent, "frais", "frais")} : le vrai total peut être plus haut.` : ""}</span></p>`}</div>`;
}
function carte(g) {
  const q = prenom(g.qui), c = g.contrat, dits = [c.t !== null && `${deux(c.t)} par an`, c.fixe && `${eur(c.fixe)} par an`, c.v && `${deux(c.v)} par versement`].filter(Boolean).join(", ");
  return `<div class="carte fr-pf" id="fr-${h(g.cle)}" data-k="fr-${h(g.cle)}"><div class="fr-tete"><span><b>${h(nomContrat(g))}</b><small>${[q && h(q), eur(g.valeur, { rond: true })].filter(Boolean).join(", ")}</small></span><span><b>${g.manquent && !g.an ? "?" : an(g.an)}</b><small>${g.manquent ? manque(g.manquent) : `${deux(g.taux)} par an`}</small></span></div>
  ${c.attendu || c.sait ? rang({ d: { c: g.cle }, nom: "Le contrat", dit: c.sait ? dits || "Aucun frais par an" : "", an: c.an, sait: c.sait, i: "file-text" }) : ""}${g.lignes.map((l) => rang({ d: { v: l.id }, nom: l.nom, dit: l.auto ? "Aucun frais chaque année" : l.f ? (l.t ? `${deux(l.t)} par an` : "Aucun frais par an") : "", an: l.inconnue && l.t ? null : l.an, sait: l.t !== null })).join("")}</div>`;
}
const rang = ({ d, nom, dit, an: x, sait, i }) => `<button class="fr-l ${sait ? "" : "manque"}" data-k="fr-l-${h(d.c || d.v)}" data-a="frais-modifier"${data(d)}><span><b>${i ? ico(i, 16) : ""}${h(nom)}</b><small>${sait ? h(dit) : "À trouver"}</small></span>${sait ? `<b>${x === null ? "–" : an(x)}</b>` : `<i>${ico("plus", 18)}</i>`}</button>`;
/** Les moyennes officielles : la même liste pour tout le monde, jamais à côté des frais de la personne. */
export function moyennes(ouvert = false) {
  const N = moyennesGardees(E.moyennesFrais), L = MOYENNES.map((m) => (N[m.id] ? { ...m, ...N[m.id], src: { url: N[m.id].url, nom: "source officielle" } } : m));
  return `<details class="carte det fr-moy" data-k="fr-moy${ouvert ? "-o" : ""}"${ouvert ? " open" : ""}><summary><span>Les frais moyens en France</span></summary><div class="fr-moyl">${L.map((m) => `<div><span><b>${m.nom}</b><small>${m.dit}. <a href="${h(m.src.url)}" target="_blank" rel="noopener">${m.an}, ${h(m.src.nom)}</a></small></span><b>${deux(m.t)}</b></div>`).join("")}</div><p class="aide">${ico("landmark", 16)} <span>Moyennes générales, les mêmes pour tout le monde : elles ne tiennent pas compte de tes placements. Être au-dessus ou au-dessous ne dit pas si un placement te convient. ${SANS_MOYENNE}${E.moyennesFrais?.le ? ` Vérifié le ${dateCourte(E.moyennesFrais.le)}.` : ""}</span></p>${IA.accordee() && IA.cherche() ? bouton(S.cherche ? "Je cherche les derniers chiffres…" : "Chercher les derniers chiffres", "fr-moyennes", { cl: "creux", icone: "search", off: !!S.cherche }) : ""}</details>`;
}

// --- noter un frais à la main ----------------------------------------------------------------------------------------------
const POUR = "par an", case_ = (k, nom, aide) => champ(nom, `<span class="euro"><input inputmode="decimal" autocomplete="off" maxlength="7" placeholder="Je ne sais pas" aria-label="${nom}, en pour cent" value="${h(F.b[k] ?? "")}"${data({ i: "fr-v", v: k })}><b>%</b></span>`, aide);
const enTexte = (x) => (x === null || x === undefined ? "" : String(x).replace(".", ","));
function fiche() {
  const banque = ["pea", "cto"].includes(F.env), lien = F.url ? `<a class="aide" href="${h(F.url)}" target="_blank" rel="noopener">${ico("external-link", 16)} ${h(F.src || "Voir la source")}</a>` : "";
  if (F.c) return feuille("Les frais du contrat", `<p class="doux">${h(F.nom)}. Ils s’ajoutent aux frais de chaque support.</p>${case_("t", banque ? `Garde des titres, ${POUR}` : `Frais de gestion, ${POUR}`, banque ? "Beaucoup de courtiers en ligne n’en prennent pas : écris 0 si c’est ton cas." : "Ceux des unités de compte. Ceux du fonds en euros se notent sur sa ligne.")}${champ(`Frais fixes, ${POUR}`, montant("fr-fixe", F.fixe, { ph: "0", nom: "Frais fixes par an" }), banque ? "La tenue de compte, par exemple." : "")}${case_("v", banque ? "Sur chaque achat" : "Sur chaque versement", "")}
    <p class="aide">${ico("search", 16)} <span>C’est écrit dans ${banque ? "la brochure des tarifs de ta banque ou de ton courtier" : "les conditions de ton contrat, au mot « frais »"}.</span></p>${lien}${F.le ? `<button class="lien" data-a="fr-effacer">Effacer ces frais</button>` : ""}`, { pied: bouton("Enregistrer", "fr-ok") });
  return feuille(h(F.nom), `<p class="doux">${F.euros ? "Les frais que le contrat prend chaque année sur le fonds en euros." : "Ce que ce support prend chaque année, sans compter les frais du contrat."}</p>${case_("t", `Frais ${POUR}`, "")}${F.euros ? "" : `<div class="puces"><button class="puce" data-a="fr-zero">Aucun frais</button></div>`}
    <p class="aide">${ico("search", 16)} <span>${F.euros ? "C’est écrit dans les conditions de ton contrat, au mot « frais »." : "C’est écrit dans son document d’informations clés (DIC), à la ligne « Coûts récurrents »."}</span></p>${lien}${F.jumeaux ? `<p class="aide">${ico("copy", 16)} <span>Noté aussi pour ${pluriel(F.jumeaux, "autre ligne", "autres lignes")} du même support.</span></p>` : ""}${F.le ? `<button class="lien" data-a="fr-effacer">Effacer ce frais</button>` : ""}`, { pied: bouton("Enregistrer", "fr-ok") });
}
// Le même support dans deux portefeuilles a les mêmes frais : on ne les écrit qu'une fois.
const memes = (T, v) => cherchables(T).find((x) => x.ids?.includes(v))?.ids || [v];
function ouvrirFiche(d) {
  const T = tableau(), g = T.pf.find((x) => (d.c ? x.cle === d.c : x.lignes.some((l) => l.id === d.v))); if (!g) return dire("Cette ligne n’est plus là.", { ton: "non" }); const l = d.c ? null : g.lignes.find((x) => x.id === d.v), f = d.c ? g.contrat : fraisSupport(l.a) || {};
  Object.assign(F, { c: d.c || null, v: d.v || null, env: g.enveloppe, nom: d.c ? nomContrat(g) : l.nom, euros: l?.c.id === "fonds-euros", fixe: f.fixe ?? null, t0: f.t ?? null, b: { t: enTexte(f.t ?? (l?.auto ? 0 : null)), v: enTexte(f.v) }, url: f.url || null, src: f.src || "", le: f.le || null, jumeaux: l ? memes(T, l.id).length - 1 : 0 }); vibrer(8); ouvrir("fr-fiche", fiche);
}
const ecrire = (neuf, quoi) => { const r = photo(); let ok = true; maj(() => { const o = { jour: auj(), id }; ok = F.c ? noterFrais(E, { portefeuille: F.c }, neuf, o) : memes(tableau(), F.v).map((v) => noterFrais(E, { actif: v }, { t: neuf.t, url: neuf.url, src: neuf.src }, o)).every(Boolean); }); if (ok) dire(quoi, { annuler: r }); return ok; };

// --- ce que la baguette a trouvé --------------------------------------------------------------------------------------------
/** Les frais lus dans la réponse d'une IA : la personne les regarde un par un avant de les noter. Faux s'il n'y a rien de neuf. */
export function revoir(lus) {
  const x = rapprocher(tableau(), lus); Object.assign(R, { L: x.L, perdus: x.perdus, non: new Set(x.L.filter((y) => !y.apres.url).map((y) => y.cle)) }); if (!x.L.length) { dire(lus.length && !x.perdus.length ? "Ces frais sont déjà notés." : "Je n’ai pas retrouvé ces lignes dans tes placements.", { ton: lus.length && !x.perdus.length ? undefined : "non" }); return false; }
  if (nav.page !== "frais") aller("frais", {}, { racine: true }); vibrer([12, 40, 20]); ouvrir("fr-revue", revue); return true;
}
const K = [["t", "par an", deux], ["fixe", "fixes par an", eur], ["v", "par versement", deux]], change = (x) => K.filter(([k]) => x.apres[k] !== null).map(([k, dit, f]) => `<span class="bag-va">${x.avant[k] !== null && x.avant[k] !== x.apres[k] ? `<s>${f(x.avant[k])}</s>${ico("arrow-right", 15)}` : ""}<b>${f(x.apres[k])}</b> ${dit}</span>`).join("");
const revue = () => { const n = R.L.filter((x) => !R.non.has(x.cle)).length; return feuille(`${pluriel(R.L.length, "frais", "frais")} à vérifier`, `<p class="doux">Une IA peut se tromper. Ouvre le lien, compare, et éteins ce qui n’est pas bon.</p><div class="liste">${R.L.map((x) => `<div class="mr bag-t" data-k="fr-r-${x.cle}">${inter("fr-oui", !R.non.has(x.cle), h(x.nom), { aide: `${change(x)}${x.apres.src ? `<br>${h(x.apres.src)}` : ""}`, d: { v: x.cle } })}${x.apres.url ? `<a class="lien" href="${h(x.apres.url)}" target="_blank" rel="noopener">Voir la source</a>` : `<small class="fc-verif">Sans lien : allume-le seulement si tu l’as vérifié</small>`}</div>`).join("")}</div>${R.perdus.length ? `<p class="aide">${ico("info", 16)} <span>Pas retrouvé chez toi : ${h(R.perdus.slice(0, 5).join(", "))}.</span></p>` : ""}`, { pied: bouton(n ? `Noter ${pluriel(n, "frais", "frais")}` : "Allume au moins un frais", "fr-noter", { icone: "check", off: !n }) }); };

/** Les derniers chiffres officiels, cherchés par l'IA connectée. Rien de la personne ne part, et un autre site que l'AMF, l'ESMA ou la Banque de France est refusé. */
async function actualiser() {
  if (S.cherche) return; S.cherche = true; vibrer(12); rendre(); let r = null, rate = false; try { r = await IA.chercher(demanderMoyennes(MOYENNES)); } catch { rate = true; } S.cherche = false;
  if (!r) { rendre(); return dire(rate ? "La recherche n’a pas abouti. Les chiffres affichés restent bons." : "La recherche sur internet n’est pas possible ici.", { ton: "non" }); }
  const N = lireMoyennes(r.texte, MOYENNES, +auj().slice(0, 4)), avant = moyennesGardees(E.moyennesFrais), n = Object.entries(N).filter(([k, v]) => (avant[k] || MOYENNES.find((m) => m.id === k)).t !== v.t).length, p = photo(); maj(() => { E.moyennesFrais = { le: auj(), m: { ...avant, ...N } }; }); dire(n ? `${pluriel(n, "moyenne")} mise${n > 1 ? "s" : ""} à jour` : "Rien de plus récent : ces chiffres sont les derniers.", n ? { annuler: p } : {});
}
agir({
  "fr-moyennes": actualiser,
  "frais-modifier": ouvrirFiche,
  "frais-voir": (d) => { aller("frais", {}, { racine: true }); setTimeout(() => document.getElementById(`fr-${d.v}`)?.scrollIntoView?.({ block: "start", behavior: "smooth" }), 80); },
  "fr-taux": (d, el) => { const x = nombre(el.value); if (x === null || Number.isNaN(x) || x < -50 || x > 50) return; S.taux = x; rendre(); }, "fr-taux-fin": (d, el) => { const x = nombre(el.value); S.taux = x === null || Number.isNaN(x) ? null : Math.max(-50, Math.min(50, x)); el.value = enTexte(S.taux ?? EXEMPLE); rendre(); },
  "fr-dca": () => { S.dca = !S.dca; vibrer(8); rendre(); },
  "fr-v": (d, el) => { F.b[d.v] = el.value; const x = nombre(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(x) || x < 0 || x > MAX.t); }, "fr-fixe": (d, el) => { const x = lire(el.value, 0); el.closest(".euro").classList.toggle("faux", Number.isNaN(x) || x < 0); F.fixe = x; },
  "fr-zero": () => { F.b.t = "0"; vibrer(8); rendre(); },
  "fr-ok": (d, el) => {
    const t = nombre(F.b.t), v = nombre(F.b.v), faux = [t, v].some((x) => Number.isNaN(x) || x < 0 || x > MAX.t) || Number.isNaN(F.fixe) || F.fixe < 0 || F.fixe > MAX.fixe; if (faux) { secouer(el); return dire(`Un frais s’écrit entre 0 et ${MAX.t} %.`, { ton: "non" }); }
    if (t === null && v === null && F.fixe === null && !F.le) { secouer(el); return dire("Écris un frais, ou ferme cette fiche.", { ton: "non" }); } const meme = t === (F.t0 ?? null); // un chiffre changé à la main n’a plus la source de l’ancien
    if (ecrire({ t, ...(F.c ? { fixe: F.fixe, v } : {}), ...(meme ? { url: F.url, src: F.src } : {}) }, "C’est noté")) { vibrer(); fermer("fr-fiche"); }
  },
  "fr-effacer": () => { if (ecrire({ t: null, fixe: null, v: null }, "Effacé")) fermer("fr-fiche"); },
  "fr-oui": (d) => { if (!R.non.delete(d.v)) R.non.add(d.v); vibrer(8); rendre(); },
  "fr-noter": (d, el) => {
    const L = R.L.filter((x) => !R.non.has(x.cle)); if (!L.length) return; const r = photo(); let n = 0; maj(() => { const o = { jour: auj(), id }; for (const x of L) { const neuf = Object.fromEntries(Object.entries(x.apres).filter(([k, v]) => v !== null || ["url", "src"].includes(k))); const f = (x.t === "contrat" ? x.cles.map((c) => noterFrais(E, { portefeuille: c }, neuf, o)) : x.ids.map((v) => noterFrais(E, { actif: v }, neuf, o))); if (f.some(Boolean)) n++; } });
    const revient = n ? garder(r, { quoi: "Frais notés", cle: M()?.cle }) : r; fermer("fr-revue"); vibrer([12, 40, 20]); if (!tableau().manquent) pluie(24, el); dire(`${pluriel(n, "frais", "frais")} noté${n > 1 ? "s" : ""}`, { annuler: revient });
  },
});
