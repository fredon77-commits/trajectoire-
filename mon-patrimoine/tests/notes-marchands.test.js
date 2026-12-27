// La note choisie pour un commerçant revient aux prochains imports, et un poste se déplie dans l'étape des dépenses. Données inventées.
import test from "node:test"; import assert from "node:assert/strict";
import { CLE, E, M, monde, propres } from "./pepite-aide.js";
import { classer, remplir, signer } from "../app/js/calculs/classement.js";
import { avecNotes, commercant, oublier, regles, retenirNote } from "../app/js/calculs/regles.js";
import { relire } from "../app/js/etat.js";
import * as U from "../app/js/ui.js"; import "../app/js/ecrans/mois.js"; import { etape } from "../app/js/ecrans/etapes.js";
const lire = (L, q = "n") => avecNotes(E(), classer(signer(L.map(([j, montant, libelle], i) => ({ id: `${q}${i}`, date: `${CLE}-${j}`, montant, libelle }))), { postes: M().depenses, charges: M().charges, revenus: [], comptes: M().comptes, appris: E().appris })), poser = (L, q) => { E().mois[CLE] = remplir(M(), { releves: [{ compte: "cc", ops: lire(L, q) }], aujourdhui: `${CLE}-28` }).mois; };
const ligne = (id) => M().depenses.flatMap((d) => d.ops || []).find((o) => o.id === id);

test("une note mise sur une ligne de relevé revient au prochain import", () => {
  monde("simple"); poser([["04", -1200, "CB ZORGLUB 04/12"]]); const o = ligne("n0"); assert.ok(o?.sig); assert.equal(retenirNote(E(), o, "Atelier du mercredi"), true); assert.equal(E().appris.notes[commercant(o).cle], "Atelier du mercredi");
  poser([["11", -1300, "CB ZORGLUB 11/12"], ["12", -900, "CB GRENIER BLEU 12/12"]], "s"); assert.equal(ligne("s0").note, "Atelier du mercredi"); assert.notEqual(ligne("s1").note, "Atelier du mercredi");
  const R = relire(JSON.parse(JSON.stringify(E()))); assert.equal(Object.values((R.etat ?? R).appris.notes)[0], "Atelier du mercredi", "gardée après rechargement");
  assert.equal(retenirNote(E(), o, "  "), false); assert.deepEqual(E().appris.notes, {}, "une note vidée est oubliée"); assert.equal(retenirNote(E(), { montant: 500, note: "x" }, "y"), false, "une dépense notée à la main n'a pas de commerçant");
});
test("oublier une règle ne perd pas les notes", () => { monde("simple"); poser([["04", -1200, "CB ZORGLUB 04/12"]]); const o = ligne("n0"); retenirNote(E(), o, "Atelier"); E().appris.marchands = { [commercant(o).cle]: { genre: "depense", nom: "Courses" } }; assert.equal(regles(E()).length, 1); oublier(E(), commercant(o).cle); assert.equal(Object.keys(E().appris.notes).length, 1); });
test("dans l'étape, un poste se déplie : ses lignes se touchent et se glissent", () => {
  monde("simple"); poser([["04", -1200, "CB CARREFOUR CITY"], ["05", -700, "CB CARREFOUR CITY"]]); const d = M().depenses.find((x) => (x.ops || []).some((o) => o.id === "n0")); U.nav.p = { v: "depenses" }; let t = propres(etape());
  assert.match(t, /data-a="poste-deplier"/); assert.doesNotMatch(t, /class="poste-detail"/); const ou = t.match(new RegExp(`data-a="poste-deplier" data-v="${d.id}" data-o="([^"]*)"`))[1]; U.faire("poste-deplier", { v: d.id, o: ou }); t = propres(etape());
  assert.match(t, /class="poste-detail"/); assert.match(t, /data-prise="n0"/); assert.match(t, /data-a="op-ouvrir" data-v="n0"/); assert.match(t, /Reste appuyé sur une dépense/); U.faire("poste-deplier", { v: d.id, o: ou }); assert.doesNotMatch(propres(etape()), /class="poste-detail"/);
});
