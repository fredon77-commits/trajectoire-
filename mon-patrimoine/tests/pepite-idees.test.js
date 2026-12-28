import test from "node:test";
import assert from "node:assert/strict";
import { idees, choisir, ouvertes, vue, plusTard, plusJamais, prevoir } from "../app/js/pepite/idees.js";
import { moisVide, bilan, virer, marquer, mettreBudget, moisSuivant } from "../app/js/calculs/budget.js";

const le = (j, h = 10, mois = 2) => new Date(2027, mois, j, h); // mars 2027
const CLE = "2027-03", OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const mois = (x = {}) => ({ ...moisVide(CLE), etapes: { ...OK }, genere: +le(1), matelas: 20000, comptes: [{ id: "a", personne: "p", nom: "Compte courant", solde: 150000 }], ...x });
const etat = (x = {}, plus = {}) => ({ parcours: "epargne", courant: CLE, personnes: [{ id: "p", nom: "Alix" }], mois: { [CLE]: mois(x) }, actifs: [], histo: [], reglages: {}, ...plus });
const charge = (id, nom, montant, jour, plus = {}) => ({ id, nom, icone: "receipt", montant, jour, compte: "a", etat: "avenir", ...plus });
const poste = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, compte: "a", ops: ops.map(([montant, j], i) => ({ id: id + i, montant, date: `${CLE}-${String(j).padStart(2, "0")}` })) });
const paye = { id: "r", nom: "Salaire", montant: 180000, compte: "a", etat: "inclus", jour: 1 };
const de = (L, s) => L.find((x) => x.sujet === s);

test("rien à dire sans parcours ou sans mois", () => {
  assert.deepEqual(idees({ ...etat(), parcours: null }, le(10)), []);
  assert.deepEqual(idees({ ...etat(), courant: null }, le(10)), []);
});

test("mois à remplir : une seule idée, la première étape rouge, avec un bouton qui ouvre Pépite", () => {
  const E = etat({ genere: null, etapes: { comptes: 1, revenus: 1 }, charges: [] }), L = idees(E, le(2));
  assert.equal(L.length, 1); assert.deepEqual(L[0].action, ["pepite", { sujet: "charges" }]);
  E.mois[CLE].etapes.charges = 1; assert.equal(idees(E, le(2))[0].id, L[0].id, "l'étape suivante n'est pas une nouvelle idée"); assert.deepEqual(idees(E, le(2))[0].action, ["pepite", { sujet: "depenses" }]);
  const r = etat({ genere: null, etapes: { comptes: 1, charges: 1, depenses: 1 }, revenus: [{ ...paye, etat: null }] }); assert.deepEqual(idees(r, le(2))[0].action, ["etape", { v: "revenus" }]);
  assert.deepEqual(idees(etat({ genere: null }), le(2)), [], "tout est vert : le bouton Générer suffit");
});

test("charge de demain et compte trop juste : le virement proposé suffit", () => {
  const C = [{ id: "a", personne: "p", nom: "Compte courant", solde: 41200 }, { id: "b", personne: "p", nom: "Compte joint", solde: 90000 }];
  const E = etat({ comptes: C, charges: [charge("l", "Loyer", 60000, 11)] }), x = de(idees(E, le(10)), "trop-juste");
  assert.deepEqual(x.action, ["virer", { de: "b", vers: "a", m: 18800 }]); assert.match(x.titre, /demain/); assert.match(x.texte, /188/);
  const apres = virer(E.mois[CLE], { de: "b", vers: "a", montant: 18800 }, "v"); assert.equal(de(idees({ ...E, mois: { [CLE]: apres } }, le(10)), "trop-juste"), undefined, "une fois viré, l'alerte disparaît");
  assert.equal(de(idees(E, le(5)), "trop-juste"), undefined, "trop tôt"); assert.match(de(idees(E, le(8)), "trop-juste").titre, /dans 3 jours/); assert.match(de(idees(E, le(11)), "trop-juste").titre, /aujourd’hui/);
  assert.equal(de(idees(etat({ comptes: C, charges: [charge("l", "Loyer", 60000, 11)], revenus: [{ ...paye, etat: "avenir", jour: 11 }] }), le(10)), "trop-juste"), undefined, "la paye arrive avant");
});
test("charge de demain : sans autre compte assez rempli, pas de virement inventé", () => {
  const C = [{ id: "a", personne: "p", nom: "Compte courant", solde: 41200 }, { id: "b", personne: "p", nom: "Autre", solde: 90000 }];
  assert.equal(de(idees(etat({ comptes: [C[0]], charges: [charge("l", "Loyer", 60000, 11)] }), le(10)), "trop-juste").action[0], "fiche-aide");
  assert.equal(de(idees(etat({ comptes: C, charges: [charge("l", "Loyer", 60000, 11), charge("x", "Crédit", 85000, 12, { compte: "b" })] }), le(10)), "trop-juste").action[0], "fiche-aide", "l'autre compte en a besoin pour lui");
});
test("ce qui est déjà payé ou noté compte dans le solde du jour", () => {
  const E = etat({ comptes: [{ id: "a", personne: "p", nom: "Compte courant", solde: 70000 }], charges: [charge("l", "Loyer", 60000, 11), charge("t", "Téléphone", 2000, 3, { etat: "passe" })], depenses: [poste("c", "Courses", 30000, [[9000, 4]])] });
  assert.match(de(idees(E, le(10)), "trop-juste").texte, /manquerait 10\s€/); // 700 - 20 - 90 = 590
});

