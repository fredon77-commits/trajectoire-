// Seizième tour des testeurs : le niveau Expert se mérite, et les chiffres du couple qui a trois comptes. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { nav, faire } from "../app/js/ui.js"; import { mois } from "../app/js/ecrans/mois.js"; import { moisVide } from "../app/js/calculs/budget.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard();
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; }, vue = () => nu(nav.feuilles.filter((x) => !x.sort).at(-1).vue()), saisie = (v) => ({ value: String(v), dataset: {}, closest: () => ({ classList: { toggle() {} } }) });
const ETAPES = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, C = (id, nom, montant, jour, compte = "cc", etat = "avenir") => ({ id, nom, icone: "house", montant, jour, compte, etat });
const base = (cle, p = {}, solde = 30000, le = `${cle}-28`) => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde, soldeLe: le }], charges: [], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: [] }], revenus: [C("r1", "Salaire", 141000, 31)], genere: Date.parse(`${cle}-10T10:00`), etapes: { ...ETAPES }, ...p });
const poser = (L, parcours = "epargne") => { monde("vide", parcours); const T = [L].flat(); Object.assign(E(), { mois: Object.fromEntries(T.map((m) => [m.cle, m])), courant: T[0].cle }); Et.maj(() => {}); return Et.M(); };
const COUPLE = [{ id: "p1", nom: "Pierre", couleur: 0 }, { id: "p7", nom: "Julie", couleur: 1 }, { id: "co", nom: "Commun", couleur: 5, commun: true }], TROIS = (a, b, c) => [["ca", "p1", a], ["cb", "p7", b], ["cj", "co", c]].map(([id, personne, solde]) => ({ id, personne, nom: "Compte courant", solde, soldeLe: "2026-12-28" }));
const J = "2026-12-28";

test("ce qu’il faut avant la paye du mois prochain compte aussi une charge annuelle sans jour, et le dit", async () => {
  const { avantPaye } = await import("../app/js/calculs/epargne.js"), S = (jour) => ({ cle: "2027-01", charges: [C("l", "Loyer", 80000, 5), C("t", "Taxe Exemple", 31200, jour)], revenus: [C("s", "Salaire", 200000, 26)], depenses: [{ id: "d", nom: "Courses", budget: 31000, ops: [] }] }), m = base("2026-12");
  assert.equal(avantPaye(m, S(null)).total, avantPaye(m, S(15)).total, "avec ou sans jour, le même besoin"); assert.equal(avantPaye(m, S(null)).total, 80000 + 31200 + 25000); assert.deepEqual(avantPaye(m, S(null)).sansJour, ["Taxe Exemple"]); assert.equal("sansJour" in avantPaye(m, S(15)), false);
  poser([base("2026-12", { matelas: 20000, revenus: [C("r1", "Salaire", 200000, 5, "cc", "inclus")] }, 200000), { ...S(null), ...{ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], versements: [], genere: null, etapes: {} } }].map((x) => ({ ...moisVide(x.cle), ...x })));
  assert.match(nu(mois()), /En janvier, il te faudra environ 1 362 € avant « Salaire »,.*J’ai compté « Taxe Exemple » dedans : son jour n’est pas noté\./); fin();
});

test("le plan d’épargne d’un foyer à plusieurs comptes demande une fois de quel compte part l’argent, puis s’en souvient", () => {
  poser(base("2026-12", { matelas: 20000, comptes: TROIS(200000, 150000, 90000), revenus: [C("r1", "Salaire", 200000, 5, "ca", "inclus")] })); Et.maj((e) => { e.personnes = structuredClone(COUPLE); e.planCote = [{ id: "x1", nom: "Livret A", montant: 25000 }]; });
  faire("refaire", { v: "x1" }); assert.equal(Et.M().versements.length, 0, "rien n’est noté sans le compte"); assert.match(vue(), /Depuis quel compte \?/); faire("mis-compte", { v: "cb" }); faire("mis-ok", {}, saisie("")); assert.deepEqual(Et.M().versements.map((v) => [v.nom, v.montant, v.compte]), [["Livret A", 25000, "cb"]]); assert.equal(E().planCote[0].compte, "cb");
  Et.maj(() => { Et.M().versements = []; }); assert.match(nu(mois()), /Livret A, depuis Julie · Compte courant/); faire("refaire", { v: "x1" }); assert.equal(Et.M().versements[0].compte, "cb", "le mois d’après, un seul toucher"); assert.match(nu(mois()), /Déjà viré 250 € Encore possible .*Ton plan du mois est fait/); fin();
});

