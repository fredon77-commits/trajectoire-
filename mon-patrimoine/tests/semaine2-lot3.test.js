// Semaine 2, testeur T3 : un foyer à deux, avec plusieurs comptes. Pour chaque défaut : les phrases du rapport, d'autres façons de dire, et des voisines qui gardent leur sens. Tout est inventé.
import { foyer } from "./pepite-foyer.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { M, E, monde } from "./pepite-aide.js";
import { fil, ecrit } from "./pepite-fil.js";
import { aMettre } from "../app/js/calculs/epargne.js";
import { moi, monCompte } from "../app/js/calculs/payeur.js";
const { bilanDe } = await import("../app/js/etat.js");

const ops = () => M().depenses.flatMap((d) => (d.ops || []).map((o) => `${d.nom} ${o.montant} ${o.compte ?? d.compte}`));
const soldes = () => M().comptes.map((c) => c.solde).join(" ");
/** Une conversation dans un foyer neuf : la dernière réponse, ce qui a été dépensé en plus, et si quelque chose a été écrit. */
async function parle(dits, parcours = "epargne") {
  foyer(parcours); const f = fil(), avant = ops(), x = ecrit(), s = soldes(); let dit = "";
  for (const q of [dits].flat()) dit = q.startsWith(">") ? f.toucher(q.slice(1)) : await f.parle(q);
  const plus = [...ops()]; for (const o of avant) plus.splice(plus.indexOf(o), 1); return { dit, plus, rien: ecrit() === x, soldes: soldes() === s };
}
/** Notée d'un coup : le poste, la somme, le compte. */
const note = async (L, parcours) => { for (const [q, attendu] of L) { const r = await parle(q, parcours); assert.deepEqual(r.plus, [attendu], `${q} : ${r.dit}`); } };
/** Un solde dit : la feuille des soldes s'ouvre, remplie, et aucune dépense n'est notée. */
const ouvre = async (L, parcours) => { for (const [q, re] of L) { const r = await parle(q, parcours); assert.match(r.dit, re, String(q)); assert.deepEqual(r.plus, [], q); } };
/** Une réponse, sans rien écrire. */
const repond = async (L, parcours) => { for (const [q, re] of L) { const r = await parle(q, parcours); assert.match(r.dit, re, String(q)); assert.ok(r.rien, `rien n'est écrit : ${q}`); } };
const DE_LEO = /Payé depuis quel compte \? \[Léo · Compte courant \| Léo · Compte auto\]/;

test("T3-1 : « j'ai fait un resto 26 avec mon compte sorties » est une dépense, jamais un nouveau solde", async () => {
  await note([
    ["j'ai fait un resto 26 avec mon compte sorties", "Restaurant 2600 cs"], ["j'ai fait le plein 38,60 avec le compte auto", "Essence 3860 ca"], ["j'ai fait les courses 52 avec le compte joint", "Courses 5200 cj"],
    ["jai fait un resto 26 avec mon compte sorties", "Restaurant 2600 cs"], ["j'ai refait le plein 45 avec le compte auto", "Essence 4500 ca"], ["j'ai commandé une pizza 14 avec mon compte sorties", "Restaurant 1400 cs"], ["j'ai réglé 26 de resto depuis le compte sorties", "Restaurant 2600 cs"],
    ["on a fait un ciné 22 avec le compte sorties", "Autres dépenses 2200 cs"] /* Cinéma est déjà rangé là */, ["j'ai fait un resto 26 avec la carte du compte sorties", "Restaurant 2600 cs"], ["j'ai fait des courses pour 52 euros avec le compte joint", "Courses 5200 cj"], ["j'ai fait le marché 23 avec le compte joint", "Courses 2300 cj"], ["j'ai fait les courses 52 sur le compte joint", "Courses 5200 cj"], ["j'ai payé 52 euros de courses sur le compte joint", "Courses 5200 cj"],
  ]);
  for (const q of ["j'ai eu un pv de 35 avec le compte joint", "j'ai laissé 5 euros de pourboire avec mon compte sorties", "j'ai 52 de courses avec le compte joint"]) { const r = await parle(q); assert.ok(r.rien, q); assert.match(r.dit, /je les range où|c’est déjà payé/, q); }
  await ouvre([["j'ai 52 sur le compte joint", /52 € sur « [^»]+ » : j’ouvre tes soldes/], ["il y a 52 sur le compte joint", /52 € sur « [^»]+ » : j’ouvre tes soldes/], ["on a 900 sur le compte commun", /900 € sur « [^»]+ » : j’ouvre tes soldes/], ["il me reste 200 sur le compte sorties", /200 € sur « [^»]+ » : j’ouvre tes soldes/], ["j'ai encore 200 euros sur mon compte sorties", /200 € sur « [^»]+ » : j’ouvre tes soldes/], ["compte joint 900", /900 € sur « [^»]+ » : j’ouvre tes soldes/], ["j'ai fait les comptes, il reste 900 sur le compte joint", /900 € sur « [^»]+ » : j’ouvre tes soldes/]]);
});

