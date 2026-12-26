// Ce que mon argent me rapporte : revenus notés mois par mois, intérêts des livrets estimés. Montants inventés, calculs refaits à la main.
import test from "node:test"; import assert from "node:assert/strict";
import { quiVersent, rapporte, dividendes, rendementLoyer, duMois, anneesDe, parGenre, tauxDe } from "../app/js/calculs/rapporte.js"; import { positions } from "../app/js/calculs/performance.js"; import { PLACEMENTS } from "../app/js/contenu/taux.js";
import { mesurer } from "../app/js/calculs/patrimoine.js"; import { ajouterOp, modifierOp, relireActif } from "../app/js/calculs/mouvements.js";
const a = (id, classe, valeur, o = {}) => ({ id, classe, nom: id, valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o }), rev = (d, montant, id = d) => ({ id, d, t: "revenu", montant }), P = (...actifs) => positions({ personnes: [{ id: "p1", nom: "Moi" }], actifs }, { vue: "biens" }), J = "2026-12-24", taux = (id) => PLACEMENTS.find((p) => p.id === id).taux;

test("loyers et dividendes, dans leur mois et par ligne", () => {
  const L = P(a("studio", "locatif", 9800000, { ops: [rev("2026-01-05", 52000), rev("2026-02-05", 52000), rev("2025-12-05", 50000)] }), a("etf", "etf", 0, { quantite: 10, prix: 5000, enveloppe: "pea", ops: [{ id: "x", d: "2025-01-01", t: "achat", q: 10, prix: 4000, montant: 40000 }, rev("2026-02-12", 1234)] })), r = rapporte(L, 2026, J);
  assert.equal(r.note, 105234); assert.equal(r.estime, 0); assert.deepEqual(r.mois.slice(0, 3).map((m) => m.note), [52000, 53234, 0]); assert.deepEqual(r.sources.map((s) => [s.nom, s.genre, s.total]), [["studio", "Loyers", 104000], ["etf", "Dividendes", 1234]]); assert.equal(r.avant, 50000); assert.equal(r.parMois, undefined, "plus de moyenne par mois"); assert.deepEqual(anneesDe(L, 2026), [2026, 2025]); assert.equal(rapporte(L, 2025, J).note, 50000); assert.deepEqual(duMois(r, 1).map((x) => x.montant), [52000, 1234]); assert.deepEqual(parGenre(r).map((g) => g.genre), ["Loyers", "Dividendes"]);
});
test("un livret : estimation au 31 décembre, remplacée par les vrais intérêts", () => {
  const r = rapporte(P(a("l", "livret-a", 1000000)), 2026, J), attendu = Math.round(1000000 * taux("livret-a") / 100); assert.equal(r.note, 0); assert.equal(r.estime, attendu); assert.equal(r.mois[11].estime, attendu); assert.equal(r.sources[0].taux.sien, false); assert.equal(duMois(r, 11)[0].o, null);
  const v = rapporte(P(a("l", "livret-a", 1000000, { ops: [rev("2026-01-02", 16000)] })), 2026, J); assert.equal(v.estime, 0); assert.equal(v.note, 16000); assert.equal(rapporte(P(a("l", "livret-a", 1000000)), 2025, J).total, 0, "une année passée ne s’invente pas");
});
test("ouvert en cours d’année : une partie de l’année seulement", () => { const r = rapporte(P(a("l", "ldds", 1000000, { depuis: "2026-07-02", cout: 1000000 })), 2026, J); assert.equal(r.estime, Math.round(1000000 * taux("ldds") / 100 * 183 / 365)); });
test("taux inconnu : à compléter, jamais deviné ; le taux de la personne passe d’abord", () => {
  const r = rapporte(P(a("b", "livret-bancaire", 500000), a("pel", "pel", 500000), a("cc", "compte-courant", 500000), a("vide", "livret-a", 0)), 2026, J); assert.deepEqual(r.inconnus.map((p) => p.id), ["b", "pel"]); assert.equal(r.total, 0);
  const s = rapporte(P(a("b", "livret-bancaire", 500000, { taux: 1.2 }), a("l", "livret-jeune", 100000, { taux: 3 })), 2026, J); assert.equal(s.estime, 6000 + 3000); assert.equal(s.inconnus.length, 0); assert.equal(tauxDe(P(a("b", "livret-bancaire", 1, { taux: 90 }))[0]), null); assert.equal(tauxDe(P(a("n", "pel", 100, { depuis: "2026-03-01" }))[0]).taux, taux("pel"));
});
test("rien, mouvements sans date ou négatifs, très grands montants", () => {
  assert.equal(rapporte([], 2026, J).total, 0); assert.deepEqual(anneesDe([], 2026), [2026]); const r = rapporte(P(a("m", "locatif", 1, { ops: [rev(null, 500), rev("2026-05-05", -300), rev("2026-06-06", 99999999900)] })), 2026, J); assert.equal(r.note, 99999999900); assert.ok(Number.isSafeInteger(r.total));
});
test("la comparaison avec l’an dernier s’arrête à la même date", () => { const L = P(a("s", "locatif", 1, { ops: [rev("2025-03-01", 100), rev("2025-11-01", 1000), rev("2026-03-01", 150)] })); assert.equal(rapporte(L, 2026, "2026-04-10").avant, 100); assert.equal(rapporte(L, 2026, J).avant, 1100); });