test("un compte commun qui n’aura plus de quoi payer se voit, même quand l’épargne en est partie", () => {
  poser(base("2026-12", { matelas: 0, comptes: TROIS(300000, 200000, 60000), charges: [C("l", "Loyer", 90000, 30, "cj")], depenses: [], revenus: [] })); Et.maj((e) => { e.personnes = structuredClone(COUPLE); });
  assert.match(nu(mois()), /Pour qu’aucun compte ne finisse à découvert\. 150 € de Pierre.*vers Commun.*150 € de Julie.*vers Commun/, "il manque 300 € sur le commun : chacun la moitié"); fin();
});

test("un seul compte chacun : le deuxième salaire prend le prénom, sans le nom du compte", () => {
  poser(base("2026-12", { comptes: TROIS(1000, 1000, 1000), revenus: [C("r1", "Salaire", 200000, 5, "ca")] })); Et.maj((e) => { e.personnes = structuredClone(COUPLE); }); faire("idee", { l: "revenus", n: "Salaire", i: "banknote", ou: "cb" }); assert.equal(Et.M().revenus.at(-1).nom, "Salaire (Julie)"); fin();
});

test("prévu et dépensé, catégorie par catégorie : le même total que le bilan, et un dépassement se lit", () => {
  poser(base("2026-12", { depenses: [{ id: "d1", nom: "Courses", budget: 30000, ops: [{ id: "a", montant: 34000, date: "2026-12-10", inclus: true }] }, { id: "d2", nom: "Essence", budget: 10000, ops: [{ id: "b", montant: 4000, date: "2026-12-11", inclus: true }] }, { id: "d3", nom: "Vide", budget: 0, ops: [] }] })); faire("bl-prevu", {}, {});
  assert.match(vue(), /Prévu et dépensé en décembre 380 € dépensés sur 400 € prévus Courses 340 € sur 300 € 40 € de plus.*Essence 40 € sur 100 € reste 60 €/); assert.doesNotMatch(vue(), /Vide/); assert.equal(Et.B().depense, 38000); fin();
});

test("mis de côté : le total par livret, et une seule part sur 100 €", async () => {
  const { parLivret, moisLus, misParMois, surCent } = await import("../app/js/calculs/tendances.js"), v = (id, nom, montant) => ({ id, nom, montant, date: "2026-11-05", inclus: true }), ach = [{ id: "o", montant: 5000, date: "2026-11-06", inclus: true }];
  poser([base("2026-12", { versements: [v("a", "Livret A", 25000), v("b", "Assurance vie", 15000)], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: ach }] }), base("2026-11", { versements: [v("c", "livret a", 25000), v("d", "", 1000)], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: ach }], revenus: [C("r1", "Salaire", 141000, 1, "cc", "inclus"), { ...C("r2", "Repris", 5000, 9, "cc", "inclus"), repris: true }] })]);
  assert.deepEqual(parLivret(E(), ["2026-11", "2026-12"]).map((x) => [x.nom, x.v]), [["livret a", 50000], ["Assurance vie", 15000], ["", 1000], ["Repris", -5000]]);
  const L = moisLus(E(), J), M = misParMois(L, J), x = L.find((y) => y.cle === "2026-11"); assert.equal(M.L[0].part, surCent(x, { cote: true })?.cote ?? null); const { mesChiffres } = await import("../app/js/ecrans/mes-chiffres.js"); assert.match(nu(mesChiffres()), /Où c’est allé livret a 500 € Assurance vie 150 € Sans nom 10 € Repris/i); fin();
});

