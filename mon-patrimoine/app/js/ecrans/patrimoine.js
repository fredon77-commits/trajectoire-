import { plafondDe } from "../calculs/plafonds.js";
import { E, M, maj, photo, id, auj, avoir, bilanDe, noterPatrimoine } from "../etat.js";
import { mesurer, classeDe, corrigerHisto } from "../calculs/patrimoine.js";
import { valoriser, changerValeur, corrigerValeur, verserOuGagner, aParts } from "../calculs/mouvements.js";
import { poserSolde } from "../calculs/possede.js";
import { resteProbable } from "../calculs/fiche.js";
import { totalDepuis } from "../calculs/performance.js";
import { jumelles } from "../calculs/effets.js";
import { constats, noterConstat } from "../calculs/constats.js";
import { sources } from "../services/cours.js";
import { somme } from "../calculs/budget.js";
import { GROUPES, CLASSES } from "../contenu/classes.js";
import { h, ico, eur, pct, agir, faire, bouton, aller, rendre, pluie, vibrer, nav, montant, lire, saisie, dire, secouer, ouvrir, fermer, feuille, pastille, pluriel, jourLocal, mention } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { sens, prixUnite, trajet } from "./graphes.js";
import { planResume } from "./plan.js";
import { fiscalResume } from "./fiscal.js";
import { carteRapporte } from "./rapporte.js";
import { G, PERIODES, prixDe, lignes, periode, portefeuilles, choisie, enLettres, quandPeriode, pourquoiVide, barrePeriodes, ligneActif, ligneDette, vendue, prenom, vieuxPrix, combien, rangement } from "./periodes.js";
import { ouvrirNeuf, enorme, avecDoute, probable } from "./actif.js";

