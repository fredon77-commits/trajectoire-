// Quinzième tour des testeurs : des mots que tout le monde comprend du premier coup. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { nav } from "../app/js/ui.js"; import { mois } from "../app/js/ecrans/mois.js"; import { moisVide } from "../app/js/calculs/budget.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; };
// On est le 28 décembre.
const base = (cle, p = {}, solde = 30000, le = "2026-12-28") => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde, soldeLe: le }], charges: [], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: [] }], revenus: [{ id: "r1", nom: "Salaire", montant: 141000, compte: "cc", jour: 31, etat: "avenir" }], genere: Date.parse("2026-12-10T10:00"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, ...p });
const poser = (m, parcours = "budget") => { monde("vide", parcours); Object.assign(E(), { mois: { [m.cle]: m }, courant: m.cle }); Et.maj(() => {}); return Et.M(); };

test("un budget compté depuis le 9 rappelle le montant du mois entier", () => {
  poser(base("2026-12", { depenses: [{ id: "d1", nom: "Courses", budget: 15600, mois: 21000, prorata: "2026-12-09", ops: [{ id: "o1", montant: 2740, date: "2026-12-11", inclus: true }] }] }));
  assert.match(nu(mois()), /27,40 € dépensés depuis le 9, sur 156 € des 210 € du mois/); fin();
});

test("un mois fini compte comme partis les budgets pas notés : la ligne dit « pas notés », comme le haut de la page", () => {
  poser(base("2026-11", { genere: Date.parse("2026-11-09T10:00"), depenses: [{ id: "d1", nom: "Courses", budget: 15600, ops: [{ id: "o1", montant: 2740, date: "2026-11-11", inclus: true }] }], revenus: [{ id: "r1", nom: "Salaire", montant: 141000, compte: "cc", jour: 28, etat: "inclus" }] }, 160000, "2026-11-13"));
  const t = nu(mois()); assert.match(t, /avec les 128,60 € prévus que tu n’as pas notés/); assert.match(t, /Courses 128,60 € pas notés/); assert.doesNotMatch(t, /pas dépensés/); fin();
});