// --- Léa : la chasse au trésor, les quêtes et la fin du chemin ---
const { questionsDe } = await import("../app/js/calculs/epreuve.js"), { avancer, relireChemin } = await import("../app/js/calculs/chemin.js"), { passage } = await import("../app/js/ecrans/niveaux.js"), { apprendre, chezToi } = await import("../app/js/ecrans/apprendre.js"), { LECONS } = await import("../app/js/contenu/lecons.js"), { recompenses } = await import("../app/js/ecrans/recompenses.js");
const { moi } = await import("../app/js/ecrans/plus.js"), grandir = () => avancer(moi()).paliers.find((p) => p.id === "grandir").pas.fait;

test("la chasse au trésor : trois questions sur la démo, une seule bonne réponse, et d’autres au prochain essai", () => {
  poser(base("2026-12")); Et.entrerDemo(); const s = Et.avoir(), A = questionsDe("grandir", 0, s), B = questionsDe("grandir", 1, s); assert.deepEqual([A.length, B.length], [3, 3]); assert.notDeepEqual(A.map((x) => x.q), B.map((x) => x.q));
  for (const x of [...A, ...B]) { assert.equal(new Set(x.R.map((r) => r.v)).size, 3, JSON.stringify(x)); assert.ok(x.R[x.bon]); } const t = A.find((x) => x.q === "total"); assert.equal(t.R[t.bon].v, Math.round(s.net / 100)); assert.equal(t.d.brut.v - t.d.dette.v, t.d.net.v);
  const haut = A.find((x) => x.q === "haut"), max = s.lignes.filter((p) => p.cout > 0 && p.latent).sort((a, b) => b.latent - a.latent)[0]; assert.equal(haut.R[haut.bon].v, max.a.nom); assert.deepEqual(questionsDe("grandir", 0), [], "sans démo, pas de question"); Et.quitterDemo(); fin();
});

