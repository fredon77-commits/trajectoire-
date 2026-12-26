// « Faisons-le ensemble » : Pépite ouvre la bonne partie et demande un élément après l'autre. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { M, monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
const { ensemble, compteDicte, compteSuivant } = await import("../app/js/pepite/ensemble.js");
const OUI = { comptes: ["Alors, je souhaite ajouter des comptes courants, faisons-le ensemble.", "On continue sur les comptes courants, j'en ai d'autres à te donner", "je veux ajouter plusieurs comptes", "j'ai d'autres comptes à ajouter", "aide-moi à ajouter mes comptes", "on fait mes comptes ensemble ?".replace(" ?", ""), "j'aimerais renseigner mes comptes bancaires", "on passe aux comptes", "revenons sur mes comptes", "ajoutons les comptes un par un", "je voudrais remplir la partie comptes avec toi", "on s'occupe de mes comptes", "je veux créer trois comptes", "tu peux m'aider à remplir mes comptes ?", "on reprend les comptes"],
  charges: ["on fait mes charges ensemble", "on passe aux charges fixes", "aide-moi à remplir mes abonnements", "on continue avec les charges", "remplissons mes factures ensemble"], revenus: ["on fait mes revenus ensemble", "on passe à mes revenus", "guide-moi pour mes revenus"], depenses: ["je veux rentrer mes dépenses avec toi", "on continue sur les dépenses"], suite: ["faisons-le ensemble", "on le fait ensemble", "on remplit tout ensemble"] };
const NON = ["combien il y a sur mes comptes ?", "montre mes comptes", "supprime mes comptes", "ajoute un compte courant", "ajoute 20 euros de courses", "tu comptes mes charges ?", "importe mes relevés de comptes", "fais un virement entre mes comptes", "on part en vacances ensemble", "on vit ensemble avec Paul", "je compte faire des économies", "ajoute mes dépenses", "mets mes charges à jour le 5", "c'est quoi les charges fixes", "on a un compte ensemble", "je veux baisser mes charges", "j'ai deux comptes", "mon loyer passe à 600", "on continue", "j'ai encore faim", "fais mes courses", "je veux fermer mes comptes", "comment ajouter des comptes ?", "ajoute les courses 40", "mes parents m'aident avec les factures", "je veux mourir avec toi", "je n'arrive plus à payer mes factures"];
const comptes = () => M().comptes.map((c) => [c.nom, c.solde]), causer = async (quoi, L, parcours = "budget") => { monde(quoi, parcours); const f = fil(), R = []; for (const q of L) R.push(await f.parle(q)); return R; };

test("les phrases qui demandent de remplir ensemble ouvrent la bonne partie, les autres jamais", () => {
  for (const [q, L] of Object.entries(OUI)) for (const x of L) assert.equal(ensemble(x), q, x); for (const x of NON) assert.equal(ensemble(x), null, x);
  assert.equal(ensemble("j'en ai d'autres", "comptes"), "suite"); assert.equal(ensemble("un autre", "charges"), "suite"); assert.equal(ensemble("j'en ai d'autres"), null, "rien d'ouvert : rien à continuer");
});
test("un compte dit à voix haute garde le nom de sa banque, sans les mots de la demande", () => {
  assert.equal(compteDicte("Alors, compte courant, crédit agricole Paul, tu peux mettre. 75,30 euros."), "crédit agricole Paul 75,30 euros."); assert.equal(compteDicte("mes comptes"), "mes comptes"); assert.equal(compteSuivant(1), "Un deuxième compte ?"); assert.equal(compteSuivant(12), "Un autre compte ?");
});
test("quatre comptes, l'un après l'autre : chacun a son nom et sa somme, et rien ne se note avant « oui »", async () => {
  const [a, b, c, d, e, g] = await causer("vide", ["je souhaite ajouter des comptes courants, faisons-le ensemble", "compte courant, crédit agricole Paul, tu peux mettre. 75,30 euros", "boursorama 340", "le troisième, fortuneo, 1200", "compte joint, banque postale, 500", "non c'est tout"]);
  assert.match(a, /ensemble/i); assert.match(b, /75,30/); assert.match(b, /deuxième compte/); assert.match(c, /troisième compte/); assert.match(d, /quatrième compte/); assert.match(e, /cinquième compte/); assert.match(g, /Je note/);
  assert.ok(!comptes().some(([, s]) => s === 34000), "pas encore noté"); monde("vide", "budget"); const f = fil(); for (const q of ["je souhaite ajouter des comptes courants, faisons-le ensemble", "crédit agricole Paul 75,30", "boursorama 340", "fortuneo 1200", "compte joint banque postale 500", "c'est tout", "oui"]) await f.parle(q);
  assert.deepEqual(comptes().map(([, s]) => s), [7530, 34000, 120000, 50000]); assert.match(comptes()[0][0], /cr[ée]dit agricole/i); assert.match(comptes()[1][0], /bourso/i);
});
test("avec un mois déjà rempli, un compte s'ajoute sans toucher aux autres", async () => {
  monde("simple", "budget"); const avant = comptes(), f = fil(); for (const q of ["on continue sur les comptes, j'en ai d'autres", "fortuneo 220", "c'est tout", "oui"]) await f.parle(q); assert.deepEqual(comptes().slice(0, avant.length), avant); assert.equal(comptes().at(-1)[1], 22000); assert.equal(comptes().length, avant.length + 1);
});
test("« on passe aux charges » note d'abord les comptes dits, puis demande les charges", async () => {
  const R = await causer("vide", ["on remplit mes comptes ensemble", "compte courant 900", "c'est tout", "oui"]); assert.match(R.at(-1), /noté/i); assert.equal(comptes()[0][1], 90000);
  assert.match((await causer("simple", ["on passe aux charges fixes"]))[0], /charge/i);
});