// --- Marc : à son compte, un crédit au compte commun, un logement loué ---
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard();
const { faire } = await import("../app/js/ui.js"), { proposer, lireReponse } = await import("../app/js/calculs/reponse-ia.js"), { impots } = await import("../app/js/ecrans/impots.js"), { rappelImpot } = await import("../app/js/ecrans/impots.js"), { aChacun, parts } = await import("../app/js/ecrans/a-chacun.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { reprendreBandeau } = await import("../app/js/ecrans/etapes.js"), { activiteNotee } = await import("../app/js/calculs/revenus-impot.js");
const DEUX = [{ id: "p1", nom: "Pierre", couleur: 0 }, { id: "p2", nom: "Julie", couleur: 1 }, { id: "co", nom: "Commun", couleur: 5, commun: true }], euro = (v) => ({ value: String(v), closest: () => ({ classList: { toggle() {} } }) });
const riche = (m = {}, actifs = []) => { poser(base("2026-12", m, 600000), "patrimoine"); Et.maj((e) => { e.personnes = structuredClone(DEUX); e.actifs = actifs; }); return Et.M(); };

test("baguette : un crédit au compte commun, donné sous un autre nom, pose la question au lieu de s’ajouter", () => {
  riche({}, [{ id: "cr", classe: "credit-immo", nom: "Crédit maison", valeur: 8306200, mensualite: 105000, qui: "co", maj: "2026-12-01" }]);
  const dit = (l) => proposer(E(), Et.M(), lireReponse(`MON CAP\n${l}\nFIN`), { parcours: "patrimoine", jour: "2026-12-28", id: () => "n1" }).patrimoine[0];
  assert.deepEqual(dit("DETTE | nom=Prêt maison | type=Crédit immobilier | reste=82120 | mensualite=1050 | date=2026-12-03").peut, ["cr"]);
  assert.deepEqual(dit("DETTE | nom=Prêt maison | type=Crédit immobilier | reste=82120 | personne=Pierre").peut, ["cr"], "même donné à l’un des deux");
  assert.equal(dit("DETTE | nom=Prêt voiture | type=Crédit auto | reste=9000 | mensualite=210").peut, undefined);
});

test("Mes impôts : une activité notée dans le mois pose la question, et « Non » ne revient pas", () => {
  riche({ revenus: [{ id: "r1", nom: "Activité indépendante", montant: 280000, compte: "cc", jour: 28, etat: "avenir" }] }); Et.maj((e) => { e.fiscal = { etranger: false, source: true, profil: { situation: "celibataire", enfants: 0, revenus: [] } }; }); assert.equal(activiteNotee(E(), 2026).nom, "Activité indépendante");
  assert.match(nu(impots()), /« Activité indépendante » : tu travailles à ton compte \? .*Oui, noter ce que j’ai encaissé/); faire("im-rev", { v: "p1", o: "compte" }); assert.match(nu(nav.feuilles.at(-1).vue()), /Ton chiffre d’affaires encaissé/);
  faire("im-ca", {}, euro(38000)); assert.match(nu(nav.feuilles.at(-1).vue()), /Tu dépasses 37 500 €, la limite sans TVA\. Tu la factures à partir du 1er janvier 2027\./); faire("im-ca", {}, euro(52000)); assert.match(nu(nav.feuilles.at(-1).vue()), /Tu dépasses 41 250 €.*dès le jour où tu l’as dépassée/);
  faire("im-ca", {}, euro(37500)); assert.doesNotMatch(nu(nav.feuilles.at(-1).vue()), /Tu dépasses/); fin();
  faire("im-ok", { o: "compte:p1" }); assert.doesNotMatch(nu(impots()), /tu travailles à ton compte/); fin();
  for (const n of ["Prime d’activité", "Salaire", "Loyer perçu", "Aide de la CAF"]) { riche({ revenus: [{ id: "r1", nom: n, montant: 100000, compte: "cc", jour: 28, etat: "avenir" }] }); assert.equal(activiteNotee(E(), 2026), null, n); }
});

test("à son compte : sous le montant à placer, l’impôt et l’Urssaf sont rappelés ; rien pour les autres", () => {
  riche(); assert.equal(rappelImpot(), ""); riche({ revenus: [{ id: "r1", nom: "Honoraires", montant: 280000, compte: "cc", jour: 28, etat: "avenir" }] }); assert.match(nu(rappelImpot()), /Tu es à ton compte : pense à l’Urssaf et à l’impôt\. Ce montant ne les met pas de côté\./);
  Et.maj((e) => { e.fiscal = { profil: { situation: "celibataire", enfants: 0, revenus: [{ annee: 2026, qui: "p1", ca: 5200000, regime: "micro", metier: "services" }] } }; }); assert.match(nu(rappelImpot()), /Pense à ton impôt sur 2026, à peu près [\d ]+ € ?, moins ce que tu as déjà payé, et à l’Urssaf\./);
  Et.maj((e) => { e.fiscal.profil.revenus[0].regime = "libere"; }); assert.match(nu(rappelImpot()), /pense à l’Urssaf, qui prend aussi ton impôt/); Et.maj((e) => { e.fiscal.profil.revenus = []; e.vus.revOk = ["compte:p1"]; }); assert.equal(rappelImpot(), "", "« Non » : on n’en parle plus"); fin();
});

test("un compte mis à part n’est pas dans le total, et la page le dit", () => {
  riche(); assert.doesNotMatch(nu(patrimoine()), /à part/); Et.maj((e) => { e.actifs = [{ id: "l", classe: "livret-a", nom: "Livret A", valeur: 500000, qui: "p1", maj: "2026-12-20" }]; e.aPart = [{ id: "pro", nom: "Compte pro", personne: "p1", solde: 630000, soldeLe: "2026-12-20" }]; });
  assert.match(nu(patrimoine()), /Sans « Compte pro », 6 300 € : à part/); fin();
});

test("à chacun : le commun peut être compté moitié chacun, au centime près", () => {
  riche({}, [{ id: "m", classe: "residence", nom: "Maison", valeur: 20000001, qui: "co", maj: "2026-12-01" }, { id: "cr", classe: "credit-immo", nom: "Crédit", valeur: 5000000, qui: "co", maj: "2026-12-01" }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 100000, qui: "p2", maj: "2026-12-01" }]);
  const s = Et.avoir(), total = parts(s).reduce((t, x) => t + x.v, 0); assert.equal(parts(s).length, 3); assert.match(nu(aChacun(s)), /« Commun », moitié chacun/); faire("ach-moitie", {});
  const P = parts(Et.avoir()); assert.deepEqual(P.map((x) => x.p.id).sort(), ["p1", "p2"]); assert.equal(P.reduce((t, x) => t + x.v, 0), total, "la somme reste le total"); faire("a-chacun", { v: "p2" }); assert.match(nu(nav.feuilles.at(-1).vue()), /sa part, sur 200 000/); fin();
  Et.maj((e) => { e.personnes = e.personnes.filter((p) => !p.commun); }); assert.doesNotMatch(nu(aChacun(Et.avoir())), /moitié chacun/); fin();
});

