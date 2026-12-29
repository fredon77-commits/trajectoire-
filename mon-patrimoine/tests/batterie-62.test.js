// Les défauts trouvés par la batterie d'essais de la 6.2 : chaque test échouait avant sa correction. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 24, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js");
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => []; document.querySelector ??= () => null; document.body ??= { append() {} }; globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { faire, nav, taire } = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Plan = await import("../app/js/ecrans/plan.js"), Sim = await import("../app/js/ecrans/simuler.js"), Bu = await import("../app/js/calculs/budget.js");
const { simuler } = await import("../app/js/calculs/effets.js"), { synthese, photographier } = await import("../app/js/calculs/patrimoine.js"), { ajuster } = await import("../app/js/calculs/repartition.js"), { valoriser } = await import("../app/js/calculs/mouvements.js"), Cerveau = await import("../app/js/services/cerveau.js");
const nu = (s) => propres(String(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${n / 100} € `).replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"')).replace(/\s+/g, " ").trim(), feuille = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "");
const el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} }, querySelector: () => null }), querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10));
const OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "cc", ...x }), P = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: ops.map((montant, i) => ({ id: id + i, note: "", date: "2026-12-10", montant })) });
const mois = (cle, x = {}) => ({ ...Bu.moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000 }], etapes: { ...OK }, genere: +new Date(2026, 11, 2), matelas: 0, ...x });
const poser = (parcours, courant, ...T) => { monde("vide", parcours); E().mois = Object.fromEntries(T.map((m) => [m.cle, m])); E().courant = courant; nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; taire(); };

// --- l'argent d'un portefeuille ------------------------------------------------------------------------
test("plusieurs dividendes et ventes du mois, notés dans n’importe quel ordre : aucun euro ne disparaît", () => {
  const JOUR = "2026-12-24"; let n = 0; const o = () => ({ jour: JOUR, id: () => `t${n++}` });
  for (const ordre of [[0, 1, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]]) {
    const e = { parcours: "patrimoine", personnes: [{ id: "p1", nom: "Alex" }], reglages: {}, mois: {}, courant: null, histo: [], actifs: [{ id: "a", classe: "action", nom: "Société Alpha", quantite: 20, prix: 5000, prixAchat: 4000, valeur: null, cout: null, enveloppe: "pea", plateforme: "Courtier A", depuis: "2026-02-01", maj: "2026-11-30" }] };
    const G = [{ type: "revenu", actif: "a", montant: 10000, date: "2026-12-01" }, { type: "revenu", actif: "a", montant: 5000, date: "2026-12-10" }, { type: "vente", actif: "a", quantite: 2, prix: 5000, date: "2026-12-15" }];
    for (const i of ordre) { const s = simuler(e, G[i], o()); assert.ok(s.ok, JSON.stringify([s.manque, s.refus])); assert.ok(!s.alertes.some((a) => a.cle === "deja-compte"), "personne n’a recopié ce montant"); s.appliquer(e); photographier(e.actifs, JOUR); }
    const c = e.actifs.find((a) => a.classe === "especes-titres"); assert.equal(c.valeur, 25000, ordre.join()); assert.equal(synthese(e.actifs).net, 115000);
    const f = simuler(e, { type: "frais", actif: c.id, montant: 300, date: "2026-12-05" }, o()); assert.ok(f.ok); f.appliquer(e); assert.equal(e.actifs.find((a) => a.id === c.id).valeur, 24700, "des frais plus anciens se retirent aussi");
    // La personne recopie le vrai montant : ce qui est plus ancien y est déjà.
    Object.assign(e.actifs.find((a) => a.id === c.id), valoriser(e.actifs.find((a) => a.id === c.id), 30000, JOUR)); delete e.actifs.find((a) => a.id === c.id).compte; const g = simuler(e, { type: "revenu", actif: "a", montant: 700, date: "2026-12-20" }, o()); assert.ok(g.alertes.some((a) => a.cle === "deja-compte"));
  }
  assert.equal("compte" in valoriser({ id: "c", classe: "especes-titres", valeur: 5, compte: true }, 10, "2026-12-24"), false, "un montant écrit par la personne n’est plus un montant calculé");
});

// --- le plan de versements -----------------------------------------------------------------------------
const ligne = (id, nom, enveloppe, montant, x = {}) => ({ id, nom, enveloppe, plateforme: "", montant, fixe: true, fait: false, actif: null, ...x });
test("« Ajuster » garde les proportions choisies, et remplit une ligne encore vide", () => {
  const V = (montant, ...M) => ajuster({ montant, lignes: M.map((m, i) => ({ id: `${i}`, nom: "x", enveloppe: "cto", montant: m })) }).lignes.map((l) => l.montant);
  assert.deepEqual(V(50000, 30000, 10000), [37500, 12500]); assert.deepEqual(V(70000, 30000, 10000), [52500, 17500]); assert.deepEqual(V(50000, 30000, 0), [30000, 20000]); assert.deepEqual(V(50000, 0, 0), [25000, 25000]); assert.deepEqual(V(20000, 30000, 0), [20000, 0]);
});
test("un plan préparé avec l’ancienne règle « une part chaque mois » revient au montant de la personne", () => {
  const p = { montant: 60900, rythme: "deux", mensuel: 52500, valide: true, lignes: [ligne("a", "ETF Monde", "pea", 40600), ligne("b", "Fonds en euros", "assurance-vie", 20300)] }, q = Bu.reporterPlan(p, "2026-12", "2027-01");
  assert.deepEqual([q.montant, q.lignes.map((l) => l.montant), q.rythme, "mensuel" in q], [60900, [40600, 20300], "mois", false]);
});
test("plan vide : on ajoute un support, il n’y a rien à valider", () => { monde("riche"); M().plan = { montant: 20000, ecrit: true, valide: false, lignes: [] }; nav.page = "plan"; const t = Plan.plan(); assert.match(t, /data-a="plan-ligne-neuve"[^>]*>.*Nouveau support/s); assert.doesNotMatch(t, /plan-valider|aria-disabled/); });
test("deux lignes du même PEA partagent un seul plafond, et la check-list prévient aussi", () => {
  monde("riche"); E().actifs = [{ id: "p", classe: "pea", nom: "PEA", enveloppe: "pea", plateforme: "Courtier A", valeur: 14900000, cout: 14900000 }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 2295000 }]; const lignes = [ligne("a", "ETF Monde", "pea", 60000), ligne("b", "ETF Europe", "pea", 60000), ligne("c", "Livret A", "livret", 10000)];
  M().plan = { montant: 130000, valide: false, lignes }; nav.feuilles = []; const detail = (v) => { faire("dca-ligne", { v }); return feuille(); }; assert.match(nu(Plan.plan()), /PEA 2 supports 1 200 € ETF Monde € ETF Europe € Avec « ETF Monde », tu dépasses le plafond : il ne reste que 1 000 € en tout sur ton PEA\. .*Livret Livret A € Le plafond de versements est déjà atteint\./); let t = detail("b"); assert.match(t, /Avec « ETF Monde », tu dépasses le plafond : il ne reste que 1000 € en tout sur ton PEA|Avec « ETF Monde », tu dépasses le plafond : il ne reste que 1 000 € en tout sur ton PEA/); assert.match(detail("c"), /Le plafond de versements est déjà atteint/);
  M().plan.valide = true; assert.match(detail("c"), /Le plafond de versements est déjà atteint\. Touche « Modifier la répartition »/); assert.match(detail("b"), /en tout sur ton PEA\. Touche « Modifier la répartition »/); lignes[1].montant = 40000; assert.doesNotMatch(detail("b"), /en tout sur ton PEA/);
});
test("un support « Crypto » se range tout seul en crypto", () => { monde("riche"); M().plan = { montant: 20000, ecrit: true, valide: false, lignes: [] }; faire("plan-ligne-neuve"); faire("pl-nom-mettre", { v: "Crypto" }); faire("pl-autre"); assert.match(nav.feuilles.at(-1).vue(), /puce on" data-a="pl-env" data-v="crypto"/); });

// --- d'un mois à l'autre -------------------------------------------------------------------------------
const depart = (x = {}) => mois("2026-12", { genere: null, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, charges: [L("l", "Loyer", 60000, { etat: "inclus" })], depenses: [P("c", "Courses", 5000)], revenus: [L("s", "Salaire", 170000, { etat: "inclus" })], ...x });
test("premier mois : choisir janvier n’emporte pas ce qui a été rempli pour décembre", () => {
  le(2026, 12, 27); poser("budget", "2026-12", depart()); assert.match(Mois.mois(), /data-a="mois-cle" data-v="2027-01"/); faire("mois-cle", { v: "2027-01" });
  assert.deepEqual(Object.keys(E().mois).sort(), ["2026-12", "2027-01"]); assert.equal(E().mois["2026-12"].comptes[0].solde, 100000); assert.equal(E().courant, "2027-01"); assert.equal(M().comptes[0].solde, null, "le solde de janvier est à redonner"); assert.ok(M().charges.every((c) => c.etat === "avenir")); assert.ok(M().revenus.every((r) => !r.etat)); assert.deepEqual(M().etapes, {});
  poser("budget", "2026-12", { ...Bu.moisVide("2026-12"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], depenses: [P("c", "Courses", null)] }); faire("mois-cle", { v: "2027-01" }); assert.deepEqual(Object.keys(E().mois), ["2027-01"], "rien de rempli : le mois change simplement");
});
const deuxMois = (parcours = "epargne", x = {}) => { le(2026, 12, 28); poser(parcours, "2026-12", mois("2026-12", { charges: [L("e", "Électricité", 7450), L("l", "Loyer", 60000, { etat: "inclus" })], depenses: [P("c", "Courses", 5000)], revenus: [L("s", "Salaire", 170000, { etat: "inclus" })], ...x })); faire("nouveau-mois", { v: "2027-01" }); };
const generer = (solde = 87550) => { M().etapes = { ...OK }; M().comptes.forEach((c) => { c.solde ??= solde; c.soldeLe = "2026-12-28"; }); M().genere = Date.now(); M().revenus.forEach((r) => { r.etat = "avenir"; }); };
test("l’épargne gelée en décembre ne se retire qu’une fois en janvier", () => {
  deuxMois("epargne", { gel: 10000 }); nav.page = "etape"; nav.p = { v: "comptes" }; generer(); const avant = Etat.B().finApres; nav.page = "mois"; assert.match(nu(Mois.mois()), /Tu gardes tes 100 € de côté/);
  faire("gel-garder", { v: 10000 }); assert.equal(Etat.B().finApres, avant - 10000); assert.equal(Etat.B().finApres, 87550 + 170000 - 7450 - 60000 - 5000 - 10000);
});
test("janvier préparé en décembre : pas de solde inventé, on prépare le reste, et le solde se recopie le moment venu", () => {
  deuxMois("budget"); nav.page = "etape"; nav.p = { v: "comptes" }; const v = nu(Etapes.etape()); assert.match(v, /Tu les recopieras le moment venu/); assert.match(v, /Janvier n’a pas encore commencé Prépare tes charges/); assert.doesNotMatch(v, /estimation|Partir de/i); assert.equal(M().comptes[0].solde, null);
});
test("une charge ajoutée, corrigée ou supprimée à la main suit dans le mois déjà préparé", () => {
  const janvier = () => E().mois["2027-01"].charges, voir = (nom) => janvier().find((c) => c.nom === nom)?.montant, ici = () => { E().courant = "2026-12"; nav.page = "etape"; nav.p = { v: "charges" }; };
  deuxMois("budget"); generer(); ici(); faire("ligne-neuve", { l: "charges", ou: "cc" }); faire("f-nom", {}, el("Internet")); faire("f-montant", {}, el("29,99")); faire("f-ok", {}, el()); assert.equal(voir("Internet"), 2999); assert.equal(janvier().find((c) => c.nom === "Internet").etat, "avenir");
  faire("ligne-ouvrir", { l: "charges", v: "e" }); faire("f-montant", {}, el("90")); faire("f-ok", {}, el()); assert.equal(voir("Électricité"), 9000); assert.equal(E().mois["2026-12"].charges.find((c) => c.id === "e").montant, 9000);
  for (const t of ["", "9", "95", "95,5"]) faire("ligne-montant", { l: "charges", v: "e" }, el(t)); assert.equal(voir("Électricité"), 9550, "au clavier, dans la liste"); janvier().find((c) => c.id === "e").montant = 4000; faire("ligne-montant", { l: "charges", v: "e" }, el("97")); assert.equal(voir("Électricité"), 4000, "un montant choisi pour janvier reste le sien");
  const net = janvier().find((c) => c.nom === "Internet").id; Etapes.ligneSuppr("charges", net); assert.equal(voir("Internet"), undefined); faire("ligne-neuve", { l: "charges", ou: "cc" }); faire("f-nom", {}, el("Amende")); faire("f-montant", {}, el("35")); faire("f-unefois"); faire("f-ok", {}, el()); assert.equal(voir("Amende"), undefined, "seulement ce mois-ci");
  assert.equal(voir("Loyer"), 60000);
});
test("retirer une personne en janvier laisse son prénom en décembre", () => {
  deuxMois("budget", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000 }, { id: "ck", personne: "p2", nom: "Compte courant", solde: 20000 }] }); E().personnes = [{ id: "p1", nom: "Nora", couleur: 1 }, { id: "p2", nom: "Karim", couleur: 2 }, { id: "p3", nom: "Lou", couleur: 3 }];
  faire("personne-suppr", { v: "p2" }); assert.equal(Etat.compteNom("ck", E().mois["2026-12"]), "Karim · Compte courant"); assert.ok(!E().mois["2027-01"].comptes.some((c) => c.id === "ck"));
});

// --- les mots ------------------------------------------------------------------------------------------
test("« je suis dans le vert ? » parle du mois en « Mon budget »", async () => {
  monde("simple", "budget"); for (const q of ["je suis dans le vert ?", "on est dans le vert ?"]) { const r = await Cerveau.demanderPlan(q, { essai: true }), t = r.texte || JSON.stringify(r.actions || ""); assert.doesNotMatch(t, /gain|parcours/, q); assert.match(t, /reste|vert/, q); }
});
test("« Mon budget » : ni placement dans les exemples de Starflit, ni « livret » dans les revenus", async () => {
  const { starflit } = await import("../app/js/ecrans/starflit.js"); monde("simple", "budget"); assert.doesNotMatch(nu(starflit()), /\bpea\b|bourse|placement/i); monde("simple", "patrimoine"); assert.match(nu(starflit()), /cest koi un pea/);
  monde("simple", "epargne"); faire("repris-neuf"); faire("repris-montant", {}, el("60")); faire("repris-ok", {}, el()); assert.doesNotMatch(M().revenus.map((r) => r.nom).join(), /livret/i);
});
// --- import et affichage --------------------------------------------------------------------------------
test("la sauvegarde ou l’export de l’appli, donnés comme un relevé : rien d’importé, et le bon chemin est dit", async () => {
  const { lireReleve } = await import("../app/js/calculs/import.js"), { texteCsv, lignesExport } = await import("../app/js/calculs/tableau-export.js"), oct = (t) => new TextEncoder().encode(t); monde("riche");
  for (const [t, nom] of [[JSON.stringify(E(), null, 1), "mon-cap.json"], [JSON.stringify(E()), "x.json"], [texteCsv(lignesExport(E(), { jour: "2026-12-24" })), "mon-cap.csv"]]) { const r = await lireReleve(oct(t), nom); assert.equal(r.ok, false); assert.equal(r.nous, true); assert.match(r.erreur, /Restaurer une sauvegarde/); assert.equal(r.tableau, null); }
  const r = await lireReleve(oct('[{"date":"2026-12-05","label":"MARCHE","amount":-25.4},{"date":"2026-12-06","label":"SALAIRE","amount":1800}]'), "banque.json"); assert.ok(!r.nous, "un vrai export JSON de banque se lit toujours");
});
test("un nom sans espace peut se couper, sans toucher aux attributs, aux champs ni aux signes échappés", async () => {
  const { secable } = await import("../app/js/ui.js"); assert.equal(secable("<b>AMUNDI_MSCI_WORLD_SWAP</b>"), "<b>AMUNDI_MSC<wbr>I_WORLD_SW<wbr>AP</b>");
  for (const t of ['<b data-k="AMUNDI_MSCI_WORLD_SWAP">Électricité</b>', "<textarea>AMUNDI_MSCI_WORLD_SWAP</textarea>", '<path d="M4,5h16M4,12h16M4,19h16v3"/>', "<b>Remboursement mutuelle</b>"]) assert.equal(secable(t), t);
  assert.doesNotMatch(secable("<b>AAAAAAA&amp;AAAAAAAAAAAA&#39;AAAAAA</b>"), /&[a-z\d#]*<wbr>/);
});
test("une charge annuelle : la personne choisit le mois où elle tombe, et elle ne compte que ce mois-là", () => {
  deuxMois("budget"); generer(); E().courant = "2026-12"; nav.page = "etape"; nav.p = { v: "charges" }; faire("ligne-neuve", { l: "charges", ou: "cc" }); faire("f-nom", {}, el("Assurance habitation")); faire("f-montant", {}, el("180")); faire("f-rythme", { o: "12" });
  const f = nu(nav.feuilles.at(-1).vue()); assert.match(f, /La prochaine fois/); assert.match(f, /décembre 2026/i); assert.match(f, /mars 2027/i); faire("f-du", {}, { value: "2027-03" }); faire("f-ok", {}, el());
  const m = E().mois["2026-12"]; assert.equal(m.charges.some((c) => c.nom === "Assurance habitation"), false, "elle ne compte pas en décembre"); assert.equal(m.dort.charges.find((c) => c.nom === "Assurance habitation").du, "2027-03"); assert.match(nu(Etapes.etape()), /Pas ce mois-ci \(1\)/); assert.equal(E().mois["2027-01"].charges.some((c) => c.nom === "Assurance habitation"), false);
  assert.equal(Bu.moisSuivant(E().mois["2027-01"], "2027-02").charges.some((c) => c.nom === "Assurance habitation"), false); const mars = Bu.moisSuivant(Bu.moisSuivant(E().mois["2027-01"], "2027-02"), "2027-03"); assert.equal(mars.charges.find((c) => c.nom === "Assurance habitation")?.montant, 18000, "et revient en mars");
});
