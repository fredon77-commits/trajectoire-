// La loupe : tout ce qui existe s'y trouve, dans chaque parcours, et un chiffre se lit sans ouvrir de page. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.requestIdleCallback ??= (f) => setTimeout(f, 0);
const { E, M, monde, propres, CLE } = await import("./pepite-aide.js"), { faire, nav, eur } = await import("../app/js/ui.js"), R = await import("../app/js/ecrans/recherche.js"), { recherche } = R, { LOUPE } = await import("../app/js/contenu/loupe.js");
const { readFileSync, readdirSync } = await import("node:fs"), Etat = await import("../app/js/etat.js");
const taper = (q) => { nav.page = "recherche"; nav.p = { v: "" }; faire("rech-q", {}, { value: q }); return propres(recherche()); }, nu = (t) => t.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), rangs = (t) => [...t.matchAll(/<button class="rang-r"[^>]*>(.*?)<\/button>/gs)].map((x) => nu(x[1]).trim());

test("chaque geste de la loupe existe vraiment", () => {
  const lire = (d) => readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).filter((f) => f.name.endsWith(".js")).map((f) => readFileSync(new URL(`${d}/${f.name}`, import.meta.url), "utf8")).join("\n"), code = lire("../app/js/ecrans") + lire("../app/js");
  for (const x of LOUPE) assert.match(code, new RegExp(`(?:^|[\\s,{])"?${x.a}"?(?:: |,|\\()`), `${x.n} : ${x.a}`);
  assert.equal(new Set(LOUPE.map((x) => x.n)).size, LOUPE.length, "pas deux fois le même nom"); assert.equal(new Set(LOUPE.map((x) => x.a + JSON.stringify(x.d))).size, LOUPE.length, "pas deux chemins vers le même endroit");
});
const JOURS = { "solde": "Mettre à jour mes soldes", "noter une dépense": "Noter une dépense", "ajouter une dépense": "Noter une dépense", "mes comptes": "Compte par compte", "charges fixes": "Mes charges fixes", "salaire": "Mes rentrées d’argent", "budget courses": "Mes dépenses prévues", "abonnement netflix": "Mes abonnements", "reste à vivre": "Mon mois", "fin de mois": "Mon mois", "mois dernier": "Tous mes mois", "préparer": "Tous mes mois", "photo": "Importer mes documents", "relevé": "Importer mes documents", "doublon": "Vérifier tout le site", "chatgpt": "Baguette magique", "découvert": "J’ai un souci d’argent", "caf": "Mes aides et mes droits", "définition": "Comprendre un mot", "mode nuit": "Mon prénom et l’apparence", "prénom": "Mon prénom et l’apparence", "tout effacer": "Sauvegarder, restaurer ou effacer", "tablette": "Sauvegarder, restaurer ou effacer", "mot de passe": "Protéger Mon Cap", "changer de niveau": "Changer de parcours", "confidentialité": "Conditions et confidentialité", "un humain": "Nous écrire" };
test("les recherches de tous les jours, dans les trois parcours", () => {
  for (const p of ["budget", "epargne", "patrimoine"]) { monde("simple", p); for (const [q, n] of Object.entries(JOURS)) assert.ok(rangs(taper(q)).includes(n), `${p}, « ${q} » : ${rangs(taper(q)).join(" / ")}`); }
});
test("dans le parcours budget, rien ne parle d’épargne ni de placement ; ce qui existe ailleurs est dit", () => {
  for (const x of LOUPE.filter((y) => !y.de)) assert.doesNotMatch(x.n, /épargne|placement|livret|bourse|dividende|patrimoine|matelas|DCA/i);
  monde("simple", "budget"); for (const q of ["livret", "dividende", "patrimoine", "simuler", "geler"]) { const t = nu(taper(q)); assert.match(t, /C’est dans un autre parcours/, q); assert.doesNotMatch(t, /Rien trouvé/); }
  monde("riche", "patrimoine"); assert.doesNotMatch(nu(taper("dividende")), /autre parcours/); assert.match(nu(taper("xyzzy")), /Autre bien|Rien trouvé/);
});
test("un chiffre tout de suite : le même que sur la page", () => {
  monde("simple", "budget"); const b = Etat.bilanDe(M()); for (const q of ["combien il me reste", "fin de mois", "reste"]) assert.match(nu(taper(q)), new RegExp(`Fin décembre, il te restera ${eur(b.finApres).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s/g, "\\s")}`), q);
  assert.match(nu(taper("solde")), /Sur mes comptes aujourd’hui/); monde("riche", "patrimoine"); assert.ok(nu(taper("patrimoine")).includes(nu(`Ce que je possède vraiment ${eur(Etat.avoir().net)}`)));
  monde("vide", "budget"); assert.doesNotMatch(nu(taper("reste")), /il te restera/, "pas de chiffre avant le premier mois");
});
test("ses comptes et ses mois par leur nom, et une leçon par son titre", () => {
  monde("simple", "epargne"); const c = M().comptes[0]; assert.ok(taper(Etat.compteNom(c.id, M())).includes(`data-a="compte-corriger" data-v="${c.id}"`)); assert.ok(taper("décembre").includes(`data-a="voir-mois" data-v="${CLE}"`)); assert.ok(taper("janvier").includes('data-a="mois-preparer" data-v="2027-01"')); assert.equal(rangs(taper("2026")).some((x) => /décembre/i.test(x)), false, "une année seule ne suffit pas");
  assert.match(taper("frugal"), /data-a="lecon" data-v="frugal"/); monde("simple", "budget"); assert.doesNotMatch(taper("livrets"), /data-a="lecon"/); assert.ok(E());
});