test("les charges d’un logement loué se reprennent dans le mois, sans doubler celles déjà notées", () => {
  const S = { id: "st", classe: "locatif", nom: "Studio Exemple", valeur: 11800000, loyer: 56000, charges: 9500, qui: "p1", maj: "2026-12-01" }, vide = { genere: null, etapes: {}, charges: [], revenus: [], comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000, soldeLe: "2026-12-28" }] };
  riche(vide, [S]); assert.match(nu(reprendreBandeau(Et.M(), "charges")), /Reprendre une charge de ton patrimoine Charges Studio Exemple 95 €/); faire("reprendre", { v: "charges" }); assert.deepEqual(Et.M().charges.map((c) => [c.nom, c.montant]), [["Charges Studio Exemple", 9500]]); assert.equal(reprendreBandeau(Et.M(), "charges"), "");
  riche({ ...vide, charges: [{ id: "x", nom: "Copropriété", montant: 9500, compte: "cc", jour: 5 }] }, [S]); assert.equal(reprendreBandeau(Et.M(), "charges"), "", "déjà notée sous un autre nom"); fin();
});

// --- Hugo : trois comptes, un compte commun ---
const { parCompte } = await import("../app/js/ecrans/comptes-mois.js"), { bilanPage } = await import("../app/js/ecrans/bilan.js");
// Le 28 décembre : Pierre paie 300 € le 30 et sa paye arrive le 31 ; Julie a peu à payer ; le commun a de quoi.
const trois = (faits = [], x = {}) => { poser(base("2026-12", { comptes: [["a", "p1", "Compte de Pierre", 21000], ["b", "p2", "Compte de Julie", 4590], ["c", "co", "Compte commun", 180000]].map(([id, personne, nom, solde]) => ({ id, personne, nom, solde, soldeLe: "2026-12-28" })), charges: [{ id: "k1", nom: "Crédit auto", montant: 30000, compte: "a", jour: 30, etat: "avenir" }, { id: "k2", nom: "Loyer", montant: 90000, compte: "c", jour: 30, etat: "avenir" }], revenus: [{ id: "r1", nom: "Salaire", montant: 200000, compte: "a", jour: 31, etat: "avenir" }], virementsFaits: faits, ...x }, 0), "epargne"); Et.maj((e) => { e.personnes = structuredClone(DEUX); e.virements = { charges: ["c"], reserve: {} }; }); return Et.M(); };
const jours = () => Et.soldesDuJourDe(Et.M());

test("virements : le compte qui manque avant la paye est servi d’abord, et « C’est fait » ne met personne à découvert", () => {
  trois(); const b = Et.bilanDe(Et.M()), A = b.repartis.etapes.filter((v) => !v.tard && v.vers === "a"); assert.ok(A.reduce((t, v) => t + v.montant, 0) >= 9000, "de quoi payer le crédit auto le 30");
  assert.doesNotMatch(nu(parCompte(Et.M(), b)), /il manquerait/); for (let n = 0; n < 6; n++) { const v = Et.bilanDe(Et.M()).repartis.etapes.find((y) => !y.tard); if (!v) break; faire("virer", { de: v.de, vers: v.vers, m: String(v.montant) }); assert.ok(Object.values(jours()).every((s) => s >= 0), JSON.stringify(jours())); }
  assert.equal(Et.bilanDe(Et.M()).repartis.etapes.filter((v) => !v.tard).length, 0, "une fois faits, plus rien n’est proposé"); fin();
});

