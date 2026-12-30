// La baguette ne fausse jamais un mois : budgets du mois entier, aucun double, effet montré avant de valider, mois suivant préparé sans toucher à celui qui est lancé. Et on peut toujours revenir en arrière.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { bilanDe, maj, photo } from "../app/js/etat.js";
import { lireReponse, proposer, appliquerMois, peser, finAvec, retenir } from "../app/js/calculs/reponse-ia.js";
import { message } from "../app/js/calculs/demande-ia.js";
import { semblable, jumelle } from "../app/js/calculs/semblables.js";
import { decaler, depenseVue, moisSuivant, prevuVu, resteDe, budgetDuMois, mettreMois, suivreBudgets, partsVues, mettreComptes, mettrePart, partagerMois, luAuMois } from "../app/js/calculs/budget.js";
import { elaguer, defaire } from "../app/js/calculs/surete.js";
import { garder, versions, revenirA } from "../app/js/services/versions.js";

let k = 0; const id = () => `n${k++}`, bloc = (...L) => lireReponse(["MON CAP", ...L, "FIN"].join("\n")), fin = (X) => bilanDe(X.mois[M().cle]).finApres, le = (j) => `${M().cle}-${String(j).padStart(2, "0")}`;
const op = (n, montant) => ({ id: n, montant, note: "Exemple", date: le(4), avant: true, inclus: true, sig: `${le(4)}|-${montant}|EXEMPLE ${n}` });
// Un mois rempli le 24 avec un relevé : les courses et l'essence d'avant sont déjà comptées dans le solde.
function lance() { monde("riche", "patrimoine"); const m = M(); m.partiel = le(24); m.releves = [{ id: "r" }]; m.depenses[0] = { ...m.depenses[0], budget: 3000, ops: [op("a", 18000), op("b", 13000)] }; m.depenses[2] = { ...m.depenses[2], budget: 0, ops: [op("c", 9000)] }; return m; }
const dit = (m, ...L) => proposer(E(), m, bloc(...L), { parcours: "patrimoine", jour: le(27), id }), ligne = (P, nom) => P.mois.find((r) => r.nom === nom);

