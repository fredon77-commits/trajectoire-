// Le chemin du débutant : trente leçons, six paliers, un pas dans la vraie vie, un geste. Chaque compte est refait ici, à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { monde, E, M } from "./pepite-aide.js";
const { LECONS, PALIERS } = await import("../app/js/contenu/lecons.js"), C = await import("../app/js/calculs/chemin.js"), { FAQ } = await import("../app/js/contenu/faq.js"), { existe } = await import("../app/js/icones.js"), Etat = await import("../app/js/etat.js"), Ui = await import("../app/js/ui.js"), { fil } = await import("./pepite-fil.js");
await import("../app/js/ecrans/mois.js"); const A = await import("../app/js/ecrans/apprendre.js"), { PLACEMENTS } = await import("../app/js/contenu/taux.js"), nu = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const textes = (l) => [l.titre, ...l.texte, l.exemple, l.geste, l.q[0], ...l.q[1], l.q[3]].filter(Boolean);

test("trente leçons, cinq par palier, courtes, avec une bonne réponse et une fiche qui existe", () => {
  assert.equal(LECONS.length, 30); assert.equal(PALIERS.length, 6); assert.equal(new Set(LECONS.map((l) => l.id)).size, 30); for (const p of PALIERS) { assert.equal(LECONS.filter((l) => l.palier === p.id).length, 5, p.id); assert.ok(existe(p.icone), p.icone); assert.ok(p.fini && p.but, p.id); }
  assert.deepEqual([...new Set(LECONS.map((l) => l.palier))], PALIERS.map((p) => p.id), "les leçons suivent les paliers");
  for (const l of LECONS) { const [q, R, bon, suite] = l.q, mots = textes(l).join(" ").split(/\s+/).length; assert.ok(q && R.length >= 2 && R.length <= 3 && R[bon] && suite, l.id); assert.ok(FAQ.some((f) => f.id === l.fiche), `${l.id} : ${l.fiche}`); assert.ok(mots <= 200, `${l.id} : ${mots} mots, plus d’une minute`); assert.ok(l.titre.length <= 46, l.titre); if (l.ou) assert.ok(l.geste && Ui.connue(l.ou[1]), l.id); }
  assert.ok(LECONS.filter((l) => l.geste).length >= 12, "assez de gestes pour en changer chaque semaine");
});
test("les leçons expliquent sans jamais dire où placer son argent, et sans promesse", () => {
  for (const l of LECONS) for (const t of textes(l)) { assert.doesNotMatch(t, /\b(?:tu devrais (?:placer|investir|acheter)|place(?:r)? ton argent (?:dans|sur)|achète (?:un|des|le) (?:etf|action|crypto)|investis|je te conseille|le meilleur placement|gagne(?:r)? plus sans)\b/i, t); assert.doesNotMatch(t, /[—·]|'/, `ponctuation : ${t}`); assert.doesNotMatch(t, /\b(?:n[°o] ?1|unique|garanti à 100|sans aucun danger)\b/i, t); }
  for (const id of ["risque", "mots", "panier", "frais"]) assert.match(textes(C.LECON[id]).join(" "), /baiss|arnaque|risque|frais/i, id);
});
test("les comptes des exemples tombent juste", () => {
  assert.equal(900 - 600 - 200, 100); assert.equal(500 - 450, 50); assert.equal(15 * 12, 180); assert.equal(600 / 12, 50); assert.equal(360 / 12, 30); assert.equal(120 / 10, 12); assert.equal(80 / 8, 10); assert.equal((999 * 12) / 100, 119.88); assert.equal(2 / 0.5, 4); assert.equal(80 / 200, 0.4); assert.equal(20 / 2, 10); assert.equal(30 / 2, 15); assert.equal(30 * 12, 360); assert.equal(25 * 3, 75); assert.equal(25 + 40 + 35, 100); assert.equal(10 * 52, 520); assert.equal(5 * 52, 260); assert.equal(900 / 9, 100); assert.equal(600 / 6, 100); assert.equal(Math.round(104000 * 1.04 - 104000), 4160); assert.equal(3000 + 5000 - 2000, 6000); assert.equal(1000 * 0.2, 200); assert.equal(50 * 0.8, 40); assert.equal(10000 * 0.01, 100);
  const fin = (f) => { let v = 0; for (let i = 0; i < 240; i++) v = (v + 100) * (1 + (0.05 - f)) ** (1 / 12); return v; }; assert.ok(Math.abs(fin(0.003) - 39300) < 500, String(fin(0.003))); assert.ok(Math.abs(fin(0.015) - 34500) < 500, String(fin(0.015)));
  const t = C.LECON.livrets.texte.join(" "), T = (id) => PLACEMENTS.find((p) => p.id === id).taux; for (const id of ["livret-a", "lep"]) assert.ok(t.includes(T(id).toLocaleString("fr-FR")), id); assert.equal(T("livret-a"), T("ldds"), "le texte dit le même taux pour les deux");
});

const etat = (p = "budget", x = {}) => ({ parcours: p, mois: {}, vus: {}, chemin: { ...C.cheminVide(), ...x } }), lu = (...ids) => Object.fromEntries(ids.map((i, k) => [i, `2026-12-${String(k + 1).padStart(2, "0")}`])), cinq = (p) => LECONS.filter((l) => l.palier === p).map((l) => l.id);
test("la leçon du jour : une par jour, dans l'ordre, et rien ne se perd après une pause", () => {
  const e = etat(); assert.equal(C.duJour(e, "2026-12-01").lecon.id, "budget"); e.chemin = C.lireLecon(e.chemin, "budget", "2026-12-01"); assert.equal(C.duJour(e, "2026-12-01"), null, "une par jour suffit"); assert.equal(C.duJour(e, "2026-12-02").lecon.id, "solde");
  assert.equal(C.duJour(e, "2027-03-15").lecon.id, "solde", "trois mois plus tard, on reprend au même endroit"); assert.deepEqual(C.lireLecon(e.chemin, "budget", "2027-03-15").lues, { budget: "2026-12-01" }, "relire ne change pas la date"); assert.equal(C.lireLecon(e.chemin, "inconnue", "2026-12-02"), e.chemin);
});
test("un palier : cinq leçons et un pas dans la vraie vie, l'un sans l'autre ne suffit pas", () => {
  const e = etat("budget", { lues: lu(...cinq("voir")) }); assert.equal(C.avancer(e).finis, 0); assert.equal(C.avancer(e).ici.id, "voir"); e.mois["2026-12"] = { genere: 1, depenses: [], versements: [] }; const R = C.avancer(e); assert.equal(R.finis, 1); assert.equal(R.ici.id, "tenir"); assert.equal(R.total, 5); assert.equal(R.jours, 5);
  assert.deepEqual(C.duJour(e, "2026-12-09").quoi, "palier"); e.chemin = C.feter(e.chemin, "voir"); assert.equal(C.duJour(e, "2026-12-09").quoi, "lecon", "fêté une seule fois");
  const op = (d) => ({ id: d, montant: 500, date: d }); e.mois["2026-12"].depenses = [{ ops: [op("2026-12-01"), op("2026-12-01"), op("2026-12-03")] }]; e.mois["2026-11"] = { depenses: [{ ops: [op("2026-11-20"), op("2026-11-21")] }] };
  const pas = () => C.avancer(e).paliers.map((p) => p.pas.fait), T = C.avancer(e).paliers[1].pas; assert.deepEqual([T.n, T.sur, T.fait], [4, 5, false], "quatre jours différents, pas quatre dépenses"); e.mois["2026-11"].depenses[0].ops.push(op("2026-11-25")); assert.deepEqual(pas(), [true, true, false, false, false, false]);
  e.chemin = C.accomplir(C.prendre(e.chemin, "charges", "2026-12-02"), "2026-12-04"); e.mois["2026-12"].matelas = 10000; assert.deepEqual(pas(), [true, true, true, false, false, false], "« Mon budget » n’a pas de matelas"); e.parcours = "epargne"; assert.equal(pas()[3], true); e.mois["2026-12"].versements = [{ montant: 500 }]; assert.equal(pas()[4], true); assert.equal(pas()[5], false); e.vus.demo = true; assert.equal(pas()[5], true);
});
test("le geste : pris, fait ou laissé, sans reproche", () => {
  let c = C.cheminVide(); assert.equal(C.prendre(c, "budget", "2026-12-01"), c, "cette leçon n’a pas de geste"); c = C.prendre(c, "abonnements", "2026-12-01"); assert.deepEqual(c.geste, { id: "abonnements", depuis: "2026-12-01" }); assert.equal(C.duJour({ ...etat("budget", { ...c, lues: { budget: "2026-12-02" } }) }, "2026-12-02").quoi, "geste"); assert.deepEqual(C.laisser(c).faits, {}); c = C.accomplir(c, "2026-12-05"); assert.equal(c.geste, null); assert.deepEqual(c.faits, { abonnements: "2026-12-05" });
});
test("une sauvegarde d'avant, ou abîmée, se relit", () => {
  const base = JSON.parse(JSON.stringify(Etat.neuf())); delete base.chemin; assert.deepEqual(Etat.relire(base).chemin, C.cheminVide());
  assert.deepEqual(Etat.relire({ ...base, chemin: { lues: { budget: "2026-12-01", faux: "2026-12-01", solde: "hier" }, geste: { id: "budget", depuis: "2026-12-01" }, faits: [], vus: ["voir", "voir", "x"] } }).chemin, { ...C.cheminVide(), lues: { budget: "2026-12-01" }, vus: ["voir"] }); for (const x of [null, 3, "a", []]) assert.deepEqual(C.relireChemin(x), C.cheminVide());
});

test("les écrans : la page, la carte du mois, la leçon et « Chez toi » avec ses vrais chiffres", () => {
  monde("riche", "budget"); assert.match(nu(A.apprendre()), /Palier 1 sur 6.*Ta première minute.*Un budget, ce n’est pas se priver.*Mes récompenses.*badge.*Le geste de « Tenir ton mois ».*Les six paliers.*1\. Voir clair/); assert.doesNotMatch(nu(A.apprendre()), /Matelot|quêtes|coffre/, "les récompenses ont leur page"); assert.equal(A.carteApprendre(), "");
  for (const p of ["epargne", "patrimoine"]) { monde("riche", p); assert.match(nu(A.apprendre()), /Palier 1 sur 6.*Ta première minute.*Un budget, ce n’est pas se priver.*Mes récompenses.*clés? sur 3.*Les six paliers.*1\. Voir clair/, p); assert.match(nu(A.carteApprendre()), /Te voilà Matelot/, "un niveau gagné se fête sur la page du mois"); E().chemin.niveau = 2; assert.equal(A.carteApprendre(), "", "la leçon n’est pas répétée sur la page du mois"); assert.equal(A.aLire(), true, p); assert.doesNotMatch(A.apprendre(), /undefined|NaN|null|\[object/, p); }
  monde("riche", "budget"); const m = M(), b = Etat.B(); m.genere = 1; for (const l of LECONS) assert.doesNotMatch(A.chezToi(l.id), /undefined|NaN|null|Infinity|\[object/, l.id);
  assert.match(nu(A.chezToi("charges")).replace(/\s/g, " "), new RegExp(Ui.eur(m.charges.reduce((t, c) => t + (c.montant || 0), 0)).replace(/\s/g, " ").replace(/[$.]/g, "\\$&"))); assert.ok(A.chezToi("budget").includes(Ui.eur(Math.abs(b.finApres)))); m.genere = null; for (const l of LECONS) assert.equal(A.chezToi(l.id), "", "mois pas généré : rien à dire de sûr");
});
test("le parcours d'une leçon, du premier geste à la suivante", () => {
  monde("riche", "budget"); Ui.faire("lecon", { v: "charges" }); const vue = () => Ui.nav.feuilles.find((f) => f.cle === "lecon" && !f.sort).vue(); assert.doesNotMatch(vue(), /Terminé/, "pas de sortie avant la réponse"); assert.deepEqual(E().chemin.lues, {});
  Ui.faire("lecon-dire", { v: "0" }, null); assert.match(nu(vue()), /Pas tout à fait\..*c’est une charge fixe/); assert.ok(E().chemin.lues.charges, "se tromper compte aussi"); Ui.faire("lecon-dire", { v: "1" }, null); assert.match(nu(vue()), /Pas tout à fait/, "la réponse ne change plus"); Ui.faire("geste-prendre", { v: "charges" }); assert.equal(E().chemin.geste.id, "charges"); assert.match(nu(vue()), /C’est noté/);
  Ui.faire("lecon-fin"); Ui.faire("geste-fait", {}, null); assert.ok(E().chemin.faits.charges); assert.equal(E().chemin.geste, null);
});
test("la démo garde ses propres mois, mais les leçons lues restent à la personne", () => {
  monde("riche", "budget"); E().chemin = C.lireLecon(E().chemin, "budget", "2026-12-01"); Etat.entrerDemo(); assert.deepEqual(E().chemin.lues, { budget: "2026-12-01" }); assert.equal(A.carteApprendre(), "", "pas de leçon par-dessus la démo"); E().chemin = C.lireLecon(E().chemin, "solde", "2026-12-02"); Etat.quitterDemo(); assert.deepEqual(Object.keys(E().chemin.lues), ["budget", "solde"]);
});
test("Pépite : « apprends-moi », « par où je commence », « mon palier », « un défi », dits comme on parle", async () => {
  const un = async (q, p = "budget") => { monde("riche", p); return fil().parle(q); };
  for (const q of ["apprends-moi à gérer mon argent", "je n'y connais rien, par où commencer ?", "je suis nulle en budget", "j'ai jamais tenu un budget de ma vie", "je veux apprendre la finance", "je pars de zéro", "je veux apprendre", "forme-moi", "apprends moi les bases", "je suis débutant", "j'y connais rien en finance"]) assert.match(await un(q), /une leçon d’une minute par jour/, q);
  for (const q of ["donne-moi la leçon du jour", "la leçon du jour", "mes leçons", "une leçon stp"]) assert.match(await un(q), /leçon du jour : « Un budget/, q);
  for (const q of ["c'est quoi mon palier", "je suis à quel palier", "mon palier ?"]) assert.match(await un(q), /Tu es au palier 1 sur 6, « Voir clair »/, q); assert.match(await un("un défi pour la semaine"), /petit geste/); assert.match(await un("lance-moi un défi"), /petit geste/); assert.match(await un("comment devenir frugal"), /garder ce qui compte/); assert.match(await un("comment moins consommer"), /Un geste à la fois/);
  // Ce qui n'est pas pour cette page reste à sa place.
  for (const q of ["leçon de conduite 45 euros", "comment tenir un budget", "c'est quoi le frugalisme", "j'y connais rien en bourse, par où commencer", "je suis dans quelle tranche d'impôt", "apprends-moi ce qu'est un découvert", "ajoute 30 euros de cours de piano", "je n'y connais rien en crypto"]) assert.doesNotMatch(await un(q, "epargne"), /leçon d’une minute par jour|leçon du jour|Tu es au palier|petit geste/, q);
});
test("les onglets : « Apprendre » pour qui débute, et partout depuis « Plus »", () => {
  const main = fs.readFileSync(new URL("../app/js/main.js", import.meta.url), "utf8"); assert.match(main, /budget: \["mois", "apprendre"/); assert.match(main, /epargne: \["mois", "apprendre", "bilan", "placer"/); assert.match(fs.readFileSync(new URL("../app/js/ecrans/plus.js", import.meta.url), "utf8"), /data-v="apprendre"/);
});
test("après une leçon ouverte au milieu du chemin, « La suite » est la suivante, pas la toute première", async () => {
  const { suivante } = await import("../app/js/calculs/chemin.js"), { LECONS } = await import("../app/js/contenu/lecons.js"), e = { chemin: { lues: {} } }, i = 12;
  assert.equal(suivante(e, LECONS[i].id).id, LECONS[i + 1].id); assert.equal(suivante(e, LECONS.at(-1).id).id, LECONS[0].id, "après la dernière, la première laissée derrière"); assert.equal(suivante(e).id, LECONS[0].id);
  e.chemin.lues = Object.fromEntries(LECONS.map((l) => [l.id, "2026-12-26"])); assert.equal(suivante(e, LECONS[i].id), null);
});