test("virements : chacun verse chaque mois sur le commun, le surplus y reste ; le choix se change", () => {
  trois([{ id: "v1", de: "a", vers: "c", montant: 85000, tous: true }, { id: "v2", de: "b", vers: "c", montant: 85000, tous: true }]); let b = Et.bilanDe(Et.M()); assert.equal(b.repartis.garder, true);
  assert.deepEqual(b.repartis.etapes.map((v) => [v.de, v.vers, v.montant]), [["c", "a", 15000]], "seulement ce qu’il manque à Pierre avant sa paye : 300 € de crédit et 60 € de courses, moins ses 210 €"); assert.match(nu(parCompte(Et.M(), b)), /Le surplus reste sur « Commun · Compte commun »\./);
  faire("regle-virements", {}); assert.match(nu(nav.feuilles.at(-1).vue()), /Laisser le surplus sur « Commun · Compte commun »/); faire("rv-surplus", {}); faire("rv-ok", {}, {}); b = Et.bilanDe(Et.M()); assert.equal(E().virements.garder, false); assert.ok(b.repartis.etapes.some((v) => v.vers === "b"), "le surplus repart au quotidien"); assert.doesNotMatch(nu(parCompte(Et.M(), b)), /Le surplus reste/); fin();
});

// --- Léa : le niveau Expert se mérite, une seule échelle, l'invitation au bon moment ---
const { questionsDe, EPREUVES } = await import("../app/js/calculs/epreuve.js"), { relireChemin, avancer } = await import("../app/js/calculs/chemin.js"), { apprendre, carteHaut, porteApprendre } = await import("../app/js/ecrans/apprendre.js"), { recompenses, motRecompenses } = await import("../app/js/ecrans/recompenses.js"), { LECONS } = await import("../app/js/contenu/lecons.js"), { medailles } = await import("../app/js/ecrans/plus.js");
const feuilleVue = () => nu(nav.feuilles.at(-1).vue()), savoir = (...P) => { const J = Object.fromEntries(LECONS.filter((l) => P.includes(l.palier)).map((l) => [l.id, "2026-12-20"])); E().chemin = { ...E().chemin, justes: { ...E().chemin.justes, ...J }, lues: { ...E().chemin.lues, ...J } }; };

test("les épreuves : trois réponses différentes, une seule bonne, et les montants refaits à la main", () => {
  for (const id of EPREUVES.filter((x) => x !== "grandir")) for (let n = 0; n < 12; n++) { const L = questionsDe(id, n); assert.equal(L.length, 3); for (const x of L) { assert.equal(x.R.length, 3); assert.equal(new Set(x.R.map((r) => r.v)).size, 3, JSON.stringify(x)); assert.ok(x.R[x.bon]); } assert.notDeepEqual(questionsDe(id, n + 1), L, "un autre essai, d’autres chiffres"); }
  const juste = (id, q, f) => { for (let n = 0; n < 4; n++) { const x = questionsDe(id, n).find((y) => y.q === q); assert.equal(x.R[x.bon].v, f(x.d), `${id} ${q} ${n}`); } };
  juste("suivre", "gain", (d) => d.n * (d.v.v - d.p.v)); juste("suivre", "part", (d) => ((d.v.v - d.a.v) / d.a.v) * 100); juste("suivre", "verse", (d) => d.m.v * 12 * d.n);
  juste("net", "cto", (d) => Math.round(d.v.v - Math.max(0, d.v.v - d.a.v) * 0.314)); juste("net", "pea", (d) => Math.round((d.v.v - d.a.v) * 0.186)); juste("net", "frais", (d) => (d.x.v * (d.r.v - d.f.v)) / 100);
});

test("l’épreuve se passe en trois touches ; une erreur se rejoue avec d’autres chiffres, trois bonnes réponses franchissent le palier", () => {
  poser(base("2026-12"), "epargne"); E().chemin = relireChemin({}); savoir("suivre"); const pas = () => avancer(E()).paliers.find((p) => p.id === "suivre").pas.fait;
  const jouer = (rate) => { const b = nav.feuilles.at(-1).vue(); assert.match(nu(b), /question \d sur 3/); for (let i = 0; i < 3; i++) faire("epreuve-dire", { v: String(i) }); return b; };
  faire("epreuve", { v: "suivre" }); assert.match(feuilleVue(), /Chiffres inventés, pour s’entraîner/); const jourN = 28 % 4; let L = questionsDe("suivre", jourN); faire("epreuve-dire", { v: String((L[0].bon + 1) % 3) }); assert.match(feuilleVue(), /Pas tout à fait/); faire("epreuve-suite", {}); for (const x of L.slice(1)) { faire("epreuve-dire", { v: String(x.bon) }); assert.match(feuilleVue(), /C’est ça/); faire("epreuve-suite", {}); }
  assert.match(feuilleVue(), /2 sur 3.*Réessayer, avec d’autres chiffres/); assert.equal(pas(), false); faire("epreuve", { v: "suivre" }); L = questionsDe("suivre", jourN + 1); for (const x of L) { faire("epreuve-dire", { v: String(x.bon) }); faire("epreuve-suite", {}); } assert.match(feuilleVue(), /Épreuve réussie !/); assert.equal(pas(), true); assert.ok(jouer);
  faire("epreuve-fin", {}); assert.match(feuilleVue(), /Suivre tes placements|Palier franchi/); assert.deepEqual(relireChemin(JSON.parse(JSON.stringify(E().chemin))).epreuves, { suivre: "2026-12-28" }); assert.deepEqual(relireChemin({ epreuves: { suivre: "hier", autre: "2026-12-28" } }).epreuves, {}); fin();
});

