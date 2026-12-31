// « Mon bilan » : tout sur un écran, des parts qui s'additionnent, et trois choses à faire qui mènent quelque part (messages 147 et 148).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { monde, E, M, propres, CLE } from "./pepite-aide.js"; import { bilanDe, avoir, moisNom, moisReel, soldesDuJourDe } from "../app/js/etat.js"; import { trois, candidates, SOLDE_VIEUX } from "../app/js/calculs/priorites.js";
const { bilanPage, aFaire } = await import("../app/js/ecrans/bilan.js"); const js = (d) => fs.readdirSync(new URL(`../app/js/${d}`, import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(new URL(`../app/js/${d}${f}`, import.meta.url), "utf8")).join("\n"), CODE = js("") + js("ecrans/") + js("pepite/"), geste = (n) => new RegExp(`(?:^|[\\s{,])(?:"${n}"|${n.includes("-") ? "\0" : n}): (?:async )?\\(`, "m").test(CODE);
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), grand = (h) => Number(/data-k="grand" data-n="(-?\d+)"/.exec(h)?.[1]);
const cents = (t) => Math.round(Number(propres(t).replace(/[−–-]/, "-").replace(/[^\d,-]/g, "").replace(",", ".")) * 100), parts = (h) => [...propres(h).matchAll(/<button data-k="bl-[^>]*><span>[^<]*<\/span><b class="[^"]*">([^<]*)<\/b>/g)].map((x) => cents(x[1]));

test("les quatre montants du mois font la fin de mois affichée", () => {
  for (const q of ["simple", "couple"]) for (const p of ["budget", "epargne"]) { monde(q, p); const h = bilanPage(), L = parts(h); assert.ok(L.length >= 4, String(L)); assert.equal(L.reduce((a, b) => a + b, 0), bilanDe(M()).finApres, `${q} ${p} : ${L}`); assert.equal(grand(h), Math.abs(bilanDe(M()).finApres)); }
});
test("le premier montant est bien ce qu’il y a sur les comptes", () => { monde("couple", "budget"); const J = soldesDuJourDe(M()); assert.equal(parts(bilanPage())[0], M().comptes.reduce((t, c) => t + J[c.id], 0)); });
test("avec le patrimoine : comptes, placements, biens, moins les dettes, font le total", () => {
  monde("riche", "patrimoine"); E().actifs.push({ id: "m1", classe: "residence", nom: "Maison", valeur: 20000000, plateforme: "" }, { id: "k1", classe: "credit-immo", nom: "Crédit maison", valeur: 12000000, plateforme: "" });
  const h = bilanPage(), L = parts(h), s = avoir(); assert.equal(L.length, 4); assert.equal(L.reduce((a, b) => a + b, 0), s.net); assert.equal(grand(h), s.net); assert.match(nu(h), /Comptes courants .* Épargne et placements .* Immobilier et biens .* Crédits et dettes −120 000 €/); assert.match(nu(h), /Fin \S+ .* Dépensé ce mois/);
});
test("rien de rempli : l’écran invite à commencer, sans chiffre inventé", () => { for (const p of ["budget", "epargne", "patrimoine"]) { monde("vide", p); const t = nu(bilanPage()); assert.match(t, /Il commence ici/); assert.doesNotMatch(t, /\d €(?! )|NaN|undefined|null/); } });
test("dans le rouge, c’est dit, et le manque est affiché sans signe", () => { monde("simple", "budget"); M().comptes[0].solde = 1000; const h = bilanPage(); assert.ok(bilanDe(M()).finApres < 0); assert.match(nu(h), /il te manquera/); assert.match(nu(h), /Dans le rouge à la fin du mois/); assert.ok(grand(h) > 0); });
test("budget : aucun mot de placement", () => { for (const q of ["simple", "couple", "vide"]) { monde(q, "budget"); assert.doesNotMatch(nu(bilanPage()), /épargne|placement|livret|bourse|\bPEA\b|assurance.vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas/i); } });

test("trois choses à faire, la plus pressée d’abord, jamais deux fois le même geste", () => {
  const L = [{ id: "a", poids: 10, action: ["x", {}] }, { id: "b", poids: 90, action: ["y", {}] }, { id: "c", poids: 80, action: ["y", {}] }, { id: "d", poids: 50, action: ["z", { v: 1 }] }, { id: "e", poids: 60, action: ["z", { v: 2 }] }, { id: "f", poids: 5, action: ["w", {}] }];
  assert.deepEqual(trois(L).map((x) => x.id), ["b", "e", "d"]); assert.deepEqual(trois([]), []); assert.equal(trois(L.slice(0, 1)).length, 1);
});
test("ce que Pépite trouve : vieux soldes, prix manquants, poste à sa limite, charge qui part", () => {
  const L = candidates({ eur: (c) => `${c / 100} €`, soldes: { jours: SOLDE_VIEUX, noms: ["Compte joint"] }, charge: { nom: "Loyer", dans: 1, montant: 60000, compte: "Compte joint" }, poste: { id: "d1", nom: "Courses", reste: 1500 }, sansPrix: 2, ranger: 1, copie: true }), t = trois(L).map((x) => x.sujet);
  assert.deepEqual(t, ["soldes", "sans-prix", "limite"]); assert.match(L.find((x) => x.sujet === "charge").titre, /« Loyer » part demain/); assert.equal(candidates({ soldes: { jours: SOLDE_VIEUX - 1, noms: ["x"] } }).length, 0); assert.match(L.find((x) => x.sujet === "ranger").texte, /^1 ligne importée n’est/);
});
test("chaque chose à faire mène à un geste qui existe, dans les trois parcours", () => {
  for (const q of ["simple", "couple", "vide", "riche"]) for (const p of ["budget", "epargne", "patrimoine"]) { monde(q, p); if (M().comptes[0].solde !== null) for (const c of M().comptes) c.soldeLe = "2020-01-01"; const L = aFaire(); assert.ok(L.length <= 3); for (const x of L) { assert.ok(geste(x.action[0]), `${q} ${p} : ${x.action[0]}`); assert.ok(x.titre && x.texte, x.id); assert.doesNotMatch(x.titre + x.texte, /NaN|undefined|null|—/); } }
});
test("le bilan parle du mois en cours, même si on feuillette un autre mois", () => { monde("simple", "budget"); const k = "2020-01"; E().mois[k] = { ...structuredClone(M()), cle: k }; E().courant = k; const h = bilanPage(); assert.doesNotMatch(nu(h), /janvier/i); assert.equal(grand(h), Math.abs(bilanDe(E().mois[moisReel()]).finApres)); assert.equal(CLE, moisReel()); });
test("l’onglet est dans la barre des trois parcours, juste après Pépite", () => { const s = fs.readFileSync(new URL("../app/js/main.js", import.meta.url), "utf8"); assert.equal((/const PAR_PARCOURS = .*/.exec(s)[0].match(/"bilan"/g) || []).length, 3); assert.match(s, /bilan: \["scale", "Bilan"\]/); for (const x of /const PAR_PARCOURS = .*/.exec(s)[0].matchAll(/\[("mois".*?)\]/g)) { const L = x[1].match(/\w+/g).filter((y) => y !== "communaute"); assert.equal(L[Math.floor(L.length / 2)], "bilan"); } });
test("Pépite ouvre le bilan quand on le demande", async () => { const { fil } = await import("./pepite-fil.js"); monde("riche", "patrimoine"); const r = String(await fil().parle("ouvre mon bilan")); assert.match(r, /bilan/i); });
test("un nouveau mois sans solde : le bilan dit de quel mois viennent les comptes", () => {
  monde("simple", "budget"); const m = M(), [a, k] = CLE.split("-").map(Number), hier = k === 1 ? `${a - 1}-12` : `${a}-${String(k - 1).padStart(2, "0")}`; E().mois[hier] = { ...JSON.parse(JSON.stringify(m)), cle: hier }; m.genere = false; for (const c of m.comptes) c.solde = null; const t = nu(bilanPage()); assert.match(t, new RegExp(`Fin ${moisNom(hier)}, il t`), "la même phrase que Mon mois"); assert.doesNotMatch(t, /Sur mes comptes aujourd’hui/);
});
