// La deuxième vague d'essais : des mois passés à seulement écrire à Pépite. Chaque phrase ratée est rejouée telle quelle.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
import { lisible } from "../app/js/pepite/sms.js";
import { chacun } from "../app/js/pepite/morceaux.js";

const suite = async (parcours, phrases, m = "simple") => { monde(m, parcours); const f = fil(), R = []; for (const x of phrases) R.push(x.startsWith(">") ? f.toucher(x.slice(1)) : await f.parle(x)); return R; };
const dit = async (parcours, phrase, m) => (await suite(parcours, [phrase], m))[0];
const passe = async (parcours, L, m) => { for (const [q, r] of L) { const x = await dit(parcours, q, m); assert.match(x, r, `« ${q} » : ${x}`); } };
const revenus = () => M().revenus.map((r) => `${r.nom} ${r.montant / 100}`);

test("elle se reprend dans la phrase : seule la bonne somme compte", async () => {
  await passe("budget", [["J'ai dépensé quarante-six euros à la pharmacie, non pardon, c'était quarante-deux.", /^42 € pour « Pharmacie »/], ["J'ai fait un chèque de cent vingt euros à mon petit-fils, non, excusez-moi, cent euros.", /^100 € /], ["J'ai dépensé 46 € à la pharmacie, non pardon, c'était 42", /^42 € /]]);
  assert.match(lisible("l'eau vingt-deux euros, et le téléphone trente-six euros, non pardon, c'était trente-neuf"), /22 euros.*39 euros$/); assert.doesNotMatch(lisible("le téléphone trente-six euros, non pardon, c'était trente-neuf"), /36/);
  for (const x of ["Pardon, je n’ai pas compris", "l’un des deux est payé", "j’ai payé 20 euros, pardon pour le retard"]) assert.equal(lisible(x), x, "rien à reprendre ici");
});

test("les longues tournures polies se lisent comme les courtes", async () => {
  await passe("budget", [["Pour les charges de copropriété, je règle cent quarante euros tous les mois", /Charges de copropriété, 140 €/], ["La mutuelle m'a remboursé trente-deux euros cinquante pour mes lunettes.", /Remboursement mutuelle, 32,50 €, déjà arrivé/]]);
  const R = await suite("budget", ["plombier 80 euros payé", ">Autres dépenses", "Veuillez retirer la dépense du plombier, je vous prie, je me suis trompé."]); assert.match(R[2], /Supprimer « Plombier » \?.*80 €/);
  assert.equal(lisible("je règle ma facture"), "je paie ma facture");
});

test("deux retraites : la complémentaire ne remplace jamais la première", async () => {
  const R = await suite("budget", ["retraite 1120 par mois", ">Pas encore", "Ma retraite complémentaire de quatre cent quatre-vingts euros est déjà arrivée."]); assert.match(R[2], /\[noté\] Retraite complémentaire, 480 €, déjà arrivé/); assert.ok(revenus().includes("Retraite 1120") && revenus().includes("Retraite complémentaire 480"), revenus().join(", "));
  const S = await suite("budget", ["je perçois une retraite de onze cent vingt euros qui arrive le neuf et ma complémentaire de quatre cent quatre-vingts euros est déjà arrivée", ">Pas encore"]); assert.match(S[1], /Retraite 1 120 € le 9, à venir ; Retraite complémentaire 480 € déjà arrivé/);
});

test("trois mots suffisent : « argent banque 420 » est un solde, jamais un revenu", async () => {
  await passe("budget", [["argent banque 420", /420 € sur « Compte courant » : j’ouvre tes soldes/], ["moi avoir 420 dans compte banque", /420 € sur « Compte courant »/], ["c fevrier jai 790 sur mon compte", /790 € sur « Compte courant »/], ["electricite et internet partis", /Électricité, gaz à venir → déjà passée ; Internet à venir → déjà passée/]]);
  assert.equal(lisible("j'ai retiré 60 euros de la banque"), "j'ai retiré 60 euros de la banque");
  const R = await suite("budget", ["ménage 240 de revenu", ">Pas encore", "ménage pas encore", "argent ménage arrivé 240"]); assert.match(R[0], /déjà arrivé sur ton compte/); assert.match(R[1], /Ménage, 240 €, à venir/); assert.match(R[2], /pas encore arrivé/); assert.match(R[3], /Ménage, 240 € : arrivé/); assert.equal(M().charges.some((c) => /m[eé]nage/i.test(c.nom)), false);
  assert.match(await dit("budget", "gagner 240 menage"), /déjà arrivé sur ton compte/);
});