test("la cinquième leçon réussie dit le pas qui manque, avant de proposer le palier d’après", () => {
  poser(base("2026-12"), "epargne"); E().chemin = relireChemin({}); const L = LECONS.filter((l) => l.palier === "suivre"), d = L.at(-1); savoir("suivre"); for (const k of ["justes", "lues"]) delete E().chemin[k][d.id]; faire("lecon", { v: d.id }); faire("lecon-dire", { v: String(d.q[2]) }); assert.match(feuilleVue(), /Il te reste un pas pour franchir « Suivre tes placements ».*trouve le gain.*Passer l’épreuve/); fin();
});

test("une seule échelle : le niveau et le palier en cours ; les badges ne changent pas de liste d’un parcours à l’autre", () => {
  poser(base("2026-12"), "epargne"); E().chemin = relireChemin({}); savoir("voir", "tenir"); assert.match(motRecompenses(), /^Niveau Débutant, palier \d sur 8/); assert.doesNotMatch(motRecompenses(), /Matelot|Gabier/); const noms = () => medailles().L.map((x) => x[1]); const a = noms(); E().parcours = "budget"; assert.deepEqual(noms(), a); assert.ok(a.includes("Explorateur")); assert.match(nu(recompenses()), /badge/); fin();
});

test("les trois clés et 1 500 € de côté : Mon mois propose le coffre, pas avant", async () => {
  const { cadeau } = await import("../app/js/calculs/niveaux.js"), J = "2026-12-20"; const pret = (v) => { poser(base("2026-12", { versements: [{ id: "v1", montant: v, inclus: true, date: "2026-12-12", nom: "Livret A" }], matelas: 0 }, 200000), "epargne"); E().abo = { ...E().abo, actif: false }; E().chemin = relireChemin({}); savoir("voir", "tenir", "mieux"); Object.assign(E().chemin, { vus: ["voir", "tenir", "mieux"], escales: Object.fromEntries(["bilan", "mes-chiffres", "scan", "baguette", "boussole", "revoir", "comparer", "impots", "arbre", "mes-abos"].map((x) => [x, J])), jours: Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, "0")}`, 1])) }); };
  pret(150000); assert.equal(cadeau(E()).libre, true, "les trois clés"); assert.match(nu(carteHaut(true)), /Tu as 1 500 € de côté.*Active-les le jour où tu veux.*Voir mon coffre/); pret(30000); assert.equal(carteHaut(true), ""); fin();
});

test("arriver par « Tout mon patrimoine » : la page demande d’abord où on en est", () => {
  riche(); E().chemin = relireChemin({}); assert.match(nu(porteApprendre()), /Tu en es où \?.*Expert J’ai déjà des placements/); faire("depart", { v: "expert" }); assert.match(nu(porteApprendre()), /Apprendre : niveau Expert, palier 7 sur 8/); assert.match(nu(apprendre()), /palier 7 sur 8/); fin();
});

// --- Hugo : le bilan, une charge qui s'arrête, un plan d'épargne ---
test("Bilan d’un mois pas encore rempli : la même fin que Mon mois, pas les charges sans les salaires", () => {
  poser(base("2026-11", { charges: [{ id: "k", nom: "Loyer", montant: 50000, compte: "cc", jour: 5, etat: "avenir" }], genere: Date.parse("2026-11-02T10:00"), matelas: 0, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 } }, 100000, "2026-11-02"), "epargne"); Et.maj((e) => { e.mois["2026-12"] = { ...moisVide("2026-12"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }] }; e.courant = "2026-12"; });
  const t = nu(bilanPage()); assert.match(t, /Fin novembre, il te serait resté/); assert.doesNotMatch(t, /Mes comptes, d’après/); const v = bilanPage().match(/data-k="grand" data-n="(\d+)"/)[1]; E().courant = "2026-11"; assert.equal(mois().match(/tres-gros" data-n="(\d+)"/)[1], v, "le même chiffre que Mon mois"); fin();
});

test("une charge résiliée : le dernier prélèvement se choisit, les mois d’après ne la comptent plus", async () => {
  const { moisSuivant, surDouze } = await import("../app/js/calculs/budget.js"); poser(base("2026-12", { charges: [{ id: "g", nom: "Salle de sport", icone: "dumbbell", montant: 3000, compte: "cc", jour: 5, etat: "inclus" }] }), "budget"); Et.maj((e) => { e.mois["2027-01"] = moisSuivant(e.mois["2026-12"], "2027-01"); e.mois["2027-02"] = moisSuivant(e.mois["2027-01"], "2027-02"); });
  const { ligneOuvrir } = await import("../app/js/ecrans/etapes.js"), ids = () => Object.keys(E().mois).sort().map((k) => E().mois[k].charges.length); ligneOuvrir("charges", "g"); assert.match(feuilleVue(), /Dernier prélèvement Pas de fin prévue décembre 2026/); faire("f-finit", {}, { value: "2027-01" }); faire("f-ok", {}, {}); assert.deepEqual(ids(), [1, 1, 0]); assert.equal(moisSuivant(E().mois["2027-01"], "2027-02").charges.length, 0); assert.equal(surDouze(E().mois["2026-12"].charges[0], "2026-12"), 6000);
  ligneOuvrir("charges", "g"); faire("f-finit", {}, { value: "" }); faire("f-ok", {}, {}); assert.deepEqual(ids(), [1, 1, 1], "sans fin, elle revient dans les mois préparés"); assert.equal(E().mois["2027-02"].charges[0].montant, 3000); fin();
});

test("plan d’épargne : réparti d’avance entre plusieurs livrets, à cocher chaque mois, jamais noté tout seul", async () => {
  poser(base("2026-12", { matelas: 20000, revenus: [{ id: "r1", nom: "Salaire", montant: 200000, compte: "cc", jour: 5, etat: "inclus" }] }, 200000), "epargne"); const tampon = (v) => ({ value: v, closest: () => ({ classList: { toggle() {} } }) });
  assert.match(nu(mois()), /Répartir d’avance entre plusieurs livrets/); faire("pc-ouvrir", {}); faire("pc-ajouter", { v: "Livret A" }); faire("pc-ajouter", { v: "Assurance vie" }); const ids = [...nav.feuilles.at(-1).vue().matchAll(/data-i="pc-nom" data-v="([^"]+)"/g)].map((x) => x[1]); faire("pc-montant", { v: ids[0] }, tampon("250")); faire("pc-montant", { v: ids[1] }, tampon("150")); assert.match(feuilleVue(), /En tout, par mois 400 €/); faire("pc-ok", {}, {});
  assert.equal(E().planCote.length, 2); assert.equal(Et.M().versements.length, 0, "rien n’est noté"); assert.match(nu(mois()), /Mon plan d’épargne 400 € en tout\./); faire("refaire", { v: ids[0] }); assert.deepEqual(Et.M().versements.map((v) => [v.nom, v.montant]), [["Livret A", 25000]]); assert.match(nu(mois()), /250 € déjà mis de côté sur 400 €/); faire("refaire", { v: ids[1] }); assert.match(nu(mois()), /Ton plan du mois est fait/); assert.deepEqual(Et.relire(JSON.parse(JSON.stringify(E()))).planCote, E().planCote, "gardé à la réouverture"); fin();
});

test("baguette : un compte commun déjà là ne fait plus demander un « Compte joint »", async () => {
  const { absents } = await import("../app/js/calculs/demande-ia.js"); trois(); const L = () => absents(E(), Et.M(), "epargne").find((x) => x.zone === "comptes")?.noms || []; assert.ok(!L().includes("Compte joint")); poser(base("2026-12"), "epargne"); assert.ok(L().includes("Compte joint")); fin();
});

// --- Claire : le patrimoine ---
const titreEx = (id, nom, q, achat, prix, plus = {}) => ({ id, classe: "action", nom, enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", quantite: q, prixAchat: achat, cout: q * achat, prix, valeur: q * prix, depuis: "2024-03-01", ...plus });

test("bouclier : la page dit ce qu’elle ne compte pas, avec le montant", async () => {
  const { pageBouclier } = await import("../app/js/ecrans/bouclier.js"); poser(base("2026-12"), "patrimoine"); Et.maj((e) => { e.actifs = [titreEx("a1", "Société Alpha", 10, 10000, 15000), { id: "av", classe: "fonds-euros", nom: "Contrat Exemple", enveloppe: "assurance-vie", plateforme: "Assureur Exemple", qui: "p1", valeur: 2200000, cout: 2100000, depuis: "2020-01-10" }, { id: "l1", classe: "livret-a", nom: "Livret A", qui: "p1", valeur: 500000 }]; });
  const t = nu(pageBouclier()); assert.match(t, /Pas comptés ici : « Contrat Exemple », 21 000 € mis/); assert.doesNotMatch(t, /« Livret A »/); fin();
});

test("contrat : le total versé déjà noté donne le prix de la seule ligne qui manque, et la date des lignes est reprise", async () => {
  const { resteDuContrat, contratPour, noterContrat } = await import("../app/js/calculs/effets.js"); poser(base("2026-12"), "patrimoine"); const av = (id, classe, nom, valeur, plus) => ({ id, classe, nom, enveloppe: "assurance-vie", plateforme: "Assureur Exemple", qui: "p1", valeur, ...plus });
  Et.maj((e) => { e.actifs = [av("fe", "fonds-euros", "Fonds euros Exemple", 310000, { depuis: "2019-05-02" }), av("uc", "unites-de-compte", "Fonds Exemple", 2000000, { cout: 1800000, depuis: "2021-02-01" })]; }); assert.equal(contratPour(E(), { actif: "fe" }).ligneLe, "2019-05-02"); assert.equal(resteDuContrat(E(), "fe"), null, "sans total versé, rien n’est deviné");
  Et.maj((e) => noterContrat(e, { actif: "fe", verse: 2100000 }, { jour: "2026-12-28" })); assert.equal(resteDuContrat(E(), "fe"), 300000);
  faire("prix-manquants"); assert.match(feuilleVue(), /Prendre 3 000 €.*total versé de ton contrat, moins/); faire("cp-reste", { v: "fe" }); assert.doesNotMatch(feuilleVue(), /Prendre 3 000 €/); faire("cp-couts-ok", {}, {}); assert.equal(E().actifs.find((a) => a.id === "fe").cout ?? E().actifs.find((a) => a.id === "fe").ops?.[0]?.montant, 300000);
  faire("completer", { v: "uc", q: "ouverture,verse" }); assert.match(nav.feuilles.at(-1).vue(), /value="2019-05-02"/); assert.match(feuilleVue(), /J’ai repris la plus ancienne date de tes lignes/); assert.equal(E().contrats[0].ouverture, undefined, "rien n’est écrit sans elle"); fin();
});

test("crypto au-dessus de 305 € : la valeur de ce jour-là est proposée, l’achat du même jour n’y est pas", async () => {
  const { valeurAvant } = await import("../app/js/calculs/fiscal-crypto.js"); poser(base("2026-12"), "patrimoine"); const c = (id, nom, ops, prix) => ({ id, classe: "bitcoin", nom, enveloppe: "wallet", plateforme: "Plateforme Exemple", qui: "p1", quantite: 0, prix, valeur: 0, ops, suivi: [["2026-12-10", prix]] });
  const { ajouterOp } = await import("../app/js/calculs/mouvements.js"); let a = { id: "b1", classe: "bitcoin", nom: "Crypto Alpha", qui: "p1", quantite: 10, prixAchat: 5000, cout: 50000, prix: 10000, valeur: 100000, depuis: "2025-01-05" }; for (const o of [{ id: "x1", t: "achat", d: "2026-12-20", q: 5, prix: 10000, montant: 50000 }, { id: "x2", t: "vente", d: "2026-12-20", q: 4, prix: 10000, montant: 40000, contre: "euros" }]) { const r = ajouterOp(a, o, { jour: "2026-12-20" }); assert.ok(r.ok, r.erreur); a = r.a; }
  Et.maj((e) => { e.actifs = [a]; }); assert.ok(c); const x = valeurAvant(E(), "b1", "x2"); assert.equal(x.valeur, 100000, "10 à 100 €, sans les 5 achetés le jour même"); assert.equal(x.jumeau, true); assert.equal(x.vieux, 0);
  faire("fc-globale", { v: "b1", d: "2026-12-20" }); assert.match(feuilleVue(), /Prendre 1 000 €.*Tu as aussi acheté ce jour-là/); faire("fc-g-prix", {}); assert.doesNotMatch(feuilleVue(), /Prendre 1 000 €/); fin();
});

test("vente d’une partie : le premier écran dit le nouveau prix de ce qui reste ; Mes impôts ne donne aucun montant avant la situation", async () => {
  const { resumeImpots } = await import("../app/js/ecrans/impots.js"); poser(base("2026-12", { revenus: [{ id: "r1", nom: "Salaire", montant: 300000, compte: "cc", jour: 5, etat: "inclus" }] }), "patrimoine"); Et.maj((e) => { e.actifs = [titreEx("a1", "Société Alpha", 10, 10000, 14200)]; }); assert.match(nu(resumeImpots()), /^À compléter : \d questions?, et je te donne ton impôt/);
  faire("mouvement", { v: "a1", t: "vente" }); const S = (v) => ({ value: v, dataset: {}, closest: () => ({ classList: { toggle() {} } }) }); const noms = [...nav.feuilles.at(-1).vue().matchAll(/data-i="(mv-[a-z]+)"/g)].map((x) => x[1]); assert.ok(noms.includes("mv-q") && noms.includes("mv-prix"), noms.join()); faire("mv-prix", {}, S("150")); faire("mv-q", {}, S("4")); assert.match(feuilleVue(), /Il te restera 6, comptées à 150 € au lieu de 142 €\./); fin();
});

test("plusieurs placements d’un coup : le type se devine, le prix d’une part se calcule, une ligne déjà là est signalée, une ligne inachevée ne passe pas", async () => {
  const { typeDe } = await import("../app/js/ecrans/grille.js"); assert.deepEqual([["Bitcoin", "crypto"], ["ETH", "crypto"], ["Jeton Alpha", "crypto"], ["ETF Exemple World", "cto"], ["Société Alpha", "pea"], ["Fonds euros Exemple", "assurance-vie"], ["Fonds Exemple", "per"]].map(([n, e]) => typeDe(n, e)), ["bitcoin", "ethereum", "altcoin", "etf", "action", "fonds-euros", "unites-de-compte"]);
  poser(base("2026-12"), "patrimoine"); Et.maj((e) => { e.actifs = [titreEx("a1", "Société Alpha", 10, 10000, 14200)]; }); const S = (v) => ({ value: v, dataset: {}, closest: () => ({ classList: { toggle() {} } }) }), F = () => nav.feuilles.at(-1).vue();
  faire("grille", { v: "bourse" }); assert.match(F(), /value="Courtier Exemple"/, "le compte d’avant est repris"); const [a, b, c] = [...F().matchAll(/data-i="gl-nom" data-v="([^"]+)"/g)].map((x) => x[1]);
  faire("gl-nom", { v: a }, S("ETF Exemple World")); faire("gl-q", { v: a }, S("12,5")); faire("gl-cout", { v: a }, S("1000")); faire("gl-vaut", { v: a }, S("1250")); faire("gl-nom", { v: b }, S("Société Alpha")); faire("gl-q", { v: b }, S("1")); faire("gl-vaut", { v: b }, S("142"));
  assert.match(feuilleVue(), /Tu as déjà « Société Alpha »/); assert.match(feuilleVue(), /2 placements 1 392 €/); faire("gl-nom", { v: c }, S("Société Bêta")); faire("gl-ok", {}, {}); assert.equal(E().actifs.length, 1, "Société Bêta n’a pas de montant"); faire("gl-oter", { v: c }); faire("gl-nom", { v: b }, S("Société Bêta")); assert.doesNotMatch(feuilleVue(), /Tu as déjà/); faire("gl-ok", {}, {});
  const N = E().actifs.slice(1); assert.deepEqual(N.map((x) => [x.classe, x.nom, x.enveloppe, x.quantite, x.prix, x.prixAchat, x.valeur]), [["etf", "ETF Exemple World", "cto", 12.5, 10000, 8000, null], ["action", "Société Bêta", "cto", 1, 14200, null, null]]); faire("bulle-annuler"); assert.equal(E().actifs.length, 1, "Annuler les retire toutes"); fin();
});
