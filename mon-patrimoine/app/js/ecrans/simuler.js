import { E, M, B, maj, photo, id, auChangement } from "../etat.js";
import { synthese } from "../calculs/patrimoine.js";
import { somme } from "../calculs/budget.js";
import { projection, objectif, revenu, credit, inflation, equilibrer, capitaliser } from "../calculs/simulations.js";
import { TYPES, POCHES } from "../calculs/repartition.js";
import { FISCAL } from "../contenu/taux.js";
import { h, ico, eur, euros, pct, agir, bouton, rendre, nav, lire, nombre, pastille, texte, champ, ouvrir, fermer, feuille, montant, dire, secouer, barre, vibrer, pluriel, data } from "../ui.js";
import { parle, pepite } from "../pepite.js";
import { courbe, empile } from "./graphes.js";
import { SERIE } from "./plan.js";

const OUTILS = [
  { id: "projection", nom: "Et si je continue ?", phrase: "Ton capital dans 10, 20 ou 30 ans", icone: "trending-up", t: 1 },
  { id: "objectif", nom: "Atteindre un objectif", phrase: "Combien mettre par mois, et jusqu’à quand", icone: "target", t: 3 },
  { id: "revenu", nom: "Vivre de mon capital", phrase: "Un revenu mensuel, et combien de temps il tient", icone: "palmtree", t: 4 },
  { id: "credit", nom: "Mon crédit immobilier", phrase: "Mensualité, coût total et taux d’effort", icone: "house", t: 6 },
  { id: "equilibre", nom: "Rééquilibrer", phrase: "Où mettre le prochain versement, sans rien vendre", icone: "scale", t: 7 },
  { id: "inflation", nom: "L’effet des prix", phrase: "Ce que vaudra ton argent s’il dort", icone: "flame", t: 2 },
];
const V = {
  projection: null, objectif: { cible: 50000, capital: 5000, versement: 200, annees: 15, taux: 5 }, revenu: { capital: 20000, versement: 300, annees: 25, taux: 5, retrait: 4, inflation: 2 },
  credit: { montant: 200000, annees: 20, taux: 3.5, assurance: 0.3 }, inflation: { montant: 10000, annees: 15, taux: 2 }, equilibre: { versement: 200 },
};
const neufs = JSON.stringify(V); auChangement(() => Object.assign(V, JSON.parse(neufs))); // aucun chiffre ne passe de la démo aux vraies données
const depart = () => { const s = synthese(E.actifs), b = M() ? B() : { epargne: 0 }; return { capital: Math.round(s.financier / 100), versement: Math.round((b.epargne || 10000) / 100), annees: 20, taux: 5, frais: 0.5 }; };

const curseur = (o, k, nom, min, max, pas, unite, v) => {
  const m = Math.max(max, v), aff = Number.isInteger(v) ? v.toLocaleString("fr-FR") : v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return `<div class="curseur"><div><span>${nom}</span><span class="euro petit"><input inputmode="decimal" value="${aff}" aria-label="${h(nom)}"${data({ i: "sim", o, k, min, max })}><b>${unite}</b></span></div><input type="range" min="${min}" max="${m}" step="${pas}" value="${v}" style="--p:${((v - min) / (m - min || 1)) * 100}%" aria-label="${h(nom)}, curseur"${data({ i: "sim-c", o, k })}></div>`;
};
const chiffre = (nom, v, cl = "") => `<div class="${cl}"><small>${nom}</small><b>${v}</b></div>`;
const hypo = `<p class="mention">${ico("info", 16)}<span>Rendement supposé constant, avant impôt. En vrai, ça monte et ça descend. Une simulation, pas une promesse.</span></p>`;