test("revenu attendu : Pépite invite à recopier le solde, elle ne coche rien elle-même", () => {
  const E = etat({ revenus: [{ ...paye, etat: "avenir", jour: 5 }] }), x = de(idees(E, le(7)), "retard");
  assert.deepEqual(x.action, ["soldes", {}]); assert.match(x.texte, /le 5.*recopie ton solde/); assert.equal(de(idees(E, le(4)), "retard"), undefined);
  const m = E.mois[CLE]; m.revenus = m.revenus.map((r) => marquer(m, r, true)); assert.equal(de(idees(E, le(7)), "retard"), undefined);
});
test("charges dont le jour est passé : toutes proposées ensemble", () => {
  const x = de(idees(etat({ charges: [charge("l", "Loyer", 60000, 3), charge("t", "Téléphone", 1200, 5), charge("z", "Eau", 2000, 25)] }), le(10)), "charges-passees");
  assert.deepEqual(x.action, ["soldes", {}]); assert.match(x.titre, /^2 charges/); const m = etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 1, soldeLe: `${CLE}-09` }], charges: [charge("l", "Loyer", 60000, 3), charge("t", "Téléphone", 1200, 5)] }); assert.equal(de(idees(m, le(10)), "charges-passees"), undefined, "le solde a été recopié depuis : rien à redire");
});

test("poste qui file : dit le vrai budget par jour", () => {
  const x = de(idees(etat({ depenses: [poste("c", "Courses", 40000, [[15000, 3], [13000, 9]])] }), le(12)), "vite");
  assert.match(x.texte, /280.*400.*le 12.*6\s€ par jour/); // 120 € sur 20 jours
  assert.equal(de(idees(etat({ depenses: [poste("c", "Courses", 40000, [[9000, 3], [6000, 9]])] }), le(12)), "vite"), undefined, "rythme normal");
  assert.equal(de(idees(etat({ depenses: [poste("c", "Courses", 40000, [[28000, 3]])] }), le(12)), "vite"), undefined, "un seul gros achat n'est pas un rythme");
});
test("poste qui déborde, matelas entamé : Pépite montre, elle ne change aucun budget toute seule", () => {
  assert.deepEqual(de(idees(etat({ depenses: [poste("c", "Courses", 30000, [[20000, 3], [12400, 9]]), poste("l", "Loisirs", 10000, [[2000, 4]])] }), le(12)), "depasse").action, ["env", { v: "c" }]);
  assert.deepEqual(de(idees(etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 30000 }], depenses: [poste("l", "Loisirs", 18000)] }), le(10)), "matelas").action, ["etape", { v: "depenses" }]);
});

