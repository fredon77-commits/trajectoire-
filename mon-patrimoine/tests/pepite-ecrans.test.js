// Pépite ne cite que ce qui existe, et que la personne a : chaque page qu'elle ouvre, chaque bouton qu'elle nomme, dans les trois parcours. Et jamais un code de l'appli dans une phrase.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { monde, propres, E, M } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
const { ECRANS, ACTIONS } = await import("../app/js/pepite/actions.js"), { ABSENTS, absent, retire } = await import("../app/js/pepite/retires.js"), { aUnCode } = await import("../app/js/pepite/garde.js"), C = await import("../app/js/services/cerveau.js");
const { CONFIG } = await import("../app/js/config.js"), Mois = await import("../app/js/ecrans/mois.js"), Plus = await import("../app/js/ecrans/plus.js"), Patri = await import("../app/js/ecrans/patrimoine.js"), Simuler = await import("../app/js/ecrans/simuler.js"), { nav } = await import("../app/js/ui.js");
const NIVEAU = { budget: 0, epargne: 1, patrimoine: 2 }, PARCOURS = Object.keys(NIVEAU), lire = (f) => fs.readFileSync(new URL(`../app/js/${f}`, import.meta.url), "utf8"), DOSSIERS = ["", "ecrans/", "services/"], fichiers = (d) => fs.readdirSync(new URL(`../app/js/${d}`, import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => d + f);
const SOURCES = DOSSIERS.flatMap(fichiers).map(lire).join("\n"), pages = `${/const PAGES = \{[\s\S]*?\n\};/.exec(lire("main.js"))[0]}\n${lire("ecrans/pages-plus.js")}`;
const unePage = (v) => { const x = new RegExp(`(?:^|[\\s{,])"?${v}"?: \\{ vue: [^}]*`, "m").exec(pages); return x && { niveau: +(/niveau: (\d)/.exec(x[0])?.[1] || 0) }; };

test("chaque page qu'elle sait ouvrir existe, et s'ouvre dans les parcours où elle la propose", () => {
  for (const [cle, [nom, [geste, p], niveau = 0]] of Object.entries(ECRANS)) {
    assert.ok(nom, cle); assert.match(SOURCES, new RegExp(`(?:^|[\\s{,(])"?${geste}"?:\\s*(?:async )?(?:\\(|[a-z]\\w* =>|[a-zA-Z.]+[,\\s}])`, "m"), `le geste ${geste} (${cle})`);
    if (geste !== "aller") continue; const v = unePage(p.v); assert.ok(v, `la page ${p.v} (${cle})`); assert.ok(v.niveau <= niveau, `${cle} : la page demande le niveau ${v.niveau}`);
  }
});
test("hors de son parcours, une page n'est pas ouverte : elle le dit", () => {
  for (const parcours of PARCOURS) { monde("riche", parcours); for (const [cle, [, , niveau = 0]] of Object.entries(ECRANS)) { const r = ACTIONS.aller.preparer({ ecran: cle }, E()); assert.equal(!!r.ok, niveau <= NIVEAU[parcours] && (cle !== "salon" || CONFIG.communaute), `${parcours}, ${cle}`); } }
});

// Un bouton nommé dans une réponse, et la page où il doit se voir.
const plus = () => { nav.page = "plus"; nav.p = {}; return Plus.plus(); }, mois = () => { nav.page = "mois"; nav.p = {}; return Mois.mois(); }, patrimoine = () => { nav.page = "patrimoine"; nav.p = {}; return Patri.patrimoine(); }, simuler = () => { nav.page = "simuler"; nav.p = {}; return Simuler.simuler(); };
const BOUTONS = [["Exporter en tableau", plus, PARCOURS], ["Sauvegarder mes données", plus, PARCOURS], ["Mes données", plus, PARCOURS], ["Changer de parcours", plus, PARCOURS], ["Noter une dépense", mois, PARCOURS], ["Mettre à jour mes soldes", mois, PARCOURS], ["Compte par compte", mois, PARCOURS], ["Mes versements du mois", patrimoine, ["patrimoine"]], ["Atteindre un objectif", simuler, ["patrimoine"]]];
test("chaque bouton qu'elle nomme se voit sur la page dite", () => {
  for (const [nom, page, P] of BOUTONS) for (const parcours of P) { monde(page === patrimoine ? "riche" : "couple", parcours); if (!M().genere) M().genere = Date.now(); assert.ok(propres(page()).includes(nom), `« ${nom} », parcours ${parcours}`); }
});

const VUS = ["pat-bouclier", "mes-frais", "ma-repartition", "comparateur", "Mes projets", "Mes frais", "Effet des prix", "Vivre de mon capital", "Météo du patrimoine", "Rééquilibrer"];
test("aucun écran retiré n'est encore nommé dans son code", () => {
  for (const f of [...fichiers("pepite/"), "services/cerveau.js", "services/caractere.js", "services/conseil.js"]) { const t = lire(f).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, ""); for (const x of VUS) if (!(f === "pepite/retires.js" && x === "comparateur")) assert.ok(!(x === "comparateur" ? /\["?comparateur|v: "comparateur/ : new RegExp(x)).test(t), `${f} : ${x}`); }
});

test("aucune réponse ne laisse passer un code de l'appli", async () => {
  for (const x of ["xm0x", "salaire xm1x", "xq2x de pain", "xj0x"]) assert.ok(aUnCode(x), x); for (const x of ["Loyer 620 €", "Max 12 €", "le 3 mai", "Xbox 60 €", "taxi 12 €"]) assert.ok(!aUnCode(x), x);
  for (const parcours of PARCOURS) for (const q of ["loyer 600 box 25 le 12 et 3 pains à 1,20", "madame Dupont 40 euros mardi, monsieur Li 35 jeudi, et 12 de produits", "j'ai 45 blabli le 3 et 12 truc machin", "mets 20 sur 30 le 40", "xm0x", "salaire 1200 le 28 non le 29, caf 180 le 5 et 0,5 bitcoin", "deux fois 8 euros de commission le 12 puis 3 le 14"]) { monde("simple", parcours); C.oublier(); const f = fil(), r = await f.parle(q); if (q !== "xm0x") assert.doesNotMatch(r, /\bx[a-z]\d+x\b/, `${parcours}, ${q} : ${r}`); assert.doesNotMatch(r, /undefined|NaN|\[object|null/, `${parcours}, ${q} : ${r}`); }
});

test("ce que l'appli ne fait pas : une phrase simple, sans page ni montant, et vraie dans son parcours", () => {
  for (const cle of Object.keys(ABSENTS)) for (const parcours of PARCOURS) { const t = absent(cle, parcours); assert.ok(t.length > 20 && /\.$/.test(t), `${cle}, ${parcours} : ${t}`); assert.doesNotMatch(t, /—|·|'|parcours/, cle); if (parcours !== "patrimoine") assert.doesNotMatch(t, /Je peux te/, `${cle}, ${parcours}`); monde("simple", parcours); assert.equal(ACTIONS.impossible.preparer({ quoi: cle }, E()).phrase, t); }
  for (const q of ["c'est quoi l'inflation ?", "c'est quoi le bouclier tarifaire ?", "c'est quoi le rééquilibrage ?", "la météo", "vivre de peu", "mes frais de notaire", "un comparateur d'assurances", "ma voix a mué", "parle-moi du livret A", "mets un objectif de 900 euros pour juin"]) assert.equal(retire(q), null, q);
});
