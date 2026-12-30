// Les niveaux : ce qui rapporte des milles, ce qui n'en rapporte jamais, les quêtes, et les deux mois offerts dans tous les cas.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const N = await import("../app/js/calculs/niveaux.js"), C = await import("../app/js/contenu/niveaux.js"), { LECONS } = await import("../app/js/contenu/lecons.js"), Etat = await import("../app/js/etat.js"), Achats = await import("../app/js/services/achats.js"), U = await import("../app/js/ui.js");
const { apprendre, carteApprendre } = await import("../app/js/ecrans/apprendre.js"), { passage } = await import("../app/js/ecrans/niveaux.js"), { recompenses, porteRecompenses, motRecompenses } = await import("../app/js/ecrans/recompenses.js"), { abonnement, joursRestants } = await import("../app/js/ecrans/abonnement.js"), { moi } = await import("../app/js/ecrans/plus.js"), { relireChemin, cheminVide } = await import("../app/js/calculs/chemin.js");
const JOUR = 864e5, nu = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), fin = () => { U.nav.feuilles = []; U.nav.pile = []; }, feuille = () => U.nav.feuilles.at(-1)?.vue() || "";
const seul = () => { E().abo = { actif: false, source: null, base: null, expire: null, vu: null }; E().chemin = cheminVide(); E().vus = {}; };
const monter = () => { E().chemin = { ...E().chemin, vus: ["voir", "tenir", "mieux", "proteger", "cote", "grandir"], lues: Object.fromEntries(LECONS.slice(0, 20).map((l, i) => [l.id, `2026-12-${String(i + 1).padStart(2, "0")}`])) }; };
const ouvrir = () => { monter(); E().chemin.justes = Object.fromEntries(Object.entries(E().chemin.lues).slice(0, 10)); }; // les trois clés

