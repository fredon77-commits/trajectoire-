// « L'arbre du mois » : toutes les lignes, branche par branche. On reste appuyé sur une ligne, on la glisse sur la bonne branche. Un simple toucher ouvre les mêmes choix.
import { E, M, maj, photo, id, parcours, compteNom, moisNom, deMois } from "../etat.js";
import { basculer, branches, aPlacer, lignes, memes, possibles, relire } from "../calculs/arbre.js";
import { retenable, retenir, plat } from "../calculs/classement.js";
import { accorderLies } from "../calculs/rembourser.js";
import { CATEGORIES } from "../contenu/marchands.js";
import { reconnaitre } from "../pepite/mots.js";
import { importPermis } from "./importer.js";
import "./avec-ia.js";
import { carteManques, carteRanger } from "./mieux-ranger.js";
import { glisser } from "../glisser.js";
import { h, ico, eur, agir, aller, bouton, feuille, ouvrir, fermer, dire, vibrer, pluie, rendre, inter, pastille, pluriel, dateCourte, segments, barre, texte, secouer, faire } from "../ui.js";

const A = { mois: null, compte: null, tout: true, autres: new Set(), plus: new Set() }, P = { id: null, toutes: false, neuf: false, nom: "", glisse: false };
const SANS = { charge: ["receipt", 1], revenu: ["banknote", 3], cote: ["piggy-bank", 4], rien: ["eye-off", 0] }, cap = (t) => t[0].toUpperCase() + t.slice(1), MAX = 60;
const TEINTES = { "shopping-cart": 1, utensils: 7, fuel: 4, "train-front": 3, "heart-pulse": 5, baby: 6, ticket: 2, sofa: 4, shirt: 5, gift: 7, "paw-print": 6, plane: 3 }, teinte = (d) => (d.fin ? 0 : TEINTES[d.icone] ?? 1 + ([...plat(d.nom)].reduce((t, c) => t + c.charCodeAt(0), 0) % 7)), epargne = () => parcours() !== "budget";
// « Alix · Compte courant » : le prénom suffit quand chacun n'a qu'un compte.
const court = (c, m) => { const x = m.comptes.find((y) => y.id === c), p = x && E.personnes.length > 1 && E.personnes.find((y) => y.id === x.personne); return p?.nom && m.comptes.filter((y) => y.personne === x.personne).length === 1 ? p.nom : compteNom(c, m); };
const NOMS = { charge: ["Charge fixe", "revient chaque mois"], revenu: ["Rentrée", "de l’argent reçu"], cote: ["Mis de côté", "pas dépensé"], rien: ["Ne pas compter", "entre tes comptes, par exemple"] };

// Relire tout le mois coûte quelques millièmes de seconde : on ne le refait que si quelque chose a bougé.
let vu = { k: null, x: null };
const lu = (m) => { const k = [E.courant, m.cle, JSON.stringify(E.appris?.marchands || {}).length, (m.releves || []).reduce((t, r) => t + (r.ops || []).length, 0), m.depenses.map((d) => `${d.id}${d.nom}${(d.ops || []).map((o) => o.id + o.montant).join()}`).join(), m.charges.length, m.revenus.length, m.versements?.length].join("|"); if (vu.k !== k) vu = { k, x: new Map([...relire(E, m)].map(([i, o]) => [i, o])) }; return vu.x; };
const cles = (m) => new Map([...lu(m)].filter(([, o]) => o.cle).map(([i, o]) => [i, `${o.cle}|${o.nature}`]));
const laLigne = () => (M() ? lignes(M()).find((l) => l.id === P.id) : null);
// Les lignes du même commerçant, au même endroit : elles vont ensemble.
const pareilles = (m, l) => memes(m, l, cles(m)).filter((x) => x.quoi === l.quoi && x.d === l.d);
const nb = (m) => { const L = lignes(m); return { L, imp: L.filter((l) => l.sig).length, attend: L.filter(aPlacer).length }; };

