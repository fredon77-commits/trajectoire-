// « Avec ou sans IA » : un seul toucher enlève du site tout ce qui touche à l'IA, un autre remet tout comme avant. Un robot ouvre chaque page, chaque fiche et chaque bouton pour le vérifier. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
const { visiter, PAGES, monde, E, etat, nav, faire } = await import("./robot-aide.js"), { AVEC_IA, sansIA } = await import("../app/js/sans-ia.js"), IA = await import("../app/js/services/ia.js"), Moteur = await import("../app/js/services/moteur.js");
const { garder } = await import("../app/js/services/versions.js"), { bulleVue, taire } = await import("../app/js/ui.js"), B = await import("../app/js/ecrans/bascule.js"), { cles, quetes, aVoir, aFaire } = await import("../app/js/calculs/niveaux.js"), { ROLES, CLES } = await import("../app/js/contenu/niveaux.js");
await Moteur.chargerFiches();
const PARCOURS = [["simple", "budget"], ["couple", "epargne"], ["riche", "patrimoine"]], nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f\s]+/g, " "), fin = () => { nav.feuilles = []; nav.pile = []; taire(); delete E().reglages.sansIA; };
const MOTS = /(?<![\wÀ-ÿ])(?:IA|Pépite|Claude|ChatGPT|Gemini|Mistral|Copilot|Perplexity)(?![\wÀ-ÿ])|[Bb]aguette|[Ii]ntelligence artificielle|[Cc]aptures? d’écran(?! de gains)|[Pp]hotos? et/g;
// Ce qu'un lecteur voit ou entend, sans l'interrupteur lui-même, sans la question qui le présente à l'accueil, et sans le nom d'une famille de contrats.
const lisible = (html) => html.replace(/<section class="carte aos[\s\S]*?<\/section>/g, " ").replace(/<details[^>]*>(?:(?!<\/details>)[\s\S])*Et si je ne veux pas d’IA[\s\S]*?<\/details>/g, " ").replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/\b(?:aria-label|placeholder|alt|title)="([^"]*)"/g, ">$1<").replace(/<[^>]*>/g, "|").replace(/\s+/g, " ").replace(/Abonnement IA/g, "");
const pages = (quoi) => [...Object.keys(PAGES).filter((p) => !["etape", "baguette", "accord", "actif", "portefeuille", "fiscalite-pf"].includes(p)), ...["comptes", "charges", "depenses", "revenus", "matelas"].map((v) => ["etape", { v }]), ...(quoi === "riche" ? [["actif", { v: "a1" }], ["actif", { v: "a2" }], ["portefeuille", { v: "pea" }], ["fiscalite-pf", { v: "pea" }]] : [])];
const RELIRE = new Set(["ia-bascule", "ia-remettre", "ia-change-quoi"]);

for (const [quoi, parcours] of PARCOURS) test(`sans IA, le robot ouvre tout le parcours « ${parcours} » : rien ne parle d’IA, et rien n’en appelle une`, async () => {
  let appels = 0; const source = { nom: "Claude", demander: async () => { appels++; return null; } }, trouve = new Map();
  const r = await visiter({ pages: pages(quoi), profondeur: 2, garde: (d) => !RELIRE.has(d.a), monter: () => { monde(quoi, parcours); IA.brancher(source); IA.choisir("question"); E().reglages.sansIA = true; }, voir: (html, c) => { const t = lisible(html); for (const m of t.matchAll(MOTS)) { const s = t.slice(Math.max(0, m.index - 50), m.index + 40); if (!trouve.has(s)) trouve.set(s, c.map((x) => x.a || x).join(" > ")); } for (const [, a] of html.matchAll(/data-a="([^"]+)"/g)) if (AVEC_IA.has(a)) trouve.set(`bouton ${a}`, c.map((x) => x.a || x).join(" > ")); } });
  assert.deepEqual([...trouve].slice(0, 12), []); assert.equal(appels, 0); assert.ok(r.ecrans > 500, `${r.ecrans} écrans`); IA.brancher(null); fin();
});

test("un toucher coupe l’IA, « Annuler » la remet, « Rétablir » la recoupe ; l’accord et les réglages n’ont pas bougé", () => {
  monde("simple", "budget"); IA.brancher({ nom: "Claude", demander: async () => null }); IA.choisir("question"); const avant = JSON.stringify(E().reglages); assert.ok(IA.accordee() && IA.possible());
  faire("ia-bascule", {}, null); assert.ok(sansIA() && !IA.possible() && !IA.accordee()); assert.match(nu(bulleVue()), /Sans IA : tu tiens la barre/);
  faire("bulle-annuler"); assert.equal(JSON.stringify(E().reglages), avant); assert.ok(IA.accordee()); faire("bulle-annuler"); assert.ok(sansIA());
  faire("ia-bascule", {}, null); assert.equal(JSON.stringify(E().reglages), avant); assert.ok(IA.accordee()); IA.brancher(null); fin();
});
test("le choix reste après la fermeture du site, et dans une sauvegarde", () => {
  monde("simple", "budget"); faire("ia-bascule", {}, null); const x = etat.relire(JSON.parse(JSON.stringify(E()))); assert.equal(x.reglages.sansIA, true); fin(); assert.equal(etat.relire(JSON.parse(JSON.stringify(E()))).reglages.sansIA, undefined);
});
test("aller et retour : chaque page revient exactement comme avant", () => {
  for (const [quoi, parcours] of PARCOURS) {
    monde(quoi, parcours); nav.feuilles = []; nav.pile = []; const vues = () => Object.fromEntries(["mois", "apprendre", "bilan", "plus", ...(parcours === "patrimoine" ? ["patrimoine", "dca", "frais", "impots"] : []), "revoir", "importer"].map((p) => { nav.page = p; nav.p = {}; return [p, String(PAGES[p].vue({})).replace(/(["#(])d\d+/g, "$1d")]; }));
    const avant = vues(); B.regler(true); const sans = vues(); B.regler(false); assert.deepEqual(vues(), avant); assert.notEqual(sans.mois, avant.mois); assert.match(avant.plus, /aria-checked="true"/); assert.match(sans.plus, /role="switch" aria-checked="false"/); fin();
  }
});
test("les mêmes chiffres, avec ou sans IA", () => {
  for (const [quoi, parcours] of PARCOURS) { monde(quoi, parcours); const chiffres = (p) => { nav.page = p; nav.p = {}; return [...String(PAGES[p].vue({})).matchAll(/data-n="(-?\d+)"/g)].map((x) => x[1]); }, P = ["mois", "bilan", ...(parcours === "patrimoine" ? ["patrimoine", "dca", "frais"] : [])], avant = P.map(chiffres); B.regler(true); assert.deepEqual(P.map(chiffres), avant, parcours); fin(); }
});
test("un vieux bouton d’IA touché quand même n’ouvre rien : le site le dit, et propose de la remettre", () => {
  monde("simple", "budget"); B.regler(true); for (const a of AVEC_IA) { nav.feuilles = []; nav.page = "mois"; taire(); faire(a, {}, null); assert.equal(nav.page, "mois", a); assert.equal(nav.feuilles.length, 0, a); assert.match(nu(bulleVue()), /C’est une fonction avec IA/, a); assert.match(nu(bulleVue()), /La remettre/, a); } fin();
});
test("couper l’IA ferme ce qui en venait : la fiche de Pépite, et la page de la baguette", async () => {
  monde("simple", "budget"); nav.feuilles = []; nav.page = "baguette"; B.regler(true); assert.equal(nav.page, "mois"); fin();
  monde("simple", "budget"); await Moteur.charger(); nav.page = "mois"; faire("pepite", {}, null); assert.ok(nav.feuilles.some((f) => f.cle === "pepite" && !f.sort)); B.regler(true); assert.ok(!nav.feuilles.some((f) => f.cle === "pepite" && !f.sort)); fin();
});
test("les niveaux et le coffre restent à portée : assez de quêtes sans la baguette, dans chaque parcours et pour chaque rôle", () => {
  const faut = CLES.find((c) => c.id === "curiosite").sur;
  for (const [quoi, parcours] of PARCOURS) { monde(quoi, parcours); B.regler(true); for (const r of [null, ...ROLES.map((x) => x.id)]) { E().chemin.role = r; assert.ok(quetes(E()).length >= faut, `${parcours}, ${r}`); assert.ok(![...aVoir(E()), ...aFaire(E(), 20)].some((q) => q.id === "baguette")); } fin(); }
  monde("simple", "budget"); E().chemin.escales = { baguette: "2026-12-20" }; const n = (e) => cles(e).find((k) => k.id === "curiosite").n, avant = n(E()); B.regler(true); assert.equal(n(E()), avant, "une quête faite reste comptée"); assert.ok(!aVoir(E()).some((q) => q.id === "baguette")); fin();
});
test("la loupe sans IA : les gestes et les questions de tous les jours répondent, et « ia » mène à l’interrupteur", async () => {
  const R = await import("../app/js/ecrans/recherche.js"), taper = (q) => { nav.page = "recherche"; nav.p = { v: "" }; faire("rech-q", {}, { value: q }); return R.recherche(); };
  for (const [quoi, parcours] of PARCOURS) {
    monde(quoi, parcours); const retour = etat.photo(); etat.maj((e) => { e.mois[e.courant].charges[1].montant += 500; }); garder(retour, { quoi: "Un remplissage" }); B.regler(true); await Moteur.charger(); assert.match(nu(taper("ia")), /Avec ou sans IA/); assert.match(nu(taper("revenir en arrière")), /Revenir à la version précédente/);
    for (const q of ["découvert", "solde", "noter une dépense", "abonnement", "importer", "sauvegarde", "impôts", "loyer", ...(parcours === "budget" ? [] : ["livret A"]), ...(parcours === "patrimoine" ? ["PEA", "dividende", "frais"] : [])]) { const t = taper(q); assert.doesNotMatch(nu(t), /Rien trouvé/, `${parcours} ${q}`); assert.equal(lisible(t).match(MOTS), null, `${parcours} ${q}`); assert.ok(![...t.matchAll(/data-a="([^"]+)"/g)].some((x) => AVEC_IA.has(x[1])), `${parcours} ${q}`); } fin();
  }
  await Moteur.charger();
});
test("les mots cherchés, sans modèle : la bonne fiche d’abord, rien pour une question hors sujet, rien qui parle d’IA", async () => {
  monde("simple", "epargne"); B.regler(true); const { chercher } = await import("../app/js/services/mots-cherches.js");
  for (const [q, r] of [["comment éviter le découvert ?", /découvert/i], ["c’est quoi un livret A", /livret A/i], ["résilier mon abonnement", /abonnement|résili/i], ["importer un relevé", /relev|import/i]]) { const L = chercher(q, 3); assert.ok(L.length, q); assert.match(`${L[0].q} ${L[0].r}`, r, q); }
  for (const q of ["recette de crêpes bretonnes", "zzzz", ""]) assert.deepEqual(chercher(q, 3), [], q); for (const q of ["pépite", "baguette magique", "intelligence artificielle", "claude"]) for (const f of chercher(q, 12)) assert.doesNotMatch(f.q, MOTS, q); fin();
});
test("un papier en image est refusé avec une sortie, et un PDF se lit toujours", async () => {
  const { lirePapiers, brancher } = await import("../app/js/services/papiers.js"); let lus = 0; brancher({ lire: async () => { lus++; return []; } }); monde("simple", "budget"); B.regler(true);
  const [r] = await lirePapiers([new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])])]); assert.match(r.erreur, /Sans IA, je ne lis pas les images\. Prends plutôt ce papier en PDF/); assert.equal(lus, 0); B.regler(false); await lirePapiers([new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])])]); assert.equal(lus, 1); brancher(null); fin();
});
test("l’interrupteur se trouve dès le choix du parcours, en haut de Plus, et il dit ce qui change", () => {
  monde("simple", "budget"); for (const p of ["choix", "plus"]) { nav.page = p; nav.p = {}; assert.equal(String(PAGES[p].vue({})).split('data-a="ia-bascule"').length - 1, 1, p); } faire("ia-change-quoi", {}, null); const t = nu(nav.feuilles.at(-1).vue()); assert.match(t, /Remplir/); assert.match(t, /Les calculs Les mêmes Les mêmes/); assert.match(t, /Tes chiffres ne bougent pas/); fin();
});
test("rien ne promet trop : ni « 100 % », ni « garanti », ni jugement sur le choix", () => {
  monde("simple", "budget"); for (const sans of [false, true]) { B.regler(sans); const t = nu(B.carteBascule()); faire("ia-change-quoi", {}, null); const f = nu(nav.feuilles.at(-1).vue()); assert.doesNotMatch(t + f, /100\s?%|garanti|sécurisé|anonyme|dommage|recommandé|mieux/i); nav.feuilles = []; } fin();
});
test("aucune page ne casse, avec ou sans IA", async () => {
  await Moteur.chargerTard(); for (const [quoi, parcours] of PARCOURS) for (const sans of [false, true]) { monde(quoi, parcours); if (sans) E().reglages.sansIA = true; const P = await import("./robot-aide.js").then((m) => m.PAGES); for (const p of pages(quoi)) { const [nom, d] = [p].flat(); nav.page = nom; nav.p = d || {}; nav.pile = []; let t = null; try { t = P[nom].vue(nav.p); } catch (e) { assert.fail(`${quoi}, ${nom}${sans ? ", sans IA" : ""} : ${e.message}`); } assert.equal(typeof t, "string", nom); } fin(); }
  monde("riche", "patrimoine"); nav.page = "ajouter"; nav.p = {}; const vue = () => PAGES.ajouter.vue({}); assert.match(vue(), /Captures d’écran, PDF/); E().reglages.sansIA = true; assert.match(vue(), /Qu’est-ce que tu ajoutes/); assert.doesNotMatch(vue(), /Captures d’écran/); fin();
});