const S = { tout: {} }, moisDe = (k) => new Date(`${k}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long" }), de = (x) => (/^[aeiouyéh]/i.test(x) ? `d’${x}` : `de ${x}`);
const biens = () => lignes("biens", "tous"); // la page montre toujours tout le foyer : le grand chiffre, la courbe et la liste parlent de la même chose

// --- le grand chiffre -----------------------------------------------------------------------------------------
// Une phrase qui l'explique, avec des montants ronds qui tombent juste : biens moins crédits font toujours le chiffre du dessus.
const PRETS = ["credit-immo", "credit-conso", "credit-auto", "credit-etudiant", "revolving", "pret-familial"];
function phraseNet(s) {
  const D = Math.round(s.dette / 100) * 100, N = Math.round(s.net / 100) * 100, comptes = s.comptes.length > 0 || s.lignes.some((l) => l.c.groupe === "disponible"), choses = s.lignes.some((l) => l.c.groupe !== "disponible"), P = s.dettes.filter((l) => PRETS.includes(l.a.classe)).length;
  if (!D) return choses && comptes ? "Tes biens et tes comptes, sans crédit ni dette." : choses ? "Tes biens, sans crédit ni dette." : "Ce que tu as sur tes comptes, sans crédit ni dette.";
  return `${eur(N + D)} ${choses && comptes ? "de biens et de comptes" : choses ? "de biens" : "sur tes comptes"}, moins ${eur(D)} de ${P === s.dettes.length ? "crédits" : P ? "crédits et de dettes" : "dettes"}.`;
}
// Ce qui rend ce chiffre incomplet ou ancien : on le dit, on ne le devine pas.
function etats(s, B) {
  const sans = B.filter((p) => p.inconnue), vieux = B.filter(vieuxPrix), hier = [...s.comptes, ...Object.values(s.duMois)].filter((c) => c.cle < auj().slice(0, 7)).sort((a, b) => (a.cle < b.cle ? -1 : 1))[0], un = (k, a, t, d = "") => `<button class="p-etat fort" data-k="${k}" data-a="${a}"${d}>${ico("circle-alert", 16)}<span>${t}</span></button>`;
  return `${sans.length ? un("sans", "pat-sans", pluriel(sans.length, "ligne sans prix, pas comptée", "lignes sans prix, pas comptées")) : ""}${vieux.length ? un("age", "actualiser", pluriel(vieux.length, "montant date un peu", "montants datent un peu")) : ""}${hier ? un("comptes", "aller", `Tes comptes : le solde est celui ${de(moisDe(hier.cle))}`, ' data-v="mois" data-racine="1"') : ""}`;
}
// La courbe du grand chiffre lui-même, jour après jour connu. Ce n'est pas un gain : les versements et les lignes ajoutées sont dedans, donc ni vert ni rouge. Les gains sont dans la liste, ligne par ligne.
function hauteur(s) {
  const T = Object.fromEntries(PERIODES.map(([c]) => [c, totalDepuis(E.histo, s, c)])), P = PERIODES.map((p) => p[0]).filter((c) => T[c]);
  if (!P.length) return `<p class="p-vide">${ico("chart-line", 18)}<span>Pas encore de courbe. Elle se dessine au fil de tes mises à jour, mois après mois.</span></p>`;
  const c = choisie(P), t = T[c], quand = t.complet ? quandPeriode(c) : `depuis le ${enLettres(t.depuis)}`;
  return `<div class="p-courbe" data-suivi><p class="p-gain"><b>${t.g ? `${eur(t.g, { signe: true, rond: Math.abs(t.g) >= 100000 })} ${quand},` : `Le même total ${quand},`}</b> <span>ajouts et versements compris</span></p><div class="s-lu" data-k="s-lu" data-libre="lu" aria-hidden="true"></div>
  ${trajet(t.serie, { cle: `total-${c}`, nom: "Ce que je possède vraiment", haut: 130 })}${barrePeriodes(c, P, { achat: "Depuis le début" })}</div>`;
}
const tete = (s, B) => `<div class="carte-net pt-tete"><small class="p-titre">Ce que je possède vraiment</small>${B.length && B.every((p) => p.inconnue) && !s.comptes.length && !s.dette ? `<b class="tres-gros note" data-k="aucun">Prix à compléter</b>` : `<b class="tres-gros" data-k="total" data-n="${s.net}" data-rond></b><p class="p-dit">${phraseNet(s)}</p>`}<div class="p-etats" data-k="etats">${etats(s, B)}</div>${hauteur(s)}</div>`;

// --- la liste : tout ce que j'ai, rangé par famille ------------------------------------------------------------
const PAR = 8, gros = (v) => eur(v, { rond: Math.abs(v) >= 1000000 });
const FAMILLES = [["dispo", "Comptes et épargne", (p) => p.groupe === "disponible"], ["places", "Placements", (p) => p.c.financier && p.groupe !== "disponible"], ["murs", "Immobilier", (p) => !p.c.financier && p.groupe === "immobilier"], ["autres", "Autres biens", (p) => !p.c.financier && p.groupe !== "immobilier"]];
// Un compte du mois n'a pas de fiche : une petite feuille montre le même montant que la liste, et le met à jour.
const ligneCompte = (c) => `<button class="actif" data-k="cm-${h(c.id)}" data-a="compte-mois" data-v="${h(c.id)}">${pastille("wallet", G.disponible.serie, 40)}<span><b>${h(c.nom)}</b><small>${h([c.cle < auj().slice(0, 7) ? `ton solde ${de(moisDe(c.cle))}` : "de ton mois", prenom(c.personne)].filter(Boolean).join(", "))}</small></span><span class="a-v"><b>${gros(c.solde)}</b></span></button>`;
const Q = { v: null, x: null, ouvert: false }, compteVu = () => avoir().comptes.find((c) => c.id === Q.v);
function feuilleCompte() {
  const c = compteVu(); if (!c) return feuille("Mon compte", `<p class="doux">Ce compte n’est plus dans ton mois.</p>`); const ici = c.cle === auj().slice(0, 7), qui = prenom(c.personne);
  return feuille(h([c.nom, qui].filter(Boolean).join(", ")), `<div class="ac-total"><small>${ici ? "Sur ce compte aujourd’hui" : `Ton solde ${de(moisDe(c.cle))}, le dernier connu`}</small><b class="tres-gros" data-n="${c.solde}"></b></div>
  ${Q.ouvert ? montant("cm-solde", Q.x, { gros: true, focus: true, nom: "Mon solde, lu à la banque" }) : `<p class="doux">C’est le solde de « Mon mois », avec ce que tu as coché et noté depuis.</p>`}`, { pied: Q.ouvert ? bouton("Enregistrer", "cm-ok", { icone: "check" }) : bouton("Mettre à jour mon solde", "cm-ouvrir", { icone: "refresh-cw" }) + bouton("Voir mon mois", "aller", { cl: "creux", d: { v: "mois", racine: 1 } }) });
}
// La même banque des deux côtés ? On demande : le même argent ne doit pas compter deux fois.
const doute = (x) => { const a = E.actifs.find((y) => y.id === x.actif); return `<div class="p-doute" data-k="dt-${h(a.id)}"><p>« ${h(a.nom)} », ${eur(a.valeur)} : c’est un des comptes de ton mois ? En attendant, je ne le compte pas.</p><div class="puces">${x.comptes.map((c) => `<button class="puce" data-a="pat-lier" data-v="${h(a.id)}" data-o="${h(c.id)}">Oui, « ${h(c.nom)} »</button>`).join("")}<button class="puce" data-a="pat-lier" data-v="${h(a.id)}" data-o="autre">Non, un compte en plus</button></div></div>`; };
function liste(s, B) {
  const V = new Map(s.lignes.map((l) => [l.a.id, l.valeur])), D = new Set(s.doutes.map((x) => x.actif)), L = B.filter((p) => !vendue(p)), finis = B.filter(vendue), vaut = (p) => V.get(p.id) ?? 0, tri = (a, b) => vaut(b) - vaut(a), corps = [];
  // Deux lignes que rien ne distingue à l'écran : on les numérote.
  const vus = {}, rang = (p, o = {}) => { const k = [p.nom, rangement(p.a, p.c), prenom(p.a.qui), o.sous === false ? combien(p.quantite) : ""].join("|"), n = (vus[k] = (vus[k] || 0) + 1); return ligneActif(p, "achat", { montre: V.has(p.id) ? vaut(p) : p.valeur, ...o, note: [o.note, n > 1 ? `ligne ${n}` : ""].filter(Boolean).join(", ") }); };
  const court = (k, X) => (S.tout[k] || X.length <= PAR + 1 ? X.join("") : `${X.slice(0, PAR).join("")}<button class="lien" data-a="pat-tout" data-v="${h(k)}">Voir les ${X.length - PAR} autres</button>`);
  const famille = (k, nom, v, dedans) => corps.push(`<div class="r-famille" data-k="fa-${k}"><p class="r-titre"><b>${nom}</b><b>${gros(v)}</b></p>${dedans}</div>`);
  for (const [k, nom, de] of FAMILLES) {
    const mois = (p) => (s.duMois[p.id] ? 1 : 0), F = L.filter(de).sort((a, b) => mois(b) - mois(a) || tri(a, b)), comptes = k === "dispo" ? s.comptes : []; if (!F.length && !comptes.length) continue; const total = somme(F, vaut) + somme(comptes, (c) => c.solde);
    if (k !== "places") { famille(k, nom, total, court(k, [...comptes.map(ligneCompte), ...F.filter((p) => !D.has(p.id)).map((p) => rang(p, { note: s.duMois[p.id] ? "suit ton mois" : "" }))]) + s.doutes.filter(() => k === "dispo").map(doute).join("")); continue; }
    // Une enveloppe avec plusieurs lignes a son propre total. Les lignes seules passent devant : elles disent elles-mêmes où elles sont.
    const P = portefeuilles(F).sort((a, b) => b.valeur - a.valeur), seules = P.filter((x) => x.positions.length === 1).map((x) => x.positions[0]).sort(tri), groupes = P.filter((x) => x.positions.length > 1);
    famille(k, nom, total, court(k, seules.map((p) => rang(p))) + groupes.map((x) => `<div class="r-groupe" data-k="rg-${h(x.cle)}"><button class="r-env" data-a="portefeuille" data-v="${h(x.cle)}"><span><b>${h(x.nom === "Livrets et comptes" ? "Épargne logement" : x.nom)}</b><small>${h([x.plateforme !== x.nom ? x.plateforme : "", prenom(x.qui)].filter(Boolean).join(", "))}</small></span><b>${gros(x.valeur)}</b>${ico("chevron-right", 18)}</button>${court(x.cle, [...x.positions].sort(tri).map((p) => rang(p, { sous: false })))}</div>`).join(""));
  }
  const dettes = [...s.dettes].sort((a, b) => b.valeur - a.valeur), deja = E.actifs.filter((a) => s.deja.includes(a.id));
  if (dettes.length || deja.length) famille("dettes", "Crédits et dettes", -s.dette, court("dettes", dettes.map(ligneDette)) + deja.map((a) => `<button class="actif" data-k="${h(a.id)}" data-a="actif" data-v="${h(a.id)}">${pastille("wallet", 0, 40)}<span><b>${h(a.nom)}</b><small>déjà compté avec ton compte</small></span></button>`).join(""));
  if (finis.length) corps.push(`<details class="r-famille vendus" data-k="vendus"><summary><b>Déjà vendus</b><small>${pluriel(finis.length, "ligne")}</small>${ico("chevron-down", 18)}</summary><div>${finis.map((p) => rang(p)).join("")}</div></details>`);
  const n = periode(B, "achat").manquent.length;
  return `<div class="titre-bloc"><h2>Tout ce que j’ai</h2><span>gains depuis l’achat</span></div><div class="carte liste familles-l">${corps.join("")}</div>${n ? `<button class="p-manque" data-k="manque" data-a="pat-manque">${ico("info", 16)}<span>${pluriel(n, "ligne sans gain", "lignes sans gain")}. Voir ce qu’il manque</span></button>` : ""}`;
}

export function patrimoine() {
  const m = M(), dm = m ? bilanDe(m) : null, s = avoir(); if (!E.actifs.length) return debut(m, dm, s);
  const B = biens(), C = constats(E, { jour: auj(), eur });
  return `<section class="page-patrimoine"><div class="bande">${tete(s, B)}</div>
  <div class="duo p-gestes">${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}${bouton("Actualiser mes montants", "actualiser", { cl: "creux", icone: "refresh-cw" })}</div>
  ${liste(s, B)}<div class="pt-suite">${m ? planResume(m, dm) || carteLigne("vers-plan", "check-check", 2, "Mes versements du mois", m.plan ? "Reprends ton plan là où tu l’as laissé" : "Écris ce que tu places, puis coche au fur et à mesure") : ""}${carteRapporte()}${fiscalResume()}${C.length ? carteLigne("pat-remarques", "lightbulb", 4, "À remarquer", `${C[0].titre}${C.length > 1 ? `, et ${C.length > 2 ? `${C.length - 1} autres` : "1 autre"}` : ""}`) : ""}${lectures()}</div></section>`;
}
const carteLigne = (a, icone, teinte, t, sous) => `<button class="carte vers-pf" data-k="cl-${a}" data-a="${a}">${pastille(icone, teinte, 44)}<span><b>${t}</b><small>${h(sous)}</small></span>${ico("chevron-right", 20)}</button>`;
// Des lectures de plus, branchées par la version d'essai privée. Rien dans l'appli publiée.
const lectures = () => sources.map((x) => [x, x.detail()]).filter(([, t]) => t !== null).map(([x, t]) => `<button class="carte vers-pf" data-k="so-${x.id}" data-a="${x.action}">${pastille(x.icone, 3, 44)}<span><b>${h(x.nom)}</b><small>${h(t)}</small></span>${ico("chevron-right", 20)}</button>`).join("");
// Un plan validé avant la première ligne se coche ici aussi : on revient de sa banque, on retrouve ses versements.
const debut = (m, dm, s) => `<section class="page-patrimoine">${m ? planResume(m, dm) : ""}<div class="etat-vide">${pepite({ t: 132, humeur: "content", cl: "flotte" })}<h1>Ton patrimoine commence ici</h1><p class="doux">${s.comptes.length ? `Les comptes de ton mois y sont déjà : ${eur(s.net)}. ` : ""}Une seule ligne suffit pour démarrer. Par quoi tu commences ?</p></div>
  <div class="grille-familles">${[["disponible", "Un livret ou un compte"], ["bourse", "Des actions, un ETF"], ["crypto", "De la crypto"], ["immobilier", "Un logement"]].map(([g, t]) => `<button class="famille" data-a="aller" data-v="ajouter" data-g="${g}">${pastille(G[g].icone, G[g].serie, 52)}<b>${t}</b></button>`).join("")}</div>
  ${bouton("Chercher par son nom", "chercher", { icone: "search", d: { v: "ajout" } })}${bouton("Voir toutes les familles", "actif-ajouter", { cl: "creux", icone: "plus" })}${lectures()}</section>`;

// --- les conseils -----------------------------------------------------------------------------------------
const TON = { ok: "circle-check", info: "lightbulb", alerte: "triangle-alert" };
const conseil = (c) => `<button class="carte constat ${c.ton}" data-k="co-${h(c.id)}" data-a="constat" data-v="${h(c.id)}">${ico(TON[c.ton], 22)}<span><b>${h(c.titre)}</b><small>${h(c.texte)}</small><em>Pourquoi ?</em></span></button>`;
const tousConseils = () => constats(E, { jour: auj(), eur, tous: true });
const feuilleConseil = (c) => feuille(h(c.titre), `<div class="co-tete ${c.ton}">${ico(TON[c.ton], 24)}<p>${h(c.texte)}</p></div><h3>Pourquoi ?</h3>${h(c.pourquoi).split("\n\n").map((t) => `<p class="doux">${t}</p>`).join("")}${mention()}`, { pied: (c.action ? bouton(h(c.action.texte), "constat-faire", { d: { v: c.id } }) : "") + bouton("C’est noté", "constat-note", { cl: "creux", d: { v: c.id } }) });
// Une seule ligne sur la page, et la liste derrière. Trois remarques au plus.
const feuilleRemarques = () => { const C = constats(E, { jour: auj(), eur }); return feuille("À remarquer", C.length ? `<div class="conseils">${C.map(conseil).join("")}</div>` : `<p class="op-dit">${ico("check", 18)}<span>Rien à remarquer pour l’instant.</span></p>`); };

// Ce qui manque, et la feuille où le mettre. Un prix d'il y a un mois ne se rattrape pas en écrivant celui d'aujourd'hui.
const remede = (p, r) => (r.raison === "date" ? ["actif-date", "Compléter"] : r.raison === "mise" ? ["actif-achat", "Compléter"] : p.parts && p.prix === null ? ["actif-prix", "Compléter", "Prix du jour à noter"] : ["actif", "Voir", "Pas de prix noté au début de la période"]);
// Les lignes laissées de côté dans le gain, et ce qu'il leur manque.
const feuilleManque = () => {
  const L = biens(), c = "achat", r = periode(L, c), M = L.filter((p) => r.manquent.includes(p.id)).map((p) => ({ p, r: periode([p], c) }));
  return feuille("Pour un gain complet", `<p class="doux">Il me manque une information sur ${M.length > 1 ? "ces lignes" : "cette ligne"} pour calculer ton gain depuis l’achat. ${M.length > 1 ? "Elles sont" : "Elle est"} bien dans ton total.</p><div class="liste">${M.map(({ p, r }) => `<button class="actif" data-k="${h(p.id)}" data-a="${remede(p, r)[0]}" data-v="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${remede(p, r)[2] || pourquoiVide(r, p.a)}</small></span><span class="p-lien">${remede(p, r)[1]}</span></button>`).join("")}</div>`);
};

const feuilleSans = () => { const L = biens().filter((p) => p.inconnue); return feuille("Il manque un prix", L.length ? `<p class="doux">Sans prix, je ne compte pas ${L.length > 1 ? "ces lignes" : "cette ligne"} dans ton total. Note ${L.length > 1 ? "leur" : "son"} prix du jour et c’est réglé.</p><div class="liste">${L.map((p) => `<button class="actif" data-k="${h(p.id)}" data-a="actif-prix" data-v="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${h(p.parts ? combien(p.quantite) : p.c.nom)}</small></span><span class="p-lien">Compléter</span></button>`).join("")}</div>` : `<p class="op-dit">${ico("check", 18)}<span>Toutes tes lignes ont un prix.</span></p>`); };

// --- ajouter : famille, puis classe, puis fiche -----------------------------------------------
export function ajouter() {
  const g = nav.p.g && G[nav.p.g];
  if (!g) return `<section class="page-ajouter" data-k="aj"><h1>Qu’est-ce que tu ajoutes ?</h1><button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Un nom, un code ISIN, un symbole…</span></button><p class="doux">Ou choisis une famille, je te montre tout ce qui existe dedans.</p><div class="grille-familles">${GROUPES.map((x) => { const n = E.actifs.filter((a) => classeDe(a).groupe === x.id).length; return `<button class="famille" data-a="aller" data-v="ajouter" data-g="${x.id}">${pastille(x.icone, x.serie, 56)}<b>${x.nom}</b><small>${n ? pluriel(n, "ligne") : x.phrase}</small></button>`; }).join("")}</div>${bouton("Importer un fichier", "importer", { cl: "creux", icone: "file-up", d: { v: "portefeuille" } })}</section>`;
  return `<section class="page-ajouter" data-k="aj-${g.id}"><h1>${g.nom}</h1><p class="doux">${g.phrase}</p>${["bourse", "crypto", "metaux", "assurance"].includes(g.id) ? `<button class="recherche faux" data-a="chercher" data-v="ajout">${ico("search", 20)}<span>Chercher par nom ou par code</span></button>` : ""}<div class="grille-classes">${CLASSES.filter((c) => c.groupe === g.id).map((c) => `<button class="classe" data-a="actif-classe" data-v="${c.id}">${pastille(c.icone, g.serie, 44)}<b>${c.nom}</b></button>`).join("")}</div></section>`;
}

// --- actualiser : tous les montants sur un seul écran ------------------------------------------------
// La saisie reste un brouillon jusqu'à « C'est à jour » : une valeur qui change peut être un gain, un versement ou une erreur corrigée, on demande si on ne sait pas.
const B = { v: {}, ou: {}, libre: {}, coupe: {}, c: {} }, soldeMax = (a) => { const l = a.quantite > 0 ? null : plafondDe(a, E.actifs, E.personnes[0]?.id); return l?.sur === "solde" ? l.max : null; };
const age = (d) => { if (!d) return "jamais vu"; const n = Math.round((+jourLocal(auj()) - +jourLocal(d)) / 864e5); return n < 1 ? "vu aujourd’hui" : n === 1 ? "vu hier" : n < 45 ? `vu il y a ${n} jours` : n < 700 ? `vu il y a ${Math.round(n / 30.4)} mois` : `vu il y a ${Math.round(n / 365)} ans`; };
const vieux = (a) => !a.maj || jourLocal(auj()) - jourLocal(a.maj) > 25 * 864e5 || (a.quantite > 0 && !a.prix);
// Le même Bitcoin chez deux plateformes n'a qu'un prix : une seule case pour toutes ses lignes.
const ensemble = (a) => (a.quantite > 0 ? jumelles(E, a).filter((x) => x.quantite > 0) : [a]);
function aRevoir() { const vus = new Set(); return E.actifs.filter((a) => !(a.ops?.length && aParts(a) && !(a.quantite > 0)) && !(!a.valeur && ["especes-titres", "especes"].includes(a.classe)) && !vendue({ ...mesurer(a), quantite: mesurer(a).q, a, c: classeDe(a), nature: classeDe(a).nature, ops: a.ops || [], parts: aParts(a) })).flatMap((a) => { if (vus.has(a.id)) return []; const J = ensemble(a); J.forEach((x) => vus.add(x.id)); return [{ a, J, c: classeDe(a), ...mesurer(a) }]; }); }
const et = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
// Ce que la différence veut dire. "demander" : versement ou gain ? "valeur" : un grand écart sur un bien, vraie valeur ou erreur ?
function question(a) {
  const v = B.v[a.id]; if (v === undefined || v === null || a.quantite > 0 || classeDe(a).dette) return null; const avant = mesurer(a).valeur, d = Math.round(v) - avant, lu = d && avant ? verserOuGagner(a, Math.round(v), auj()) : null;
  return lu === "demander" ? { d, L: [["versement", d > 0 ? "J’ai ajouté de l’argent" : "J’ai retiré de l’argent"], ["gain", d > 0 ? "Ça a pris de la valeur" : "Ça a baissé"], ["erreur", "Je corrige une erreur"]] } : lu === "gain" && !classeDe(a).nature.startsWith("garanti") && Math.abs(d) >= avant * 0.2 ? { d, L: [["gain", "C’est sa nouvelle valeur"], ["erreur", "Je corrige une erreur"]] } : null;
}
const choix = (a, nom, L, on, action) => `<div class="segments" role="radiogroup" aria-label="${nom}">${L.map(([k, t]) => `<button type="button" role="radio" aria-checked="${on === k}" data-a="${action}" data-v="${h(a.id)}" data-o="${k}">${t}</button>`).join("")}</div>`;
function ligneAct({ a, c, J }) {
  const parts = a.quantite > 0, avant = parts ? a.prix : a.valeur, neuf = B.v[a.id], v = neuf !== undefined ? neuf : avant, q = question(a), ecart = neuf && avant ? (neuf / avant - 1) * 100 : 0, r = c.dette ? resteProbable(a, auj()) : null;
  const ou = J.length > 1 ? et([...new Set(J.map((x) => x.plateforme || prenom(x.qui) || "sans plateforme"))]) : [rangement(a, c), prenom(a.qui)].filter(Boolean).join(", "), repere = avant ? `Avant : ${parts ? `${prixUnite(avant)} ${prixDe(c) === "Prix d’une part" ? "la part" : "l’unité"}` : eur(avant)}, ${age(a.maj)}` : parts ? "Prix à noter" : "Montant à noter";
  const change = !ecart ? "" : Math.abs(ecart) > 60 ? `<span class="mini-etat"><span class="vieux">${pct(ecart, { signe: true, d: 0 })}, tu es sûr ?</span></span>` : `<span class="mini-etat"><span class="${sens(c.dette ? -ecart * 100 : ecart * 100)}">${pct(ecart, { signe: true, d: 1 })}</span></span>`;
  return `<div class="ligne act ${saisie(v, 8).length > 9 ? "long" : ""}" data-k="${h(a.id)}">${pastille(c.icone, G[c.groupe].serie, 40)}<span class="l-nom"><b>${h(a.nom)}</b>${ou ? `<small>${h(ou)}</small>` : ""}<small class="${vieux(a) ? "vieux" : ""}">${repere}</small>${change}</span>${montant("act-valeur", v, { d: { v: a.id }, nom: `${a.nom}${ou ? `, ${ou}` : ""}`, fin: parts ? 8 : 0, ph: parts ? "Prix" : "0" })}
  ${r ? `<div class="act-q"><p>${probable(r)}</p>${choix(a, "Ce qu’il reste à payer", [[String(r.reste), `Mettre à ${eur(r.reste)}`], [String(a.valeur), `Garder ${eur(a.valeur)}`]], neuf === undefined ? null : String(neuf), "act-reste")}</div>` : ""}${q ? `<div class="act-q"><small>${eur(Math.abs(q.d))} de ${q.d > 0 ? "plus" : "moins"} :</small>${choix(a, "Origine de la différence", q.L, B.ou[a.id], "act-ou")}</div>` : ""}${B.coupe[a.id] ? `<div class="act-q"><small>Bloqué au plafond, ${eur(soldeMax(a), { clair: true })}.</small><button class="puce" data-a="act-interets" data-v="${h(a.id)}">C’est plus, avec les intérêts</button></div>` : ""}</div>`;
}
const compteAct = (c) => `<div class="ligne act" data-k="cm-${h(c.id)}">${pastille("wallet", G.disponible.serie, 40)}<span class="l-nom"><b>${h(c.nom)}</b><small>${h(["de ton mois", prenom(c.personne)].filter(Boolean).join(", "))}</small><small>Avant : ${eur(c.solde)}</small></span>${montant("act-compte", B.c[c.id] ?? c.solde, { d: { v: c.id }, nom: c.nom })}</div>`;
export function actualiser() {
  const s = avoir(), C = s.comptes.filter((c) => c.cle === auj().slice(0, 7)), rang = (c) => GROUPES.findIndex((g) => g.id === c.groupe), L = aRevoir().sort((x, y) => rang(x.c) - rang(y.c)), A = L.filter((l) => l.J.some(vieux)), D = L.filter((l) => !A.includes(l));
  const net = s.net + somme(L.flatMap((l) => l.J), (a) => { const v = B.v[a.id]; if (v === undefined || v === null) return 0; const d = (a.quantite > 0 ? Math.round(a.quantite * v) : Math.round(v)) - mesurer(a).valeur; return classeDe(a).dette ? -d : d; }) + somme(C, (c) => (B.c[c.id] ?? c.solde) - c.solde);
  const avec = (t) => t === "Vu récemment" || !D.length, bloc = (t, X) => (X.length ? `${A.length && D.length ? `<div class="titre-bloc"><h2>${t}</h2><span>${pluriel(X.length + (avec(t) ? C.length : 0), "ligne")}</span></div>` : ""}<div class="carte liste">${avec(t) ? C.map(compteAct).join("") : ""}${X.map(ligneAct).join("")}</div>` : "");
  return `<section class="page-actualiser"><h1>Actualiser mes montants</h1>${parle(A.length ? "Ouvre l’appli de ta banque ou de ton courtier, et change ce qui a bougé. Une fois par mois suffit." : "Tout est frais ! Change seulement ce qui a bougé depuis.")}
  ${bloc("À revoir", A)}${bloc("Vu récemment", D)}
  <div class="total"><span>Ce que je possède vraiment</span><b data-n="${net}"></b></div><div class="collant">${bouton("C’est à jour", "act-ok", { icone: "check" })}</div></section>`;
}
// Une ligne revue. Un crédit dont le nouveau reste dû est proposé mais pas encore répondu ne bouge pas : la question se reposera.
function revue(a) {
  const v = B.v[a.id], vue = v === undefined || v === null ? (a.quantite > 0 ? a.prix : a.valeur) : v; if (vue === null || vue === undefined) return a; if (classeDe(a).dette && v === undefined && resteProbable(a, auj())) return a; if (a.quantite > 0 || classeDe(a).dette) return valoriser(a, vue, auj());
  if (question(a) && B.ou[a.id] === "erreur") { const r = corrigerValeur(a, Math.round(vue), auj()); corrigerHisto(E, r.des, r.dif); return r.a; }
  const r = changerValeur(a, Math.round(vue), B.ou[a.id] || verserOuGagner(a, Math.round(vue), auj()), id(), auj()); return r.ok ? r.a : a;
}

agir({
  "actif-ajouter": () => aller("ajouter"),
  "actif-classe": (d) => ouvrirNeuf({ classe: d.v }),
  "pat-tout": (d) => { S.tout[d.v] = true; rendre(); }, "pat-manque": () => ouvrir("manque", feuilleManque),
  "compte-mois": (d) => { Object.assign(Q, { v: d.v, x: null, ouvert: false }); ouvrir("compte", feuilleCompte); }, "cm-ouvrir": () => { Q.x = compteVu()?.solde ?? null; Q.ouvert = true; rendre(); },
  "cm-solde": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); Q.x = v; },
  "cm-ok": (d, el) => { const c = compteVu(); if (!c || Q.x === null || Number.isNaN(Q.x)) { secouer(el); return dire("Il manque un montant lisible.", { ton: "non" }); } const r = photo(); maj(() => { poserSolde(E, c.id, Q.x, auj(), c.cle); noterPatrimoine(); }); vibrer(); fermer("compte"); dire(`${c.nom} : ${eur(Q.x)}`, { annuler: r }); },
  "pat-sans": () => ouvrir("sans", feuilleSans), "pat-remarques": () => ouvrir("remarques", feuilleRemarques),
  "pat-lier": (d) => { const r = photo(); vibrer(8); maj(() => { E.actifs = E.actifs.map((a) => (a.id === d.v ? { ...a, compteMois: d.o } : a)); noterPatrimoine(); }); dire(d.o === "autre" ? "C’est noté : un compte en plus" : "C’est noté : un seul compte", { annuler: r }); },
  constat: (d) => { const c = tousConseils().find((x) => x.id === d.v); if (c) ouvrir("constat", () => feuilleConseil(c)); },
  "constat-faire": (d, el, ev) => { const c = tousConseils().find((x) => x.id === d.v); fermer("constat"); fermer("remarques"); if (c?.action) faire(c.regle === "achat-manquant" ? "actif-achat" : c.action.a, { ...c.action.d }, el, ev); },
  "constat-note": (d) => { const r = photo(); maj(() => noterConstat(E, d.v, auj())); fermer("constat"); dire("C’est noté, je n’en reparle pas avant 3 mois", { annuler: r }); },
  actualiser: () => { Object.assign(B, { v: {}, ou: {}, coupe: {}, c: {}, libre: Object.fromEntries(E.actifs.filter((a) => soldeMax(a) !== null && a.valeur > soldeMax(a)).map((a) => [a.id, true])) }); aller("actualiser"); },
  "act-interets": (d, el) => { B.libre[d.v] = true; delete B.coupe[d.v]; el.closest(".act")?.querySelector("input")?.focus(); rendre(); },
  "act-valeur": (d, el) => { const a = E.actifs.find((x) => x.id === d.v), brut = a && lire(el.value, a.quantite > 0 ? 8 : 0); if (!a) return; const max = soldeMax(a), coupe = max !== null && !B.libre[a.id] && brut > max, v = coupe ? max : brut; if (coupe) { el.value = saisie(max); B.coupe[a.id] = true; vibrer(12); } else delete B.coupe[a.id]; el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); for (const x of ensemble(a)) if (v !== null && v >= 0) B.v[x.id] = v; else delete B.v[x.id]; rendre(); },
  "act-compte": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (v !== null && !Number.isNaN(v)) B.c[d.v] = v; else delete B.c[d.v]; rendre(); },
  "act-ou": (d) => { B.ou[d.v] = d.o; rendre(); }, "act-reste": (d) => { B.v[d.v] = +d.o; vibrer(8); rendre(); },
  "act-ok": (d, el) => {
    if (document.querySelector(".page-actualiser .euro.faux")) { secouer(el); return dire("Un montant est négatif ou illisible. Pour un découvert, ajoute une ligne « Découvert ».", { ton: "non" }); }
    const sans = E.actifs.find((a) => question(a) && !B.ou[a.id]); if (sans) { const q = document.querySelector(`.page-actualiser [data-k="${sans.id}"]`); q?.scrollIntoView({ block: "center", behavior: "smooth" }); secouer(q); return dire(`Dis-moi d’où vient la différence sur « ${sans.nom} »`, { ton: "non" }); }
    const vus = new Set(aRevoir().flatMap((l) => l.J.map((x) => x.id))); // ce que la page a montré, et rien d'autre : un prix pas vu garde sa date
    const fous = aRevoir().map((l) => l.a).filter((a) => B.v[a.id] !== undefined && !classeDe(a).dette && B.ou[a.id] !== "erreur" && enorme(a.quantite > 0 ? a.prix : a.valeur, B.v[a.id], a.quantite > 0));
    avecDoute(fous.length ? [`${fous.slice(0, 3).map((a) => { const x = a.quantite > 0 ? a.prix : a.valeur; return `« ${a.nom} » change de ${pct((B.v[a.id] / x - 1) * 100, { signe: true, d: 0 })}`; }).join(", ")}${fous.length > 3 ? ` et ${fous.length - 3} de plus` : ""}.`] : [], () => {
      const r = photo(); maj(() => { E.actifs = E.actifs.map((a) => (vus.has(a.id) ? revue(a) : a)); for (const [k, v] of Object.entries(B.c)) poserSolde(E, k, v, auj()); noterPatrimoine(); }); Object.assign(B, { v: {}, ou: {}, c: {} });
      vibrer(); pluie(16, el); aller("patrimoine", {}, { racine: true }); dire("Patrimoine à jour", { annuler: r });
    });
  },
});
