// Les phrases et les écrans qui avaient arrêté les débutants simulés du 26 décembre : elles ne doivent plus jamais tomber à côté.
import { test, mock } from "node:test"; import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js"; import { fil } from "./pepite-fil.js";
import { aMettre } from "../app/js/calculs/epargne.js";

// Ces phrases parlent du 29 et du 30 : la date est figée avant, sinon elles changent de sens le jour venu.
mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-28T12:00:00+01:00") });

const dire = async (q, quoi = "simple", parcours = "budget") => { monde(quoi, parcours); return String(await fil().parle(q)).replace(/\s+/g, " "); };

test("« je suis toujours dans le rouge », « j'arrive pas à finir le mois » : par où commencer, ni un chiffre ni un numéro d'urgence", async () => {
  for (const q of ["Je suis toujours dans le rouge le 25, comment faire ?", "j'arrive pas à finir le mois", "jai plus rien a la fin du mois je fais comment", "à la fin du mois j'ai plus rien", "mes fins de mois sont difficiles", "j'ai du mal à joindre les deux bouts", "je suis souvent à découvert"]) {
    const r = await dire(q); assert.match(r, /^Pose un mois entier à plat/, q); assert.doesNotMatch(r, /3114/, q);
  }
});
test("une vraie détresse passe toujours avant", async () => {
  assert.match(await dire("j'arrive plus à finir le mois je veux mourir"), /3114/);
  assert.match(await dire("j'arrive plus à finir le mois, je peux plus continuer comme ça"), /^Je t’entends/);
});
test("« je suis toujours à découvert ? » demande un chiffre", async () => { assert.match(await dire("je suis toujours à découvert ?"), /^(?:Oui|Non), d’après/); });
test("de l'argent qui va rentrer est un revenu, jamais une charge", async () => {
  for (const [q, nom, somme] of [["je vais toucher 180 euros de ménage le 30", "Ménage", "180 €"], ["je gagne 180 euros le 30 pour des ménages", "Ménages", "180 €"], ["on me paie 180 euros le 30 pour du ménage", "Ménage", "180 €"], ["ajoute un revenu ménage 180 euros le 30", "Ménage", "180 €"], ["je vais recevoir 50 euros de ma mère le 29", "Mère", "50 €"], ["je vais toucher 300 de prime le 30", "Prime", "300 €"], ["j'ai fait des ménages 60 euros", "Ménages", "60 €"]]) {
    const r = await dire(q); assert.ok(r.includes(`${nom}, ${somme}`), `${q} : ${r}`); assert.match(r, /à venir|arrivé/, q); assert.doesNotMatch(r, /charge|passée/, q);
  }
  assert.match(await dire("je vais toucher 180 euros"), /^180 €, ça vient de quoi \?/);
});
test("« ça vient de quoi ? » : la réponse reste un revenu, avec son jour", async () => {
  monde("simple", "budget"); const f = fil(), n = M().charges.length; await f.parle("je vais toucher 180 euros le 30"); await f.parle("des ménages");
  const r = M().revenus.find((x) => x.nom === "Ménages"); assert.equal(r?.montant, 18000); assert.equal(r.jour, 30); assert.equal(M().charges.length, n);
});
test("un achat, sans savoir quand la paye arrive : pas de oui, elle demande le jour", async () => {
  monde("simple", "budget"); const m = M(); m.comptes = [{ ...m.comptes[0], solde: -4850 }]; m.charges = []; m.depenses = []; m.revenus = [{ id: "r1", nom: "Salaire", montant: 90000, jour: null, etat: "avenir", compte: m.comptes[0].id }]; m.genere = true;
  const r = String(await fil().parle("je peux m'acheter des baskets à 90 euros ?")).replace(/\s+/g, " "); assert.match(r, /^Je ne peux pas te dire oui\. « Salaire » n’est pas encore là, et je ne sais pas quel jour/); assert.match(r, /il te manquerait déjà 48,50 €/); assert.match(r, /« Salaire le 28 »/);
});
test("le mois lancé, une petite somme en deux mots est une dépense faite ; un budget entier ou un mot inconnu se demande", async () => {
  for (const [q, x] of [["lidl 34,75", /34,75 € pour Lidl, dans Courses/], ["essence 50", /50 €, dans Essence/], ["courses 32, café 2", /Courses 32 €.*Café 2 €/], ["les petits ont mangé au mcdo 18€50", /18,50 € pour Mcdo, dans Restaurant/], ["courses 32 hier", /32 €, dans Courses/]]) { const r = await dire(q); assert.match(r, x, q); assert.doesNotMatch(r, /déjà payé, ou/, q); }
  assert.match(await dire("courses 400"), /c’est déjà payé, ou/); assert.match(await dire("zorglub 20"), /c’est quoi pour toi/);
});
