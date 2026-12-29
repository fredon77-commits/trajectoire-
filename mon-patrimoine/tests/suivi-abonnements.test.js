// Mes abonnements : repérage, total, décisions. Tous les chiffres sont inventés et vérifiés à la main.
import test from "node:test"; import assert from "node:assert/strict";
import { reperer, hausses, decider, rythmer, oublier, cleAbo, decisions, lireNom } from "../app/js/calculs/abonnements.js";
import { moisVide, moisSuivant } from "../app/js/calculs/budget.js";

const copie = (x) => JSON.parse(JSON.stringify(x));
const C = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o });
const mois = (cle, o = {}) => ({ ...moisVide(cle), comptes: [{ id: "cc", nom: "Compte courant", solde: 100000 }], ...o });
const etat = (...L) => ({ mois: Object.fromEntries(L.map((m) => [m.cle, m])) });
const poste = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, compte: "cc", ops });
const op = (id, montant, note, date, sig) => ({ id, montant, note, date, ...(sig ? { sig: `${date}|${-montant}|${sig}` } : {}) });
const noms = (L) => L.map((x) => x.nom);

test("les charges connues comptent, le loyer et le crédit non, du plus cher au moins cher", () => {
  const e = etat(mois("2026-12", { charges: [C("a", "Loyer", 70000), C("b", "Netflix", 1399), C("c", "Internet", 2999), C("d", "Téléphone", 1099), C("e", "Crédit auto", 21000), C("f", "Salle de sport", 2990), C("g", "Électricité, gaz", 8000)] })), r = reperer(e, "2026-12");
  assert.deepEqual(noms(r.surs), ["Internet", "Salle de sport", "Netflix", "Téléphone"]);
  assert.equal(r.parMois, 2999 + 2990 + 1399 + 1099); assert.equal(r.parMois, 8487); assert.equal(r.parAn, 101844); assert.deepEqual(r.doutes, []);
});

test("une charge inconnue qui revient deux mois est proposée, jamais comptée d’office", () => {
  const p = mois("2026-11", { charges: [C("a", "Club Pêche", 1990)] }), e = etat(p, { ...moisSuivant(p, "2026-12") }), r = reperer(e, "2026-12");
  assert.deepEqual(noms(r.doutes), ["Club Pêche"]); assert.equal(r.parMois, 0);
  decider(e, r.doutes[0], "garde", { reel: "2026-12", le: "2026-12-10" }); assert.equal(reperer(e, "2026-12").parMois, 1990);
  assert.deepEqual(reperer(etat(mois("2026-12", { charges: [C("a", "Club Pêche", 1990)] })), "2026-12").doutes, [], "vue un seul mois : on ne dit rien");
});

test("un relevé importé : la même somme une fois par mois est repérée, les courses et les cafés non", () => {
  const D = (k, j) => [op(`n${k}`, 899, "Spotify", `2026-${k}-0${j}`, "PRLV SEPA SPOTIFY AB"), op(`v${k}`, 1200, "Vidéoclub du Port", `2026-${k}-15`, "CB VIDEOCLUB DU PORT"), op(`c${k}`, 4500, "Carrefour City", `2026-${k}-12`, "CB CARREFOUR CITY"), op(`x${k}`, 250, "Chez Lulu", `2026-${k}-03`, "CB CHEZ LULU"), op(`y${k}`, 250, "Chez Lulu", `2026-${k}-04`, "CB CHEZ LULU")];
  const e = etat(mois("2026-10", { depenses: [poste("d", "Divers", 9000, D("10", 5))] }), mois("2026-11", { depenses: [poste("d", "Divers", 9000, D("11", 6))] }), mois("2026-12", { depenses: [poste("d", "Divers", 9000, D("12", 5))] })), r = reperer(e, "2026-12");
  assert.deepEqual(noms(r.surs), ["Spotify"]); assert.equal(r.parMois, 899); assert.deepEqual(noms(r.doutes), ["Vidéoclub du Port"]);
});

