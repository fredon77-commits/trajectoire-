// Ranger son patrimoine à la main. On reste appuyé sur une ligne, partout dans Patrimoine, et on la glisse sur un portefeuille ou une famille. Un simple toucher, dans l'arbre, ouvre les mêmes choix.
// Ici : la feuille « Où va cet actif ? », le type (de la liste, ou nommé par la personne), un nouveau portefeuille, et « L'arbre de mon patrimoine ». Les règles sont dans calculs/ranger-actif.js.
import { E, maj, photo, noterPatrimoine } from "../etat.js";
import { CLASSES, ENVELOPPES, GROUPES } from "../contenu/classes.js";
import { classeDe, clePortefeuille, enveloppeDe, familleDe, nomPf } from "../calculs/mouvements.js";
import { mesurer } from "../calculs/patrimoine.js";
import { nomPlateforme } from "../calculs/lecture/contrat.js";
import { aRanger, arbre, classeDitePar, classeLibre, classesPour, creer, deplacer, deviner, endroits, nomEnveloppe, oublier, places, proposer, typesDe, typesPour } from "../calculs/ranger-actif.js";
import { garder } from "../services/versions.js";
import { glisser } from "../glisser.js";
import { h, ico, eur, agir, aller, bouton, champ, dire, faire, fermer, feuille, inter, nav, ouvrir, pastille, pluie, pluriel, rendre, secouer, segments, texte, vibrer, barre } from "../ui.js";
import { G, lignes, prenom, vendue } from "./periodes.js";
import { boutonIA } from "./avec-ia.js";
import { ouvrirNeuf } from "./actif.js";
import { selon } from "../sans-ia.js";

const P = {}, A = { tout: null, autres: new Set() }, R = { L: [], non: new Set(), perdus: [] };
const ICONES = { crypto: "bitcoin", crowdfunding: "rocket", scpi: "building-2", metaux: "gem", "assurance-vie": "umbrella", per: "palmtree", immobilier: "house", objets: "watch", retraite: "palmtree", livret: "piggy-bank", "private-equity": "trending-up" }, FAMILLE = { crypto: "crypto", crowdfunding: "projets", scpi: "immobilier", metaux: "metaux", "assurance-vie": "assurance", per: "retraite", retraite: "retraite", immobilier: "immobilier", objets: "objets", livret: "disponible", "private-equity": "projets" };
const icone = (e) => ICONES[e] || "folder", teinte = (e) => G[FAMILLE[e] || "bourse"].serie, premier = () => E.personnes[0]?.id || "", lui = () => E.actifs.find((a) => a.id === P.id);
const COURTS = { disponible: "Comptes et livrets", assurance: "Assurance vie", projets: "Prêts, crowdfunding", retraite: "Retraite", metaux: "Or, métaux" }, familles = GROUPES.filter((g) => g.id !== "dettes");
const lieuDit = (a) => { const e = enveloppeDe(a); return [ENVELOPPES.some((x) => x.id === e) && !["autre", "livret"].includes(e) ? nomEnveloppe(e) : "", nomPlateforme(a.plateforme)].filter(Boolean).join(", "); }, attendus = () => E.actifs.filter(aRanger).length;

