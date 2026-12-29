// Les paiements prévus : une date à venir se garde sur la ligne, et ne compte que quand la personne dit que c'est arrivé. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const { monde, propres, E } = await import("./pepite-aide.js"); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.navigator.vibrate ??= () => {};
const Etat = await import("../app/js/etat.js"), Fiche = await import("../app/js/ecrans/actif.js"), Div = await import("../app/js/ecrans/dividende.js"), Page = await import("../app/js/ecrans/patrimoine.js"), { faire, nav } = await import("../app/js/ui.js"), { opsDe } = await import("../app/js/calculs/mouvements.js");
const eu = (n) => Math.round(n * 100), JOUR = Etat.auj(), dans = (j) => { const d = new Date(`${JOUR}T12:00`); d.setDate(d.getDate() + j); return Etat.auj(d); }, bouton = { closest: () => null, dataset: {}, classList: { add() {}, remove() {}, toggle() {} } };
const nu = (html) => propres(html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${(n / 100).toLocaleString("fr-FR")} € `).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(), haute = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", fiche = (v) => { nav.p = { v }; return nu(Fiche.actif()); }, fin = () => { nav.feuilles = []; nav.pile = []; };
const chez = () => { fin(); monde("vide", "patrimoine"); Etat.maj((e) => { e.actifs = [{ id: "p", classe: "fonds-euros", nom: "Fonds Exemple", valeur: eu(1000), cout: eu(1000), depuis: dans(-200), maj: JOUR }, { id: "t", classe: "action", nom: "Titre Alpha", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 10, prix: eu(50), prixAchat: eu(40), depuis: dans(-300), maj: JOUR }]; e.histo = []; }); return E(); }, l = (id) => E().actifs.find((a) => a.id === id);
const case_ = (v) => ({ value: String(v), closest: () => null, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} });
const prevoir = (id, t, jour, montant) => { faire("mouvement", { v: id, t }); faire("mv-d", {}, { value: jour }); faire("mv-montant", {}, case_(montant)); const vue = nu(haute()); faire("mv-ok", {}, bouton); return vue; };

test("une date à venir : le paiement se garde sur la ligne, sans rien compter", () => {
  chez(); const avant = JSON.stringify([l("p").valeur, l("p").ops || null]), vue = prevoir("p", "revenu", dans(20), 12); assert.match(vue, /Cette date n’est pas arrivée/); assert.match(vue, /Ajouter aux prévus/); assert.doesNotMatch(vue, /C’est noté/);
  assert.equal(JSON.stringify([l("p").valeur, l("p").ops || null]), avant, "ni la valeur ni les mouvements ne bougent"); assert.deepEqual(l("p").prevus.map((p) => [p.t, p.d, p.montant]), [["revenu", dans(20), eu(12)]]);
  const t = fiche("p"); assert.match(t, /Prévu pas encore compté Argent à recevoir .*?12 € C’est arrivé Retirer/); assert.doesNotMatch(t, /à confirmer/); fin();
});
test("sans montant, rien ne se garde ; et une date passée se note comme avant", () => {
  chez(); faire("mouvement", { v: "p", t: "revenu" }); faire("mv-d", {}, { value: dans(5) }); faire("mv-ok", {}, bouton); assert.equal(l("p").prevus, undefined); fin();
  faire("mouvement", { v: "p", t: "revenu" }); assert.match(nu(haute()), /Une date à venir \? Je la garde en « prévu »\./); faire("mv-d", {}, { value: dans(-3) }); assert.match(nu(haute()), /C’est noté/); fin();
});
test("« C’est arrivé » : noté une seule fois, le prévu s’en va, et Annuler le remet", () => {
  chez(); prevoir("p", "revenu", dans(20), 12); const id = l("p").prevus[0].id; fin(); faire("prevu-fait", { v: "p", o: id }); assert.match(nu(haute()), /12/); faire("arg-choix", { v: "rien" }); faire("mv-ok", {}, bouton);
  assert.equal(l("p").prevus, undefined); assert.equal(opsDe(l("p")).filter((o) => o.t === "revenu" && o.montant === eu(12) && o.d === JOUR).length, 1, "à la date du jour, pas dans le futur");
  if (nav.feuilles.some((f) => f.cle === "bouge")) { faire("bouge-annuler", {}); assert.equal(l("p").prevus.length, 1, "l’annulation remet le prévu"); assert.equal(opsDe(l("p")).filter((o) => o.t === "revenu").length, 0); } fin();
});
test("retirer un prévu, et le jour venu il demande à être confirmé", () => {
  chez(); prevoir("p", "revenu", dans(20), 12); Etat.maj((e) => { e.actifs[0].prevus[0].d = dans(-1); }); assert.match(fiche("p"), /à confirmer/); faire("prevu-oter", { v: "p", o: l("p").prevus[0].id }); assert.equal(l("p").prevus, undefined); assert.doesNotMatch(fiche("p"), /Prévu pas encore compté/); fin();
});
test("un dividende à venir garde son nom, et se confirme dans la bonne feuille", () => {
  chez(); Div.noterDividende({ v: "t" }); faire("div-nom", {}, { value: "Titre Alpha" }); faire("div-d", {}, { value: dans(30) }); faire("div-montant", {}, case_(8)); assert.match(nu(haute()), /Ajouter aux prévus/); faire("div-ok", {}, bouton);
  const p = l("t").prevus?.[0]; assert.deepEqual([p?.t, p?.div, p?.montant, p?.nom], ["revenu", true, eu(8), "Titre Alpha"]); assert.equal(opsDe(l("t")).filter((o) => o.t === "revenu").length, 0); fin();
  faire("prevu-fait", { v: "t", o: p.id }); assert.match(nu(haute()), /Reçu quand/); faire("arg-choix", { v: "rien" }); faire("div-ok", {}, bouton); assert.equal(l("t").prevus, undefined); assert.equal(opsDe(l("t")).filter((o) => o.t === "revenu").length, 1); fin();
});
test("les prévus survivent à une sauvegarde, et un fichier abîmé ne casse rien", () => {
  chez(); prevoir("p", "revenu", dans(20), 12); const garde = Etat.relire(JSON.parse(JSON.stringify(E()))); assert.deepEqual(garde.actifs[0].prevus, l("p").prevus);
  const sale = JSON.parse(JSON.stringify(E())); sale.actifs[0].prevus = [null, 3, { t: "vol", d: dans(1), montant: 5 }, { t: "revenu", d: "hier", montant: 5 }, { t: "revenu", d: dans(2), montant: -5 }]; assert.equal(Etat.relire(sale).actifs[0].prevus, undefined); sale.actifs[0].prevus = "x"; assert.equal(Etat.relire(sale).actifs[0].prevus, undefined);
  assert.match(nu(Page.patrimoine()), /1 500 €/, "le total reste celui d’avant"); fin();
});
