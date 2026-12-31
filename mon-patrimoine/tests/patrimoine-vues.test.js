// La page Patrimoine fournie : le filtre du haut, où est l'argent, une seule liste à deux lectures. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const { monde, propres, sansDates, E, M } = await import("./pepite-aide.js"), { fil } = await import("./pepite-fil.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.navigator.vibrate ??= () => {};
const Etat = await import("../app/js/etat.js"), Fiche = await import("../app/js/ecrans/actif.js"), Page = await import("../app/js/ecrans/patrimoine.js"), Vues = await import("../app/js/ecrans/patrimoine-vues.js"), Periodes = await import("../app/js/ecrans/periodes.js"), { bouclier } = await import("../app/js/calculs/performance.js"), { faire, nav } = await import("../app/js/ui.js");
const eu = (n) => Math.round(n * 100), JOUR = Etat.auj(), ilya = (m, j = 0) => { const d = new Date(`${JOUR}T12:00`); d.setDate(1); d.setMonth(d.getMonth() - m); d.setDate(Math.max(1, Math.min(28, +JOUR.slice(8)) - j)); return Etat.auj(d); };
const nu = (html) => propres(sansDates(html).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${(n / 100).toLocaleString("fr-FR")} € `).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const etf = (id, nom, q, prix, achat, o = {}) => ({ id, classe: "etf", nom, enveloppe: "pea", plateforme: "Courtier A", quantite: q, prix: eu(prix), prixAchat: eu(achat), depuis: ilya(20), maj: JOUR, suivi: [[ilya(20), eu(achat)], [ilya(12, 1), eu(achat)], [ilya(1, 1), eu(achat * 1.05)], [JOUR, eu(prix)]], ...o });
const btc = (o = {}) => ({ id: "b", classe: "bitcoin", nom: "Bitcoin", enveloppe: "crypto", plateforme: "Plateforme B", quantite: 0.05, prix: eu(60000), prixAchat: eu(40000), depuis: ilya(20), maj: JOUR, suivi: [[ilya(20), eu(40000)], [ilya(12, 1), eu(45000)], [ilya(1, 1), eu(55000)], [JOUR, eu(60000)]], ...o });
const LIVRET = { id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: JOUR }, MAISON = { id: "r", classe: "residence", nom: "Maison", valeur: eu(200000), maj: JOUR }, PRET = { id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: eu(90000), taux: 2, maj: JOUR }, OR = { id: "o", classe: "or", nom: "Pièces d’or", quantite: 2, prix: eu(500), prixAchat: eu(600), depuis: ilya(20), maj: JOUR };
const TOUT = () => [LIVRET, etf("e", "ETF Monde", 10, 500, 400), etf("g", "ETF Europe", 5, 200, 200), btc(), OR, MAISON, PRET];
const chez = (actifs) => { monde("vide", "patrimoine"); Periodes.V.vue = "tout"; Etat.maj((e) => { e.actifs = structuredClone(actifs); e.histo = []; }); return E(); }, page = () => nu(Page.patrimoine()), vue = (v) => { faire("pat-filtre", { v }); return page(); };
const montants = (html, cl) => [...html.matchAll(new RegExp(`class="${cl}".*?</button>`, "gs"))].length;

test("le filtre : trois boutons au plus, et un mot n’a qu’un montant sur la page", () => {
  chez(TOUT()); const s = Etat.avoir(), B = Periodes.lignes("biens", "tous"), { X } = Vues.regards(s, B), v = Object.fromEntries(X.map((x) => [x.v, x.total]));
  assert.deepEqual(Object.keys(v), ["tout", "placements", "crypto"]); assert.equal(v.tout, s.net); assert.equal(v.crypto, eu(3000)); assert.equal(v.placements, eu(5000 + 5000 + 1000 + 3000 + 1000), "le capital financier compte le livret");
  const F = [...Page.patrimoine().matchAll(/class="r-titre"><b>([^<]+)</g)].map((x) => x[1]); assert.ok(F.includes("Placements hors crypto") && F.includes("Crypto") && !F.includes("Placements"), F.join());
  // Pas de crypto : pas de bouton « Crypto ». Des placements seuls gardent le même nom de bouton.
  chez([etf("e", "ETF Monde", 12, 512, 410)]); assert.deepEqual(Vues.regards(Etat.avoir(), Periodes.lignes("biens", "tous")).X.map((x) => x.nom), ["Tout", "Placements"]);
  chez([LIVRET, etf("e", "ETF Monde", 10, 500, 400)]); assert.deepEqual(Vues.regards(Etat.avoir(), Periodes.lignes("biens", "tous")).X.map((x) => [x.nom, x.total]), [["Tout", eu(10000)], ["Financier", eu(10000)]]);
  chez([LIVRET, btc(), MAISON]); assert.deepEqual(Vues.regards(Etat.avoir(), Periodes.lignes("biens", "tous")).X.map((x) => [x.nom, x.total]), [["Tout", eu(208000)], ["Financier", eu(8000)], ["Crypto", eu(3000)]]);
  // L'argent de tous les jours et l'immobilier n'y sont jamais.
  chez([{ id: "cc", classe: "compte-courant", nom: "Compte Exemple", valeur: eu(900), maj: JOUR }, { id: "es", classe: "especes", nom: "Tirelire", valeur: eu(70), maj: JOUR }, etf("e", "ETF Monde", 10, 500, 400), MAISON]); assert.deepEqual(Vues.regards(Etat.avoir(), Periodes.lignes("biens", "tous")).X.slice(1).map((x) => [x.nom, x.total]), [["Placements", eu(5000)]]);
  chez([LIVRET]); assert.equal(Vues.regards(Etat.avoir(), Periodes.lignes("biens", "tous")).X.length, 1); assert.doesNotMatch(Page.patrimoine(), /class="p-filtre"/);
});
test("chaque vue montre son total, son gain et ses lignes, et rien des autres", () => {
  chez(TOUT()); let t = page(); assert.match(t, /Ce que je possède vraiment/); assert.match(t, /Mes placements depuis l’achat 2 en gain, 1 en perte \+1 800 € \(\+/); assert.doesNotMatch(t, /Météo|Portefeuilles|Sans crypto|déjà récupérés/); for (const x of ["Où est l’argent", "Tout ce que j’ai", "Par compte", "Ligne par ligne", "Crédits et dettes", "Maison"]) assert.match(t, new RegExp(x), x);
  t = vue("crypto"); assert.match(t, /Ma crypto 3 000 €/); assert.match(t, /\+1 000 € \(\+50 %\)/); assert.doesNotMatch(t, /ETF Monde|Maison|Livret A|Crédit maison/);
  t = vue("placements"); assert.match(t, /Mon capital financier 15 000 € 5 000 € de livrets et 10 000 € de placements/); assert.match(t, /\+1 800 € \(\+/); assert.match(t, /tes livrets n’y comptent pas/); assert.match(t, /Livret A/); assert.doesNotMatch(t, /Maison|Crédit maison/);
  faire("pat-chiffres"); assert.match(nu(nav.feuilles.at(-1).vue()), /^Mes placements 4 lignes 10 000 €/); nav.feuilles = []; assert.match(vue("tout"), /Maison/);
});
test("la liste par compte fait le total, et chaque ligne s'ouvre", () => {
  chez(TOUT()); const s = Etat.avoir(), html = Page.patrimoine(), F = [...html.matchAll(/class="r-titre"><b>([^<]+)<\/b><b>([^<]+)</g)].map((x) => [x[1], +propres(x[2]).replace(/[^\d−,]/g, "").replace("−", "-").replace(",", ".")]);
  assert.deepEqual(F.map((x) => x[0]), ["Comptes et épargne", "Placements hors crypto", "Crypto", "Immobilier", "Crédits et dettes"]); assert.equal(eu(F.reduce((t, x) => t + x[1], 0)), s.net);
  assert.match(html, /data-a="portefeuille" data-v="[^"]*pea/); faire("pat-lecture", { o: "ligne" }); const lignes = Page.patrimoine(); faire("pat-lecture", { o: "compte" }); for (const a of E().actifs) assert.match(html + lignes, new RegExp(`data-a="actif" data-v="${a.id}"`), a.nom);
});
test("ligne par ligne : les quatre tris de la page, et le chemin vers les chiffres", () => {
  chez([...TOUT(), ...Array.from({ length: 8 }, (_, i) => etf(`x${i}`, `ETF Exemple ${i}`, 1, 90 - i, 100))]); const corps = () => Page.patrimoine().split('data-bloc="liste"')[1].split('class="pt-suite"')[0], noms = () => [...corps().matchAll(/data-a="actif"[^>]*>.*?<b>([^<]+)</gs)].map((x) => x[1]);
  assert.match(page(), /Mes placements depuis l’achat 2 en gain, 9 en perte/); faire("pat-lecture", { o: "ligne" }); assert.equal(noms().length, 8); assert.equal(noms()[0], "Maison");
  const trier = (v) => faire("tri", { v, o: "page" }); trier("moins"); assert.deepEqual(noms().slice(0, 2), ["ETF Exemple 7", "Pièces d’or"]); assert.match(nu(corps()), /ETF Exemple 7.*?[−-]17 € \([−-]17 %\)/); assert.ok(!noms().includes("Maison") && !noms().includes("Livret A"), "sans gain, une ligne n’est ni bonne ni mauvaise");
  trier("mieux"); assert.deepEqual(noms().slice(0, 3), ["Bitcoin", "ETF Monde", "ETF Europe"]); trier("gain"); assert.deepEqual(noms().slice(0, 3), ["ETF Monde", "Bitcoin", "ETF Europe"]); trier("gros"); assert.match(page(), /Voir les 14 lignes/); faire("tri-tous", { o: "page" }); assert.equal(noms().length, 14); faire("tri-tous", { o: "page" }); faire("pat-lecture", { o: "compte" });
});
test("l’argent d’une vente pas encore replacé est disponible, jamais de la crypto ni de la bourse", async () => {
  const especes = { id: "q", classe: "especes-titres", nom: "Espèces en attente", enveloppe: "crypto", plateforme: "Plateforme B", valeur: eu(1220), maj: JOUR }, av = { ...etf("u", "Fonds climat", 7, 100, 90), enveloppe: "assurance-vie", plateforme: "Assureur C" };
  chez([...TOUT(), especes, av]); const rangs = Object.fromEntries([...Page.patrimoine().matchAll(/class="f-rang".*?<span>([^<]+)<\/span><b>([^<]+)</gs)].map((x) => [x[1], propres(x[2])]));
  assert.equal(rangs.Crypto, "3 000 €"); assert.equal(rangs["Comptes et épargne"], "6 220 €"); assert.equal(rangs.Bourse, "6 000 €"); assert.equal(rangs["Assurance vie et épargne longue"], "700 €");
  const dit = propres(await fil().parle("où est mon argent ?")); for (const [nom, v] of Object.entries(rangs)) if (nom !== "Crédits et dettes") assert.ok(dit.includes(`- ${nom} : `) && dit.includes(v), `${nom} ${v} : ${dit}`);
  assert.match(vue("placements"), /Les 1 220 € pas encore placés ne comptent pas dans ce pourcentage/);
});
test("où est l’argent : les parts font 100 %, et une famille s’ouvre", () => {
  chez(TOUT()); const t = page().split("Où est l’argent")[2] ?? page().split("Où est l’argent").at(-1), P = [...t.split("Tout ce que j’ai")[0].matchAll(/(\d+) %/g)].map((x) => +x[1]); assert.ok(Math.abs(P.reduce((a, b) => a + b, 0) - 100) <= 1, P.join());
  faire("pat-famille", { v: "bourse" }); const f = nu(nav.feuilles.at(-1).vue()); assert.match(f, /^Bourse/); assert.match(f, /^Bourse 2 lignes 6 000 € \+1 000 € \(\+20 %\) depuis l’achat 1 en gain 1 sans changement Investi 5 000 €/); assert.match(f, /gains depuis l’achat € % € et % ETF Monde.*ETF Europe.*Reste appuyé sur une ligne pour la déplacer\./); faire("pat-famille", { v: "dettes" }); assert.match(nu(nav.feuilles.at(-1).vue()), /Crédits et dettes.*À rembourser [−-]90 000 €/); nav.feuilles = [];
});
test("bourse : les lignes se rangent sous leur compte, un compte-titres et un PEA ne se mélangent pas", () => {
  const cto = (i, v) => ({ ...etf(`c${i}`, `Action ${i}`, 10, v, v - 10), enveloppe: "cto", plateforme: i % 2 ? "Trade republic" : "Trade Republic" }), pea = { ...etf("p", "Obligations Euro", 10, 75, 74), enveloppe: "pea", plateforme: "Trade Republic" };
  chez([cto(1, 90), cto(2, 60), cto(3, 100), pea]); faire("pat-famille", { v: "bourse" }); assert.match(propres(nu(nav.feuilles.at(-1).vue())), /Action 3 Compte-titres, Trade Republic 1 000 € \+100 € \(\+11,1 %\)/, "ligne par ligne, chacune dit son portefeuille"); faire("fam-lecture", { o: "compte" }); const vue1 = nav.feuilles.at(-1).vue(), D = [...vue1.matchAll(/<details class="f-compte".*?<\/details>/gs)].map((x) => propres(nu(x[0])));
  assert.equal(D.length, 2); assert.match(D[0], /^Compte-titres Trade Republic 3 lignes 2 500 € \+300 € \(\+13,6 %\) Action 3 .*Action 1 .*Action 2 .*Voir ce compte$/); assert.match(D[1], /^PEA Trade Republic 1 ligne 750 € \+10 € \(\+1,35 %\) Obligations Euro/); assert.doesNotMatch(vue1.split('data-bloc="lignes"')[1].split("data-suite")[0].replace(/<details.*?<\/details>/gs, ""), /Action \d|Obligations/, "plus aucune ligne éclatée"); faire("fam-lecture", { o: "ligne" });
  chez([{ ...cto(1, 90), enveloppe: "cto" }, pea]); faire("pat-famille", { v: "bourse" }); assert.doesNotMatch(nav.feuilles.at(-1).vue(), /f-compte/, "une ligne par compte : chacune dit elle-même où elle est"); nav.feuilles = []; chez(TOUT());
});
test("les gains en euros, en pourcentage ou les deux : un seul réglage pour toutes les listes", () => {
  const lu = () => { faire("pat-famille", { v: "bourse" }); const t = propres(nu(nav.feuilles.at(-1).vue())); nav.feuilles = []; return t; }; chez(TOUT()); const L = () => lu().split("gains depuis l’achat")[1]; assert.match(L(), /ETF Monde.*?5 000 € \+1 000 € \(\+25 %\)/, "les deux d’abord"); faire("gains-en", { o: "pct" }); assert.match(L(), /ETF Monde.*?5 000 € \+25 %/); assert.doesNotMatch(L().split("Tous les chiffres")[0], /\+1 000 €/); faire("gains-en", { o: "eur" }); assert.match(L(), /5 000 € \+1 000 €(?! \()/);
  faire("gains-en", { o: "tout" }); assert.match(L(), /\+1 000 € \(\+25 %\)/); E().reglages.gainsEn = "n’importe quoi"; assert.match(L(), /\+1 000 € \(\+25 %\)/); E().reglages.discret = true; assert.doesNotMatch(lu(), /1 000/, "montants cachés : le pourcentage seul"); E().reglages.discret = false; delete E().reglages.gainsEn;
});
test("argent déjà récupéré : une ligne en bas de page, le détail derrière, et Pépite dit pareil", async () => {
  const ops = [{ id: "1", t: "achat", d: ilya(20), q: 0.1, prix: eu(40000), montant: eu(4000) }, { id: "2", t: "vente", d: ilya(2), q: 0.05, prix: eu(50000), montant: eu(2500) }]; chez([...TOUT().filter((a) => a.id !== "b"), btc({ ops })]);
  const b = bouclier(Periodes.lignes("tout", "tous").filter((p) => p.nature === "variable" && p.mise > 0)); assert.equal(b.recupere, eu(2500)); assert.equal(b.mise, eu(4000 + 4000 + 1000 + 1200)); const p = Math.round((2500 / 10200) * 100); assert.match(page(), /Bouclier investi 2 500 € déjà récupérés sur 1 ligne 25 % de ce que tu as mis/);
  const avant = JSON.stringify(E()); for (const q of ["où en est mon bouclier ?", "c'est quoi la mise récupérée ?", "argent déjà récupéré"]) assert.match(propres(await fil().parle(q)), new RegExp(`^C’est la part de ta mise que tes ventes t’ont déjà rendue, avant impôt\\. Pour toi : 2 500 € rendus sur 10 200 € mis dans des placements qui bougent, soit ${p} %`), q); assert.equal(JSON.stringify(E()), avant);
  const Bouclier = await import("../app/js/ecrans/bouclier.js"), plat = (t) => nu(t).replace(/\s+/g, " "); assert.match(plat(Bouclier.pageBouclier()), /Bitcoin Reste 1 500 € sur 4 000 € 63 %/); chez(TOUT()); assert.match(page(), /Bouclier investi Dès ta première vente/, "rien de vendu : une ligne discrète");
  chez([btc({ ops })]); assert.match(page(), /Bouclier investi/, "la carte existe aussi avec peu de placements");
});
test("ce qui baisse, ce qui monte : Pépite donne les noms", async () => {
  for (const q of ["qu'est-ce qui baisse ?", "quel placement baisse ?", "lesquels de mes placements perdent ?"]) { chez(TOUT()); assert.match(propres(await fil().parle(q)), /^En baisse depuis l’achat : Pièces d’or \([−-]16,7 %\)\. C’est le passé/, q); }
  chez(TOUT()); assert.match(propres(await fil().parle("quels placements montent ?")), /^En hausse depuis l’achat : Bitcoin \(\+50 %\) et ETF Monde \(\+25 %\)\./); assert.match(propres(await fil().parle("la météo de mes placements")), /En baisse .* En hausse /);
});
test("un jour et sept jours ne se proposent que si toutes les lignes ont un prix assez frais", () => {
  const hier = (n) => { const d = new Date(`${JOUR}T12:00`); d.setDate(d.getDate() - n); return Etat.auj(d); }, frais = (a) => ({ ...a, suivi: [[ilya(20), eu(400)], [hier(8), eu(480)], [hier(7), eu(485)], [hier(1), eu(495)], [JOUR, eu(500)]] });
  chez([frais(etf("e", "ETF Monde", 10, 500, 400))]); assert.deepEqual(Periodes.periodesVues(Periodes.lignes("tout", "tous")).slice(0, 2), ["1j", "7j"]); chez([frais(etf("e", "ETF Monde", 10, 500, 400)), etf("g", "ETF Europe", 5, 200, 200)]); assert.ok(!Periodes.periodesVues(Periodes.lignes("tout", "tous")).some((c) => ["1j", "7j"].includes(c)));
});
test("rien sur la page ne conseille un placement ni une répartition", () => { chez(TOUT()); for (const v of ["tout", "placements", "crypto"]) assert.doesNotMatch(vue(v), /conseill|devrais|achète|vends ta|rééquilibr|Finary/i, v); vue("tout"); assert.ok(montants(Page.patrimoine(), "f-rang") > 3); assert.ok(M()); });
test("changer le type d’un placement : la fiche le propose, et un non coté rangé en action se corrige d’un geste", () => {
  const eqt = { id: "q", classe: "action", nom: "EQT", enveloppe: "cto", plateforme: "Courtier A", valeur: eu(1093), cout: eu(1065), maj: JOUR }, nvidia = { ...etf("n", "NVIDIA", 4, 150, 120), classe: "action", enveloppe: "cto" }; chez([eqt, nvidia]);
  const fiche = (v) => { nav.v = "actif"; nav.p = { v }; return nu(Fiche.actif()); }; assert.match(fiche("q"), /C’est du private equity \?/); assert.doesNotMatch(fiche("n"), /private equity/);
  faire("ac-non-cote", { v: "q" }); const a = E().actifs.find((x) => x.id === "q"); assert.equal(a.classe, "private-equity"); assert.equal(a.valeur, eu(1093)); assert.equal(a.cout, eu(1065)); assert.equal(a.enveloppe, "cto"); assert.doesNotMatch(fiche("q"), /C’est du private equity \?/);
  faire("actif-modifier", { v: "n" }); assert.match(nu(nav.feuilles.at(-1).vue()), /C’est quel type de placement \?.*Private equity \(non coté\)/); const avant = E().actifs.find((x) => x.id === "n"); faire("ac-type", { v: "etf" }); faire("ac-ok", {}); const n = E().actifs.find((x) => x.id === "n"); assert.equal(n.classe, "etf"); assert.equal(n.quantite, avant.quantite); assert.equal(n.prixAchat, avant.prixAchat); nav.feuilles = [];
  faire("ac-type", { v: "livret-a" }); assert.equal(E().actifs.find((x) => x.id === "n").classe, "etf", "seulement entre titres");
});
