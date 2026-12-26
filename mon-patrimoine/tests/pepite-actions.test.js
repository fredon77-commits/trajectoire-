// Le registre de Pépite : chaque action change bien ce qu'elle annonce, s'annule, et rien de mal formé n'y entre.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
const { ACTIONS, executer, aConfirmer, examiner, verifier, schema, decrire, ECRANS } = await import("../app/js/pepite/actions.js");
const { decaler, comptesDe } = await import("../app/js/calculs/budget.js"), { B, maj, auj } = await import("../app/js/etat.js");

const prep = (nom, args = {}) => ACTIONS[nom].preparer(args, E()), fais = (nom, args = {}) => executer([{ nom, args }]), dit = (r) => propres((r.faits[0] || r.rates[0]).phrase), ligne = (l, nom) => M()[l].find((x) => x.nom === nom);
const defait = (r, avant) => { r.annuler(); assert.equal(JSON.stringify(E()), avant); };

test("ajouter une charge : tout de suite, dite telle quelle, et annulable", () => {
  monde("vide"); const avant = JSON.stringify(E()), r = fais("ligne-mettre", { liste: "charges", nom: "le loyer", montant: 60000 });
  assert.equal(ligne("charges", "Loyer").montant, 60000); assert.equal(ligne("charges", "Loyer").compte, "cc"); assert.equal(dit(r), "Loyer, 600 €"); assert.equal(aConfirmer([{ nom: "ligne-mettre", args: { liste: "charges", nom: "box", montant: 2500 } }], E()), null); defait(r, avant);
});
test("changer un montant déjà là demande un accord, plusieurs lignes aussi", () => {
  monde("simple"); const c = aConfirmer([{ nom: "ligne-mettre", args: { nom: "loyer", montant: 65000 } }], E()); assert.equal(propres(c.lignes[0].avant), "600 €"); assert.equal(propres(c.lignes[0].apres), "650 €"); assert.equal(c.oui, "Je note");
  const d = aConfirmer([{ nom: "ligne-mettre", args: { liste: "charges", nom: "mutuelle", montant: 4000 } }, { nom: "ligne-mettre", args: { liste: "charges", nom: "eau", montant: 3000 } }], E()); assert.equal(propres(d.titre), "2 charges, 70 €");
  fais("ligne-mettre", { nom: "loyer", montant: 65000 }); assert.equal(M().charges.length, 3); assert.equal(ligne("charges", "Loyer").montant, 65000); assert.equal(ligne("charges", "Loyer").etat, "inclus", "elle reste marquée passée");
});
test("un montant étonnant ou un nom ambigu devient une question, jamais un hasard", () => {
  monde("simple"); let p = prep("ligne-mettre", { nom: "internet", montant: 250000 }); assert.ok(!p.ok && p.question.champ === "sur"); p = prep("ligne-mettre", { nom: "internet", montant: 250000, sur: true }); assert.ok(p.ok);
  p = prep("ligne-mettre", { liste: "charges", nom: "EDF", montant: 9000 }); assert.match(p.phrase, /même chose/); assert.equal(p.question.choix.length, 2);
  p = prep("ligne-mettre", { nom: "truc bizarre", montant: 9000 }); assert.equal(p.question.champ, "liste"); p = prep("ligne-mettre", { liste: "charges", nom: "loyer", montant: 250000, autre: 200500, nouveau: true }); assert.equal(p.question.champ, "montant");
  monde("couple"); p = prep("ligne-mettre", { liste: "charges", nom: "mutuelle", montant: 4000 }); assert.equal(p.question.champ, "compte"); assert.equal(p.question.choix.length, 3); assert.equal(prep("ligne-mettre", { liste: "charges", nom: "mutuelle", montant: 4000, compte: "compte joint" }).ok, true);
  assert.equal(prep("ligne-mettre", { liste: "charges", nom: "mutuelle", montant: 4000, compte: "compte courant" }).question.choix.length, 2, "deux comptes courants : on demande"); assert.ok(prep("ligne-mettre", { liste: "charges", nom: "mutuelle", montant: 4000, compte: "compte de Noa" }).ok);
});
test("un poste de dépense ajouté suit les mois déjà préparés, un revenu nouveau demande s'il est arrivé", () => {
  monde("simple"); fais("mois-preparer", {}); assert.equal(E().courant, decaler(CLE, 1)); fais("mois-aller", { mois: "actuel" }); fais("ligne-mettre", { liste: "depenses", nom: "coiffeur", montant: 3000 });
  assert.ok(E().mois[decaler(CLE, 1)].depenses.some((d) => d.nom === "Beauté")); assert.equal(prep("ligne-mettre", { liste: "revenus", nom: "prime", montant: 30000 }).question.champ, "passee");
  fais("ligne-mettre", { liste: "revenus", nom: "prime", montant: 30000, passee: false }); assert.equal(ligne("revenus", "Prime").unefois, true); assert.equal(ligne("revenus", "Prime").etat, "avenir");
});
test("renommer, supprimer, passer : la bonne ligne, et supprimer demande toujours", () => {
  monde("simple"); fais("ligne-renommer", { nom: "courses", nouveau: "supermarché" }); assert.ok(ligne("depenses", "Supermarché"));
  assert.equal(aConfirmer([{ nom: "ligne-supprimer", args: { nom: "loyer" } }], E()).danger, true); const p = prep("ligne-supprimer", { nom: "supermarché" }); assert.equal(p.question.champ, "ranger");
  fais("ligne-supprimer", { nom: "supermarché", ranger: "garder" }); assert.equal(ligne("depenses", "Supermarché"), undefined); assert.equal(ligne("depenses", "Autres dépenses").ops.length, 1); assert.ok(!prep("ligne-supprimer", { nom: "autres dépenses" }).ok);
  const avant = B().finApres; fais("ligne-passee", { nom: "salaire" }); assert.equal(B().finApres, avant); fais("ligne-passee", { nom: "la CAF" }); assert.equal(ligne("revenus", "CAF").etat, "passe"); assert.equal(B().finApres, avant, "arrivé ou attendu, la fin du mois est la même");
  assert.ok(!prep("ligne-passee", { nom: "la CAF" }).ok); fais("lignes-passees", { liste: "charges" }); assert.ok(M().charges.every((x) => x.etat !== "avenir")); assert.ok(!prep("ligne-supprimer", { nom: "piscine" }).ok);
});
test("une dépense faite va dans le bon poste, sinon Pépite demande", () => {
  monde("simple"); const avant = JSON.stringify(E()), r = fais("depense-noter", { montant: 4200, note: "le boulanger" }); assert.equal(ligne("depenses", "Courses").ops.length, 2); assert.equal(ligne("depenses", "Courses").ops[1].note, "Boulanger"); assert.match(dit(r), /42 € pour Boulanger, dans Courses\. Il reste 316 €/); defait(r, avant);
  let p = prep("depense-noter", { montant: 3000, note: "chez Zorglub" }); assert.equal(p.question.champ, "poste"); p = prep("depense-noter", { montant: 3000, note: "coiffeur" }); assert.match(p.question.choix[0].texte, /Créer « Beauté »/); executer(p.question.choix[0].actions); assert.equal(ligne("depenses", "Beauté").ops[0].montant, 3000);
  p = prep("depense-noter", { poste: "courses" }); assert.equal(p.question.champ, "montant"); fais("depense-noter", { montant: 1000, poste: "courses", rembourse: true }); assert.equal(ligne("depenses", "Courses").ops.at(-1).montant, -1000);
  monde("couple"); fais("depense-noter", { montant: 1000, poste: "courses", compte: "Noa" }); assert.equal(ligne("depenses", "Courses").ops.at(-1).compte, "cn");
});
test("corriger ou supprimer la dernière dépense touche celle que Pépite vient de noter", () => {
  monde("simple"); fais("depense-noter", { montant: 1500, poste: "restaurant" }); fais("depense-corriger", { montant: 1800 }); assert.equal(ligne("depenses", "Restaurant").ops[0].montant, 1800); fais("depense-corriger", { poste: "essence" }); assert.equal(ligne("depenses", "Restaurant").ops.length, 0); assert.equal(ligne("depenses", "Essence").ops[0].montant, 1800);
  assert.equal(aConfirmer([{ nom: "depense-supprimer", args: {} }], E()).danger, true); fais("depense-supprimer", {}); assert.equal(ligne("depenses", "Essence").ops.length, 0); fais("depense-supprimer", { cherche: "courses" }); assert.equal(ligne("depenses", "Courses").ops.length, 0); assert.ok(!prep("depense-supprimer", {}).ok);
});
test("un solde dit dans un mois généré ne compte rien deux fois", () => {
  monde("vide"); fais("solde", { montant: 123400 }); assert.equal(M().comptes[0].solde, 123400);
  monde("simple"); M().charges[1].jour = 1; const p = prep("solde", { montant: 87500 }); assert.deepEqual([p.ouvre, p.ecran[0], p.ecran[1].cc, p.appliquer], [true, "soldes-dits", 87500, undefined], "un écart : la feuille s'ouvre"); const r = fais("solde", { montant: 87500 }); assert.equal(r.annuler, null, "rien n'est noté, rien à annuler"); assert.equal(M().comptes[0].solde, 90000);
  monde("simple"); M().charges.forEach((c) => { c.jour = null; }); fais("solde", { montant: 85800 }); assert.equal(ligne("depenses", "Courses").ops[0].inclus, true); assert.equal(M().comptes[0].solde, 85800, "il tombe juste : noté tout de suite");
  monde("couple"); fais("depense-noter", { montant: 1000, poste: "courses", compte: "Noa" }); M().charges.forEach((c) => { c.jour = null; }); fais("solde", { compte: "Noa", montant: 69000 }); const o = ligne("depenses", "Courses").ops; assert.ok(o.every((x) => x.inclus), "les comptes sont relus ensemble : tout ce qui est noté est dedans"); assert.deepEqual(M().comptes.map((c) => c.solde), [90000, 69000, 45800]);
});
test("comptes, personnes et prénom", () => {
  monde("vide"); executer([{ nom: "compte-ajouter", args: { nom: "compte joint", commun: true } }]); assert.ok(E().personnes.some((p) => p.commun)); assert.equal(M().comptes.length, 2); assert.equal(prep("compte-ajouter", { nom: "compte joint", commun: true }).ok, false); fais("compte-renommer", { compte: "courant", nouveau: "banque perso" }); assert.equal(M().comptes[0].nom, "Banque perso");
  fais("ligne-mettre", { liste: "charges", nom: "loyer", montant: 60000, compte: "joint" }); for (const compte of ["joint", "banque"]) { const p = prep("compte-supprimer", { compte }); assert.ok(!p.ok); assert.match(p.phrase, /je ne le supprime jamais moi-même/); assert.deepEqual(p.ecran, ["etape", { v: "comptes" }]); } assert.equal(M().comptes.length, 2); // un compte emporte ses lignes
  fais("personne-ajouter", { prenom: "léo" }); assert.equal(E().personnes.at(-1).nom, "Léo"); assert.equal(M().comptes.at(-1).personne, E().personnes.at(-1).id); assert.match(prep("compte-ajouter", { nom: "compte", personne: "Zoé" }).phrase, /Je ne connais pas encore Zoé/); fais("prenom", { nom: "camille" }); assert.equal(E().prenom, "Camille");
});
test("le mois : étapes, génération, autre mois", () => {
  monde("vide"); assert.match(propres(prep("mois-generer").phrase), /Mes comptes/); assert.equal(prep("mois-generer").ecran[0], "etape"); assert.ok(!prep("etape-valider", { etape: "charges" }).ok); fais("solde", { montant: 100000 }); fais("etape-valider", { etape: "comptes" }); fais("ligne-mettre", { liste: "charges", nom: "loyer", montant: 60000, passee: false }); fais("etape-valider", { etape: "charges" });
  fais("ligne-mettre", { liste: "depenses", nom: "courses", montant: 20000 }); fais("etape-valider", { etape: "depenses" }); fais("ligne-mettre", { liste: "revenus", nom: "salaire", montant: 180000, passee: false }); fais("etape-valider", { etape: "revenus" }); fais("matelas", { montant: 10000 }); fais("etape-valider", { etape: "matelas" });
  const r = fais("mois-generer"); assert.ok(M().genere); assert.match(dit(r), /il te restera 2 000 €/); assert.equal(aConfirmer([{ nom: "mois-generer", args: {} }], E()), null); assert.match(prep("mois-aller", { mois: "2099-01" }).phrase, /pas encore préparé/); assert.ok(!prep("mois-preparer", { mois: "2099-01" }).ok);
});
test("un virement se note, Pépite n'en fait jamais", () => {
  monde("couple"); fais("virement-noter", { de: "Alix", vers: "joint", montant: 10000 }); assert.deepEqual(M().comptes.map((c) => c.solde), [80000, 70000, 60000]); assert.equal(M().virementsFaits.length, 1); assert.equal(prep("virement-noter", { vers: "joint", montant: 5000 }).question.champ, "de");
  assert.match(prep("impossible", { quoi: "banque" }).phrase, /aucun accès à ta banque/); assert.match(prep("impossible", { quoi: "courtier" }).phrase, /jamais d’ordre/); monde("simple"); assert.ok(!prep("virement-noter", { montant: 100 }).ok);
});
test("geler et dégeler l'épargne, avec la phrase de l'écran", () => {
  monde("simple"); const r = fais("epargne-geler", { montant: 15000 }), b = B(); assert.equal(M().gel, 15000); assert.equal(dit(r), `150 € gelés, fin de mois : ${propres((b.finApres / 100).toLocaleString("fr-FR"))} €`); assert.ok(fais("epargne-degeler").faits.length); assert.equal(M().gel, undefined); assert.ok(!prep("epargne-degeler").ok);
  const p = prep("epargne-geler", { montant: 9000000 }); assert.equal(p.question.champ, "sur"); monde("vide"); assert.ok(!prep("epargne-geler", { montant: 100 }).ok);
});
test("en parcours budget, rien sur l'épargne ni les placements", () => {
  monde("simple", "budget"); for (const [n, a] of [["matelas", { montant: 100 }], ["epargne-noter", { montant: 100 }], ["epargne-geler", { montant: 100 }], ["actif-mettre", { nom: "livret A", montant: 100 }], ["simuler", { outil: "projection" }], ["lire", { quoi: "patrimoine" }], ["aller", { ecran: "placer" }]]) { const p = prep(n, a); assert.ok(!p.ok && p.hors, n); assert.doesNotMatch(p.phrase, /épargne|placement|livret|investi/i, n); }
  const noms = schema("budget").properties.actions.items.properties.nom.enum; assert.ok(noms.length > 15); for (const x of ["actif-mettre", "matelas", "epargne-geler"]) { assert.ok(!noms.includes(x)); assert.ok(!decrire("budget").includes(x)); } assert.ok(!/épargn|placement|patrimoine|investi/i.test(decrire("budget")), "rien sur l'épargne dans le parcours budget");
});
test("le patrimoine : ajouter, mettre à jour, acheter, vendre, cocher", () => {
  monde("riche"); fais("actif-mettre", { nom: "LDDS", montant: 50000 }); assert.equal(E().actifs.at(-1).classe, "ldds"); fais("actif-mettre", { nom: "livret A", montant: 350000 }); const a = E().actifs[0]; assert.equal(a.valeur, 350000);
  let r = fais("actif-mouvement", { nom: "ETF Monde", sens: "vente", quantite: 4, montant: 200000 }); assert.match(dit(r), /Vente notée : ETF Monde, 4 pour 2 000 €, plus-value de 400 €/); assert.equal(E().actifs[1].quantite, 6); assert.match(prep("actif-mouvement", { nom: "ETF Monde", sens: "vente", quantite: 40, montant: 200000 }).phrase, /impossible d’en vendre/);
  assert.equal(prep("actif-mettre", { nom: "bitcoin", quantite: 0.02 }).question.champ, "total"); assert.equal(prep("actif-mettre", { nom: "machin", montant: 100 }).ecran[0], "actif-ajouter"); fais("versement-cocher", { nom: "livret A" }); assert.equal(M().plan.lignes[0].fait, true);
  assert.equal(aConfirmer([{ nom: "actif-supprimer", args: { nom: "bitcoin" } }], E()).danger, true); fais("actif-supprimer", { nom: "bitcoin" }); assert.ok(!E().actifs.some((x) => x.classe === "bitcoin")); assert.equal(prep("actif-fiche", { nom: "etf monde" }).ecran[1].v, "a2");
});
test("lire ne change rien et respecte l'œil fermé", () => {
  monde("riche"); const avant = JSON.stringify(E()); for (const quoi of ACTIONS.lire.champs.quoi.options) { const r = fais("lire", { quoi }); assert.ok(r.faits[0].phrase.length > 5, quoi); assert.equal(r.annuler, null); } assert.equal(JSON.stringify(E()), avant); assert.match(dit(fais("lire", { quoi: "depense", nom: "courses" })), /42 € dépensés sur 400 €. Il reste 358 €/);
  maj((x) => { x.reglages.discret = true; }); for (const quoi of ACTIONS.lire.champs.quoi.options) assert.doesNotMatch(fais("lire", { quoi }).faits[0].phrase, /\d[\s\u00a0\u202f]?€/, quoi); assert.doesNotMatch(fais("ligne-mettre", { nom: "loyer", montant: 61000 }).faits[0].phrase, /\d/); E().reglages.discret = false;
});
test("simuler avec les chiffres dits, et les réglages", () => {
  monde("riche"); assert.equal(prep("simuler", { outil: "projection", versement: 10000, annees: 20 }).question.champ, "taux"); const r = fais("simuler", { outil: "credit", montant: 20000000, annees: 20, taux: 3.5 }); assert.match(dit(r), /1 160 € par mois pendant 20 ans/); assert.deepEqual(r.ecran, ["aller", { v: "simuler", o: "credit" }]);
  fais("reglage", { quoi: "discret", valeur: "oui" }); assert.equal(E().reglages.discret, true); fais("reglage", { quoi: "discret", valeur: "non" }); fais("reglage", { quoi: "theme", valeur: "sombre" }); assert.equal(E().reglages.theme, "sombre"); for (const e in ECRANS) assert.ok(prep("aller", { ecran: e }).ecran, e);
});
test("annuler défait le dernier geste de Pépite, un par un", () => {
  monde("simple"); const a = JSON.stringify(E()); fais("ligne-mettre", { liste: "charges", nom: "eau", montant: 3000 }); const b = JSON.stringify(E()); fais("ligne-mettre", { liste: "charges", nom: "mutuelle", montant: 4000 }); fais("annuler"); assert.equal(JSON.stringify(E()), b); assert.match(prep("annuler").question.texte, /noté avant : je l’annule aussi/, "un deuxième « annule » nomme la chose et demande"); fais("annuler", { sur: true }); assert.equal(JSON.stringify(E()), a); assert.ok(!prep("annuler").ok); assert.equal(fais("annuler").faits.length, 0);
});
test("tout s'applique en une fois, et ce qui ne passe pas n'est jamais annoncé comme fait", () => {
  monde("vide"); const avant = JSON.stringify(E()), r = executer([{ nom: "ligne-mettre", args: { liste: "charges", nom: "loyer", montant: 60000 } }, { nom: "ligne-mettre", args: { liste: "charges", nom: "box" } }, { nom: "inconnue", args: {} }]); assert.equal(r.faits.length, 1); assert.equal(r.rates.length, 1); assert.match(r.rates[0].phrase, /Combien/); defait(r, avant);
  assert.equal(examiner([{ nom: "ligne-mettre", args: { liste: "charges", nom: "box" } }], E()).question.champ, "montant");
});
test("une IA ne peut rien glisser hors du registre", () => {
  const V = (a) => verifier({ actions: a }); assert.deepEqual(V([{ nom: "ligne-mettre", args: { liste: "charges", nom: "Loyer", montant: 600.5, id: "c1", compte: null, toto: 1 } }]), [{ nom: "ligne-mettre", args: { liste: "charges", nom: "Loyer", montant: 60050 }, ia: true }]);
  for (const x of [null, 3, "x", [], {}, { actions: "a" }, "{\"actions\":[", { actions: [null, 1, { nom: "constructor", args: {} }, { nom: "toString" }, { nom: "__proto__" }, { nom: "effacer-tout", args: {} }, { nom: "annuler", args: {} }] }]) assert.deepEqual(verifier(x), []);
  for (const args of [{ nom: "x", montant: -5 }, { nom: "x", montant: "600" }, { nom: "x", montant: Infinity }, { nom: "x", montant: 1e15 }, { nom: "x", liste: "autre" }, { nom: "x", jour: 45 }, { nom: "" }, { montant: 5 }, { nom: {} }]) assert.deepEqual(V([{ nom: "ligne-mettre", args }]), [], JSON.stringify(args));
  assert.equal(V([{ nom: "ligne-mettre", args: { nom: `A${"b".repeat(500)}\u202e\n`, montant: 1 } }])[0].args.nom.length, 60); assert.equal(V(Array(99).fill({ nom: "epargne-degeler", args: {} })).length, 30); monde("simple"); assert.ok(aConfirmer(V([{ nom: "ligne-mettre", args: { liste: "charges", nom: "Eau", montant: 30 } }]), E()), "un plan d'IA est toujours relu");
  // les champs par paires, comme les rend une IA
  const P = (...L) => V([{ nom: "ligne-mettre", args: L.map(([champ, valeur]) => ({ champ, valeur })) }]); assert.deepEqual(P(["liste", "charges"], ["nom", "Loyer"], ["montant", "600,50 €"], ["jour", "5"], ["passee", "oui"], ["compte", ""]), [{ nom: "ligne-mettre", args: { liste: "charges", nom: "Loyer", montant: 60050, jour: 5, passee: true }, ia: true }]);
  for (const L of [[["nom", "x"], ["montant", "six cents"]], [["nom", "x"], ["montant", "1e9"]], [["nom", "x"], ["montant", "-5"]], [["nom", "x"], ["nom", "y"]], [["nom", "x"], ["id", "c1"]], [["nom", "x"], ["passee", "peut-être"]], [["montant", "5"]], [["__proto__", "x"], ["nom", "x"]]]) assert.deepEqual(P(...L), [], JSON.stringify(L));
  // tout ce qui est dans le registre est décrit, rien d'autre
  const s = schema("patrimoine"), t = decrire("patrimoine"), o = s.properties.actions.items.properties; assert.ok(!(JSON.stringify(s) + t).includes("undefined")); assert.deepEqual(new Set(o.nom.enum), new Set(Object.keys(ACTIONS).filter((n) => n !== "annuler")));
  for (const nom of o.nom.enum) for (const k in ACTIONS[nom].champs) { assert.ok(o.args.items.properties.champ.enum.includes(k)); assert.ok(t.includes(`- ${nom} :`)); }
});
test("un compte dont l’identifiant ressemble au code des numéros dictés est retrouvé quand même", () => {
  monde("couple"); const vieux = "cn", neuf = "qzwollgjwg0"; const m = JSON.parse(JSON.stringify(M()).replaceAll(`"${vieux}"`, `"${neuf}"`)); maj(() => { E().mois[CLE] = m; });
  const r = executer([{ nom: "ligne-mettre", args: { liste: "charges", nom: "Eau", montant: 3100, compte: neuf, jour: 13 } }]); assert.equal(r.rates.length, 0, r.rates[0]?.phrase); assert.equal(M().charges.find((x) => x.nom === "Eau").compte, neuf);
});
