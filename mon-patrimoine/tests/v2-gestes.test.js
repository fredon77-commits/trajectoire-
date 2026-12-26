// Vague 2, gestes et accès : un double appui involontaire ne supprime ni ne valide rien.
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.addEventListener ??= () => {}; globalThis.window ??= { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; globalThis.document ??= {}; document.addEventListener ??= () => {}; document.querySelectorAll ??= () => []; document.querySelector ??= () => null; document.getElementById ??= () => null;
const { rebond } = await import("../app/js/gestes.js");

const bouton = (data, { nom = "", cl = "" } = {}) => ({ dataset: data, getAttribute: () => nom, matches: (s) => s.split(",").some((x) => cl.split(" ").includes(x.trim().slice(1))) });
const appui = (x = 100, y = 100, detail = 1) => ({ detail, clientX: x, clientY: y });
let t = 1e6; const loin = () => (t += 10000);

test("deux suppressions au même endroit : la seconde ne passe qu'après une seconde et demie", () => {
  const a = bouton({ a: "ligne-suppr", v: "loyer" }), b = bouton({ a: "ligne-suppr", v: "mutuelle" });
  for (const [ms, bloque] of [[150, true], [900, true], [1499, true], [1501, false]]) { loin(); assert.equal(rebond(a, appui(), t), false); assert.equal(rebond(b, appui(110, 95), t + ms), bloque, `${ms} ms`); }
});
test("un second appui ne valide pas l'étape suivante, ni un bouton rouge arrivé sous le doigt", () => {
  loin(); rebond(bouton({ a: "valider-etape", v: "comptes" }), appui(), t); const suivant = bouton({ a: "valider-etape", v: "charges" }); assert.equal(rebond(suivant, appui(), t + 650), true); assert.equal(rebond(suivant, appui(), t + 750), false, "une demi-seconde après la nouvelle question, le toucher est voulu");
  loin(); rebond(bouton({ a: "soldes-ok", v: "1" }), appui(), t); assert.equal(rebond(bouton({ a: "soldes-ok", v: "2" }), appui(), t + 300), true);
  loin(); rebond(bouton({ a: "effacer" }), appui(), t); assert.equal(rebond(bouton({ a: "confirmer-oui" }, { cl: "btn danger" }), appui(), t + 1000), true);
});
test("ce qui se répète exprès passe : même bouton, flèches des mois, autre endroit, clavier", () => {
  const plus = bouton({ a: "mois-pas", o: "1" }); loin(); rebond(plus, appui(), t); assert.equal(rebond(plus, appui(), t + 120), false, "même bouton");
  loin(); rebond(bouton({ a: "puce", v: "1" }), appui(), t); assert.equal(rebond(bouton({ a: "puce", v: "2" }), appui(), t + 120), false, "même geste sans danger");
  loin(); rebond(bouton({ a: "ligne-suppr", v: "a" }), appui(), t); assert.equal(rebond(bouton({ a: "ligne-suppr", v: "b" }), appui(100, 200), t + 200), false, "autre ligne visée");
  loin(); rebond(bouton({ a: "ligne-suppr", v: "a" }), appui(0, 0, 0), t); assert.equal(rebond(bouton({ a: "ligne-suppr", v: "b" }), appui(0, 0, 0), t + 200), false, "clavier et lecteur d'écran");
});
test("le même bouton touché deux fois coup sur coup ne compte qu'une fois", () => {
  for (const d of [{ a: "solde-passe", v: "lo" }, { a: "idee", v: "assurance" }, { a: "intro-suite" }]) { const b = bouton(d); loin(); assert.equal(rebond(b, appui(), t), false); assert.equal(rebond(b, appui(), t + 280), true, d.a); assert.equal(rebond(b, appui(), t + 450), false, "un peu plus tard, c’est voulu"); }
  for (const a of ["compte-plus", "compte-moins", "mois-an", "cx-chiffre", "cx-gomme"]) { const b = bouton({ a, v: "1" }); loin(); rebond(b, appui(), t); assert.equal(rebond(b, appui(), t + 120), false, a); }
});
test("un appui bloqué ne prolonge pas l'attente", () => {
  loin(); rebond(bouton({ a: "ouvrir" }), appui(), t); const b = bouton({ a: "autre" }); assert.equal(rebond(b, appui(), t + 300), true); assert.equal(rebond(b, appui(), t + 650), false);
});
test("deux comptes d'une même personne ne portent jamais le même nom", async () => {
  const { E } = await import("../app/js/etat.js"), { nomDeCompte } = await import("../app/js/ecrans/etapes.js");
  E.courant = "2026-12"; E.mois = { "2026-12": { cle: "2026-12", comptes: [{ id: "a", personne: "p", nom: "Compte courant" }, { id: "b", personne: "p", nom: "Compte 2" }, { id: "c", personne: "q", nom: "Joint" }], charges: [], depenses: [], revenus: [], versements: [], etapes: {} } };
  assert.equal(nomDeCompte("p", "Compte 2"), "Compte 3"); assert.equal(nomDeCompte("p", "compte courant"), "compte courant 2"); assert.equal(nomDeCompte("p", "Joint"), "Joint", "une autre personne peut avoir le même"); assert.equal(nomDeCompte("p", "Compte 2", "b"), "Compte 2", "le compte lui-même ne se gêne pas");
});
