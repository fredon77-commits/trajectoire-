// Une obligation non cotée : au nominal, frais à part, intérêts prévus jamais mélangés aux intérêts reçus. Données inventées.
import { test } from "node:test"; import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); document.documentElement.hasAttribute ??= () => false;
const { classeDuNom, mesurer } = await import("../app/js/calculs/patrimoine.js"), { dividendes, rapporte, tauxContrat } = await import("../app/js/calculs/rapporte.js"), { classeDe, relireActif } = await import("../app/js/calculs/mouvements.js"), { regimeDe } = await import("../app/js/calculs/net.js");
const { nav, faire } = await import("../app/js/ui.js"), { position } = await import("../app/js/ecrans/periodes.js"), { actif } = await import("../app/js/ecrans/actif.js"); await import("../app/js/ecrans/patrimoine.js");
const texte = (x) => x.replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ");
// 20 000 titres à 0,10 € : 2 000 € de nominal, 60 € de frais, 6 % par an.
const LIGNE = { id: "onc", classe: "obligations-non-cotees", nom: "Emprunt Exemple", enveloppe: "autre", plateforme: "Studio Exemple", valeur: null, cout: null, quantite: 20000, prix: 10, prixAchat: 10.3, depuis: "2026-09-10", maj: "2026-12-28", taux: 6, ops: [{ id: "o1", d: "2026-09-10", t: "achat", q: 20000, prix: 10, montant: 206000 }] };

test("son nom suffit à la ranger, sans la confondre avec un fonds obligataire", () => {
  for (const n of ["Emprunt Exemple – Obligations convertibles (OCA)", "Obligations non cotées Exemple", "OCA Exemple"]) assert.equal(classeDuNom(n), "obligations-non-cotees", n);
  assert.equal(classeDuNom("Obligations d’État"), "obligations"); assert.equal(classeDe(LIGNE).groupe, "projets");
});
test("la valeur reste au nominal, les frais entrent dans ce qui est investi", () => {
  const m = mesurer(relireActif(LIGNE)); assert.equal(m.valeur, 200000); assert.equal(m.cout, 206000); assert.equal(m.mise, 206000); assert.equal(m.latent, -6000); assert.equal(m.revenus, 0);
});
test("les intérêts du contrat sont prévus, jamais comptés comme reçus", async () => {
  await monde("riche"); E().actifs.push(structuredClone(LIGNE)); const p = position("onc"), D = dividendes([p], 2026, "2026-12-28"), x = D.L[0];
  assert.equal(tauxContrat(LIGNE), 6); assert.equal(x.prevu, 12000); assert.equal(x.recu, 0); assert.equal(D.recu, 0); const r = rapporte([p], 2026, "2026-12-28"); assert.equal(r.total, 0, "rien dans l’année tant que rien n’est arrivé");
  assert.equal(regimeDe(p), "titres");
  E().actifs.at(-1).ops.push({ id: "i1", d: "2026-12-20", t: "revenu", montant: 3000 }); const y = dividendes([position("onc")], 2026, "2026-12-28").L[0]; assert.equal(y.recu, 3000); assert.equal(y.prevu, 12000);
});
test("la fiche dit le nominal, le taux, le prévu et le reçu, et garde une note", async () => {
  await monde("riche"); E().actifs.push(structuredClone(LIGNE)); nav.page = "actif"; nav.p = { v: "onc" }; const t = texte(actif());
  for (const m of ["Obligations non cotées", "pas un prix de marché", "Taux du contrat 6 % par an", "Intérêts prévus, sur une année complète ≈ 120 €", "Intérêts vraiment reçus 0 €", "si tout t’était remboursé au nominal", "Ajouter une note"]) assert.ok(t.includes(m), `${m} absent de : ${t.slice(0, 1500)}`);
  assert.ok(!t.includes("si tu vendais tout"), "une valeur au nominal n’est pas un prix de revente"); faire("ac-note", { v: "onc" }); faire("ac-note-t", {}, { value: "Échéance à confirmer.\nTitres reçus." }); faire("ac-note-ok", {}); assert.equal(E().actifs.find((a) => a.id === "onc").note, "Échéance à confirmer.\nTitres reçus."); assert.ok(actif().includes("Titres reçus."));
  nav.feuilles = []; nav.pile = [];
});
