// Les grades, les quêtes et le coffre : ce qui compte, ce qui ne compte jamais, et les deux mois offerts dans tous les cas.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const N = await import("../app/js/calculs/niveaux.js"), C = await import("../app/js/contenu/niveaux.js"), { LECONS, PALIERS, STADES } = await import("../app/js/contenu/lecons.js"), Etat = await import("../app/js/etat.js"), Achats = await import("../app/js/services/achats.js"), U = await import("../app/js/ui.js");
const { apprendre, carteApprendre, carteHaut } = await import("../app/js/ecrans/apprendre.js"), { passage } = await import("../app/js/ecrans/niveaux.js"), { recompenses, porteRecompenses, motRecompenses } = await import("../app/js/ecrans/recompenses.js"), { abonnement, joursRestants } = await import("../app/js/ecrans/abonnement.js"), { moi } = await import("../app/js/ecrans/plus.js"), { avancer, relireChemin, cheminVide } = await import("../app/js/calculs/chemin.js");
const JOUR = 864e5, nu = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), fin = () => { U.nav.feuilles = []; U.nav.pile = []; }, feuille = () => U.nav.feuilles.at(-1)?.vue() || "";
const seul = () => { E().abo = { actif: false, source: null, base: null, expire: null, vu: null }; E().chemin = cheminVide(); E().vus = {}; };
const PREMIERS = STADES[0].paliers, DEBUT = LECONS.filter((l) => PREMIERS.includes(l.palier));
const monter = () => { E().chemin = { ...E().chemin, vus: [...PREMIERS], justes: Object.fromEntries(DEBUT.map((l) => [l.id, "2026-12-04"])), lues: Object.fromEntries(DEBUT.map((l, i) => [l.id, `2026-12-${String((i % 6) + 1).padStart(2, "0")}`])) }; }; // la clé du savoir seule
const ouvrir = () => { monter(); E().chemin.escales = Object.fromEntries(["bilan", "mes-chiffres", "scan", "baguette", "boussole", "revoir"].map((x) => [x, "2026-12-05"])); E().chemin.jours = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((j) => [`2026-12-0${j}`, 1])); }; // les trois clés

