// Les nouvelles données du patrimoine, à l'écran : portes, tableau, export, « Ce que ton argent paie déjà », logement une fois son crédit retiré.
import test from "node:test";
import assert from "node:assert/strict";
import "./date-figee.mjs";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
import { monde, E, M } from "./pepite-aide.js";
import { faire, nav } from "../app/js/ui.js";
import { lignesExport, texteCsv, relireExport } from "../app/js/calculs/tableau-export.js";
import { mesRevenus as rapporte } from "../app/js/ecrans/rapporte.js";
import { actif } from "../app/js/ecrans/actif.js";
import { totalMois, versesDca, portesTotal } from "../app/js/ecrans/total.js";

const JOUR = "2026-12-28", texte = (s) => s.replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), nombre = (s) => (s.match(/data-n="(-?\d+)"/g) || []).map((x) => +x.slice(8, -1));
const fini = (cle, charges) => ({ cle, comptes: [{ id: "c1", personne: "p1", nom: "Banque A", solde: 100000, soldeLe: `${cle}-01` }], charges, depenses: [{ id: `d${cle}`, nom: "Courses", icone: "shopping-cart", budget: 30000, ops: [{ id: `o${cle}`, montant: 30000, date: `${cle}-10`, note: "" }] }], revenus: [{ id: `r${cle}`, nom: "Salaire", montant: 200000, compte: "c1", etat: "passe", jour: 2 }], versements: [], virementsFaits: [], matelas: 0, etapes: {}, genere: `${cle}-02`, plan: null, dort: [] });
const LOYER = { id: "h1", nom: "Loyer", montant: 80000, jour: 5, compte: "c1" }, BOX = { id: "h2", nom: "Box internet", montant: 3000, jour: 8, compte: "c1" }, ASSUR = { id: "h3", nom: "Assurance auto", montant: 4500, jour: 9, compte: "c1" };
const loue = (ops) => ({ id: "im", classe: "locatif", nom: "Studio Exemple", valeur: 9000000, maj: JOUR, qui: "p1", loyer: 40000, ops });
const fin = () => { nav.feuilles = []; nav.pile = []; };

test("« Ce que ton argent paie déjà » : douze mois notés, face aux charges d'un mois normal", async () => {
  await monde("simple", "patrimoine"); const e = E(); e.personnes = [{ ...e.personnes[0], id: "p1" }]; for (const c of ["2026-08", "2026-09", "2026-10", "2026-11"]) e.mois[c] = fini(c, [LOYER, BOX, ASSUR]);
  e.mois["2026-12"] = { ...fini("2026-12", [LOYER, BOX, ASSUR]), depenses: [] };
  e.actifs = [loue([{ id: "x1", t: "revenu", d: "2026-10-05", montant: 30000 }, { id: "x2", t: "revenu", d: "2026-12-05", montant: 30000 }, { id: "vieux", t: "revenu", d: "2025-11-05", montant: 9900000 }])];
  let t = texte(rapporte()); assert.match(t, /Ce que ton argent paie déjà 50 € par mois, en moyenne sur 12 mois/); assert.match(t, /Il couvre 5 € sur 100 € de tes charges , avant impôt|Il couvre 5 € sur 100 € de tes charges, avant impôt/);
  assert.match(t, /C’est de quoi payer « Assurance auto », 45 € par mois/); assert.match(t, /peut perdre de la valeur/);
  e.actifs = [loue([])]; assert.doesNotMatch(texte(rapporte()), /paie déjà/, "rien de noté : rien à dire"); fin();
});

test("sans mois finis, pas de part des charges inventée", async () => {
  await monde("simple", "patrimoine"); const e = E(); for (const c of Object.keys(e.mois)) if (c < "2026-12") delete e.mois[c];
  e.actifs = [loue([{ id: "x2", t: "revenu", d: "2026-12-05", montant: 60000 }])]; assert.doesNotMatch(texte(rapporte()), /paie déjà/); fin();
});

test("un logement et son crédit : ce qui reste une fois le crédit retiré", async () => {
  await monde("simple", "patrimoine"); const e = E(), qui = e.personnes[0].id;
  e.actifs = [{ ...loue([]), qui }, { id: "cr", classe: "credit-immo", nom: "Prêt studio", valeur: 6000000, maj: JOUR, qui }]; nav.page = "actif"; nav.p = { v: "im" };
  const t = texte(actif()); assert.match(t, /Une fois ton crédit retiré 30 000 € 90 000 € moins 60 000 € de « Prêt studio »/); fin();
});

test("le tableau exporté garde les fins de mois, et se relit sans rien ajouter", async () => {
  await monde("simple", "patrimoine"); const e = E(), qui = e.personnes[0].id;
  e.actifs = [{ id: "l1", classe: "livret-a", nom: "Livret Exemple", valeur: 200000, maj: JOUR, qui }]; e.histo = [{ d: "2026-10-31", net: 150000, brut: 150000, comptes: 0 }, { d: "2026-11-30", net: 180000, brut: 180000, comptes: 0 }];
  const L = lignesExport({ ...e, parcours: "patrimoine" }, { jour: JOUR }), i = L.findIndex((l) => l[0] === "Mon total, mois par mois"); assert.ok(i > 0); assert.deepEqual(L[i + 1].slice(0, 3), ["Mois", "Photo du", "Total"]); assert.deepEqual(L[i + 2].slice(0, 4), ["2026-12", "28/12/2026", ...L[i + 2].slice(2, 4)]); assert.deepEqual(L[i + 4].slice(0, 4), ["2026-10", "31/10/2026", "1500,00", ""]);
  assert.equal(L[i + 3][3], "300,00"); const r = relireExport(new TextEncoder().encode(texteCsv(L))); assert.equal(r.lignes.length, 1); assert.equal(r.lignes[0].valeur, 200000);
  assert.ok(!lignesExport({ ...e, parcours: "budget" }, { jour: JOUR }).some((l) => /total/i.test(l[0] || ""))); fin();
});

test("la page « Mon total, mois par mois » et la feuille « D'où ça vient ? »", async () => {
  await monde("simple", "patrimoine"); const e = E(), qui = e.personnes[0].id;
  e.actifs = [{ id: "l1", classe: "livret-a", nom: "Livret Exemple", valeur: 200000, maj: JOUR, qui, suivi: [["2026-11-30", 180000]] }]; e.histo = [{ d: "2026-10-31", net: 150000, brut: 150000, comptes: 0 }, { d: "2026-11-30", net: 180000, brut: 180000, comptes: 0 }];
  assert.match(texte(portesTotal({ g: 50000 })), /D’où ça vient \?.*Mois par mois/); const t = texte(totalMois()); assert.match(t, /Mon total, mois par mois/); assert.match(t, /Tes fins de mois/); assert.match(t, /oct/i); assert.ok(nombre(totalMois()).length || /€/.test(t));
  faire("tt-bouge", {}); const f = nav.feuilles.at(-1)?.vue(); assert.ok(f); assert.match(texte(f), /D’où ça vient/); fin();
});

test("« Tes versements, mois par mois » : après deux mois de DCA validés", async () => {
  await monde("riche", "patrimoine"); const e = E(), plan = (v) => ({ montant: v, valide: true, lignes: [{ id: "k1", nom: "Fonds Alpha", montant: v, fait: true }] });
  for (const [c, v] of [["2026-10", 20000], ["2026-11", 25000]]) { e.mois[c] = { ...fini(c, [LOYER]), plan: plan(v) }; } const t = texte(versesDca()); assert.match(t, /Tes versements, mois par mois/); assert.match(t, /En moyenne 225 € par mois fini/); fin();
});