export function simuler() {
  const o = nav.p.o;
  if (!o) return `<section class="page-simuler"><h1>Simuler</h1>${parle("Joue avec les curseurs. Rien de ce que tu fais ici ne change tes vrais chiffres.")}
  <div class="grille-outils">${OUTILS.map((x) => `<button class="outil" data-a="aller" data-v="simuler" data-o="${x.id}">${pastille(x.icone, x.t, 50)}<b>${x.nom}</b><small>${x.phrase}</small></button>`).join("")}</div>${objectifs()}</section>`;
  const x = OUTILS.find((y) => y.id === o);
  return `<section class="page-outil" data-k="sim-${o}"><h1>${x.nom}</h1>${VUES[o]()}</section>`;
}

const VUES = {
  projection() {
    const v = (V.projection ??= depart()), r = projection(v), sans = projection({ ...v, frais: 0 });
    return `<div class="carte-net sim"><small>Dans ${pluriel(v.annees, "an")}, environ</small><b class="tres-gros" data-n="${Math.round(r.final) * 100}" data-rond></b><div class="trio">${chiffre("Versé", euros(r.verse))}${chiffre("Gagné", euros(r.gain, { signe: true }))}${chiffre("Mangé par les frais", euros(sans.final - r.final))}</div></div>
    <div class="carte">${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: r.points.map((p) => ({ x: p.an, y: p.valeur })) }, { nom: "Versé", serie: 2, valeurs: r.points.map((p) => ({ x: p.an, y: p.verse })) }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.") })}</div>
    <div class="carte curseurs">${curseur("projection", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("projection", "versement", "Je verse par mois", 0, 2000, 10, "€", v.versement)}${curseur("projection", "annees", "Pendant", 1, 40, 1, "ans", v.annees)}${curseur("projection", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}${curseur("projection", "frais", "Frais par an", 0, 3, 0.05, "%", v.frais)}</div>${hypo}`;
  },
  objectif() {
    const v = V.objectif, r = objectif(v), n = r.mois, d = n === null ? null : new Date(new Date().getFullYear(), new Date().getMonth() + n, 1);
    const pts = Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: capitaliser(v.capital, v.versement, v.taux, a * 12) }));
    return `<div class="carte-net sim"><small>Pour avoir ${euros(v.cible)} dans ${pluriel(v.annees, "an")}</small><b class="tres-gros" data-n="${Math.ceil(r.necessaire) * 100}" data-rond></b><span>par mois</span><p>${r.necessaire <= v.versement ? `Avec ${euros(v.versement)} par mois, tu y es${d ? ` dès <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : ""}.` : `Avec ${euros(v.versement)} par mois, tu y arrives ${d ? `en <b>${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>` : "dans plus de 60 ans"}. Il te manque ${euros(r.necessaire - v.versement)} par mois pour tenir ta date.`}</p></div>
    <div class="carte">${courbe([{ nom: "Capital", serie: 1, aire: true, valeurs: pts }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj."), repere: { y: v.cible, nom: `Objectif ${euros(v.cible, { clair: true })}` } })}</div>
    <div class="carte curseurs">${curseur("objectif", "cible", "Mon objectif", 1000, 500000, 1000, "€", v.cible)}${curseur("objectif", "capital", "J’ai déjà", 0, 100000, 500, "€", v.capital)}${curseur("objectif", "versement", "Je peux verser par mois", 0, 2000, 10, "€", v.versement)}${curseur("objectif", "annees", "Dans", 1, 40, 1, "ans", v.annees)}${curseur("objectif", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}</div>${hypo}`;
  },
  revenu() {
    const v = V.revenu, r = revenu(v), a = r.vide && Math.floor(r.vide / 12);
    return `<div class="carte-net sim"><small>Tu pourrais te verser</small><b class="tres-gros" data-n="${Math.round(r.parMois) * 100}" data-rond></b><span>par mois, avant impôt, dans ${pluriel(v.annees, "an")}</span><p>${v.inflation ? `Avec des prix qui montent de ${pct(v.inflation)} par an, ça revient à <b>${euros(r.aujourdhui)}</b> d’aujourd’hui.` : ""}</p><div class="trio">${chiffre("Capital atteint", euros(r.depart))}${chiffre("Il tient", r.vide ? pluriel(a, "an") : "60 ans et plus")}${chiffre("Retrait par an", pct(v.retrait))}</div></div>
    <div class="carte">${courbe([{ nom: "Capital restant", serie: 1, aire: true, valeurs: r.points.filter((p) => p.an <= 40).map((p) => ({ x: p.an, y: p.valeur })) }], { x: (n) => (n ? `${n} an${n > 1 ? "s" : ""}` : "Début") })}</div>${r.vide ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Le capital s’épuise au bout de ${pluriel(a, "an")}</b><p>Baisse le retrait ou attends un peu plus longtemps.</p></div></div>` : ""}
    <div class="carte curseurs">${curseur("revenu", "capital", "J’ai déjà", 0, 200000, 1000, "€", v.capital)}${curseur("revenu", "versement", "Je verse par mois", 0, 2000, 10, "€", v.versement)}${curseur("revenu", "annees", "Je commence dans", 0, 40, 1, "ans", v.annees)}${curseur("revenu", "taux", "Rendement par an", 0, 10, 0.1, "%", v.taux)}${curseur("revenu", "retrait", "Je retire par an", 1, 10, 0.1, "%", v.retrait)}${curseur("revenu", "inflation", "Hausse des prix", 0, 6, 0.1, "%", v.inflation)}</div>${hypo}`;
  },
  credit() {
    const v = V.credit, r = credit(v), rev = M() ? somme(M().revenus, (x) => x.montant) / 100 : 0, effort = rev ? (r.mensualite / rev) * 100 : null, max = FISCAL.tauxEffort?.valeur.part ?? 35;
    return `<div class="carte-net sim"><small>Mensualité, assurance comprise</small><b class="tres-gros" data-n="${Math.round(r.mensualite * 100)}"></b><div class="trio">${chiffre("Intérêts", euros(r.interets))}${chiffre("Assurance", euros(r.assurance))}${chiffre("Remboursé au total", euros(r.total))}</div></div>
    ${effort !== null ? `<div class="carte constat ${effort > max ? "alerte" : "ok"}">${ico(effort > max ? "triangle-alert" : "circle-check", 22)}<div><b>${pct(effort, { d: 0 })} de tes revenus du mois</b><p>Le repère des banques est de ${max} % au plus, tous crédits compris.</p></div></div>` : ""}
    <div class="carte">${empile([{ nom: "Capital emprunté", valeur: v.montant * 100, serie: 1 }, { nom: "Intérêts", valeur: r.interets * 100, serie: 2 }, { nom: "Assurance", valeur: r.assurance * 100, serie: 3 }])}</div>
    <div class="carte curseurs">${curseur("credit", "montant", "J’emprunte", 5000, 600000, 5000, "€", v.montant)}${curseur("credit", "annees", "Sur", 1, 25, 1, "ans", v.annees)}${curseur("credit", "taux", "Taux du crédit", 0, 8, 0.05, "%", v.taux)}${curseur("credit", "assurance", "Assurance", 0, 1, 0.01, "%", v.assurance)}</div><p class="mention">${ico("info", 16)}<span>Assurance calculée sur le capital emprunté. Hors frais de dossier et de garantie : demande toujours le TAEG.</span></p>`;
  },
  inflation() {
    const v = V.inflation, r = inflation(v), pts = Array.from({ length: v.annees + 1 }, (_, a) => ({ x: a, y: v.montant / (1 + v.taux / 100) ** a }));
    return `<div class="carte-net sim"><small>Tes ${euros(v.montant)} qui dorment vaudront</small><b class="tres-gros" data-n="${Math.round(r.reste) * 100}" data-rond></b><span>d’aujourd’hui, dans ${pluriel(v.annees, "an")}</span><p>Pour garder le même pouvoir d’achat, il t’en faudrait <b>${euros(r.faut)}</b>.</p></div>
    <div class="carte">${courbe([{ nom: "Pouvoir d’achat", serie: 2, aire: true, valeurs: pts }], { x: (a) => (a ? `${a} an${a > 1 ? "s" : ""}` : "Auj.") })}</div>
    <div class="carte curseurs">${curseur("inflation", "montant", "Argent qui dort", 100, 100000, 100, "€", v.montant)}${curseur("inflation", "annees", "Pendant", 1, 40, 1, "ans", v.annees)}${curseur("inflation", "taux", "Hausse des prix par an", 0, 8, 0.1, "%", v.taux)}</div>${FISCAL.inflation ? `<p class="aide">${ico("info", 16)} ${h(FISCAL.inflation.note)} Dernier chiffre : ${pct(FISCAL.inflation.valeur)}.</p>` : ""}`;
  },
  equilibre() {
    const n = E.profil?.niveau, s = synthese(E.actifs);
    if (!n || !s.financier) return `<div class="etat-vide petit">${pepite({ t: 110, humeur: "pense" })}<p class="doux">${n ? "Ajoute d’abord quelques lignes à ton patrimoine." : "Trouve d’abord ton profil, je saurai vers quoi viser."}</p>${n ? bouton("Ajouter une ligne", "actif-ajouter", { icone: "plus" }) : bouton("Faire le questionnaire", "vers-profil", { icone: "arrow-right" })}</div>`;
    const de = (l) => (l.c.groupe === "disponible" ? "livret" : l.c.id === "fonds-euros" || l.c.id === "pel" ? "euros" : l.c.id === "obligations" || l.c.id === "monetaire" ? "oblig" : l.c.id === "scpi" ? "scpi" : l.c.groupe === "metaux" ? "or" : l.c.groupe === "crypto" ? "crypto" : l.c.groupe === "bourse" ? (/emergent|émergent|emerging/i.test(l.a.nom) ? "emergents" : "monde") : null);
    const val = {}; let hors = 0; for (const l of s.lignes) { if (l.c.dette || !l.c.financier) continue; const k = de(l); if (k) val[k] = (val[k] || 0) + l.valeur / 100; else hors += l.valeur; }
    const cles = [...new Set([...Object.keys(TYPES[n]), ...Object.keys(val)])], T = Object.values(val).reduce((t, x) => t + x, 0) || 1;
    const P = equilibrer(cles.map((k) => ({ k, nom: POCHES[k].nom, valeur: val[k] || 0, cible: TYPES[n][k] || 0 })), V.equilibre.versement).sort((a, b) => b.cible - a.cible);
    return `${parle("Je compare ce que tu as à la répartition type de ton profil. Ton prochain versement va là où il manque le plus.")}<div class="carte curseurs">${curseur("equilibre", "versement", "Mon prochain versement", 10, 2000, 10, "€", V.equilibre.versement)}</div>
    <div class="carte liste">${P.map((p) => `<div class="equi"><i class="point s${SERIE[p.k]}"></i><span><b>${p.nom}</b><small>${pct((p.valeur / T) * 100, { d: 0 })} aujourd’hui, ${pct(p.cible, { d: 0 })} visés</small><span class="barre double"><i class="s${SERIE[p.k]}" style="width:${Math.min(100, (p.valeur / T) * 100)}%"></i><u style="left:${Math.min(99, p.cible)}%"></u></span></span><em class="${p.ajout >= 1 ? "plus" : ""}">${p.ajout >= 1 ? `+${euros(p.ajout)}` : "–"}</em></div>`).join("")}</div>${hors ? `<p class="aide">${ico("info", 16)} ${eur(hors, { rond: true })} de lignes non classées (contrats entiers, PER, entreprises) ne sont pas comptées ici.</p>` : ""}<p class="mention">${ico("info", 16)}<span>Calcul mécanique vers une répartition type. Ce n’est pas un conseil d’achat ou de vente.</span></p>`;
  },
};

// --- projets -------------------------------------------------------------------------
const F = {};
const ICO = ["plane", "house", "car", "graduation-cap", "baby", "heart", "gift", "laptop", "sailboat", "umbrella"];
function objectifs() {
  return `<div class="titre-bloc"><h2>Mes projets</h2><span>${E.objectifs.length || ""}</span></div>${E.objectifs.map((o) => { const p = o.cible ? (o.deja / o.cible) * 100 : 0; return `<button class="carte projet ${p >= 100 ? "ok" : ""}" data-k="${o.id}" data-a="projet" data-v="${o.id}">${pastille(o.icone, p >= 100 ? 3 : 4, 46)}<span><b>${h(o.nom)}</b>${barre(p, { cl: "vert" })}<small>${eur(o.deja, { rond: true })} sur ${eur(o.cible, { rond: true })}${p >= 100 ? " · c’est gagné" : ""}</small></span></button>`; }).join("")}${bouton("Ajouter un projet", "projet-neuf", { cl: "creux", icone: "plus" })}`;
}
const projetFeuille = () => feuille(F.neuf ? "Nouveau projet" : "Mon projet", `${champ("Nom du projet", texte("pr-nom", F.o.nom, { ph: "Voyage, voiture, études…", max: 40, focus: F.neuf }))}<div class="choix-ico">${ICO.map((i) => `<button class="${F.o.icone === i ? "on" : ""}" data-a="pr-ico" data-v="${i}" aria-label="Icône ${i}">${ico(i, 22)}</button>`).join("")}</div>${champ("Il me faut", montant("pr-cible", F.o.cible))}${champ("J’ai déjà mis de côté", montant("pr-deja", F.o.deja))}`, { pied: bouton(F.neuf ? "Ajouter" : "Enregistrer", "pr-ok") + (F.neuf ? "" : bouton("Supprimer", "pr-suppr", { cl: "creux rouge", icone: "trash-2" })) });

agir({
  "sim-c": (d, el) => { V[d.o][d.k] = +el.value; rendre(); },
  sim: (d, el) => { const v = nombre(el.value); if (v === null || Number.isNaN(v)) return; V[d.o][d.k] = Math.max(+d.min, Math.min(d.k === "annees" ? +d.max : /taux|frais|retrait|inflation|assurance/.test(d.k) ? 30 : 1e8, d.k === "annees" ? Math.round(v) : v)); rendre(); },
  "projet-neuf": () => { F.neuf = true; F.o = { id: id(), nom: "", icone: "plane", cible: null, deja: 0 }; ouvrir("projet", projetFeuille); },
  projet: (d) => { F.neuf = false; F.o = { ...E.objectifs.find((o) => o.id === d.v) }; ouvrir("projet", projetFeuille); },
  "pr-nom": (d, el) => { F.o.nom = el.value; }, "pr-ico": (d) => { F.o.icone = d.v; rendre(); },
  "pr-cible": (d, el) => { const v = lire(el.value); if (!Number.isNaN(v)) F.o.cible = v && Math.abs(v); }, "pr-deja": (d, el) => { const v = lire(el.value); if (!Number.isNaN(v)) F.o.deja = Math.abs(v || 0); },
  "pr-ok": (d, el) => { if (!F.o.nom.trim() || !F.o.cible) { secouer(el); return dire("Il manque le nom ou le montant.", { ton: "non" }); } maj(() => { const i = E.objectifs.findIndex((o) => o.id === F.o.id); if (i < 0) E.objectifs.push(F.o); else E.objectifs[i] = F.o; }); fermer("projet"); vibrer(); },
  "pr-suppr": () => { const r = photo(); maj(() => { E.objectifs = E.objectifs.filter((o) => o.id !== F.o.id); }); fermer("projet"); dire("Projet supprimé", { annuler: r }); },
});