test("un abonnement plus payé depuis deux mois ne compte plus", () => {
  const e = etat(...["2026-08", "2026-09"].map((k) => mois(k, { depenses: [poste("d", "Divers", 9000, [op(`n${k}`, 899, "Spotify", `${k}-05`)])] })), mois("2026-12"));
  assert.deepEqual(reperer(e, "2026-12").surs, []);
});

test("une enseigne connue vue une seule fois est proposée, et déjà dans les charges elle n’est pas comptée deux fois", () => {
  const O = [op("o", 1399, "Netflix", "2026-12-04")], r = reperer(etat(mois("2026-12", { depenses: [poste("d", "Loisirs", 9000, O)] })), "2026-12"); assert.deepEqual([noms(r.surs), noms(r.doutes)], [[], ["Netflix"]]);
  const s = reperer(etat(mois("2026-12", { charges: [C("a", "Netflix", 1399)], depenses: [poste("d", "Loisirs", 9000, O)] })), "2026-12"); assert.equal(s.parMois, 1399); assert.equal(s.doutes.length, 0);
});

test("deux séries chez la même enseigne s’additionnent, et une hausse se voit", () => {
  const e = etat(...["2026-11", "2026-12"].map((k) => mois(k, { depenses: [poste("d", "Divers", 9000, [op(`a${k}`, 99, "Apple", `${k}-02`, "APPLE.COM/BILL"), op(`b${k}`, 1099, "Apple", `${k}-09`, "APPLE.COM/BILL")])] }))); assert.equal(reperer(e, "2026-12").parMois, 1198);
  const p = mois("2026-11", { charges: [C("a", "Netflix", 1399)] }), n = moisSuivant(p, "2026-12"); n.charges[0].montant = 1599; assert.equal(reperer(etat(p, n), "2026-12").surs[0].ecart, 200);
});

test("arrêter enlève la ligne des mois à venir, garde le mois en cours et les mois vécus", () => {
  const n = mois("2026-11", { charges: [C("a", "Netflix", 1399), C("b", "Loyer", 70000)] }), d = moisSuivant(n, "2026-12"), j = moisSuivant(d, "2027-01"), e = etat(n, d, j), avant = copie(e);
  decider(e, reperer(e, "2026-12").surs[0], "stop", { reel: "2026-12", le: "2026-12-10" });
  assert.deepEqual(e.mois["2026-11"], avant.mois["2026-11"], "un mois vécu ne bouge pas"); assert.deepEqual(noms(e.mois["2026-12"].charges), ["Netflix", "Loyer"]); assert.deepEqual(noms(e.mois["2027-01"].charges), ["Loyer"]);
  assert.deepEqual(noms(moisSuivant(e.mois["2026-12"], "2027-01").charges), ["Loyer"], "un mois préparé plus tard ne la reprend pas");
  const r = reperer(e, "2026-12"); assert.equal(r.parMois, 0); assert.deepEqual(noms(r.arretes), ["Netflix"]); assert.equal(r.arretes[0].encore, undefined);
  // Un mois plus tard, elle est toujours dans les arrêtés, avec son montant.
  assert.deepEqual(reperer(e, "2027-01").arretes.map((x) => [x.nom, x.parMois]), [["Netflix", 1399]]);
  // Remise : le mois en cours et le suivant la retrouvent.
  decider(e, reperer(e, "2026-12").arretes[0], null, { reel: "2026-12", le: "2026-12-11", id: "neuf" }); assert.deepEqual(noms(e.mois["2027-01"].charges).sort(), ["Loyer", "Netflix"]); assert.equal(e.mois["2026-12"].charges[0].unefois, undefined); assert.equal(reperer(e, "2026-12").parMois, 1399); assert.deepEqual(e.abos, {});
});