// --- la feuille : où, puis quoi ------------------------------------------------------------------------------------------
const tenue = (a, dessous = "") => `<div class="ar-tenue"><span>${h(a.nom)}<small>${h(dessous || [classeDe(a).nom !== a.nom ? classeDe(a).nom : "", lieuDit(a)].filter(Boolean).join(" · "))}</small></span><b>${eur(mesurer(a).valeur)}</b></div>`;
const but = (a, v, ic, t, nom, sous, ici) => `<button class="ar-but ${ici ? "ici" : ""}" data-k="${a}-${h(v)}" data-a="${a}" data-v="${h(v)}" data-but="1"${ici ? ' aria-current="true"' : ""}>${pastille(ic, t, 42)}<b>${h(nom)}</b><small>${ici ? "il est ici" : h(sous)}</small></button>`;
function ouFeuille(a) {
  const cle = clePortefeuille(a, premier()), attend = aRanger(a), D = endroits(E), fam = familleDe(a);
  return feuille("Où va cet actif ?", `${tenue(a)}<p class="et ra-h">${D.length ? "Dans un de mes portefeuilles" : "Dans un portefeuille"}</p>
  <div class="ar-grille">${D.map((x) => but("ra-pf", x.cle, icone(x.enveloppe), teinte(x.enveloppe), nomPf(E, x.cle) || nomEnveloppe(x.enveloppe), [nomPf(E, x.cle) && nomEnveloppe(x.enveloppe), x.plateforme !== nomPf(E, x.cle) && x.plateforme, prenom(x.qui)].filter(Boolean).join(", ") || pluriel(x.n, "ligne"), !attend && x.cle === cle)).join("")}<button class="ar-but neuf" data-k="ra-neuf" data-a="ra-neuf" data-but="1"><span class="pastille" style="--t:42px">${ico("plus", 21)}</span><b>Nouveau portefeuille</b><small>à créer</small></button></div>
  <p class="et ra-h">Ou dans une famille</p><div class="ar-grille">${familles.map((g) => but("ra-fam", g.id, g.icone, g.serie, COURTS[g.id] || g.nom, "", !attend && fam === g.id)).join("")}</div>
  ${attend ? `<button class="lien" data-a="ra-garder">C’est bien un « ${h(classeDe(a).nom)} », laisse-le là</button>` : ""}`, { pied: P.glisse ? "" : `<div class="duo">${bouton("Modifier", "ra-modifier", { cl: "creux", icone: "pencil" })}${bouton("Supprimer", "ra-suppr", { cl: "creux rouge", icone: "trash-2" })}</div>` });
}
const puce = (a, v, t, on, ic = "") => `<button class="puce ${on ? "on" : ""}" aria-pressed="${!!on}" data-k="${a}-${h(v)}" data-a="${a}" data-v="${h(v)}">${ic ? ico(ic, 16) : ""}${h(t)}</button>`;
// Le type choisi : celui de la liste, ou la classe ordinaire derrière un nom à elle.
const choisie = () => (P.libre ? (P.nom.trim() ? CLASSES.find((c) => c.id === (classeDitePar(P.nom, classesPour(lui()))?.id || classeLibre({ groupe: P.groupe, enveloppe: P.fixe ? P.env : null, a: lui() }))) : null) : CLASSES.find((c) => c.id === P.classe)) || null;
const chezQui = (c) => !(["objets", "immobilier"].includes(c.groupe) && !places(c).length);
function lieuChamps(c) {
  const L = places(c), chez = [...new Set(endroits(E).filter((x) => !P.env || x.enveloppe === P.env).map((x) => x.plateforme).filter(Boolean))].slice(0, 6);
  return `${L.length > 1 ? `<div class="champ" data-k="env"><span class="et">Dans quel portefeuille ?</span><div class="puces">${L.map((e) => puce("ra-env", e, nomEnveloppe(e), P.env === e)).join("")}</div></div>` : ""}
  ${chezQui(c) ? `<div data-k="chez">${champ("Chez qui ?", texte("ra-chez", P.chez, { ph: "Banque, courtier, plateforme", max: 40 }))}${chez.length ? `<div class="puces ra-chez">${chez.map((t) => puce("ra-chez-pris", t, t, P.chez === t)).join("")}</div>` : ""}</div>` : ""}${qui()}`;
}
const qui = () => (E.personnes.length > 1 ? `<div class="champ" data-k="qui"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => puce("ra-qui", p.id, p.nom || "Sans nom", P.qui === p.id)).join("")}</div></div>` : "");
function quoiFeuille(a) {
  const C = P.fixe ? typesPour(P.env, a) : typesDe(P.groupe, a), c = choisie(), dans = P.fixe ? [nomEnveloppe(P.env), P.chez, prenom(P.qui)].filter(Boolean).join(", ") : "";
  return feuille("C’est quoi ?", `${tenue(a, dans ? `ira dans : ${dans}` : "")}<div class="puces">${C.map((x) => puce("ra-type", x.id, x.nom, !P.libre && P.classe === x.id, x.icone)).join("")}${puce("ra-libre", "1", "Autre, je le nomme", P.libre, "plus")}</div>
  ${P.libre ? champ("Son type", texte("ra-nom", P.nom, { ph: "Exemple : Club deal", max: 40, focus: true })) : ""}${c && !P.fixe ? lieuChamps(c) : ""}`, { pied: bouton(c ? "Ranger" : "Choisis son type", "ra-ok", { icone: "check", off: !c }) + `<button class="lien" data-a="ra-retour">${P.fixe ? "Choisir un autre endroit" : "Voir les autres familles"}</button>` });
}
const POSSIBLES = ENVELOPPES.filter((e) => e.id !== "livret");
const pfFeuille = (a) => feuille("Nouveau portefeuille", `${a ? tenue(a) : ""}<div class="champ"><span class="et">Quel type ?</span><div class="puces">${POSSIBLES.map((e) => puce("ra-env", e.id, nomEnveloppe(e.id), P.env === e.id, icone(e.id))).join("")}</div></div>${champ("Chez qui ?", texte("ra-chez", P.chez, { ph: "Banque, courtier, plateforme", max: 40 }), "Facultatif, mais ça aide à le reconnaître.")}${qui()}`, { pied: bouton(P.env ? (a ? "Créer et ranger dedans" : "Créer ce portefeuille") : "Choisis son type", "ra-creer-pf", { icone: "check", off: !P.env }) + (a ? `<button class="lien" data-a="ra-retour">Retour</button>` : "") });
const vue = () => { const a = P.id ? lui() : null; if (P.id && !a) return feuille("Cette ligne n’est plus là", ""); return P.etape === "pf" ? pfFeuille(a) : P.etape === "quoi" ? quoiFeuille(a) : ouFeuille(a); };

