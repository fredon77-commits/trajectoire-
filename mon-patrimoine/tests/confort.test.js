// Les détails de confort : la loupe donne le sens d'un mot, une seule page pour les abonnements et les prix, et le site ne redemande pas ce qu'il sait. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.requestIdleCallback ??= (f) => setTimeout(f, 0); document.querySelector ??= () => null; document.querySelectorAll ??= () => [];
const U = await import("../app/js/ui.js"), S = await import("../app/js/etat.js"), { faire, nav, eur } = U, { charger } = await import("../app/js/services/moteur.js"), { recherche } = await import("../app/js/ecrans/recherche.js");
const { reperer } = await import("../app/js/calculs/abonnements.js"), { fraicheurActif } = await import("../app/js/calculs/fraicheur.js"), O = await import("../app/js/calculs/offres.js"), { candidates } = await import("../app/js/calculs/priorites.js"), R = await import("../app/js/ecrans/revoir.js"), A = await import("../app/js/ecrans/mes-abos.js"), { mois } = await import("../app/js/ecrans/mois.js");
await import("../app/js/ecrans/actif.js"); await import("../app/js/ecrans/inflation.js"); await charger();
const net = (t) => String(t).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), taper = (q) => { nav.page = "recherche"; nav.p = { v: "" }; faire("rech-q", {}, { value: q }); return recherche(); };
const fin = () => { nav.feuilles = []; nav.pile = []; }, boite = (value) => ({ value, closest: () => ({ classList: { toggle() {} } }) }), feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue());

