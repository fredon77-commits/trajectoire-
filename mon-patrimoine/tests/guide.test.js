// Pépite sans IA connectée : chaque question, chaque réponse à toucher, dans chaque parcours, mène quelque part de vrai. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { E, M, monde, propres, sansIA } from "./pepite-aide.js";

const { noeud, NOEUDS, sansInvite } = await import("../app/js/pepite/guide.js"), { FAQ, visible } = await import("../app/js/contenu/faq.js"), { notion } = await import("../app/js/services/assistant.js"), { calculer, guide, placer } = await import("../app/js/ecrans/guide.js"), IA = await import("../app/js/services/ia.js");
sansIA(); globalThis.requestAnimationFrame ??= () => 0; await import("../app/js/ecrans/chat.js");
const { existe } = await import("../app/js/icones.js");
const dossier = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? dossier(`${d}/${f.name}`) : f.name.endsWith(".js") ? [fs.readFileSync(`${d}/${f.name}`, "utf8")] : []));
const TOUT = dossier(new URL("../app/js", import.meta.url).pathname).join("\n"), connue = (a) => new RegExp(`(?:"${a}"|(?<![\\w-])${a}): ?(?:async )?\\(`).test(TOUT);
const X = (p, permis = true) => ({ E: E(), m: M(), p, permis, faqs: FAQ.filter((f) => visible(f, p)) });
const MONDES = [["vide", "budget"], ["vide", "epargne"], ["vide", "patrimoine"], ["simple", "budget"], ["simple", "epargne"], ["simple", "patrimoine"], ["couple", "budget"], ["couple", "epargne"], ["riche", "patrimoine"]];
const PERDUE = /dis-moi|redis|écris-moi|je n’ai pas (?:bien )?compris|pas sûre? d’avoir|je ne (?:sais|trouve) pas|pas encore de quoi|\bundefined\b|\bnan\b|\bnull\b/i;
/** Tous les nœuds qu'on peut atteindre, avec le chemin pour y venir. */
function parcourir(x, racines) {
  const vus = new Map(racines.map((r) => [r, r])), file = [...racines]; while (file.length) { const id = file.shift(); for (const c of noeud(id, x).choix) if (c.vers && !vus.has(c.vers)) { vus.set(c.vers, `${vus.get(id)} > ${c.t}`); file.push(c.vers); } } return vus;
}
for (const [quoi, p] of MONDES) test(`guide, monde ${quoi}, parcours ${p} : tout répond`, async () => {
  monde(quoi, p); const x = X(p), etapes = ["comptes", "charges", "depenses", "revenus", ...(p === "budget" ? [] : ["matelas"])], vus = parcourir(x, ["accueil", ...etapes.map((e) => `etape:${e}`), ...x.E.actifs.map((a) => `actif:${a.id}`)]), dits = new Set(), avant = JSON.stringify({ ...E(), vus: null });
  const F = new Set(), voir = (ok, quoi) => { if (!ok) F.add(quoi); };
  voir(vus.size >= 12, `${vus.size} questions seulement`);
  for (const [id, chemin] of vus) {
    const n = noeud(id, x); voir(n.texte?.length > 5, chemin); voir(n.choix.length >= 1, `${chemin} : aucun choix`); voir(n.choix.length <= 13, `${chemin} : ${n.choix.length} choix`); voir(new Set(n.choix.map((c) => c.t)).size === n.choix.length, `${chemin} : un choix en double`);
    for (const c of n.choix) {
      const ou = `${chemin} > ${c.t}`; voir(c.t && !/undefined|null/.test(c.t + (c.s || "")), ou); voir(["vers", "fiche", "dit", "va"].filter((k) => c[k]).length === 1, `${ou} : une seule cible`);
      if (c.i) voir(existe(c.i), `${ou} : icône ${c.i}`);
      if (p === "budget") voir(!/épargn|placement|livret|bourse d|\bPEA\b|crypto|invest|matelas/i.test(`${c.t} ${c.s || ""}`.replace(/bourse (?:du )?crous/gi, "")), `${ou} : hors du parcours budget`);
      if (c.fiche) { const f = notion(c.fiche), t = sansInvite(f?.texte); voir(t.length > 40, `${ou} : fiche vide`); voir(!/\bdis-moi\b|écris-moi/i.test(t), `${ou} : ${t}`); for (const s of f.suites || []) voir(notion(s.id)?.texte, `${ou} > ${s.q}`); }
      if (c.va) voir(connue(c.va[0]), `${ou} : le geste « ${c.va[0]} » n’existe pas`);
      if (c.dit) dits.add(c.dit);
    }
  }
  for (const q of dits) { const r = await calculer(q); voir(r?.texte?.length > 8, `« ${q} » sans réponse`); voir(!PERDUE.test(propres(r.texte)), `« ${q} » : ${r.texte}`); }
  assert.deepEqual([...F], []);
  assert.equal(JSON.stringify({ ...E(), vus: null }), avant, "le guide n'écrit rien");
});
test("chaque nœud existe pour de vrai, un inconnu ramène à l'accueil", () => {
  monde("riche"); const x = X("patrimoine"), vus = [...MONDES.flatMap(([q, p]) => { monde(q, p); return [...parcourir(X(p), ["accueil", "etape:charges", "actif:a1"]).keys()]; })].map((v) => v.split(":")[0]);
  for (const n of NOEUDS) assert.ok(vus.includes(n), `« ${n} » n'est atteint par personne`); monde("riche"); assert.equal(noeud("nimporte", x).texte, noeud("accueil", x).texte); assert.equal(noeud("constructor", x).texte, noeud("accueil", x).texte);
});
test("sans IA connectée : ni champ, ni micro, les deux grandes portes, et de l'aide humaine", () => {
  monde("simple", "budget"); IA.brancher(null); placer(); const h = guide();
  assert.ok(!/<textarea|<input|chat-saisie|pep-dicter/.test(h)); assert.match(h, /Poser une question à mon IA/); assert.match(h, /Tout remplir avec mon IA/); assert.match(h, /data-a="parler"/); assert.ok(!/\bIA, sur\b/.test(h));
  monde("vide", "budget"); placer("etape:charges"); assert.match(guide(), /On remplit tes charges fixes/); placer();
});
test("les montants se cachent aussi ici", async () => {
  monde("simple", "budget"); E().reglages.discret = true; placer(); assert.ok(!/\d\s*€/.test(guide().replace(/•••\u00a0€/g, ""))); E().reglages.discret = false;
});