const commencer = (id, plus = {}) => { const a = E.actifs.find((x) => x.id === id); Object.assign(P, { id, glisse: false, etape: "ou", fixe: false, groupe: null, classe: null, libre: false, nom: a?.genre || "", env: a?.enveloppe || null, chez: a?.plateforme || "", qui: a?.qui || premier(), ...plus }); };
function prendre(id, glisse) { const a = E.actifs.find((x) => x.id === id); if (!a || classeDe(a).dette) return false; commencer(id, { glisse }); ouvrir("ra", vue, { sur: () => ({ actif: P.id }) }); return { nom: a.nom, montant: eur(mesurer(a).valeur), n: 1 }; }
// Dans un portefeuille : si le type y a sa place, c'est fait. Sinon, une seule question : c'est quoi ?
function versPortefeuille(x, el) {
  const a = lui(); if (!a) return fermer("ra"); const flou = aRanger(a) && a.classe === "autre", C = typesPour(x.enveloppe, a); if (!flou && x.cle === clePortefeuille(a, premier())) return fermer("ra");
  if (!flou && places(classeDe(a)).includes(x.enveloppe)) return poser({ enveloppe: x.enveloppe, plateforme: x.plateforme, qui: x.qui || undefined }, el);
  Object.assign(P, { etape: "quoi", fixe: true, env: x.enveloppe, chez: x.plateforme || "", qui: x.qui || P.qui, libre: false, classe: deviner(a, C) || (C.length === 1 ? C[0].id : null) }); vibrer(8); rendre();
}
function versFamille(g) {
  const a = lui(); if (!a) return fermer("ra"); const C = typesDe(g, a), c = classeDe(a), classe = c.groupe === g && !aRanger(a) ? a.classe : deviner(a, C);
  Object.assign(P, { etape: "quoi", fixe: false, groupe: g, libre: c.groupe === g && !!a.genre, classe }); caler(); vibrer(8); rendre();
}
// Le portefeuille proposé suit le type : gardé s'il convient, sinon celui où ce type va d'habitude.
const caler = () => { const c = choisie(); if (!c || P.fixe) return; const L = places(c); if (!L.includes(P.env)) P.env = L.length === 1 || ["crypto", "crowdfunding", "metaux", "scpi"].includes(L[0]) ? L[0] : null; };
function poser(x, el) {
  const v = lui(); if (!v) return fermer("ra"); const r = photo(), avant = attendus(), ici = nav.page === "portefeuille" ? clePortefeuille(v, premier()) : null; let a = null;
  maj(() => { a = deplacer(E, v.id, x); E.vus.rangement = 1; noterPatrimoine(); }); fermer("ra"); if (!a) return; vibrer([10, 30, 14]);
  if (ici === nav.p.v && !E.actifs.some((y) => !classeDe(y).dette && clePortefeuille(y, premier()) === ici)) { nav.p = { ...nav.p, v: clePortefeuille(a, premier()) }; rendre(); }
  if (avant && !attendus()) pluie(30); else if (avant > attendus()) pluie(10, el); const type = classeDe(a).nom; dire(`« ${a.nom} » rangé : ${[type, sansRedite(type, lieuDit(a))].filter(Boolean).join(", ")}`, { annuler: r });
}
function creerPortefeuille(el) {
  if (!P.env) { secouer(el); return dire("Choisis d’abord son type.", { ton: "non" }); } const x = { enveloppe: P.env, plateforme: P.chez.trim(), qui: P.qui };
  if (P.id) return versPortefeuille({ ...x, cle: clePortefeuille({ classe: "autre", ...x }, premier()) }, el);
  const r = photo(); let ok = false; maj(() => { ok = creer(E, x); }); if (!ok) { secouer(el); return dire("Tu as déjà ce portefeuille.", { ton: "non" }); } fermer("ra"); vibrer(); if (nav.page !== "rangement") aller("rangement"); dire(`${nomEnveloppe(x.enveloppe)}${x.plateforme ? `, ${x.plateforme}` : ""} : c’est créé`, { annuler: r });
}