// --- mes dividendes ---
const titre = (id, q, prix, o = {}) => a(id, "action", null, { quantite: q, prix, enveloppe: "cto", ...o });
test("mes dividendes : reçus, prévus d’après la personne, sinon d’après les 12 derniers mois, jamais devinés", () => {
  const L = P(titre("ecrit", 20, 5000, { divPart: 320.5 }), titre("recu", 10, 10000, { ops: [{ id: "x", d: "2024-01-01", t: "achat", q: 10, prix: 9000, montant: 90000 }, rev("2025-12-30", 700), rev("2026-06-10", 900), rev("2025-06-10", 800)] }), titre("rien", 5, 1000), a("scpi", "scpi", 300000, { divAn: 13500 }), a("l", "livret-a", 500000), a("btc", "bitcoin", null, { quantite: 1, prix: 100 })), D = dividendes(L, 2026, J);
  assert.deepEqual(D.L.map((x) => [x.p.id, x.recu, x.prevu]), [["scpi", 0, 13500], ["ecrit", 0, 6410], ["recu", 900, 1600], ["rien", 0, null]]); assert.equal(D.recu, 900); assert.equal(D.prevu, 13500 + 6410 + 1600); assert.equal(D.suivi, true);
  assert.equal(D.L[1].rend.toFixed(2), "6.41"); assert.equal(D.L[0].rend, 4.5); assert.equal(D.L[3].rend, null); assert.equal(dividendes(L, 2025, J).recu, 1500);
});
test("mes dividendes : zéro écrit, ligne vendue, PEA entier, rien du tout", () => {
  const vendu = titre("vendu", null, 5000, { divPart: 100, ops: [{ id: "x", d: "2025-01-01", t: "achat", q: 4, prix: 4000, montant: 16000 }, rev("2026-03-01", 300), { id: "y", d: "2026-04-01", t: "vente", q: 4, prix: 5000, montant: 20000 }] });
  const D = dividendes(P(titre("zero", 3, 1000, { divPart: 0, ops: undefined }), vendu, a("pea", "pea", 400000), a("pea2", "pea", 100000, { ops: [rev("2026-02-02", 450)] })), 2026, J), par = Object.fromEntries(D.L.map((x) => [x.p.id, x]));
  assert.equal(par.zero.dit, 0); assert.equal(par.zero.prevu, 0); assert.equal(par.vendu.recu, 300); assert.equal(par.vendu.prevu, null); assert.equal(par.vendu.tenue, false); assert.equal(par.pea.prevu, null, "un PEA noté en un seul montant est listé, sans rien deviner"); assert.equal(par.pea.tenue, true); assert.equal(par.pea2.prevu, 450);
  assert.deepEqual(dividendes([], 2026, J), { L: [], recu: 0, prevu: 0, suivi: false });
});
test("mes dividendes : un montant abîmé est retiré à la relecture, et l’export le garde", async () => {
  const { relireActif } = await import("../app/js/calculs/mouvements.js"), { lignesExport, relireExport } = await import("../app/js/calculs/tableau-export.js");
  assert.equal("divPart" in relireActif(titre("x", 1, 1, { divPart: -3 })), false); assert.equal("divAn" in relireActif(a("x", "scpi", 1, { divAn: "douze" })), false); assert.equal(relireActif(titre("x", 1, 1, { divPart: 12.25 })).divPart, 12.25);
  const R = lignesExport({ parcours: "patrimoine", personnes: [{ id: "p1", nom: "Moi" }], actifs: [titre("Titre", 2, 1000, { divPart: 12.25 }), a("Pierre", "scpi", 300000, { divAn: 13500 })] }, { jour: J }), csv = R.map((l) => l.map((x) => `"${x}"`).join(";")).join("\n"), lu = relireExport(new TextEncoder().encode(csv));
  assert.equal(lu.lignes[0].fiche.divPart, 12.25); assert.equal(lu.lignes[1].fiche.divAn, 13500);
});

