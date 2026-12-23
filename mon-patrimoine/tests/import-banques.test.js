// Relevés fictifs de banques du monde : ce que l'appli lit doit être juste, ou signalé, jamais faux en silence.
// Les fichiers et leur résultat attendu : tests/releves/ (SOURCES.md dit d'où vient chaque forme). Détail : node tests/releves/banc.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { lireReleve, lireAvecColonnes } from "../app/js/calculs/import.js";
import { classer } from "../app/js/calculs/classement.js";
import * as classes from "../app/js/contenu/classes.js";
import { attendu, essayer, essayerAvecAide, compte, mesurerRangement } from "./releves/banc.mjs";
import { ICI } from "./releves/registre.mjs";

const R = [], piege = (k) => attendu[k].forme === "piège";
for (const k of Object.keys(attendu)) test(`relevé ${k}`, async () => {
  const r = await essayer(k, { lireReleve, lireAvecColonnes }); R.push(r);
  assert.ok(!["faux", "plante", "muet"].includes(r.cas), `${r.cas} : ${r.detail || r.erreur}`);
  if (piege(k)) assert.ok(r.bien, `attendu « ${attendu[k].mode} », obtenu « ${r.cas} » : ${r.detail || r.erreur || ""}`);
  if (attendu[k].maxMs) assert.ok(r.ms < attendu[k].maxMs * 3, `${r.ms} ms pour ${attendu[k].maxMs} promis`); // marge pour une machine chargée
  assert.equal({}.pollue, undefined, "le fichier a modifié les objets de l'appli");
});

test("banc : couverture, part lue seule, aucun faux silencieux", (t) => {
  const B = R.filter((r) => !piege(r.chemin)), P = R.filter((r) => piege(r.chemin)), pays = new Set(B.map((r) => attendu[r.chemin].pays)), c = compte(B, (r) => r.cas);
  t.diagnostic(`banques : ${B.length} fichiers, ${pays.size} pays, ${JSON.stringify(c)}`); t.diagnostic(`pièges : ${P.length}, ${JSON.stringify(compte(P, (r) => r.cas))}`);
  for (const r of B.filter((r) => !r.bien)) t.diagnostic(`${r.chemin} : ${r.cas}, ${r.detail || r.erreur}`);
  assert.ok(B.length >= 80 && pays.size >= 25 && P.length >= 25);
  assert.deepEqual(R.filter((r) => r.cas === "faux").map((r) => `${r.chemin} : ${r.detail}`), []);
  assert.ok(c.seul >= PLANCHER, `${c.seul} relevés lus seuls, il en faut ${PLANCHER}`);
});
const PLANCHER = 130; // 133 mesurés le 23 décembre 2026 : à relever quand le lecteur progresse, jamais à baisser

test("banc : la personne montre les colonnes, le relevé devient juste", async (t) => {
  const L = Object.keys(attendu).filter((k) => attendu[k].colonnes && attendu[k].mode === "lu"), A = []; for (const k of L) A.push(await essayerAvecAide(k, { lireReleve, lireAvecColonnes }));
  const c = compte(A, (r) => r.cas); t.diagnostic(`${A.length} fichiers, ${JSON.stringify(c)}`); for (const r of A.filter((r) => r.cas !== "aide")) t.diagnostic(`${r.chemin} : ${r.cas}, ${r.detail}`);
  assert.deepEqual(A.filter((r) => ["faux", "plante"].includes(r.cas)).map((r) => `${r.chemin} : ${r.detail}`), []);
  assert.ok(c.aide / A.length >= 0.9);
});

test("banc : le dossier d'essai reste léger", () => {
  const poids = (d) => readdirSync(d, { withFileTypes: true }).reduce((t, x) => t + (x.isDirectory() ? poids(join(d, x.name)) : statSync(join(d, x.name)).size), 0);
  assert.ok(poids(ICI) < 2e6);
});

test("banc : rangement de libellés du monde entier", (t) => {
  const Q = mesurerRangement(classer, classes), c = compte(Q, (q) => q.cas), mal = Q.filter((q) => q.cas === "mal");
  t.diagnostic(`${Q.length} libellés, ${JSON.stringify(c)}`); for (const q of mal) t.diagnostic(`${q.libelle} : attendu ${q.famille}, rangé ${q.genre} / ${q.poste}`);
  assert.ok(Q.length >= 400);
  assert.ok(c.bien / Q.length >= 0.85, "au moins 85 % bien rangés");
  assert.ok(mal.length / Q.length <= 0.03, "au plus 3 % rangés à tort avec assurance");
});