test("T3-R30 : « Léo a payé avec sa carte » part d'un compte de Léo", async () => {
  await repond([
    ["Léo a payé 32 euros de resto avec sa carte", DE_LEO], ["leo a paye 32 euros de resto avec sa carte", DE_LEO], ["Léo a réglé 20 euros de resto par carte", DE_LEO], ["léo a dépensé 45 de courses avec sa cb", DE_LEO], ["Léo a fait les courses 52 euros avec son compte", DE_LEO],
    ["hier Léo a payé 32 euros de resto avec sa carte", DE_LEO], ["mon mari a payé 20 euros de resto avec sa carte", DE_LEO], ["Léo a pris du pain 4,20 avec sa carte bleue", DE_LEO], ["avec la carte de Léo j'ai payé 32 de resto", DE_LEO], ["Léo a payé 20 euros de courses avec ma carte", /\[Camille · Compte courant \| Camille · Compte sorties\]/],
  ]);
  await note([
    ["Léo a payé 32 euros de resto avec son compte courant", "Restaurant 3200 cl"], ["Léo a acheté du pain 4,20 avec son compte courant", "Courses 420 cl"], ["Léo a mis 20 euros d'essence avec son compte auto", "Essence 2000 ca"], ["Léo a payé 20 euros de courses avec le compte commun", "Courses 2000 cj"], ["Léo a payé 20 euros de courses avec mon compte courant", "Courses 2000 cc"],
    [["Léo a payé 31 euros de courses", "avec son compte courant"], "Courses 3100 cl"], [["Léo a payé 31 euros de courses", "son compte courant"], "Courses 3100 cl"],
  ]);
  for (const q of ["Léo a mis 200 euros de côté", "Léo a viré 200 sur le compte commun", "Léo a payé le loyer", "Léo a payé combien ce mois-ci ?", "mon frère a payé 20 euros de resto", "Paul a payé 20 euros de resto avec sa carte", "Léo a 500 sur son compte", "Léo a pris 20 euros dans mon compte", "est-ce que Léo a payé 20 euros de courses ?", "Léo a fait une vente de 40 euros", "le mari de ma sœur a payé 20 euros de resto"]) { const r = await parle(q); assert.ok(r.rien, `${q} : ${r.dit}`); assert.doesNotMatch(r.dit, /Payé depuis/, q); }
});