test("acheter, vendre, verser, posséder ou importer ne change ni le grade, ni les clés", async () => {
  await monde("simple", "patrimoine"); seul(); const vu = () => JSON.stringify([N.rang(moi()).n, N.cles(moi()).map((k) => k.n)]), avant = vu();
  Etat.maj((e) => { e.actifs.push({ id: "x1", classe: "cto", nom: "Fonds Alpha", valeur: 900000, qui: e.personnes[0].id }); M().versements.push({ id: "v1", montant: 50000, vers: "livret-a" }); M().depenses[0].ops.push({ id: "o1", montant: 1200, date: "2026-12-04", sig: "relevé" }); M().gel = 50000; });
  assert.equal(vu(), avant); for (const q of [...C.QUETES, ...C.CLES]) assert.doesNotMatch(`${q.nom} ${q.dit}`, /acheter|vendre|verse|import|\bami|avis/i, q.id);
});
test("un grade par palier, dans l’ordre, et un palier fêté le reste : le grade ne redescend jamais", () => {
  assert.equal(C.GRADES.length, PALIERS.length + 1, "Mousse au départ, puis un grade par palier"); assert.equal(C.CLES[0].sur, PREMIERS.length); assert.match(C.CLES[0].dit, new RegExp(`${PREMIERS.length} paliers`)); assert.match(C.CLES[1].dit, new RegExp(`${C.CLES[1].sur} quêtes`)); assert.match(C.CLES[2].dit, new RegExp(`${C.CLES[2].sur} jours`));
  const e = { parcours: "budget", chemin: cheminVide(), vus: {}, mois: {} }; assert.equal(N.rang(e).grade.nom, "Mousse"); e.chemin.vus = ["voir", "tenir"]; assert.equal(N.rang(e).grade.nom, "Gabier"); assert.equal(N.rang(e).niveau.id, "debutant"); e.chemin.vus = ["voir", "tenir", "cote"]; assert.equal(N.rang(e).n, 3, "un palier franchi plus loin ne saute pas ceux d’avant"); assert.equal(N.rang(e).grade.nom, "Second", "le palier 5 donne toujours le même grade"); e.chemin.vus = PALIERS.slice(0, 7).map((p) => p.id); assert.equal(N.rang(e).grade.nom, "Commodore", "Amiral attend le dernier palier");
  e.chemin.vus = PALIERS.map((p) => p.id); const n = N.rang(e); assert.equal(n.grade.nom, "Amiral"); assert.equal(n.tout, true);
  assert.equal(C.QUETES.some((q) => ["matelas", "demo", "simuler", "fiscalite", "mois"].includes(q.id)), false, "une quête ne redit pas le pas d’un palier"); assert.ok(C.QUETES.filter((q) => !q.cachee && !q.de).length >= C.CLES[1].sur + 2, "de quoi choisir");
});
test("un badge gagné reste gagné, même après un mois sauté", async () => {
  await monde("simple", "epargne"); seul(); const { medailles } = await import("../app/js/ecrans/plus.js"), flamme = () => medailles().L.find((x) => x[0] === "flame"); assert.equal(flamme()[3], false); E().chemin.badges = { flame: "2026-05-01" }; assert.equal(flamme()[3], true);
});
test("les deux mois offerts se gagnent sans rien payer, dans le parcours le plus simple", () => {
  // Quelqu'un de tranquille, sans abonnement : une leçon juste et une dépense notée par jour, une page nouvelle un jour sur deux, un geste par semaine.
  const jour = (i) => `2026-12-${String(i).padStart(2, "0")}`, e = { parcours: "budget", chemin: cheminVide(), vus: {}, sauvegarde: null, mois: { "2026-12": { cle: "2026-12", genere: new Date("2026-12-01T10:00:00").getTime(), charges: [], comptes: [], revenus: [], depenses: [{ id: "d", nom: "Courses", ops: [] }] } } };
  let n = 0; while (!N.cadeau(e).libre && n < 31) { n++; const l = LECONS[n - 1], c = e.chemin; e.mois["2026-12"].depenses[0].ops.push({ id: `o${n}`, montant: 100, date: jour(n) }); e.chemin = N.repondre({ ...c, lues: { ...c.lues, [l.id]: jour(n) }, jours: { ...c.jours, [jour(n)]: 1 }, escales: n % 2 && C.ESCALES[(n - 1) / 2] ? { ...c.escales, [C.ESCALES[(n - 1) / 2]]: jour(n) } : c.escales, faits: n % 7 ? c.faits : { ...c.faits, [LECONS.filter((x) => x.geste)[n / 7].id]: jour(n) } }, l.id, true, jour(n)); }
  assert.ok(n >= 12 && n <= 24, `coffre ouvert au bout de ${n} jours`);
});
test("le coffre ne s’ouvre ni en une séance, ni au hasard : trois clés, et une leçon ratée se refait un autre jour", () => {
  let c = { ...cheminVide(), vus: [...PREMIERS], escales: Object.fromEntries(C.ESCALES.map((x) => [x, "2026-12-28"])) }; const [l, k] = LECONS, e = () => ({ parcours: "budget", chemin: c, vus: {}, mois: {} }), cle = (id) => N.cles(e()).find((x) => x.id === id), bons = () => avancer(e()).paliers[0].n;
  assert.ok(cle("savoir").fait && cle("curiosite").fait); assert.equal(cle("constance").n, 1); assert.equal(N.cadeau(e()).libre, false, "tout le même jour ne suffit pas");
  c = cheminVide(); c = N.repondre(c, l.id, false, "2026-12-28"); c = N.repondre(c, l.id, true, "2026-12-28"); assert.equal(bons(), 0, "la bonne réponse vient d’être montrée"); c = N.repondre(c, l.id, true, "2026-12-29"); assert.equal(bons(), 1); c = N.repondre(c, l.id, false, "2026-12-30"); assert.equal(bons(), 1, "une bonne réponse le reste");
  c = { ...c, jours: Object.fromEntries(Array.from({ length: 90 }, (_, i) => [new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10), 1])) }; const r = relireChemin({ ...c, justes: { [k.id]: "2026-12-01", inconnue: "2026-12-01" }, jours: { ...c.jours, hier: 1 } }); assert.equal(Object.keys(r.jours).length, 60); assert.deepEqual(r.justes, { [k.id]: "2026-12-01" });
});
test("la leçon dit ce que la réponse change pour le palier, et les clés se touchent", async () => {
  await monde("simple", "epargne"); seul(); const [l, k] = LECONS; U.faire("lecon", { v: l.id }); U.faire("lecon-dire", { v: l.q[2] }); assert.match(nu(feuille()), /Palier « Voir clair » : 1 bonne réponse sur 5\./); fin();
  U.faire("lecon", { v: k.id }); U.faire("lecon-dire", { v: (k.q[2] + 1) % k.q[1].length }); assert.match(nu(feuille()), /Elle revient demain\. Juste, elle comptera pour ton palier/); fin(); U.faire("lecon", { v: k.id }); assert.doesNotMatch(nu(feuille()), /comptera/); U.faire("lecon-dire", { v: k.q[2] }); assert.match(nu(feuille()), /Bien vu\. Refais-la demain/); assert.equal(Object.keys(E().chemin.justes).length, 1); fin(); assert.match(nu(apprendre()), new RegExp(`${k.titre} À revoir demain`));
  assert.equal(passage("mois"), false); assert.deepEqual(E().chemin.jours, { "2026-12-28": 1 }); const t = nu(recompenses()); assert.match(t, /0 sur 3.*\d sur 6.*1 sur 7/);
  E().chemin.lues = {}; U.faire("cle", { v: "savoir" }); assert.match(nu(feuille()), new RegExp(LECONS[2].titre)); fin(); for (const v of ["constance", "curiosite"]) assert.doesNotThrow(() => U.faire("cle", { v })); fin();
});
test("chaque quête mène quelque part, son icône existe, et aucune ne pousse à placer", async () => {
  const { existe } = await import("../app/js/icones.js"); for (const x of [...C.QUETES, ...C.GRADES, ...C.ROLES]) assert.ok(existe(x.icone), x.icone);
  await monde("simple", "epargne"); seul(); const L = N.aVoir(moi()); assert.ok(L.length >= 9); for (const q of L) assert.doesNotMatch(`${q.nom} ${q.dit}`, /placement|livret|\bbourse|\bPEA\b|\binvest|crypto/i, q.id);
  for (const q of L.filter((x) => !x.fait)) { fin(); U.nav.page = "apprendre"; U.nav.p = {}; assert.doesNotThrow(() => U.faire("quete", { v: q.id }), q.id); if (Etat.enDemo()) Etat.quitterDemo(); } fin();
  await new Promise((r) => setTimeout(r, 300)); fin(); if (Etat.enDemo()) Etat.quitterDemo();
});
test("le rôle change seulement l’ordre des quêtes", async () => {
  await monde("simple", "epargne"); seul(); const sans = N.quetes(moi()).map((q) => q.id); E().chemin.role = "cartographe"; assert.deepEqual(N.quetes(moi()).map((q) => q.id), sans); const [un] = N.aFaire(moi(), 1); assert.ok(un.roles.includes("cartographe"));
});
test("une page ouverte compte une fois, et rien n’est retenu quand les niveaux sont coupés", async () => {
  await monde("simple", "epargne"); seul(); assert.equal(passage("bilan"), true); assert.equal(passage("bilan"), false); assert.equal(E().chemin.escales.bilan, "2026-12-28"); assert.equal(passage("mois"), false);
  E().reglages.niveaux = false; assert.equal(passage("impots"), false); assert.ok(!E().chemin.escales.impots); assert.doesNotMatch(nu(recompenses()), /Mousse|Mes quêtes|clé du/i); assert.match(nu(recompenses()), /Mes badges.*Grades, quêtes et coffre/); assert.equal(porteRecompenses({ mois: true }), "", "rangés : rien sur la page du mois"); delete E().reglages.niveaux; assert.match(nu(recompenses()), /Mes quêtes/); assert.doesNotMatch(nu(apprendre()), /quête/i, "Apprendre ne garde que les leçons");
});
test("plusieurs paliers d’un coup : une seule fête, avec le grade et la clé, puis le coffre", async () => {
  await monde("simple", "epargne"); seul(); monter(); E().chemin.vus = []; Etat.maj((e) => { M().genere = 1; e.chemin.faits = { [LECONS.find((x) => x.geste).id]: "2026-12-04" }; M().depenses[0].ops = [1, 2, 3, 4, 5].map((j) => ({ id: `o${j}`, montant: 100, date: `2026-12-0${j}` })); });
  assert.match(nu(carteApprendre()), /Palier 3 sur 8 Dépenser mieux : palier franchi !/); U.faire("palier-fete", { v: "mieux" }); assert.match(nu(feuille()), /Niveau Débutant terminé.*Te voilà Timonier.*La clé du savoir est à toi.*Ensuite Niveau Intermédiaire/); fin(); assert.deepEqual([...E().chemin.vus].sort(), [...PREMIERS].sort()); assert.doesNotMatch(nu(carteApprendre()), /palier franchi/, "dit une seule fois");
  ouvrir(); assert.match(porteRecompenses({ mois: true }), /coffre-voir.*Ton coffre s’ouvre/); U.faire("coffre-voir", {}); assert.match(nu(feuille()), /2 mois offerts.*Tu les as gagnés en apprenant.*Sans carte bancaire.*S’arrête tout seul le 28 février 2027.*récompense simulée/); assert.doesNotMatch(porteRecompenses({ mois: true }), /coffre-voir/, "la fête ne se rejoue pas"); fin();
});
test("l’invitation à monter vient une fois, au bon moment, et « Pas maintenant » la range pour de bon", async () => {
  await monde("simple", "budget"); seul(); assert.doesNotMatch(carteHaut(true), /ap-monter/); const plein = (cle, solde) => ({ ...JSON.parse(JSON.stringify(M())), cle, genere: 1, comptes: [{ ...M().comptes[0], solde, soldeLe: `${cle}-02` }], charges: [], depenses: [], revenus: [], versements: [] }); E().chemin.badges = Object.fromEntries((await import("../app/js/ecrans/plus.js")).medailles().L.map((x) => [x[0], "avant"]));
  Etat.maj((e) => { e.mois["2026-10"] = plein("2026-10", 20000); e.mois["2026-11"] = plein("2026-11", 20000); }); const t = nu(carteHaut(true)); assert.match(t, /Il te reste de l’argent, deux mois de suite.*gratuit.*Voir ce parcours Pas maintenant/); assert.doesNotMatch(t, /épargne|placement|livret|\bbours|invest|matelas/i); assert.equal(carteHaut(false), "", "rien quand le mois est serré"); U.faire("monter-oui", { v: "epargne" }); assert.equal(U.nav.page, "choix"); assert.equal(U.nav.p.choisi, "epargne", "le bon parcours est déjà choisi"); U.nav.page = "mois"; U.nav.p = {}; U.nav.pile = []; U.faire("monter-non", { v: "epargne" }); assert.doesNotMatch(carteHaut(true), /ap-monter/);
  Etat.maj((e) => { e.parcours = "epargne"; for (const c of ["2026-10", "2026-11", "2026-12"]) e.mois[c].versements = [{ id: `v${c}`, montant: 5000 }]; }); assert.match(nu(carteHaut(true)), /Ton argent de côté grandit.*démo est gratuite.*facultatif/); U.faire("monter-non", { v: "patrimoine" }); assert.doesNotMatch(carteHaut(true), /ap-monter/); U.taire?.();
});
test("sans abonnement : deux mois ouverts, rien à résilier, rien à rembourser, et l’accès s’arrête à la date", async () => {
  await monde("simple", "epargne"); seul(); assert.match(nu(recompenses()), /Le coffre de Pépite.*sans rien acheter.*Franchis 3 paliers/); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null, "pas avant les clés"); monter(); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null, "une clé seule ne suffit pas"); ouvrir(); U.faire("cadeau-activer", {}); fin();
  assert.equal(E().abo.base, "offert"); assert.equal(E().abo.achat, null); assert.equal(Etat.premium(), true); const le = E().abo.expire; U.faire("cadeau-activer", {}); fin(); assert.equal(E().abo.expire, le, "une fois par personne");
  U.nav.p = {}; const t = nu(abonnement()); assert.match(t, /Tes 2 mois offerts.*28 février 2027.*Rien n’est prélevé/); assert.doesNotMatch(t, /Résilier|remboursé|Renoncer|échéance/);
  E().abo.expire = E().chemin.cadeau.fin = new Date(Date.now() - 1000).toISOString(); assert.equal(Etat.premium(), false, "aucune marge après la date"); assert.match(nu(abonnement()), /Tes 2 mois offerts sont finis Tes chiffres sont gardés\. Rien n’a été prélevé/); assert.match(nu(recompenses()), /se sont terminés/);
});
test("un abonnement pris pendant les mois offerts commence après eux, et une année reprise ne perd aucun jour", async () => {
  await monde("simple", "epargne"); seul(); ouvrir(); U.faire("cadeau-activer", {}); fin(); const f = Date.parse(E().abo.expire); await Achats.acheter("annuel"); assert.equal(Math.round((Date.parse(E().abo.expire) - f) / JOUR), 365); assert.equal(E().abo.base, "annuel"); const r = joursRestants(); await Achats.acheter("annuel"); assert.equal(joursRestants(), r + 365);
});
test("déjà abonné : l’année s’allonge, le mois passe deux prélèvements, et arrêter ne fait pas perdre le cadeau", async () => {
  await monde("simple", "epargne"); seul(); ouvrir(); await Achats.acheter("annuel"); const a = joursRestants(); U.faire("cadeau-activer", {}); fin(); assert.ok(joursRestants() - a >= 59 && joursRestants() - a <= 62); assert.equal(E().abo.base, "annuel"); assert.equal(E().chemin.cadeau.sorte, "annee");
  await Achats.renoncer({ nom: "Alix Test", mail: "alix@example.com" }); assert.equal(E().abo.base, "offert"); assert.ok(Etat.premium()); assert.ok(E().abo.renonce, "la preuve de la rétractation reste"); assert.equal(E().chemin.cadeau.sorte, "seul"); Achats.finSimulation(); assert.equal(Etat.premium(), false, "pas deux fois");
  seul(); ouvrir(); await Achats.acheter("mensuel"); const m = Date.parse(E().abo.expire); assert.match(nu(recompenses()), /Tes 2 prochains prélèvements passent à 0 €\. Le prix normal reprend le/); assert.doesNotMatch(nu(recompenses()), /Sans carte bancaire/); U.faire("cadeau-activer", {}); fin(); assert.equal(Date.parse(E().abo.expire), N.plusMois(m)); Achats.finSimulation(); assert.equal(E().abo.base, "offert");
});
test("deux mois après le 31 décembre : le dernier jour de février", () => { assert.equal(new Date(N.plusMois(new Date(2026, 11, 31, 12).getTime())).getDate(), 28); assert.equal(new Date(N.plusMois(new Date(2026, 11, 31, 12).getTime())).getMonth(), 1); });
test("une sauvegarde garde les niveaux, et jette ce qui est abîmé", () => {
  const c = { ...cheminVide(), escales: { bilan: "2026-12-10", ailleurs: "2026-12-10", scan: "hier" }, role: "vigie", cadeau: { le: "2026-12-28T10:00:00.000Z", sorte: "seul", fin: "2027-02-28T10:00:00.000Z" } }, r = relireChemin(c); assert.deepEqual(r.escales, { bilan: "2026-12-10" }); assert.equal(r.role, "vigie"); assert.deepEqual(r.cadeau, c.cadeau);
  const k = relireChemin({ role: "pirate", niveau: 99, cadeau: { le: "x" }, escales: 3 }); assert.equal(k.role, null); assert.equal(k.niveau, undefined); assert.equal(k.cadeau, null); assert.deepEqual(k.escales, {});
});