// --- « Mes dividendes » se voit toujours : le 26 décembre 2026, une personne sans action ni ETF ne trouvait pas la section ---
test("mes dividendes : en évidence sur Patrimoine et en haut de « Ce que mon argent me rapporte », même sans aucune ligne", async () => {
  globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
  const { monde, E, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { mesRevenus } = await import("../app/js/ecrans/rapporte.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), y = +new Date().toISOString().slice(0, 4);
  monde("vide", "patrimoine"); nav.feuilles = []; nav.pile = []; const carte = /data-k="dividendes" data-a="rapporte" data-v="dividendes"/;
  E().actifs = []; assert.match(patrimoine(), carte, "patrimoine vide");
  E().actifs = [a("l", "lep", 1000000, { maj: `${y}-01-01` })]; assert.match(patrimoine(), carte, "un livret seul");
  faire("rapporte", {}); assert.match(mesRevenus(), /data-a="rap-vue" data-o="dividendes"/); assert.match(nu(mesRevenus()), /^Ce que mon argent me rapporte Tout Mes dividendes/);
  faire("rap-vue", { o: "dividendes" }); const vide = mesRevenus(); assert.match(nu(vide), /^Mes dividendes .*Tes dividendes s’afficheront ici/); assert.match(vide, /data-a="rap-div-ajout"/); assert.doesNotMatch(nu(vide), /LEP|intérêts/i); faire("rap-div-ajout", {}); assert.equal(nav.page, "ajouter"); assert.equal(nav.p.g, "bourse");
  E().actifs = [a("l", "lep", 1000000), titre("e", 10, 5000, { divPart: 240 }), a("pea", "pea", 400000, { divAn: 12000 })]; nav.pile = []; nav.page = "patrimoine"; nav.p = {};
  assert.match(nu(patrimoine()), /Mes dividendes Reçus \d{4} 0 € Sur un an ≈ 144 € Par mois ≈ 12 €/);
  faire("rapporte", { v: "dividendes" }); const t = nu(mesRevenus()); assert.match(t, /Prévus sur un an .*Soit par mois ≈ 12 €/); assert.match(t, /Ligne par ligne ≈ 144 € par an/); assert.doesNotMatch(t, /Livret|LEP/);
  faire("rapporte", {}); assert.match(nu(mesRevenus()), /^Ce que mon argent me rapporte/); nav.page = "patrimoine"; nav.pile = []; nav.p = {};
});

// --- une SCPI dans une assurance vie, du crowdfunding (message 123) ---
const av = (o = {}) => a("av", "assurance-vie", 1000000, { verse: [{ id: "s1", nom: "SCPI A", montant: 12000, mois: 3 }, { id: "s2", nom: "SCPI B", montant: 1000, mois: 1 }], ...o });
test("les SCPI d’un contrat noté en un seul montant ont chacune leur ligne, sans rien ajouter au patrimoine", () => {
  const L = P(av(), a("cf", "crowdfunding-immo", 200000, { divAn: 24000 }), a("autre", "assurance-vie", 300000), a("l", "livret-a", 500000)), D = dividendes(L, 2026, J);
  assert.deepEqual(D.L.map((x) => [x.nom, x.p.id, x.prevu]), [["SCPI A", "av", 48000], ["cf", "cf", 24000], ["SCPI B", "av", 12000]]); assert.equal(D.prevu, 84000); assert.equal(D.L[0].rend, null, "on ne connaît pas sa valeur : pas de rendement"); assert.equal(L.reduce((t, p) => t + p.valeur, 0), 2000000);
});
test("d’un contrat, seuls les revenus de ses SCPI sont des dividendes, pas les intérêts de son fonds euros", () => {
  const L = P(av({ ops: [{ ...rev("2026-04-10", 12000), src: "s1" }, rev("2026-01-02", 25000), { ...rev("2025-10-10", 11000), src: "s1" }] })), D = dividendes(L, 2026, J); assert.equal(D.recu, 12000); assert.equal(D.L.find((x) => x.s.id === "s1").recu, 12000); assert.equal(D.prevu, 60000); assert.equal(dividendes(L, 2025, J).recu, 11000);
  assert.deepEqual(rapporte(quiVersent(L), 2026, J).mois.map((m) => m.note).filter(Boolean), [12000]); assert.equal(rapporte(L, 2026, J).note, 37000, "l’onglet Tout compte tout");
  const O = P(a("av", "assurance-vie", 1000000, { ops: [{ ...rev("2026-04-10", 12000), src: "partie" }] })), E = dividendes(O, 2026, J); assert.deepEqual(E.L.map((x) => [x.s, x.recu]), [[null, 12000]], "une SCPI supprimée garde ce qu’elle a versé");
});
test("relu depuis le téléphone : les sources abîmées partent, les bonnes restent, et le mouvement garde sa SCPI", () => {
  const E = { personnes: [{ id: "p1", nom: "Moi" }], actifs: [a("av", "assurance-vie", 1000000, { maj: "2026-01-01", verse: [{ id: "s1", nom: "A", montant: 12000, mois: 3 }, null, { nom: "x", montant: -5, mois: 1 }, { id: 4, nom: "B".repeat(90), montant: 10.4, mois: 5 }] }), a("vide", "assurance-vie", 1, { verse: "oups" })] }; E.actifs = E.actifs.map(relireActif);
  assert.deepEqual(E.actifs[0].verse, [{ id: "s1", nom: "A", montant: 12000, mois: 3 }, { id: "4", nom: "B".repeat(40), montant: 10, mois: 12 }]); assert.equal("verse" in E.actifs[1], false);
  const r = ajouterOp(E.actifs[0], { id: "o1", d: "2026-04-10", t: "revenu", montant: 12000, src: "s1" }, { jour: J }); assert.equal(r.ok, true); assert.equal(mesurer(r.a).valeur, 1012000, "le loyer reste dans le contrat"); assert.equal(r.a.ops.at(-1).src, "s1"); const m = modifierOp(r.a, "o1", { montant: 13000 }, { jour: J }); assert.equal(m.a.ops.at(-1).src, "s1"); assert.equal(mesurer(m.a).valeur, 1013000);
});
test("une SCPI supprimée ne compte plus dans ce qui est prévu", () => { const D = dividendes(P(a("av", "assurance-vie", 1000000, { ops: [{ ...rev("2026-04-10", 12000), src: "partie" }] })), 2026, J); assert.equal(D.recu, 12000); assert.equal(D.prevu, 0); });

// --- une ligne ajoutée à la main, avec son titre à soi : un parking, un loyer, autre chose (message 128) ---
test("un loyer et son rythme : attendu sur un an, déjà reçu, prochain", async () => {
  const { loyerDe, prochainLoyer, aLoyer } = await import("../app/js/calculs/rapporte.js"), v = (montant, mois) => ({ verse: [{ id: "loyer", nom: "x", montant, mois }] });
  const pk = a("pk", "parking", 0, { ...v(12000, 4), loyer: 3000, ops: [rev("2025-11-02", 12000), rev("2026-03-02", 12000)] }), livre = a("li", "autre", 0, v(5000, 6)), nu1 = a("vo", "autre", 900000), st = a("st", "locatif", 9000000, { loyer: 60000 });
  assert.deepEqual([pk, livre, nu1].map(aLoyer), [true, true, false]); assert.deepEqual(loyerDe(st), { montant: 60000, mois: 1 }); assert.equal(prochainLoyer(pk), "2026-07"); assert.equal(prochainLoyer(a("p", "parking", 0, { ...v(100, 4), ops: [rev("2026-10-02", 100)] })), "2027-02"); assert.equal(prochainLoyer(livre), null);
  const D = dividendes(P(pk, livre, nu1, st, a("vide", "parking", 1000000)), 2026, J), x = Object.fromEntries(D.L.map((y) => [y.p.id, [y.loue, y.recu, y.prevu]])); assert.deepEqual(x, { st: [true, 0, 720000], pk: [true, 12000, 36000], li: [true, 0, 10000] }); assert.equal(D.recu, 12000);
  assert.equal(rendementLoyer({ ...pk, cout: 600000, valeur: 600000 }, J)?.loyers, 36000, "le rendement suit le rythme");
});
test("le titre est libre et range la ligne ; sans valeur, elle ne change pas le patrimoine", async () => {
  const { rangerTitre } = await import("../app/js/ecrans/verse.js"); for (const [t, c] of [["Parking de Camille", "parking"], ["Mon garage", "parking"], ["Studio rue Haute", "locatif"], ["T2 Lyon", "locatif"], ["Local du bas", "commerce"], ["Droits de mon livre", "autre"], ["", "autre"]]) assert.equal(rangerTitre(t), c, t);
  const { monde, E, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { mesRevenus, carteRapporte } = await import("../app/js/ecrans/rapporte.js"), { mesurer } = await import("../app/js/calculs/patrimoine.js"), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), el = (value) => ({ value, closest: () => null }), noter = async (id) => { faire("rap-ligne", { v: id }); faire("mv-ok", {}, null); await new Promise((o) => setTimeout(o, 20)); nav.feuilles = []; };
  monde("vide", "patrimoine"); nav.feuilles = []; E().actifs = [a("l", "livret-a", 100000)]; faire("rapporte", { v: "dividendes" }); assert.match(nu(mesRevenus()), /Ajouter à la main/);
  faire("verse-neuf", {}); faire("verse-montant", {}, el("75")); faire("verse-ok", {}, null); assert.equal(E().actifs.length, 1, "sans titre, rien ne s’ajoute"); faire("verse-nom", {}, el("Parking de Camille")); faire("verse-mois", { o: "4" }); faire("verse-ok", {}, null);
  const p = E().actifs[1]; assert.deepEqual([p.classe, p.nom, p.loyer, p.verse[0].montant, p.verse[0].mois, mesurer(p).valeur], ["parking", "Parking de Camille", 1875, 7500, 4, 0]);
  assert.match(nu(mesRevenus()), /Parking de Camille 75 € tous les 4 mois 0 € reçus sur 225 € attendus en \d{4}\. Reste 225 €\. J’ai reçu 75 €/); await noter(p.id); assert.equal(E().actifs[1].ops.at(-1).montant, 7500); assert.match(nu(mesRevenus()), /75 € reçus sur 225 € attendus en \d{4}\. Reste 150 €\. Prochain :/);
  E().actifs.push(titre("e", 10, 5000, { divPart: 240 })); assert.match(nu(mesRevenus()), /Loyers et autres ≈ 225 € par an .*Dividendes, ligne par ligne ≈ 24 € par an/); assert.match(nu(carteRapporte()), /75 € notés/);
  faire("verse-voir", { v: p.id, s: "loyer" }); faire("verse-nom", {}, el("Mon parking")); faire("verse-montant", {}, el("90")); faire("verse-mois", { o: "3" }); faire("verse-ok", {}, null); assert.deepEqual([E().actifs[1].nom, E().actifs[1].loyer, E().actifs[1].verse[0].mois, E().actifs[1].ops.length], ["Mon parking", 3000, 3, 1]);
  faire("verse-voir", { v: p.id, s: "loyer" }); faire("verse-suppr", {}, null); assert.equal(E().actifs.some((x) => x.id === p.id), false, "sans valeur, la ligne part en entier");
  E().actifs.push(a("st", "locatif", 9000000, { loyer: 60000 })); faire("verse-voir", { v: "st", s: "loyer" }); faire("verse-suppr", {}, null); const s = E().actifs.find((x) => x.id === "st"); assert.deepEqual([s.valeur, "loyer" in s, "verse" in s], [9000000, false, false], "un bien qui a une valeur reste"); nav.feuilles = []; nav.page = "patrimoine"; nav.pile = []; nav.p = {};
});
test("un loyer qui tombe tous les quatre mois ne se propose dans le mois que quand il est attendu", async () => {
  const { biensPayes } = await import("../app/js/calculs/loyers.js"), pk = a("pk", "parking", 0, { nom: "Parking Lilas", verse: [{ id: "loyer", nom: "x", montant: 7500, mois: 4 }], loyer: 1875 });
  assert.equal(biensPayes({ nom: "Virement parking Lilas", montant: 7500 }, [pk]).length, 1); assert.equal(biensPayes({ nom: "Virement parking Lilas", montant: 1875 }, [pk]).length, 0);
});
test("l’export ne compte pas un loyer deux fois : dans les loyers, pas dans les dividendes", async () => {
  const { lignesExport } = await import("../app/js/calculs/tableau-export.js"), L = lignesExport({ parcours: "patrimoine", personnes: [{ id: "p", nom: "Alix" }], mois: {}, actifs: [a("pk", "parking", 0, { nom: "Parking Lilas", verse: [{ id: "loyer", nom: "x", montant: 7500, mois: 4 }], loyer: 1875 })] }, { jour: "2026-12-26" }), tete = L.find((x) => x.includes("Loyer par mois")), r = L[L.indexOf(tete) + 1]; assert.equal(r[tete.indexOf("Loyer par mois")], "18,75"); assert.equal(r[tete.indexOf("Dividendes de la ligne, sur un an")], "");
});
test("« J’ai reçu un dividende » : le compte, un nom libre, les parts, l’impôt retenu, et tout se corrige", async () => {
  const { monde, E, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { mesRevenus } = await import("../app/js/ecrans/rapporte.js"), { comptes } = await import("../app/js/ecrans/dividende.js"), { relireActif } = await import("../app/js/calculs/mouvements.js"), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), el = (value) => ({ value, closest: () => null }), feuille = () => nu(nav.feuilles.filter((y) => !y.sort).at(-1)?.vue() || ""), ok = async () => { faire("div-ok", {}, null); await new Promise((o) => setTimeout(o, 20)); nav.feuilles = []; }, der = (id) => E().actifs.find((x) => x.id === id).ops.at(-1);
  monde("vide", "patrimoine"); nav.feuilles = []; E().personnes = [{ id: "p1", nom: "Alix" }, { id: "p2", nom: "Camille" }]; const m = { maj: "2026-12-01", qui: "p1" };
  E().actifs = [a("cto", "cto", 500000, { nom: "Compte-titres", enveloppe: "cto", plateforme: "Boursinette", ...m }), a("x", "action", null, { nom: "Action Inventée", quantite: 10, prix: 5000, prixAchat: 4000, enveloppe: "cto", plateforme: "Autre Banque", ...m }), a("av", "assurance-vie", 800000, { nom: "AV", enveloppe: "assurance-vie", verse: [{ id: "s1", nom: "SCPI Inventée", montant: 4200, mois: 3 }], ...m, qui: "p2" }), a("cc", "compte-courant", 100000, { nom: "Courant", ...m })];
  faire("rapporte", { v: "dividendes" }); assert.match(nu(mesRevenus()), /J’ai reçu un dividende/); faire("div-recu", {}); assert.match(feuille(), /Sur quel compte \? .*Compte-titres, Boursinette, Alix.*Autre Banque, Alix/); faire("div-ok", {}, null); assert.equal(E().actifs[0].ops, undefined, "rien sans compte");
  const la = (r) => comptes().find((c) => r.test(c.dit)).cle; faire("div-compte", { v: la(/Boursinette/) }); faire("div-nom", {}, el("Total Inventé")); faire("div-montant", {}, el("24,60")); faire("div-detail", {}); faire("div-parts", {}, el("30")); faire("div-impot", {}, el("7,38")); assert.match(feuille(), /Soit 0,82 € par part.*Tu as touché 17,22 €/); await ok();
  let o = der("cto"); assert.deepEqual([o.nom, o.parts, o.impot, o.montant, E().actifs[0].valeur], ["Total Inventé", 30, 738, 2460, 501722], "le compte reçoit le montant sans l’impôt"); assert.deepEqual(relireActif(E().actifs[0]).ops.at(-1).nom, "Total Inventé"); assert.match(nu(mesRevenus()), /Reçus un par un 1 dividende Total Inventé .*Compte-titres, 30 parts, dont 7,38 € d’impôt retenu 24,60 €/);
  faire("mv-voir", { v: "cto", op: o.id }); assert.match(feuille(), /^Dividende du /); faire("div-nom", {}, el("Autre nom")); faire("div-montant", {}, el("30")); await ok(); o = der("cto"); assert.deepEqual([o.nom, o.montant, o.impot, E().actifs[0].valeur, E().actifs[0].ops.filter((y) => y.t === "revenu").length], ["Autre nom", 3000, 738, 502262, 1]);
  // Un autre compte, sans ligne à ce nom : une ligne sans valeur le porte, et part avec lui.
  faire("mv-voir", { v: "cto", op: o.id }); faire("div-compte", { v: la(/Autre Banque/) }); faire("div-nom", {}, el("Fonds vendu")); await ok(); const n = E().actifs.find((y) => y.nom === "Fonds vendu"); assert.equal(E().actifs[0].valeur, 500000, "le premier compte retrouve sa valeur"); assert.deepEqual([n.classe, n.plateforme, n.valeur || 0, n.ops.at(-1).montant], ["action", "Autre Banque", 0, 3000]); assert.match(nu(mesRevenus()), /Fonds vendu 30 € reçus\. Pas dans ton patrimoine/);
  faire("mv-voir", { v: n.id, op: n.ops.at(-1).id }); faire("div-suppr", {}, null); await new Promise((r) => setTimeout(r, 20)); nav.feuilles = []; assert.equal(E().actifs.some((y) => y.nom === "Fonds vendu"), false);
  // Le nom d'une ligne du compte, même tapé autrement, va sur elle.
  faire("div-recu", {}); faire("div-compte", { v: la(/Autre Banque/) }); faire("div-nom", {}, el("action inventee")); faire("div-montant", {}, el("8")); faire("arg-choix", { v: "rien" }); await ok(); assert.deepEqual([der("x").montant, der("x").nom], [800, undefined]);
  // La SCPI d'une assurance vie garde son lien quand on corrige le montant.
  faire("div-recu", { v: "av", s: "s1" }); await ok(); assert.deepEqual([der("av").src, der("av").montant], ["s1", 4200]); faire("mv-voir", { v: "av", op: der("av").id }); faire("div-montant", {}, el("50")); await ok(); assert.deepEqual([der("av").src, der("av").montant, E().actifs.find((y) => y.id === "av").valeur], ["s1", 5000, 805000]); nav.page = "patrimoine"; nav.pile = []; nav.p = {};
});
test("l’impôt déjà retenu sur un dividende se retire de l’impôt à prévoir", async () => {
  const { impotAnnee } = await import("../app/js/calculs/effets.js"), W = (impot) => ({ personnes: [{ id: "p" }], actifs: [a("x", "action", null, { quantite: 1, prix: 1000, prixAchat: 1000, enveloppe: "cto", ops: [{ id: "i", d: "2026-01-02", t: "achat", q: 1, prix: 1000, montant: 1000, initial: true }, { id: "r", d: "2026-03-02", t: "revenu", montant: 10000, ...(impot ? { impot } : {}) }] })], mois: {} });
  const i0 = impotAnnee(W(0), 2026, { jour: "2026-12-26" }), i1 = impotAnnee(W(1000), 2026, { jour: "2026-12-26" }), i2 = impotAnnee(W(9000), 2026, { jour: "2026-12-26" }); assert.ok(i0.impot > 2500); assert.equal(i1.impot, i0.impot - 1000); assert.equal(i1.titres.retenu, 1000); assert.equal(i2.impot, 0);
});
