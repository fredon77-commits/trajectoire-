// Le corpus oral, joué en entier dans la vraie chaîne : dictée → champ → envoi → registre.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ouvrir, dire, ecran, texte, faire, champ, Dictee, E, M, F } from "./pepite-dictee.js";
import { CONFIG } from "../app/js/config.js";
import { CORPUS } from "./corpus-oral.js";
import { photo, ecart } from "./corpus-aide.js";
const { ecrit, autrement } = await import("../app/js/pepite/oral.js"), { urgente } = await import("../app/js/services/urgence.js");

for (const [cle, L] of Object.entries(CORPUS)) test(`corpus oral, ${cle} : ${L.length} phrases`, async () => {
  const rates = []; for (const [dit, attendu] of L) {
    await ouvrir(...cle.split("/")); const avant = photo(E(), M()); let r = "", panne = "";
    try { for (const q of dit.split("|")) r = await dire(q.trim()); if (/data-a="pep-(?:oui|noter)"/.test(ecran())) { await faire(/data-a="pep-oui"/.test(ecran()) ? "pep-oui" : "pep-noter"); } } catch (e) { panne = e.message; }
    const e = ecart(avant, photo(E(), M())); if (panne || !(attendu.startsWith("~") ? !e && new RegExp(attendu.slice(1), "i").test(r) : e === attendu)) rates.push(`« ${dit} » voulu ${attendu}, obtenu ${e || "rien"} ${panne} : ${r.slice(0, 200)}`);
  }
  assert.deepEqual(rates, []);
});
test("le corpus a au moins 300 phrases", () => assert.ok(Object.values(CORPUS).flat().length >= 300));

test("ce qui est écrit au clavier ne passe jamais par l'oral, et les phrases claires ne bougent pas", async () => {
  for (const q of ["j'ai payé 30 euros de courses", "combien il me reste", "mets le loyer à 650 euros", "c'est quoi un ETF", "rendez-vous à 18h30", "je veux dire merci à mamie", "nous nous sommes mariés"]) { assert.equal(ecrit(q), q); assert.equal(autrement(q), q); }
  assert.equal(ecrit("euh"), "euh"); assert.equal(ecrit(""), "");
});
test("une détresse dite à voix haute garde ses mots : l'alerte passe toujours", async () => {
  for (const q of ["je veux mourir", "je veux en finir", "j'ai envie de me tuer", "mon mari me frappe", "j'ai avalé des médicaments", "mon fils a bu de l'essence", "il ne respire plus", "euh je veux mourir", "aidez-moi il me tape"]) { assert.match(ecrit(q), new RegExp(q.replace(/^euh /, "")), q); assert.equal(urgente(autrement(ecrit(q))), urgente(q), q); }
  await ouvrir("simple", "budget"); await dire("euh je veux mourir"); assert.match(texte(), /3114/);
});
test("coupée avant la fin (page quittée, micro perdu), la phrase reste dans le champ, à la suite, et rien n'est noté", async () => {
  await ouvrir("simple", "budget"); F.fini = false; const avant = photo(E(), M()); assert.match(ecran(), /data-a="pep-dicter" aria-label="Parler à Pépite"/); assert.match(texte(), /Écris-moi ou dicte-moi/);
  F.entendu = "j'ai payé euh cinquante euros non pardon soixante euros de courses"; await faire("pep-dicter"); assert.equal(champ.value, "j'ai payé 60 euros de courses"); assert.equal(ecart(avant, photo(E(), M())), "", "rien n'est noté");
  F.entendu = "et huit euros d'essence"; await faire("pep-dicter"); assert.equal(champ.value, "j'ai payé 60 euros de courses, et 8 euros d'essence"); assert.equal(ecart(avant, photo(E(), M())), "");
  F.entendu = "douze euros"; champ.value = "ajoute la cantine à"; await faire("pep-dicter"); assert.equal(champ.value, "ajoute la cantine à 12 euros");
});
test("on se tait : la phrase part toute seule, sans toucher « envoyer »", async () => {
  await ouvrir("simple", "budget"); const n = M().depenses.length; F.entendu = "j'ai payé euh soixante-trois euros de courses"; await faire("pep-dicter"); assert.equal(champ.value, "", "le champ est vide : c'est parti"); assert.match(texte(), /j'ai payé 63 euros de courses|j&#39;ai payé 63 euros de courses|63 €/); assert.ok(M().depenses.length >= n); assert.match(JSON.stringify(M()), /6300/, "et c'est noté");
  champ.value = "courses"; F.entendu = "quarante et un euros"; await faire("pep-dicter"); assert.equal(champ.value, ""); assert.match(texte(), /41 € pour « Courses »/, "ce qui était déjà écrit part avec");
});
test("la fenêtre d'écoute fermée, vide ou en panne : le champ garde ce qui était écrit, sans message", async () => {
  await ouvrir("simple", "budget"); champ.value = "courses 30"; const t = texte(); for (const x of ["", null, "   "]) { F.entendu = x; await faire("pep-dicter"); assert.equal(champ.value, "courses 30"); assert.equal(texte(), t); }
});
test("un téléphone sans fenêtre d'écoute, ou la dictée enlevée : pas de bouton, et rien n'en parle", async () => {
  await ouvrir("simple", "budget"); F.oui = false; await Dictee.preparer(); assert.doesNotMatch(ecran(), /pep-dicter|i-mic/); assert.doesNotMatch(texte(), /micro|dict/i); F.oui = true; await Dictee.preparer(); assert.ok(Dictee.possible());
  CONFIG.dictee = false; try { assert.ok(!Dictee.possible()); assert.doesNotMatch(ecran(), /pep-dicter/); assert.equal((await Dictee.dicter()).texte, ""); } finally { CONFIG.dictee = true; }
});
test("deux touches de suite n'ouvrent qu'une fenêtre d'écoute", async () => {
  await ouvrir("simple", "budget"); F.entendu = "bonjour"; const n = F.ouvertures; await Promise.all([Dictee.dicter(), Dictee.dicter()]); assert.equal(F.ouvertures, n + 1);
});