test("dans « Mon budget », on gagne seulement des badges, et la suite est annoncée clairement, sans commencer ici", async () => {
  await monde("simple", "budget"); seul(); ouvrir(); E().chemin.badges = {}; assert.doesNotMatch(carteApprendre(), /ecusson|coffre/); const t = nu(recompenses()); assert.match(t, /Ensuite : des grades, trois clés et 2 mois offerts\. Voir le chemin Mes badges.*Le chemin vers 2 mois offerts.*Des badges.*Tu es ici.*Un grade à chaque palier.*De Mousse à Amiral.*Trois clés.*Franchis 3 paliers, réussis 6 quêtes, viens 7 jours.*Un coffre à ouvrir.*sans rien acheter.*deuxième parcours. Il est gratuit lui aussi.*comptent déjà.*Voir les parcours/); assert.doesNotMatch(t, /milles|Activer|épargne|placement|livret|\bbours|invest/i); for (const p of [porteRecompenses(), porteRecompenses({ mois: true })]) assert.match(nu(p), /Mes récompenses.*badges? sur \d+, et 2 mois d’abonnement à gagner ensuite/); assert.match(nu(apprendre()), /Mes récompenses/); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null); assert.equal(Etat.premium(), false);
  delete E().chemin.escales.bilan; assert.equal(passage("bilan"), true); assert.equal(E().chemin.escales.bilan, "2026-12-28"); const { LOUPE } = await import("../app/js/contenu/loupe.js"); assert.equal(LOUPE.find((x) => x.a === "quetes").de, 1); assert.equal(LOUPE.find((x) => x.n === "Mes récompenses").de, 0);
  Etat.maj((e) => { e.parcours = "epargne"; }); assert.match(nu(recompenses()), /Ton coffre s’ouvre/); const { choix } = await import("../app/js/ecrans/intro.js"), c = nu(choix()); assert.match(c, /Mon budget.*Des badges à collectionner.*Budget et épargne.*Des grades, et un coffre avec 2 mois du parcours complet/); fin();
});

