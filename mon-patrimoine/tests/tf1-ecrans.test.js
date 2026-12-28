// Première semaine du test fermé simulé : ce que les écrans devaient corriger.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
import { echange } from "./pepite-fil.js";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { faire, nav, bulleVue, taire, typo } = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Rech = await import("../app/js/ecrans/recherche.js"), { dernierCompte } = await import("../app/js/calculs/payeur.js"), Etat = await import("../app/js/etat.js"), { intro } = await import("../app/js/ecrans/intro.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), faux = { animate() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) };

test("un montant à quatre chiffres ne se coupe pas en fin de ligne", () => { assert.equal(typo("jusqu’à 22 950 €"), "jusqu’à 22\u00a0950\u00a0€"); assert.equal(typo("12 345 678"), "12\u00a0345\u00a0678"); assert.equal(typo("le 28 2027 fois"), "le 28 2027 fois"); });
test("le compte qui paie est celui de la dernière date, pas de la dernière opération importée", () => {
  const d = { compte: "a", comptes: ["a", "b"], ops: [{ montant: 1, date: "2026-12-28", compte: "a" }, { montant: 1, date: "2026-12-04", compte: "b" }] };
  assert.equal(dernierCompte(d, ["a", "b"]), "a"); assert.equal(dernierCompte({ ...d, ops: [...d.ops, { montant: 1, date: "2026-12-29", compte: "b" }] }, ["a", "b"]), "b"); assert.equal(dernierCompte({ ...d, ops: [] }, ["b"]), "b"); assert.equal(dernierCompte({ ...d, ops: [] }, []), null);
});
test("la recherche retrouve une dépense notée, avec son poste et son montant", () => {
  monde("riche", "budget"); M().depenses[1].ops = [{ id: "k1", montant: 950, note: "Kebab du coin", date: "2026-12-20" }]; nav.page = "recherche"; nav.p = {}; faire("rech-q", {}, { value: "kebab" });
  const t = nu(Rech.recherche()); assert.match(t, /Mes dépenses Kebab du coin .*9,50 €/); assert.doesNotMatch(t, /Rien trouvé/); faire("rech-q", {}, { value: "zzz" }); assert.match(nu(Rech.recherche()), /Rien trouvé/);
});
test("chaque étape s’ouvre et se consulte sans rien valider, même quand les comptes sont vides", () => {
  for (const solde of [120000, null]) { monde("vide", "budget"); M().comptes[0].solde = solde; const avant = JSON.stringify(M().etapes); taire(); nav.page = "mois"; nav.p = {}; nav.pile = [];
    faire("etape", { v: "depenses" }, faux); assert.equal(nav.page, "etape"); assert.equal(nav.p.v, "depenses"); assert.doesNotMatch(nu(bulleVue()), /comptes|découle/); assert.match(nu(Etapes.etape()), /Comptes.*Charges.*Dépenses/);
    faire("etape-voir", { v: "charges" }, faux); assert.equal(nav.p.v, "charges"); assert.equal(nav.pile.length, 1, "« Retour » ramène au mois"); assert.equal(JSON.stringify(M().etapes), avant); }
});
test("un salaire daté dans le futur est « à venir », sans demander s'il est arrivé", async () => {
  monde("riche", "budget"); M().revenus = []; const R = await echange(["mon salaire tombe le 31, 2150 euros", "oui"]); assert.doesNotMatch(R.join(" "), /déjà arrivé sur ton compte/); const x = M().revenus[0]; assert.equal(x?.montant, 215000); assert.equal(Etat.E.mois[Etat.E.courant].revenus[0].etat, "avenir");
});
test("une sauvegarde se remet dès le premier écran", () => { assert.match(intro(), /data-a="restaurer">J’ai déjà une sauvegarde/); });

test("une heure n'est pas un prix, un dollar n'est pas un euro, et une suite reste dans son sujet", async () => {
  const { monde, M } = await import("./pepite-aide.js"), { echange } = await import("./pepite-fil.js"), dis = async (p, ...L) => { monde("riche", p); return (await echange(L)).at(-1); };
  assert.match(await dis("budget", "coiffeur 15h30"), /pas d’agenda.*rien noté/s); assert.match(await dis("budget", "restaurant 20h30 42 €"), /^42 € pour « Restaurant »/); assert.match(await dis("budget", "coiffeur demain 30 euros"), /30 €/);
  assert.match(await dis("budget", "30 euros de resto demain soir"), /« Restaurant » : il te reste 100 € de prévus, donc 30 €, ça passe\. Je n’ai rien noté/); assert.equal(M().depenses.find((d) => d.nom === "Restaurant").budget, 10000);
  assert.match(await dis("budget", "corrige le kebab a 9,50"), /Je ne trouve pas « Kebab ».*« kebab 9,50 € »/s); assert.match(await dis("budget", "courses 25 chez carrefour et 12 chez leclerc"), /2 changements/);
  assert.match(await dis("patrimoine", "j'ai acheté 11 actions de spotify à 600 dollars"), /je ne convertis pas les dollars.*rien noté/s);
  assert.match(await dis("epargne", "combien je peux mettre de côté ?", "et si je mets 100 ?"), /matelas/); assert.match(await dis("budget", "ma mère m'a donné 50 euros", "et mon frère 20"), /ton frère : dans quel sens/);
  assert.match(await dis("patrimoine", "je dois combien sur mes crédits ?", "quand est-ce que ça se termine ?"), /date de fin/); assert.match(await dis("patrimoine", "quand est-ce que ça se termine ?"), /3114/);
});
