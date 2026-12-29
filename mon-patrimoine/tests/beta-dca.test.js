// La copie du DCA d'une autre page, pour le propriétaire de la page d'essai (outils/beta/dca-page.js). Portefeuilles, supports et sommes sont inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, CLE, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { nav, faire, taire } = await import("../app/js/ui.js"), { lireDca, copier, recopier, tenter, etatDca: S } = await import("../outils/beta/dca-page.js"), { nomPf } = await import("../app/js/calculs/mouvements.js"), { lieux } = await import("../app/js/calculs/lieux-dca.js"), { dernierDca } = await import("../app/js/calculs/dca.js"), { versions } = await import("../app/js/services/versions.js"), { cocherLigne } = await import("../app/js/calculs/patrimoine.js"), { bilanDe, relire } = await import("../app/js/etat.js"), { sources } = await import("../app/js/services/cours.js");
taire?.(true); const AV = "2026-11", copie = (x) => JSON.parse(JSON.stringify(x)), M2 = (a, b) => ({ ...(a === null ? {} : { [AV]: a }), ...(b === null ? {} : { [CLE]: b }) });
const doc = (x = {}) => ({ le: "v1", mois: [CLE, AV], pf: [
  { nom: "Contrat bleu", enveloppe: "assurance-vie", chez: "Contrat Exemple", qui: "Alix", lignes: [{ i: "un", nom: "Fonds Un", montants: M2(2000, 2500), verse: [AV] }, { i: "deux", nom: "Fonds Deux", montants: M2(1000, 0), verse: [AV] }] },
  { nom: "Titres d’Alix", enveloppe: "cto", chez: "Courtier Exemple", qui: "Alix", lignes: [{ i: "alpha", nom: "Alpha court", vers: "a1", montants: M2(500, 1600), verse: [AV, CLE] }, { i: "vendu", nom: "Fonds vendu", montants: M2(300, null), verse: [AV] }] },
  { nom: "Titres de Noa", enveloppe: "cto", chez: "Courtier Exemple", qui: "Noa", lignes: [{ i: "noa", nom: "Fonds Noa", vers: "inconnu", montants: M2(null, 700), verse: [] }] }], noms: [{ enveloppe: "pea", chez: "Courtier Exemple", qui: "Noa", nom: "PEA de Noa" }], ...x });
function depart() {
  monde("couple", "patrimoine"); const e = E(); e.personnes[0].nom = "Alix"; e.personnes[1].nom = "Noa"; e.actifs = [{ id: "a1", nom: "Alpha Monde Acc", classe: "etf", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 10, prix: 1000 }]; delete e.nomsPf; delete e.vus.dcaCopie; const m = M(); m.versements = [];
  m.plan = { montant: 7000, valide: false, ecrit: true, pas: 2, rythme: "mois", lignes: [{ id: "vieux", nom: "Contrat bleu, tout", enveloppe: "assurance-vie", plateforme: "Contrat Exemple", montant: 7000, fait: false, actif: null }] }; cocherLigne(e, m, m.plan.lignes[0], { id: nid });
  e.mois[AV] = { ...copie(m), cle: AV, plan: null, versements: [], clos: true }; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {}; S.D = null; S.partage = false; return e;
}
const nid = () => `n${++nid.n}`; nid.n = 0;
const vue = (e) => lieux(e.mois[CLE].plan, e.actifs, e.personnes[0].id).filter((g) => g.lignes.length || g.garde.length).map((g) => [nomPf(e, g.cle), [...g.lignes, ...g.garde].map((l) => [l.nom, l.montant, !!l.fait])]);