test("un montant, avec ou sans centimes : dépenses, charges, revenus et budgets ; jamais « Autre bien »", () => {
  const { sommeDe } = R; for (const [t, x] of [["32,50", [3250, 3250]], ["32,5", [3250, 3259]], ["430 €", [43000, 43099]], ["1 250", [125000, 125099]], ["1.250,00 euros", [125000, 125000]], ["-62.40", [6240, 6240]]]) assert.deepEqual(Object.values(sommeDe(t)), x, t); for (const t of ["courses", "32 pommes", "fr0010", "décembre 2026", ""]) assert.equal(sommeDe(t), null, t);
  for (const p of ["budget", "epargne", "patrimoine"]) {
    monde("simple", p); const d = M().depenses[0]; d.ops = [{ id: "z1", montant: 3250, note: "", date: `${CLE}-04` }, { id: "z2", montant: 3275, note: "Panier", date: `${CLE}-05` }, { id: "z3", montant: 3200, note: "", date: `${CLE}-06` }]; M().charges[0].montant = 6240; M().revenus[0].montant = 43000;
    const t = nu(taper("32,50")); assert.match(t, /32,50 €/, p); assert.doesNotMatch(t, /32,75 €|Autre bien|je le crée|Réponses/); assert.match(nu(taper("32")), /32 €.*32,75 €|32 €.*32,50 €/); assert.ok(nu(taper("62,40")).includes(M().charges[0].nom), p); assert.ok(nu(taper("430")).includes(M().revenus[0].nom), p); assert.match(nu(taper("987654")), /Aucune ligne à « 987654 »/);
    assert.match(taper(d.nom), /data-v="z1"/, "le nom d’un poste montre ses dépenses");
  }
});