test("une seule page pour tout : le prochain pas, les clés, le grade, les quêtes, les badges, dans cet ordre", async () => {
  await monde("simple", "epargne"); seul(); const t = nu(recompenses()); assert.match(t, /Mes récompenses Niveau Débutant, palier 1 sur 8 Le coffre de Pépite.*0 clé sur 3 Pour ta prochaine clé.*Faire la leçon.*Les trois clés.*Mon grade.*Mes quêtes.*Mes badges/); assert.equal(t.split("2 mois offerts").length - 1, 1, "le badge à gagner, dit une fois");
  U.faire("cle", { v: "savoir" }); U.faire("lecon-dire", { v: LECONS[0].q[2] }); fin(); assert.match(nu(recompenses()), /Pour ta prochaine clé.*Cette quête compte pour la clé de la curiosité/, "une leçon par jour, puis une quête"); assert.match(nu(porteRecompenses({ mois: true })), /0 clé sur 3 avant tes 2 mois offerts/);
  U.faire("medailles", {}); assert.equal(U.nav.page, "recompenses"); fin(); U.nav.page = "mois";
});
test("le badge des 2 mois compte les jours, s’arrête à la date, et reste acquis", async () => {
  await monde("simple", "epargne"); seul(); ouvrir(); U.faire("cadeau-activer", {}); fin(); const c = E().chemin.cadeau, t0 = Date.parse(c.le), R = N.resteCadeau(c, t0); assert.equal(R.etat, "encours"); assert.equal(R.part, 100); assert.equal(R.jours, 62); assert.equal(R.jours, joursRestants(), "le même compte partout");
  assert.match(nu(recompenses()), /Badge gagné le 28 décembre 2026 2 mois offerts Encore 62 jours\. Ils s’arrêtent tout seuls le 28 février 2027\. Rien n’est prélevé/); assert.match(nu(porteRecompenses({ mois: true })), /2 mois offerts Encore 62 jours, jusqu’au 28 février/); assert.equal(motRecompenses(), "2 mois offerts, encore 62 jours");
  const mi = N.resteCadeau(c, t0 + 31 * JOUR); assert.equal(mi.jours, 31); assert.equal(mi.part, 50); assert.equal(N.resteCadeau(c, Date.parse(c.fin) - 1000).jours, 1);
  E().parcours = "budget"; assert.match(nu(recompenses()), /Badge gagné.*Encore 62 jours/, "un badge gagné se voit dans tous les parcours"); assert.doesNotMatch(nu(recompenses()), /Le chemin vers/);
  E().chemin.cadeau = { ...c, le: new Date(Date.now() - 70 * JOUR).toISOString(), fin: new Date(Date.now() - 1000).toISOString() }; E().abo.expire = E().chemin.cadeau.fin; const f = N.resteCadeau(E().chemin.cadeau, Date.now()); assert.deepEqual([f.etat, f.jours, f.part], ["fini", 0, 0]); assert.match(nu(recompenses()), /Badge gagné.*2 mois offerts.*se sont terminés.*le badge reste à toi/); assert.doesNotMatch(nu(porteRecompenses({ mois: true })), /Encore/);
});
test("déjà abonné : le compte à rebours attend le début des mois offerts", async () => {
  await monde("simple", "epargne"); seul(); ouvrir(); await Achats.acheter("annuel"); U.faire("cadeau-activer", {}); fin(); const R = N.resteCadeau(E().chemin.cadeau, Date.now()); assert.equal(R.etat, "avant"); assert.equal(R.part, 100); assert.match(nu(recompenses()), /2 mois offerts.*Ils commencent le 28 décembre 2027, à la suite de ton année/);
});
test("sur le site où la vente est fermée, rien n’est promis", async () => {
  const src = await (await import("node:fs/promises")).readFile(new URL("../app/js/ecrans/recompenses.js", import.meta.url), "utf8"); assert.match(src, /propose\(\)/); assert.match(src, /vente\(\) \? "Le chemin vers 2 mois offerts" : "Le chemin, étape par étape"/);
});
