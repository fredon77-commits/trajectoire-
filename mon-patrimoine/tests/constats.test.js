import test from "node:test";
import assert from "node:assert/strict";
import { constats, noterConstat } from "../app/js/calculs/constats.js";
import { CLASSES } from "../app/js/contenu/classes.js";

const JOUR = "2026-12-24", E = (...actifs) => ({ personnes: [{ id: "p1", nom: "Sam" }], vus: {}, actifs: actifs.map((a, i) => ({ id: `a${i}`, nom: CLASSES.find((c) => c.id === a.classe).nom, plateforme: "", maj: JOUR, ...a })) });
const tous = (e, o = {}) => constats(e, { jour: JOUR, tous: true, ...o }), regle = (L, r) => L.find((x) => x.regle === r), eu = (n) => n * 100;
const MENACE = /peut baisser|elle baisse|tout baisse|baisse avec|risque|perdre|perdue|pèse lourd|monte et descend/i;

test("le LEP : beaucoup dessus n'est jamais une alarme, et on ne dit jamais qu'il peut baisser", () => {
  const e = E({ classe: "lep", valeur: eu(9000) }, { classe: "etf", valeur: eu(500), cout: eu(400) }), L = tous(e, { depensesMois: eu(1000) }), x = regle(L, "garanti-beaucoup");
  assert.ok(x); assert.equal(x.ton, "info"); assert.match(x.texte, /ne baisse pas/); assert.match(x.texte, /prix peuvent monter plus vite/); assert.match(x.pourquoi, /C’est toi qui décides/); assert.doesNotMatch(`${x.texte} ${x.pourquoi} ${x.action?.texte || ""}`, /surplus|travailler ailleurs|où placer/i); assert.equal(regle(L, "ligne-lourde"), undefined);
  for (const c of L.filter((y) => y.sur.includes("a0"))) { assert.notEqual(c.ton, "alerte"); assert.doesNotMatch(c.texte, MENACE); }
});
test("toutes les classes, une par une, en très grosse ligne : aucun placement garanti n'est dit risqué", () => {
  for (const c of CLASSES.filter((x) => !x.dette)) for (const depensesMois of [0, eu(500), eu(90000)]) {
    const L = tous(E({ classe: c.id, valeur: eu(60000), cout: eu(50000) }, { classe: "compte-courant", nom: "Autre", valeur: eu(100) }), { depensesMois }), dessus = L.filter((x) => x.sur.includes("a0"));
    if (/^garanti/.test(c.nature)) for (const x of dessus) { assert.notEqual(x.ton, "alerte", `${c.id} : ${x.titre}`); assert.doesNotMatch(`${x.titre} ${x.texte}`, MENACE, c.id); }
    if (c.nature === "usage" || c.id === "residence") assert.deepEqual(dessus, [], c.id);
    if (["etf", "fonds", "pea", "assurance-vie", "per"].includes(c.id)) assert.equal(regle(L, "ligne-lourde"), undefined, `${c.id} est déjà réparti`);
    if (["action", "or", "crowdlending", "private-equity"].includes(c.id)) assert.ok(regle(L, "ligne-lourde"), c.id);
    if (c.groupe === "crypto") assert.ok(regle(L, "crypto"));
    for (const x of L) { assert.ok(x.titre && x.texte && x.pourquoi, x.regle); assert.ok(x.id.length <= 64); assert.doesNotMatch(`${x.titre} ${x.texte} ${x.pourquoi}`, /[—–']|[^\u00a0]%|undefined|null|NaN|(^|\s)(achète|vends|vendez|tu dois|il faut)\s/i, `${c.id} ${x.regle}`); }
  }
});
test("l'action seule, l'or, le logement : chacun ses mots", () => {
  assert.match(regle(tous(E({ classe: "action", nom: "Société Alpha", valeur: 5000 }, { classe: "etf", valeur: 5000 })), "ligne-lourde").texte, /Société Alpha représente 50\u00a0%.*Si elle va mal/); assert.match(regle(tous(E({ classe: "or", valeur: 5000 }, { classe: "etf", valeur: 5000 })), "ligne-lourde").titre, /métaux/);
  const studio = regle(tous(E({ classe: "locatif", nom: "Studio", valeur: eu(100000) }, { classe: "livret-a", valeur: eu(5000) })), "ligne-lourde"); assert.equal(studio.ton, "info"); assert.match(studio.texte, /tes biens/);
  assert.ok(regle(tous(E({ classe: "action", nom: "Alpha", valeur: 1500, enveloppe: "pea" }, { classe: "action", nom: "alpha", valeur: 1500, enveloppe: "cto" }, { classe: "etf", valeur: 7000 })), "ligne-lourde"), "la même entreprise dans deux enveloppes compte ensemble"); assert.equal(regle(tous(E({ classe: "action", valeur: 5000 })), "ligne-lourde"), undefined, "une seule ligne : rien à comparer");
});
test("plafond : intérêts normaux, montant à vérifier, place restante de la même personne", () => {
  const e = E({ classe: "lep", valeur: eu(10120) }, { classe: "livret-a", valeur: eu(20000) }, { classe: "ldds", valeur: eu(12000), qui: "p2" }); e.personnes.push({ id: "p2", nom: "Alex" });
  const x = tous(e).find((y) => y.id === "livret-plafond:a0"); assert.equal(x.ton, "info"); assert.match(x.texte, /intérêts continuent/); assert.match(x.texte, /2\s950\s€ de place sur le Livret A et 12\s000\s€ de place sur le LDDS/); assert.ok(tous(e).some((y) => y.id === "livret-plafond:a2"));
  assert.match(regle(tous(E({ classe: "livret-jeune", valeur: eu(5000) })), "livret-plafond").texte, /vérifie le montant/); assert.equal(regle(tous(E({ classe: "livret-a", valeur: eu(20000) })), "livret-plafond"), undefined);
  assert.doesNotMatch(regle(tous(E({ classe: "livret-a", valeur: eu(23000) })), "livret-plafond").texte, /LEP/, "la place du LEP n'est dite qu'à qui en a déjà un");
});
test("LEP : la condition de revenus est rappelée", () => { const x = regle(tous(E({ classe: "lep", valeur: eu(3000) })), "lep-revenus"); assert.match(x.texte, /chaque année/); assert.match(x.pourquoi, /23\s028/); });
test("épargne de secours : légère, en place, ou rien quand on ne connaît pas les dépenses", () => {
  const e = E({ classe: "livret-a", valeur: eu(2500) }); assert.equal(regle(tous(e, { depensesMois: eu(1000) }), "secours").ton, "alerte"); assert.equal(regle(tous(e, { depensesMois: eu(800) }), "secours").ton, "ok"); assert.equal(regle(tous(e), "secours"), undefined);
});
test("garantie des dépôts : par personne et par banque, Livret A, LDDS et LEP à part", () => {
  const c = (v, x = {}) => ({ classe: "livret-bancaire", valeur: eu(v), plateforme: "Banque A", ...x }), r = (...L) => regle(tous(E(...L)), "garantie-depots");
  assert.equal(r(c(70000)), undefined); assert.equal(r(c(85000)).ton, "info"); assert.equal(r(c(60000), c(50000, { plateforme: "banque a" })).ton, "alerte"); assert.equal(r(c(60000), c(50000, { plateforme: "Banque B" })), undefined); assert.equal(r(c(60000), c(50000, { qui: "p2" })), undefined);
  assert.equal(r(c(79000), { classe: "livret-a", valeur: eu(22950), plateforme: "Banque A" }), undefined); assert.equal(r(c(200000, { plateforme: "" })), undefined, "banque inconnue : on ne suppose rien");
  const av = (v) => regle(tous(E({ classe: "assurance-vie", valeur: eu(v), cout: 1, plateforme: "Assureur A" })), "garantie-assurance"); assert.ok(av(60000)); assert.equal(av(50000), undefined);
});
test("crypto, dettes chères, endettement, une seule plateforme, variété", () => {
  assert.ok(regle(tous(E({ classe: "bitcoin", valeur: 1100 }, { classe: "etf", valeur: 8900 })), "crypto")); assert.equal(regle(tous(E({ classe: "bitcoin", valeur: 1000 }, { classe: "etf", valeur: 9000 })), "crypto"), undefined);
  assert.match(regle(tous(E({ classe: "revolving", valeur: eu(900), taux: 21.5 })), "dettes-cheres").texte, /21,5\u00a0% par an/); assert.equal(regle(tous(E({ classe: "credit-conso", valeur: eu(900), taux: 2 })), "dettes-cheres"), undefined); assert.equal(regle(tous(E({ classe: "credit-immo", valeur: eu(900) })), "dettes-cheres"), undefined);
  assert.equal(regle(tous(E({ classe: "residence", valeur: eu(200000) }, { classe: "credit-immo", valeur: eu(180000) })), "endettement").ton, "info"); assert.equal(regle(tous(E({ classe: "voiture", valeur: eu(10000) }, { classe: "credit-auto", valeur: eu(9000) })), "endettement").ton, "alerte");
  const t = (p) => ["etf", "fonds", "obligations"].map((classe) => ({ classe, valeur: eu(12000), cout: 1, plateforme: p })); assert.ok(regle(tous(E(...t("Courtier A"))), "une-plateforme")); assert.equal(regle(tous(E(...t("Courtier A"), { classe: "etf", valeur: 1, plateforme: "Courtier B" })), "une-plateforme"), undefined);
  assert.equal(regle(tous(E({ classe: "livret-a", valeur: 100 }, { classe: "etf", valeur: 100 }, { classe: "locatif", valeur: 100 }, { classe: "voiture", valeur: 100 })), "variete")?.ton, "ok");
});
test("ce qui manque : prix du jour, prix ancien, prix d'achat, date, frais", () => {
  const p = { classe: "etf", quantite: 2, prix: 5000, prixAchat: 4000, depuis: "2025-01-01" }, r = (x, n) => regle(tous(E({ ...p, ...x })), n); assert.deepEqual(tous(E(p)), []);
  assert.equal(r({ prix: null }, "prix-manquant").action.a, "actif-prix"); assert.equal(r({ maj: "2026-11-01" }, "prix-anciens").action.a, "actualiser"); assert.match(r({ maj: "2026-08-01" }, "prix-anciens").texte, /5 mois/); assert.equal(r({ prixAchat: null }, "achat-manquant").action.d.v, "a0"); assert.equal(r({ depuis: undefined }, "date-manquante").action.a, "actif-date");
  assert.equal(regle(tous(E({ classe: "livret-a", valeur: 100, maj: "2025-01-01" })), "prix-anciens"), undefined, "un livret n'a pas de prix à rafraîchir");
  assert.ok(regle(tous(E({ classe: "assurance-vie", valeur: eu(5000), cout: eu(5000), ops: [{ id: "d", d: "2024-01-01", t: "achat", montant: eu(5000) }, { id: "f", d: "2026-06-01", t: "frais", montant: eu(100) }] })), "frais"));
});
test("trois au plus, les plus utiles d'abord, jamais deux qui se contredisent", () => {
  const riche = E({ classe: "livret-a", valeur: eu(22950) }, { classe: "lep", valeur: eu(10000) }, { classe: "bitcoin", quantite: 1, prix: eu(9000), prixAchat: null }, { classe: "revolving", valeur: eu(2000), taux: 20 }, { classe: "action", nom: "Alpha", quantite: 9, prix: eu(3000), prixAchat: 1, maj: "2026-01-01" }), L = constats(riche, { jour: JOUR, depensesMois: eu(2000) });
  assert.equal(L.length, 3); assert.equal(L[0].regle, "dettes-cheres"); assert.equal(new Set(L.map((x) => x.regle)).size, 3); assert.equal(L[0].poids, undefined);
  for (const depensesMois of [eu(500), eu(5000), eu(50000)]) assert.ok(!regle(tous(riche, { depensesMois }), "garanti-beaucoup"), "une dette chère passe avant tout placement");
  const sage = constats(E({ classe: "livret-a", valeur: eu(22950) }, { classe: "lep", valeur: eu(10000) }), { jour: JOUR, depensesMois: eu(1000) }).map((x) => x.regle); assert.ok(sage.includes("livret-plafond")); assert.ok(!sage.includes("garanti-beaucoup"));
  assert.ok(!regle(tous(E({ classe: "livret-a", valeur: eu(3000) }), { depensesMois: eu(2000) }), "garanti-beaucoup"), "épargne de secours légère : on ne parle pas de surplus");
});
test("« C'est noté » range un conseil trois mois", () => {
  const e = E({ classe: "bitcoin", valeur: 5000, cout: 1 }, { classe: "etf", valeur: 5000, cout: 1 }), voit = (jour) => constats(e, { jour }).some((x) => x.id === "crypto"); assert.ok(voit(JOUR)); noterConstat(e, "crypto", JOUR); assert.ok(!voit(JOUR)); assert.ok(!voit("2027-03-01")); assert.ok(voit("2027-03-25")); assert.ok(regle(tous(e), "crypto"));
});
test("les montants passent par la fonction donnée, pour le mode discret", () => { assert.match(regle(tous(E({ classe: "revolving", valeur: eu(900) }), { eur: () => "•••" }), "dettes-cheres").texte, /Il reste •••/); assert.deepEqual(tous(E()), []); });