test("la loupe trouve aussi ce qui est ailleurs : plus tard, un autre mois, mis de côté, gelé, une ligne de relevé, un virement", () => {
  monde("simple", "epargne"); const m = M(), av = structuredClone(m); av.cle = "2026-11"; av.genere = true; av.charges.push({ id: "xa", nom: "Taxe Exemple", montant: 51200, jour: 15, compte: m.comptes[0].id }); av.versements = [{ id: "va", nom: "Livret Exemple", montant: 7300, date: "2026-11-09" }]; av.releves = [{ id: "ra", compte: m.comptes[0].id, ops: [{ id: "ta", sig: "2026-11-12|-4200|VIR DURAND EXEMPLE", montant: -4200 }] }];
  E().mois["2026-11"] = av; m.dort = { charges: [{ id: "da", nom: "Cotisation Exemple", montant: 115000, tous: 3, du: "2027-02" }], revenus: [] };
  let t = nu(taper("cotisation")); assert.match(t, /Ailleurs dans tes mois.*Cotisation Exemple.*prochaine fois en février.*1 150 €/); t = taper("taxe exemple"); assert.match(nu(t), /Charge de novembre 2026.*512 €/); assert.match(t, /data-a="rech-ligne" data-m="2026-11" data-l="charges" data-v="xa"/);
  assert.match(nu(taper("livret exemple")), /Mis de côté en novembre 2026.*73 €/); assert.match(nu(taper("73")), /Livret Exemple/); assert.match(nu(taper("durand")), /Dans ton relevé.*42 €/); assert.match(nu(taper("zzzz")), /Rien trouvé|Je n’ai rien|Aucun/i);
  m.gel = 5000; assert.match(nu(taper("gelé")), /Gelés en décembre/);
  monde("simple", "budget"); E().mois["2026-11"] = structuredClone(av); assert.doesNotMatch(nu(taper("livret exemple")), /Mis de côté/, "le niveau facile n’en parle pas");
});
test("la loupe trouve un support de son DCA, et un mot de deux lettres ne ramène pas n’importe quoi", () => {
  monde("riche", "patrimoine"); M().plan = { montant: 20000, valide: true, rythme: "mois", pas: 3, lignes: [{ id: "z1", nom: "Fonds Zéphyr", enveloppe: "cto", plateforme: "Courtier Exemple", montant: 20000, fait: false, actif: null }] };
  const voir = (q) => nu(taper(q)); const t = voir("zephyr"); assert.match(t, /Dans ton DCA Fonds Zéphyr Mon DCA, Courtier Exemple 200 €/); assert.doesNotMatch(t, /Autre bien/); assert.doesNotMatch(voir("or"), /Mes catégories|Sauvegarder/); assert.doesNotMatch(voir("courses"), /ETF Monde/, "un nom voisin s’efface devant ce qu’on a vraiment"); assert.match(voir("dégeler"), /Mon DCA/);
});
test("la loupe : un verbe devant ne gêne plus, et chaque mot des testeurs mène au bon endroit", () => {
  const va = (q, re) => assert.match(taper(q), re, q); monde("simple", "budget"); va("ajouter une charge", /data-a="bl-etape" data-v="charges"/); va("changer mon loyer", /data-a="ligne-ouvrir"/); va("alerte", /data-a="aller" data-v="mois"/); assert.doesNotMatch(taper("net"), /Mes abonnements/, "« net » n’est pas Netflix");
  monde("simple", "epargne"); va("j’ai mis de côté", /data-a="mis-neuf"/); va("repris livret", /data-a="repris-neuf"/);
  monde("riche", "patrimoine"); for (const q of ["parent isolé", "quotient familial", "2CH", "surtaxe"]) { va(q, /data-a="impots"/); assert.doesNotMatch(taper(q), /Autre bien/, q); } for (const q of ["micro-entrepreneur", "indépendant", "versement libératoire"]) va(q, /data-a="im-rev"[^>]*data-o="compte"/); va("à remarquer", /data-a="pat-remarques"/); va("ajouter un actif", /data-a="actif-ajouter"/); va("supprimer un actif", /data-a="rangement"/); va("livret", /data-a="placer"|data-v="placer"/); assert.doesNotMatch(taper("scan"), /Meubles/, "un nom voisin s’efface devant une vraie réponse"); va("ethereum", /data-a="rech-ajouter"/);
});