test("T3-R31 : ce qu'il restera à chacun, et ce qui doit encore passer sur un seul compte", async () => {
  const chacun = /^Fin janvier, il restera 2 597 € à Camille et 1 760 € à Léo\. Sur « Commun · Compte joint », il restera 876,30 €\.$/, B = () => bilanDe(M()).parCompte.reduce((t, c) => t + c.apres, 0);
  await repond(["combien il va rester à chacun fin janvier ?", "il reste combien à chacun ?", "combien il restera à chacun à la fin du mois", "combien chacun aura fin janvier ?", "et chacun il lui reste combien ?", "il va rester cb a chacun fin janvier", "combien il reste par personne ?", "chacun aura combien a la fin du mois"].map((q) => [q, chacun]));
  foyer("epargne"); assert.equal(B(), 259700 + 176000 + 87630, "les trois chiffres font la fin de mois entière");
  const joint = /^Il reste à passer sur « Commun · Compte joint » : Électricité, gaz 78 € le 10, Internet 29 € le 12 et Netflix 14 € le 22\. En tout 121 €\.$/;
  await repond(["qu'est ce qui doit encore passer sur le compte commun ?", "combien reste à payer sur le compte commun ?", "quelles charges il reste sur le compte commun ?", "il reste quoi à payer sur le compte joint ?", "reste quoi a passer sur le compte commun"].map((q) => [q, joint]));
  await repond([["quels prélèvements doivent encore passer sur le compte de Léo ?", /sur les comptes de Léo : Assurance auto 54 €.*Crédit auto 189 €.*Téléphone Léo 16 €.*259 €/], ["qu'est-ce qui va passer sur le compte auto cette semaine ?", /« Léo · Compte auto » : Assurance auto 54 € le 8 et Crédit auto 189 €/], ["qu est ce qui doit passer sur mon compte courant ?", /« Camille · Compte courant » : Forfait tel 12 €/], ["qu'est ce qui reste à payer sur le compte sorties ?", /Plus rien à passer sur « Camille · Compte sorties »/]]);
  await repond([["combien il va rester fin janvier ?", /^Fin janvier, il te restera 5 233,30 €/], ["qu'est ce qui doit encore passer ?", /Il reste à passer : Assurance auto.*392 €/], ["combien chacun doit mettre sur le compte commun ?", /Rien à virer/], ["partage 90 euros à 3", /30 € chacun/], ["combien il restera à Léo fin janvier ?", /1 760 € sur les comptes de Léo/], ["quelles sont les charges du compte joint ?", /1 011 € de charges/]]);
});

test("T3-R41 : « mon compte courant », c'est le compte de la personne qui écrit", async () => {
  const joint = /150 €, Camille · Compte courant vers Commun · Compte joint/;
  for (const [q, re] of [["j'ai viré 150 de mon compte courant vers le compte commun", joint], ["jai viré 150 euros de mon compte courant vers le compte commun", joint], ["virement de 150 euros de mon compte courant vers le compte joint", joint], ["j'ai viré 150 de mon courant sur le commun", joint], ["hier j'ai viré 150 de mon compte courant vers le compte joint", joint], ["j'ai fait un virement de 150 de mon compte courant vers le compte commun", joint], ["j'ai transféré 150 de mon compte courant au compte joint", joint],
    ["j'ai viré 150 de mon compte courant vers le compte courant de Léo", /Camille · Compte courant vers Léo · Compte courant/], ["Léo a viré 218 de son compte courant vers son compte auto", /Léo · Compte courant vers Léo · Compte auto/], ["j'ai viré 150 de mon compte courant vers mon compte sorties", /Camille · Compte courant vers Camille · Compte sorties/], ["Léo a viré 100 de son compte courant vers le compte commun", /Léo · Compte courant vers Commun/]]) { const r = await parle(q); assert.match(r.dit, re, q); assert.ok(!r.soldes, q); }
  await repond([["combien il y a sur mon compte courant ?", /Sur « Camille · Compte courant »/], ["quel est le solde de mon compte courant ?", /Sur « Camille · Compte courant »/], ["j'ai viré 150 vers le compte commun", /Depuis quel compte/], ["vire 150 de mon compte courant vers le compte commun", /aucun accès à ta banque/], ["mon compte courant est à découvert, je fais quoi ?", /mois entier à plat/]]); await ouvre([["j'ai 500 sur mon compte courant", /500 € sur « Camille · Compte courant » : j’ouvre tes soldes/]]);
});

