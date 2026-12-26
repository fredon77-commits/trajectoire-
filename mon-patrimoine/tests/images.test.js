// Lire des captures d'écran et des photos : jamais sans un oui, chaque chose dans son compte, rien de perdu en silence. L'œil est faux, tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), { plus } = await import("../app/js/ecrans/plus.js");
const Oeil = await import("../app/js/services/oeil.js"), { morceaux } = await import("../app/js/services/images.js"), { ranger, jourVu, isinJuste, chiffre } = await import("../app/js/calculs/lecture/vu.js"), { source, reparer } = await import("../outils/beta/oeil.js"), { auj, relire } = await import("../app/js/etat.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer()), J = auj();
const F = (name, n = 0) => { const b = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, n]); return { name, size: b.length, arrayBuffer: async () => b.buffer.slice(0) }; };
const attendre = async () => { for (let i = 0; i < 300 && (i < 4 || /imp-attente/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 15)); };
const partir = (v = "releve") => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v }; faire("imp-autre"); }, donner = async (L) => { faire("imp-fichier", {}, { files: L, value: "" }); await attendre(); }, lire = async () => { faire("imp-im-lire"); await attendre(); };
const APPELS = [], poser = (rep, max = 20) => { APPELS.length = 0; Oeil.brancher({ nom: "Claude", limites: async () => (max ? { max } : null), lire: async (images, o) => { APPELS.push(images.length); const r = typeof rep === "function" ? await rep(images, o, APPELS.length) : rep; if (r instanceof Error) throw r; return r; } }); };
const refus = (code) => Object.assign(new Error(code), { code });
const TR = { images: [1, 2], etablissement: "Trade Republic", devise: "EUR", total: 1500, especes: 100, lignes: [{ nom: "Monde Exemple (Acc)", type: "etf", valeur: 1000, gain_pct: 25 }, { nom: "Société Exemple", type: "action", valeur: 400, gain_pct: -20 }, { nom: "Monde Exemple (Acc)", valeur: 1000 }] };
const BANQUE = { images: [1], etablissement: "Banque Test", comptes: [{ nom: "Compte courant", type: "courant", numero_fin: "1234", solde: 812.5, operations: [{ date: J, libelle: "BOULANGERIE TEST", montant: -6.8 }, { date: J, libelle: "SUPERMARCHE TEST", montant: -54.3 }, { date: "2099-01-05", libelle: "LOYER A VENIR", montant: -700 }] }] };

