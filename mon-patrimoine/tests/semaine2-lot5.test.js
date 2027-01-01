// Deuxième semaine du test fermé, lot 5 : épargne conseillée, gel, gains par période, écrans. Chaque attendu est compté à la main, tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 7, 10) });
const { monde, E, M, propres, figer } = await import("./pepite-aide.js"), { fil } = await import("./pepite-fil.js");
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => []; document.body ??= { append() {} }; globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const Etat = await import("../app/js/etat.js"), Ui = await import("../app/js/ui.js"), { faire, nav, taire } = Ui, Mois = await import("../app/js/ecrans/mois.js"), Bu = await import("../app/js/calculs/budget.js"), Plan = await import("../app/js/ecrans/plan.js"), { constats } = await import("../app/js/calculs/constats.js"), { positions, periode } = await import("../app/js/calculs/performance.js"), { etAutres, fusionnerEffets, gelPhrase } = await import("../app/js/pepite/semaine2-5.js");
const OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, net = (html) => propres(html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${n / 100} € `).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([.,])/g, "$1");
const carte = () => net(Mois.mois()), feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, jour, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "cc", jour, ...x });
// 6 000 € le 7 janvier, 2 000 € de paye le 29 : 8 000 € fin janvier. Le loyer de 800 € passe le 5 février : il ne change rien à janvier, c'est le matelas qui protège la suite (demande de Fred, 28/12).
// Matelas 500 € : 7 500 € conseillés. Avec 3 000 € déjà mis de côté, il en reste 4 500.
const janvier = (mis = 0, x = {}) => ({ ...Bu.moisVide("2027-01"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 600000 - mis }], etapes: { ...OK }, genere: +new Date(2027, 0, 2), matelas: 50000, charges: [L("l", "Loyer", 80000, 5, { etat: "inclus" })], revenus: [L("s", "Salaire", 200000, 29)], depenses: [], versements: mis ? [{ id: "v", montant: mis, inclus: true, date: "2027-01-02" }] : [], ...x });
const poser = (m = janvier(), parcours = "epargne") => { monde("vide", parcours); E().mois = { [m.cle]: m }; E().courant = m.cle; figer(); nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; taire(); };
const dit = async (q, m = janvier(), parcours) => { poser(m, parcours); return fil().parle(q); }, avant = () => JSON.stringify(E());

// --- T7-1 et T9-2 -------------------------------------------------------------------------------------
test("T7-1 : « Geler ce montant » gèle ce qui est affiché, en plus de ce qui est déjà mis de côté", () => {
  poser(janvier(300000)); const b = Etat.B(); assert.equal(b.fin, 500000); assert.equal(b.epargne, 750000); assert.equal(b.resteAPlacer, 450000); assert.match(carte(), /Épargne conseillée en janvier|Au plus, tu pourrais mettre de côté en janvier/); assert.match(carte(), /Déjà viré 3 000 € Encore possible 4 500 €/);
  faire("gel-ouvrir"); assert.match(feuille(), /4 500 € gelés, en plus des 3 000 € déjà mis de côté\. Fin de mois : 500 €/); faire("gel-ok", {}, el());
  const g = Etat.B(); assert.equal(M().gel, 750000); assert.equal(g.gelReste, 450000); assert.equal(g.finApres, 50000, "la fin du mois baisse vraiment de 4 500 €"); assert.match(carte(), /Mon épargne de janvier, gelée.*Déjà viré 3 000 € Reste à virer 4 500 € Fin de mois : 500 €/); assert.doesNotMatch(carte(), /c’est fait/);
  nav.feuilles = []; faire("gel-ouvrir"); assert.match(feuille(), /4 500 € gelés, en plus des 3 000 €/, "modifier part de la somme gelée, pas du total");
});
test("T7-1 : sans rien mis de côté, rien ne change", () => {
  poser(); faire("gel-ouvrir"); assert.match(feuille(), /7 500 € gelés, fin de mois : 500 €/); faire("gel-ok", {}, el()); assert.equal(M().gel, 750000); assert.equal(Etat.B().finApres, 50000);
});
test("T9-2 : à l’écrit aussi, « gèle 200 euros » retire 200 € de la fin du mois", async () => {
  for (const q of ["gèle 200 euros", "gele 200", "tu peux geler 200 € ?"]) { const r = await dit(q, janvier(300000)); assert.match(r, /200 € gelés en plus des 3 000 € déjà mis de côté, fin de mois : 4 800 €/, q); assert.equal(M().gel, 320000, q); assert.equal(Etat.B().finApres, 480000, q); }
  assert.match(await dit("gèle 200 euros"), /\[noté\] 200 € gelés, fin de mois : 7 800 €/); assert.equal(M().gel, 20000);
});
test("T9-2 : réduire un gel trop haut compte aussi ce qui est déjà mis", () => {
  poser(janvier(300000, { gel: 670000, revenus: [L("s", "Salaire", 50000, 29)] })); const b = Etat.B(); assert.equal(b.gelManque, 20000); assert.equal(b.gelPossible, 600000, "fin 3 500, matelas 500 : 3 000 possibles, plus les 3 000 déjà mis"); assert.match(carte(), /Réduire à 6 000 €/, "le total du mois, comme le montant gelé affiché"); faire("gel-reduire", { v: "300000" }); assert.equal(M().gel, 600000); assert.equal(Etat.B().finApres, 50000);
});

// --- T5-15 -------------------------------------------------------------------------------------------
test("T5-15 : « de plus » s’ajoute à ce qui est gelé", async () => {
  for (const q of ["gèle 300 de plus", "gèle 300 euros en plus", "gele encore 300", "ajoute 300 à mon épargne gelée", "augmente l'épargne gelée de 300", "rajoute 300 au gel", "300 de plus à geler", "tu peux geler 300 de plus ?", "gèle-moi 300 supplémentaires stp", "gèle trois cents de plus", "mets 300 de plus au gel"]) { const r = await dit(q, janvier(0, { gel: 120000 })); assert.match(r, /\[noté\] 1 500 € gelés, fin de mois : 6 500 €/, q); assert.equal(M().gel, 150000, q); assert.doesNotMatch(r, /pas compris/, q); }
});
test("T5-15 : « dégèle 300 » n’en rend que 300, « dégèle mon épargne » rend tout", async () => {
  for (const q of ["dégèle 300", "degele 300 euros stp", "baisse mon épargne gelée de 300", "enlève 300 de mon épargne gelée", "dégèle seulement 300"]) { assert.match(await dit(q, janvier(0, { gel: 120000 })), /900 € gelés/, q); assert.equal(M().gel, 90000, q); }
  await dit("dégèle 1500", janvier(0, { gel: 120000 })); assert.equal(M().gel || 0, 0); assert.match(await dit("dégèle mon épargne", janvier(0, { gel: 120000 })), /dégelée/i);
});
test("T5-15 : les phrases voisines n’ajoutent rien au gel", async () => {
  for (const q of ["gèle 300", "baisse mon épargne gelée à 300", "gèle mon épargne à 300"]) { assert.match(await dit(q, janvier(0, { gel: 120000 })), /\[carte\].*1 200 € → 300 €/, q); assert.equal(M().gel, 120000, q); }
  for (const q of ["mon voisin a gelé 300 de plus", "ma sœur a gelé 300 euros", "je vais peut-être geler 300 de plus", "j'aurais dû geler 300 de plus", "gèle 300 de plus le mois prochain", "je vais geler 300 le mois prochain", "ne gèle pas 300 de plus", "c'est quoi geler son épargne ?", "combien j'ai gelé ?", "gel douche 4 euros"]) { poser(janvier(0, { gel: 120000 })); const x = avant(); await fil().parle(q); assert.equal(avant(), x, q); }
  assert.match(await dit("je peux geler 300 de plus ?", janvier(0, { gel: 120000 })), /^Oui\. Avec 1 500 € gelés, il te resterait 6 500 € à la fin du mois/); assert.equal(M().gel, 120000); assert.match(await dit("je peux geler 9000 ?"), /C’est trop juste : avec 9 000 € gelés, il te manquerait 1 000 €/);
  poser(janvier(0, { gel: 120000 }), "budget"); assert.equal(gelPhrase("gèle 300 de plus", E()), null, "pas d’épargne dans « Mon budget »");
});

// --- T9-9, et la demande de Fred du 28/12 : le matelas, à mettre de côté, et rien d'autre -------------------
test("la carte compte sur le matelas seulement : rien n’est gardé en plus pour le mois d’après, et le compte tombe juste", () => {
  poser(); const b = Etat.B(); assert.equal(b.fin, 800000); assert.equal(b.epargne, 750000); assert.equal(b.matelas + b.epargne, b.fin); assert.deepEqual([b.jusqua, b.sansJour, b.auRythme], [undefined, undefined, undefined]);
  assert.match(carte(), /Matelas 500 € À mettre de côté 7 500 €/); assert.doesNotMatch(carte(), /Gardé pour|doit te servir|comme si elles duraient/); assert.equal(Etat.B().aMettre, 750000, "prévenir pour février ne change pas le calcul");
  // Accord de Fred du 31/12 : au niveau complet aussi, une phrase prévient quand février ne serait plus couvert. Rien d'autre : ni montant changé, ni montant proposé.
  poser(undefined, "patrimoine"); assert.match(carte(), /En février, il te faudra environ/); assert.doesNotMatch(carte(), /Mettre plutôt|Tout garder sur mon compte|Gardé pour/); assert.equal(Etat.B().aMettre, 750000, "au niveau complet, le montant conseillé reste calculé sur le matelas seul");
});
test("un montant au choix, avant de geler : il passe devant le conseil, dit ce qu’il laisse, et s’efface d’un geste", () => {
  poser(); assert.match(carte(), /1 Je choisis 2 Je gèle 3 Je vire/); faire("ep-voulu", {}, el("1200")); let b = Etat.B(); assert.equal(M().voulu, 120000); assert.equal(b.aMettre, 120000); assert.equal(b.epargne, 750000, "le montant calculé ne bouge pas"); assert.equal(b.finApres, 800000, "rien n’est encore parti");
  assert.match(carte(), /Mon montant en janvier/); assert.match(carte(), /Ton matelas de 500 € est gardé, et il te restera 6 300 € en plus/); assert.match(carte(), /Revenir au (?:maximum|montant conseillé), 7 500 €/); faire("ep-geler", {}, el()); assert.equal(M().gel, 120000); assert.equal(Etat.B().finApres, 680000);
  poser(); faire("ep-voulu", {}, el("7800")); assert.match(carte(), /Tu grignotes 300 € de ton matelas : il te restera 200 € à la fin du mois/); faire("ep-voulu", {}, el("9000")); assert.match(carte(), /Il te manquerait 1 000 € à la fin du mois/);
  faire("ep-voulu", {}, el("")); assert.equal(M().voulu, undefined); assert.match(carte(), /(?:Au plus, tu pourrais mettre de côté|Épargne conseillée) en janvier/); faire("ep-voulu", {}, el("300")); faire("ep-conseil"); assert.equal(Etat.B().aMettre, 750000);
});
test("un montant au choix compte ce qui est déjà mis de côté, et le mois suivant repart du calcul", () => {
  poser(janvier(300000)); faire("ep-voulu", {}, el("4000")); assert.equal(Etat.B().aMettre, 100000); assert.match(carte(), /Mon montant en janvier.*Déjà viré 3 000 € Encore possible 1 000 €/); faire("ep-geler", {}, el()); assert.equal(M().gel, 400000); assert.equal(Bu.moisSuivant(M(), "2027-02").voulu, undefined);
});
test("T9-9 : Pépite explique l’épargne conseillée, avec tout le calcul", async () => {
  for (const q of ["pourquoi tu me conseilles 6 700 euros d'épargne et pas plus ?", "pourquoi 6700 d'épargne alors qu'il me reste 8000 ?", "comment tu calcules l'épargne conseillée ?", "d'où vient le montant à mettre de côté ?", "explique moi l'épargne conseillée", "pourquoi si peu d'épargne conseillée ?", "pourquoi tu me proposes de mettre seulement 6700 de côté ?", "pk je peux pas mettre plus de coté ?", "c'est quoi le calcul de l'épargne ?", "comment ça se fait que tu proposes que 6700 d'épargne", "pourquoi l'épargne conseillée est si basse ?"]) { poser(); const x = avant(), r = await fil().parle(q); assert.match(r, /il te resterait 8 000 € à la fin du mois\. J’en garde 500 €, ton matelas\. Le reste, c’est ce que tu peux mettre de côté : 7 500 €/, q); assert.equal(avant(), x, q); }
  assert.match(await dit("comment tu calcules l'épargne conseillée ?", janvier(0, { gel: 120000 })), /1 200 €, c’est la somme que tu as gelée toi-même/);
});
test("T9-9 : les questions voisines gardent leur réponse, et « Mon budget » n’en parle jamais", async () => {
  for (const q of ["pourquoi épargner ?", "comment épargner plus ?", "comment mettre 200 euros de côté par mois ?", "pourquoi le livret A baisse ?", "combien je peux mettre de côté ?", "comment calculer mon épargne de précaution ?", "pourquoi tu me conseilles pas d'action ?", "pourquoi il me reste si peu ?"]) assert.doesNotMatch(await dit(q), /J’en garde 500 €, ton matelas/, q);
  assert.doesNotMatch(await dit("pourquoi tu me conseilles 6 700 euros d'épargne ?", janvier(), "budget"), /mettre de côté/);
});

// --- T9-3 ---------------------------------------------------------------------------------------------
test("T9-3 : tant que rien n’est choisi, aucune somme n’est écrite à la place de la personne", () => {
  const plan = (p) => { poser(janvier(0, { plan: p })); faire("vers-plan"); return M().plan; }, vieux = { montant: 900000, valide: false, rythme: "deux", mensuel: 400000, lignes: [] }, ligne = [{ id: "x", classe: "livret-a", nom: "Livret A", montant: 50000 }];
  poser(); faire("vers-plan"); assert.equal(M().plan, null); plan(vieux); assert.doesNotMatch(Plan.plan().replace(/\s/g, " "), /9 000 €|4 000 €/, "une somme venue toute seule d’une ancienne version ne compte plus");
  assert.equal(plan({ ...vieux, ecrit: true, montant: 100000 }).montant, 100000, "un montant écrit à la main reste"); assert.equal(plan({ ...vieux, lignes: ligne }).montant, 900000, "des supports déjà choisis restent"); assert.equal(plan({ ...vieux, valide: true, lignes: ligne }).montant, 900000, "un plan validé ne bouge pas");
  poser(); faire("vers-plan"); faire("plan-libre-montant", {}, el("1000")); faire("plan-libre", {}, null); assert.equal(M().plan.ecrit, true); faire("vers-plan"); assert.equal(M().plan.montant, 100000);
});

// --- T9-10 --------------------------------------------------------------------------------------------
test("T9-10 : la question du risque ne dit plus quoi détenir", async () => { const r = await dit("quel niveau de risque choisir ?"); assert.match(r, /te laisse dormir/); assert.doesNotMatch(r, /garde peu d’actions|prends |achète /); });

// --- T9-14 --------------------------------------------------------------------------------------------
test("T9-14 : une case seule sous le message prend toute la largeur", () => { const css = fs.readFileSync(new URL("../app/css/cap.css", import.meta.url), "utf8"); assert.match(css, /\.det-manque:first-child ~ \.det:last-child:nth-child\(even\) \{ grid-column: 1 \/ -1; \}/); });

// --- T9-R134 ------------------------------------------------------------------------------------------
test("T9-R134 : une question posée sur une page s’en va avec elle, « Annuler » reste", () => {
  poser(); Ui.dire("Il y a des charges ?", { ton: "demande" }); assert.match(Ui.bulleVue(), /des charges/); Ui.aller("patrimoine"); assert.equal(Ui.bulleVue(), ""); Ui.dire("Il y a des charges ?", { ton: "demande" }); Ui.retour(); assert.equal(Ui.bulleVue(), "");
  Ui.dire("C’est noté", { annuler() {} }); Ui.aller("patrimoine"); assert.match(Ui.bulleVue(), /bulle-annuler/); taire();
});
test("T9-R134 : valider l’étape passe à la suivante, sans la question d’avant", async () => {
  poser(janvier(0, { genere: null, etapes: { comptes: 1 } })); M().comptes.push({ id: "c2", personne: "p1", nom: "Compte locatif", solde: 1000 }); nav.page = "etape"; nav.p = { v: "charges" }; faire("valider-etape", {}, el()); assert.match(net(Ui.bulleVue()), /Et sur « Compte locatif », il y a des charges \?/);
  faire("valider-etape", {}, el()); assert.equal(Ui.bulleVue(), ""); assert.ok(M().etapes.charges); await new Promise((r) => setTimeout(r, 500));
});

// --- T5-R76 -------------------------------------------------------------------------------------------
test("T5-R76 : « et 1 autre », « et 3 autres »", () => {
  assert.equal(etAutres(1), "et 1 autre"); assert.equal(etAutres(3), "et 3 autres"); for (const f of ["actions", "quotidien", "epargnedite", "mesquestions"]) assert.doesNotMatch(fs.readFileSync(new URL(`../app/js/pepite/${f}.js`, import.meta.url), "utf8"), /et \$\{[^}?]*\} autres/, f);
});

// --- T5-13 --------------------------------------------------------------------------------------------
test("T5-13 : un budget baissé pour un seul mois par une ancienne version reprend sa valeur le mois d’après", () => {
  const poste = { id: "d", nom: "Courses", icone: "tag", budget: 28300, compte: "cc", ops: [], leger: { de: { budget: 32000 }, a: 28300 } }, suite = (m) => Bu.moisSuivant(m).depenses.find((x) => x.nom === "Courses"); poser(janvier(0, { depenses: [poste] }));
  assert.equal(suite(M()).budget, 32000); assert.equal("leger" in suite(M()), false); assert.equal(suite(Etat.relire(JSON.parse(JSON.stringify(E()))).mois["2027-01"]).budget, 32000, "retenu après une vraie relecture");
  M().depenses[0] = Bu.mettreBudget(M().depenses[0], 35000); assert.equal(suite(M()).budget, 35000, "changé à la main depuis : c’est ce choix qui compte");
});

// --- T7-4 ---------------------------------------------------------------------------------------------
test("T7-4 : sur 7 jours, le tout est la somme de ses parties", () => {
  const NOW = new Date(2027, 0, 8, 15).getTime(), a = (id, classe, nom, quantite, suivi) => ({ id, classe, nom, quantite, prix: suivi.at(-1)[1], prixAchat: suivi[0][1], depuis: "2026-06-01", maj: suivi.at(-1)[0], suivi, enveloppe: classe === "bitcoin" ? "crypto" : "cto", plateforme: "Courtier A" });
  // Alpha n'a pas de prix entre le 28 décembre et le 2 janvier. Les deux autres ont un prix le 1er janvier.
  const T = { personnes: [{ id: "p1" }], actifs: [a("n", "action", "Alpha", 10, [["2026-12-20", 16000], ["2026-12-28", 17000], ["2027-01-02", 17500], ["2027-01-08", 18000]]), a("p", "action", "Beta", 10, [["2026-12-28", 23500], ["2027-01-01", 23000], ["2027-01-08", 23200]]), a("b", "bitcoin", "Bitcoin", 0.1, [["2026-12-28", 7900000], ["2027-01-01", 7700000], ["2027-01-08", 7600000]])] };
  const tout = positions(T), r = periode(tout, "7j", NOW), part = (crypto) => periode(tout.filter((p) => (p.groupe === "crypto") === crypto), "7j", NOW, null, tout), s = part(false), c = part(true);
  assert.equal(s.g, 12000, "10 × 10 € pour Alpha, 10 × 2 € pour Beta"); assert.equal(c.g, -10000); assert.equal(r.g, 2000); assert.equal(r.g, s.g + c.g); assert.equal(r.melange, "2026-12-28", "un vieux prix de départ se dit"); assert.equal(c.melange, null);
});
test("T7-4 : l’écran et Pépite disent la même période", async () => {
  const { quand } = await import("../app/js/ecrans/periodes.js"), { dureeVraie } = await import("../app/js/pepite/semaine2-5.js"), r = { g: 100, depuis: "2026-12-28", complet: false, raison: "cours", melange: "2026-12-28" };
  assert.equal(propres(quand(r, "1m")), "en 1 mois, avec un prix du 28 décembre"); assert.equal(dureeVraie(r, "7j", "sur 7 jours"), "sur 7 jours, avec un prix du 28 décembre"); assert.equal(dureeVraie({ ...r, melange: null }, "7j", "sur 7 jours"), "depuis le 28 décembre"); assert.equal(dureeVraie({ ...r, melange: null, complet: true, raison: null }, "7j", "sur 7 jours"), "sur 7 jours");
});

// --- T7-5 ---------------------------------------------------------------------------------------------
test("T7-5 : deux prix changés ensemble, un gain par ligne avec son nom", async () => {
  const g = (id, nom, avant, apres) => ({ cle: "gain", nom: "Gain en cours", de: { id, nom }, avant, apres, ecart: apres - avant }), n = (avant, apres) => ({ cle: "net", nom: "Patrimoine net", avant, apres, ecart: apres - avant });
  const F = fusionnerEffets([[g("t", "Total", 35400, 40000), n(100, 200)], [g("a", "Air Liquide", 90000, 190000), n(200, 300)]]); assert.deepEqual(F.map((x) => [x.nom, x.avant, x.apres]), [["Gain en cours, Total", 35400, 40000], ["Patrimoine net", 100, 300], ["Gain en cours, Air Liquide", 90000, 190000]]);
  assert.deepEqual(fusionnerEffets([[g("t", "Total", 35400, 40000)], [g("t", "Total", 40000, 42000)]]).map((x) => [x.nom, x.avant, x.apres]), [["Gain en cours", 35400, 42000]], "une seule ligne : le nom reste court");
  const { executer } = await import("../app/js/pepite/actions.js"), Cerveau = await import("../app/js/services/cerveau.js"); monde("riche"); const r = executer((await Cerveau.demanderPlan("etf monde est à 520 et bitcoin à 62000", { page: "patrimoine", maintenant: new Date() })).actions), G = (r.lignes || []).filter((x) => x.cle === "gain"); assert.deepEqual(G.map((x) => [x.nom, x.avant, x.apres]), [["Gain en cours, ETF Monde", 100000, 120000], ["Gain en cours, Bitcoin", 50000, 60000]]);
});

// --- N1-13 --------------------------------------------------------------------------------------------
test("N1-13 : un crédit immobilier sans logement propose d’ajouter le logement", () => {
  const vu = (...actifs) => constats({ personnes: [{ id: "p1" }], actifs: actifs.map((a, i) => ({ id: `a${i}`, nom: a.classe, maj: "2027-01-05", ...a })), histo: [] }, { jour: "2027-01-07", tous: true }).map((x) => x.regle), credit = { classe: "credit-immo", nom: "Crédit maison", valeur: 14000000 }, livret = { classe: "livret-a", valeur: 450000 };
  const x = constats({ personnes: [{ id: "p1" }], actifs: [{ id: "a", ...credit }, { id: "b", nom: "Livret A", ...livret }], histo: [] }, { jour: "2027-01-07", tous: true }).find((y) => y.regle === "logement-manquant"); assert.match(propres(x.texte), /« Crédit maison », 140 000 € à rembourser, mais pas le bien/); assert.deepEqual(x.action, { texte: "Ajouter le logement", a: "aller", d: { v: "ajouter", g: "immobilier" } });
  assert.ok(!vu(credit, livret, { classe: "residence", valeur: 20000000 }).includes("logement-manquant"));
});
test("l’inverse : un logement et une mensualité dans le mois, sans crédit noté", () => {
  const vu = (actifs, ...charges) => constats({ personnes: [{ id: "p1" }], courant: "2027-01", mois: { "2027-01": { charges: charges.map(([nom, montant]) => ({ nom, montant })) } }, actifs: actifs.map((a, i) => ({ id: `a${i}`, nom: a.classe, maj: "2027-01-05", ...a })), histo: [] }, { jour: "2027-01-07", tous: true }).find((x) => x.regle === "credit-manquant"), toit = { classe: "residence", valeur: 21000000 };
  const x = vu([toit], ["Eau", 3000], ["Crédit immobilier", 85000]); assert.match(propres(x.texte), /« Crédit immobilier », 850 €, mais aucun crédit immobilier/); assert.deepEqual(x.action, { texte: "Ajouter le crédit", a: "actif-classe", d: { v: "credit-immo" } });
  assert.ok(vu([toit], ["Prêt maison", 70000]));
  assert.ok(!vu([toit, { classe: "credit-immo", valeur: 9000000 }], ["Crédit immobilier", 85000]), "le crédit est noté");
  for (const c of [["Crédit auto", 20000], ["Assurance prêt maison", 3000], ["Assurance habitation", 2000], ["Loyer", 70000], ["Crédit immobilier", 0]]) assert.ok(!vu([toit], c), c[0]);
  assert.ok(!vu([{ classe: "scpi", valeur: 500000 }], ["Crédit immobilier", 85000]), "une SCPI n’est pas un logement");
});