test("épargne : seulement quand tout est rentré, et le montant est celui du bilan", () => {
  const x = { revenus: [paye], charges: [charge("l", "Loyer", 60000, 28)] }, E = etat(x), i = de(idees(E, le(10)), "epargne"); assert.ok(i);
  assert.ok(i.texte.replace(/\s/g, "").includes(`${bilan(E.mois[CLE]).resteAPlacer / 100}€`)); assert.deepEqual(i.action, ["mis-neuf", {}]);
  assert.equal(de(idees(etat({ ...x, revenus: [{ ...paye, etat: "avenir" }] }), le(10)), "epargne"), undefined);
  assert.equal(de(idees(etat(x, { parcours: "patrimoine" }), le(10)), "epargne").action[0], "vers-plan");
  assert.equal(de(idees(etat({ ...x, revenus: [{ ...paye, jour: undefined }] }), le(10)), "epargne").action[0], "mis-neuf", "sans le jour de la paye aussi : on ne garde plus rien pour le mois d’après");
});
test("épargne gelée : elle n'est pas encore partie du compte, et l'écran gère déjà le manque", () => {
  const E = etat({ gel: 60000, revenus: [paye], charges: [charge("l", "Loyer", 60000, 11)] }), L = idees(E, le(10)); assert.equal(de(L, "trop-juste"), undefined); assert.equal(de(L, "rouge"), undefined);
  const F = etat({ gel: 100000, revenus: [paye], charges: [charge("l", "Loyer", 60000, 28)] }), K = idees(F, le(10)); assert.ok(bilan(F.mois[CLE]).gelManque > 0); for (const s of ["rouge", "matelas", "epargne"]) assert.equal(de(K, s), undefined, s);
});
test("parcours Budget : jamais un mot d'épargne, de matelas ni de placement", () => {
  const cas = [etat({ genere: null, etapes: {} }), etat({ genere: null, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, matelas: null }), etat({ revenus: [paye], comptes: [{ id: "a", personne: "p", nom: "C", solde: 15000 }], depenses: [poste("c", "Courses", 14000, [[12000, 3], [2500, 5]])] }), etat({ revenus: [paye] }, { actifs: [{ id: "x", classe: "livret-a", valeur: 2295000 }], histo: [{ d: "2026-01-01", net: 1 }] })];
  for (const E of cas) for (let j = 1; j <= 31; j++) for (const x of idees({ ...E, parcours: "budget" }, le(j), { notifs: true })) assert.doesNotMatch(`${x.titre} ${x.texte} ${x.bouton}`, /[ée]pargn|matelas|livret|plac[eé]|mettre de c[ôo]t[ée]|patrimoine|versement/i);
});

test("mois qui coince : l'écran le dit déjà, Pépite n'ajoute que ce qui presse", () => {
  const E = etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 10000 }], charges: [charge("l", "Loyer", 60000, 11)], depenses: [poste("c", "Courses", 30000, [[31000, 3]]), poste("l2", "Loisirs", 9000)] }), L = idees(E, le(10));
  assert.ok(de(L, "rouge").dit); for (const s of ["depasse", "vite", "matelas", "epargne", "bravo"]) assert.equal(de(L, s), undefined, s);
  assert.equal(choisir(L, null, { maintenant: le(10) }).sujet, "trop-juste");
});
test("mois suivant, charge en hausse, bonne nouvelle, oubli", () => {
  const E = etat({ charges: [charge("s", "Streaming", 1399, null)], revenus: [paye] }), m2 = { ...moisSuivant(E.mois[CLE], "2027-04"), genere: +le(1, 10, 3), etapes: OK, comptes: [{ id: "a", personne: "p", nom: "C", solde: 200000 }], charges: [charge("s", "Streaming", 1599, null)], revenus: [paye] };
  assert.equal(de(idees(E, le(24)), "mois-suivant"), undefined); assert.equal(de(idees(E, le(31)), "mois-suivant"), undefined, "pas avant le 1er : sans les soldes de ce jour-là, il ne mène à rien"); assert.deepEqual(de(idees(E, le(3, 10, 3)), "mois-suivant").action, ["nouveau-mois", { v: "2027-04" }]);
  const F = { ...E, courant: "2027-04", mois: { ...E.mois, "2027-04": m2 } }, L = idees(F, le(16, 10, 3)); assert.equal(de(L, "hausse"), undefined, "« a augmenté » contredisait la réponse déjà donnée dans l’étape"); assert.equal(de(L, "bravo").action, null); assert.equal(de(idees(F, le(10, 10, 3)), "bravo"), undefined);
  const O = etat({ depenses: [poste("c", "Courses", 40000, [[2000, 3]])] }); assert.equal(de(idees(O, le(7)), "oubli"), undefined); assert.match(de(idees(O, le(8)), "oubli").texte, /3 mars/);
});
test("patrimoine : livret plein sans proposer un autre placement, versements", () => {
  const plan = { valide: true, lignes: [{ id: "1", nom: "A", montant: 5000 }, { id: "2", nom: "B", montant: 10000 }, { id: "3", nom: "C", montant: 4000, fait: true }] };
  const E = etat({ plan }, { parcours: "patrimoine", actifs: [{ id: "x", classe: "livret-a", nom: "Livret A", valeur: 2295000 }, { id: "y", classe: "ldds", nom: "LDDS", valeur: 300000 }], histo: [{ d: "2027-01-20", net: 1 }] }), L = idees(E, le(12));
  assert.match(de(L, "livret-plein").texte, /ne prend plus de versement.*c’est toi qui choisis/); assert.doesNotMatch(de(L, "livret-plein").texte, /LDDS|€/); assert.match(de(L, "versement").texte, /150/);
  assert.equal(choisir(L, null, { page: "patrimoine", maintenant: le(12) }).sujet, "versement"); assert.deepEqual(L.filter((x) => x.pages.includes("mois") && x.sujet === "livret-plein"), []);
});