// --- l'arbre de mon patrimoine ---------------------------------------------------------------------------------------------
const positions = () => lignes("biens", "tous").filter((p) => !vendue(p));
export const resteARanger = () => E.actifs.some((a) => !classeDe(a).dette && aRanger(a));
/** L'entrée de l'arbre, sur la page Patrimoine et dans une famille. ids : seulement ces lignes. */
export function carteRangement(ids = null) {
  const L = E.actifs.filter((a) => !classeDe(a).dette && (!ids || ids.has(a.id))), n = L.filter(aRanger).length; if (!L.length || (ids && !n)) return "";
  return `<button class="carte ar-carte" data-k="rangement" data-a="rangement"><span class="ar-mini" aria-hidden="true">${ico("list-tree", 24)}</span><span><b>${n ? `${pluriel(n, "ligne")} à ranger` : "Ranger mon patrimoine"}</b><small>${n ? `Choisis ${n > 1 ? "leur portefeuille et leur type" : "son portefeuille et son type"}${selon(", ou laisse ton IA le faire")}` : "Déplace, ajoute, modifie, supprime : tout au même endroit"}</small></span>${ico("chevron-right", 18)}</button>`;
}
/** Sur la fiche d'un actif : son type et son portefeuille, à toucher pour les changer. */
export function placeActif(a) {
  const c = classeDe(a); if (c.dette) return ""; const attend = aRanger(a), un = (v, t, dit) => `<button data-a="ra-changer" data-v="${h(a.id)}" data-o="${v}"><span><small>${t}</small><b>${h(dit)}</b></span>${ico("pencil", 16)}</button>`;
  return `<div class="ra-place ${attend ? "attend" : ""}" data-k="ra-place">${un("quoi", "Type", attend && c.id === "autre" ? "À choisir" : c.nom)}${un("ou", "Portefeuille", lieuDit(a) || (["disponible", "objets", "immobilier", "retraite"].includes(c.groupe) && !(attend && c.id === "autre") ? COURTS[c.groupe] || G[c.groupe].nom : "À choisir"))}</div>`;
}
export function rangement() {
  const Q = positions(), { attend, familles: F } = arbre(E, Q), n = Q.length, place = n - attend.length; if (A.tout === null) A.tout = n <= 24;
  const geste = `<div class="duo">${bouton("Ajouter", "actif-ajouter", { icone: "plus" })}${bouton("Nouveau portefeuille", "ra-pf-neuf", { cl: "creux", icone: "folder-plus" })}</div>`;
  if (!n && !F.length) return `<section class="page-arbre"><h1>L’arbre de mon patrimoine</h1><div class="etat-vide">${pastille("list-tree", 3, 72)}<h2>Rien à ranger pour l’instant</h2><p class="doux">Ajoute une première ligne : elle vient se poser ici, dans son portefeuille.</p></div>${geste}</section>`;
  return `<section class="page-arbre"><h1>L’arbre de mon patrimoine</h1>
  ${E.vus.rangement ? "" : `<div class="ar-geste" data-k="geste"><span class="ar-doigt" aria-hidden="true"><i>${ico("gem", 16)}</i>${ico("hand", 24)}</span><p><b>Reste appuyé sur une ligne, puis glisse-la au bon endroit.</b> Ou touche-la, c’est pareil.</p><button class="rond sobre" data-a="ra-vu" aria-label="J’ai compris">${ico("x", 18)}</button></div>`}
  ${n ? `<div class="ar-jauge">${barre((place / n) * 100, { cl: attend.length ? "" : "vert", nom: `${place} lignes rangées sur ${n}` })}<p>${attend.length ? `<b>${place} lignes sur ${n}</b> ont leur place. ${attend.length > 1 ? `Il en reste ${attend.length}.` : "Plus qu’une."}` : `${ico("circle-check", 18)} <b>Tout est à sa place.</b>`}</p></div>` : ""}
  ${geste}${attend.length ? boutonIA("rangement", "btn creux") : ""}
  ${n > 8 ? `<div class="ar-outils">${segments("ra-tout", [["1", "Toutes les lignes"], ["", "En résumé"]], A.tout ? "1" : "", { nom: "Affichage" })}</div>` : ""}
  <div class="ar-arbre">${attend.length ? `<div class="ar-groupe" data-k="g-attend"><h2 class="ar-noeud or"><span>À ranger</span><b>${attend.length}</b></h2><div class="ar-branche t4 ouverte seule"><div class="ar-feuilles">${attend.map((p) => ligne(p, true)).join("")}</div></div></div>` : ""}${F.map((g) => `<div class="ar-groupe" data-k="g-${g.id}"><h2 class="ar-noeud"><span>${g.nom}</span><b>${eur(g.total)}</b></h2>${g.B.map((b) => (g.B.length === 1 && b.enveloppe === g.id && b.enveloppe !== "crypto" && !b.plateforme ? `<div class="ar-branche t${teinte(b.enveloppe)} ouverte seule" data-k="${h(`${g.id}-seule`)}"><div class="ar-feuilles">${b.L.map((p) => ligne(p)).join("")}</div></div>` : branche(g, b))).join("")}</div>`).join("")}</div></section>`;
}
function branche(g, b) {
  const on = !b.L.length || A.tout !== A.autres.has(b.cle), N = b.L.map((p) => p.nom), nom = b.enveloppe === "livret" ? "Comptes et livrets" : b.enveloppe === "autre" ? (g.id === "bourse" ? "Autres placements" : "Hors portefeuille") : b.enveloppe === FAMILLE[b.enveloppe] && g.id === b.enveloppe && b.enveloppe !== "crypto" ? COURTS[g.id] || g.nom : nomEnveloppe(b.enveloppe), dehors = !ENVELOPPES.some((e) => e.id === b.enveloppe) || b.enveloppe === "livret";
  return `<div class="ar-branche t${teinte(b.enveloppe)} ${on ? "ouverte" : ""}" data-k="${h(`${g.id}-${b.cle}`)}"><button class="ar-b" data-a="ra-branche" data-v="${h(b.cle)}" aria-expanded="${on}">${pastille(icone(b.enveloppe), teinte(b.enveloppe), 40)}<span><span class="ar-l1"><b>${h(nom)}</b><em>${eur(b.total)}</em></span><small>${h([b.plateforme, prenom(b.qui), on ? (b.L.length ? pluriel(b.L.length, "ligne") : "vide") : `${N.slice(0, 3).join(", ")}${N.length > 3 ? ` et ${N.length - 3} de plus` : ""}`].filter(Boolean).join(" · "))}</small></span>${ico("chevron-down", 18)}</button>
  ${on ? `<div class="ar-feuilles">${b.L.map((p) => ligne(p)).join("")}${dehors ? "" : `<div class="ra-liens"><button class="lien" data-a="rech-pf" data-v="${h(b.cle)}">Ajouter ici</button>${b.L.length ? `<button class="lien" data-a="portefeuille" data-v="${h(b.cle)}">Ouvrir</button>` : `<button class="lien" data-a="ra-oublier" data-v="${h(b.cle)}">Supprimer</button>`}</div>`}</div>` : ""}</div>`;
}
const ligne = (p, attend = false) => `<button class="ar-f ${attend ? "attend" : ""}" data-k="f-${h(p.id)}" data-a="ra-ligne" data-v="${h(p.id)}" data-prise="pa:${h(p.id)}"><span>${h(p.nom)}<small>${h([attend && p.a.classe === "autre" ? "Type à choisir" : classeDe(p.a).nom !== p.nom ? classeDe(p.a).nom : "", attend ? lieuDit(p.a) || (p.a.classe === "autre" ? "" : "portefeuille à choisir") : "", prenom(p.a.qui)].filter(Boolean).join(" · "))}</small></span><b>${p.inconnue ? "prix à noter" : eur(p.valeur)}</b>${ico("grip-vertical", 16)}</button>`;

