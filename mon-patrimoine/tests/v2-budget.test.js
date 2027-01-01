// Budget, revenus irréguliers et mois difficiles, à une date choisie : défauts 20 à 25, 27, 36, 37 et 41. Chaque test échouait avant sa correction. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 17, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js");
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => []; document.body ??= { append() {} }; globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const Etat = await import("../app/js/etat.js"), { faire, nav, taire } = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Bu = await import("../app/js/calculs/budget.js"), { idees } = await import("../app/js/pepite/idees.js"), { abonnement } = await import("../app/js/ecrans/abonnement.js");
const le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const net = (html) => propres(html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${n % 100 ? (n / 100).toFixed(2).replace(".", ",") : n / 100} € `).replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"')).replace(/\s+/g, " ").replace(/ ([.,])/g, "$1");
const ecran = () => net(Mois.mois()), feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, jour, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "cc", ...(jour ? { jour } : {}), ...x }), P = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: ops.map((montant, i) => ({ id: id + i, note: "", date: "2026-12-10", montant })) });
const mois = (cle, x = {}) => ({ ...Bu.moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 300000 }], etapes: { ...OK }, genere: +new Date(2026, +cle.slice(5) - 1, 2), matelas: 0, ...x });
const poser = (parcours, courant, ...T) => { monde("vide", parcours); E().mois = Object.fromEntries(T.map((m) => [m.cle, m])); E().courant = courant; nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; taire(); };
const relu = () => Etat.relire(JSON.parse(JSON.stringify(E()))), alerte = () => idees({ ...E(), parcours: Etat.parcours() }, new Date()).find((x) => x.sujet === "trop-juste");

// --- 20 -------------------------------------------------------------------------------------------
const dicte = (x = {}) => mois("2026-12", { genere: null, etapes: {}, matelas: null, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 124000 }], charges: [L("l", "Loyer", 61000), L("i", "Internet", 2500), L("t", "Téléphone", 1599)], depenses: [P("c", "Courses", 12000)], revenus: [L("s", "Salaire", 185000, 0, { etat: "inclus" })], ...x });
test("20 : valider tout depuis l’accueil pose la question « déjà passé ? », une seule fois pour toutes", () => {
  le(2026, 12, 17); poser("budget", "2026-12", dicte()); assert.match(Mois.mois(), /data-a="tout-valider"/); faire("tout-valider", {}, el());
  assert.match(feuille(), /On est le 17 : tout est déjà passé \? .*Loyer 610 € Internet 25 € Téléphone 15,99 €.*Oui, tout est passé Non, pas encore Ça dépend/); assert.equal(E().mois["2026-12"].etapes.charges, undefined, "rien n’est validé avant la réponse");
  faire("tout-valider", { v: "oui" }, el()); assert.ok(["comptes", "charges", "depenses", "revenus"].every((e) => M().etapes[e])); assert.ok(M().charges.every(Bu.estPassee)); assert.equal(Etat.B().finApres, 112000, "1 240 − 120 de courses : les charges ne sortent pas deux fois");
});
test("20 : « non » garde les charges à venir, et la question ne se pose pas sans raison", () => {
  le(2026, 12, 17); poser("budget", "2026-12", dicte()); faire("tout-valider", {}, el()); faire("tout-valider", { v: "non" }, el()); assert.ok(M().etapes.charges); assert.ok(M().charges.every((c) => !Bu.estPassee(c))); assert.equal(Etat.B().finApres, 46901);
  poser("budget", "2026-12", dicte({ charges: [L("l", "Loyer", 61000), L("z", "Eau", 3000, 28)] })); faire("tout-valider", {}, el()); assert.match(feuille(), /1 autre charge plus tard dans le mois : je la garde à venir/); faire("tout-valider", { v: "oui" }, el()); assert.deepEqual(M().charges.map(Bu.estPassee), [true, false]);
  for (const [j, x] of [[3, {}], [17, { charges: [L("l", "Loyer", 61000, 0, { etat: "inclus" }), L("i", "Internet", 2500)] }]]) { le(2026, 12, j); poser("budget", "2026-12", dicte(x)); faire("tout-valider", {}, el()); assert.equal(nav.feuilles.length, 0, `le ${j}`); assert.ok(M().etapes.charges); }
});

// --- 21 -------------------------------------------------------------------------------------------
const sansPaye = (x = {}) => mois("2026-12", { matelas: 50000, charges: [L("l", "Loyer", 70000)], depenses: [P("c", "Courses", 40000)], ...x });
test("21 : un mois sans revenu parle de réserve, pas d’épargne à placer", () => {
  le(2026, 12, 4); poser("epargne", "2026-12", sansPaye()); const b = Etat.B(), t = ecran(); assert.equal(b.finApres, 190000); assert.equal(b.conseil, 30000, "3 000 − 700 − 400, moins 500 de matelas et 1 100 pour un autre mois pareil");
  assert.match(t, /Rien ne rentre ce mois-ci/); assert.doesNotMatch(t, /Beau temps|Épargne conseillée|Où placer cet argent/); assert.match(t, /Ta réserve pour les mois suivants 1900 €/); assert.match(t, /Un mois comme celui-ci te coûte 1 100 €, tu as de quoi en passer un autre sans toucher à ton matelas/); assert.match(t, /reste sous 300 €/); assert.equal(Bu.meteo(b), "nuage");
  const deux = Bu.bilan(mois("2026-11", { matelas: 100000, comptes: [{ id: "cc", solde: 461900 }], charges: [L("u", "Urssaf", 148000)], depenses: [P("c", "Courses", 42700)] })); assert.equal(deux.finApres, 271200); assert.equal(deux.conseil, 0, "il ne resterait pas de quoi passer un autre mois");
});
test("21 : presque rien qui rentre compte comme un mois creux, une paye ordinaire non", () => {
  assert.equal(Bu.bilan(sansPaye({ revenus: [L("p", "Vente", 5000)] })).creux, true); const b = Bu.bilan(sansPaye({ revenus: [L("s", "Salaire", 150000)] })); assert.equal(b.creux, false); assert.equal(b.conseil, 290000, "rien ne change pour un mois ordinaire");
  assert.equal(Bu.bilan(sansPaye({ charges: [L("l", "Loyer", 70000), L("r", "Réparation", 60000, 0, { unefois: true })] })).coute, 110000, "ce qui n’arrive qu’une fois ne coûte pas le mois suivant");
});
test("21 : dans « Mon budget », le ton est prudent sans un mot d’épargne", () => {
  le(2026, 12, 4); poser("budget", "2026-12", sansPaye()); const t = ecran(); assert.match(t, /Rien ne rentre ce mois-ci/); assert.doesNotMatch(t, /épargne|réserve|livret|matelas|mis de côté|gel/i);
});

// --- 22 -------------------------------------------------------------------------------------------
const pro = () => mois("2026-12", { matelas: 0, comptes: [{ id: "cc", personne: "p1", nom: "Perso", solde: 64020 }, { id: "pr", personne: "p1", nom: "Pro", solde: 485000 }], charges: [L("a", "Loyer", 82000, 5), L("b", "Électricité", 5900, 10), L("d", "Mutuelle", 3000, 13), L("e", "Crédit", 7400, 16)], depenses: [P("c", "Courses", 69000)] });
const montants = (t) => [...t.matchAll(/([\d ]+(?:,\d\d)?) € de (?:« )?Pro/g)].map((x) => x[1].trim());
test("22 : un seul montant de virement, le même en haut et en bas, et il suffit pour tout le mois", () => {
  le(2026, 12, 4); poser("epargne", "2026-12", pro()); const x = alerte(), b = Etat.B(); assert.equal(b.parCompte[0].fin, 64020 - 98300 - 69000); assert.deepEqual(x.action, ["virer", { de: "pr", vers: "cc", m: 103300 }]);
  assert.match(propres(x.texte), /« Perso » n’a pas assez pour ces 820 €\. Vire 1 033 € depuis « Pro » avec l’appli de ta banque : de quoi tenir tout le mois, pas seulement ce jour-là\./); assert.deepEqual(montants(ecran().replace(/.*Compte par compte/, "")), ["1 033"]);
  faire("virer", { de: "pr", vers: "cc", m: "103300" }, el()); for (const j of [4, 8, 11, 14]) { le(2026, 12, j); for (const c of M().charges) if (c.jour < j) c.etat = "passe"; assert.equal(alerte(), undefined, `plus rien à virer le ${j}`); }
});
test("22 : l’argent qui n’est pas encore là se vire plus tard, sans montant contradictoire", () => {
  le(2026, 12, 4); const m = pro(); m.comptes[1].solde = 40000; m.revenus = [L("f", "Facture", 200000, 20, { compte: "pr" })]; poser("epargne", "2026-12", m); const x = alerte(), V = Bu.aVirer(M(), { b: Etat.B() }); assert.equal(V.trou, 18000); assert.equal(x.action[1].m, 40000, "tout ce que Pro peut donner aujourd’hui"); assert.match(propres(x.texte), /Vire 400 € depuis « Pro »/);
  assert.deepEqual(V.liste.map((v) => [v.montant, !!v.tard]), [[40000, false], [63300, true]]); assert.match(ecran(), /400 € de Pro vers Perso C’est fait 633 € de Pro vers Perso Plus tard, quand « Facture » sera arrivé, le 20/);
});

// --- 23 et 25 -------------------------------------------------------------------------------------
test("23 : la somme gelée se garde d’un geste le mois d’après, ou se refuse une fois pour toutes", () => {
  le(2026, 12, 4); const nov = mois("2026-11", { gel: 80000, versements: [{ id: "v", montant: 20000 }] }), dec = () => mois("2026-12", { reprise: "2026-11", revenus: [L("s", "Salaire", 100000)] }); poser("epargne", "2026-12", nov, dec());
  assert.match(ecran(), /Tu gardes tes 600 € de côté \? Tu les avais gelés en novembre/); faire("gel-garder", { v: "60000" }); assert.equal(M().gel, 60000); assert.doesNotMatch(ecran(), /Tu gardes tes/); assert.match(ecran(), /Mon épargne de décembre, gelée/); assert.match(ecran(), /600 € d’épargne, déjà retirés de ce chiffre/);
  faire("degeler"); assert.doesNotMatch(ecran(), /Tu gardes tes/, "dégeler, c’est aussi répondre"); poser("epargne", "2026-12", nov, dec()); faire("gel-non"); assert.doesNotMatch(ecran(), /Tu gardes tes/); assert.equal(Bu.gelDAvant(relu().mois, relu().mois["2026-12"]), null, "retenu après une vraie relecture");
  poser("budget", "2026-12", nov, dec()); assert.doesNotMatch(ecran(), /gel|de côté/i); poser("epargne", "2026-12", nov, mois("2026-12", { reprise: "2026-11", comptes: [{ id: "cc", personne: "p1", nom: "C", solde: 30000 }], revenus: [L("s", "Salaire", 1000)] })); assert.match(ecran(), /Il te restera 310 € fin décembre : choisis ce que tu peux garder/);
});
test("25 : réduire le gel rend d’abord le matelas, ou dit qu’il n’y en aura plus", () => {
  le(2026, 12, 4); const gele = (depense) => mois("2026-12", { matelas: 100000, gel: 200000, revenus: [L("s", "Salaire", 60000)], comptes: [{ id: "cc", personne: "p1", nom: "C", solde: 221299 }], depenses: [P("i", "Imprévus", 0, [depense])] });
  poser("epargne", "2026-12", gele(90000)); let b = Etat.B(); assert.equal(b.gelManque, 8701); assert.equal(b.gelPossible, 91200); assert.match(ecran(), /Réduire à 912 €.*Réduit, il te restera ton matelas de 1 000 €/); faire("gel-reduire", { v: "91200" }); b = Etat.B(); assert.equal(b.finApres, 100099); assert.match(ecran(), /Beau temps en vue/);
  poser("epargne", "2026-12", gele(210000)); b = Etat.B(); assert.equal(b.gelPossible, 71200); assert.equal(b.sansMatelas, true); assert.match(ecran(), /Attention : même réduit, tu n’auras plus ton matelas de 1 000 €/);
  poser("epargne", "2026-12", { ...gele(90000), gel: 191200 }); assert.match(ecran(), /Ton matelas de 1 000 € est entamé : il en reste 0,99 €/); assert.doesNotMatch(ecran(), /un peu moins/); assert.match(ecran(), /Réduire à 912 € pour le retrouver/);
});

// --- 24 -------------------------------------------------------------------------------------------
test("24 : « J’ai repris de mon livret » remplit le compte sans gonfler l’épargne conseillée", () => {
  le(2026, 12, 4); const m = () => mois("2026-12", { matelas: 50000, revenus: [L("s", "Salaire", 180000, 5)], charges: [L("l", "Loyer", 70000)] }); poser("epargne", "2026-12", m()); const avant = Etat.B(); assert.match(ecran(), /C’est déjà viré/);
  faire("repris-neuf"); assert.match(feuille(), /J’ai repris de mon livret .*Ce n’est pas un revenu/); faire("repris-ok", {}, el()); assert.equal(M().revenus.length, 1, "sans montant, rien n’est noté"); faire("repris-montant", {}, el("1500")); faire("repris-ok", {}, el());
  let b = Etat.B(); assert.equal(b.finApres, avant.finApres + 150000); assert.equal(b.epargne, avant.epargne); assert.match(ecran(), /1 500 € repris de ton épargne le 4/); const r = relu().mois["2026-12"].revenus.at(-1); assert.deepEqual([r.montant, r.repris, r.unefois, r.etat], [150000, true, true, "passe"]);
  faire("repris-ouvrir", { v: r.id }); faire("repris-montant", {}, el("200")); faire("repris-inclus"); faire("repris-ok", {}, el()); b = Etat.B(); assert.equal(b.finApres, avant.finApres, "déjà dans le solde"); assert.equal(b.epargne, avant.epargne - 20000, "ce solde contient 200 € venus du livret"); faire("repris-suppr", { v: r.id }); assert.equal(M().revenus.length, 1);
  assert.deepEqual(Bu.moisSuivant({ ...M(), revenus: [{ ...r }] }, "2027-01").revenus, [], "il ne revient pas le mois suivant");
});
test("24 : écrit à la main dans les revenus, il est reconnu à son nom ; des intérêts restent un revenu", () => {
  for (const nom of ["Repris de mon livret", "Retrait livret A", "Virement depuis mon épargne", "Pris sur le LDDS", "Retrait assurance-vie"]) assert.ok(Bu.estRepris({ nom }), nom); for (const nom of ["Intérêts livret A", "Salaire", "Épargne salariale", "Virement épargne salariale", "Prime", "Remboursement santé"]) assert.ok(!Bu.estRepris({ nom }), nom);
  const m = mois("2026-12", { revenus: [L("s", "Salaire", 180000)], charges: [L("l", "Loyer", 70000)] }), b = Bu.bilan(m), c = Bu.bilan({ ...m, revenus: [...m.revenus, L("r", "Repris de mon livret", 150000)] }); assert.equal(c.conseil, b.conseil); assert.equal(c.finApres, b.finApres + 150000);
});

// --- 27 et 36 --------------------------------------------------------------------------------------
test("27 et 36 : sans abonnement, l’import est un petit lien, le dit, et se tait dans le rouge", () => {
  le(2026, 12, 4); const vide = () => mois("2026-12", { genere: null, etapes: {}, matelas: null, comptes: [{ id: "cc", personne: "p1", nom: "C", solde: null }] }), rang = (t) => t.search(/importer un relevé|Mes documents/) - t.indexOf("Avec mon IA");
  for (const p of ["budget", "epargne"]) { poser(p, "2026-12", vide()); E().abo = { ...E().abo, actif: false, source: null }; const t = ecran(); assert.ok(t.includes("Mes comptes")); assert.ok(rang(t) > 0, `${p} : la baguette d’abord`); assert.match(t, /Ou importer un relevé \(abonnement\)/); E().mois["2026-12"].comptes[0].solde = 10000; E().mois["2026-12"].charges = [L("l", "Loyer", 50000)]; assert.doesNotMatch(ecran(), /importer un relevé|abonnement\)/i, "mois dans le rouge"); }
  poser("patrimoine", "2026-12", vide()); assert.match(ecran(), /Avec mon IA Mes documents/, "avec l’abonnement, les deux côte à côte"); assert.doesNotMatch(ecran(), /\(abonnement\)/);
});
test("27 et 36 : après l’achat, on arrive à l’import demandé", async () => {
  le(2026, 12, 4); poser("budget", "2026-12", mois("2026-12")); E().abo = { ...E().abo, actif: false, source: null }; faire("importer", {}); assert.equal(nav.page, "abonnement"); assert.match(net(abonnement()), /L’import des relevés en fait partie\. Il s’ouvrira juste après/);
  await Promise.all([faire("abo-acheter", {}, el()), (async () => { for (let i = 0; i < 40; i++) { mock.timers.tick?.(100); await new Promise((ok) => setImmediate(ok)); } })()]); assert.equal(Etat.premium(), true); assert.equal(nav.page, "importer"); assert.equal(nav.p.v, "releve");
  poser("budget", "2026-12", mois("2026-12")); nav.page = "abonnement"; nav.p = {}; faire("abo-ouvrir"); assert.equal(nav.page, "mois", "venu sans import, on arrive à son mois");
});

// --- 37 et 41 --------------------------------------------------------------------------------------
const P15 = (x = {}) => mois("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: -31250 }], charges: [L("e", "Électricité", 5800, 4), L("l", "Loyer", 82500, 10)], depenses: [P("c", "Courses", 22000), P("r", "Restaurant", 3000)], revenus: [L("p", "Prime d’activité", 18200, 5), L("s", "Salaire", 114000, 28)], ...x });
test("37 : le creux annoncé est le plus profond avant la vraie paye, pas celui d’avant une petite rentrée", () => {
  le(2026, 12, 4); poser("budget", "2026-12", P15()); const T = Etat.jusquauDe(); assert.deepEqual([T.reste, T.au, T.revenu.id], [-101350, 28, "s"]); assert.deepEqual(T.premier, { jours: 1, reste: -37050 }); assert.match(ecran(), /Avant « Salaire », le 28, il te manquerait 1 013,50 €, sans compter tes dépenses d’ici là/);
  const x = alerte(); assert.equal(x.poids >= 92, true, "ça presse : le compte est déjà sous zéro"); le(2026, 12, 5); M().revenus[0].etat = "passe"; M().charges[0].etat = "passe"; assert.equal(Etat.jusquauDe().reste, -101350, "le lendemain, le même montant");
  // Une vraie paye remet le compte au-dessus de zéro : le creux d'après n'est pas mélangé avec celui d'avant.
  le(2026, 12, 4); const y = Bu.jusquau(P15({ revenus: [L("s", "Salaire", 114000, 12), L("p", "Prime", 20000, 28)], charges: [L("l", "Loyer", 20000, 10), L("k", "Crédit", 150000, 20)] })); assert.deepEqual([y.au, y.reste], [12, -51250]);
});
test("41 : « Voir les solutions » dit qui prévenir, dans l’ordre, avec le numéro déjà donné par l’aide", async () => {
  await (await import("../app/js/services/moteur.js")).chargerFiches();
  le(2026, 12, 9); poser("budget", "2026-12", P15()); const x = alerte(); assert.equal(x.bouton, "Voir les solutions"); assert.match(propres(x.texte), /n’a pas assez pour ces 825 €\. Avant le 28, il te manquerait 1 195,50 €/, "le même montant que la grande carte"); assert.match(ecran(), /« Prime d’activité » devait arriver le 5\. C’est fait \?.*Pas encore.*Qui prévenir/, "la question d’abord, et l’aide reste là"); faire("pas-encore"); assert.match(ecran(), /Sans « Prime d’activité », il te manquerait 1 195,50 € avant le 28/); faire(x.action[0], x.action[1]); const t = feuille();
  assert.match(t, /Qui prévenir, et dans quel ordre.*1\. Ton propriétaire ou ton agence Écris-lui avant le 10.*2\. Ta banque.*3\. Un Point conseil budget.*gratuit.*4\. Le 34 14.*Appeler le 34 14/); assert.match(nav.feuilles.at(-1).vue(), /href="tel:3414"/); assert.doesNotMatch(t, /Courses|Alléger|épargne/i);
  faire("fiche-aide", { v: "loyer-impaye" }); assert.match(feuille(), /Je ne peux pas payer mon loyer/); nav.feuilles = []; M().charges = [L("e", "Crédit auto", 82500, 10)]; faire("fiche-aide", { v: "solutions", pour: "e" }); assert.match(feuille(), /1\. Appelle pour « Crédit auto »/);
});
test("41 : dans le rouge, prévenir vient en premier et la nourriture n’est jamais ce qu’on rogne", () => {
  le(2026, 12, 4); poser("budget", "2026-12", P15({ depenses: [P("c", "Courses", 22000), P("s", "Santé", 15000), P("r", "Restaurant", 3000)] })); const t = ecran().replace(/.*Ça coince ce mois-ci/, ""); assert.ok(t.indexOf("Qui prévenir") > 0); assert.ok(t.indexOf("Qui prévenir") < t.indexOf("Alléger")); assert.match(t, /Alléger « Restaurant »/); assert.doesNotMatch(t, /Alléger « (Courses|Santé) »/);
  M().depenses = [P("c", "Courses", 22000)]; assert.doesNotMatch(ecran(), /Alléger/);
});
test.after(() => { nav.feuilles = []; taire(); });