test("œil fermé : plus un seul montant de la personne", () => {
  const E = etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 41200 }, { id: "b", personne: "p", nom: "D", solde: 90000 }], charges: [charge("l", "Loyer", 60000, 13)], depenses: [poste("c", "Courses", 40000, [[15000, 3], [13000, 9]]), poste("d", "Loisirs", 5000, [[6000, 3]])], revenus: [paye] }, { reglages: { discret: true } });
  const L = idees(E, le(12)); assert.ok(L.length >= 3); for (const x of L.filter((y) => y.sujet !== "oubli")) assert.doesNotMatch(x.texte, /\d[\d\s,]*€/, x.sujet);
});
test("un titre ne porte jamais de montant, et chaque idée est complète", () => {
  const E = etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 41200 }, { id: "b", personne: "p", nom: "D", solde: 90000 }], charges: [charge("l", "Loyer", 60000, 13), charge("t", "Box", 2500, 2)], depenses: [poste("c", "Courses", 40000, [[15000, 3], [13000, 9]]), poste("d", "Loisirs", 5000, [[6000, 3]])], revenus: [{ ...paye, etat: "avenir", jour: 4 }] });
  for (let j = 1; j <= 31; j++) for (const x of idees(E, le(j), { notifs: true })) { assert.doesNotMatch(x.titre, /€/); assert.ok(x.titre && x.texte && x.bouton && x.silence > 0 && x.poids && ["content", "inquiet", "fete"].includes(x.humeur)); assert.doesNotMatch(`${x.titre}${x.texte}`, /undefined|NaN|null|—/); }
});

test("rythme : une nouvelle idée par jour, l'urgence passe quand même", () => {
  const A = { id: "a", sujet: "sa", poids: 60, silence: 5, pages: ["mois"] }, B = { id: "b", sujet: "sb", poids: 50, silence: 5, pages: ["mois"] }, U = { id: "u", sujet: "su", poids: 95, silence: 1, pages: ["mois"] };
  let v = null; const quoi = (L, j, o = {}) => choisir(L, v, { maintenant: le(j), ...o })?.id;
  assert.equal(quoi([A, B], 1), "a"); v = vue(v, A, le(1)); assert.equal(quoi([A, B], 1), "a", "elle reste là");
  v = plusTard(v, A, le(1)); assert.equal(quoi([A, B], 1), undefined, "pas une autre le même jour"); assert.equal(quoi([A, B], 1, { niveau: "presente" }), "b"); assert.equal(quoi([U, A, B], 1), "u");
  assert.equal(quoi([A, B], 2), "b"); assert.equal(quoi([A], 5), undefined); assert.equal(quoi([A], 6), "a");
  assert.equal(quoi([A, B, U], 9, { niveau: "discrete" }), undefined); v = plusJamais(v, B); assert.equal(quoi([B], 9), undefined); assert.deepEqual(ouvertes([A, B], v), [A]);
  const A2 = { ...A, id: "a2" }, w = vue(null, A, le(1)); assert.equal(choisir([A2], w, { maintenant: le(1), niveau: "presente" }), null, "même sujet, même jour : non");
});
test("une idée ignorée trois jours se tait d'elle-même, sans disparaître sous les yeux", () => {
  const A = { id: "a", sujet: "sa", poids: 60, silence: 5, pages: ["mois"] }; let v = null; const la = (j) => !!choisir([A], v, { maintenant: le(j) });
  for (const j of [1, 2, 3]) { assert.ok(la(j)); v = vue(v, A, le(j)); v = vue(v, A, le(j, 20)); assert.ok(la(j)); } assert.ok(!la(4)); assert.ok(!la(7)); assert.ok(la(8));
});