test("un budget donné par l’IA est celui du mois entier : ce qui est déjà dépensé en fait partie", () => {
  const m = lance(), avant = fin(E()), P = dit(m, "DEPENSE | nom=Courses | montant=500", "DEPENSE | nom=Carburant | montant=70"), c = ligne(P, "Courses"), e = ligne(P, "Essence"); assert.match(c.dit.join(" "), /500\s€\spour\sle\smois\s310\s€\sdéjà\sdépensés\sreste\s190\s€/); assert.match(e.dit.join(" "), /budget dépassé.*« Carburant » pour ton IA/);
  const a = peser(E(), m.cle, P.mois, fin, { jour: le(27), id }); assert.equal(a, avant); assert.equal(c.effet, -16000, "190 € à venir au lieu de 30 €"); assert.equal(c.sur, false, "ce qui bouge la fin du mois n’est pas coché d’avance"); assert.equal(e.effet, 0);
  const promis = finAvec(E(), m.cle, P.mois, fin, { jour: le(27), id }); assert.equal(fin(E()), avant, "peser n’écrit rien"); maj(() => appliquerMois(E(), m.cle, P.mois, { jour: le(27), id })); assert.equal(fin(E()), promis); const d = M().depenses[0]; assert.deepEqual([prevuVu(d), resteDe(d), prevuVu(M().depenses[2])], [50000, 19000, 7000]);
});
test("les mêmes choses sous d’autres noms ne se notent jamais deux fois", () => {
  const m = lance(); m.revenus[0] = { ...m.revenus[0], unefois: true, montant: 181500 }; const n = [m.comptes.length, m.revenus.length, m.charges.length, m.depenses.length], P = dit(m, "COMPTE | nom=Compte principal | solde=1500", "REVENU | nom=Paye | montant=1810 | jour=1", "CHARGE | nom=Loyers | montant=600 | jour=5", "CHARGE | nom=Box internet | montant=25", "CHARGE | nom=EDF | montant=80", "DEPENSE | nom=Restaurants | montant=100", "DEPENSE | nom=Loyer | montant=600"); peser(E(), m.cle, P.mois, fin, { jour: le(27), id });
  assert.match(ligne(P, "Compte principal").doute, /Tu as déjà « Compte courant »/); assert.match(ligne(P, "Paye").doute, /Ressemble à « Salaire »/); assert.match(P.refus.map((r) => r.raison).join(" "), /Déjà noté dans tes charges fixes/); maj(() => appliquerMois(E(), m.cle, P.mois.filter((r) => r.faire && r.sur), { jour: le(27), id })); assert.deepEqual([M().comptes.length, M().revenus.length, M().charges.length, M().depenses.length], n);
});
test("deux lignes qui disent la même chose dans la même réponse : la deuxième est éteinte", () => {
  monde("vide", "budget"); const P = proposer(E(), M(), bloc("CHARGE | nom=Assurance auto | montant=54", "CHARGE | nom=Assurance voiture | montant=54", "DEPENSE | nom=Courses | montant=300", "DEPENSE | nom=Courses alimentaires | montant=300"), { parcours: "budget", jour: le(3), id }); assert.deepEqual(P.mois.map((r) => r.sur), [true, false, true, false]);
});
test("reconnaître : pareil, proche, ou rien à voir", () => {
  for (const [a, b] of [["Loyers", "Loyer"], ["Box internet", "Internet"], ["Carburant", "Essence"], ["Assurance voiture", "Assurance auto"], ["Abonnement Vélo Exemple", "Vélo exemple"], ["Paye", "Salaire"]]) assert.equal(semblable(a, b), "meme", `${a} ${b}`); for (const [a, b] of [["Essence et transport", "Essence"], ["Salaire", "Salaire Alix"], ["EDF", "Électricité, gaz"]]) assert.equal(semblable(a, b), "proche", `${a} ${b}`);
  for (const [a, b] of [["Essence", "Transport"], ["Salaire Alix", "Salaire Noa"], ["Assurance auto", "Assurance habitation"], ["Crédit auto", "Crédit maison"], ["", "Loyer"], ["de la", "Loyer"]]) assert.equal(semblable(a, b), "", `${a} ${b}`); assert.equal(jumelle("Virement employeur", 180000, [{ nom: "Salaire", montant: 178000 }], { ecart: 0.1 }).lien, "montant"); assert.equal(jumelle("Loyer", 5000, [{ nom: "Mutuelle", montant: 5000 }]), null, "deux choses connues et différentes au même prix");
});
test("le mois suivant se remplit sans toucher au mois lancé", () => {
  const m = lance(), z = decaler(m.cle, 1), avant = JSON.stringify(m), n = { ...moisSuivant(m, z), reprise: m.cle }, P = dit(n, "COMPTE | nom=Compte courant | solde=900", "CHARGE | nom=Mutuelle Exemple | montant=45 | jour=7", "DEPENSE | nom=Courses | montant=500", "REVENU | nom=Salaire | montant=1850 | jour=1"); assert.match(P.refus[0].raison, /début de ce mois-là/); assert.equal(ligne(P, "Courses").sur, true, "30 €, c’était une fin de mois : 500 € le remplace"); assert.equal(ligne(P, "Mutuelle Exemple").sur, true); assert.equal(ligne(P, "Salaire").sur, false, "un chiffre dit par la personne reste");
  maj(() => { E().mois[z] = n; appliquerMois(E(), z, P.mois.filter((r) => r.faire && r.sur), { jour: le(27), id }); }); assert.equal(JSON.stringify(E().mois[m.cle]), avant); const y = E().mois[z]; assert.equal(y.depenses[0].budget, 50000); assert.equal(y.charges.at(-1).etat, "avenir"); assert.ok(y.comptes.every((c) => c.solde === null));
  const t = message(E(), n, "patrimoine", le(27)); assert.match(t, /Je prépare /); assert.ok(!/solde=/.test(t)); assert.match(message(E(), m, "patrimoine", le(27)), /déjà commencé/);
});
test("le budget du mois : relevé retrouvé après coup, plusieurs comptes, et sans rien pour le dire", () => {
  const jour = new Date(`${M().cle}-24T12:00`), base = { cle: M().cle, partiel: le(24), depenses: [] }, d = { id: "d", nom: "Courses", budget: null, compte: "cc", ops: [] }, p = budgetDuMois(base, d, 31000, jour); assert.deepEqual([p.mois, p.budget, !!p.prorata], [31000, 8000, true], "8 jours sur 31"); assert.equal(prevuVu(p), 8000);
  const s = suivreBudgets({ ...base, depenses: [{ ...p, ops: [op("x", 20000)] }] }).depenses[0]; assert.deepEqual([prevuVu(s), resteDe(s)], [31000, 11000], "un relevé dit enfin ce qui était parti"); const deux = mettreMois({ ...mettrePart(mettrePart(mettreComptes(d, ["cc", "c2"]), "cc", 10000), "c2", 10000), ops: [{ ...op("y", 15000), compte: "cc" }] }, 40000), P = partsVues(deux); assert.equal(P.cc + P.c2, 40000); assert.equal(resteDe(deux), 25000); assert.ok(luAuMois(deux)); const q = partsVues(partagerMois(deux, "c2", 5000)); assert.deepEqual([q.c2, q.cc], [5000, 35000], "le total ne bouge pas");
  assert.equal(budgetDuMois({ ...base, partiel: undefined }, d, 31000, new Date(`${M().cle}-02T12:00`)).budget, 31000, "au début du mois, tel quel");
});
test("revenir à la version précédente, même plus tard, et sans perdre ce qui a suivi", () => {
  localStorage.removeItem("mon-patrimoine:versions"); const m = lance(), net = () => JSON.parse(JSON.stringify([M().charges, M().depenses, M().comptes, M().revenus])), avant = net(), P = dit(m, "CHARGE | nom=Mutuelle Exemple | montant=45 | jour=29", "DEPENSE | nom=Courses | montant=500"), r = photo(); maj(() => appliquerMois(E(), m.cle, P.mois, { jour: le(27), id })); const annuler = garder(r, { quoi: "Exemple", cle: m.cle }), V = versions(); assert.equal(V.length, 1); assert.deepEqual(V[0].L.map((x) => [x.l, x.neuf]), [["charges", true], ["depenses", false]]); const apres = net();
  const remettre = annuler(); assert.deepEqual(net(), avant); assert.equal(versions().length, 0, "annulé : plus rien à défaire"); remettre(); assert.deepEqual(net(), apres); assert.equal(versions().length, 1);
  maj(() => { M().charges.push({ id: "apres", nom: "Notée ensuite", montant: 1200, etat: "avenir", compte: "cc" }); }); const refaire = revenirA(V[0].n); assert.equal(typeof refaire, "function"); assert.ok(M().charges.some((x) => x.id === "apres")); assert.ok(!M().charges.some((x) => x.nom === "Mutuelle Exemple")); assert.equal(prevuVu(M().depenses[0]), 34000); assert.equal(revenirA(V[0].n), null); refaire(); assert.ok(M().charges.some((x) => x.nom === "Mutuelle Exemple")); assert.equal(versions().length, 1);
  for (let i = 0; i < 9; i++) { const q = photo(); maj(() => { M().matelas = 1000 + i; }); garder(q, { quoi: "Exemple" }); } assert.equal(versions().length, 5, "cinq au plus"); const vide = photo(); maj(() => {}); garder(vide, { quoi: "Rien" }); assert.notEqual(versions()[0].quoi, "Rien"); localStorage.setItem("mon-patrimoine:versions", "{abîmé"); assert.deepEqual(versions(), []);
});
test("deux mille changements au hasard : la version allégée défait exactement comme la version entière", () => {
  let s = 5; const r = (n) => Math.floor(((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) * n), L = (i) => ({ id: `i${i}`, v: r(4), ...(r(3) ? {} : { j: r(9) }), ops: Array.from({ length: r(3) }, (_, n) => ({ id: `o${i}${n}`, m: r(5) })) });
  const muter = (e) => { const y = structuredClone(e), C = y.m.c; for (let i = 0; i < 3; i++) { const q = r(6), n = C.length && r(C.length); if (q === 0 && C.length) C.splice(n, 1); else if (q === 1) C.push(L(10 + r(90))); else if (q === 2 && C.length) C[n].v = r(9); else if (q === 3) y.z = r(5); else if (q === 4) delete y.m.x; else if (C.length) C[n].ops.push({ id: `z${r(999)}`, m: 1 }); } return y; };
  for (let i = 0; i < 2000; i++) { const a = { m: { c: [0, 1, 2, 3].map(L), x: r(3) }, t: [r(3)] }, b = muter(a), c = muter(b), [x, y] = elaguer(a, b); assert.deepEqual(defaire(x, y, structuredClone(c)), defaire(a, b, structuredClone(c))); }
});
test("revenir en arrière garde les mois et ce qui a été noté depuis, et prévient quand un solde redevient vide", () => {
  localStorage.removeItem("mon-patrimoine:versions"); monde("simple", "budget"); const m = M(); m.comptes[0].solde = null; const r = photo(); maj(() => { m.comptes[0].solde = 90000; m.comptes[0].soldeLe = le(2); }); garder(r, { quoi: "La réponse de ton IA", cle: m.cle });
  maj(() => { M().depenses[0].ops.push({ id: "apres", montant: 4800, date: le(3) }); const z = decaler(m.cle, 1); E().mois[z] = moisSuivant(M(), z); });
  const [v] = versions(); assert.deepEqual(v.L.map((x) => [x.l, x.neuf, x.vide]), [["comptes", false, true]]); assert.equal(typeof revenirA(v.n), "function"); assert.equal(M().comptes[0].solde, null); assert.ok(M().depenses[0].ops.some((o) => o.id === "apres")); assert.equal(Object.keys(E().mois).includes(decaler(m.cle, 1)), true);
});
test("un budget écrit à la main en cours de mois, changé par l’IA : 30 € de plus prévus, 30 € de moins à la fin, jamais plus", () => {
  monde("vide", "budget"); const m = M(); Object.assign(m, { comptes: [{ id: "cc", personne: E().personnes[0].id, nom: "Compte courant", solde: 124000, soldeLe: le(10) }], charges: [], revenus: [], depenses: [{ id: "co", nom: "Courses", icone: "tag", budget: 32000, compte: "cc", ops: [] }], partiel: le(10), genere: 1, etapes: { comptes: 1, charges: 1, depenses: 1 } }); const avant = fin(E()), P = dit2(m), r = ligne(P, "Courses");
  assert.equal(finAvec(E(), m.cle, [retenue(r)], fin, { jour: le(16), id }), avant - 3000); function dit2(x) { return proposer(E(), x, bloc("DEPENSE | nom=Courses | montant=350"), { parcours: "budget", jour: le(16), id }); }
  function retenue(x) { const o = x.options?.find((y) => /350/.test(y.texte)); return o ? { ...x, faire: o.faire } : x; }
});

test("un mois lancé : la charge neuve dont le jour n’est pas venu est allumée, celle d’un jour passé attend ; une rentrée sans date demande si elle est déjà là", () => {
  const m = lance(); const P = dit(m, "CHARGE | nom=Cours de poterie | montant=29,90 | jour=30", "CHARGE | nom=Pressing | montant=12 | jour=3", "REVENU | nom=Vente de vélo | montant=80 | frequence=0"), avant = peser(E(), m.cle, P.mois, fin, { jour: le(27), id });
  const a = ligne(P, "Cours de poterie"), v = ligne(P, "Vente de vélo"); assert.deepEqual([a.sur, a.effet], [true, -2990]); const b = ligne(P, "Pressing"); assert.ok(!b.effet || !b.sur, "un jour passé ne s’allume pas s’il change la fin du mois");
  assert.match(v.doute, /déjà sur ton compte/); assert.deepEqual(v.options.map((o) => o.effet), [0, 8000]); assert.equal(v.sur, false);
  assert.equal(finAvec(E(), m.cle, [{ ...v, faire: v.options[1].faire }], fin, { jour: le(27), id }) - avant, 8000);
});
test("revenir à la version d’avant après un virement : l’argent viré ne disparaît pas", () => {
  monde("vide", "epargne"); const m = M(); m.comptes = [{ id: "a", personne: "p1", nom: "Compte courant", solde: null }]; m.virementsFaits = [];
  const avant = JSON.parse(JSON.stringify(E())), apres = JSON.parse(JSON.stringify(E())); apres.mois[m.cle].comptes = [{ ...m.comptes[0], solde: 210000 }, { id: "b", personne: "p1", nom: "Compte joint", solde: 64000 }];
  const actuel = JSON.parse(JSON.stringify(apres)), x = actuel.mois[m.cle]; x.comptes[0].solde -= 22300; x.comptes[1].solde += 22300; x.virementsFaits = [{ id: "v", de: "a", vers: "b", montant: 22300 }];
  const r = defaire(...elaguer(avant, apres), actuel).mois[m.cle]; assert.deepEqual(r.comptes.map((c) => [c.id, c.solde]), [["a", null]]); assert.deepEqual(r.virementsFaits, []);
  const y = JSON.parse(JSON.stringify(actuel)); y.mois[m.cle].charges = [{ id: "z", nom: "Exemple", montant: 1000 }]; const s = defaire(actuel, y, y).mois[m.cle]; assert.deepEqual([s.comptes.map((c) => c.solde), s.virementsFaits.length], [[187700, 86300], 1], "un remplissage sans solde laisse les virements");
});

test("un poste vide suit le compte annoncé pour les lignes sans compte ; un poste déjà rempli ne bouge pas", () => {
  monde("vide", "epargne"); const m = M(); m.comptes = [{ id: "perso", personne: "p1", nom: "Compte courant", solde: 20000 }, { id: "joint", personne: "p1", nom: "Compte joint", solde: 400000 }]; m.charges = [{ id: "l", nom: "Loyer", montant: 90000, compte: "joint", etat: "avenir", jour: 5 }, { id: "e", nom: "Électricité", montant: 7000, compte: "joint", etat: "avenir", jour: 8 }];
  m.depenses = [{ id: "co", nom: "Courses", icone: "tag", budget: null, compte: "perso", ops: [] }, { id: "re", nom: "Restaurant", icone: "tag", budget: 9000, compte: "perso", ops: [] }]; const P = dit(m, "DEPENSE | nom=Courses | montant=500", "DEPENSE | nom=Restaurant | montant=100", "DEPENSE | nom=Carburant | montant=60");
  assert.equal(ligne(P, "Courses").faire.champs.compte, "joint"); assert.equal(ligne(P, "Restaurant").faire.champs.compte, undefined); assert.match(P.avis.join(" "), /je les mets sur « Compte joint »/); assert.equal(ligne(P, "Carburant").faire.neuf.compte, "joint");
});

test("« 300 € dont 40 déjà dépensés » : ce qui reste part du vrai chiffre, et redire la même chose ne change rien", () => {
  monde("vide", "epargne"); const m = M(); m.partiel = le(24); m.depenses = [];
  const P = dit(m, "DEPENSE | nom=Courses | montant=300 | deja=40", "DEPENSE | nom=Carburant | montant=100 | déjà dépensé=130", "DEPENSE | nom=Restaurant | montant=100"); assert.deepEqual(ligne(P, "Courses").dit.map((t) => t.replace(/\s/g, " ")), ["300 € pour le mois", "40 € déjà dépensés", "reste 260 €"]); assert.match(ligne(P, "Carburant").dit.join(), /budget dépassé/); assert.match(ligne(P, "Restaurant").dit.join(), /je compte .* les jours qui restent|je compte .* à partir du 24/);
  appliquerMois(E(), m.cle, P.mois, { jour: le(27), id }); const x = M().depenses.find((d) => d.nom === "Courses"); assert.deepEqual([x.mois, resteDe(x)], [30000, 26000]); assert.ok(x.ops.every((o) => o.inclus), "déjà sorti du compte : jamais retiré deux fois");
  assert.ok(dit(M(), "DEPENSE | nom=Courses | montant=300 | deja=40").mois.every((r) => r.etat === "pareil" || r.sorte === "pareil"));
  assert.match(message(E(), M(), { parcours: "epargne", jour: le(27) }), /DEPENSE \| nom=Courses \| montant=400 \| deja=150/);
});
test("l’IA dit un autre compte pour une charge déjà notée : on le montre, et rien ne bouge sans un oui", () => {
  monde("couple", "epargne"); const m = M(), [a, b] = m.comptes; m.charges = [{ id: "n", nom: "Netflix", montant: 1349, jour: 6, compte: a.id, etat: "avenir" }]; const nom = (c) => { const p = E().personnes.find((x) => x.id === c.personne); return `${c.nom} ${p?.nom || ""}`; };
  const P = dit(m, `CHARGE | nom=Netflix | montant=13,49 | jour=6 | compte=${nom(b)}`), r = ligne(P, "Netflix"); assert.equal(r.etat, "change"); assert.match(r.dit.join(" "), /→/); assert.equal(r.pris ?? false, false); assert.equal(r.faire.champs.compte, b.id);
  assert.equal(ligne(dit(m, `CHARGE | nom=Netflix | montant=13,49 | jour=6 | compte=${nom(a)}`), "Netflix").etat, "pareil"); assert.equal(ligne(dit(m, "CHARGE | nom=Netflix | montant=13,49 | jour=6"), "Netflix").etat, "pareil", "sans compte, rien à dire");
});

test("« déjà dépensé » dit par l’IA : jamais perdu, ni compté deux fois", () => {
  const au = (m, j, ...L) => proposer(E(), m, bloc(...L), { parcours: "epargne", jour: le(j), id }), txt = (r) => r.dit.join(" ").replace(/\s/g, " "), poser = (P, j) => maj(() => appliquerMois(E(), M().cle, P.mois.map((r) => retenir(r)).filter(Boolean), { jour: le(j), id })), x = () => M().depenses.find((d) => d.nom === "Courses");
  // Un mois tout neuf, le 3, avec le solde du jour : les 180 € sont déjà sortis du compte.
  monde("vide", "epargne"); let m = M(); m.comptes = [{ id: "c", personne: "p1", nom: "Compte courant", solde: null }]; m.charges = []; m.revenus = []; m.depenses = []; m.matelas = 0;
  let P = au(m, 3, "COMPTE | nom=Compte courant | solde=2000", "CHARGE | nom=Loyer | montant=700 | jour=5", "DEPENSE | nom=Courses | montant=450 | deja=180"); assert.match(txt(ligne(P, "Courses")), /450 € par mois 180 € déjà dépensés reste 270 €/); assert.equal(ligne(P, "Courses").sur, true); poser(P, 3); assert.deepEqual([depenseVue(x()), prevuVu(x()), resteDe(x())], [18000, 45000, 27000]); M().genere = Date.now(); assert.equal(bilanDe(M()).fin, 103000);
  assert.equal(au(M(), 3, "DEPENSE | nom=Courses | montant=450 | deja=180").mois[0].etat, "pareil", "redire la même chose ne change rien");
  // Deux semaines plus tard, 143 € notés à la main, et l'IA en a vu 170 : seulement 27 € de plus, montrés avant.
  for (const solde of [true, false]) {
    monde("vide", "epargne"); m = M(); m.genere = Date.now(); m.comptes = [{ id: "c", personne: "p1", nom: "Compte courant", solde: 50000, soldeLe: solde ? le(14) : le(2) }]; m.charges = []; m.revenus = []; m.matelas = 0; m.etapes = { depenses: true }; m.depenses = [{ id: "co", nom: "Courses", icone: "tag", budget: 22000, compte: "c", ops: [{ id: "o", montant: 14300, date: le(10), ...(solde ? { inclus: true } : {}) }] }]; const av = bilanDe(m).fin;
    P = au(m, 14, "DEPENSE | nom=Courses | montant=220 | deja=170"); assert.equal(P.mois[0].etat, "change"); assert.match(txt(P.mois[0]), /^143 € déjà dépensés → 170 € déjà dépensés 220 € par mois reste 50 €/); poser(P, 14); assert.deepEqual([depenseVue(x()), resteDe(x())], [17000, 5000]); assert.equal(bilanDe(M()).fin, solde ? av + 2700 : av, solde ? "déjà sorti du solde du jour" : "sorti depuis le vieux solde : la fin du mois ne bouge pas");
  }
  // Moins que ce qui est noté, ou un relevé importé : ce qui est noté gagne.
  assert.equal(au(M(), 14, "DEPENSE | nom=Courses | montant=220 | deja=90").mois[0].etat, "pareil"); M().releves = [{ id: "r" }]; assert.equal(au(M(), 14, "DEPENSE | nom=Courses | montant=220 | deja=210").mois[0].etat, "pareil");
});
test("la même réponse dit « Courses » puis « Alimentation » : un seul budget, même quand « Courses » était déjà là", () => {
  monde("vide", "budget"); const m = M(); m.depenses = [{ id: "co", nom: "Courses", icone: "tag", budget: null, compte: m.comptes[0].id, ops: [] }]; const P = dit(m, "DEPENSE | nom=Courses | montant=450", "DEPENSE | nom=Alimentation | montant=450"), a = P.mois.find((r) => r.nom === "Alimentation");
  assert.equal(ligne(P, "Courses").sur, true); assert.equal(a.sur, false); assert.match(a.doute, /Ressemble à « Courses ».*dans la même réponse/s);
});
test("un virement entre ses comptes n’est ni un revenu ni une charge, sauf si elle le dit", () => {
  monde("couple", "budget"); const m = M(), c = m.comptes[1]; const P = dit(m, "REVENU | nom=Virement depuis le compte joint | montant=300 | jour=4", `CHARGE | nom=Virement vers ${c.nom} | montant=200`, "REVENU | nom=Virement de papa | montant=50 | jour=6"), v = ligne(P, "Virement depuis le compte joint");
  assert.equal(v.sur, false); assert.match(v.doute, /Alors ce n’est pas un revenu/); assert.equal(retenir(v, "hors")?.faire ?? null, null); assert.equal(retenir(v, "autre").faire.neuf.montant, 30000); assert.ok(!/virement/i.test(ligne(P, "Virement de papa").doute || ""), "l’argent d’un proche reste un revenu");
});
test("une mensualité donnée à l’année est ramenée au mois, et un compte joint rangé dans les placements reste un compte", () => {
  monde("riche", "patrimoine"); const P = dit(M(), "DETTE | nom=Prêt Exemple | type=Crédit auto | reste=8000 | mensualite=2520/an | date=" + le(26), "PLACEMENT | nom=Compte joint | type=Livret bancaire | valeur=815,40 | date=" + le(26)); const d = P.patrimoine.find((x) => x.nom === "Prêt Exemple"), j = P.patrimoine.find((x) => x.nom === "Compte joint");
  assert.equal(d.fiche.mensualite, 21000); assert.equal(j.classe, "compte-courant");
});
