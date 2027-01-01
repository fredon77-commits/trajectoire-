// « C'est payé » : pour ce mois-ci, pour ce mois-ci et les suivants, ou pour toute l'année en une fois. Ce qui est payé d'avance ne sort plus du compte.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
const Et = await import("../app/js/etat.js"), { nav, faire } = await import("../app/js/ui.js"), { etape } = await import("../app/js/ecrans/etapes.js"), B = await import("../app/js/calculs/budget.js"), { payer } = await import("../app/js/calculs/avance.js"), R = await import("../app/js/calculs/rythme.js");
await (await import("../app/js/services/moteur.js")).chargerTard();
const C = (id, nom, montant, jour, etat = "avenir", plus = {}) => ({ id, nom, icone: "tag", montant, jour, compte: "cc", etat, ...plus }), nu = (t) => t.replace(/<[^>]+>/g, " ").replace(/[\s  ]+/g, " "), vue = () => etape(), page = () => nu(vue()), el = (value) => ({ value, dataset: {}, closest: () => ({ classList: { toggle() {} } }) }), fin = () => { nav.feuilles = []; nav.pile = []; };
const poser = (charges) => { monde("simple", "budget"); const m = M(); Et.maj(() => { m.charges = charges; m.genere = Date.now(); m.dates = 1; }); nav.page = "etape"; nav.p = { v: "charges" }; faire("paye-voir", { v: "rien" }); faire("paye-voir", { v: "rien" }); return m.cle; };
const suivant = (cle = M().cle, n = 1) => { let m = E().mois[cle]; for (let i = 0; i < n; i++) m = B.moisSuivant(m, B.decaler(m.cle, 1)); return m; }, la = (m, id) => m.charges.find((c) => c.id === id), dejaLa = (o) => nav.feuilles.some((f) => f.cle === "deja" && !f.sort) && faire("deja-ok", { o }), fin_ = () => Et.bilanDe(M()).finApres;