test("remettre un abonnement arrêté depuis longtemps recrée la charge", () => {
  const e = { ...etat(mois("2027-03", { charges: [C("b", "Loyer", 70000)] })), abos: { netflix: { choix: "stop", le: "2026-12-10", nom: "Netflix", ligne: { nom: "Netflix", icone: "tv", montant: 1399, jour: 4, compte: "parti" } } } }, x = reperer(e, "2027-03").arretes[0];
  decider(e, x, null, { reel: "2027-03", le: "2027-03-01", id: "neuf" }); assert.deepEqual(e.mois["2027-03"].charges[1], { id: "neuf", nom: "Netflix", icone: "tv", montant: 1399, jour: 4, compte: "cc", etat: "avenir" });
});

test("arrêté mais encore payé le mois suivant : on le dit", () => {
  const e = etat(...["2026-11", "2026-12", "2027-01"].map((k) => mois(k, { depenses: [poste("d", "Divers", 9000, [op(`a${k}`, 1399, "Netflix", `${k}-04`, "PRLV NETFLIX")])] }))); e.abos = { netflix: { choix: "stop", le: "2026-12-10", nom: "Netflix" } };
  assert.equal(reperer(e, "2026-12").arretes[0].encore, undefined); assert.equal(reperer(e, "2027-01").arretes[0].encore, "2027-01-04");
});

test("payé une fois par an : un douzième par mois, pas repris le mois suivant, toujours dans la liste ensuite", () => {
  const e = etat(mois("2026-12", { charges: [C("a", "Amazon Prime", 6990)] })); rythmer(e, reperer(e, "2026-12").surs[0], "an", { reel: "2026-12", le: "2026-12-10" });
  const r = reperer(e, "2026-12"); assert.equal(r.parMois, 583); assert.equal(r.parAn, 6990); e.mois["2027-01"] = moisSuivant(e.mois["2026-12"], "2027-01"); assert.equal(e.mois["2027-01"].charges.length, 0); assert.equal(reperer(e, "2027-01").parAn, 6990);
  rythmer(e, reperer(e, "2026-12").surs[0], "mois", { reel: "2026-12", le: "2026-12-11" }); assert.equal(reperer(e, "2026-12").parMois, 6990); assert.deepEqual(e.abos, {});
});

test("ce n’en est pas un : la ligne sort de la liste, la charge reste ; oublier la fait revenir", () => {
  const e = etat(mois("2026-12", { charges: [C("a", "Sport", 5000)] })); decider(e, reperer(e, "2026-12").surs[0], "non", { reel: "2026-12", le: "2026-12-10" });
  const r = reperer(e, "2026-12"); assert.deepEqual([r.surs.length, r.doutes.length, r.arretes.length], [0, 0, 0]); assert.deepEqual(noms(r.non), ["Sport"]); assert.equal(e.mois["2026-12"].charges.length, 1); oublier(e, r.non[0].cle); assert.equal(reperer(e, "2026-12").surs.length, 1);
});

test("deux lignes du même nom restent deux abonnements distincts", () => {
  const e = etat(mois("2026-12", { charges: [C("a", "Téléphone", 1000), C("b", "Téléphone", 2000)] })), r = reperer(e, "2026-12"); assert.equal(r.surs.length, 2); assert.equal(r.parMois, 3000);
  decider(e, r.surs[0], "stop", { reel: "2026-12", le: "2026-12-10" }); const s = reperer(e, "2026-12"); assert.equal(s.parMois, 1000); assert.equal(s.arretes[0].montant, 2000); assert.equal(e.mois["2026-12"].charges.filter((x) => x.unefois).length, 1);
});

test("un poste « Abonnements » compte s’il n’est pas détaillé", () => {
  assert.equal(reperer(etat(mois("2026-12", { depenses: [poste("d", "Abonnements", 4000)] })), "2026-12").parMois, 4000);
  const O = (k) => [op(`n${k}`, 1399, "Netflix", `${k}-04`)], r = reperer(etat(mois("2026-11", { depenses: [poste("d", "Abonnements", 4000, O("2026-11"))] }), mois("2026-12", { depenses: [poste("d", "Abonnements", 4000, O("2026-12"))] })), "2026-12"); assert.deepEqual(noms(r.surs), ["Netflix"]);
});

