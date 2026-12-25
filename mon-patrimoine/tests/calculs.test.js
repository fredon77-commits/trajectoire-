// Les calculs de l'appli comparés à des calculs refaits autrement (boucles mois par mois, valeurs connues, tirages au hasard).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bilan, moisSuivant, nouvellePhoto, manquePour, virements, joursRestants, parJour, decaler, meteo, moisVide, resteASortir, depense } from "../app/js/calculs/budget.js";
import { constats } from "../app/js/calculs/constats.js";
import { mesurer, synthese, archiver } from "../app/js/calculs/patrimoine.js";
import { projection, objectif, revenu, credit, inflation, equilibrer, capitaliser, gainPlafonne } from "../app/js/calculs/simulations.js";
import { profil, repartir, partager, ajuster, ecart, TYPES, QUESTIONS } from "../app/js/calculs/repartition.js";
import { releve, portefeuille, argent, jour } from "../app/js/calculs/import.js";
import { classer, dejaNotees, soldeDuMois, appliquerReleve } from "../app/js/calculs/classement.js";
import { assainir, defaire } from "../app/js/calculs/surete.js";
import { FAQ, visible } from "../app/js/contenu/faq.js";

let g = 42; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g % n; };
const proche = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} au lieu de ${b}`);
const ligne = (o) => ({ id: "x" + alea(1e9), ...o });

// --- budget -------------------------------------------------------------------------------
test("exemple à la main : 1 850,50 − 824,99 − 620 = 405,51", () => {
  const m = { ...moisVide("2026-12"), comptes: [ligne({ id: "a", solde: 185050 })], charges: [72000, 8500, 1999].map((x) => ligne({ montant: x, etat: "avenir", compte: "a" })), depenses: [35000, 8000, 9000, 4000, 6000].map((b) => ligne({ budget: b, ops: [], inclus: 0, compte: "a" })), revenus: [ligne({ montant: 185000, etat: "inclus", compte: "a" })], matelas: 20000 };
  const b = bilan(m); assert.equal(b.fin, 40551); assert.equal(b.epargne, 20500); assert.equal(b.parCompte[0].fin, 40551); assert.equal(meteo(b), "soleil");
});
test("un revenu déjà reçu n'est pas compté deux fois, un revenu à venir l'est une fois", () => {
  const base = (etat) => bilan({ ...moisVide("2026-01"), comptes: [ligne({ solde: 100000 })], revenus: [ligne({ montant: 50000, etat })] }).fin;
  assert.equal(base("inclus"), 100000); assert.equal(base("avenir"), 150000); assert.equal(base("passe"), 150000);
});
const auHasard = () => {
  const C = Array.from({ length: 1 + alea(4) }, (_, i) => ({ id: "c" + i, nom: "C" + i, solde: alea(400000) - 80000 })), c = () => C[alea(C.length)].id;
  return { ...moisVide("2026-05"), comptes: C, charges: Array.from({ length: alea(9) }, () => ligne({ montant: alea(120000), etat: ["inclus", "avenir", "passe"][alea(3)], compte: c() })), revenus: Array.from({ length: alea(4) }, () => ligne({ montant: alea(300000), etat: ["inclus", "avenir", "passe"][alea(3)], compte: c() })), depenses: Array.from({ length: alea(8) }, () => { const ops = Array.from({ length: alea(5) }, () => ({ montant: alea(20000) })); return ligne({ budget: alea(60000), ops, inclus: 0, compte: c() }); }), matelas: alea(60000) };
};
test("500 mois tirés au hasard : le total égale la somme refaite ligne par ligne, et la somme des comptes", () => {
  for (let k = 0; k < 500; k++) {
    const m = auHasard(); let v = 0; for (const c of m.comptes) v += c.solde; for (const r of m.revenus) if (r.etat !== "inclus") v += r.montant; for (const c of m.charges) if (c.etat !== "inclus") v -= c.montant;
    for (const d of m.depenses) { let s = 0; for (const o of d.ops) s += o.montant; v -= s > d.budget ? s : d.budget; }
    const b = bilan(m); assert.equal(b.fin, v); assert.equal(b.parCompte.reduce((t, c) => t + c.fin, 0), v);
    assert.ok(b.epargne >= 0 && b.epargne % 100 === 0 && (b.epargne === 0 || b.fin - b.epargne >= b.matelas), "le matelas est toujours gardé");
  }
});
test("cocher une ligne ne change pas le reste ; recopier le vrai solde non plus", () => {
  for (let k = 0; k < 300; k++) {
    const m = auHasard(); const avant = bilan(m).fin;
    const coche = { ...m, charges: m.charges.map((c) => (c.etat === "avenir" ? { ...c, etat: "passe" } : c)) }; assert.equal(bilan(coche).fin, avant);
    const soldes = Object.fromEntries(coche.comptes.map((c) => { let v = c.solde; for (const r of coche.revenus) if (r.compte === c.id && r.etat === "passe") v += r.montant; for (const x of coche.charges) if (x.compte === c.id && x.etat === "passe") v -= x.montant; for (const d of coche.depenses) if (d.compte === c.id) v -= d.ops.reduce((t, o) => t + o.montant, 0); return [c.id, v]; }));
    const photo = nouvellePhoto(coche, soldes); assert.equal(bilan(photo).fin, avant, "la mise à jour des soldes ne crée ni ne perd un centime");
    assert.equal(bilan(nouvellePhoto(photo, soldes)).fin, avant, "deux fois de suite non plus");
  }
});
test("une dépense notée puis une mise à jour, puis une autre dépense", () => {
  let m = { ...moisVide("2026-03"), comptes: [ligne({ id: "a", solde: 100000 })], depenses: [ligne({ id: "d", budget: 30000, ops: [{ montant: 5000 }], inclus: 0, compte: "a" })] };
  assert.equal(bilan(m).fin, 70000); m = nouvellePhoto(m, { a: 95000 }); assert.equal(bilan(m).fin, 70000);
  m.depenses[0].ops.push({ montant: 27000 }); assert.equal(resteASortir(m.depenses[0]), 27000); assert.equal(bilan(m).fin, 68000);
});
test("mois suivant : soldes à ressaisir, lignes d'une seule fois retirées, dépenses remises à zéro", () => {
  const m = { ...moisVide("2026-12"), comptes: [{ id: "a", solde: 5 }], charges: [{ id: "1", montant: 1, etat: "passe" }, { id: "2", montant: 2, unefois: true }], revenus: [{ id: "3", montant: 3, etat: "inclus" }, { id: "4", unefois: true }], depenses: [{ id: "5", budget: 9, ops: [{ montant: 4 }], inclus: 4 }], matelas: 7, genere: 1, etapes: { comptes: 1 } };
  const s = moisSuivant(m, "2027-01"); assert.equal(s.comptes[0].solde, null); assert.deepEqual(s.charges.map((c) => c.etat), ["avenir"]); assert.equal(s.revenus.length, 1); assert.deepEqual(s.depenses[0].ops, []); assert.equal(s.matelas, 7); assert.equal(s.genere, null); assert.deepEqual(s.etapes, {}); assert.equal(manquePour("comptes", s), "1 solde à renseigner");
});
test("virements proposés : plus aucun compte sous zéro si le total le permet", () => {
  for (let k = 0; k < 300; k++) { const L = Array.from({ length: 2 + alea(4) }, (_, i) => ({ id: "" + i, fin: (alea(2000) - 700) * 100 })), t = L.reduce((x, c) => x + c.fin, 0), V = virements(L), F = Object.fromEntries(L.map((c) => [c.id, c.fin])); for (const v of V) { assert.ok(v.montant > 0); F[v.de] -= v.montant; F[v.vers] += v.montant; } assert.equal(Object.values(F).reduce((a, b) => a + b, 0), t); if (t >= 0) assert.ok(Object.values(F).every((x) => x >= 0), JSON.stringify([L, V])); }
});
test("dates : jours restants, année bissextile, passage d'année", () => {
  assert.equal(joursRestants("2026-12", new Date(2026, 11, 23)), 9); assert.equal(joursRestants("2028-02", new Date(2028, 1, 29)), 1); assert.equal(joursRestants("2027-01", new Date(2026, 11, 23)), 31); assert.equal(joursRestants("2026-11", new Date(2026, 11, 23)), 0);
  assert.equal(decaler("2026-12", 1), "2027-01"); assert.equal(decaler("2026-01", -1), "2025-12"); assert.equal(parJour({ resteBudgets: 62000 }, "2026-12", new Date(2026, 11, 23)), 6888);
});

test("versement coché : le reste affiché baisse, l'épargne conseillée ne bouge pas, ni avant ni après la mise à jour du solde", () => {
  for (let k = 0; k < 300; k++) {
    const m = auHasard(), b0 = bilan(m), x = Math.min(b0.epargne, alea(50000)); if (!x) continue;
    const coche = { ...m, versements: [{ id: "v", montant: x }] }, b1 = bilan(coche);
    assert.equal(b1.finApres, b0.fin - x); assert.equal(b1.epargne, b0.epargne); assert.equal(b1.resteAPlacer, b0.epargne - x); assert.ok(b1.finApres >= b1.matelas, "le matelas tient encore");
    // La banque a passé le versement, les lignes cochées et les dépenses notées.
    const soldes = Object.fromEntries(coche.comptes.map((c, i) => { let v = c.solde - (i ? 0 : x); for (const r of coche.revenus) if (r.compte === c.id && r.etat === "passe") v += r.montant; for (const y of coche.charges) if (y.compte === c.id && y.etat === "passe") v -= y.montant; for (const d of coche.depenses) if (d.compte === c.id) v -= depense(d); return [c.id, v]; }));
    const b2 = bilan(nouvellePhoto(coche, soldes)); assert.equal(b2.finApres, b1.finApres); assert.equal(b2.epargne, b0.epargne); assert.equal(b2.resteAPlacer, b1.resteAPlacer);
  }
});
test("supprimer une dépense déjà dans le solde ne touche pas à la suivante", () => {
  let m = { ...moisVide("2026-03"), comptes: [ligne({ id: "a", solde: 100000 })], depenses: [ligne({ id: "d", budget: 10000, ops: [{ id: "1", montant: 5000 }], compte: "a" })] };
  m = nouvellePhoto(m, { a: 95000 }); m.depenses[0].ops.push({ id: "2", montant: 4000 });
  assert.equal(bilan(m).fin, 90000); m.depenses[0].ops = m.depenses[0].ops.filter((o) => o.id !== "1"); assert.equal(bilan(m).fin, 85000, "95 000 en banque, 10 000 de budget encore à sortir");
});
test("mois suivant : aucun revenu n'est supposé arrivé, tous sont à confirmer", () => {
  const s = moisSuivant({ ...moisVide("2026-12"), revenus: [{ id: "1", montant: 5, etat: "passe" }, { id: "2", montant: 6, etat: "inclus" }, { id: "3", montant: 7, etat: "avenir" }] }, "2027-01"); assert.deepEqual(s.revenus.map((r) => r.etat), [null, null, null]);
});

// --- relevé importé --------------------------------------------------------------------------------
const op = (id, date, montant, libelle, poste = null) => ({ id, date, montant, libelle, poste, sig: `${date}|${montant}|${libelle}` });
test("relevé : la dépense déjà notée à la main n'est pas proposée deux fois", () => {
  const D = [{ id: "c", ops: [{ id: "m1", montant: 4200, date: "2026-12-10" }, { id: "m2", montant: 4200, date: "2026-12-11" }, { id: "vieux", montant: 900, date: "2026-12-01", sig: "x" }] }];
  const P = dejaNotees([op("1", "2026-12-11", -4200, "CARREFOUR"), op("2", "2026-12-12", -4200, "CARREFOUR"), op("3", "2026-12-12", -4200, "CARREFOUR"), op("4", "2026-12-20", -4200, "LIDL"), op("5", "2026-12-01", -900, "TABAC"), op("6", "2026-12-11", 4200, "PAYE")], D);
  assert.deepEqual([...P], [["1", "m2"], ["2", "m1"]]);
});
test("relevé : le solde n'est pris que s'il est du mois affiché", () => {
  assert.equal(soldeDuMois([op("1", "2026-12-03", -1, "a"), op("2", "2026-11-28", -1, "b")], "2026-12"), true); assert.equal(soldeDuMois([op("1", "2026-11-28", -1, "a")], "2026-12"), false); assert.equal(soldeDuMois([op("1", "2026-12-03", -1, "a"), op("2", "2027-01-04", -1, "b")], "2026-12"), false); assert.equal(soldeDuMois([], "2026-12"), false);
});
test("relevé avec solde : achat sur le compte B rangé dans un poste du compte A, compté une seule fois", () => {
  const m = { ...moisVide("2026-12"), comptes: [{ id: "A", solde: 100000 }, { id: "B", solde: 50000 }], charges: [{ id: "l", montant: 20000, etat: "avenir", compte: "B" }, { id: "k", montant: 20000, etat: "avenir", compte: "B" }], depenses: [{ id: "c", budget: 30000, compte: "A", ops: [{ id: "n", montant: 1000, date: "2026-12-02" }] }] };
  const avant = bilan(m).fin, r = appliquerReleve(m, { ops: [op("1", "2026-12-05", -4000, "LIDL", "c"), op("2", "2026-12-05", -20000, "LOYER")], solde: 26000, compte: "B" });
  assert.equal(bilan(r).fin, avant, "B a payé le loyer et 40 € de courses : le reste de fin de mois est le même"); assert.deepEqual(r.charges.map((c) => c.etat), ["inclus", "avenir"], "une opération ne règle qu'une charge"); assert.equal(m.depenses[0].ops.length, 1, "le mois d'origine n'est pas modifié");
});
test("relevé sans solde, puis soldes recopiés : même résultat que le relevé avec solde", () => {
  for (let k = 0; k < 200; k++) {
    const m = { ...auHasard(), cle: "2026-05" }; m.comptes = m.comptes.slice(0, 1); for (const l of ["charges", "depenses", "revenus"]) m[l].forEach((x) => { x.compte = "c0"; }); m.depenses.forEach((d) => { d.ops = []; });
    const ops = [...m.charges.filter((c) => c.etat === "avenir" && c.montant && alea(2)).map((c, i) => op("c" + i, "2026-05-04", -c.montant, "CHARGE" + i)), ...m.depenses.slice(0, 3).map((d, i) => op("d" + i, "2026-05-06", -(1 + alea(9000)), "ACHAT" + i, d.id))]; if (!ops.length) continue;
    let solde = m.comptes[0].solde + ops.reduce((t, o) => t + o.montant, 0); for (const x of m.charges) if (x.etat === "passe") solde -= x.montant; for (const x of m.revenus) if (x.etat === "passe") solde += x.montant;
    const avec = bilan(appliquerReleve(m, { ops, solde, compte: "c0" })).fin, sans = appliquerReleve(m, { ops, compte: "c0" });
    assert.equal(bilan(nouvellePhoto(sans, { c0: solde })).fin, avec); let v = m.comptes[0].solde; for (const r of m.revenus) if (r.etat !== "inclus") v += r.montant; for (const c of m.charges) if (c.etat !== "inclus") v -= c.montant; for (const d of m.depenses) { const s = ops.filter((o) => o.poste === d.id).reduce((t, o) => t - o.montant, 0); v -= Math.max(s, d.budget); } assert.equal(avec, v);
  }
});

// --- fichier piégé, annulation -----------------------------------------------------------------------
test("sauvegarde piégée : plus aucun signe HTML hors des textes libres, clés dangereuses retirées, vraies données intactes", () => {
  const P = `"><img src=x onerror=alert(1)>`, x = assainir(JSON.parse(`{"v":1,"courant":"2026-12","__proto__":{"a":1},"mois":{"2026-12":{"comptes":[{"id":${JSON.stringify(P)},"personne":${JSON.stringify(P)},"nom":${JSON.stringify(P)},"solde":${JSON.stringify(P)}}]}},"abo":{"expire":"2027-01-02T10:00:00.000Z"},"salon":{"jeton":"aZ_-09"}}`));
  const c = x.mois["2026-12"].comptes[0]; assert.ok(!/[<>"'&=()]/.test(c.id + c.personne + c.solde)); assert.equal(c.id, c.personne, "les liens entre lignes tiennent"); assert.equal(c.nom, P, "un nom reste libre, l'affichage l'échappe"); assert.ok(!Object.hasOwn(x, "__proto__")); assert.equal(x.a, undefined); assert.equal(x.abo.expire, "2027-01-02T10:00:00.000Z"); assert.equal(x.salon.jeton, "aZ_-09");
});
test("annuler défait le geste, et garde tout ce qui a été fait ensuite", () => {
  const avant = { charges: [{ id: "a", montant: 1 }, { id: "b", montant: 2 }, { id: "c", montant: 3 }], matelas: 5, plan: { n: 1 } };
  const apres = { ...avant, charges: [avant.charges[0], avant.charges[2]] }, actuel = { ...apres, charges: [{ id: "a", montant: 99 }, { id: "c", montant: 3 }, { id: "d", montant: 7 }], matelas: 8 };
  assert.deepEqual(defaire(avant, apres, actuel), { charges: [{ id: "a", montant: 99 }, { id: "b", montant: 2 }, { id: "c", montant: 3 }, { id: "d", montant: 7 }], matelas: 8, plan: { n: 1 } });
  for (let k = 0; k < 400; k++) { const L = Array.from({ length: alea(7) }, (_, i) => ({ id: "i" + i, v: alea(9), ops: [] })), g = structuredClone({ L, x: alea(3), o: { p: 1 } }), h = structuredClone(g); if (h.L.length && alea(2)) h.L.splice(alea(h.L.length), 1); if (alea(2)) h.L.push({ id: "neuf", v: 1 }); if (h.L.length) h.L[alea(h.L.length)].v = 77; if (alea(2)) h.x = 9; if (alea(2)) delete h.o; if (alea(2)) h.z = 1; assert.deepEqual(defaire(g, h, h), g, "sans rien entre-temps, retour exact"); assert.equal(defaire(g, g, h), h); }
});
// « bourse-crous » : la bourse des étudiants, pas celle des actions.
test("parcours budget : aucune question visible ne parle d'épargne ni de placement", () => {
  const V = FAQ.filter((f) => visible(f, "budget")); assert.ok(V.length >= 15); for (const f of V) if (f.id !== "bourse-crous") assert.ok(!/[ée]pargn|placement|livret|\bbourse\b|\bPEA\b|assurance-vie|\bETF|invest|\bLEP\b|crypto|SCPI|matelas/i.test(`${f.q} ${f.r}`), f.id); assert.equal(FAQ.filter((f) => visible(f, "epargne")).length, FAQ.length);
});