test("un mot compliqué tapé dans la loupe donne son sens, sans réponse à côté", () => {
  monde("simple", "budget");
  for (const [q, r] of [["franchise", /Franchise En assurance, c’est la partie des dégâts qui reste à ta charge/], ["c'est quoi la franchise ?", /Franchise En assurance/], ["Vétusté", /valeur perdue par un objet/], ["tiers payant", /Tiers payant/i]]) { const t = taper(q); assert.match(net(t), r, q); assert.match(t, /data-k="sens"/, q); assert.doesNotMatch(net(t), /Rien trouvé/, q); }
  for (const q of ["loyer", "courses", "zorglub", "24,90"]) assert.doesNotMatch(taper(q), /data-k="sens"/, `${q} : rien à expliquer`); fin();
});
test("dans « Mon budget », le sens d'un mot ne parle jamais de placement", () => {
  monde("simple", "budget"); for (const q of ["etf", "plus-value", "obligation", "usufruit", "agios", "scpi", "volatilité", "nantissement"]) assert.doesNotMatch(net(taper(q)).split("Rien trouvé")[0].match(/data-k="sens"[\s\S]*/)?.[0] || "", /placement|bourse|\bETF\b|crypto|SCPI/i, q);
  const sens = (q) => /data-k="sens"/.test(taper(q)); assert.equal(sens("courtier"), false); assert.equal(sens("agios"), true); monde("simple", "patrimoine"); assert.equal(sens("courtier"), true); fin();
});
test("comparer les prix et garder ou arrêter : deux onglets d'une même page, et la flèche retour ne les compte pas", () => {
  monde("simple", "budget"); S.maj((e) => { e.mois[CLE].charges.push({ id: "mob", nom: "Forfait mobile", icone: "smartphone", montant: 2500, compte: "cc", jour: 5, etat: "avenir" }); });
  nav.page = "mois"; nav.p = {}; nav.pile = []; faire("revoir"); const pile = nav.pile.length; assert.equal(nav.page, "revoir"); assert.match(R.revoir(), /aria-checked="true"[^>]*data-o="revoir"/);
  faire("charges-onglet", { o: "mes-abos" }); assert.equal(nav.page, "mes-abos"); assert.equal(nav.pile.length, pile); assert.match(A.mesAbos(), /aria-checked="true"[^>]*data-o="mes-abos"/); faire("charges-onglet", { o: "revoir" }); assert.equal(nav.page, "revoir"); fin();
});
test("sur Mon mois, une seule carte pour les deux", () => {
  monde("simple", "budget"); S.maj((e) => { e.mois[CLE].charges.push({ id: "mob", nom: "Forfait mobile", icone: "smartphone", montant: 2500, compte: "cc", jour: 5, etat: "avenir" }); }); nav.page = "mois"; nav.p = {};
  const t = mois(); assert.equal((t.match(/data-a="revoir"/g) || []).length + (t.match(/data-a="mes-abos"/g) || []).length, 1); fin();
});
test("la tuile « Streaming » compte comme un abonnement, même sous un nom inconnu", () => {
  monde("simple", "budget"); S.maj((e) => { e.mois[CLE].charges.push({ id: "tv", nom: "Marque Alpha", icone: "tv", montant: 999, compte: "cc", jour: 5, etat: "avenir" }, { id: "xx", nom: "Marque Beta", icone: "receipt", montant: 999, compte: "cc", jour: 5, etat: "avenir" }); });
  const r = reperer(E(), CLE); assert.ok(r.surs.some((x) => x.nom === "Marque Alpha")); assert.ok(!r.surs.some((x) => x.nom === "Marque Beta"), "un nom inconnu sans tuile reste à confirmer");
});
test("un livret est daté de son dernier versement noté, pas une action", () => {
  const J = "2026-12-28", op = [{ id: "o", d: "2026-12-20", t: "achat", montant: 20000 }], l = { id: "l", classe: "livret-a", nom: "Livret Exemple", valeur: 120000, maj: "2026-10-02", ops: op };
  assert.equal(fraicheurActif(l, { jour: J }).date, "2026-12-20"); assert.equal(fraicheurActif({ ...l, ops: [{ ...op[0], d: "2027-01-05" }] }, { jour: J }).date, "2026-10-02", "un versement à venir ne date rien");
  assert.equal(fraicheurActif({ ...l, classe: "action", quantite: 2, prix: 6000 }, { jour: J }).date, "2026-10-02", "acheter une action ne dit pas son prix du jour");
});
test("une vente dont l'écart est juste le prix d'un ordre garde le prix du titre et compte les frais", () => {
  monde("simple", "patrimoine"); const qui = E().personnes[0].id;
  const pose = (o) => { S.maj((e) => { e.actifs = [{ id: "t", classe: "action", nom: "Action Exemple", enveloppe: "cto", plateforme: "Courtier Exemple", qui, quantite: 10, prix: 5000, prixAchat: 4000, valeur: 50000, cout: 40000, maj: S.auj(), ops: [] }]; e.contrats = o ? [{ enveloppe: "cto", plateforme: "Courtier Exemple", qui, frais: { o } }] : []; }); faire("mouvement", { v: "t", t: "vente" }); faire("mv-q", {}, boite("2")); faire("mv-montant", {}, boite("99")); return nav.feuilles.at(-1).vue(); };
  assert.match(pose(100), /value="50"/, "2 × 50 € font 100 €, moins 1 € d'ordre"); fin(); assert.match(pose(0), /value="49,5"|value="49,50"/, "sans frais notés, le prix suit le total tapé"); fin(); assert.match(pose(300), /value="49,5"|value="49,50"/, "l'écart n'est pas celui d'un ordre"); fin();
});
test("une offre trouvée dit aussi son prix après la promotion", () => {
  monde("simple", "budget"); const o = { nom: "Réseau Exemple", titre: "Réseau Exemple 80 Go", p: 500, m: 6, a: 1500, frais: 0, eng: 0, note: "", phrase: "", libelle: "https://reseauexemple.example/" };
  S.maj((e) => { e.mois[CLE].charges.push({ id: "mob", nom: "Forfait mobile", icone: "smartphone", montant: 2500, compte: "cc", jour: 5, etat: "avenir" }); O.noter(e, "mob", { le: "2026-12-20", L: [o] }); });
  const r = O.rappel(O.charges(E(), { jour: S.auj() }), S.auj()); assert.deepEqual(r.apres, { m: 6, a: 1500 }); assert.match(net(candidates({ eur, revoir: r }).find((x) => x.sujet === "revoir").texte), /en moyenne sur 12 mois\. Après 6 mois, elle passe à 15 €/);
  S.maj((e) => O.noter(e, "mob", { L: [{ ...o, m: 0, a: 500 }] })); assert.equal(O.rappel(O.charges(E(), { jour: S.auj() }), S.auj()).apres, undefined);
});
test("la copie des chiffres se propose à partir du troisième jour, sur Mon mois seulement", () => {
  const j = new Date(2026, 11, 28, 12), il = (n) => S.copieAProposer({ mois: { [CLE]: { genere: j.getTime() - n * 864e5 } }, vus: {}, sauvegarde: null }, j); assert.equal(il(0), false); assert.equal(il(2), false); assert.equal(il(3), true);
  assert.doesNotMatch(readFileSync(new URL("../app/js/ecrans/bilan.js", import.meta.url), "utf8"), /copieAProposer/);
});
test("depuis la boussole, une charge mène à ce qui se compare", () => {
  monde("simple", "budget"); S.maj((e) => { e.mois[CLE].charges.push({ id: "mob", nom: "Forfait mobile", icone: "smartphone", montant: 2500, compte: "cc", jour: 5, etat: "avenir" }); }); faire("bs-ligne", { l: "charges", v: "mob" }); assert.match(feuille(), /Comparer les prix/); fin();
});
test("plusieurs dépenses à la suite : la fiche reste ouverte, vide, à la même date, et redemande la catégorie", () => {
  monde("simple", "budget"); const P = M().depenses, [a, b] = P, n = (x) => M().depenses.find((d) => d.id === x.id).ops?.length || 0, na = n(a), nb = n(b), ici = () => nav.feuilles.filter((f) => !f.sort).at(-1);
  faire("op-neuve"); faire("op-quand", { o: "1" }); faire("op-montant", {}, boite("12,40")); faire("op-env", { v: a.id }); if (/op-deja/.test(ici().vue())) faire("op-deja", { o: "0" }); faire("op-encore", {}, boite(""));
  assert.equal(n(a), na + 1); assert.equal(ici()?.cle, "op", "la fiche reste ouverte"); assert.doesNotMatch(ici().vue(), /aria-pressed="true"/); assert.match(ici().vue(), /aria-checked="true"[^>]*data-o="1"/, "hier reste choisi");
  faire("op-ok", {}, boite("")); assert.equal(n(b), nb, "sans montant, rien ne se note"); faire("op-montant", {}, boite("8")); faire("op-env", { v: b.id }); if (/op-deja/.test(ici().vue())) faire("op-deja", { o: "0" }); faire("op-ok", {}, boite("")); assert.equal(n(b), nb + 1); assert.equal(ici(), undefined, "« Enregistrer » ferme");
  const [x, y] = [a, b].map((z) => M().depenses.find((d) => d.id === z.id).ops.at(-1)); assert.equal(x.montant, 1240); assert.equal(y.montant, 800); assert.equal(x.date, y.date); faire("bulle-annuler"); assert.equal(n(b), nb); assert.equal(n(a), na + 1, "annuler retire la dernière seulement"); fin();
});
test("tous les prix d'achat qui manquent se notent sur un seul écran, d'un coup", () => {
  monde("simple", "patrimoine"); const qui = E().personnes[0].id, l = (id, plus) => ({ id, classe: "action", nom: `Action ${id}`, enveloppe: "cto", plateforme: "Courtier Exemple", qui, quantite: 10, prix: 5000, prixAchat: null, valeur: 50000, cout: null, maj: S.auj(), ops: [], ...plus });
  S.maj((e) => { e.actifs = [l("a"), l("b"), l("c", { prixAchat: 4000, cout: 40000 }), l("d", { classe: "scpi", nom: "Parts Exemple", quantite: null, prix: null, valeur: 100000 })]; });
  const v = (id) => E().actifs.find((x) => x.id === id), vue = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue(); faire("prix-manquants"); assert.match(net(vue()), /Parts Exemple.*Action a.*Action b/, "la plus grosse d'abord"); assert.doesNotMatch(net(vue()), /Action c/, "son prix est déjà là"); assert.match(vue(), /aria-disabled="true"/);
  faire("cp-couts", { v: "a" }, boite("32,5")); assert.doesNotMatch(vue(), /Vérifie que c’est le prix/); faire("cp-couts", { v: "a" }, boite("3250")); assert.match(net(vue()), /Vérifie que c’est le prix d’une seule unité/); faire("cp-couts", { v: "a" }, boite("32,5")); faire("cp-couts", { v: "d" }, boite("900")); assert.match(net(vue()), /Enregistrer ces 2 prix/);
  faire("cp-couts-ok", {}, boite("")); const cout = (id) => S.avoir && propres && E().actifs.find((x) => x.id === id); assert.equal(sansPrixDe("a"), false); assert.equal(sansPrixDe("d"), false); assert.equal(sansPrixDe("b"), true); assert.equal(investi("a"), 32500); assert.equal(investi("d"), 90000); assert.ok(cout("a")); faire("bulle-annuler"); assert.equal(sansPrixDe("a"), true); assert.equal(v("c").cout, 40000); fin();
});
const { lignes } = await import("../app/js/ecrans/periodes.js"), { sansMise } = await import("../app/js/calculs/depuis-debut.js"), toutes = () => lignes("biens", "tous"), sansPrixDe = (id) => sansMise(toutes()).some((p) => p.id === id), investi = (id) => toutes().find((p) => p.id === id).investi;
test("la loupe ne propose les prix d'achat qui manquent que s'il en manque", () => {
  monde("simple", "patrimoine"); const a = (cout) => S.maj((e) => { e.actifs = [{ id: "a", classe: "action", nom: "Action Exemple", enveloppe: "cto", plateforme: "Courtier Exemple", qui: e.personnes[0].id, quantite: 10, prix: 5000, prixAchat: cout, valeur: 50000, cout: cout && cout * 10, maj: S.auj(), ops: [] }]; });
  a(null); assert.match(taper("prix d'achat"), /data-a="prix-manquants"/); a(4000); assert.doesNotMatch(taper("prix d'achat"), /data-a="prix-manquants"/); fin();
});
