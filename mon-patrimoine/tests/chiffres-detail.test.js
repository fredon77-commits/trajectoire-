// Le détail du patrimoine en chiffres : les quatre tris, les gains en euros et en pourcentage, et des statistiques recalculées à part. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const { monde, propres, sansDates, E } = await import("./pepite-aide.js"); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.navigator.vibrate ??= () => {};
const Etat = await import("../app/js/etat.js"), Fiche = await import("../app/js/ecrans/actif.js"), Page = await import("../app/js/ecrans/patrimoine.js"), Pf = await import("../app/js/ecrans/portefeuille.js"), P = await import("../app/js/ecrans/periodes.js"), C = await import("../app/js/calculs/chiffres.js"), Ch = await import("../app/js/ecrans/chiffres.js"), { faire, nav } = await import("../app/js/ui.js"), { nommerPf } = await import("../app/js/calculs/mouvements.js");
const eu = (n) => Math.round(n * 100), JOUR = Etat.auj(), ilya = (m, j = 0) => { const d = new Date(`${JOUR}T12:00`); d.setMonth(d.getMonth() - m); d.setDate(d.getDate() - j); return Etat.auj(d); };
const nu = (html) => propres(sansDates(html).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${(n / 100).toLocaleString("fr-FR")} € `).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const titre = (id, nom, q, prix, achat, o = {}) => ({ id, classe: "action", nom, enveloppe: "cto", plateforme: "Courtier Exemple", quantite: q, prix: eu(prix), prixAchat: achat === null ? null : eu(achat), depuis: ilya(24), maj: JOUR, suivi: achat === null ? [] : [[ilya(24), eu(achat)], [ilya(12, 1), eu(achat)], [ilya(1, 1), eu((achat + prix) / 2)], [JOUR, eu(prix)]], ...o });
//              valeur  coût   gain    %
// Alpha        1 000    500   +500   +100
// Bêta         3 000  2 400   +600    +25
// Gamma          800  1 000   −200    −20
// Delta        2 000  2 100   −100  −4,76
// Oméga          200     100  +100   +100   (même pourcentage qu'Alpha, plus petite)
// Sigma          500       ?      ?      ?
const LOT = () => [titre("a", "Alpha", 10, 100, 50), titre("b", "Bêta", 30, 100, 80), titre("g", "Gamma", 8, 100, 125), titre("d", "Delta", 20, 100, 105, { enveloppe: "pea" }), titre("o", "Oméga", 2, 100, 50), titre("s", "Sigma", 5, 100, null)];
const chez = (actifs) => { monde("vide", "patrimoine"); P.V.vue = "tout"; Etat.maj((e) => { e.actifs = structuredClone(actifs); e.histo = []; }); return E(); }, T = () => Ch.lire(P.lignes("tout", "tous"));
const sheet = () => nav.feuilles.at(-1).vue(), bourse = () => { nav.feuilles = []; faire("pat-famille", { v: "bourse" }); return sheet(); }, noms = (html) => [...html.split('data-bloc="lignes"')[1].split("data-suite")[0].matchAll(/data-a="actif"[^>]*>.*?<b>([^<]+)</gs)].map((x) => x[1]);
const fin = () => { nav.feuilles = []; nav.pile = []; };

test("les quatre tris : du plus gros, des meilleurs, des moins bons, du plus gros gain", () => {
  chez(LOT()); const ordre = (tri) => C.trier(T(), tri).L.map((y) => y.p.nom);
  assert.deepEqual(ordre("gros"), ["Bêta", "Delta", "Alpha", "Gamma", "Sigma", "Oméga"]); assert.deepEqual(ordre("mieux"), ["Alpha", "Oméga", "Bêta", "Delta", "Gamma"]); assert.deepEqual(ordre("moins"), ["Gamma", "Delta", "Bêta", "Alpha", "Oméga"]); assert.deepEqual(ordre("gain"), ["Bêta", "Alpha", "Oméga", "Delta", "Gamma"]);
  assert.deepEqual(C.trier(T(), "mieux").hors.map((y) => y.p.nom), ["Sigma"], "sans prix d’achat, elle n’est pas classée"); assert.deepEqual(ordre("n’importe quoi"), ordre("gros")); assert.equal(C.trier([], "mieux").L.length, 0);
});
test("la feuille d’une famille : total, gain, puis chaque ligne avec son portefeuille, ses euros et son pourcentage", () => {
  const e = chez(LOT()); Etat.maj(() => nommerPf(E(), P.portefeuilles(P.lignes("tout", "tous")).find((x) => x.enveloppe === "cto").cle, "Mon compte exemple")); const t = nu(bourse());
  assert.match(t, /^Bourse 6 lignes 7 500 € \+900 € \(\+14,8 %\) depuis l’achat 3 en gain 2 en perte 1 sans prix d’achat/); assert.match(t, /Plus gros Meilleurs Moins bons Gain en €/); assert.match(t, /Bêta Mon compte exemple 3 000 € \+600 € \(\+25 %\)/, "le vrai nom du portefeuille"); assert.match(t, /Delta PEA, Courtier Exemple 2 000 € [−-]100 € \([−-]4,76 %\)/); assert.match(t, /Sigma Mon compte exemple 500 € prix d’achat \?/);
  assert.deepEqual(noms(sheet()), ["Bêta", "Delta", "Alpha", "Gamma", "Sigma", "Oméga"]); faire("tri", { v: "moins", o: "f-bourse" }); assert.deepEqual(noms(sheet()), ["Gamma", "Delta", "Bêta", "Alpha", "Oméga"]); assert.match(nu(sheet()), /Une ligne sans gain connu n’est pas classée : il manque un prix\./); assert.match(sheet(), /aria-checked="true" data-a="tri" data-v="moins"/);
  faire("gains-en", { o: "eur" }); assert.match(nu(sheet()), /Gamma.*?800 € [−-]200 € \([−-]20 %\)/, "triée au pourcentage, la ligne montre le pourcentage"); faire("tri", { v: "gros", o: "f-bourse" }); assert.match(nu(sheet()), /Gamma Mon compte exemple 800 € [−-]200 € (?!\()/);
  assert.ok(e); fin();
});
test("les chiffres : recalculés à la main", () => {
  chez(LOT()); const c = C.chiffres(T(), { jour: JOUR });
  assert.deepEqual([c.n, c.valeur, c.gagnent, c.perdent, c.egales, c.manque], [6, eu(7500), 3, 2, 0, 1]); assert.deepEqual([c.gagne, c.perdu, c.cout, c.latent], [eu(1200), eu(-300), eu(6100), eu(900)]); assert.equal(c.latentPct.toFixed(3), ((900 / 6100) * 100).toFixed(3));
  assert.deepEqual([c.meilleure, c.pire, c.plusGagne, c.plusPerdu, c.grosse].map((y) => y.p.nom), ["Alpha", "Gamma", "Bêta", "Gamma", "Bêta"]); assert.equal(c.trois.toFixed(3), ((6000 / 7500) * 100).toFixed(3)); assert.equal(c.cinq.toFixed(3), ((7300 / 7500) * 100).toFixed(3)); assert.equal(c.moyenne, eu(1250)); assert.equal(c.encaisse, null, "rien de vendu");
  const t = nu(bourse()); for (const x of [/Investi 6 100 €/, /Meilleure ligne \+100 % Alpha/, /Moins bonne ligne [−-]20 % Gamma/, /La plus grosse 40 % Bêta/, /Part du patrimoine 100 %/, /Plus gros gain \+600 € Bêta/, /Plus grosse perte [−-]200 € Gamma/, /Tous les gains \+1 200 €/, /Toutes les pertes [−-]300 €/, /Montant moyen 1 250 €/, /Les 3 plus grosses 80 %/, /Les 5 plus grosses 97 %/, /Par portefeuille Compte-titres, Courtier Exemple 5 500 € 73 % PEA, Courtier Exemple 2 000 € 27 %/]) assert.match(t, x);
  assert.doesNotMatch(t, /conseil(?:lé|le)|devrais|il faut vendre|trop concentré|diversifi|risqué/i, "des chiffres, jamais un avis"); fin();
});
test("les ventes : le gain encaissé et la mise récupérée, sans fausser le reste", () => {
  const ops = [{ id: "1", t: "achat", d: ilya(20), q: 10, prix: eu(50), montant: eu(500) }, { id: "2", t: "vente", d: ilya(2), q: 4, prix: eu(100), montant: eu(400) }]; chez([titre("v", "Vendue un peu", 6, 100, 50, { ops, quantite: 6 }), titre("b", "Bêta", 30, 100, 80)]);
  const c = C.chiffres(T(), { jour: JOUR }); assert.equal(c.encaisse, eu(200)); assert.equal(c.bouclier.recupere, eu(400)); assert.equal(c.latent, eu(300 + 600)); assert.equal(P.periode(P.lignes("tout", "tous"), "achat").g, eu(200 + 900)); const t = nu(bourse()); assert.match(t, /\+1 100 € \(\+37,9 %\) depuis l’achat/); assert.match(t, /Si tu vendais tout \+900 €/); assert.match(t, /Gain déjà encaissé \+200 €/); assert.match(t, /Ventes notées 1/); fin();
});
test("le rendement par an : juste quand toutes les dates sont là, muet sinon", () => {
  const an = (n) => { const d = new Date(`${JOUR}T12:00Z`); return new Date(+d - n * 365.25 * 864e5).toISOString().slice(0, 10); }, un = (o) => { chez([titre("x", "Une ligne", 10, 121, 100, { depuis: an(2), ...o })]); return C.parAn(P.lignes("tout", "tous"), JOUR); };
  assert.ok(Math.abs(un({}) - 10) < 0.05, "100 devient 121 en deux ans : 10 % par an"); assert.ok(Math.abs(un({ prix: eu(81) }) + 10) < 0.05, "et 81 : 10 % de moins par an"); assert.equal(un({ depuis: null }), null, "sans date"); assert.equal(un({ depuis: an(0.5) }), null, "moins d’un an"); assert.equal(un({ prixAchat: null }), null, "sans prix d’achat");
  const ops = [{ id: "1", t: "achat", d: an(3), q: 10, prix: eu(100), montant: eu(1000) }, { id: "2", t: "vente", d: an(1), q: 5, prix: eu(121), montant: eu(605) }]; chez([titre("x", "Une ligne", 5, 133.1, 100, { ops, quantite: 5 })]); const r = C.parAn(P.lignes("tout", "tous"), JOUR), vu = -1000 * (1 + r / 100) ** 3 + 605 * (1 + r / 100) + 665.5; assert.ok(Math.abs(vu) < 1, `le taux trouvé équilibre les dates : ${r}`);
  chez(LOT()); assert.equal(C.parAn(P.lignes("tout", "tous"), JOUR), null, "une seule ligne sans prix d’achat, et le total ne se dit pas");
});
test("tous mes placements en chiffres : depuis la page, et avec la loupe", async () => {
  chez([...LOT(), { id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(2500), maj: JOUR }]); const p = Page.patrimoine(); assert.match(nu(p), /Mes placements depuis l’achat ?3 en gain, 2 en perte/); assert.match(p, /data-k="gain-places" data-a="pat-chiffres"/); assert.doesNotMatch(p, /en-chiffres/, "une seule porte vers le détail"); assert.doesNotMatch(Page.patrimoine(), /pat-baisse|En baisse depuis/);
  faire("pat-chiffres", {}); const t = nu(sheet()); assert.match(t, /^Mes placements 6 lignes 7 500 € \+900 €/); assert.match(t, /Part du patrimoine 75 %/); assert.match(t, /Tous les chiffres Gain par période/); assert.match(sheet(), /data-suite/); fin();
  const { LOUPE, ECRANS } = await import("../app/js/contenu/loupe.js").then((m) => ({ ECRANS: Object.values(m).find((x) => Array.isArray(x) && x.some((y) => y?.n === "Mes placements en chiffres")) })); assert.ok(ECRANS || LOUPE, "la loupe le connaît");
  chez([{ id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(2500), maj: JOUR }]); assert.doesNotMatch(Page.patrimoine(), /en-chiffres/, "pas de placement : pas de bouton"); faire("pat-chiffres", {}); assert.match(nu(sheet()), /Il n’y a plus rien à compter ici/); fin();
});
test("la part du patrimoine : la même que « Où est l’argent », crédit ou pas ; et le prénom ne se répète pas", () => {
  chez([...LOT(), { id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(2500), maj: JOUR }, { id: "r", classe: "residence", nom: "Maison", valeur: eu(90000), maj: JOUR }, { id: "k", classe: "credit-immo", nom: "Crédit", valeur: eu(50000), taux: 2, maj: JOUR }, { id: "u", classe: "stablecoin", nom: "Jeton stable", enveloppe: "crypto", plateforme: "Plateforme B", quantite: 100, prix: eu(0.99), prixAchat: eu(1), depuis: ilya(3), maj: JOUR }]);
  const la = /<span>Bourse<\/span><b>[^<]*<small>([^<]*)/.exec(Page.patrimoine())[1]; assert.match(propres(la), /^7 %$/); assert.match(nu(bourse()), /Part du patrimoine 7,5 %/); const c = C.chiffres(T(), { jour: JOUR }); assert.deepEqual([c.gagnent, c.perdent, c.pire.p.nom], [3, 2, "Gamma"], "la monnaie stable ne compte ni en gain ni en perte"); assert.equal(c.perdu, eu(-301));
  Etat.maj((e) => { e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; for (const a of e.actifs) a.qui = "p1"; }); Etat.maj(() => nommerPf(E(), P.portefeuilles(P.lignes("tout", "tous")).find((x) => x.enveloppe === "cto").cle, "Compte d’Alix")); const t = nu(bourse()); assert.match(t, /Bêta Compte d’Alix 3 000 €/); assert.match(t, /Delta PEA, Courtier Exemple, Alix 2 000 €/); fin();
});
test("un portefeuille : les mêmes tris et les mêmes chiffres", () => {
  chez(LOT()); const x = P.portefeuilles(P.lignes("tout", "tous")).find((y) => y.enveloppe === "cto"); nav.p = { v: x.cle }; const t = nu(Pf.portefeuille()); assert.match(t, /Part des placements 73 %/); assert.match(t, /Dedans gains depuis l’achat € % € et % Plus gros Meilleurs Moins bons Gain en € Bêta 30 × 100 € 3 000 € \+600 € \(\+25 %\)/);
  faire("tri", { v: "gain", o: `pf-${x.cle}` }); assert.deepEqual(noms(Pf.portefeuille()), ["Bêta", "Alpha", "Oméga", "Gamma"]); fin();
});
test("une seule ligne : sa quantité et ses chiffres, même quand rien n’a été vendu", () => {
  chez(LOT()); nav.p = { v: "a" }; const t = nu(Fiche.actif()); for (const x of [/Ma ligne Quantité 10/, /Prix d’achat moyen 50 €/, /Coût des parts détenues 500 €/, /Part de son portefeuille 18 %/, /Détenu depuis 2 ans/, /Rendement par an \+41,\d %/, /Prix le plus haut 100 €/, /Prix le plus bas 50 €/, /Sa performance, date par date Il y a 1 mois/, /Il y a 1 an [^€]*500 € \+500 € \(\+100 %\)/, /Depuis l’achat [^€]*500 € mis/]) assert.match(t, x); assert.doesNotMatch(t, /Gain par période/, "l’historique le remplace : pas deux tableaux pour la même chose"); fin();
});
test("une période qui couvre toute l’histoire d’une ligne ne redit pas le gain du haut", () => {
  chez([titre("n", "Neuve", 10, 60, 50, { depuis: ilya(12), suivi: [[ilya(12), eu(50)], [ilya(5), eu(56)], [JOUR, eu(60)]] })]); nav.p = { v: "n" }; const t = nu(Fiche.actif()); assert.equal((t.match(/\+20 %/g) || []).length, 2, "en haut, et sur « Depuis l’achat » de son historique"); assert.match(t, /Depuis l’achat [^€]*500 € mis \+100 € \(\+20 %\)/); assert.doesNotMatch(t, /Il y a 1 an [a-z]{3}\.|Gain par période/); fin();
});
test("montants cachés : aucun euro ne s’affiche, ni dans les tuiles ni dans les barres", () => {
  chez(LOT()); E().reglages.discret = true; const t = nu(bourse()).replace(/7 500 €/, ""); assert.doesNotMatch(t, /\d €/); assert.match(t, /Meilleure ligne \+100 % Alpha/); E().reglages.discret = false; fin();
});
test("des livrets : ni meilleur ni moins bon, et leurs intérêts gardent leur nom", () => {
  const livret = (id, nom, v, i) => ({ id, classe: "livret-a", nom, valeur: eu(v), maj: JOUR, ops: [{ id: `${id}1`, t: "achat", d: ilya(20), montant: eu(v - i) }, { id: `${id}2`, t: "revenu", d: ilya(11), montant: eu(i) }] }); chez([livret("l", "Livret A", 1000, 20), livret("m", "Livret B", 500, 5), titre("b", "Bêta", 30, 100, 80)]);
  faire("pat-famille", { v: "disponible" }); const t = nu(sheet()); assert.match(t, /d’intérêts notés/); assert.doesNotMatch(t, /Meilleure ligne|Moins bonne|en perte/); fin();
});
test("beaucoup de groupes : les derniers se rejoignent, et le total reste entier", () => {
  const G = C.parGroupe(Array.from({ length: 9 }, (_, i) => [`G${i}`, (i + 1) * 100])); assert.equal(G.length, 6); assert.equal(G.at(-1).nom, "4 autres"); assert.equal(G.reduce((t, x) => t + x.v, 0), 4500); assert.ok(Math.abs(G.reduce((t, x) => t + x.part, 0) - 100) < 1e-9); assert.deepEqual(C.parGroupe([["A", 0], ["B", -5]]), []);
});