/** L'entrée de l'arbre, sous « Mes dépenses ». Rien sans ligne. */
export function carteArbre(m) {
  const { L, attend } = nb(m); if (!L.length) return "";
  return `<button class="carte ar-carte" data-k="arbre" data-a="arbre"><span class="ar-mini" aria-hidden="true">${ico("list-tree", 24)}</span><span><b>Voir toutes mes lignes</b><small>${attend ? `${pluriel(attend, "ligne")} à placer sur ${L.length}` : `${pluriel(L.length, "ligne")} ce mois-ci`}</small></span>${ico("chevron-right", 18)}</button>`;
}

export function arbre() {
  const m = M(); if (!m) return `<section class="page-arbre"><h1>Mes lignes</h1><p class="doux">Remplis d’abord ton mois.</p></section>`;
  if (A.mois !== m.cle) Object.assign(A, { mois: m.cle, compte: null, autres: new Set(), plus: new Set() });
  const { L, imp, attend } = nb(m), K = Object.keys(E.mois).sort(), i = K.indexOf(m.cle), saut = (k, ic, dit) => (k ? `<button class="rond" data-a="ar-mois" data-v="${k}" aria-label="${dit} : ${moisNom(k)}">${ico(ic, 20)}</button>` : `<button class="rond" disabled aria-label="${dit}">${ico(ic, 20)}</button>`);
  const seul = K.length < 2, tete = `<div class="ar-tete">${seul ? "" : saut(K[i - 1], "chevron-left", "Mois d’avant")}<h1>Mes lignes ${deMois(m.cle)}</h1>${seul ? "" : saut(K[i + 1], "chevron-right", "Mois d’après")}</div>`;
  if (!L.length) return `<section class="page-arbre">${tete}<div class="etat-vide">${pastille("list-tree", 3, 72)}<h2>Aucune ligne pour l’instant</h2><p class="doux">Importe un relevé ou note une dépense : chaque ligne vient se poser ici, au bon endroit.</p>${bouton("Importer mes documents", "importer", { icone: "file-up", d: { v: "releve" } })}${bouton("Noter une dépense", "op-neuve", { cl: "creux", icone: "plus" })}</div></section>`;
  const V = L.filter((l) => !A.compte || l.compte === A.compte), B = branches(m, V), C = m.comptes.filter((c) => L.some((l) => l.compte === c.id)), place = L.length - attend;
  const G = [["sort", "Ce qui sort"], ["entre", "Ce qui rentre"], ["hors", "À part"]].map(([g, t]) => [g, t, B.filter((b) => b.groupe === g)]).filter((x) => x[2].length), max = Math.max(1, ...B.filter((b) => b.groupe === "sort").map((b) => Math.abs(b.total)));
  return `<section class="page-arbre">${tete}
  ${E.vus.arbre ? "" : `<div class="ar-geste" data-k="geste"><span class="ar-doigt" aria-hidden="true"><i>${ico("receipt", 16)}</i>${ico("hand", 24)}</span><p><b>Reste appuyé sur une ligne, puis glisse-la au bon endroit.</b> Ou touche-la, c’est pareil.</p><button class="rond sobre" data-a="ar-vu" aria-label="J’ai compris">${ico("x", 18)}</button></div>`}
  ${imp ? `<div class="ar-jauge">${barre((place / L.length) * 100, { cl: attend ? "" : "vert", nom: `${place} lignes placées sur ${L.length}` })}<p>${attend ? `<b>${place} lignes sur ${L.length}</b> ont trouvé leur place. ${attend > 1 ? `Il en reste ${attend}.` : "Plus qu’une."}` : `${ico("circle-check", 18)} <b>Toutes tes lignes sont à leur place.</b>`}</p></div>` : ""}
  ${carteRanger(m)}${importPermis() ? carteManques(m) : ""}
  <div class="ar-outils">${C.length > 1 ? `<div class="puces comptes">${[[null, "Tous les comptes"], ...C.map((c) => [c.id, court(c.id, m)])].map(([v, t]) => `<button class="puce ${A.compte === v ? "on" : ""}" aria-pressed="${A.compte === v}" data-a="ar-compte" data-v="${v ?? ""}">${h(t)}</button>`).join("")}</div>` : ""}
  ${segments("ar-tout", [["1", "Toutes les lignes"], ["", "En résumé"]], A.tout ? "1" : "", { nom: "Affichage" })}</div>
  <div class="ar-arbre">${G.map(([g, t, X]) => `<div class="ar-groupe" data-k="g-${g}"><h2 class="ar-noeud"><span>${t}</span><b>${eur(Math.abs(X.reduce((s, b) => s + b.total, 0)))}</b></h2>${X.map((b) => branche(m, b, max)).join("")}</div>`).join("")}</div>
  ${bouton("Importer d’autres relevés", "importer", { cl: "creux", icone: "file-up", d: { v: "releve" } })}</section>`;
}
const ouverteOuNon = (b) => A.tout !== A.autres.has(b.cle);
function branche(m, b, max) {
  const on = ouverteOuNon(b), [ic, t] = b.d ? [b.d.icone || "tag", teinte(b.d)] : SANS[b.quoi], N = [...new Set(b.L.map((l) => l.nom))], reste = b.L.filter(aPlacer).length, V = A.plus.has(b.cle) ? b.L : b.L.slice(0, MAX), prevues = b.quoi === "charge" ? m.charges.filter((c) => c.montant > 0 && !b.L.some((l) => l.x === c)).length : 0;
  return `<div class="ar-branche t${t} ${on ? "ouverte" : ""}" data-k="${h(b.cle)}"><button class="ar-b" data-a="ar-branche" data-v="${h(b.cle)}" aria-expanded="${on}">${pastille(ic, t, 40)}<span><span class="ar-l1"><b>${h(b.nom)}</b><em>${b.d && b.total > 0 ? eur(b.total, { signe: true }) : eur(Math.abs(b.total))}</em></span>${b.groupe === "sort" ? barre((Math.abs(b.total) / max) * 100) : ""}<small>${on ? `${pluriel(b.L.length, "ligne")}${reste ? `, ${reste} à placer` : ""}` : h(N.slice(0, 3).join(", ")) + (N.length > 3 ? ` et ${N.length - 3} autre${N.length > 4 ? "s" : ""}` : "")}</small></span>${ico("chevron-down", 18)}</button>
  ${on ? `<div class="ar-feuilles">${V.map((l) => feuilleDe(m, l)).join("")}${V.length < b.L.length ? `<button class="lien" data-a="ar-plus" data-v="${h(b.cle)}">Voir les ${b.L.length - V.length} autres</button>` : ""}${prevues ? `<button class="lien" data-a="etape" data-v="charges">${prevues > 1 ? `${prevues} charges prévues ne sont` : "Une charge prévue n’est"} pas encore sur un relevé</button>` : ""}</div>` : ""}</div>`;
}
const feuilleDe = (m, l) => `<button class="ar-f ${aPlacer(l) ? "attend" : ""}" data-k="f-${h(l.id)}" data-a="ar-ligne" data-v="${h(l.id)}"${l.lie ? "" : ` data-prise="${h(l.id)}"`}><span>${h(l.nom)}<small>${[l.date ? dateCourte(l.date) : "", m.comptes.length > 1 ? h(court(l.compte, m)) : "", l.x && plat(l.x.nom) !== plat(l.nom) && l.quoi !== "cote" ? h(l.x.nom) : "", l.main ? "noté à la main" : ""].filter(Boolean).join(" · ")}</small></span><b class="${l.montant > 0 ? "plus" : ""}">${l.montant > 0 ? eur(l.montant, { signe: true }) : eur(-l.montant)}</b>${l.lie ? "" : ico("grip-vertical", 16)}</button>`;

