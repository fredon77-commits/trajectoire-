import { E, M, auChangement } from "../etat.js";
import { synthese } from "../calculs/patrimoine.js";
import { somme } from "../calculs/budget.js";
import { tauxDe } from "../calculs/rapporte.js";
import { position } from "./periodes.js";
import { projection, objectif, credit, capitaliser, borner, effort, creditsConnus } from "../calculs/simulations.js";
import { FISCAL } from "../contenu/taux.js";
import { h, ico, eur, euros, pct, agir, rendre, nav, nombre, pastille, inter, vibrer, pluriel, data } from "../ui.js";
import { parle } from "../pepite.js";
import { courbe, empile } from "./graphes.js";
import { cols } from "../grand.js";

const OUTILS = [
  { id: "projection", nom: "Et si je continue ?" },
  { id: "objectif", nom: "Atteindre un objectif" },
  { id: "credit", nom: "Emprunter pour un logement" },
];
// Les valeurs d'un outil : un exemple, remplacé par les chiffres de la personne quand ils existent, puis par ce qu'elle tape.
// Le versement mensuel n'a ni exemple ni calcul : elle seule le connaît. Un mois sans dépenses notées le gonflait.
const EXEMPLE = {
  projection: { capital: 0, versement: null, annees: 20, taux: 5, frais: 0.5 }, objectif: { cible: 50000, capital: 0, versement: null, annees: 15, taux: 5 }, credit: { montant: 200000, annees: 20, taux: 3.5, assurance: 0.3, revenus: 0, autres: 0 },
};
const PERSO = ["montant", "cible", "taux"]; // les chiffres qui méritent l'étiquette « exemple »
const S = {}, vider = () => Object.assign(S, { tape: {}, limite: null, sans: {}, loyer: false, vers: null });
vider(); auChangement(vider); // aucun chiffre ne passe de la démo aux vraies données
const ronds = (c) => Math.round(c / 100);
const DORT = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]); // l'argent de tous les jours n'est pas placé
function miennes(o) {
  const m = M(), r = {}; if (["projection", "objectif"].includes(o)) { const L = synthese(E.actifs).lignes.filter((l) => l.c.financier && !l.c.dette && !DORT.has(l.c.id) && l.valeur > 0), place = somme(L, (l) => l.valeur); if (place > 0) r.capital = ronds(place);
    // Rien que des livrets dont le taux est connu : c'est leur taux, au prorata, et ils n'ont pas de frais. Une seule ligne au rendement inconnu, et l'exemple reste.
    const T = L.map((l) => { const p = position(l.a.id); return (p && tauxDe(p)?.taux) ?? null; }); if (L.length && !T.includes(null)) { r.taux = Math.round((L.reduce((t, l, i) => t + l.valeur * T[i], 0) / place) * 100) / 100; if (o === "projection") r.frais = 0; } }
  if (o === "credit" && m) { const x = somme(m.revenus.filter((y) => !y.unefois), (y) => y.montant); if (x > 0) r.revenus = ronds(x); }
  return r;
}
const valeurs = (o) => ({ ...EXEMPLE[o], ...miennes(o), ...S.tape[o] });