test("acheter, vendre, verser, posséder ou importer ne rapporte aucun mille", async () => {
  await monde("simple", "patrimoine"); seul(); const avant = N.carnet(moi()).total;
  Etat.maj((e) => { e.actifs.push({ id: "x1", classe: "cto", nom: "Fonds Alpha", valeur: 900000, qui: e.personnes[0].id }); M().versements.push({ id: "v1", montant: 50000, vers: "livret-a" }); M().depenses[0].ops.push({ id: "o1", montant: 1200, date: "2026-12-04", sig: "relevé" }); M().gel = 50000; });
  assert.equal(N.carnet(moi()).total, avant); for (const m of Object.values(C.MILLES)) assert.doesNotMatch(m.d, /acheter|vendre|vers|import|ami|avis/i);
  Etat.maj(() => { M().depenses[0].ops.push({ id: "o2", montant: 1200, date: "2026-12-05" }); }); assert.ok(N.carnet(moi()).total > avant, "une dépense notée à la main compte");
});
test("dix jours notés par mois au plus, et un vieux mois rempli après coup ne rapporte rien", () => {
  const mois = (cle, n, genere) => ({ cle, genere, charges: [], comptes: [], depenses: [{ id: "d", nom: "Courses", ops: Array.from({ length: n }, (_, i) => ({ id: `${cle}${i}`, montant: 100, date: `${cle}-${String(i + 1).padStart(2, "0")}` })) }] });
  const e = { parcours: "budget", chemin: cheminVide(), vus: {}, mois: { "2026-10": mois("2026-10", 25, new Date("2026-12-20T10:00:00").getTime()), "2026-12": mois("2026-12", 4, new Date("2026-12-02T10:00:00").getTime()) } };
  assert.equal(N.joursNotes(e), 14); assert.equal(N.carnet(e).lignes.find((x) => x.id === "mois").n, 1);
});
test("les niveaux montent, le plus haut atteint reste acquis, et l’échelle ne recule jamais", () => {
  const e = { parcours: "budget", chemin: cheminVide(), vus: {}, mois: {} }; let n = N.niveau(e); assert.equal(n.n, 1); assert.equal(n.grade.nom, "Mousse"); assert.equal(n.part, 0); assert.equal(n.monte, false);
  e.chemin.niveau = 5; n = N.niveau(e); assert.equal(n.n, 5); assert.equal(n.milles, C.GRADES[4].des); assert.equal(n.part, 0); for (let i = 1; i < C.GRADES.length; i++) assert.ok(C.GRADES[i].des > C.GRADES[i - 1].des);
  e.chemin.niveau = 8; n = N.niveau(e); assert.equal(n.suivant, null); assert.equal(n.part, 100); assert.equal(n.reste, 0);
});
test("les deux mois offerts se gagnent sans rien payer, dans le parcours le plus simple", () => {
  // Quelqu'un de tranquille, sans abonnement : une leçon juste et une dépense notée par jour, une page nouvelle un jour sur deux, un geste par semaine.
  const jour = (i) => `2026-12-${String(i).padStart(2, "0")}`, e = { parcours: "budget", chemin: cheminVide(), vus: {}, sauvegarde: null, mois: { "2026-12": { cle: "2026-12", genere: new Date("2026-12-01T10:00:00").getTime(), charges: [], comptes: [], revenus: [], depenses: [{ id: "d", nom: "Courses", ops: [] }] } } };
  let n = 0; while (!N.cadeau(e).libre && n < 31) { n++; const l = LECONS[n - 1], c = e.chemin; e.mois["2026-12"].depenses[0].ops.push({ id: `o${n}`, montant: 100, date: jour(n) }); e.chemin = N.repondre({ ...c, lues: { ...c.lues, [l.id]: jour(n) }, jours: { ...c.jours, [jour(n)]: 1 }, escales: n % 2 && C.ESCALES[(n - 1) / 2] ? { ...c.escales, [C.ESCALES[(n - 1) / 2]]: jour(n) } : c.escales, faits: n % 7 ? c.faits : { ...c.faits, [LECONS.filter((x) => x.geste)[n / 7].id]: jour(n) } }, l.id, true, jour(n)); }
  assert.ok(n >= 10 && n <= 24, `coffre ouvert au bout de ${n} jours`);
});
test("le coffre ne s’ouvre ni en une séance, ni au hasard : trois clés, et une leçon ratée se refait un autre jour", () => {
  let c = { ...cheminVide(), niveau: 8 }; const [l, k] = LECONS, e = () => ({ parcours: "budget", chemin: c, vus: {}, mois: {} }), cle = (id) => N.cles(e()).find((x) => x.id === id);
  for (const x of LECONS) c = N.repondre({ ...c, lues: { ...c.lues, [x.id]: "2026-12-28" } }, x.id, true, "2026-12-28"); assert.ok(cle("savoir").fait && cle("grade").fait); assert.equal(cle("constance").n, 1); assert.equal(N.cadeau(e()).libre, false, "tout le même jour ne suffit pas");
  c = cheminVide(); c = N.repondre(c, l.id, false, "2026-12-28"); c = N.repondre(c, l.id, true, "2026-12-28"); assert.equal(cle("savoir").n, 0, "la bonne réponse vient d’être montrée"); c = N.repondre(c, l.id, true, "2026-12-29"); assert.equal(cle("savoir").n, 1); c = N.repondre(c, l.id, false, "2026-12-30"); assert.equal(cle("savoir").n, 1, "une clé gagnée le reste");
  c = { ...c, jours: Object.fromEntries(Array.from({ length: 90 }, (_, i) => [new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10), 1])) }; const r = relireChemin({ ...c, justes: { [k.id]: "2026-12-01", inconnue: "2026-12-01" }, jours: { ...c.jours, hier: 1 } }); assert.equal(Object.keys(r.jours).length, 60); assert.deepEqual(r.justes, { [k.id]: "2026-12-01" });
});
test("la leçon dit ce que la réponse change pour la clé, et les clés se touchent", async () => {
  await monde("simple", "epargne"); seul(); const [l, k] = LECONS; U.faire("lecon", { v: l.id }); U.faire("lecon-dire", { v: l.q[2] }); assert.match(nu(feuille()), /Clé du savoir : 1 sur 10/); fin();
  U.faire("lecon", { v: k.id }); U.faire("lecon-dire", { v: (k.q[2] + 1) % k.q[1].length }); assert.match(nu(feuille()), /Refais-la un autre jour : juste, elle comptera/); fin(); U.faire("lecon", { v: k.id }); assert.doesNotMatch(nu(feuille()), /comptera/); U.faire("lecon-dire", { v: k.q[2] }); assert.match(nu(feuille()), /Refais-la un autre jour/); assert.equal(Object.keys(E().chemin.justes).length, 1); fin();
  assert.equal(passage("mois"), false); assert.deepEqual(E().chemin.jours, { "2026-12-28": 1 }); const t = nu(recompenses()); assert.match(t, /1 sur 10.*1 sur 7.*niveau \d sur 5/); 
  U.faire("cle", { v: "savoir" }); assert.match(nu(feuille()), new RegExp(LECONS[2].titre)); fin(); for (const v of ["constance", "grade"]) assert.doesNotThrow(() => U.faire("cle", { v })); fin();
});
test("chaque quête mène quelque part, son icône existe, et aucune ne pousse à placer", async () => {
  const { existe } = await import("../app/js/icones.js"); for (const x of [...C.QUETES, ...C.GRADES, ...C.ROLES]) assert.ok(existe(x.icone), x.icone);
  await monde("simple", "epargne"); seul(); const L = N.aVoir(moi()); assert.ok(L.length >= 14); for (const q of L) assert.doesNotMatch(`${q.nom} ${q.dit}`, /placement|livret|\bbourse|\bPEA\b|\binvest|crypto/i, q.id);
  for (const q of L.filter((x) => !x.fait)) { fin(); U.nav.page = "apprendre"; U.nav.p = {}; assert.doesNotThrow(() => U.faire("quete", { v: q.id }), q.id); if (Etat.enDemo()) Etat.quitterDemo(); } fin();
  await new Promise((r) => setTimeout(r, 300)); fin(); if (Etat.enDemo()) Etat.quitterDemo();
});
test("le rôle change seulement l’ordre des quêtes", async () => {
  await monde("simple", "epargne"); seul(); const sans = N.quetes(moi()).map((q) => q.id); E().chemin.role = "cartographe"; assert.deepEqual(N.quetes(moi()).map((q) => q.id), sans); const [un] = N.aFaire(moi(), 1); assert.ok(un.roles.includes("cartographe") || un.id === "mois");
});
test("une page ouverte compte une fois, et rien n’est retenu quand les niveaux sont coupés", async () => {
  await monde("simple", "epargne"); seul(); assert.equal(passage("bilan"), true); assert.equal(passage("bilan"), false); assert.equal(E().chemin.escales.bilan, "2026-12-28"); assert.equal(passage("mois"), false);
  E().reglages.niveaux = false; assert.equal(passage("impots"), false); assert.ok(!E().chemin.escales.impots); assert.doesNotMatch(nu(recompenses()), /Mousse|quête|clé du/i); assert.match(nu(recompenses()), /Mes badges.*Afficher les niveaux et le coffre/); assert.equal(porteRecompenses({ mois: true }), "", "rangés : rien sur la page du mois"); delete E().reglages.niveaux; assert.match(nu(recompenses()), /Mes quêtes/); assert.doesNotMatch(nu(apprendre()), /quête/i, "Apprendre ne garde que les leçons");
});
test("un niveau gagné se fête une seule fois, sur la page du mois", async () => {
  await monde("simple", "epargne"); seul(); monter(); U.faire("niveau-fete", {}); assert.match(nu(feuille()), /Tu gagnes la clé du niveau/); assert.doesNotMatch(nu(feuille()), /2 mois offerts/); fin(); E().chemin.niveau = 1; ouvrir(); const n = N.niveau(moi()); assert.ok(n.monte && n.n >= 5); assert.match(nu(carteApprendre()), new RegExp(`Te voilà ${n.grade.nom}`)); U.faire("niveau-fete", {}); assert.match(nu(feuille()), /2 mois offerts.*Sans carte bancaire.*S’arrête tout seul le 28 février 2027/); assert.match(nu(feuille()), /récompense simulée/); fin(); assert.equal(carteApprendre(), "", "dit une seule fois"); assert.match(porteRecompenses({ mois: true }), /coffre-voir.*Ton coffre s’ouvre/); U.faire("coffre-voir", {}); assert.match(nu(feuille()), /Tu les as gagnés en apprenant.*Sans carte bancaire/); assert.doesNotMatch(porteRecompenses({ mois: true }), /coffre-voir/, "la fête ne se rejoue pas"); fin();
});
test("sans abonnement : deux mois ouverts, rien à résilier, rien à rembourser, et l’accès s’arrête à la date", async () => {
  await monde("simple", "epargne"); seul(); assert.match(nu(recompenses()), /Le coffre de Pépite.*sans rien acheter.*niveau 5, Bosco/); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null, "pas avant les clés"); monter(); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null, "le niveau seul ne suffit pas"); ouvrir(); U.faire("cadeau-activer", {}); fin();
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
  const c = { ...cheminVide(), escales: { bilan: "2026-12-10", ailleurs: "2026-12-10", scan: "hier" }, role: "vigie", niveau: 4, cadeau: { le: "2026-12-28T10:00:00.000Z", sorte: "seul", fin: "2027-02-28T10:00:00.000Z" } }, r = relireChemin(c); assert.deepEqual(r.escales, { bilan: "2026-12-10" }); assert.equal(r.role, "vigie"); assert.equal(r.niveau, 4); assert.deepEqual(r.cadeau, c.cadeau);
  const k = relireChemin({ role: "pirate", niveau: 99, cadeau: { le: "x" }, escales: 3 }); assert.equal(k.role, null); assert.equal(k.niveau, 1); assert.equal(k.cadeau, null); assert.deepEqual(k.escales, {});
});