// Essais simulés de décembre 2026 : la question meurt dès qu'on parle d'autre chose, sauf « et… » qui continue la même liste. Ce qui n'est pas noté est dit.
test("T3-2 : une autre dépense, dite pendant une question, ne prend la place de personne", async () => {
  const deux = async (A, attendu) => { const r = await parle(A); assert.deepEqual(r.plus.sort(), attendu.sort(), A.join(" // ")); }, courant = ">Léo · Compte courant", L = "Léo a payé 31 euros de courses", C = "Léo a payé 14 euros de cinéma";
  await deux([L, "j'ai fait 12 euros de courses"], ["Courses 1200 cj"]); await deux([L, "j'ai pris 12 euros de pain"], ["Courses 1200 cj"]); await deux([L, "on a payé 45 de resto"], ["Restaurant 4500 cs"]); await deux([L, "Léo a payé 20 euros de resto avec son compte courant"], ["Restaurant 2000 cl"]);
  for (const q of ["j'ai fait 12 euros de courses", "on a payé 45 de resto"]) assert.match((await parle([L, q])).dit, /^Je n’ai pas noté « Courses »\.|^Je n’ai pas noté les 31 €\./, q);
  await deux([C, "j'ai payé 9 euros de courses"], ["Courses 900 cj"]); await deux([C, "et j'ai fait 12 euros d'essence", ">Autres dépenses", courant], ["Essence 1200 ca", "Autres dépenses 1400 cl"]); await deux(["Léo a payé 40 euros d'essence", "et j'ai payé 9 euros de courses", ">Léo · Compte auto"], ["Courses 900 cj", "Essence 4000 ca"]);
  await deux([L, "Léo a payé 13 euros de courses", ">Ça remplace", courant], ["Courses 1300 cl"]); await repond([[[L, "Léo a payé 13 euros de courses"], /13 €, c’est une autre dépense, ou ça remplace les 31 € \?/]]);
  await deux([L, "non 13", courant], ["Courses 1300 cl"]); await deux([L, "en fait c'est 13 euros", courant], ["Courses 1300 cl"]); await deux([L, "le courant"], ["Courses 3100 cl"]); await deux([C, "courses", courant], ["Courses 1400 cl"]); await deux([L, "laisse tomber"], []);
});

test("T3-3 : 100 € de plus en « Autres dépenses » baissent l'épargne autant que 100 € de plus en Courses", () => {
  const conseil = (nom, plus) => { foyer("epargne"); const m = M(), n = { ...m, depenses: m.depenses.map((d) => (d.nom === nom ? { ...d, budget: d.budget + plus } : d)) }; return aMettre(n, bilanDe(n), { jour: new Date() }).maintenant; };
  for (const plus of [10000, 20000]) { const base = conseil("Courses", 0), a = conseil("Courses", plus), b = conseil("Autres dépenses", plus); assert.equal(a, b, `${plus}`); assert.ok(a < base); }
});

test("T3-4 : « j'ai payé » ne part jamais du compte de Léo quand le poste en a un autre", async () => {
  const leo = "Léo a payé 20 euros de resto avec son compte courant";
  foyer("epargne"); assert.equal(moi(E()).nom, "Camille"); assert.equal(monCompte(M().depenses.find((d) => d.nom === "Restaurant"), M(), E()), "cs");
  for (const [q, n] of [["j'ai payé 18 euros de pizza", 1800], ["j'ai payé un resto 30 euros", 3000], ["on a payé un resto 40", 4000], ["j'ai pris un kebab à 9 euros", 900], ["resto 25 payé", 2500], ["jai mangé au resto 22 euros", 2200], ["on a mangé une pizza 25", 2500], ["j'ai dépensé 12 euros au restaurant", 1200]]) { const r = await parle([leo, q]); assert.deepEqual(r.plus.sort(), ["Restaurant 2000 cl", `Restaurant ${n} cs`].sort(), q); }
  const r = await parle(["Léo a payé 4 euros de pain avec son compte courant", "on a dépensé 47,30 en courses"]); assert.ok(r.plus.includes("Courses 4730 cj"), r.plus.join()); assert.match(r.dit, /payé depuis Commun · Compte joint/);
  await note([["j'ai payé 22 euros de resto avec le compte courant de Léo", "Restaurant 2200 cl"], ["j'ai payé 12 euros de courses avec mon compte courant", "Courses 1200 cc"]]);
  const auto = await parle("j'ai payé 20 euros d'essence"); assert.deepEqual(auto.plus, ["Essence 2000 ca"]); assert.match(auto.dit, /payé depuis Léo · Compte auto/, "le seul compte de ce poste est à Léo : elle le dit");
  monde("couple", "budget"); assert.equal(moi(E()), null); const d = M().depenses.find((x) => x.nom === "Courses"); assert.equal(typeof monCompte(d, M(), E()), "string");
});

