// Import, deuxième vague : défauts trouvés en essayant l'appli comme une personne. Chaque test échouait avant sa correction. Noms, banques et montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { classer, nettoyer, appliquerReleve } from "../app/js/calculs/classement.js";

const postes = [["c", "Courses", "cart"], ["v", "Voiture", "car"], ["m", "Maison", "sofa"], ["a", "Autres dépenses", "package"]].map(([id, nom, icone]) => ({ id, nom, icone, budget: null, ops: [], ...(id === "a" ? { fin: true } : {}) }));
const op = (libelle, montant, o = {}) => ({ id: o.id || libelle, date: "2026-12-18", montant, libelle, ...o }), un = (libelle, montant, o, C = {}) => classer([op(libelle, montant, o)], { postes, ...C })[0];

test("16. ce que la banque appelle salaire est un revenu, même versé par une boutique", () => {
  for (const [employeur, detail] of [["Horlogerie Dupont SA", "Lohn Dezember 2026"], ["Garage du Port SA", "Lohn/Gehalt Dezember"], ["Boulangerie Martin", "Salaire décembre"], ["Boucherie Sanzot", "Paie 12/2026"], ["Pharmacy Smith", "PAYROLL"], ["Restaurant Roma", "Stipendio dicembre"]]) {
    const r = un(employeur, 648025, { detail }); assert.equal(r.genre, "revenu", `${employeur} / ${detail}`); assert.equal(r.poste, "Salaire", `${employeur} / ${detail}`);
  }
});
test("16. un crédit important ou qui revient chaque mois n’est jamais un remboursement sûr", () => {
  for (const nom of ["Horlogerie Dupont SA", "Garage du Port SA", "Carrefour", "Restaurant Roma", "Boulangerie Martin"]) for (const montant of [32000, 90000, 480000]) { const r = un(nom, montant); assert.ok(!r.sur, `${nom} ${montant} : ${r.genre} ${r.raison}`); }
  const mois = ["10", "11", "12"].map((m) => op("Librairie Durand", 18000, { id: m, date: `2026-${m}-04` })); assert.ok(classer(mois, { postes }).every((r) => !r.sur), "180 € chaque mois : peut-être une petite paye");
  assert.match(un("Garage du Port SA", 210000).raison, /paye/, "la question est posée simplement");
  const avoir = un("CARTE CARREFOUR AVOIR", 2490); assert.deepEqual([avoir.genre, avoir.sur], ["remboursement", true], "un petit avoir se range toujours seul");
});
test("17. un virement au nom du titulaire propose « entre tes comptes », dans les deux sens", () => {
  const foyer = { personnes: [{ nom: "Moi" }, { nom: "Alix" }] };
  for (const [l, m] of [["Alix Martin", -300000], ["Belastung eBanking Mobile: Alix Martin", -100000], ["VIR SEPA RECU ALIX MARTIN", 318600], ["Virement vers MARTIN ALIX", -5000]]) { const r = un(l, m, {}, foyer); assert.equal(r.genre, "virement-interne", l); assert.equal(r.sur, false, "un ami peut porter le même prénom : on demande"); assert.match(r.raison, /Entre tes comptes/); }
  assert.equal(un("Überweisung Camille Martin", -100000, {}, { titulaires: ["Camille Martin"] }).genre, "virement-interne", "le nom écrit en tête du relevé suffit"); assert.notEqual(un("Überweisung Camille Durand", -100000, {}, { titulaires: ["Camille Martin"] }).genre, "virement-interne");
  assert.notEqual(un("CB CHEZ ALIX 12/12", -2400, {}, foyer).genre, "virement-interne", "un paiement par carte chez un commerçant du même nom reste une dépense");
  assert.match(un("Virement Noa Martin", -5000, {}, { personnes: [{ nom: "Alix" }, { nom: "Noa" }] }).raison, /Entre vos comptes/);
});
test("17. sans réponse, un virement entre ses comptes n’est ni une dépense ni un revenu", () => {
  const m = { cle: "2026-12", comptes: [{ id: "cc", nom: "Compte courant", solde: null }], charges: [], depenses: postes, revenus: [], versements: [] }, L = classer([op("Alix Martin", -300000), op("VIR RECU ALIX MARTIN", 20000), op("CARTE ZEBULON", -1200)], { postes, personnes: [{ nom: "Alix" }] });
  const r = appliquerReleve(m, { ops: L.map((o) => ({ ...o, compte: "cc" })), solde: 100000, date: "2026-12-20", compte: "cc" }); assert.equal(r.revenus.length, 0); assert.deepEqual(r.depenses.flatMap((d) => d.ops).map((o) => o.montant), [1200]);
  assert.equal(r.releves[0].ops.length, 3, "elles restent connues, pour ne pas revenir au prochain import");
});
test("19. un moyen de paiement n’est pas le commerçant", () => {
  for (const [l, nom, poste] of [["ACHAT APPLE PAY CARREFOUR ANNEMASSE", /^Carrefour/, "Courses"], ["ACHAT GOOGLE PAY CARREFOUR CITY", /^Carrefour/, "Courses"], ["SAMSUNG PAY LIDL 1234 LYON", /^Lidl/, "Courses"], ["APPLE PAY KAUF/DIENSTLEISTUNG VOM 14.12.2026 KARTEN NR. XXXX1234 COOP PRONTO GENEVE", /^Coop/, "Courses"], ["SUMUP *BOULANGERIE DU PONT", /^Boulangerie/, "Courses"], ["PAYPAL *CARREFOUR", /^Carrefour/, "Courses"]]) {
    const r = un(l, -5120); assert.match(nettoyer(l), nom, l); assert.equal(r.genre, "depense", l); assert.equal(postes.find((p) => p.id === r.poste)?.nom ?? r.poste, poste, l); assert.ok(r.sur, l);
  }
  assert.doesNotMatch(nettoyer("ACHAT APPLE PAY ZEBULON"), /apple/i); assert.equal(un("APPLE.COM/BILL", -299).genre, "charge", "un vrai abonnement chez Apple reste une charge");
});