test("rien, un état vide, une sauvegarde abîmée, une écriture non latine : jamais d’erreur", () => {
  for (const e of [{ mois: {} }, etat(mois("2026-12")), { ...etat(mois("2026-12")), abos: "x" }, { ...etat(mois("2026-12")), abos: { a: 3, b: null, c: { choix: "?" }, d: { choix: "stop", ligne: { nom: 4 } } } }]) assert.equal(reperer(e, "2026-12").parMois, 0);
  assert.match(cleAbo("會員"), /^[\w.:-]{1,64}$/); assert.match(cleAbo("É".repeat(200)), /^[\w.:-]{1,64}$/); assert.equal(lireNom(""), null); assert.deepEqual(decisions({ abos: [] }), {});
  assert.equal(reperer(etat(mois("2026-12", { charges: [C("a", "Netflix", 99999999900)] })), "2026-12").parAn, 1199999998800);
});

test("un abonnement plus cher que le mois d’avant se dit ; pas des centimes, pas une fois la réponse donnée", () => {
  const p = mois("2026-11", { charges: [C("a", "Netflix", 1399), C("b", "Internet", 2999), C("c", "Téléphone", 1099)] }), e = etat(p, mois("2026-12", { charges: [C("a", "Netflix", 1599), C("b", "Internet", 3019), C("c", "Téléphone", 999)] })), r = reperer(e, "2026-12");
  assert.deepEqual(hausses(r).map((x) => [x.nom, x.ecart]), [["Netflix", 200]]); decider(e, hausses(r)[0], "garde", { reel: "2026-12", le: "2026-12-10" }); assert.deepEqual(hausses(reperer(e, "2026-12")), []); assert.deepEqual(hausses(reperer(etat(p), "2026-11")), []);
});

test("une charge notée une fois par an ou par trimestre compte à son vrai rythme, même les mois où elle ne tombe pas", () => {
  const an = { ...C("a", "Amazon Prime", 6990), tous: 12, du: "2026-09" }, tri = { ...C("t", "Box Internet", 9000), tous: 3, du: "2026-09" }, e = etat(mois("2026-09", { charges: [an, tri, C("n", "Netflix", 1349)] })); let r = reperer(e, "2026-09"); const x = (n) => r.surs.find((y) => y.nom === n);
  assert.deepEqual(["Amazon Prime", "Box Internet", "Netflix"].map((n) => [x(n).rythme, x(n).parAn]), [["an", 6990], ["3", 36000], ["mois", 16188]]); assert.equal(r.parAn, 6990 + 36000 + 16188);
  const o = etat(mois("2026-10", { charges: [C("n", "Netflix", 1349)], dort: { charges: [an, tri], revenus: [] } })); r = reperer(o, "2026-10"); assert.equal(r.parAn, 6990 + 36000 + 16188); assert.match(x("Box Internet").raison, /Prochaine fois en décembre/);
  decider(o, x("Amazon Prime"), "stop", { reel: "2026-10", le: "2026-10-02", id: "z" }); assert.ok(!o.mois["2026-10"].dort.charges.some((y) => y.id === "a")); r = reperer(o, "2026-10"); assert.equal(r.arretes[0].nom, "Amazon Prime");
  decider(o, r.arretes[0], "garde", { reel: "2026-10", le: "2026-10-03", id: "z" }); assert.deepEqual(o.mois["2026-10"].dort.charges.map((y) => [y.nom, y.tous]).sort(), [["Amazon Prime", 12], ["Box Internet", 3]]);
  r = reperer(o, "2026-10"); rythmer(o, x("Box Internet"), "mois", { reel: "2026-10", le: "2026-10-03", id: "z" }); assert.ok(o.mois["2026-10"].charges.some((y) => y.nom === "Box Internet" && !y.tous)); r = reperer(o, "2026-10"); assert.equal(x("Box Internet").parAn, 108000);
});
