// « Devine tes chiffres » : la bonne réponse est toujours la vraie, et une question sans réponse nette ne sort pas.
import test from "node:test";
import assert from "node:assert/strict";
import { devinettes, duJour, relireDevine } from "../app/js/calculs/devinettes.js";
import { moisLus, habitudes, plusGros, enUnAn, surCent } from "../app/js/calculs/tendances.js";

import { LECON } from "../app/js/calculs/chemin.js";
const o = { eur: (c, { rond } = {}) => `${rond ? Math.round(c / 100) : (c / 100).toFixed(2)} €`, pluriel: (n, s) => `${n} ${s}${n > 1 ? "s" : ""}`, nomMois: (c) => (c === "2026-11" ? "novembre" : c), jours: ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"], h: (t) => t };
let g = 11; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
const mois = (cle, f = 1) => ({ cle, comptes: [], genere: 1, charges: [{ id: "c", nom: "Loyer", montant: 80000, etat: "passe" }], revenus: [{ id: "r", nom: "Salaire", montant: 200000, etat: "passe" }], versements: [], depenses: ["Courses", "Restaurant", "Essence", "Loisirs"].map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: 40000 / (i + 1), ops: Array.from({ length: 8 - i }, (_, j) => ({ id: `${cle}${i}${j}`, montant: Math.round((6000 / (i + 1)) * f * (0.6 + al())), date: `${cle}-${String(1 + Math.floor(al() * 28)).padStart(2, "0")}`, note: "" })) })) });
const E = { mois: Object.fromEntries([mois("2026-09"), mois("2026-10", 0.7), mois("2026-11", 1.4), mois("2026-12", 0.4)].map((m) => [m.cle, m])) }, L = moisLus(E, "2026-12-15"), N = L[2];