// --- où va cette ligne : toutes les branches d'un coup, à toucher ou à viser du doigt ------------------------------------
const but = (v, ic, t, nom, sous, ici) => `<button class="ar-but ${ici ? "ici" : ""}" data-k="b-${h(v)}" data-a="ar-poser" data-v="${h(v)}" data-but="1"${ici ? ' aria-current="true"' : ""}>${pastille(ic, t, 42)}<b>${h(nom)}</b><small>${ici ? "elle est ici" : sous}</small></button>`;
function ouFeuille() {
  const m = M(), l = laLigne(); if (!l) return feuille("Ligne déplacée", ""); const S = pareilles(m, l), n = S.length + 1, dedans = `<span>${h(l.nom)}<small>${[l.date ? dateCourte(l.date) : "", m.comptes.length > 1 ? h(court(l.compte, m)) : ""].filter(Boolean).join(" · ")}</small></span><b>${eur(l.montant, { signe: true })}</b>`, change = !P.glisse && !P.neuf && (l.quoi === "depense" || (l.x && l.quoi !== "cote")), ligne = change ? `<button class="ar-tenue" data-k="ar-tenue" data-a="ar-ouvrir" aria-label="Modifier ou supprimer ${h(l.nom)}, ${eur(l.montant)}">${dedans}${ico("pencil", 18)}</button>` : `<div class="ar-tenue">${dedans}</div>`;
  if (P.neuf) return feuille("Une nouvelle catégorie", `${ligne}<label class="champ"><span class="et">Son nom</span>${texte("ar-nom", P.nom, { ph: "Exemple : Animaux", max: 30, focus: true, nom: "Nom de la catégorie" })}</label><div class="puces">${neuves(m).map((c) => `<button class="puce" data-a="ar-neuf-ok" data-v="${h(c.nom)}">${ico(c.icone, 16)}${h(c.nom)}</button>`).join("")}</div>`, { pied: bouton("Créer et ranger", "ar-neuf-ok", { icone: "check" }) + bouton("Retour", "ar-neuf-non", { cl: "creux" }) });
  const postes = m.depenses.map((d) => but(`d:${d.id}`, d.icone || "tag", teinte(d), d.nom, eur((d.ops || []).reduce((t, o) => t + o.montant, 0), { rond: true }), l.d === d)), autres = possibles(l, { epargne: epargne() }).map((q) => but(q, SANS[q][0], SANS[q][1], NOMS[q][0], NOMS[q][1], l.quoi === q));
  if (l.quoi === "cote" && !autres.some((x) => x.includes('data-v="cote"'))) autres.push(but("cote", ...SANS.cote, ...NOMS.cote, true));
  return feuille("Où va cette ligne ?", `${ligne}${S.length ? inter("ar-toutes", P.toutes, `Les ${n} lignes « ${h(l.nom)} »`, { aide: P.toutes ? "Et je ferai pareil au prochain import." : "Pour l’instant, seulement celle-ci." }) : ""}
  <div class="ar-grille">${postes.join("")}<button class="ar-but neuf" data-k="b-neuf" data-a="ar-neuf" data-but="1"><span class="pastille" style="--t:42px">${ico("plus", 21)}</span><b>Nouvelle catégorie</b><small>à toi de la nommer</small></button></div>${autres.length ? `<div class="ar-grille ar-bas">${autres.join("")}</div>` : ""}`, { pied: change ? bouton("Modifier ou supprimer", "ar-ouvrir", { cl: "creux", icone: "pencil" }) : "" });
}
const neuves = (m) => ["sante", "enfants", "loisirs", "maison", "vetements", "animaux", "cadeaux", "vacances", "voiture", "beaute"].map((k) => CATEGORIES[k]).filter((c) => !m.depenses.some((d) => plat(d.nom) === plat(c.nom)));
const prendre = (v, glisse) => { const m = M(), l = m && lignes(m).find((x) => x.id === v); if (!l) return false; Object.assign(P, { id: v, neuf: false, nom: "", glisse }); const S = pareilles(m, l); P.toutes = S.length > 0 && aPlacer(l); ouvrir("ar-ou", ouFeuille, { sur: () => ({ enveloppe: l.d?.id, ligne: l.o?.id, liste: "ops" }) }); return { nom: l.nom, montant: l.montant > 0 ? eur(l.montant, { signe: true }) : eur(-l.montant), n: P.toutes ? S.length + 1 : 1 }; };
const cibleDe = (v) => (v.startsWith("d:") ? { quoi: "depense", id: v.slice(2) } : { quoi: v }), motDe = (c, r) => (c.quoi === "depense" ? `dans « ${r.avec} »` : c.quoi === "charge" ? (r.avec ? `avec ta charge « ${r.avec} »` : "dans tes charges fixes") : c.quoi === "revenu" ? (r.avec ? `avec « ${r.avec} »` : "dans tes rentrées") : c.quoi === "cote" ? "dans ce que tu mets de côté" : "à part, sans compter");