test("notifications : prévues à l'avance, sans montant, une par jour, et jamais ce qu'on a refusé", () => {
  const E = etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 41200 }], charges: [charge("l", "Loyer", 60000, 15)], revenus: [{ ...paye, etat: "avenir", jour: 20 }] });
  const L = prevoir(E, le(9), null); assert.equal(L[0].sujet, "trop-juste"); assert.equal(L[0].quand.getDate(), 12); assert.equal(L[0].quand.getHours(), 18); assert.ok(L.some((x) => x.sujet === "retard" && x.quand.getDate() >= 20));
  assert.equal(new Set(L.map((x) => +x.quand)).size, L.length); for (const x of L) assert.doesNotMatch(x.titre, /€/);
  assert.ok(!prevoir(E, le(9), plusJamais(null, { sujet: "trop-juste" })).some((x) => x.sujet === "trop-juste")); assert.deepEqual(prevoir(E, le(9), null, { niveau: "discrete" }), []);
  assert.ok(prevoir(E, le(20, 20), null).every((x) => x.quand > le(20, 20))); assert.ok(prevoir(E, le(28), null).some((x) => x.sujet === "mois-suivant"));
});

// --- déposer ses documents au lieu de tout taper (message 125) ---
const D0 = { permis: true, releve: null, portefeuille: null }, depot = (E, j, x = {}, mois) => idees(E, le(j, 10, mois), { depots: { ...D0, ...x } }).filter((y) => y.sujet === "depots");
test("déposer ses documents : proposé une fois le mois prêt, jamais dans le rouge, et l’abonnement est dit", () => {
  const E = etat({ revenus: [paye] }), x = depot(E, 10)[0]; assert.deepEqual(x.action, ["importer", { v: "releve" }]); assert.equal(x.bouton, "Importer mes documents"); assert.doesNotMatch(x.titre, /\d/); assert.doesNotMatch(x.texte, /abonnement\./);
  const y = depot(E, 10, { permis: false })[0]; assert.match(y.texte, /C’est dans l’abonnement\.$/); assert.ok(y.silence > x.silence, "on insiste moins auprès de qui n’est pas abonné");
  assert.equal(depot(etat({ comptes: [{ id: "a", personne: "p", nom: "C", solde: 1000 }], charges: [charge("l", "Loyer", 60000, 20)] }), 10).length, 0, "dans le rouge : rien de payant"); assert.equal(depot(etat({ genere: null, etapes: {} }), 2).length, 0, "le mois se prépare : le bouton est déjà en haut");
  assert.equal(idees(E, le(10)).some((z) => z.sujet === "depots"), false, "sans savoir ce qui a été déposé, elle se tait");
});
test("déposer ses documents : le mot change tous les dix jours, puis revient un mois après le dernier dépôt", () => {
  const E = etat({ revenus: [paye] }); assert.ok(new Set([1, 11, 21, 31].map((j) => depot(E, j)[0].titre)).size >= 3); assert.equal(new Set([1, 11, 21].map((j) => depot(E, j)[0].id)).size, 1, "« Plus tard » tient, même si le mot change");
  assert.equal(depot(E, 20, { releve: "2027-03-02" }).length, 0); const x = depot(E, 20, { releve: "2027-02-10" })[0]; assert.match(x.titre, /\?$/); assert.match(x.texte, /dernier relevé|mois à jour/); assert.ok(x.poids < depot(E, 20)[0].poids);
});
test("déposer ses documents : les placements, seulement dans le parcours patrimoine et sur sa page ; le budget n’en parle jamais", () => {
  const A = [{ id: "l", classe: "livret-a", nom: "Livret A", valeur: 1000 }], P = depot(etat({ revenus: [paye] }, { parcours: "patrimoine", actifs: A }), 10); assert.deepEqual(P.map((x) => [x.id, x.pages[0]]).sort(), [["depots-portefeuille", "patrimoine"], ["depots-releve", "mois"]]);
  for (let j = 1; j < 80; j += 5) for (const r of [null, "2026-12-01"]) for (const p of ["budget", "epargne"]) for (const x of depot(etat({ revenus: [paye] }, { parcours: p, actifs: A }), j, { releve: r })) { assert.equal(x.action[1].v, "releve"); assert.doesNotMatch(`${x.titre} ${x.texte}`, /placement|bourse|PEA|assurance vie|crypto|épargne|garanti|fiable|gratuit/i); }
});
