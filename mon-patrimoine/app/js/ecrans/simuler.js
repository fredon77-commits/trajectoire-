import { nomIcone } from "../contenu/classes.js";
import { E, M, B, maj, photo, id, auChangement } from "../etat.js";
import { synthese, pocheDe, partsTexte } from "../calculs/patrimoine.js";
import { somme } from "../calculs/budget.js";
import { projection, objectif, revenu, credit, inflation, equilibrer, capitaliser, borner, effort, creditsConnus } from "../calculs/simulations.js";
import { POCHES, ciblesDuPlan, partager } from "../calculs/repartition.js";
import { FISCAL } from "../contenu/taux.js";
import { h, ico, eur, euros, pct, agir, bouton, rendre, nav, lire, nombre, pastille, texte, champ, ouvrir, fermer, feuille, montant, segments, inter, dire, secouer, barre, vibrer, pluriel, data } from "../ui.js";
import { parle, pepite } from "../pepite.js";
import { courbe, empile } from "./graphes.js";
import { SERIE } from "./plan.js";

const OUTILS = [
  { id: "projection", nom: "Et si je continue ?", phrase: "Ton capital dans 10, 20 ou 30 ans", icone: "trending-up", t: 1 },
  { id: "objectif", nom: "Atteindre un objectif", phrase: "Combien mettre par mois, et jusqu’à quand", icone: "target", t: 3 },
  { id: "revenu", nom: "Vivre de mon capital", phrase: "Un revenu mensuel, et combien de temps il tient", icone: "palmtree", t: 4 },
  { id: "credit", nom: "Mon crédit immobilier", phrase: "Mensualité, coût total et taux d’effort", icone: "house", t: 6 },
  { id: "equilibre", nom: "Rééquilibrer", phrase: "Te rapprocher des parts que tu vises, sans rien vendre", icone: "scale", t: 7 },
  { id: "inflation", nom: "L’effet des prix", phrase: "Ce que vaudra ton argent s’il dort", icone: "flame", t: 2 },
];
// Les valeurs d'un outil : un exemple, remplacé par les chiffres de la personne quand ils existent, puis par ce qu'elle tape.
const EXEMPLE = {
  projection: { capital: 5000, versement: 100, annees: 20, taux: 5, frais: 0.5 }, objectif: { cible: 50000, capital: 5000, versement: 200, annees: 15, taux: 5 }, revenu: { capital: 20000, versement: 300, annees: 25, taux: 5, retrait: 4, inflation: 2 },
  credit: { montant: 200000, annees: 20, taux: 3.5, assurance: 0.3, revenus: 0, autres: 0 }, inflation: { montant: 10000, annees: 15, taux: 2 }, equilibre: { versement: 200 },
};
const PERSO = ["capital", "versement", "montant", "cible"]; // les montants qui méritent l'étiquette « exemple »
const S = {}, vider = () => Object.assign(S, { tape: {}, limite: null, sans: {}, loyer: false, vers: null });
vider(); auChangement(vider); // aucun chiffre ne passe de la démo aux vraies données
const ronds = (c) => Math.round(c / 100);
function miennes(o) {
  const s = synthese(E.actifs), m = M(), b = m ? B() : null, r = {};
  if (["projection", "objectif", "revenu"].includes(o) && s.financier > 0) r.capital = ronds(s.financier);
  const chaque = b && (b.parMois ?? b.epargne); if (["projection", "objectif", "revenu", "equilibre"].includes(o) && chaque > 0) r.versement = ronds(chaque);
  const dort = somme(s.lignes.filter((l) => ["compte-courant", "especes"].includes(l.a.classe)), (l) => l.valeur); if (o === "inflation" && dort > 0) r.montant = ronds(dort); // un livret rapporte, il ne dort pas
  if (o === "credit" && m) { const x = somme(m.revenus.filter((y) => !y.unefois), (y) => y.montant); if (x > 0) r.revenus = ronds(x); }
  return r;
}
const valeurs = (o) => ({ ...EXEMPLE[o], ...miennes(o), ...S.tape[o] });