function poser(cible, el) {
  const m0 = M(), l = laLigne(); if (!l) return fermer("ar-ou");
  if (cible.quoi === "depense" ? l.d && (cible.id ? l.d.id === cible.id : plat(l.d.nom) === plat(cible.nom)) : l.quoi === cible.quoi) { // « elle est ici » : c'est bien sa place
    if (!aPlacer(l)) return fermer("ar-ou"); const r = photo(), T = P.toutes ? [l, ...pareilles(m0, l)] : [l]; maj(() => { const I = new Set(T.map((x) => x.id)); for (const d of M().depenses) for (const o of d.ops || []) if (I.has(o.id)) o.garder = true; }); vibrer(); fermer("ar-ou"); return dire("D’accord, c’est sa place", { annuler: r });
  }
  const S = pareilles(m0, l), o = lu(m0).get(l.id), T = P.toutes ? [l, ...S] : [l], r = photo(), reste = S.length && !P.toutes ? S.map((x) => x.id) : [], glisse = P.glisse; let R = null, n = 0;
  const retenu = !reste.length && o && retenable(o);
  maj(() => {
    const m = M(); for (const x of T) { const y = basculer(m, x.id, R?.poste ? { quoi: "depense", id: R.poste } : cible, { neuf: id }); if (y) { R ??= y; n++; accorderLies(E, E.courant, x.id); } }
    if (R && retenu) apprendre(o, cible, R, m); E.vus.arbre = 1;
  });
  fermer("ar-ou"); if (!R) return; vibrer([10, 30, 14]); if (!nb(M()).attend && nb(m0).attend) pluie(30); else if (aPlacer(l)) pluie(10, el);
  const mot = `${n > 1 ? `${n} lignes rangées` : `« ${R.nom} » rangé`} ${motDe(cible, R)}${retenu ? ". Je ferai pareil la prochaine fois" : ""}`; dire(mot, { annuler: r });
  // Glissée seule alors que d'autres lui ressemblent : on le propose, une fois.
  if (glisse && reste.length) { Object.assign(P, { suite: { ids: reste, cible: R.poste ? { quoi: "depense", id: R.poste } : cible, R, o, nom: R.nom } }); setTimeout(() => ouvrir("ar-suite", suiteFeuille, { petite: true }), 380); }
}
const apprendre = (o, cible, R, m) => { const d = R.poste && m.depenses.find((x) => x.id === R.poste); E.appris = retenir(E.appris || { marchands: {}, formats: {} }, o, d ? { genre: o.montant > 0 ? "remboursement" : "depense", nom: d.nom, icone: d.icone } : cible.quoi === "charge" ? { genre: "charge", nom: R.avec || R.nom } : cible.quoi === "revenu" ? { genre: "revenu", nom: R.avec || R.nom } : cible.quoi === "cote" ? { genre: "epargne" } : { genre: o.nature === "virement" ? "virement-interne" : "a-ignorer" }); };
function suiteFeuille() { const s = P.suite, n = s?.ids.length || 0; return feuille(n > 1 ? `Et les ${n} autres ?` : "Et l’autre ?", `<p class="doux">${n > 1 ? `Il y a ${n} autres lignes` : "Il y a une autre ligne"} « ${h(s?.nom)} » là d’où elle vient.</p>`, { pied: bouton(n > 1 ? "Les ranger aussi" : "La ranger aussi", "ar-suite-ok", { icone: "check" }) + bouton("Non, juste celle-ci", "fermer", { cl: "creux" }) }); }