test("cochée à la main, elle propose pour combien de temps ; cochée par sa date, un loyer ne demande rien", () => {
  poser([C("a", "Box Exemple", 3000, 30), C("l", "Loyer", 60000, 2, "inclus", { auto: true }), C("p", "Assurance Exemple, provision", 4200, 1, "inclus", { auto: true })]);
  assert.doesNotMatch(vue(), /data-a="paye-voir" data-v="[al]"/); assert.match(vue(), /data-a="paye-voir" data-v="p"/, "une provision le propose tout de suite");
  faire("charge-etat", { v: "a" }); dejaLa("1"); assert.match(vue(), /data-a="paye-voir" data-v="a"/);
  faire("paye-voir", { v: "a" }); assert.match(page(), /C’est payé pour combien de temps \? Ce mois-ci Ce mois-ci et les suivants Toute l’année, en une fois/); fin();
});
test("ce mois-ci et les suivants : elle reste cochée chaque mois et ne sort plus du compte, puis on revient dessus", () => {
  const cle = poser([C("p", "Garantie Exemple", 5000, 28), C("l", "Loyer", 60000, 29)]), avant = fin_(); faire("charge-etat", { v: "p" }); dejaLa("0"); assert.match(page(), /pour combien de temps/, "la question s’ouvre toute seule pour une garantie"); faire("paye-pour", { v: "p", o: "tous" });
  assert.deepEqual([la(M(), "p").etat, la(M(), "p").avance], ["inclus", 1]); assert.equal(fin_(), avant + 5000, "rien ne sort du compte"); assert.match(page(), /tous les mois/); assert.match(page(), /Et 50 € par mois déjà payés d’avance/);
  for (const n of [1, 2, 14]) assert.deepEqual([la(suivant(cle, n), "p").etat, la(suivant(cle, n), "p").montant, la(suivant(cle, n), "l").etat], ["inclus", 5000, "avenir"], `mois +${n}`);
  Et.maj(() => { E().mois[B.decaler(cle, 1)] = suivant(); }); faire("paye-voir", { v: "p" }); faire("charge-etat", { v: "p" }); assert.match(page(), /Payée d’avance : je la coche chaque mois/, "toucher « c’est payé » rouvre le choix, sans rien défaire"); assert.equal(la(M(), "p").etat, "inclus");
  faire("paye-pour", { v: "p", o: "ici" }); const s = E().mois[B.decaler(cle, 1)]; assert.deepEqual([la(M(), "p").etat, la(M(), "p").avance, la(s, "p").etat, la(s, "p").avance, la(s, "p").main], ["inclus", undefined, "avenir", undefined, undefined]);
  faire("bulle-annuler"); assert.equal(la(M(), "p").avance, 1); faire("paye-pour", { v: "p", o: "non" }); assert.deepEqual([la(M(), "p").etat, la(M(), "p").avance, fin_()], ["avenir", undefined, avant]); fin();
});
test("toute l'année en une fois : un douzième par mois, déjà payé, et le prix entier le mois où elle se repaie", () => {
  const cle = poser([C("p", "Assurance habitation", 2000, 28)]); faire("charge-etat", { v: "p" }); dejaLa("1"); faire("paye-pour", { v: "p", o: "an" }); assert.match(vue(), /data-i="paye-total"[^>]*value="240"|value="240"[^>]*data-i="paye-total"/); faire("paye-total", {}, el("300")); const du = B.decaler(cle, 12);
  assert.match(page(), /Ça fait 25 € par mois, déjà payés/); faire("paye-an", { v: "p" }, el()); assert.deepEqual([la(M(), "p").montant, la(M(), "p").etat, la(M(), "p").retour], [2500, "inclus", du]); assert.match(page(), /jusqu’en novembre 2027/);
  for (const n of [1, 11]) assert.deepEqual([la(suivant(cle, n), "p").montant, la(suivant(cle, n), "p").etat], [2500, "inclus"]); const d = la(suivant(cle, 12), "p"); assert.deepEqual([d.montant, d.etat, d.plein, d.main], [30000, "avenir", 1, undefined]);
  assert.deepEqual([la(suivant(cle, 13), "p").montant, la(suivant(cle, 13), "p").etat, la(suivant(cle, 13), "p").plein], [2500, "inclus", undefined], "payée, elle s’étale de nouveau"); assert.equal(la(suivant(cle, 24), "p").montant, 30000);
  assert.deepEqual([B.surDouze(la(M(), "p"), cle), B.surDouze(d, du), R.parMois(d), R.parMois(la(M(), "p"))], [30000, 30000, 2500, 2500], "même coût sur un an, quel que soit le mois"); faire("ligne-ouvrir", { l: "charges", v: "p" }); const f = nu(nav.feuilles.at(-1).vue()); assert.match(f, /Payée pour : jusqu’en novembre 2027\. Changer/); assert.doesNotMatch(f, /Déjà payée|Déjà enlevé/, "payée d’avance : rien à demander de plus"); fin();
});
test("notée au prix de l'année : ce mois-ci garde la somme partie, elle s'étale à partir du suivant", () => {
  const cle = poser([C("p", "Assurance auto", 60000, 28, "passe", { main: true, tous: 12, du: "2026-12" })]), avant = fin_(); faire("paye-voir", { v: "p" }); faire("paye-pour", { v: "p", o: "an" }); faire("paye-an", { v: "p" }, el());
  const c = la(M(), "p"); assert.deepEqual([c.montant, c.etat, c.plein, c.tous, c.retour], [60000, "passe", 1, undefined, B.decaler(cle, 12)]); assert.equal(fin_(), avant, "le compte de ce mois ne bouge pas"); assert.deepEqual([la(suivant(), "p").montant, la(suivant(), "p").etat], [5000, "inclus"]); assert.doesNotMatch(page(), /déjà payés d’avance/); fin();
});
test("les mois déjà préparés suivent, sans toucher à ce que la personne y a coché elle-même ; changer le montant suit aussi", () => {
  const cle = poser([C("p", "Garantie Exemple", 5000, 28, "inclus", { main: true })]), k1 = B.decaler(cle, 1), k2 = B.decaler(cle, 2), k3 = B.decaler(cle, 3); Et.maj(() => { const T = E().mois; T[k1] = suivant(); T[k2] = B.moisSuivant(T[k1], k2); T[k3] = { ...B.moisSuivant(T[k2], k3), genere: 1 }; la(T[k3], "p").etat = "passe"; la(T[k3], "p").main = true; });
  Et.maj(() => payer(E().mois, cle, "p", "tous")); const et = (k) => [la(E().mois[k], "p").etat, la(E().mois[k], "p").avance]; assert.deepEqual([et(k1), et(k2), et(k3)], [["inclus", 1], ["inclus", 1], ["passe", undefined]]);
  const x = la(M(), "p"); Et.maj(() => B.suivreLigne(E().mois, cle, "charges", x, { ...x, montant: 6000, nom: "Garantie Exemple, auto" })); assert.deepEqual([la(E().mois[k1], "p").montant, la(E().mois[k1], "p").nom, la(E().mois[k1], "p").etat], [6000, "Garantie Exemple, auto", "inclus"]);
  Et.maj(() => B.suivreLigne(E().mois, cle, "charges", { ...x, montant: 6000 }, null)); assert.equal(la(E().mois[k1], "p"), undefined, "supprimée, elle s’en va aussi des mois préparés"); fin();
});
test("une sauvegarde relue garde le choix", () => {
  poser([C("p", "Garantie Exemple", 5000, 28, "inclus", { main: true })]); const cle = M().cle; Et.maj(() => payer(E().mois, cle, "p", "an", { total: 60000, retour: B.decaler(cle, 12) })); const e = Et.relire(JSON.parse(JSON.stringify(E()))), c = la(e.mois[cle], "p"); assert.deepEqual([c.avance, c.retour, c.total], [1, B.decaler(cle, 12), 60000]); fin();
});
test("le coût moyen et le prélèvement de l'année ne s'ajoutent jamais : chaque total ne compte que ce qui sort", async () => {
  const T = await import("../app/js/calculs/tendances.js"), total = () => +vue().match(/Total de mes charges<\/span><b data-n="(\d+)"/)[1];
  const cle = poser([C("p", "Assurance Exemple", 48000, 30, "avenir", { avance: 1, retour: "2027-12", total: 48000, plein: 1 }), C("h", "Garantie Exemple", 1500, 5, "inclus", { avance: 1, retour: "2027-06", total: 18000, main: true }), C("l", "Loyer", 60000, 29)]);
  assert.equal(total(), 108000, "le mois où elle se paie : le prix entier, sans le douzième de l’autre"); assert.equal(Et.bilanDe(M()).charges, 108000); assert.match(page(), /Dont 480 € en une fois pour l’année : ça revient à 40 € par mois/); assert.match(page(), /Et 15 € par mois déjà payés d’avance : ils ne sortent pas de ton compte ce mois-ci, je ne les ajoute pas/);
  assert.match(page(), /pour l’année, 40 € par mois/, "et la ligne le dit aussi"); let an = 0; for (let n = 0; n < 12; n++) an += Et.bilanDe(suivant(cle, n)).charges; assert.equal(an, 12 * 60000 + 48000 + 18000, "sur un an, chaque assurance compte une seule fois");
  const ici = T.moisLus(E(), "2026-12-28").find((x) => x.cle === cle); assert.deepEqual([ici.charges, ici.fixes], [108000, 60000 + 4000 + 1500], "ce qui sort ce mois-ci, et ce que le mois coûte en moyenne"); fin();
});