test("sans œil branché, une image reste refusée comme avant ; avec, rien ne part sans un oui", async () => {
  Oeil.brancher(null); monde("simple", "patrimoine"); partir("portefeuille"); await donner([F("a.jpg")]); assert.match(dit(), /photo ou une image/); assert.doesNotMatch(dit(), /Choisir des photos/);
  poser({ documents: [TR] }); partir("portefeuille"); assert.match(dit(), /Choisir des photos ou des captures/); assert.match(dit(), /Photos et captures/); await donner([F("a.jpg"), F("b.jpg", 1)]);
  assert.match(dit(), /Tes images/); assert.match(dit(), /J’accepte que Mon Cap envoie mes photos et PDF scannés à Claude \(Anthropic, États-Unis\)/); assert.match(dit(), /Non, ne rien envoyer/); assert.equal(APPELS.length, 0, "rien n’est parti");
  faire("imp-im-non"); assert.equal(APPELS.length, 0); assert.equal(E().reglages.photos, undefined); assert.match(dit(), /a\.jpg, b\.jpg Je n’ai rien envoyé, donc rien lu/);
});
test("deux captures d’un courtier : un seul compte, le bon, chaque ligne une fois, le prix payé calculé", async () => {
  poser({ documents: [TR] }); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("Screenshot_1_TradeRepublic.jpg"), F("Screenshot_2_TradeRepublic.jpg", 1)]); await lire();
  assert.deepEqual(APPELS, [2], "les deux images partent ensemble"); assert.deepEqual(E().reglages.photos, { oui: true, le: J, v: Oeil.VERSION }); assert.match(dit(), /Tes placements/); assert.match(dit(), /3 nouvelles lignes/); assert.match(dit(), /Lu sur une image/); assert.match(importer(), /class="puce on" aria-pressed="true" data-a="imp-env" data-v="cto"/);
  faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => [a.nom, a.classe, a.enveloppe, a.plateforme, a.valeur, a.cout]), [["Monde Exemple (Acc)", "etf", "cto", "Trade Republic", 100000, 80000], ["Société Exemple", "action", "cto", "Trade Republic", 40000, 50000], ["Espèces Compte-titres", "especes-titres", "cto", "Trade Republic", 10000, null]].map((x, i) => (i === 2 ? [E().actifs[2].nom, ...x.slice(1)] : x)));
  // La fois suivante : l'accord vaut encore, un seul bouton, et rien n'est compté deux fois.
  partir("portefeuille"); await donner([F("c.jpg")]); assert.doesNotMatch(dit(), /J’accepte que/); assert.match(dit(), /Lire mon image avec Claude/); await lire(); assert.match(dit(), /Rien n’a changé|C’est à jour/);
});
test("un compte noté en un seul montant, puis son détail : le même argent n’est jamais compté deux fois", async () => {
  poser({ documents: [TR] }); monde("simple", "patrimoine"); E().actifs = [{ id: "g1", classe: "cto", nom: "Compte-titres", valeur: 150000, cout: null, enveloppe: "cto", plateforme: "", maj: J, ops: [{ id: "r1", d: J, t: "revenu", montant: 500 }] }]; partir("portefeuille"); await donner([F("a.jpg"), F("b.jpg", 1)]); await lire();
  assert.match(dit(), /déjà noté en un seul montant/); assert.match(dit(), /C’est le même argent \?/); assert.match(dit(), /Réponds d’abord en haut/); faire("imp-lignes-ok"); assert.equal(E().actifs.length, 1, "rien n’est écrit sans la réponse");
  faire("imp-l-double", { v: "g1", o: "oui" }); faire("imp-lignes-ok"); const g = E().actifs.find((a) => a.id === "g1"); assert.equal(g.valeur, 0); assert.equal(g.ops.length, 1, "le dividende reste"); assert.equal(E().actifs.reduce((t, a) => t + (a.valeur || 0), 0), 150000);
  monde("simple", "patrimoine"); E().actifs = [{ id: "g2", classe: "cto", nom: "Compte-titres", valeur: 150000, enveloppe: "cto", plateforme: "Autre Courtier", maj: J }]; partir("portefeuille"); await donner([F("a.jpg")]); await lire(); assert.doesNotMatch(dit(), /C’est le même argent/, "un autre courtier est un autre compte"); faire("imp-lignes-ok"); assert.equal(E().actifs.length, 4);
});
test("un écran d’accueil de banque : le compte courant dans le mois, le PEA et l’assurance vie dans le patrimoine", async () => {
  poser({ documents: [{ images: [1], etablissement: "Banque Test", comptes: [...BANQUE.comptes, { nom: "PEA", type: "pea", solde: 5000 }, { nom: "Assurance vie Horizon", type: "assurance-vie", solde: 12000 }, { nom: "Prêt auto", type: "credit", solde: -4000 }] }] });
  monde("simple", "patrimoine"); E().actifs = [{ id: "p1", classe: "pea", nom: "Mon PEA", valeur: 480000, enveloppe: "pea", plateforme: "", maj: "2025-01-10" }]; const n = E().actifs.length; partir(); await donner([F("accueil.png")]); await lire();
  assert.match(dit(), /Ton relevé/); assert.match(dit(), /2 opérations/); assert.doesNotMatch(dit(), /LOYER A VENIR/); const g = importer().match(/data-a="imp-compte" data-g="([^"]+)" data-v="([^"]+)"/); if (g) faire("imp-compte", { g: g[1], v: M().comptes[0].id }); faire("imp-ok", {}, null);
  assert.equal(nav.page, "importer"); assert.match(dit(), /Le total de tes comptes|2 lignes/); assert.match(dit(), /Mon PEA/, "le PEA déjà noté est reconnu, pas ajouté une deuxième fois"); faire("imp-lignes-ok"); assert.equal(E().actifs.length, n + 1); assert.deepEqual([E().actifs.find((a) => a.id === "p1").valeur, E().actifs.at(-1).valeur, E().actifs.at(-1).classe], [500000, 1200000, "assurance-vie"]);
});
test("le total d’un compte déjà détaillé ligne par ligne est mis de côté", async () => {
  poser({ documents: [{ images: [1], etablissement: "Banque Test", comptes: [{ nom: "PEA", type: "pea", solde: 5000 }] }] }); monde("simple", "patrimoine"); E().actifs = [{ id: "e1", classe: "etf", nom: "ETF Exemple", quantite: 10, prix: 5000, prixAchat: 4000, enveloppe: "pea", plateforme: "", maj: J }]; partir("portefeuille"); await donner([F("accueil.png")]); await lire(); assert.match(dit(), /J’ai déjà le détail de ce compte/); assert.match(dit(), /Rien à ajouter/);
});
test("un chiffre mal lu se corrige avant d’ajouter", async () => {
  poser({ documents: [{ images: [1], etablissement: "Trade Republic", lignes: [{ nom: "Société Exemple", type: "action", quantite: 2, valeur: 400, gain_pct: 25 }] }] }); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("a.jpg")]); await lire();
  const v = importer().match(/data-a="imp-l" data-v="([^"]+)"/)[1]; faire("imp-l", { v }); faire("imp-l-corr", { v, o: "quantite" }, { value: "4" }); faire("imp-l-corr", { v, o: "valeur" }, { value: "440,00" }); faire("imp-l-corr", { v, o: "prixAchat" }, { value: "90" }); faire("imp-l-fini"); faire("imp-lignes-ok"); const a = E().actifs[0]; assert.deepEqual([a.quantite, a.prix, a.prixAchat], [4, 11000, 9000]);
});
test("dans le parcours budget, une capture de placements est expliquée, une capture de banque est rangée", async () => {
  poser((i) => ({ documents: i.length === 1 ? [BANQUE] : [{ ...TR, images: [1] }, { ...BANQUE, images: [2] }] })); monde("simple", "budget"); E().abo = { actif: true, formule: "mensuel" }; partir(); await donner([F("bourse.jpg"), F("banque.jpg", 1)]); await lire(); assert.match(dit(), /bourse\.jpg C’est une liste de placements/); assert.match(dit(), /2 opérations/);
});
test("aucune image n’est perdue en silence : illisible, refusée, limite atteinte, arrêt", async () => {
  monde("simple", "patrimoine"); E().actifs = []; E().reglages.photos = { oui: true, le: J, v: Oeil.VERSION };
  poser({ documents: [{ ...TR, images: [1] }], illisibles: [2] }); partir("portefeuille"); await donner([F("bon.jpg"), F("chat.jpg", 1)]); await lire(); assert.match(dit(), /chat\.jpg Je n’y vois ni compte, ni opération, ni placement/); assert.match(dit(), /3 lignes dans bon\.jpg/);
  poser(refus("not_granted")); partir("portefeuille"); await donner([F("a.jpg")]); await lire(); assert.match(dit(), /Rien n’a été lu/); assert.match(dit(), /Réessayer/); assert.equal(APPELS.length, 1, "jamais de nouvel essai tout seul");
  poser((i, o, n) => (n === 1 ? refus("invalid_json") : { documents: [{ ...TR, images: [1] }] })); partir("portefeuille"); await donner([F("a.jpg"), F("b.jpg", 1)]); await lire(); assert.deepEqual(APPELS, [2, 1, 1], "une réponse abîmée : une par une, une seule fois");
  poser((i, o, n) => (n > 2 ? refus("rate_limited") : { documents: [{ ...TR, images: [1, 2, 3, 4] }] })); partir("portefeuille"); await donner(Array.from({ length: 13 }, (_, i) => F(`p${i}.jpg`, i))); await lire(); assert.match(dit(), /limite de ton compte Claude/); assert.match(dit(), /2 documents|Rangé dans tes comptes/);
  poser((i, o) => new Promise((ok, ko) => o.signal.addEventListener("abort", () => ko(refus("cancelled"))))); partir("portefeuille"); await donner([F("a.jpg")]); faire("imp-im-lire"); await new Promise((ok) => setTimeout(ok, 30)); assert.match(dit(), /Je regarde ton image/); faire("imp-im-stop"); await attendre(); assert.match(dit(), /Ton image/); assert.doesNotMatch(dit(), /Rien n’a été lu/);
  poser({ documents: [] }, 0); partir("portefeuille"); await donner([F("a.jpg")]); await lire(); assert.match(dit(), /Claude ne peut pas lire d’images ici/); assert.equal(APPELS.length, 0);
});
test("l’accord vaut un an, se retire dans Plus, et un réglage abîmé ne vaut pas un oui", () => {
  poser({ documents: [] }); monde("simple", "patrimoine"); assert.equal(Oeil.accord(), false); Oeil.accorder(true); assert.equal(Oeil.accord(), true); assert.match(nu(plus()), /Faire lire mes images/); faire("pep-photos"); assert.equal(Oeil.accord(), false); assert.doesNotMatch(nu(plus()), /Faire lire mes images/);
  E().reglages.photos = { oui: true, le: "2024-01-01", v: Oeil.VERSION }; assert.equal(Oeil.accord(), false); E().reglages.photos = { oui: true, le: J, v: 0 }; assert.equal(Oeil.accord(), false);
  const x = JSON.parse(JSON.stringify(E())); x.reglages.photos = { oui: "oui", le: 3 }; assert.equal(relire(x).reglages.photos, undefined); x.reglages.photos = { oui: true, le: J, v: 1 }; assert.deepEqual(relire(x).reglages.photos, { oui: true, le: J, v: 1 });
});
test("une capture très longue est coupée en morceaux qui se chevauchent, sans trou", () => {
  assert.deepEqual(morceaux(1080, 2340), [{ y: 0, h: 2340 }]); const L = morceaux(1080, 9000); assert.ok(L.length > 3); L.slice(1).forEach((m, i) => assert.ok(m.y < L[i].y + L[i].h)); assert.equal(L.at(-1).y + L.at(-1).h, 9000);
});
test("ce que l’IA a recopié est relu : dates, codes, nombres, gain du jour, texte piégé", () => {
  assert.deepEqual(["3 déc.", "12-28", "28/12", "hier", "2026-12-03"].map((x) => jourVu(x, "2026-12-26")), ["2026-12-03", "2025-12-28", "2025-12-28", null, "2026-12-03"]); assert.deepEqual(["IE00B4L5Y983", "IE00B4L5Y988"].map(isinJuste), ["IE00B4L5Y983", null]); assert.deepEqual(["1 234,56 €", "1,234.56", "+12,5 %", "abc"].map(chiffre), [1234.56, 1234.56, 12.5, null]);
  const [{ lu }] = ranger({ documents: [{ images: [1], total: 900, lignes: [{ nom: "<img src=x onerror=alert(1)>Exemple", valeur: 400, gain: 5, gain_pct: 25 }] }] }, { jour: "2026-12-26" }); assert.equal(lu.lignes[0].nom.includes("<"), false); assert.equal(lu.lignes[0].cout, null, "un gain qui ne va pas avec son pourcentage ne sert à rien"); assert.match(lu.avis.join(" "), /il manque peut-être une capture/); assert.deepEqual(ranger("rien", { jour: "2026-12-26" }), []);
});
test("la page d’essai : le même message pour toutes les images, une réponse entourée de texte se récupère", async () => {
  let vu; const s = Object.assign(() => {}, { limits: async () => ({ images: { maxCount: 5 } }), json: async (t, o) => { vu = { t, o }; throw Object.assign(new Error("x"), { code: "invalid_json", text: 'Voici : {"documents":[]} voilà' }); } }), x = source(s); assert.deepEqual(await x.limites(), { max: 5 }); assert.deepEqual(await x.lire([1, 2], { jour: "2026-12-26" }), { documents: [] }); assert.match(vu.t, /Nous sommes le 2026-12-26\. Voici 2 images/); assert.equal(vu.o.cache, false); assert.equal(vu.o.images.length, 2); assert.equal(reparer("rien"), null);
});
test("du non coté est reconnu : EQT, Apollo, ELTIF, FCPR ; l’action du même nom reste une action, et le choix de la personne gagne", async () => {
  const { devinerClasse: d } = await import("../app/js/calculs/rapprocher.js"), { envPossibles } = await import("../app/js/ecrans/actif.js"), { classeDe } = await import("../app/js/calculs/patrimoine.js");
  for (const l of [{ nom: "EQT" }, { nom: "Apollo" }, { nom: "EQT Nexus Fund SICAV ELTIF", isin: "LU3176111881", quantite: 3 }, { nom: "FCPR Exemple Avenir" }, { nom: "Private Markets Exemple" }]) assert.equal(d(l, "cto"), "private-equity", l.nom);
  for (const l of [{ nom: "EQT AB", isin: "SE0012853455", quantite: 2 }, { nom: "EQT", symbole: "EQT", quantite: 2 }, { nom: "EQT", classe: "action" }]) assert.equal(d(l, "cto"), "action", l.nom); assert.equal(d({ nom: "iShares Listed Private Equity UCITS ETF" }, "cto"), "etf");
  assert.deepEqual(ranger({ lignes: [{ nom: "EQT", type: "action", valeur: 100 }, { nom: "LVMH", type: "action", valeur: 20 }] }, { jour: "2026-12-26" })[0].lu.lignes.map((l) => l.classe), ["private-equity", "action"]);
  assert.ok(envPossibles(classeDe({ classe: "private-equity" })).includes("cto")); assert.match(classeDe({ classe: "private-equity" }).nom, /^Private equity/);
});
