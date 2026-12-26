// Un solde dit à Pépite arrive dans la vraie feuille « Mettre à jour mes soldes », le dernier jour du mois compte, et la fin d'un crédit se dit pareil partout. Tout est inventé.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-14T10:00:00") });
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, propres, E, M, CLE } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), B = await import("../app/js/calculs/budget.js"), { finDite } = await import("../app/js/calculs/fiche.js"), { finDesCredits } = await import("../app/js/pepite/suites.js"), { executer } = await import("../app/js/pepite/actions.js");
document.querySelectorAll ??= () => []; await import("../app/js/ecrans/mois.js"); const { actif } = await import("../app/js/ecrans/actif.js");
const texte = (h) => propres(String(h).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "), feuille = (k) => nav.feuilles.find((f) => f.cle === k && !f.sort), bouton = { classList: { remove() {}, add() {} }, animate() {} };
const depart = () => { nav.feuilles = []; monde("simple"); M().charges.forEach((c) => { c.jour = null; }); };

test("un solde qui ne tombe pas juste : la feuille s'ouvre remplie, demande où est l'argent, et ne ferme pas sans réponse", () => {
  depart(); const r = executer([{ nom: "solde", args: { montant: 80000 } }]); assert.deepEqual(r.ecran, ["soldes-dits", { mois: CLE, cc: 80000 }]); assert.equal(r.annuler, null); faire(...r.ecran);
  const v = feuille("soldes").vue(); assert.match(v, /value="800/); faire("soldes-ok", {}, bouton); assert.match(texte(feuille("soldes").vue()), /58 €/); faire("soldes-ok", {}, bouton); faire("soldes-ok", {}, bouton); assert.ok(feuille("soldes"), "sans réponse, rien n'est enregistré"); assert.equal(M().comptes[0].solde, 90000);
  const n = M().depenses.flatMap((d) => d.ops).length; faire("ecart-ou", { v: /data-a="ecart-ou" data-v="([^"]+)"/.exec(feuille("soldes").vue())[1] }); faire("soldes-ok", {}, bouton); assert.ok(!feuille("soldes")); assert.equal(B.soldeNote(M(), M().comptes[0]), 80000); assert.equal(M().comptes[0].soldeLe, "2027-01-14"); assert.ok(M().depenses.flatMap((d) => d.ops).length >= n);
});
test("plus d'argent que prévu : la feuille demande d'où il vient", () => {
  depart(); M().revenus.pop(); faire(...executer([{ nom: "solde", args: { montant: 100000 } }]).ecran); faire("soldes-ok", {}, bouton); assert.match(texte(feuille("soldes").vue()), /142 €/); faire("soldes-ok", {}, bouton); faire("soldes-ok", {}, bouton); assert.ok(feuille("soldes")); assert.equal(M().comptes[0].solde, 90000);
});
test("deux soldes dits d'un coup : une seule feuille, une seule phrase", () => {
  nav.feuilles = []; monde("couple"); const r = executer([{ nom: "solde", args: { compte: "cc", montant: 50000 } }, { nom: "solde", args: { compte: "cn", montant: 60000 } }]); assert.equal(r.faits.length, 1); assert.match(propres(r.faits[0].phrase), /500 € sur « Alix · Compte courant », 600 € sur « Noa · Compte courant » : j’ouvre tes soldes, vérifie et valide$/); assert.deepEqual(r.ecran[1], { mois: CLE, cc: 50000, cn: 60000 });
});
test("un solde qui tombe juste est noté tout de suite, sans feuille", () => {
  depart(); const r = executer([{ nom: "solde", args: { montant: 85800 } }]); assert.equal(r.ecran, null); assert.equal(M().comptes[0].solde, 85800); assert.ok(r.annuler); r.annuler(); assert.equal(M().comptes[0].solde, 90000);
});
test("le solde recopié le dernier jour du mois ne ferme pas le mois avant minuit", () => {
  depart(); const der = `${CLE}-31`, m = { ...M(), comptes: [{ ...M().comptes[0], solde: 50000, soldeLe: der }] }; mock.timers.setTime(new Date(`${der}T09:00:00`).getTime());
  const x = M().charges[1]; assert.equal(B.dejaDansSolde(m, "cc", der), null, "le jour même, on demande"); assert.notEqual(B.dejaComptee(m, x), true); mock.timers.setTime(new Date("2027-02-02T09:00:00").getTime()); assert.equal(B.dejaDansSolde(m, "cc", der), true, "le mois fini, ce solde est le dernier"); assert.equal(B.dejaComptee(m, x), true); mock.timers.setTime(new Date("2027-01-14T10:00:00").getTime());
});
test("la fin d'un crédit : l'année donnée d'abord, une date calculée avec le taux seulement, pareil sur la fiche et chez Pépite", () => {
  const C = (o) => ({ id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: 10000000, mensualite: 80000, taux: null, ops: [], ...o });
  for (const [o, F, dit] of [[{ fin: 2041 }, "2041", /en 2041, la dernière année que tu m’as donnée/], [{ taux: 1.5 }, /^\S+ 20\d\d$/, /vers \S+ 20\d\d, encore \d+ mensualités/], [{}, undefined, /Ajoute le taux, ou la dernière année/], [{ mensualite: null }, undefined, /Ajoute la mensualité et le taux, ou la dernière année/], [{ taux: 12, mensualite: 5000 }, undefined, /ne couvre pas les intérêts/], [{ fin: 2020, taux: 1.5 }, /^\S+ 20\d\d$/, /vers /]]) {
    const a = C(o), f = finDite(a); if (F instanceof RegExp) assert.match(f.quand, F); else assert.equal(f.quand, F, JSON.stringify(o)); monde("riche"); E().actifs = [a]; const p = propres(finDesCredits(E()).reponse?.texte ?? JSON.stringify(finDesCredits(E()))); assert.match(p, dit, JSON.stringify(o));
    nav.page = "actif"; nav.p = { v: "k" }; const v = texte(actif()); if (f.quand) assert.ok(v.includes(f.quand), `${f.quand} : ${v.slice(0, 400)}`); else if (f.manque) assert.ok(v.includes(`Ajoute ${f.manque}`), v.slice(0, 600));
  }
});