// --- patrimoine -------------------------------------------------------------------------------
test("plus-value : quantité × prix, montant global, dettes à part", () => {
  const x = mesurer({ classe: "etf", quantite: 1500, prix: 587.42, prixAchat: 512.5 }); assert.equal(x.valeur, 881130); assert.equal(x.cout, 768750); assert.equal(x.gain, 112380); proche(x.pct, 14.6185, 0.001);
  const s = synthese([{ classe: "etf", quantite: 1500, prix: 587.42, prixAchat: 512.5 }, { classe: "livret-a", valeur: 100000 }, { classe: "credit-immo", valeur: 50000 }, { classe: "or", valeur: 90000, cout: 100000 }]);
  assert.equal(s.brut, 1071130); assert.equal(s.dette, 50000); assert.equal(s.net, 1021130); assert.equal(s.gain, 112380 - 10000); proche(s.pct, (102380 / 868750) * 100, 1e-9); proche(s.parGroupe.reduce((t, g) => t + g.part, 0), 100, 1e-9);
  assert.equal(synthese([]).net, 0); assert.equal(synthese([]).gain, null); assert.deepEqual(constats({ personnes: [], actifs: [] }, { depensesMois: 1 }), []);
});
test("historique : un point par jour, trié, borné", () => { let H = []; for (const d of ["2026-02-01", "2026-01-01", "2026-02-01"]) H = archiver(H, { net: H.length, brut: 1 }, d); assert.deepEqual(H.map((x) => x.d), ["2026-01-01", "2026-02-01"]); });