test("T3-5 : « je vous remercie » n'empêche pas de noter la suite", async () => {
  await note(["Je vous remercie. J'ai payé 3,40 euros de pain.", "Je te remercie. J'ai payé 3,40 euros de pain.", "je vous remercie beaucoup, j'ai payé 3,40 de pain", "je te remercie pour ton aide. j'ai acheté du pain 3,40", "Bonjour, je vous remercie. J'ai payé 3,40 euros de pain.", "Je vous en remercie. J'ai payé 3,40 euros de pain", "J'ai payé 3,40 euros de pain. Je vous remercie.", "Je vous remercie. Je suis passé chez le boulanger ce matin et cela m'a coûté 3,40 euros.", "Merci beaucoup. J'ai payé 3,40 euros de pain."].map((q) => [q, "Courses 340 cj"]));
  await repond([["Je vous remercie par avance. Combien me reste-t-il ?", /il te restera 5 233,30 €/], ["je vous remercie de me dire combien il me reste", /il te restera 5 233,30 €/], ["je vous remercie", /Avec plaisir/], ["je te remercie beaucoup", /Avec plaisir/], ["merci", /Avec plaisir/], ["je vous remercie pour les 20 euros", /Je ne sais pas répondre à ça/]]);
});

test("T3-6 : « si j'offre 150 euros, combien me restera-t-il ? » : la fin de mois, avec 150 € en moins", async () => {
  const moins = (n, r) => new RegExp(`^Avec cet achat de ${n} €, il te resterait ${r} € fin janvier, au lieu de 5 233,30 €\\.$`), cent = moins(150, "5 083,30");
  await repond([["Si j'offre 150 euros à ma petite-fille, combien me restera-t-il ?", cent], ["Combien aurai-je à la fin du mois si j'offre 150 euros à ma petite-fille ?", cent], ["si j offre 150 euro a ma petite fille combien il me restera", cent], ["combien il me restera si je donne 150 euros à mon fils ?", cent], ["si j'achète une télé à 300 euros il me restera combien ?", moins(300, "4 933,30")], ["il me restera combien si je dépense 80 euros ?", moins(80, "5 153,30")], ["si je prête 200 à mon frère, je finis à combien ?", moins(200, "5 033,30")], ["combien j'aurai fin janvier si j'achète un vélo 250 euros ?", moins(250, "4 983,30")], ["si on dépense 60 il nous reste combien ?", moins(60, "5 173,30")], ["si je dépense 100 en courses il me reste combien ?", /407,70 € prévus dans « Courses »/]], "budget");
  await repond([["Combien aurai-je sur mon compte une fois ma retraite arrivée ?", /Fin janvier, il te restera 5 233,30 €/], ["combien aurai-je une fois mon salaire arrivé ?", /Le 28 janvier, il devrait y avoir/], ["combien il y aura sur mon compte après ma paye ?", /Le 28 janvier, il devrait y avoir/]], "budget");
  await repond([["Puis-je acheter un fauteuil à 300 euros ?", moins(300, "4 933,30")], ["je peux dépenser 150 euros ?", cent], ["combien il me reste ?", /il te restera 5 233,30 €/], ["combien j'aurai sur mon compte le 28 ?", /Le 28 janvier/], ["si je mets 50 de plus en courses, il me reste combien ?", /407,70 €/]], "budget"); await repond([["si je mets 100 euros de côté par mois, j'aurai combien dans 10 ans ?", /aucun versement noté/], ["si je dépense 20 euros par jour il me reste combien ?", /28 € par jour/]]);
});

