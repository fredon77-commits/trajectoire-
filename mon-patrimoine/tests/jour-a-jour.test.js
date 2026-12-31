// « Jour après jour » : le dernier soir est la fin de mois affichée, le point le plus bas est le vrai, l'argent en retard est dit. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
import { monde, E, M, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), Bu = await import("../app/js/calculs/budget.js"), { jourAJour } = await import("../app/js/calculs/jour-a-jour.js"), { carteJours } = await import("../app/js/ecrans/jour-a-jour.js");
const net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/[\u202f\u00a0]/g, " ").replace(/\s+/g, " ").trim(), JOUR = new Date(2026, 11, 10, 9);
const L = (id, montant, jour, x = {}) => ({ id, nom: id, montant, etat: "avenir", compte: "a", ...(jour ? { jour } : {}), ...x }), D = (id, budget, ops = []) => ({ id, nom: id, budget, compte: "a", ops });
const mois = (x) => ({ ...Bu.moisVide("2026-12"), matelas: 0, genere: 1, comptes: [{ id: "a", personne: "p1", nom: "Compte A", solde: 50000, soldeLe: "2026-12-10" }], ...x });

test("le creux avant la paye : le bon soir, le bon montant, courses comprises", () => {
  const m = mois({ charges: [L("Loyer", 40000, 15), L("Box", 3000, 27)], revenus: [L("Salaire", 150000, 28)], depenses: [D("Courses", 22000)] }), b = Bu.bilan(m, { jour: JOUR }), X = jourAJour(m, { jour: JOUR, b });
  assert.equal(X.S.length, 22); assert.equal(X.S[0].v, 50000 - 1000); assert.deepEqual(X.bas, { j: 27, v: 50000 - 40000 - 3000 - 18000 }); assert.equal(X.apres.id, "Salaire"); assert.equal(X.fin, b.finApres); assert.equal(X.fin, 50000 - 43000 + 150000 - 22000);
});
test("un revenu en retard ou sans jour n'est pas supposé là, une charge sans jour part tout de suite", () => {
  const m = mois({ charges: [L("Eau", 2000)], revenus: [L("Aide", 15000, 5), L("Prime", 9000)], depenses: [] }), b = Bu.bilan(m, { jour: JOUR }), X = jourAJour(m, { jour: JOUR, b }); assert.equal(X.S[0].v, 48000); assert.equal(X.fin, b.finApres); assert.equal(X.bas.v, 48000); assert.equal(X.S.at(-2).v, 48000, "comptés seulement le dernier soir"); assert.equal(X.attendus.length, 2); assert.equal(X.sansDate.length, 1);
});
test("rien à dire : mois passé, solde manquant, deux derniers jours", () => {
  const m = mois({}); assert.equal(jourAJour({ ...m, cle: "2026-11" }, { jour: JOUR }), null); assert.equal(jourAJour({ ...m, comptes: [{ ...m.comptes[0], solde: null }] }, { jour: JOUR }), null); assert.equal(jourAJour(m, { jour: new Date(2026, 11, 30, 9) }), null); assert.ok(jourAJour(m, { jour: new Date(2026, 11, 29, 9) })); assert.equal(jourAJour({ ...m, cle: "2027-02" }, { jour: JOUR }).S.length, 28);
});
test("au hasard : le dernier soir égale la fin de mois affichée, et aucun soir n’est plus bas que le point le plus bas", () => {
  let g = 7; const al = (n) => (g = (g * 48271) % 2147483647) % n;
  for (let i = 0; i < 600; i++) {
    const deux = al(2), m = mois({ comptes: [{ id: "a", personne: "p1", solde: al(200000), soldeLe: "2026-12-08" }, ...(deux ? [{ id: "b", personne: "p1", solde: al(90000), soldeLe: "2026-12-10" }] : [])], charges: Array.from({ length: al(6) }, (_, k) => L(`c${k}`, 1000 + al(50000), 1 + al(31), { etat: ["avenir", "passe", "inclus"][al(3)], compte: deux && al(2) ? "b" : "a" })), revenus: Array.from({ length: al(4) }, (_, k) => L(`r${k}`, 1000 + al(150000), 11 + al(20), { etat: ["avenir", "passe", "inclus"][al(3)] })), depenses: Array.from({ length: al(4) }, (_, k) => D(`d${k}`, al(5) ? al(40000) : null, Array.from({ length: al(4) }, (_, q) => ({ id: `o${k}${q}`, montant: 100 + al(9000), date: `2026-12-0${1 + al(9)}`, ...(al(2) ? { inclus: true } : {}) })))), versements: al(3) ? [] : [{ id: "v", montant: 5000, compte: "a", inclus: !!al(2) }], ...(al(3) ? {} : { gel: 10000 + al(20000) }) });
    const b = Bu.bilan(m, { jour: JOUR }), X = jourAJour(m, { jour: JOUR, b }); assert.equal(X.fin, b.finApres, `essai ${i}`); assert.ok(X.S.every((x) => x.v >= X.bas.v)); assert.ok(X.S.every((x) => Number.isInteger(x.v)));
  }
});
test("dans « Mon mois » : la carte dit le jour, ce qui arrive après, et la même fin que le grand chiffre, dans les trois niveaux", async () => {
  for (const p of ["budget", "epargne", "patrimoine"]) for (const w of ["simple", "couple", "riche"]) {
    await monde(w, p); const m = M(); m.genere ||= 1; const b = Etat.bilanDe(m), X = jourAJour(m, { b }), v = carteJours(m, b); if (!X) { assert.equal(v, ""); continue; } const t = net(v); assert.doesNotMatch(v, /undefined|NaN|Infinity/); assert.doesNotMatch(t, /null/); assert.match(t, /Ton point le plus bas, le \d/); assert.equal(X.fin, b.finApres, `${p} ${w}`); if (p === "budget") assert.doesNotMatch(t, /[ée]pargne|matelas|placement|livret/i);
  }
});