// --- simulations : refaites mois par mois -------------------------------------------------------
test("capital futur = boucle mois par mois", () => {
  for (const [c, v, t, a] of [[27418, 609, 5, 20], [0, 100, 0, 10], [10000, 0, 7, 30], [5000, 250, -2, 5]]) { const r = (1 + t / 100) ** (1 / 12); let x = c; for (let m = 0; m < a * 12; m++) x = x * r + v; proche(capitaliser(c, v, t, a * 12), x, 0.01); const P = projection({ capital: c, versement: v, annees: a, taux: t }); proche(P.final, x, 0.01); proche(P.verse, c + v * a * 12, 1e-6); assert.equal(P.points.length, a + 1); }
});
test("placement à plafond : refait mois par mois, les versements s'arrêtent au plafond", () => {
  for (const [versement, taux, annees, plafond] of [[100, 2.5, 10, 10000], [609, 1.7, 5, 22950], [200, 1.7, 1, 1600], [3000, 3, 2, 10000], [50, 2, 10, null], [250, 0, 5, 5000]]) {
    const r = (1 + taux / 100) ** (1 / 12); let v = 0, mis = 0; for (let m = 0; m < annees * 12; m++) { const x = Math.min(versement, (plafond ?? Infinity) - mis); mis += x; v = v * r + x; } proche(gainPlafonne({ versement, mensuel: true, taux, annees, plafond }), v - mis, 0.01);
  }
  proche(gainPlafonne({ versement: 50000, mensuel: false, taux: 2, annees: 3, plafond: 10000 }), 10000 * 1.02 ** 3 - 10000, 0.01); assert.equal(gainPlafonne({ versement: 0, mensuel: true, taux: 2, annees: 3, plafond: 10 }), 0);
});
test("frais : 0,5 % par an ampute bien le rendement annuel d'un facteur 0,995", () => { const P = projection({ capital: 1000, versement: 0, annees: 10, taux: 5, frais: 0.5 }); proche(P.final, 1000 * (1.05 * 0.995) ** 10, 0.01); assert.ok(P.frais > 0); });
test("objectif : la mensualité trouvée atteint la cible, et la date annoncée est la première possible", () => {
  const o = objectif({ cible: 50000, capital: 5000, versement: 200, annees: 15, taux: 5 }); proche(capitaliser(5000, o.necessaire, 5, 180), 50000, 0.01);
  const r = 1.05 ** (1 / 12); let x = 5000, m = 0; while (x < 50000) { x = x * r + 200; m++; } assert.equal(o.mois, m);
  assert.equal(objectif({ cible: 100, capital: 500, versement: 0, annees: 3, taux: 0 }).necessaire, 0); assert.equal(objectif({ cible: 1e6, capital: 0, versement: 0, annees: 5, taux: 0 }).mois, null);
});
test("revenu tiré du capital : durée refaite à part", () => {
  const R = revenu({ capital: 20000, versement: 300, annees: 25, taux: 5, retrait: 4, inflation: 2 }), r = 1.05 ** (1 / 12); let d = 20000; for (let i = 0; i < 300; i++) d = d * r + 300; proche(R.depart, d, 0.01); proche(R.parMois, (d * 0.04) / 12, 0.01);
  let v = d, m = 0; while (v > 0 && m < 720) { const an = Math.floor(m / 12); v = v * r - ((d * 0.04) / 12) * 1.02 ** an; m++; } assert.equal(R.vide, v <= 0 ? m : null); proche(R.aujourdhui, R.parMois / 1.02 ** 25, 1e-9);
});
test("crédit : 200 000 € sur 20 ans à 3,5 % font 1 159,92 € par mois", () => {
  const c = credit({ montant: 200000, annees: 20, taux: 3.5 }); proche(c.mensualite, 1159.92, 0.005); let k = 200000, i = 0; for (let m = 0; m < 240; m++) { const x = (k * 0.035) / 12; i += x; k -= c.mensualite - x; } proche(k, 0, 0.01); proche(c.interets, i, 0.01);
  proche(credit({ montant: 200000, annees: 20, taux: 3.5, assurance: 0.3 }).mensualite, 1209.92, 0.005); proche(credit({ montant: 12000, annees: 1, taux: 0 }).mensualite, 1000, 1e-9);
});
test("inflation et rééquilibrage", () => {
  const I = inflation({ montant: 10000, annees: 15, taux: 2 }); proche(I.reste, 7430.15, 0.01); proche(I.faut, 13458.68, 0.01);
  const L = equilibrer([{ valeur: 600, cible: 50 }, { valeur: 100, cible: 50 }], 300); assert.deepEqual(L.map((x) => Math.round(x.ajout)), [0, 300]); proche(equilibrer([{ valeur: 10, cible: 60 }, { valeur: 5, cible: 40 }], 100).reduce((t, x) => t + x.ajout, 0), 100, 1e-9);
});

