// Un commentaire au bout d'une ligne ne doit jamais avaler du code : c'est arrivé deux fois, et rien ne le disait.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
const fichiers = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? (f === "lib" ? [] : fichiers(p)) : p.endsWith(".js") ? [p] : []; });
/** La partie commentaire d'une ligne, chaînes et expressions régulières mises de côté au mieux. */
const commentaire = (l) => { const s = l.replace(/\\./g, "__").replace(/"[^"]*"|'[^']*'|`[^`]*`/g, (x) => "_".repeat(x.length)), m = /(?:^|[\s;,{})])\/\/ (.*)$/.exec(s); return m && m.index > 0 && s.slice(0, m.index).trim() ? m[1] : ""; };
const CODE = /(?:^|[\s;])(?:if \([^)]*\)+ ?(?:return\b|\{|[\w.]+ ?=)|(?:const|let) [\w{[$][^=]* = |return [\w(!]+[^ ]*;|for \((?:const|let) )/;

test("aucun commentaire n’avale du code sur sa ligne", () => {
  assert.ok(CODE.test(commentaire("  const a = 1; // le total sans lui if (!m.genere || !x) return 0;"))); assert.ok(CODE.test(commentaire("x(); // déjà passé const cite = f(a);"))); assert.equal(commentaire('const u = "https://exemple.fr"; f(u);'), "");
  const L = fichiers("app/js").flatMap((f) => readFileSync(f, "utf8").split("\n").map((l, i) => [f, i + 1, commentaire(l)])).filter(([, , c]) => CODE.test(c)); assert.deepEqual(L.map(([f, i, c]) => `${f}:${i} ${c.slice(0, 80)}`), []);
});