const affiche = (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const curseur = (o, k, nom, min, max, pas, unite, dit) => {
  const vide = dit === null, v = dit ?? 0;
  const m = Math.max(max, v), tape = S.tape[o]?.[k] !== undefined, mien = !tape && miennes(o)[k] !== undefined, cache = mien && E.reglages.discret && unite === "€", exemple = !tape && !mien && PERSO.includes(k), lim = S.limite?.o === o && S.limite.k === k ? S.limite.texte : "";
  return `<div class="curseur" data-k="${o}-${k}"><div><span>${nom}${exemple ? `<small class="etiq">exemple</small>` : mien ? `<small class="etiq moi">${{ revenus: "tes revenus du mois", taux: "le taux de tes livrets", frais: "tes livrets" }[k] || "tes chiffres"}</small>` : ""}</span><span class="euro petit"><input inputmode="decimal" value="${cache || vide ? "" : affiche(v)}"${cache ? ' placeholder="•••"' : vide ? ' placeholder="À écrire"' : ""} aria-label="${h(nom)}"${data({ i: "sim", c: "sim-fin", o, k, min, max, u: unite })}><b>${unite}</b></span></div>${cache ? "" : `<input type="range" min="${min}" max="${m}" step="${pas}" value="${v}" style="--p:${((v - min) / (m - min || 1)) * 100}%" aria-label="${h(nom)}, curseur"${data({ i: "sim-c", o, k })}>`}${lim ? `<small class="limite" role="status">${lim}</small>` : ""}</div>`;
};
const chiffre = (nom, v, cl = "") => `<div class="${cl}"><small>${nom}</small><b>${v}</b></div>`;
// L'hypothèse se lit avec le résultat, jamais en bas de page.
const hypo = (o, v) => { const mien = S.tape[o]?.taux === undefined && miennes(o).taux !== undefined, exemple = S.tape[o]?.taux === undefined && !mien; return `<p class="aide">${ico("info", 16)} <span>${exemple ? "Un exemple, avec " : "Avec "}<b>${pct(v.taux, { d: 2 })} par an</b>${mien ? ", le taux de tes livrets aujourd’hui" : ""}, pareil chaque année et avant impôt. ${mien ? "Ce taux change avec le temps." : "En vrai, ça monte et ça descend."}</span></p>`; };

export function simuler() {
  const x = OUTILS.find((y) => y.id === nav.p.o) || OUTILS[0], o = x.id;
  return `<section class="page-outil" data-k="sim-${o}"><nav class="bande puces glisse" aria-label="Simulateurs">${OUTILS.map((y) => `<button class="puce ${y.id === o ? "on" : ""}" data-a="sim-outil" data-v="${y.id}"${y.id === o ? ' aria-current="true"' : ""}>${y.nom}</button>`).join("")}</nav><h1>${x.nom}</h1>${VUES[o]()}</section>`;
}

const VUES = {
  projection() {
    const v = valeurs("projection"), x = { ...v, versement: v.versement ?? 0 }, r = projection(x), sans = projection({ ...x, frais: 0 });
    return cols(`${v.versement === null ? `<p class="aide">${ico("info", 16)} ${v.capital ? "Pour l’instant, je compte sans rien verser de plus. Écris combien tu verses par mois." : "Écris ce que tu as déjà, et combien tu verses par mois."}</p>` : ""}<div class="carte-net sim"><small>Dans ${pluriel(v.annees, "an")}, environ</small><b class="tres-gros" data-n="${Math.round(r.final) * 100}" data-rond></b><div class="trio">${chiffre("Versé", euros(r.verse))}${chiffre("Gagné", euros(r.gain, { signe: true }))}${chiffre("Mangé par les frais", euros(sans.final - r.final))}</div></div>${hypo("projection", v)}
    <div class="carte">${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: r.points.map((p) => ({ x: p.an, y: p.valeur })) }, { nom: "Versé", serie: 2, valeurs: r.points.map((p) => ({ x: p.an, y: p.verse })) }], { demi: true, x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.") })}</div>`, `<div class="carte curseurs">${curseur("projection", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("projection", "versement", "Je verse par mois", 0, 2000, 10, "€", v.versement)}${curseur("projection", "annees", "Pendant", 1, 40, 1, "ans", v.annees)}${curseur("projection", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}${curseur("projection", "frais", "Frais par an", 0, 3, 0.05, "%", v.frais)}</div>`);
  },
  objectif() {
    const v = valeurs("objectif"), x = { ...v, versement: v.versement ?? 0 }, r = objectif(x), n = r.mois, d = n === null ? null : new Date(new Date().getFullYear(), new Date().getMonth() + n, 1);
    // La courbe montre ce qu'il faudrait verser ; ce que la personne verse vraiment vient à côté, quand elle l'a écrit.
    const pts = (m) => Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: capitaliser(v.capital, m, v.taux, a * 12) })), deja = r.necessaire <= 0, faut = { nom: deja ? "Sans rien verser" : `Avec ${euros(Math.ceil(r.necessaire))} par mois`, valeurs: pts(r.necessaire) };
    return cols(`<div class="carte-net sim"><small>Pour avoir ${euros(v.cible)} dans ${pluriel(v.annees, "an")}</small><b class="tres-gros" data-n="${Math.ceil(r.necessaire) * 100}" data-rond></b><span>par mois</span><p>${deja && !v.versement ? (v.capital >= v.cible ? "Tu as déjà cette somme." : `Ce que tu as déjà suffit, si ça rapporte bien ${pct(v.taux, { d: 1 })} chaque année.`) : v.versement === null ? "Écris ce que tu peux verser par mois : je te dis quand tu y arrives." : r.necessaire <= v.versement ? `Avec ${euros(v.versement)} par mois, tu y es${d ? ` dès <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : ""}.` : `Avec ${euros(v.versement)} par mois, tu y arrives ${d ? `en <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : "dans plus de 60 ans"}. Il te manque ${euros(r.necessaire - v.versement)} par mois pour tenir ta date.`}</p></div>${hypo("objectif", v)}
    <div class="carte">${courbe(v.versement === null ? [{ ...faut, serie: 1, aire: true }] : [{ nom: `Avec tes ${euros(v.versement)}`, serie: 1, aire: true, valeurs: pts(v.versement) }, { ...faut, serie: 2 }], { demi: true, x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj."), repere: { y: v.cible, nom: `Objectif ${euros(v.cible)}` } })}</div>`, `<div class="carte curseurs">${curseur("objectif", "cible", "Mon objectif", 1000, 500000, 1000, "€", v.cible)}${curseur("objectif", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("objectif", "versement", "Je peux verser par mois", 0, 2000, 10, "€", v.versement)}${curseur("objectif", "annees", "Dans", 1, 40, 1, "ans", v.annees)}${curseur("objectif", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}</div>`);
  },
  credit() {
    const v = valeurs("credit"), r = credit(v), max = FISCAL.tauxEffort?.valeur.part ?? 35, { credits, loyers, inconnus } = creditsConnus(E.actifs, M()?.charges || []), comptes = credits.filter((c) => !S.sans[c.id]), loyer = S.loyer ? somme(loyers, (l) => l.montant) : 0;
    const deja = (somme(comptes, (c) => c.montant) + loyer) / 100 + v.autres, e = effort({ mensualite: r.mensualite, revenus: v.revenus, credits: deja, max });
    // Tant que la somme à emprunter est un exemple, on ne juge rien : le repère des banques attend les chiffres de la personne.
    const sien = S.tape.credit?.montant !== undefined, phrase = e && (e.ton === "ok" ? `C’est dans le repère des banques : ${max} % au plus, tous crédits compris.` : `${e.ton === "alerte" ? "C’est un peu au-dessus" : "C’est bien au-dessus"} du repère des banques : ${max} % au plus, tous crédits compris. ${e.ton === "alerte" ? "Emprunter moins, ou plus longtemps, fait baisser ce taux." : "À ce niveau, un accord devient difficile."}`);
    return cols(`${sien ? "" : `<p class="aide">${ico("info", 16)} <span>Un exemple, avec ${euros(v.montant)} empruntés sur ${pluriel(v.annees, "an")}. Écris la somme qu’il te faut.</span></p>`}<div class="carte-net sim"><small>Mensualité, assurance comprise</small><b class="tres-gros" data-n="${Math.round(r.mensualite * 100)}"></b><div class="trio">${chiffre("Intérêts", euros(r.interets))}${chiffre("Assurance", euros(r.assurance))}${chiffre("Remboursé au total", euros(r.total))}</div></div>
    ${!sien ? "" : e ? `<div class="carte constat ${e.ton === "rouge" ? "conseil-rouge" : e.ton}">${ico(e.ton === "ok" ? "circle-check" : "triangle-alert", 22)}<div><b>${pct(e.total)} de tes revenus${deja ? ", avec tes crédits actuels" : ""}</b><p>${phrase}</p>${deja ? `<p>Ce crédit seul : ${pct(e.seul)}. Tes crédits actuels : ${eur(Math.round(deja * 100))} par mois.</p>` : ""}<p>${e.reste < 0 ? "Il ne te resterait rien pour vivre." : `Reste à vivre : <b>${euros(e.reste)}</b> par mois, avant toutes tes autres dépenses.`}</p></div></div>` : `<p class="aide">${ico("info", 16)} Écris tes revenus par mois pour voir ton taux d’effort.</p>`}
    <div class="carte">${empile([{ nom: "Capital emprunté", valeur: v.montant * 100, serie: 1 }, { nom: "Intérêts", valeur: r.interets * 100, serie: 2 }, { nom: "Assurance", valeur: r.assurance * 100, serie: 3 }])}</div>`, `<div class="carte curseurs">${curseur("credit", "montant", "J’emprunte", 5000, 600000, 5000, "€", v.montant)}${curseur("credit", "annees", "Sur", 1, 25, 1, "ans", v.annees)}${curseur("credit", "taux", "Taux du crédit", 0, 8, 0.05, "%", v.taux)}${curseur("credit", "assurance", "Assurance", 0, 1, 0.01, "%", v.assurance)}${curseur("credit", "revenus", "Mes revenus par mois", 0, 10000, 50, "€", v.revenus)}${curseur("credit", "autres", credits.length ? "Un autre crédit, par mois" : "Mes crédits actuels, par mois", 0, 3000, 10, "€", v.autres)}</div>
    ${credits.length || loyers.length ? `<div class="titre-bloc"><h2>Ce que tu paies déjà</h2></div><div class="carte">${credits.map((c) => inter("sim-credit", !S.sans[c.id], h(c.nom), { d: { v: c.id }, aide: `${eur(c.montant)} par mois${S.sans[c.id] ? ", pas compté" : ""}` })).join("")}${loyers.length ? inter("sim-loyer", S.loyer, "Compter aussi mon loyer", { aide: `${eur(somme(loyers, (l) => l.montant))} par mois. Oui si tu restes locataire, non si ce crédit le remplace.` }) : ""}</div>` : ""}
    ${inconnus.length ? `<p class="aide alerte">${ico("triangle-alert", 16)} Sans mensualité, je ne peux pas compter : ${h(inconnus.join(", "))}. Ajoute-la dans ton patrimoine, ou écris-la avec tes autres crédits.</p>` : ""}<p class="mention">${ico("info", 16)}<span>Assurance calculée sur le capital emprunté. Hors frais de dossier et de garantie : demande toujours le TAEG.</span></p>`);
  },
};
const taper = (o, k, v) => { S.tape[o] = { ...S.tape[o], [k]: v }; };
const retenir = (d, x) => borner(d.u === "ans" ? Math.round(x) : x, { min: +d.min, max: d.u === "€" ? 1e8 : d.u === "ans" ? +d.max : 30, unite: d.u });
agir({
  // Les pastilles du haut passent d'un simulateur à l'autre.
  "sim-outil": (d) => { if (nav.p.o === d.v) return; nav.p = { o: d.v }; rendre(); document.scrollingElement?.scrollTo({ top: 0 }); },
  "sim-c": (d, el) => { S.limite = null; taper(d.o, d.k, +el.value); rendre(); },
  sim: (d, el) => { const x = nombre(el.value); if (x === null || Number.isNaN(x)) return; const r = retenir(d, x); S.limite = r.limite ? { o: d.o, k: d.k, texte: r.limite } : null; taper(d.o, d.k, r.v); rendre(); },
  "sim-fin": (d, el) => { const x = nombre(el.value); if (x === null && S.tape[d.o]) delete S.tape[d.o][d.k]; const v = valeurs(d.o)[d.k]; el.value = v === null ? "" : E.reglages.discret && d.u === "€" && S.tape[d.o]?.[d.k] === undefined && miennes(d.o)[d.k] !== undefined ? "" : affiche(v); rendre(); }, // le champ montre toujours la valeur vraiment calculée
  "sim-credit": (d) => { S.sans[d.v] = !S.sans[d.v]; vibrer(6); rendre(); }, "sim-loyer": () => { S.loyer = !S.loyer; vibrer(6); rendre(); },
});