test("des questions aux réponses toutes différentes, avec une seule bonne", () => {
  const vus = new Set();
  for (let j = 1; j <= 31; j++) { const jour = `2026-12-${String(j).padStart(2, "0")}`, Q = devinettes(L, jour, o); assert.ok(Q.length >= 3, jour); assert.equal(new Set(Q.map((q) => q.cle)).size, Q.length); for (const q of Q) { vus.add(q.id); assert.match(q.cle, /^2026-(11|12)\.[a-z]+$/); assert.ok(LECON[q.lecon], q.id); assert.ok(q.choix.length >= 2 && q.choix.length <= 3, q.id); assert.equal(new Set(q.choix).size, q.choix.length); assert.ok(q.bon >= 0 && q.bon < q.choix.length); assert.ok(q.dit && !/undefined|NaN/.test(q.q + q.dit + q.choix), q.dit); } }
  assert.ok(vus.size >= 6, [...vus].join(" "));
});
test("la bonne réponse est le vrai chiffre du dernier mois fini", () => {
  const T = {}; for (let j = 1; j <= 31; j++) for (const q of devinettes(L, `2026-12-${String(j).padStart(2, "0")}`, o)) T[q.id] = q;
  if (T.achats) assert.equal(T.achats.choix[T.achats.bon], String(N.achats.length)); if (T.sans) assert.equal(T.sans.choix[T.sans.bon], String(habitudes([N]).sans));
  if (T.charges) assert.equal(T.charges.choix[T.charges.bon], `${surCent(N).charges} €`); if (T.premier) assert.equal(T.premier.choix[T.premier.bon], N.postes[0].nom);
  if (T.gros) assert.ok(T.gros.dit.startsWith(o.eur(plusGros(N, 1)[0].v))); if (T.an) assert.ok(enUnAn(L).some((u) => T.an.dit.includes(o.eur(u.mois, { rond: true }))));
});
test("une question par jour, jamais deux fois la même pour un mois, puis plus rien", () => {
  const vues = {}, dites = []; for (let j = 1; j <= 31; j++) { const jour = `2026-12-${String(j).padStart(2, "0")}`, q = duJour(L, jour, o, vues); if (!q) continue; assert.ok(!(q.cle in vues), q.cle); vues[q.cle] = 1; dites.push(q.cle); }
  assert.ok(dites.length >= 6 && dites.length < 31, dites.join(" ")); assert.equal(new Set(dites).size, dites.length); assert.equal(duJour(L, "2026-12-31", o, vues), null);
});
test("la nuit, le passage, le chiffre mystère et la prochaine charge : seulement quand les chiffres sont là", () => {
  const plus = { ...o, charges: [{ nom: "Loyer", montant: 75000 }], abos: { parMois: 4000, parAn: 48000 }, avenir: [{ nom: "Box", montant: 3000, jour: 17 }, { nom: "Gym", montant: 2500, jour: 20 }, { nom: "Eau", montant: 4000, jour: 28 }] };
  const T = Object.fromEntries(devinettes(L, "2026-12-15", plus).map((q) => [q.id, q])), sans = devinettes(L, "2026-12-15", o).map((q) => q.id); for (const id of ["nuit", "mystere", "prochaine"]) { assert.ok(T[id], id); assert.ok(!sans.includes(id), id); }
  assert.equal(T.nuit.choix[T.nuit.bon], "25 €"); assert.equal(T.prochaine.choix[T.prochaine.bon], "Box"); assert.equal(T.prochaine.cle, "2026-12.prochaine"); assert.match(T.mystere.q, /^480 €/); assert.match(T.mystere.choix[T.mystere.bon], /abonnements/);
  assert.ok(!devinettes(L, "2026-12-15", { ...plus, avenir: plus.avenir.map((c) => ({ ...c, jour: 17 })) }).some((q) => q.id === "prochaine"), "deux charges le même jour : pas une seule bonne réponse");
});
test("une sauvegarde abîmée se relit sans casse, et garde ce qui se lit", () => {
  assert.deepEqual(relireDevine(null), { jour: null, id: null, rep: null, vues: {} }); assert.deepEqual(relireDevine({ jour: "2026-12-15", id: "2026-11.premier", rep: 2, vues: { "2026-11.premier": 1, "<b>": 1, "2026-10.an": 0 } }), { jour: "2026-12-15", id: "2026-11.premier", rep: 2, vues: { "2026-10.an": 0, "2026-11.premier": 1 } }); assert.equal(relireDevine({ rep: 9 }).rep, null);
});
test("les mêmes questions toute la journée, dans le même ordre", () => assert.deepEqual(devinettes(L, "2026-12-15", o), devinettes(L, "2026-12-15", o)));
test("trop peu de lignes, ou un mois commencé en route : aucune question", () => {
  assert.deepEqual(devinettes([], "2026-12-15", o), []); const m = mois("2026-12"); m.depenses = m.depenses.slice(3).map((d) => ({ ...d, ops: d.ops.slice(0, 2) })); assert.deepEqual(devinettes(moisLus({ mois: { "2026-12": m } }, "2026-12-15"), "2026-12-15", o), []);
  assert.deepEqual(devinettes(moisLus({ mois: { "2026-12": { ...mois("2026-12"), partiel: "2026-12-10" } } }, "2026-12-15"), "2026-12-15", o), []);
});
test("un relevé date le week-end au lundi : aucune question sur le jour de la semaine", () => {
  const R = structuredClone(E); for (const m of Object.values(R.mois)) m.releves = { cc: {} }; const X = moisLus(R, "2026-12-15"); for (let j = 1; j <= 31; j++) assert.ok(!devinettes(X, `2026-12-${String(j).padStart(2, "0")}`, o).some((q) => q.id === "semaine"));
});
test("les devinettes du patrimoine : la vraie part, le vrai gain, une fois par mois, sans jamais dire quoi faire", () => {
  const biens = { F: [{ nom: "Bourse", v: 600000 }, { nom: "Comptes et épargne", v: 300000 }, { nom: "Crypto", v: 100000 }], total: 1000000, dette: 250000, P: [{ nom: "Fonds Alpha", v: 400000 }, { nom: "Fonds Beta", v: 150000 }, { nom: "Action Exemple", v: 50000 }], M: [{ nom: "Action Exemple", p: 22.46 }, { nom: "Fonds Alpha", p: 8 }, { nom: "Fonds Beta", p: -3 }], recu: 12000 };
  const T = {}; for (let j = 1; j <= 31; j++) for (const q of devinettes([], `2026-12-${String(j).padStart(2, "0")}`, { ...o, biens })) { T[q.id] = q; assert.match(q.cle, /^2026-12\.[a-z]+$/); assert.ok(LECON[q.lecon], q.id); assert.equal(new Set(q.choix).size, q.choix.length); assert.doesNotMatch(`${q.q} ${q.dit}`, /tu devrais|ach[eè]te|vends|garanti|undefined|NaN/i); if (q.id === "part") { const f = biens.F.find((y) => q.q.includes(y.nom)); assert.equal(q.choix[q.bon], `${f.v / 10000} €`); } }
  assert.deepEqual(Object.keys(T).sort(), ["credit", "lourd", "monte", "part", "recu"]); assert.equal(T.credit.choix[T.credit.bon], "75 €"); assert.equal(T.lourd.choix[T.lourd.bon], "Fonds Alpha"); assert.equal(T.monte.choix[T.monte.bon], "Action Exemple"); assert.match(T.monte.dit, /\+22,5 %/); assert.match(T.recu.dit, /^120 € notés/);
  assert.deepEqual(devinettes([], "2026-12-15", o), [], "sans patrimoine ni mois, rien");
  const peu = devinettes([], "2026-12-15", { ...o, biens: { F: [{ nom: "Bourse", v: 1000 }], total: 1000, dette: 0, P: [{ nom: "Fonds Alpha", v: 1000 }], M: [], recu: 0 } }); assert.deepEqual(peu, [], "un seul bien ne se devine pas");
});