// --- ce que la baguette propose ---------------------------------------------------------------------------------------------
/** Le rangement lu dans la réponse d'une IA : la personne le regarde ligne par ligne avant de valider. Faux s'il n'y a rien à changer. */
export function revoirRangement(lus, { demandees = null, chercher = null, net } = {}) {
  const x = proposer(E, lus, { demandees, net }); Object.assign(R, { L: x.L, perdus: x.perdus, non: new Set(), chercher });
  if (!x.L.length && !(chercher && x.perdus.length)) { dire(lus.length ? "Tout est déjà rangé comme ça." : "Aucune ligne n’a trouvé sa place.", lus.length ? {} : { ton: "non" }); return false; }
  if (nav.page !== "rangement") aller("rangement"); vibrer([12, 40, 20]); ouvrir("ra-revue", revue); return true;
}
const sansRedite = (type, lieu) => lieu.split(", ").filter((x) => x && !type.startsWith(x)).join(", ");
const vaVers = (x) => [["type", x.avant.type, x.apres.type], ["lieu", x.avant.lieu, sansRedite(x.apres.type, x.apres.lieu)]].filter(([, a, b]) => b && a !== b).map(([, a, b]) => `<span class="bag-va">${a ? `<s>${h(a)}</s>${ico("arrow-right", 15)}` : ""}<b>${h(b)}</b></span>`).join("") || `<span class="bag-va"><b>${h(x.apres.type)}</b></span>`;
function revue() {
  const n = R.L.filter((x) => !R.non.has(x.id)).length;
  return feuille(R.L.length ? `${pluriel(R.L.length, "ligne")} à ranger` : "Je ne les connais pas", `${R.L.length ? `<p class="doux">Une IA peut se tromper. Éteins ce qui n’est pas bon.</p><div class="liste">${R.L.map((x) => `<div class="mr bag-t" data-k="rr-${h(x.id)}">${inter("rr-oui", !R.non.has(x.id), h(x.nom), { aide: vaVers(x), d: { v: x.id } })}</div>`).join("")}</div>` : ""}
  ${R.perdus.length ? `<p class="aide">${ico("info", 16)} <span>Pas reconnu${R.perdus.length > 1 ? "s" : ""} : ${h(R.perdus.slice(0, 6).map((x) => x.nom).join(", "))}${R.perdus.length > 6 ? "…" : ""}. ${R.chercher ? "Une recherche sur internet peut aider : seuls ces noms partent." : "Range-les à la main, d’un appui long."}</span></p>${R.chercher ? bouton(`Chercher sur internet`, "rr-chercher", { cl: "creux", icone: "globe" }) : ""}` : ""}`, { pied: R.L.length ? bouton(n ? `Ranger ${pluriel(n, "ligne")}` : "Rien à ranger", "rr-ok", { icone: "check", off: !n }) : "" });
}