test("T3-7 : « il reste quoi pour les courses ? » : ce qui reste dans ce poste", async () => {
  const c = /^Courses : 72,30 € dépensés sur 480 €\. Il reste 407,70 €\.$/;
  await repond([...["il reste quoi pour les courses ?", "il reste quoi pour les courses du coup ?", "il reste quoi en courses ?", "reste quoi pour les courses", "pour les courses il reste quoi ?", "qu'est-ce qu'il reste pour les courses ?", "bon du coup il reste quoi dans le budget courses ?", "il reste quoi niveau courses"].map((q) => [q, c]), ["il nous reste quoi pour le resto ?", /^Restaurant : 48 €.*Il reste 112 €/], ["il reste koi en essence", /^Essence : 45 €.*Il reste 75 €/]]);
  await repond([["il reste quoi ?", /il te restera 5 233,30 €/], ["il reste quoi à payer ?", /Il reste à passer/], ["il reste quoi pour finir le mois ?", /il te restera 5 233,30 €/], ["il reste quoi sur le compte joint ?", /1 085 €/], ["combien il me reste en courses ?", c], ["il reste 20 euros pour les courses", /407,70 € → 20 €/]]);
});

test("T3-8 : « combien il va rester sur le compte joint ? » : la fin du mois, pas le dernier solde", async () => {
  const j = /^Fin janvier, il restera 876,30 € sur « Commun · Compte joint »\.$/;
  await repond([...["combien il va rester sur le compte joint ?", "combien va-t-il rester sur le compte joint ?", "il va rester combien sur le compte commun ?", "combien il va nous rester sur le compte joint ?", "il va rester cb sur le joint", "le compte joint, il va rester combien dessus ?", "il va rester quoi sur le compte commun ?", "combien il restera sur le compte joint ?"].map((q) => [q, j]), ["combien il va rester sur le compte auto de Léo ?", /il restera 0 € sur « Léo · Compte auto »/], ["il va me rester combien sur mon compte sorties ?", /il restera 230 € sur « Camille · Compte sorties »/]]);
  await repond([["combien il reste sur le compte joint ?", /dernier solde est de 1 085 €/], ["combien il y a sur le compte joint ?", /dernier solde est de 1 085 €/], ["combien il va rester ?", /il te restera 5 233,30 €/], ["il va me rester combien ?", /il te restera 5 233,30 €/], ["combien il va me rester après les courses ?", /restera|Courses/]]);
});

test("T3-9 : « on a fait les courses avec le compte commun » : une dépense, pas un partage", async () => {
  await note([["On a fait les courses 47,30 avec le compte commun", "Courses 4730 cj"], ["on a fait les courses 47 euros avec le compte joint", "Courses 4700 cj"], ["on a fait 47,30 de courses avec le compte commun", "Courses 4730 cj"], ["on a fait le plein 60 avec le compte commun", "Essence 6000 cj"], ["on a fait un resto à 40 avec le compte commun", "Restaurant 4000 cj"], ["j'ai fait les courses pour 47,30 avec le compte commun", "Courses 4730 cj"], ["on a mangé au resto 47 avec le compte commun", "Restaurant 4700 cj"], ["on a payé 47,30 de courses avec le compte commun", "Courses 4730 cj"]]);
  await repond([["comment on partage les courses avec le compte commun ?", /total et le nombre de personnes/], ["comment partager les dépenses à deux ?", /moitié-moitié/], ["partage 90 euros à 3", /30 € chacun/], ["on fait moitié moitié sur les courses ?", /total et le nombre de personnes/], ["chacun paye la moitié", /total et le nombre de personnes/]]);
});