// --- profil et répartition -------------------------------------------------------------------------
test("répartitions types : chaque profil fait 100 %", () => { for (const t of Object.values(TYPES)) assert.equal(Object.values(t).reduce((a, b) => a + b, 0), 100); });
test("tous les questionnaires possibles : niveau entre 1 et 5, garde-fous respectés", () => {
  const total = QUESTIONS.reduce((t, q) => t * q.r.length, 1); for (let n = 0; n < total; n++) { let k = n; const rep = {}; for (const q of QUESTIONS) { rep[q.id] = q.r[k % q.r.length][1]; k = Math.floor(k / q.r.length); } const p = profil(rep); assert.ok(p.niveau >= 1 && p.niveau <= 5); if (rep.but === 0) assert.equal(p.niveau, 1); if (rep.secours === 0 || rep.chute === 0 || rep.dettes === 0 || rep.but === 1) assert.ok(p.niveau <= 2); }
  assert.equal(profil(Object.fromEntries(QUESTIONS.map((q) => [q.id, 4]))).niveau, 5); assert.equal(profil(Object.fromEntries(QUESTIONS.map((q) => [q.id, 0]))).niveau, 1);
});
test("la répartition tombe juste au centime, sans ligne de moins de 10 €", () => {
  for (let k = 0; k < 600; k++) { const montant = 100 + alea(300000), p = { niveau: 1 + alea(5), secours: !alea(2) }, L = repartir(montant, p); assert.equal(L.reduce((t, l) => t + l.montant, 0), montant); if (L.length > 1) assert.ok(L.every((l) => l.montant >= 1000)); if (p.secours) assert.equal(L[0].id, "livret"); }
  assert.equal(partager(10001, [{ poids: 1 }, { poids: 1 }, { poids: 1 }]).reduce((t, l) => t + l.montant, 0), 10001);
});
test("ajuster respecte ce qui est fixé ou déjà versé", () => {
  const p = { montant: 60000, lignes: [{ id: "a", montant: 20000, fait: true, poids: 1 }, { id: "b", montant: 5000, fixe: true, poids: 1 }, { id: "c", montant: 1, poids: 2 }, { id: "d", montant: 1, poids: 1 }] }, q = ajuster(p); assert.equal(ecart(q), 0); assert.equal(q.lignes[0].montant, 20000); assert.equal(q.lignes[1].montant, 5000); assert.deepEqual(q.lignes.slice(2).map((l) => l.montant), [23300, 11700]);
  assert.notEqual(ecart(ajuster({ ...p, montant: 100 })), 0);
});

