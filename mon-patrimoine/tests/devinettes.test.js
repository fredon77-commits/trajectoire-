// « Devine tes chiffres » : la bonne réponse est toujours la vraie, et une question sans réponse nette ne sort pas.
import test from "node:test";
import assert from "node:assert/strict";
import { devinettes } from "../app/js/calculs/devinettes.js";
import { moisLus, habitudes, plusGros, enUnAn, surCent } from "../app/js/calculs/tendances.js";

const o = { eur: (c, { rond } = {}) => `${rond ? Math.round(c / 100) : (c / 100).toFixed(2)} €`, pluriel: (n, s) => `${n} ${s}${n > 1 ? "s" : ""}`, nomMois: (c) => (c === "2026-11" ? "novembre" : c), jours: ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"], h: (t) => t };
let g = 11; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
const mois = (cle, f = 1) => ({ cle, comptes: [], genere: 1, charges: [{ id: "c", nom: "Loyer", montant: 80000, etat: "passe" }], revenus: [{ id: "r", nom: "Salaire", montant: 200000, etat: "passe" }], versements: [], depenses: ["Courses", "Restaurant", "Essence", "Loisirs"].map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: 40000 / (i + 1), ops: Array.from({ length: 8 - i }, (_, j) => ({ id: `${cle}${i}${j}`, montant: Math.round((6000 / (i + 1)) * f * (0.6 + al())), date: `${cle}-${String(1 + Math.floor(al() * 28)).padStart(2, "0")}`, note: "" })) })) });
const E = { mois: Object.fromEntries([mois("2026-09"), mois("2026-10", 0.7), mois("2026-11", 1.4), mois("2026-12", 0.4)].map((m) => [m.cle, m])) }, L = moisLus(E, "2026-12-15"), N = L[2];

test("trois questions au plus, avec des réponses toutes différentes et une seule bonne", () => {
  const vus = new Set();
  for (let j = 1; j <= 31; j++) { const jour = `2026-12-${String(j).padStart(2, "0")}`, Q = devinettes(L, jour, o); assert.equal(Q.length, 3, jour); for (const q of Q) { vus.add(q.id); assert.ok(q.choix.length >= 2 && q.choix.length <= 3, q.id); assert.equal(new Set(q.choix).size, q.choix.length); assert.ok(q.bon >= 0 && q.bon < q.choix.length); assert.ok(q.dit && !/undefined|NaN/.test(q.q + q.dit + q.choix), q.dit); } }
  assert.ok(vus.size >= 6, [...vus].join(" "));
});
test("la bonne réponse est le vrai chiffre du dernier mois fini", () => {
  const T = {}; for (let j = 1; j <= 31; j++) for (const q of devinettes(L, `2026-12-${String(j).padStart(2, "0")}`, o)) T[q.id] = q;
  if (T.achats) assert.equal(T.achats.choix[T.achats.bon], String(N.achats.length)); if (T.sans) assert.equal(T.sans.choix[T.sans.bon], String(habitudes([N]).sans));
  if (T.charges) assert.equal(T.charges.choix[T.charges.bon], `${surCent(N).charges} €`); if (T.premier) assert.equal(T.premier.choix[T.premier.bon], N.postes[0].nom);
  if (T.gros) assert.ok(T.gros.dit.startsWith(o.eur(plusGros(N, 1)[0].v))); if (T.an) assert.ok(enUnAn(L).some((u) => T.an.dit.includes(o.eur(u.mois, { rond: true }))));
});
test("les mêmes questions toute la journée, dans le même ordre", () => assert.deepEqual(devinettes(L, "2026-12-15", o), devinettes(L, "2026-12-15", o)));
test("trop peu de lignes, ou un mois commencé en route : aucune question", () => {
  assert.deepEqual(devinettes([], "2026-12-15", o), []); const m = mois("2026-12"); m.depenses = m.depenses.slice(3).map((d) => ({ ...d, ops: d.ops.slice(0, 2) })); assert.deepEqual(devinettes(moisLus({ mois: { "2026-12": m } }, "2026-12-15"), "2026-12-15", o), []);
  assert.deepEqual(devinettes(moisLus({ mois: { "2026-12": { ...mois("2026-12"), partiel: "2026-12-10" } } }, "2026-12-15"), "2026-12-15", o), []);
});
test("un relevé date le week-end au lundi : aucune question sur le jour de la semaine", () => {
  const R = structuredClone(E); for (const m of Object.values(R.mois)) m.releves = { cc: {} }; const X = moisLus(R, "2026-12-15"); for (let j = 1; j <= 31; j++) assert.ok(!devinettes(X, `2026-12-${String(j).padStart(2, "0")}`, o).some((q) => q.id === "semaine"));
});