test("ouvrir la démo ne franchit plus le palier ; trois bonnes réponses, oui, et on retrouve ses chiffres", () => {
  poser(base("2026-12")); Et.maj((e) => { e.chemin = relireChemin({}); }); faire("lancer-demo", {}); faire("demo-quitter", {}); fin(); assert.equal(grandir(), false);
  faire("chasse", {}); assert.ok(Et.enDemo()); assert.match(vue(), /Chasse au trésor .*question 1 sur 3.*Tu peux fermer cette fiche pour chercher.*Chercher dans la démo/i); nav.feuilles = []; faire("chasse-suite", {}); assert.match(vue(), /question 1 sur 3/i, "la même question attend");
  // Une erreur : le palier attend, et d'autres questions viennent.
  const SUITE = { total: /possède vraiment/, dette: /doit-il encore/, haut: /le plus gagné depuis l’achat, en euros/, bas: /le plus perdu/, hautPct: /le plus gagné depuis l’achat, en pourcentage/, basPct: /le plus baissé/ }, B = [0, 1].flatMap((k) => questionsDe("grandir", k, Et.avoir()));
  const repond = (juste) => { const x = B.find((y) => SUITE[y.q].test(vue())), sur = String(x.R[x.bon].v), T = [...nav.feuilles.at(-1).vue().matchAll(/data-a="epreuve-dire" data-v="(\d)"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => nu(m[2])), i = T.findIndex((t) => (/^\d+$/.test(sur) ? t.replace(/\D/g, "") === sur : t.includes(sur))); assert.ok(i >= 0, `${x.q} ${sur} ${T}`); faire("epreuve-dire", { v: String(juste ? i : (i + 1) % 3) }); assert.match(vue(), juste ? /C’est ça/ : /Pas tout à fait/); faire("epreuve-suite", {}); return x.q; };
  const Q1 = [repond(false), repond(true), repond(true)]; assert.match(vue(), /Regarde encore un peu la démo.*Réessayer, avec d’autres questions/); assert.equal(grandir(), false); faire("epreuve", { v: "grandir" }); const Q2 = [repond(true), repond(true), repond(true)]; assert.notDeepEqual(Q1, Q2);
  assert.match(vue(), /Trois bonnes réponses\. Tu sais lire un patrimoine/); faire("epreuve-fin", {}); assert.equal(Et.enDemo(), false, "ses chiffres sont revenus"); assert.equal(Et.M().comptes[0].solde, 30000); assert.equal(grandir(), true); assert.equal(E().vus.chasse, undefined); assert.equal(relireChemin(JSON.parse(JSON.stringify(E().chemin))).epreuves.grandir, J); fin();
});

test("deux quêtes se méritent : la boussole avec un prix d’avant, « Revoir mes charges » avec une charge regardée", () => {
  poser(base("2026-12")); Et.maj((e) => { e.chemin = relireChemin({}); }); assert.equal(passage("boussole"), false); assert.equal(passage("revoir"), false); assert.deepEqual(E().chemin.escales, {}); Et.maj((e) => { e.anciens = { "l|loyer": [{ des: "2025-12", montant: 80000 }] }; e.revoir = { foyer: { enfants: 1 } }; }); passage("boussole"); passage("revoir"); assert.deepEqual(Object.keys(E().chemin.escales), ["boussole"]);
  Et.maj((e) => { e.revoir["c|box"] = { rep: {}, le: J }; }); passage("revoir"); assert.deepEqual(Object.keys(E().chemin.escales).sort(), ["boussole", "revoir"]); fin();
});

test("« Paye-toi en premier » dit le même montant que le mois, jamais celui qui mettrait à court", async () => {
  const { prudenceDe } = await import("../app/js/ecrans/mois.js"); poser([base("2026-12", { matelas: 20000, revenus: [C("r1", "Salaire", 200000, 5, "cc", "inclus")] }, 200000), { ...base("2027-01", { genere: null, etapes: {}, charges: [C("l", "Loyer", 80000, 5)], revenus: [C("s", "Salaire", 200000, 26)] }) }]);
  const id = LECONS.find((l) => /paye-toi en premier/i.test(l.titre)).id, Q = prudenceDe(Et.M(), Et.B()), t = nu(chezToi(id)); assert.ok(Q?.v > 0); assert.ok(t.includes(nu(`${(Q.v / 100).toLocaleString("fr-FR")} €`)), t); assert.match(t, /sans être à court avant ta prochaine paye/); fin();
});

test("au bout du chemin, on s’entraîne encore ; et la page des récompenses dit le niveau tout en haut", () => {
  poser(base("2026-12")); const T = Object.fromEntries(LECONS.map((l) => [l.id, "2026-12-20"])); Et.maj((e) => { e.chemin = { ...relireChemin({}), justes: T, lues: T }; }); assert.match(nu(apprendre()), /Il te reste un pas à faire/); assert.match(nu(recompenses()), /^Mes récompenses Niveau /); fin();
});

test("l’argent mis de côté le mois d’avant reste visible sur Mon mois, dès le deuxième mois", () => {
  const v = [{ id: "a", nom: "Livret A", montant: 5000, date: "2026-11-05", inclus: true }]; poser([base("2026-12", { matelas: 20000, revenus: [C("r1", "Salaire", 141000, 5, "cc", "inclus")] }, 150000), base("2026-11", { versements: v })]); assert.match(nu(mois()), /De côté depuis novembre 50 €/); assert.doesNotMatch(mois(), /data-a="aller" data-v="mes-chiffres"><span>De côté/);
  poser(base("2026-12", { matelas: 20000, versements: v, revenus: [C("r1", "Salaire", 141000, 5, "cc", "inclus")] }, 150000)); assert.doesNotMatch(nu(mois()), /De côté depuis/, "le premier mois, « Déjà mis de côté » suffit"); fin();
});