glisser({ pour: "pa:", prendre: (v) => prendre(v, true), lacher: (b) => faire(b.dataset.a, { ...b.dataset }, b), annuler: () => fermer("ra"), rester: () => { P.glisse = false; rendre(); } });
agir({
  rangement: () => aller("rangement"), "ra-vu": () => maj(() => { E.vus.rangement = 1; }), "ra-tout": (d) => { A.tout = !!d.o; A.autres = new Set(); rendre(); }, "ra-branche": (d) => { if (!A.autres.delete(d.v)) A.autres.add(d.v); vibrer(8); rendre(); },
  "ra-ligne": (d) => prendre(d.v, false),
  "ra-changer": (d) => { const a = E.actifs.find((x) => x.id === d.v); if (!a || !prendre(d.v, false)) return; if (d.o === "quoi" && !(aRanger(a) && a.classe === "autre")) versFamille(classeDe(a).groupe); },
  "ra-pf": (d, el) => { const x = endroits(E).find((y) => y.cle === d.v); if (x) versPortefeuille(x, el); }, "ra-fam": (d) => versFamille(d.v), "ra-neuf": () => { Object.assign(P, { etape: "pf", env: null, chez: "" }); vibrer(8); rendre(); }, "ra-pf-neuf": () => { commencer(null, { etape: "pf", env: null, chez: "" }); ouvrir("ra", vue); },
  "ra-garder": () => { const a = lui(), r = photo(); maj(() => { E.actifs = E.actifs.map((x) => (x.id === a.id ? { ...x, range: true } : x)); E.vus.rangement = 1; }); fermer("ra"); vibrer(); if (!attendus()) pluie(20); dire("D’accord, c’est sa place", { annuler: r }); },
  "ra-type": (d) => { Object.assign(P, { classe: d.v, libre: false }); caler(); vibrer(8); rendre(); }, "ra-libre": () => { P.libre = !P.libre; caler(); vibrer(8); rendre(); }, "ra-nom": (d, el) => { const avant = choisie()?.id; P.nom = el.value; if (choisie()?.id !== avant) { caler(); rendre(); } },
  "ra-env": (d) => { P.env = d.v; vibrer(8); rendre(); }, "ra-chez": (d, el) => { P.chez = el.value; }, "ra-chez-pris": (d) => { P.chez = P.chez === d.v ? "" : d.v; vibrer(8); rendre(); }, "ra-qui": (d) => { P.qui = d.v; vibrer(8); rendre(); },
  "ra-retour": () => { P.etape = "ou"; P.fixe = false; rendre(); }, "ra-creer-pf": (d, el) => creerPortefeuille(el),
  "ra-ok": (d, el) => {
    const c = choisie(); if (!c) { secouer(el); return dire("Dis-moi d’abord ce que c’est.", { ton: "non" }); } const connu = P.libre && classeDitePar(P.nom, classesPour(lui()));
    poser({ classe: c.id, genre: P.libre && !connu ? P.nom.trim() : "", enveloppe: places(c).length ? P.env : null, ...(chezQui(c) ? { plateforme: P.chez.trim() } : {}), qui: P.qui || undefined }, el);
  },
  "ra-modifier": () => { const v = P.id; fermer("ra"); setTimeout(() => faire("actif-modifier", { v }), 240); }, "ra-suppr": () => { const v = P.id; fermer("ra"); setTimeout(() => faire("actif-suppr", { v }), 240); },
  "ra-oublier": (d) => { const r = photo(); maj(() => oublier(E, d.v)); vibrer(); dire("Portefeuille supprimé", { annuler: r }); },
  // Un support d'un type que la liste n'a pas : la personne le nomme, puis remplit la même fiche que les autres.
  "ra-creer": (d) => { Object.assign(P, { groupe: d.v, nom: "" }); ouvrir("ra-genre", genreFeuille); }, "ra-genre-nom": (d, el) => { P.nom = el.value; },
  "ra-genre-ok": (d, el) => { const genre = P.nom.trim(); if (!genre) { secouer(el); return dire("Donne-lui un nom.", { ton: "non" }); } const c = classeDitePar(genre, CLASSES.filter((x) => !x.dette)); fermer("ra-genre"); setTimeout(() => ouvrirNeuf(c ? { classe: c.id } : { classe: classeLibre({ groupe: P.groupe }), genre, nom: genre }), 240); },
  "rr-oui": (d) => { if (!R.non.delete(d.v)) R.non.add(d.v); vibrer(8); rendre(); }, "rr-chercher": () => { const f = R.chercher, ids = new Set(R.perdus.map((x) => x.id)); if (!f) return; fermer("ra-revue"); f(ids); },
  "rr-ok": () => { const L = R.L.filter((x) => !R.non.has(x.id)); if (!L.length) return; const r = photo(); let n = 0; maj(() => { for (const x of L) if (deplacer(E, x.id, x.faire)) n++; E.vus.rangement = 1; noterPatrimoine(); }); const revient = n ? garder(r, { quoi: "Le patrimoine rangé avec ton IA", cle: E.courant }) : r; fermer("ra-revue"); vibrer([10, 30, 14]); pluie(attendus() ? 14 : 30); dire(`${pluriel(n, "ligne")} rangée${n > 1 ? "s" : ""}`, { annuler: revient }); },
});
const genreFeuille = () => feuille("Un autre type", `<p class="doux">La liste n’a pas ce que tu cherches ? Donne-lui son nom, il se rangera avec « ${h(G[P.groupe].nom)} ».</p>${champ("Son type", texte("ra-genre-nom", P.nom, { ph: "Exemple : Club deal", max: 40, focus: true }))}`, { pied: bouton("Continuer", "ra-genre-ok", { icone: "arrow-right" }) });