// --- l'écran, sans navigateur --------------------------------------------------------------------------------
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres, CLE } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), Etat = await import("../app/js/etat.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer()), AN = CLE.slice(0, 4), MM = CLE.slice(5), j = (n) => `${String(n).padStart(2, "0")}.${MM}.${AN}`;
const partir = () => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v: "releve" }; faire("imp-autre"); };
async function deposer(texte, name = "releve.csv") { partir(); const t = new TextEncoder().encode(texte); faire("imp-fichier", {}, { files: [{ name, size: t.length, arrayBuffer: async () => t.buffer }], value: "" }); for (let i = 0; i < 60 && (i < 3 || /Je lis ton relevé/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 25)); }
const boutons = () => [...importer().matchAll(/<button class="puce[^"]*"([^>]*)>(.*?)<\/button>/g)].map(([, a, t]) => ({ t: nu(t), on: /aria-pressed="true"/.test(a), d: Object.fromEntries([...a.matchAll(/data-([a-z0-9]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])) })), toucher = (mot) => { const b = boutons().find((x) => mot.test(x.t)); assert.ok(b, `pas de puce ${mot} dans ${boutons().map((x) => x.t)}`); faire(b.d.a, b.d); };
const SUISSE = `Date;Libellé;Montant CHF\n${j(3)};TWINT Boulangerie Zebulon;-12.60\n${j(7)};Achat Droguerie du Lac;-139.90\n${j(12)};Mobile Zed SA facture;-49.95\n${j(16)};TWINT Paul Zed;60.00\n`;

test("26 et 30. le taux : proposé avec sa date la fois suivante, confirmé quand il étonne", async () => {
  monde("simple"); await deposer(SUISSE); assert.match(dit(), /Combien vaut 1 CHF en euros/); assert.match(dit(), /Regarde le taux du jour/);
  const ecrire = (v) => faire("imp-taux", { v: "CHF" }, { value: v });
  ecrire("107"); assert.match(dit(), /1 CHF = 107 €, c’est bien ça \?/); assert.doesNotMatch(dit(), /J’ai rangé|Tout est rangé/, "aucun montant faux n’est montré"); faire("imp-ok", {}, null); assert.equal(E().vus.taux, undefined, "rien ne part sans réponse");
  toucher(/^Plutôt 1 CHF = 1,07 €/); assert.doesNotMatch(dit(), /c’est bien ça/); assert.match(importer(), /value="1,07"/);
  faire("imp-ok", {}, null); assert.deepEqual(E().vus.taux, { CHF: { v: 1.07, d: Etat.auj() } }); const relu = Etat.relire(JSON.parse(JSON.stringify(E()))); assert.deepEqual(relu.vus.taux, E().vus.taux, "gardé après une vraie relecture");
  await deposer(SUISSE.replaceAll("Zebulon", "Zoé")); assert.match(importer(), /value="1,07"/, "la case est déjà remplie"); assert.match(dit(), /Ton dernier taux : 1,07, noté le .* Change-le s’il a bougé/); assert.doesNotMatch(dit(), /\.\. Change-le/); assert.doesNotMatch(dit(), /c’est bien ça/);
  ecrire("1,05"); assert.doesNotMatch(dit(), /c’est bien ça/); ecrire("1,5"); assert.match(dit(), /1 CHF = 1,5 €, c’est bien ça/, "loin du dernier taux"); toucher(/^Oui, c’est ça/); assert.doesNotMatch(dit(), /c’est bien ça/); ecrire("105"); toucher(/^Plutôt 1 CHF = 1,05 €/);
  ecrire(""); assert.doesNotMatch(dit(), /J’ai rangé/, "case vidée : on attend le taux");
});
test("30. un taux écrit à l’envers est repris dans le bon sens", async () => {
  monde("simple"); await deposer(SUISSE.replace("Montant CHF", "Montant MAD")); faire("imp-taux", { v: "MAD" }, { value: "10,8" }); assert.match(dit(), /1 MAD = 10,8 €, c’est bien ça/); toucher(/^Plutôt 1 € = 10,8 MAD/); assert.match(importer(), /value="0,0925926"/); assert.doesNotMatch(dit(), /c’est bien ça/);
  faire("imp-taux", { v: "MAD" }, { value: "0,092" }); assert.doesNotMatch(dit(), /c’est bien ça/, "un taux ordinaire passe sans question");
});
test("18. deux comptes ne portent jamais le même nom, et un relevé déjà importé est reconnu", async () => {
  monde("couple"); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; for (const c of M().comptes) c.personne = "p1"; M().comptes[1].nom = "Compte B"; await deposer(SUISSE);
  assert.match(dit(), /C’est quel compte \?/); assert.deepEqual(boutons().filter((b) => b.d.v === "neuf").map((b) => b.t), ["Créer un compte"]); toucher(/^Créer un compte$/); faire("imp-taux", { v: "CHF" }, { value: "1,07" }); assert.match(dit(), /Il s’appellera « Compte en CHF »/); faire("imp-ok", {}, null);
  const neuf = M().comptes.at(-1); assert.equal(neuf.nom, "Compte en CHF"); assert.equal(M().comptes.length, 4);
  await deposer(SUISSE); assert.match(dit(), /Je connais déjà toutes ces opérations/, "le bon compte est choisi tout seul"); assert.equal(boutons().find((b) => b.on)?.t, "Compte en CHF");
  toucher(/^Créer un compte$/); assert.match(dit(), /Je connais déjà ces 4 opérations, sur « Compte en CHF »\. Ici, elles compteraient une deuxième fois/); toucher(/^Compte courant$/); assert.match(dit(), /Je connais déjà ces 4 opérations, sur « Compte en CHF »/); toucher(/^C’est « Compte en CHF »/); assert.match(dit(), /Rien n’est compté deux fois/);
  await deposer(SUISSE.replaceAll("Zebulon", "Zoé").replaceAll("-139.90", "-99.10").replaceAll("-49.95", "-20.00").replaceAll("60.00", "35.00").replace("-12.60", "-8.00")); toucher(/^Créer un compte$/); assert.match(dit(), /Il s’appellera « Compte en CHF 2 »/); faire("imp-ok", {}, null);
  const noms = M().comptes.map((c) => c.nom); assert.equal(new Set(noms).size, noms.length, noms.join(", "));
});
test("18. un relevé d’une autre banque ne se mélange pas sans rien dire au seul compte de l’appli", async () => {
  monde("simple"); Object.assign(M().comptes[0], { fin4: "1111", banque: "Banque A" }); M().releves = [{ id: "r", compte: "cc", du: `${CLE}-01`, au: `${CLE}-02`, ops: [{ id: "x", sig: `${CLE}-01|-100|X`, montant: -100 }] }];
  await deposer(SUISSE); faire("imp-taux", { v: "CHF" }, { value: "1,07" }); assert.deepEqual(boutons().filter((b) => b.d.a === "imp-compte").map((b) => b.t), ["Compte courant", "Créer un compte", "Ne pas importer"], "on peut dire que c’est un autre compte");
  monde("simple"); Object.assign(M().comptes[0], { solde: 120000, fin4: null, banque: null }); M().releves = []; await deposer(SUISSE); assert.ok(boutons().some((b) => b.t === "Créer un compte"), "un solde en euros est déjà noté, et ce relevé est en francs suisses");
});
test("17. l’écran propose « Entre mes comptes » en premier, et toujours dans « Autre… »", async () => {
  for (const parcours of ["epargne", "budget"]) {
    monde("simple", parcours); E().prenom = "Alix"; await deposer(`Date;Libellé;Montant\n14/${MM}/${AN};VIR ALIX MARTIN;-3000,00\n15/${MM}/${AN};CARTE ZEBULON;-12,00\n`);
    const L = boutons().filter((b) => b.d.a === "imp-dire"); assert.equal(L[0].t, "Entre mes comptes"); assert.match(dit(), /Entre tes comptes \?/); assert.match(dit(), /Un virement entre tes comptes ne compte pas/);
    const autre = boutons().filter((b) => b.t === "Autre…"); assert.equal(autre.length, 2); for (const b of autre) { faire(b.d.a, b.d); const f = nu(nav.feuilles.at(-1).vue()); assert.match(f, /Autre chose Entre mes comptes/); assert.equal(/Mis de côté/.test(f), parcours !== "budget"); nav.feuilles = []; }
    toucher(/^Entre mes comptes$/); assert.doesNotMatch(dit(), /Entre tes comptes \?/); partir();
  }
});
test.after(partir);
test("un virement venu du Livret A remplit le compte sans gonfler l'épargne conseillée, et n'est noté qu'une fois", async () => {
  const { bilan, moisVide } = await import("../app/js/calculs/budget.js"), { appliquerReleve } = await import("../app/js/calculs/classement.js");
  const m = { ...moisVide("2026-12"), matelas: 20000, comptes: [{ id: "cc", nom: "Compte courant", solde: 50000 }] }, op = { id: "1", sig: "s1", date: "2026-12-04", libelle: "VIR DE LIVRET A", nom: "Livret A", montant: 100000, genre: "epargne", sur: true };
  const r = appliquerReleve(m, { ops: [op], solde: 150000, date: "2026-12-10", compte: "cc", epargne: true }), b = bilan(r);
  assert.deepEqual(r.revenus.map((x) => [x.montant, x.repris, x.etat]), [[100000, true, "inclus"]]); assert.equal(b.fin, 150000, "déjà dans le solde, pas compté deux fois"); assert.equal(b.epargne.conseil ?? b.conseil, 30000, "1 500 - 200 de matelas - 1 000 repris");
  const main = appliquerReleve({ ...m, revenus: [{ id: "x", nom: "Repris de mon livret", montant: 100000, etat: "passe", compte: "cc", repris: true }] }, { ops: [op], solde: 150000, date: "2026-12-10", compte: "cc", epargne: true });
  assert.equal(main.revenus.length, 1, "déjà noté à la main"); assert.equal(main.revenus[0].etat, "inclus");
  assert.equal(appliquerReleve(m, { ops: [op], solde: 150000, compte: "cc" }).revenus.length, 0, "parcours budget : aucune mention d'épargne");
});