const affiche = (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const curseur = (o, k, nom, min, max, pas, unite, v) => {
  const m = Math.max(max, v), tape = S.tape[o]?.[k] !== undefined, mien = !tape && miennes(o)[k] !== undefined, cache = mien && E.reglages.discret && unite === "€", exemple = !tape && !mien && PERSO.includes(k), lim = S.limite?.o === o && S.limite.k === k ? S.limite.texte : "";
  return `<div class="curseur" data-k="${o}-${k}"><div><span>${nom}${exemple ? `<small class="etiq">exemple</small>` : mien ? `<small class="etiq moi">${k === "revenus" ? "tes revenus du mois" : "tes chiffres"}</small>` : ""}</span><span class="euro petit"><input inputmode="decimal" value="${cache ? "" : affiche(v)}"${cache ? ' placeholder="•••"' : ""} aria-label="${h(nom)}"${data({ i: "sim", c: "sim-fin", o, k, min, max, u: unite })}><b>${unite}</b></span></div>${cache ? "" : `<input type="range" min="${min}" max="${m}" step="${pas}" value="${v}" style="--p:${((v - min) / (m - min || 1)) * 100}%" aria-label="${h(nom)}, curseur"${data({ i: "sim-c", o, k })}>`}${lim ? `<small class="limite" role="status">${lim}</small>` : ""}</div>`;
};
const chiffre = (nom, v, cl = "") => `<div class="${cl}"><small>${nom}</small><b>${v}</b></div>`;
const hypo = `<p class="mention">${ico("info", 16)}<span>Rendement supposé constant, avant impôt. En vrai, ça monte et ça descend. Une simulation, pas une promesse.</span></p>`;

export function simuler() {
  const o = nav.p.o;
  if (!o) return `<section class="page-simuler"><div class="bande">${parle("Joue avec les curseurs. Rien de ce que tu fais ici ne change tes vrais chiffres.")}</div>
  <div class="grille-outils">${OUTILS.map((x) => `<button class="outil" data-a="aller" data-v="simuler" data-o="${x.id}">${pastille(x.icone, x.t, 50)}<b>${x.nom}</b><small>${x.phrase}</small></button>`).join("")}</div>${objectifs()}</section>`;
  const x = OUTILS.find((y) => y.id === o);
  return `<section class="page-outil" data-k="sim-${o}"><nav class="bande puces glisse" aria-label="Simulateurs">${OUTILS.map((y) => `<button class="puce ${y.id === o ? "on" : ""}" data-a="sim-outil" data-v="${y.id}"${y.id === o ? ' aria-current="true"' : ""}>${y.nom}</button>`).join("")}</nav><h1>${x.nom}</h1>${VUES[o]()}</section>`;
}

const VUES = {
  projection() {
    const v = valeurs("projection"), r = projection(v), sans = projection({ ...v, frais: 0 });
    return `<div class="carte-net sim"><small>Dans ${pluriel(v.annees, "an")}, environ</small><b class="tres-gros" data-n="${Math.round(r.final) * 100}" data-rond></b><div class="trio">${chiffre("Versé", euros(r.verse))}${chiffre("Gagné", euros(r.gain, { signe: true }))}${chiffre("Mangé par les frais", euros(sans.final - r.final))}</div></div>
    <div class="carte">${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: r.points.map((p) => ({ x: p.an, y: p.valeur })) }, { nom: "Versé", serie: 2, valeurs: r.points.map((p) => ({ x: p.an, y: p.verse })) }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.") })}</div>
    <div class="carte curseurs">${curseur("projection", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("projection", "versement", "Je verse par mois", 0, 2000, 10, "€", v.versement)}${curseur("projection", "annees", "Pendant", 1, 40, 1, "ans", v.annees)}${curseur("projection", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}${curseur("projection", "frais", "Frais par an", 0, 3, 0.05, "%", v.frais)}</div>${hypo}`;
  },
  objectif() {
    const v = valeurs("objectif"), r = objectif(v), n = r.mois, d = n === null ? null : new Date(new Date().getFullYear(), new Date().getMonth() + n, 1);
    const pts = Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: capitaliser(v.capital, v.versement, v.taux, a * 12) }));
    return `<div class="carte-net sim"><small>Pour avoir ${euros(v.cible)} dans ${pluriel(v.annees, "an")}</small><b class="tres-gros" data-n="${Math.ceil(r.necessaire) * 100}" data-rond></b><span>par mois</span><p>${r.necessaire <= v.versement ? `Avec ${euros(v.versement)} par mois, tu y es${d ? ` dès <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : ""}.` : `Avec ${euros(v.versement)} par mois, tu y arrives ${d ? `en <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : "dans plus de 60 ans"}. Il te manque ${euros(r.necessaire - v.versement)} par mois pour tenir ta date.`}</p></div>
    <div class="carte">${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: pts }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj."), repere: { y: v.cible, nom: `Objectif ${euros(v.cible)}` } })}</div>
    <div class="carte curseurs">${curseur("objectif", "cible", "Mon objectif", 1000, 500000, 1000, "€", v.cible)}${curseur("objectif", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("objectif", "versement", "Je peux verser par mois", 0, 2000, 10, "€", v.versement)}${curseur("objectif", "annees", "Dans", 1, 40, 1, "ans", v.annees)}${curseur("objectif", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}</div>${hypo}`;
  },
  revenu() {
    const v = valeurs("revenu"), r = revenu(v), a = r.vide && Math.floor(r.vide / 12);
    return `<div class="carte-net sim"><small>Tu pourrais te verser</small><b class="tres-gros" data-n="${Math.round(r.parMois) * 100}" data-rond></b><span>par mois, avant impôt, dans ${pluriel(v.annees, "an")}</span><p>${v.inflation ? `Avec des prix qui montent de ${pct(v.inflation)} par an, ça revient à <b>${euros(r.aujourdhui)}</b> d’aujourd’hui.` : ""}</p><div class="trio">${chiffre("Capital atteint", euros(r.depart))}${chiffre("Il tient", r.vide ? pluriel(a, "an") : "60 ans et plus")}${chiffre("Retrait par an", pct(v.retrait))}</div></div>
    <div class="carte">${courbe([{ nom: "Capital restant", serie: 1, aire: true, valeurs: r.points.filter((p) => p.an <= 40).map((p) => ({ x: p.an, y: p.valeur })) }], { x: (n) => (n ? `${n} an${n > 1 ? "s" : ""}` : "Début") })}</div>${r.vide ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Le capital s’épuise au bout de ${pluriel(a, "an")}</b><p>Baisse le retrait ou attends un peu plus longtemps.</p></div></div>` : ""}
    <div class="carte curseurs">${curseur("revenu", "capital", "J’ai déjà", 0, 200000, 1000, "€", v.capital)}${curseur("revenu", "versement", "Je verse par mois", 0, 2000, 10, "€", v.versement)}${curseur("revenu", "annees", "Je commence dans", 0, 40, 1, "ans", v.annees)}${curseur("revenu", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}${curseur("revenu", "retrait", "Je retire par an", 1, 10, 0.1, "%", v.retrait)}${curseur("revenu", "inflation", "Hausse des prix", 0, 6, 0.1, "%", v.inflation)}</div>${hypo}`;
  },
  credit() {
    const v = valeurs("credit"), r = credit(v), max = FISCAL.tauxEffort?.valeur.part ?? 35, { credits, loyers, inconnus } = creditsConnus(E.actifs, M()?.charges || []), comptes = credits.filter((c) => !S.sans[c.id]), loyer = S.loyer ? somme(loyers, (l) => l.montant) : 0;
    const deja = (somme(comptes, (c) => c.montant) + loyer) / 100 + v.autres, e = effort({ mensualite: r.mensualite, revenus: v.revenus, credits: deja, max });
    const phrase = e && (e.ton === "ok" ? `C’est dans le repère des banques : ${max} % au plus, tous crédits compris.` : `${e.ton === "alerte" ? "C’est un peu au-dessus" : "C’est bien au-dessus"} du repère des banques : ${max} % au plus, tous crédits compris. ${e.ton === "alerte" ? "Emprunter moins, ou plus longtemps, fait baisser ce taux." : "À ce niveau, un accord devient difficile."}`);
    return `<div class="carte-net sim"><small>Mensualité, assurance comprise</small><b class="tres-gros" data-n="${Math.round(r.mensualite * 100)}"></b><div class="trio">${chiffre("Intérêts", euros(r.interets))}${chiffre("Assurance", euros(r.assurance))}${chiffre("Remboursé au total", euros(r.total))}</div></div>
    ${e ? `<div class="carte constat ${e.ton === "rouge" ? "conseil-rouge" : e.ton}">${ico(e.ton === "ok" ? "circle-check" : "triangle-alert", 22)}<div><b>${pct(e.total)} de tes revenus${deja ? ", avec tes crédits actuels" : ""}</b><p>${phrase}</p>${deja ? `<p>Ce crédit seul : ${pct(e.seul)}. Tes crédits actuels : ${eur(Math.round(deja * 100))} par mois.</p>` : ""}<p>${e.reste < 0 ? "Il ne te resterait rien pour vivre." : `Reste à vivre : <b>${euros(e.reste)}</b> par mois, avant toutes tes autres dépenses.`}</p></div></div>` : `<p class="aide">${ico("info", 16)} Écris tes revenus par mois, plus bas, pour voir ton taux d’effort.</p>`}
    ${credits.length || loyers.length ? `<div class="titre-bloc"><h2>Ce que tu paies déjà</h2></div><div class="carte">${credits.map((c) => inter("sim-credit", !S.sans[c.id], h(c.nom), { d: { v: c.id }, aide: `${eur(c.montant)} par mois${S.sans[c.id] ? ", pas compté" : ""}` })).join("")}${loyers.length ? inter("sim-loyer", S.loyer, "Compter aussi mon loyer", { aide: `${eur(somme(loyers, (l) => l.montant))} par mois. Oui si tu restes locataire, non si ce crédit le remplace.` }) : ""}</div>` : ""}
    ${inconnus.length ? `<p class="aide alerte">${ico("triangle-alert", 16)} Sans mensualité, je ne peux pas compter : ${h(inconnus.join(", "))}. Ajoute-la dans ton patrimoine, ou écris-la ci-dessous.</p>` : ""}
    <div class="carte curseurs">${curseur("credit", "montant", "J’emprunte", 5000, 600000, 5000, "€", v.montant)}${curseur("credit", "annees", "Sur", 1, 25, 1, "ans", v.annees)}${curseur("credit", "taux", "Taux du crédit", 0, 8, 0.05, "%", v.taux)}${curseur("credit", "assurance", "Assurance", 0, 1, 0.01, "%", v.assurance)}${curseur("credit", "revenus", "Mes revenus par mois", 0, 10000, 50, "€", v.revenus)}${curseur("credit", "autres", credits.length ? "Un autre crédit, par mois" : "Mes crédits actuels, par mois", 0, 3000, 10, "€", v.autres)}</div>
    <div class="carte">${empile([{ nom: "Capital emprunté", valeur: v.montant * 100, serie: 1 }, { nom: "Intérêts", valeur: r.interets * 100, serie: 2 }, { nom: "Assurance", valeur: r.assurance * 100, serie: 3 }])}</div><p class="mention">${ico("info", 16)}<span>Assurance calculée sur le capital emprunté. Hors frais de dossier et de garantie : demande toujours le TAEG.</span></p>`;
  },
  inflation() {
    const v = valeurs("inflation"), r = inflation(v), pts = Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: v.montant / (1 + v.taux / 100) ** a }));
    return `<div class="carte-net sim"><small>Tes ${euros(v.montant)} qui dorment vaudront</small><b class="tres-gros" data-n="${Math.round(r.reste) * 100}" data-rond></b><span>d’aujourd’hui, dans ${pluriel(v.annees, "an")}</span><p>Pour garder le même pouvoir d’achat, il t’en faudrait <b>${euros(r.faut)}</b>.</p></div>
    <div class="carte">${courbe([{ nom: "Pouvoir d’achat", serie: 2, aire: true, valeurs: pts }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.") })}</div>
    <div class="carte curseurs">${curseur("inflation", "montant", "Argent qui dort", 100, 100000, 100, "€", v.montant)}${curseur("inflation", "annees", "Pendant", 1, 40, 1, "ans", v.annees)}${curseur("inflation", "taux", "Hausse des prix par an", 0, 8, 0.1, "%", v.taux)}</div>${FISCAL.inflation ? `<p class="aide">${ico("info", 16)} ${h(FISCAL.inflation.note)} Dernier chiffre : ${pct(FISCAL.inflation.valeur)}.</p>` : ""}`;
  },
  equilibre() {
    const s = synthese(E.actifs), dernier = M()?.plan?.valide ? M() : Object.values(E.mois).filter((m) => m.plan?.valide).sort((x, y) => (x.cle < y.cle ? 1 : -1))[0], p = dernier && ciblesDuPlan(dernier.plan);
    if (!p || !s.financier) return `<div class="etat-vide petit">${pepite({ t: 110, humeur: "pense" })}<p class="doux">${p ? "Ajoute d’abord quelques lignes à ton patrimoine." : "Compose et valide d’abord ton plan de versements : ses parts serviront de repère."}</p>${p ? bouton("Ajouter une ligne", "actif-ajouter", { icone: "plus" }) : bouton("Composer mon plan", "vers-plan", { icone: "arrow-right" })}</div>`;
    const cibles = p.cibles, val = {}, exclus = {}, v = valeurs("equilibre").versement;
    for (const l of s.lignes) { if (l.c.dette || !l.valeur) continue; const dispo = COMPTES.has(l.c.id), k = !dispo && pocheDe(l.a.classe, l.a.nom); if (k) val[k] = (val[k] || 0) + l.valeur / 100; else { const x = dispo ? "comptes" : l.c.id === "residence" ? "residence" : l.c.groupe === "immobilier" ? "immobilier" : l.c.groupe === "assurance" ? "contrats" : l.c.financier ? "autres" : "objets"; exclus[x] = (exclus[x] || 0) + l.valeur; } }
    const cles = [...new Set([...Object.keys(cibles), ...Object.keys(val)])], L = equilibrer(cles.map((k) => ({ k, nom: POCHES[k].nom, valeur: val[k] || 0, cible: cibles[k] || 0 })), v).sort((a, b) => b.cible - a.cible), T = somme(L, (x) => x.valeur);
    const ici = partsTexte(L.map((x) => x.valeur)), vise = partsTexte(L.map((x) => x.cible)), A = L.filter((x) => x.ajout > 0), plus = Object.fromEntries((A.length && v >= 1 ? partager(Math.round(v) * 100, A.map((x) => ({ id: x.k, poids: x.ajout }))) : []).map((x) => [x.id, x.montant]));
    return `${parle("Je compare ce que tu as aux parts de <b>ton plan validé</b>. Voici où irait ton prochain versement pour t’en rapprocher, sans rien vendre.")}
    <div class="carte curseurs">${curseur("equilibre", "versement", "Mon prochain versement", 10, 2000, 10, "€", v)}</div>
    <div class="carte liste">${L.map((x, i) => `<div class="equi"><i class="point s${SERIE[x.k]}"></i><span><b>${x.nom}</b><small>${T ? h(ici[i]) : "0 %"} aujourd’hui, ${h(vise[i])} visés</small><span class="barre double"><i class="s${SERIE[x.k]}" style="width:${T ? Math.min(100, (x.valeur / T) * 100) : 0}%"></i><u style="left:${Math.min(99, x.cible)}%"></u></span></span><em class="${plus[x.k] ? "plus" : ""}">${plus[x.k] ? `+${eur(plus[x.k])}` : "–"}</em></div>`).join("")}</div>
    ${Object.keys(exclus).length ? `<div class="titre-bloc"><h2>Pas compté ici</h2></div><div class="carte liste">${Object.entries(HORS).filter(([k]) => exclus[k]).map(([k, [nom, raison]]) => `<div class="ligne-info"><span><b>${nom}</b><small>${raison}</small></span><b>${eur(exclus[k], { rond: true })}</b></div>`).join("")}</div>` : ""}${p.hors ? `<p class="aide">${ico("info", 16)} ${eur(p.hors, { rond: true })} de ton plan vont sur des supports que je ne sais pas classer (PER, crowdfunding, remboursement) : ils ne comptent pas dans les parts visées.</p>` : ""}<p class="mention">${ico("info", 16)}<span>Calcul mécanique vers ton plan. Ce n’est pas un conseil d’achat ou de vente.</span></p>`;
  },
};
// Ce qui reste hors du rééquilibrage, et pourquoi.
const COMPTES = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]);
const HORS = { comptes: ["Comptes et espèces", "C’est l’argent de tous les jours, ou celui qui attend : aucun de tes supports ne le vise."], residence: ["Résidence principale", "Tu y habites : elle ne se renforce pas avec un versement."], immobilier: ["Immobilier en direct", "Il ne s’achète pas par petits versements."], contrats: ["Contrats entiers", "Je ne sais pas comment ils sont répartis à l’intérieur."], autres: ["Autres placements", "Je ne sais pas les ranger dans une des familles de ton plan."], objets: ["Véhicules et objets", "Ce sont des biens, pas des placements."] };

// --- projets -------------------------------------------------------------------------
const F = {};
const ICO = ["plane", "house", "car", "graduation-cap", "baby", "heart", "gift", "laptop", "sailboat", "umbrella"];
function objectifs() {
  return `<div class="titre-bloc"><h2>Mes projets</h2><span>${E.objectifs.length || ""}</span></div>${E.objectifs.map((o) => { const p = o.cible ? (o.deja / o.cible) * 100 : 0; return `<button class="carte projet ${p >= 100 ? "ok" : ""}" data-k="${o.id}" data-a="projet" data-v="${o.id}">${pastille(o.icone, p >= 100 ? 3 : 4, 46)}<span><b>${h(o.nom)}</b>${barre(p, { cl: "vert" })}<small>${eur(o.deja, { rond: true })} sur ${eur(o.cible, { rond: true })}${p >= 100 ? " · c’est gagné" : ""}</small></span></button>`; }).join("")}${bouton("Ajouter un projet", "projet-neuf", { cl: "creux", icone: "plus" })}`;
}
const projetFeuille = () => feuille(F.neuf ? "Nouveau projet" : "Mon projet", `${champ("Nom du projet", texte("pr-nom", F.o.nom, { ph: "Voyage, voiture, études…", max: 40, focus: F.neuf }))}<div class="choix-ico">${ICO.map((i) => `<button class="${F.o.icone === i ? "on" : ""}" data-a="pr-ico" data-v="${i}" aria-label="${nomIcone(i)}">${ico(i, 22)}</button>`).join("")}</div>${champ("Il me faut", montant("pr-cible", F.o.cible))}${champ("J’ai déjà mis de côté", montant("pr-deja", F.o.deja))}`, { pied: bouton(F.neuf ? "Ajouter" : "Enregistrer", "pr-ok") + (F.neuf ? "" : bouton("Supprimer", "pr-suppr", { cl: "creux rouge", icone: "trash-2" })) });

const taper = (o, k, v) => { S.tape[o] = { ...S.tape[o], [k]: v }; };
const retenir = (d, x) => borner(d.u === "ans" ? Math.round(x) : x, { min: +d.min, max: d.u === "€" ? 1e8 : d.u === "ans" ? +d.max : 30, unite: d.u });
agir({
  // Les pastilles du haut passent d'un simulateur à l'autre sans repasser par la liste.
  "sim-outil": (d) => { if (nav.p.o === d.v) return; nav.p = { o: d.v }; rendre(); document.scrollingElement?.scrollTo({ top: 0 }); },
  "sim-c": (d, el) => { S.limite = null; taper(d.o, d.k, +el.value); rendre(); },
  sim: (d, el) => { const x = nombre(el.value); if (x === null || Number.isNaN(x)) return; const r = retenir(d, x); S.limite = r.limite ? { o: d.o, k: d.k, texte: r.limite } : null; taper(d.o, d.k, r.v); rendre(); },
  "sim-fin": (d, el) => { const x = nombre(el.value); if (x === null && S.tape[d.o]) delete S.tape[d.o][d.k]; const v = valeurs(d.o)[d.k]; el.value = E.reglages.discret && d.u === "€" && S.tape[d.o]?.[d.k] === undefined && miennes(d.o)[d.k] !== undefined ? "" : affiche(v); rendre(); }, // le champ montre toujours la valeur vraiment calculée
  "sim-credit": (d) => { S.sans[d.v] = !S.sans[d.v]; vibrer(6); rendre(); }, "sim-loyer": () => { S.loyer = !S.loyer; vibrer(6); rendre(); },
  "projet-neuf": () => { F.neuf = true; F.o = { id: id(), nom: "", icone: "plane", cible: null, deja: 0 }; ouvrir("projet", projetFeuille); },
  projet: (d) => { F.neuf = false; F.o = { ...E.objectifs.find((o) => o.id === d.v) }; ouvrir("projet", projetFeuille); },
  "pr-nom": (d, el) => { F.o.nom = el.value; }, "pr-ico": (d) => { F.o.icone = d.v; rendre(); },
  "pr-cible": (d, el) => { const v = lire(el.value); if (!Number.isNaN(v)) F.o.cible = v; }, "pr-deja": (d, el) => { const v = lire(el.value); if (!Number.isNaN(v)) F.o.deja = v || 0; },
  "pr-ok": (d, el) => { if (F.o.cible < 0 || F.o.deja < 0) { secouer(el); return dire("Un montant négatif ne se note pas ici.", { ton: "non" }); } if (!F.o.nom.trim() || !F.o.cible) { secouer(el); return dire("Il manque le nom ou le montant.", { ton: "non" }); } maj(() => { const i = E.objectifs.findIndex((o) => o.id === F.o.id); if (i < 0) E.objectifs.push(F.o); else E.objectifs[i] = F.o; }); fermer("projet"); vibrer(); },
  "pr-suppr": () => { const r = photo(); maj(() => { E.objectifs = E.objectifs.filter((o) => o.id !== F.o.id); }); fermer("projet"); dire("Projet supprimé", { annuler: r }); },
});