glisser({ prendre: (v) => prendre(v, true), lacher: (b) => { if (b.dataset.a === "ar-neuf") return faire("ar-neuf", {}); poser(cibleDe(b.dataset.v), b); }, annuler: () => fermer("ar-ou"), rester: () => { P.glisse = false; rendre(); } });
agir({
  arbre: (d) => { if (d?.v === "import") Object.assign(A, { mois: null, tout: true }); aller("arbre"); }, "ar-vu": () => maj(() => { E.vus.arbre = 1; }), "ar-mois": (d) => { if (E.mois[d.v]) maj(() => { E.courant = d.v; }); }, "ar-compte": (d) => { A.compte = d.v || null; rendre(); },
  "ar-tout": (d) => { A.tout = !!d.o; A.autres = new Set(); rendre(); }, "ar-branche": (d) => { if (!A.autres.delete(d.v)) A.autres.add(d.v); vibrer(8); rendre(); }, "ar-plus": (d) => { A.plus.add(d.v); rendre(); },
  "ar-ligne": (d) => { const l = lignes(M()).find((x) => x.id === d.v); if (l?.lie || (l?.main && l.quoi === "depense" && l.o)) return faire("op-ouvrir", { v: l.o.id, e: l.d.id }); prendre(d.v, false); }, "ar-toutes": () => { P.toutes = !P.toutes; vibrer(8); rendre(); },
  "ar-poser": (d, el) => poser(cibleDe(d.v), el),
  "ar-neuf": () => { P.neuf = true; P.nom = ""; rendre(); }, "ar-neuf-non": () => { P.neuf = false; rendre(); }, "ar-nom": (d, el) => { P.nom = el.value; },
  "ar-neuf-ok": (d, el) => { const nom = (d.v || P.nom).trim(); if (!nom) { secouer(el); return dire("Donne-lui un nom.", { ton: "non" }); } const c = Object.values(CATEGORIES).find((x) => plat(x.nom) === plat(nom)); poser({ quoi: "depense", nom: cap(nom), icone: c?.icone || reconnaitre(nom, "depenses")?.icone || "tag" }, el); },
  "ar-ouvrir": () => { const l = laLigne(); fermer("ar-ou"); if (!l) return; setTimeout(() => (l.quoi === "depense" ? faire("op-ouvrir", { v: l.o.id, e: l.d.id }) : faire("ligne-ouvrir", { l: l.quoi === "charge" ? "charges" : "revenus", v: l.x.id })), 240); },
  "ar-suite-ok": () => { const { ids, cible, R, o } = P.suite, r = photo(); let n = 0; maj(() => { const m = M(); for (const i of ids) if (basculer(m, i, cible)) { n++; accorderLies(E, E.courant, i); } if (o && retenable(o)) apprendre(o, cible, R, m); }); fermer("ar-suite"); vibrer(); dire(`${pluriel(n, "autre ligne", "autres lignes")} rangée${n > 1 ? "s" : ""}. Je ferai pareil la prochaine fois`, { annuler: r }); },
});