test("dans « Mon budget », on gagne seulement des badges, et la suite est annoncée clairement, sans commencer ici", async () => {
  await monde("simple", "budget"); seul(); ouvrir(); assert.equal(carteApprendre().includes("nv-"), false); const t = nu(recompenses()); assert.match(t, /Ensuite : des niveaux, trois clés et 2 mois offerts\. Voir le chemin Mes badges.*Le chemin vers 2 mois offerts.*Des badges.*Tu es ici.*Des niveaux.*Huit grades.*Trois clés.*Réponds juste à 10 leçons, viens 7 jours, atteins le niveau 5.*Un coffre à ouvrir.*sans rien acheter.*deuxième parcours. Il est gratuit lui aussi.*comptent déjà.*Voir les parcours/); assert.doesNotMatch(t, /quête|milles|Activer|sur 5|épargne|placement|livret|\bbours|invest/i); for (const p of [porteRecompenses(), porteRecompenses({ mois: true })]) assert.match(nu(p), /Mes récompenses.*badges? sur \d+, et 2 mois à gagner ensuite/); assert.match(nu(apprendre()), /Mes récompenses/); U.faire("cadeau-activer", {}); assert.equal(E().chemin.cadeau, null); assert.equal(Etat.premium(), false);
  assert.equal(passage("bilan"), true); assert.equal(E().chemin.escales.bilan, "2026-12-28"); const { LOUPE } = await import("../app/js/contenu/loupe.js"); assert.equal(LOUPE.find((x) => x.a === "quetes").de, 1); assert.equal(LOUPE.find((x) => x.n === "Mes récompenses").de, 0);
  Etat.maj((e) => { e.parcours = "epargne"; }); assert.match(nu(recompenses()), /Ton coffre s’ouvre/); const { choix } = await import("../app/js/ecrans/intro.js"), c = nu(choix()); assert.match(c, /Mon budget.*Des badges à collectionner.*Budget et épargne.*Des niveaux, et un coffre avec 2 mois du parcours complet/); fin();
});

test("une seule page pour tout : le prochain pas, les clés, le niveau, les quêtes, les badges, dans cet ordre", async () => {
  await monde("simple", "epargne"); seul(); const t = nu(recompenses()); assert.match(t, /Mes récompenses Le coffre de Pépite.*0 clé sur 3 Pour ta prochaine clé.*Faire la leçon.*Les trois clés.*Mon niveau.*Mes quêtes.*Mes badges/); assert.equal(t.split("2 mois offerts").length - 1, 1, "le badge à gagner, dit une fois");
  U.faire("cle", { v: "savoir" }); U.faire("lecon-dire", { v: LECONS[0].q[2] }); fin(); assert.match(nu(recompenses()), /Pour ta prochaine clé.*Cette quête te fait monter vers la clé du niveau/, "une leçon par jour, puis une quête"); assert.match(nu(porteRecompenses({ mois: true })), /0 clé sur 3 avant tes 2 mois offerts/);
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