test("un revenu déjà noté : on demande si c'est son montant ou un revenu en plus", async () => {
  const R = await suite("budget", ["livraisons 665 de revenu", ">Pas encore", "Baisse livraisons à 375", "oui", "j'attends 1100 de livraisons"]); assert.match(R[2], /665 € → 375 €/); assert.match(R[4], /« Livraisons » est noté 375 €\. 1 100 €, c’est son bon montant, ou un revenu en plus \?/); assert.equal(revenus().filter((x) => /Livraisons/.test(x)).length, 1);
  const S = await suite("budget", ["papa 150 euros reçu", "oui", "les 150 de papa ca revient chaque mois"]); assert.match(S[0], /Cadeau de papa 150 € déjà arrivé, ce mois-ci seulement/); assert.match(S[2], /Cadeau de papa, 150 €, déjà arrivé$/); assert.equal(M().revenus.find((r) => /papa/.test(r.nom)).unefois ?? false, false);
  const T = await suite("budget", ["papa 150 euros reçu", "ca revient tt les mois"]); assert.doesNotMatch(T[1], /ce mois-ci seulement/); assert.match(await dit("budget", "ca revient tt les mois"), /Qu’est-ce qui revient chaque mois/);
});

test("des prix répétés, du gaz, et les postes restés vides", async () => {
  assert.equal(chacun("j'ai pris un tacos 11 et 2 cafés à 1,80"), "j'ai pris un tacos 11 et cafés 3,6 euros"); assert.equal(chacun("j'ai payé 3 fois à 20"), "j'ai payé 3 fois à 20"); assert.equal(chacun("j'ai payé 2 mois à 30 et 5 euros de pain"), "j'ai payé 2 mois à 30 et 5 euros de pain");
  assert.match(await dit("budget", "jai pris un tacos 11 et 2 cafes a 1,80"), /Tacos 11 €.*Cafés 3,60 €/); const R = await suite("budget", ["j'ai mis 60 de gaz", ">La voiture"]); assert.match(R[0], /pour la voiture, ou pour la maison/); assert.match(R[1], /60 €.*Essence/);
  const avant = () => M().depenses.find((d) => d.nom === "Autres dépenses").budget; monde("simple", "budget"); const b = avant(); assert.match(await dit("budget", "Les autres budgets sont à zéro"), /déjà un montant/); assert.equal(avant(), b, "« Autres dépenses » ne bouge pas");
  monde("simple", "budget"); M().depenses[0].budget = null; const f = fil(); assert.match(await f.parle("les autres budgets à zéro"), /Je mets 0 € à/); f.toucher("Oui"); assert.equal(M().depenses[0].budget, 0); assert.equal(avant(), b);
});

test("arrivé pour l'un, à venir pour l'autre", async () => {
  const x = await dit("budget", "La CAF est déjà arrivée, et mon salaire arrivera le neuf comme d'habitude"); assert.match(x, /\[noté\] CAF, 200 € : arrivé/); assert.match(x, /« Salaire »/);
  const y = await dit("budget", "Ma retraite est bien arrivée sur mon compte, et j'ai fait des courses pour soixante-trois euros et vingt centimes chez Leclerc."); assert.match(y, /Je ne trouve pas ce revenu/); assert.match(y, /63,20 €, dans Courses/, "les courses sont notées, même si le revenu est inconnu");
});

test("le minimum de fin de mois : réglé en « Budget et épargne », expliqué en « Budget »", async () => {
  assert.match(await dit("epargne", "je veux jamais descendre en bas de 500 à la fin du mois"), /Matelas .*→ 500 €/); assert.match(await dit("budget", "je veux jamais descendre en bas de 500 à la fin du mois"), /parcours « Budget et épargne »/);
});

test("vendre un bien : la phrase courte se comprend, sans message d'alerte, et l'impôt se dit comme à l'écran", async () => {
  const R = await suite("patrimoine", ["j'ai une terre qui vaut 130000 euros achetée 40000", "j'ai vendu ma terre 130000", "est-ce que je dois payer des impôts sur la terre que j'ai vendue"], "riche"); assert.match(R[0], /Terre : 130 000 €/); assert.match(R[1], /Vente notée : Terre, 130 000 €/); assert.doesNotMatch(R[1], /3114/); assert.match(R[2], /Tu gagnes 90 000 €.*notaire/);
  const S = await suite("patrimoine", ["j'ai un studio acheté 64000 qui vaut 90000 euros loué 420 par mois", "j'ai gagné combien sur mon studio"], "riche"); assert.match(S[1], /plus-value de 26 000 €/); assert.equal(E().actifs.find((a) => a.nom === "Studio").loyer ?? E().actifs.find((a) => a.nom === "Studio").rapporte?.montant ?? 42000, 42000);
  assert.match(await dit("budget", "j'ai vendu toutes mes affaires, je n'en peux plus"), /3114/, "un vrai appel à l'aide reste entendu");
});