test("ce qui vient de la base est relu ligne par ligne", () => {
  for (const x of [null, {}, { mois: ["x"], pf: [] }, { mois: [CLE], pf: "x" }]) assert.equal(lireDca(x), null); const D = lireDca(doc({ pf: [{ nom: "P", enveloppe: "cto", chez: "C", qui: "Alix", lignes: [{ i: "a", nom: "A", montants: { [CLE]: 12.5, [AV]: 100, "2020-01": 5 }, verse: ["2020-01", AV] }, { i: "a", nom: "double", montants: {} }, { i: "é", nom: "x" }, { i: "b", nom: " " }, null] }, { nom: "Q", enveloppe: "constructor", lignes: [{ i: "c", nom: "C" }] }], noms: "x" }));
  assert.deepEqual(D.mois, [AV, CLE]); assert.equal(D.pf.length, 1); assert.deepEqual(D.pf[0].lignes.map((l) => [l.i, l.montants, [...l.verse]]), [["a", { [AV]: 100 }, [AV]]]); assert.deepEqual(D.noms, []);
});
test("la copie est exacte : portefeuilles, supports, montants, cases cochées, et le mois d’avant", () => {
  const e = depart(), m = e.mois[CLE], solde = JSON.stringify(m.comptes), R = copier(e, lireDca(doc())); assert.deepEqual(R, { cle: CLE, total: 4800, pf: 3, supports: 4, faits: 1 });
  assert.deepEqual(vue(e).sort(), [["Contrat bleu", [["Fonds Un", 2500, false], ["Fonds Deux", 0, false]]], ["Titres de Noa", [["Fonds Noa", 700, false]]], ["Titres d’Alix", [["Alpha court", 1600, true]]]]); assert.equal(m.plan.montant, 4800); assert.equal(m.versements.reduce((t, v) => t + v.montant, 0), 1600); assert.equal(JSON.stringify(m.comptes), solde);
  assert.deepEqual(e.actifs.map((a) => [a.id, a.quantite]), [["a1", 10]], "la case cochée ne rajoute rien au patrimoine, et l’ancienne ligne part avec ce qu’elle avait créé");
  const d = dernierDca(e.mois, CLE, [...m.plan.lignes, ...(m.plan.garde || [])], e.actifs); assert.equal(d.cle, AV); assert.equal(d.total, 3800); assert.deepEqual(d.partis.map((x) => x.nom), ["Fonds vendu"]); assert.ok(e.nomsPf.some((x) => x.nom === "PEA de Noa"));
  const un = copie(e.mois), deux = (copier(e, lireDca(doc())), copie(e.mois)); assert.deepEqual(deux[CLE].plan, un[CLE].plan, "recopier deux fois donne la même chose"); assert.deepEqual(deux[AV].plan, un[AV].plan); assert.equal(deux[CLE].versements.length, 1); const lu = relire(copie(e)); assert.deepEqual(copie(lu.mois[CLE].plan), un[CLE].plan); assert.deepEqual(vue(lu), vue(e), "les noms aussi, après un rechargement");
});
test("un mois d’avant déjà rempli à la main n’est pas touché", () => {
  const e = depart(); e.mois[AV].plan = { montant: 100, valide: true, ecrit: true, lignes: [{ id: "z", nom: "À la main", enveloppe: "cto", plateforme: "", montant: 100, fait: true }] }; copier(e, lireDca(doc())); assert.equal(e.mois[AV].plan.lignes[0].nom, "À la main"); delete e.mois[CLE]; assert.equal(copier(e, lireDca(doc())), null);
});
test("une seule fois toute seule, à refaire dans « Actualiser », et la version d’avant est gardée", () => {
  depart(); assert.equal(tenter(), true, "rien à recopier"); S.D = lireDca(doc()); const ligne = sources.find((x) => x.id === "dca"); assert.match(ligne.detail(), /Prêt à recopier/); globalThis.document ??= {}; document.visibilityState = "visible"; nav.page = "importer"; assert.equal(tenter(), false, "on n’interrompt pas un import"); nav.page = "dca"; S.partage = true; assert.equal(tenter(), false, "les autres appareils d’abord"); S.partage = false;
  assert.equal(tenter(), true); assert.equal(E().vus.dcaCopie, "v1"); assert.equal(M().plan.montant, 4800); assert.ok(versions().some((v) => /DCA recopié/.test(v.quoi))); assert.match(ligne.detail(), /Recopié/); M().plan.lignes[0].montant = 9900; assert.equal(tenter(), true); assert.equal(M().plan.lignes[0].montant, 9900, "ses changements d’après restent"); faire("dca-recopier"); assert.equal(M().plan.lignes[0].montant, 2500);
  E().parcours = "budget"; assert.equal(ligne.detail(), null); assert.equal(recopier(), null);
});
test("sa règle de virements suit la copie : comptes des charges, réserve, d’où part chaque placement, et ce qui était déjà viré", () => {
  const e = depart(), C = e.mois[CLE].comptes.map((c) => c.id); if (C.length < 3) e.mois[CLE].comptes.push({ id: "cx", personne: e.personnes[1].id, nom: "Compte en plus", solde: 0 }); const [a, b, c] = e.mois[CLE].comptes.map((x) => x.id), autres = e.mois[CLE].comptes.map((x) => x.id).filter((x) => ![a, b].includes(x));
  const V = { charges: [a, b], reserve: { [a]: 5000, [b]: 1.5, zz: 100 }, payeurs: { [a]: ["un"], parti: ["noa"] }, faits: { [AV]: [{ de: a, vers: c, montant: 12000 }, { de: a, vers: c, montant: -4 }, null], bof: [] } }, D = lireDca(doc({ virements: V })); assert.deepEqual(D.virements, { charges: [a, b], reserve: { [a]: 5000 }, payeurs: { [a]: ["un"], parti: ["noa"] }, faits: { [AV]: [{ de: a, vers: c, montant: 12000 }] } });
  const S0 = JSON.stringify(e.mois[AV].comptes), payes = JSON.stringify(e.mois[CLE].depenses.map((d) => [d.id, d.budget])); copier(e, D); assert.deepEqual(copie(e.virements), { charges: [a, b], reserve: { [a]: 5000 } }); assert.equal(e.mois[CLE].plan.lignes.find((l) => l.nom === "Fonds Un").compte, a); assert.equal(e.mois[CLE].plan.lignes.find((l) => l.nom === "Fonds Noa").compte, undefined);
  for (const d of e.mois[CLE].depenses) assert.ok((d.comptes?.length > 1 ? d.comptes : [d.compte]).every((x) => autres.includes(x) || ![a, b].includes(x)), d.nom); assert.equal(JSON.stringify(e.mois[CLE].depenses.map((d) => [d.id, d.budget])), payes); assert.equal(JSON.stringify(e.mois[AV].comptes), S0, "les virements du mois d’avant étaient déjà dans les soldes"); assert.equal(e.mois[AV].virementsGeles.ids.length, 1);
  const un = copie(e.mois); copier(e, D); assert.deepEqual(copie(e.mois[AV].virementsFaits), un[AV].virementsFaits, "recopier ne double pas les virements"); for (const faux of [null, {}, { charges: [] }, { charges: ["é"] }]) assert.equal(lireDca(doc({ virements: faux })).virements, null); const f = depart(); delete f.virements; copier(f, lireDca(doc({ virements: { charges: ["inconnu"] } }))); assert.equal(f.virements, undefined);
});