// --- import -------------------------------------------------------------------------------------------
test("montants et dates de tous les styles", () => {
  for (const [t, v] of [["1 234,56 €", 1234.56], ["-12,00", -12], ["1.234,56", 1234.56], ["1,234.56", 1234.56], ["(45,10)", -45.1], ["45.10-", -45.1], ["\u22123,5", -3.5], ["", null], ["abc", null], ["1\u202f000", 1000]]) assert.equal(argent(t), v, t);
  for (const [t, v] of [["23/12/2026", "2026-12-23"], ["2026-12-23", "2026-12-23"], ["20261223120000", "2026-12-23"], ["3/1/26", "2026-01-03"], ["31/02/2026", null], ["rien", null]]) assert.equal(jour(t), v, t);
});
test("relevé CSV avec débit et crédit séparés, et solde en tête", () => {
  const r = releve("Compte;12345\nSolde au 23/12/2026;1 234,56\n\nDate;Libellé;Débit;Crédit\n22/12/2026;\"CARTE CARREFOUR; CITY\";-45,20;\n21/12/2026;VIR SALAIRE;;1 850,00\nTotal;;;\n"); assert.deepEqual(r.ops, [{ date: "2026-12-22", libelle: "CARTE CARREFOUR; CITY", montant: -4520 }, { date: "2026-12-21", libelle: "VIR SALAIRE", montant: 185000 }]);
});
test("solde en tête : toutes les écritures courantes, jamais la date à la place", () => {
  const f = (l) => releve(l + "\nDate;Libellé;Montant\n22/12/2026;A;-1,00\n").solde;
  for (const [l, v] of [["Solde au 22/12/2026;1 512,30", 151230], ["Solde au 22/12/2026 : 1 512,30 EUR", 151230], ["Solde au 22 décembre 2026 : -12,05 €", -1205], ["Solde (EUROS);-250,40", -25040], ["Solde;1500", 150000], ["Date du solde;22/12/2026\nSolde;980,00", 98000], ["Solde au 2026-12-22;;1.512,30", 151230], ["Solde au 22/12/2026", null], ["Compte n° 12345", null], ["Solde au 3 mars", null]]) assert.equal(f(l), v, l);
  assert.equal(releve("Date;Libellé;Montant;Solde\n22/12/2026;A;-1,00;99,00\n21/12/2026;B;-1,00;100,00\n").solde, 9900);
});
test("relevé OFX et QIF", () => {
  const o = releve("<OFX><STMTTRN><DTPOSTED>20261222<TRNAMT>-12.50<NAME>SNCF</STMTTRN><STMTTRN><DTPOSTED>20261221<TRNAMT>100<NAME>A &amp; B</STMTTRN><LEDGERBAL><BALAMT>987.65</LEDGERBAL></OFX>"); assert.equal(o.solde, 98765); assert.deepEqual(o.ops.map((x) => x.montant), [-1250, 10000]); assert.equal(o.ops[1].libelle, "A & B");
  assert.deepEqual(releve("!Type:Bank\nD22/12/2026\nT-9,99\nPNetflix\n^\n").ops, [{ date: "2026-12-22", libelle: "Netflix", montant: -999 }]);
});
test("fichiers vides ou absurdes : un message, jamais un plantage", () => { for (const t of ["", "\n\n", "bonjour", "a;b;c\n1;2;3", "{\"x\":1}", "Date;Montant\nfoo;bar", "\u0000\u0001"]) { const r = releve(t); assert.equal(r.ops.length, 0); assert.ok(r.erreur); assert.ok(portefeuille(t).erreur); } });
test("portefeuille d'un courtier", () => { const p = portefeuille("Nom;Code ISIN;Quantité;PRU;Cours;Valorisation\nETF Monde;FR0011869353;12;30,5;35,25;423\nVide;;0;;;\n"); assert.deepEqual(p.lignes, [{ nom: "ETF Monde", quantite: 12, prix: 3525, prixAchat: 3050 }]); });
test("rangement automatique des dépenses", () => { const P = [{ id: "1", nom: "Courses" }, { id: "2", nom: "Restaurant" }, { id: "3", nom: "Essence" }, { id: "4", nom: "Transport" }, { id: "9", nom: "Autres dépenses", fin: true }]; for (const [t, i] of [["CB LIDL 1234", "1"], ["UBER EATS PARIS", "2"], ["UBER TRIP", "4"], ["TOTALENERGIES A6", "3"], ["SNCF CONNECT", "4"], ["PLOMBIER DUPONT", "Maison"]]) assert.equal(classer([{ id: "o", date: "2026-12-05", montant: -1000, libelle: t }], { postes: P })[0].poste, i, t); });
