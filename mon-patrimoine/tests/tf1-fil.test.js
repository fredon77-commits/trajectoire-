// Le fil de la conversation : corriger ce qui vient d'être noté, répondre pendant qu'une question attend, enchaîner avec « et en courses ? ». Un test par défaut du rapport : ses phrases, d'autres façons de le dire, et des phrases voisines qui ne doivent pas bouger. Tout est inventé.
import { test } from "node:test"; import assert from "node:assert/strict";
import { E, M, CLE, monde, propres } from "./pepite-aide.js"; import { echange, ecrit, fil } from "./pepite-fil.js";
const { auj } = await import("../app/js/etat.js"), { lireCorrection, ordreCorrige } = await import("../app/js/pepite/corriger.js"), { interroge, duree, garde } = await import("../app/js/pepite/attente.js");
const ops = () => M().depenses.flatMap((d) => (d.ops || []).filter((o) => o.id !== "o1").map((o) => `${d.nom} ${o.note ? `${o.note} ` : ""}${o.montant / 100}`)), charge = (nom) => M().charges.find((c) => c.nom === nom), actif = (nom) => E().actifs.find((a) => a.nom === nom);
const op = (d, note, montant, o = {}) => M().depenses.find((x) => x.nom === d).ops.push({ id: `n${note || d}`, montant, note, date: auj(), ...o }), poste = (nom, budget = 3000) => M().depenses.push({ id: `p${nom}`, nom, icone: "tag", budget, compte: "cc", ops: [] });
/** Une conversation dans un monde neuf ; rend la dernière réponse. */
async function dire(quoi, parcours, phrases, avant) { monde(quoi, parcours); avant?.(); return propres((await echange([phrases].flat())).at(-1)); }
/** Pareil, et la dernière phrase n'écrit rien. */
async function muette(quoi, parcours, phrases, avant) { monde(quoi, parcours); avant?.(); const f = fil(), L = [phrases].flat(); for (const p of L.slice(0, -1)) p.startsWith(">") ? f.toucher(p.slice(1)) : await f.parle(p); const x = ecrit(), r = propres(await f.parle(L.at(-1))); assert.equal(ecrit(), x, L.join(" => ")); return r; }
const PERDUE = /pas compris|pas sûre d’avoir bien compris|ne sais pas répondre|habilitée|Commence par regarder/;
const deux = () => { M().comptes = [{ id: "cc", personne: "p1", nom: "Perso", solde: 90000 }, { id: "cp", personne: "p1", nom: "Pro", solde: 40000 }]; };
const titres = () => { E().actifs.push({ id: "a9", classe: "actions", nom: "Apple", valeur: null, cout: null, quantite: 15, prix: 22900, prixAchat: 17200, enveloppe: "cto", plateforme: "", ops: [{ id: "m1", d: "2024-05-14", t: "achat", q: 15, prix: 17200, montant: 258000, lie: [{ t: "cree" }] }] }); M().comptes.push({ id: "cv", personne: "p1", nom: "Vacances", solde: 30000 }); };
const NOTE = ["courses leclerc 30 euros", "déjà payé"];

test("3, 6, 91. « non, 35 » corrige la dernière dépense, jamais une autre ligne", async () => {
  for (const q of ["non, 35", "non 35", "nan 35", "non c 35", "non c'est 35 euros", "en fait 35", "35 pas 30", "cetait 35 et pas 30", "jme suis trompé, 35", "jme sui trompé c 35", "mets plutôt 35", "met plutot 35", "plutôt 35", "35 au lieu de 30", "oups 35 pas 30", "non j'ai payé 35", "change pour 35", "mets 35 à la place"]) {
    assert.match(await dire("simple", "epargne", [...NOTE, q]), /Courses, 30 € → Courses, 35 €/, q); assert.deepEqual(ops(), ["Courses 30"], `${q} : rien avant le oui`); await dire("simple", "epargne", [...NOTE, q, "oui"]); assert.deepEqual(ops(), ["Courses 35"], q); assert.equal(charge("Loyer").montant, 60000);
  }
  // Le sujet laissé tomber ne sert plus
  const cantine = () => { M().charges.push({ id: "cx", nom: "Cantine", icone: "receipt", montant: 9600, etat: "inclus", compte: "cc", jour: 20 }); };
  assert.match(await dire("simple", "budget", ["cantine de lina 12 euros", "laisse tomber", ...NOTE, "non, 35", "oui"], cantine), /Courses, 35 €/); assert.equal(charge("Cantine").montant, 9600); assert.deepEqual(ops(), ["Courses 35"]);
  // Voisines : une autre dépense, une charge, un simple non
  assert.match(await muette("simple", "epargne", [...NOTE, "non 35 de resto"]), /35 € pour « Resto » : c’est déjà payé/); assert.match(await muette("simple", "epargne", [...NOTE, "35"]), /35 €, c’est pour quoi/); assert.equal(await muette("simple", "epargne", [...NOTE, "non"]), "D’accord."); assert.match(await muette("simple", "epargne", [...NOTE, "non le loyer c'est 620"]), /Loyer 600 € → 620 €/); await dire("simple", "epargne", [...NOTE, "ajoute 35 de courses"]); assert.deepEqual(ops(), ["Courses 30", "Courses 35"]);
});

test("5, 145. corriger en nommant la dépense, avec ses fautes : une seule dépense", async () => {
  const kebab = () => op("Restaurant", "Kebab", 950);
  for (const q of ["jme suis trompé le kebab c 9", "jme sui trompé, kebab 9", "le kebab c'était 9 pas 9,50", "le kebab cetait 9 et pas 9,50", "non le kebab c 9", "oups le kebab c'était 9", "je me suis trompée pour le kebab c'est 9 euros", "erreur kebab 9 au lieu de 9,50"]) { assert.match(await dire("simple", "budget", [q], kebab), /Kebab, 9,50 € → Kebab, 9 €/, q); await dire("simple", "budget", [q, "oui"], kebab); assert.deepEqual(ops(), ["Restaurant Kebab 9"], q); }
  assert.match(await muette("simple", "budget", ["je me suis trompé, le kebab c'était 9,50"], kebab), /déjà noté ainsi : Kebab, 9,50 €/);
  const L = ["leclerc 36,20", ">Une dépense déjà faite"]; for (const q of ["non c 34,20 leclerc", "nan c'était 34,20 leclerc", "non leclerc 34,20", "34,20 leclerc pas 36,20"]) { await dire("simple", "epargne", [...L, q, "oui"]); assert.deepEqual(ops(), ["Courses Leclerc 34.2"], q); }
  // On ne sait pas si c'est la même : une question
  assert.match(await muette("simple", "epargne", [...L, "leclerc c'était 34,20"]), /Tu as déjà « Leclerc, 36,20 €.+ Je mets 34,20 € à la place \?/); assert.match(await muette("simple", "epargne", ["non 12"]), /rien à corriger/);
  await dire("simple", "epargne", ["j'ai payé 30 de courses pas 35"]); assert.equal(M().depenses[0].ops[0].montant, 4200); assert.match(await muette("simple", "epargne", [...L, "non c 34,20 carrefour"]), /34,20 € pour « Carrefour »/); assert.match(await muette("simple", "budget", ["un autre kebab 9 euros"], kebab), /9 €/);
});

test("une carte à deux lignes : la somme change sur la ligne nommée", async () => {
  const D = ["j'ai payé 12 € de resto et 30 € de courses"]; for (const [q, A] of [["en fait 15 le resto", ["Courses 30", "Restaurant 15"]], ["15 pas 12", ["Courses 30", "Restaurant 15"]], ["non courses 35", ["Courses 35", "Restaurant 12"]], ["jme suis trompé 32 les courses", ["Courses 32", "Restaurant 12"]], ["et 8 de pain", ["Courses 30", "Courses Pain 8", "Restaurant 12"]]]) { await dire("simple", "epargne", [...D, q, "oui"]); assert.deepEqual(ops(), A, q); }
});

test("7. un poste créé par la personne est proposé, et son nom écrit suffit", async () => {
  const p = () => { poste("Enfants"); poste("Loisirs"); }; assert.match(await muette("simple", "epargne", ["chaussettes 9 euros", "déjà payé"], p), /je les range où \? \[.*Enfants \| Loisirs/);
  for (const [q, n] of [["enfants", "Enfants"], ["dans enfants", "Enfants"], ["enfant", "Enfants"], ["pour les enfants", "Enfants"], ["dans loisirs", "Loisirs"], ["loisir", "Loisirs"], ["mets dans loisirs", "Loisirs"], ["c'est pour les enfants", "Enfants"], [">Loisirs", "Loisirs"]]) { await dire("simple", "epargne", ["chaussettes 9 euros", "déjà payé", q], p); assert.deepEqual(ops(), [`${n} Chaussettes 9`], q); }
  assert.match(await muette("simple", "epargne", ["chaussettes 9 euros", "déjà payé", "combien il me reste ?"], p), /il te restera .+je les range où/s); assert.match(await muette("simple", "epargne", ["chaussettes 9 euros", "déjà payé", "12"], p), /je les range où/);
});

// Essais simulés de décembre 2026 : une question meurt dès qu'on parle d'autre chose, sauf « et… » qui continue la même liste. Ce qui n'est pas noté est dit.
test("10, 90. ce qui est dit pendant qu'une question attend est noté tout de suite, et la question tombe", async () => {
  for (const q of ["internet est passé", "internet est passée", "l'internet est passé"]) { const r = await dire("simple", "budget", ["chaussettes 9 euros", "déjà payé", q]); assert.match(r, /^Je n’ai pas noté « Chaussettes »\..*Internet.+déjà passée/s, q); assert.equal(charge("Internet").etat, "passe", q); assert.deepEqual(ops(), []); await dire("simple", "budget", ["chaussettes 9 euros", "déjà payé", `et ${q}`, "courses"]); assert.deepEqual(ops(), ["Courses Chaussettes 9"]); }
  const R = ["courses du réveillon 142,30", "déjà payé", "et 38 de champagne"]; assert.match(await dire("simple", "epargne", R), /^38 € pour « Champagne », je les range où/); assert.deepEqual(ops(), ["Courses 142.3"]);
  for (const q of ["non, 48", "non 48", "en fait 48", "jme suis trompé 48", "mets plutôt 48", "48 pas 38", "le champagne c'était 48"]) { await dire("simple", "epargne", [...R, "déjà payé", q, "courses"]); assert.deepEqual(ops(), ["Courses 142.3", "Courses Champagne 48"], q); }
  await dire("simple", "epargne", [...R, "et 12 de fromage", "courses", "oui"]); assert.deepEqual(ops(), ["Courses 142.3", "Courses Fromage 12", "Courses Champagne 38"], "trois dépenses, aucune perdue"); assert.match(await dire("simple", "epargne", [...R, "et 12 de fromage", "non 14"]), /^Je n’ai pas noté « Champagne »\./);
  assert.match(await muette("riche", "patrimoine", ["552 euros lvmh", "combien j'ai gagné aujourd'hui ?"]), /Je ne suis pas tes placements au jour le jour.+c’est quoi pour toi/s); assert.match(await muette("simple", "budget", ["chaussettes 9 euros", "bonjour"]), /c’est quoi pour toi/);
});

test("13, 46, 124, 143. « et en courses ? », « et hier ? » : le même calcul, pas un conseil", async () => {
  const p = () => { poste("Enfants"); op("Essence", "", 1000, { date: auj() }); };
  for (const parcours of ["budget", "epargne", "patrimoine"]) for (const q of ["et en courses ?", "et les courses ?", "et pour les courses ?", "et en course", "et les courses", "pour les courses ?"]) {
    assert.match(await muette("simple", parcours, ["combien j'ai dépensé en essence ?", q], p), /« Courses »(?:, ce mois-ci)? : 42 €/, q); for (const d of ["combien il me reste ?", "il me reste cb", "combien il me reste pour l'essence ?", "combien il me reste en resto ?"]) assert.match(await muette("simple", parcours, [d, q], p), /Courses : 42 € dépensés sur 400 €\. Il reste 358 €/, `${d} ${q}`);
  }
  assert.match(await muette("simple", "budget", ["combien il me reste pour l'essence ?", "et les enfants ?"], p), /Enfants : 0 € dépensés sur 30 €/); assert.match(await muette("simple", "budget", ["combien j'ai dépensé en essence ?", "et l'an dernier ?"], p), /Je n’ai rien pour .+ Ton premier mois ici/);
  assert.match(await muette("simple", "epargne", ["puis-je acheter un fauteuil à 300 euros ?", "et à 600 euros ?"], p), /cet achat de 600 €/); for (const q of ["et a 600", "et si c'est 600 ?", "600 euros alors ?"]) assert.match(await muette("simple", "epargne", ["puis-je acheter un fauteuil à 300 euros ?", q], p), /cet achat de 600 €/, q); assert.match(await muette("simple", "epargne", ["puis-je acheter un fauteuil à 300 euros ?", "et une table à 200 euros ?"], p), /cet achat de 200 €/);
  // Voisines : le conseil reste un conseil, et une nouvelle dépense reste une dépense
  assert.match(await muette("simple", "epargne", ["comment réduire mes courses ?"], p), /Commence par regarder/); assert.match(await muette("simple", "epargne", ["combien il me reste ?", "et 12 de pain"], p), /12 € pour « Pain »/); assert.doesNotMatch(await muette("simple", "budget", ["combien j'ai dépensé en essence ?", "et mon livret ?"], p), /[ée]pargne|placement/);
});

test("46. on partage le loyer : « 50/50 » n'est pas une addition", async () => {
  const D = "on est deux, comment on partage le loyer ?"; for (const q of ["et si on fait 50/50 ?", "50/50 ?", "et moitié moitié ?", "et 50-50 ?"]) assert.match(await muette("simple", "epargne", [D, q]), /ton loyer de 600 € fait 300 € chacun/, q); assert.match(await muette("simple", "epargne", [D, "et 60/40 ?"]), /360 € pour l’un et 240 € pour l’autre/); assert.match(await muette("simple", "epargne", ["50 + 50"]), /= 100/); assert.match(await muette("vide", "budget", [D, "et si on fait 50/50 ?"]), /chacun paie la même somme/);
});

test("24, 36, 127, 108. « annulez », « on garde », « laisse tomber » : la carte seule, jamais une dépense d'avant", async () => {
  const D = ["j'ai payé 15 euros de courses", "le loyer passe à 620 euros"]; for (const q of ["Annulez, s'il vous plaît.", "annulez", "annulé", "annule", "non annulez", "laissez tomber", "oubliez", "ne changez rien", "touche pas", "finalement non", "stop", "annule tout"]) { assert.match(await dire("simple", "epargne", [...D, q]), /je ne touche à rien/, q); assert.deepEqual(ops(), ["Courses 15"], q); assert.equal(charge("Loyer").montant, 60000); assert.equal(await dire("simple", "epargne", [...D, q, "oui"]), "Je t’écoute.", `${q} : la carte est partie`); }
  const pain = () => op("Courses", "Pain", 320), S = ["j'ai payé 28 euros d'essence", "supprimez la dépense de pain"]; for (const q of ["Non, remettez-la.", "remets la", "on garde", "on la garde", "je la garde", "gardez-la", "non garde la", "on garde le pain", "ne la supprime pas", "non surtout pas", "nn je la garde", "en fait non je la garde, 3 euros"]) { assert.match(await dire("simple", "epargne", [...S, q], pain), /je ne touche à rien/, q); assert.deepEqual(ops(), ["Courses Pain 3.2", "Essence 28"], q); }
  for (const q of ["oui", "supprime", "supprimez-la"]) { await dire("simple", "epargne", [...S, q], pain); assert.deepEqual(ops(), ["Essence 28"], q); } for (const q of ["annule", "remets la", "en fait non je la garde"]) { await dire("simple", "epargne", [...S, "oui", q], pain); assert.deepEqual(ops().sort(), ["Courses Pain 3.2", "Essence 28"], q); }
  // Une question qui attend : elle seule s'en va
  for (const q of ["annule", "annulez", "laisse tomber", "non merci"]) { assert.match(await dire("simple", "epargne", [...NOTE, "chaussettes 9 euros", q]), /je ne note rien/, q); assert.deepEqual(ops(), ["Courses 30"], q); }
  // « Annule » deux fois : le second demande, en nommant la dépense
  const A = [...NOTE, "j'ai payé 12 euros d'essence", "annule"]; await dire("simple", "epargne", A); assert.deepEqual(ops(), ["Courses 30"]); assert.match(await muette("simple", "epargne", [...A, "annule"]), /« Courses », noté avant : je l’annule aussi \?/); for (const q of ["oui", "annule", "oui annule", ">Oui, annule"]) { await dire("simple", "epargne", [...A, "annule", q]); assert.deepEqual(ops(), [], q); } assert.match(await dire("simple", "epargne", [...A, "annule", "Non, garde"]), /je ne change rien/); assert.deepEqual(ops(), ["Courses 30"]);
  // « Laisse tomber » juste après : c'est noté, et c'est dit
  for (const q of ["laisse tomber", "oublie", "tant pis", "laissez tomber"]) { assert.match(await dire("simple", "epargne", ["la caf est arrivée", q]), /C’est déjà noté : CAF\. Écris « annule » pour l’enlever/, q); assert.equal(M().revenus[1].etat, "passe"); } await dire("simple", "epargne", ["la caf est arrivée", "annule"]); assert.equal(M().revenus[1].etat, "avenir"); assert.match(await muette("simple", "epargne", ["laisse tomber"]), /rien noté/);
});

test("109. « annule les baskets » : la dépense est proposée, avec sa carte", async () => {
  const b = () => op("Autres dépenses", "Baskets", 8900); for (const q of ["annule les baskets", "supprime baskets", "enlève les baskets", "anule les baskets", "suprime les baskets", "retire les baskets", "enleve baskets stp", "tu peux enlever les baskets ?", "annule l'achat des baskets"]) { assert.match(await muette("simple", "epargne", [q], b), /Supprimer « Baskets » \?/, q); await dire("simple", "epargne", [q, "oui"], b); assert.deepEqual(ops(), [], q); }
  for (const q of ["en fait non je les garde, 89 euros", "je les garde", "non je le garde 20 euros"]) { assert.match(await muette("simple", "epargne", ["annule les baskets", q], b), /je ne touche à rien/, q); assert.match(await muette("simple", "epargne", [q], b), /je ne change rien/, q); }
  await dire("simple", "epargne", ["je paye 89 euros de garde d'enfant"]); assert.equal(charge("Garde d’enfant")?.montant, 8900); assert.match(await muette("simple", "epargne", ["supprime le loyer"], b), /Supprimer « Loyer »/); assert.match(await muette("simple", "epargne", ["supprime netflix"], b), /Je ne trouve pas/); assert.match(await muette("simple", "epargne", ["pourquoi supprimer les baskets ?"], b), /./);
});

test("56, 57, 71, 72. deux comptes : une question n'est pas une réponse, et rien ne se perd", async () => {
  const F = "ma facture de 620 pour la mairie est pas encore payée"; for (const q of ["combien de charges en tout ?", "combien de charges en tout", "cmb de charges en tout", "c koi mes charges", "j'ai combien de revenus ?", "combien il me reste ?", "c'est quoi une charge ?", "bonjour"]) assert.match(await muette("simple", "epargne", [F, q], deux), /620 € pour « Facture », c’est quoi pour toi \?/, q);
  assert.match(await muette("simple", "epargne", [F, "combien de charges en tout ?", "et sur le pro ?"], deux), /Je n’ai aucune charge notée sur « Pro »\..+c’est quoi pour toi/s); assert.match(await muette("simple", "epargne", [F, "une charge"], deux), /ça part de quel compte/); assert.match(await muette("simple", "epargne", [F, "laisse tomber"], deux), /je ne note rien/);
  const nues = () => { deux(); M().charges = []; }, LOT = "loyer 780, électricité 64, box 29,99, mutuelle 82", qui = () => Object.fromEntries(M().charges.map((c) => [c.nom, c.compte]));
  for (const q of ["et l'urssaf 410 sur le compte pro", "et urssaf 410 sur le pro", "et aussi l'urssaf 410 depuis le compte pro"]) { await dire("simple", "epargne", [LOT, q, "perso", "perso", "perso", "perso", "oui"], nues); assert.deepEqual(qui(), { Loyer: "cc", "Électricité": "cc", Internet: "cc", Mutuelle: "cc", Urssaf: "cp" }, q); assert.equal(charge("Urssaf").montant, 41000); }
  for (const q of ["tout sur le perso", "les 4 sur le perso", "les quatre sur le perso", "tout le reste sur le perso", "tous sur perso"]) { assert.match(await dire("simple", "epargne", [LOT, q], nues), /4 charges, 955,99 €/, q); await dire("simple", "epargne", [LOT, q, "oui"], nues); assert.deepEqual(new Set(Object.values(qui())), new Set(["cc"]), q); }
  for (const q of ["adobe 26 euros et assurance pro 38, les deux sur le pro", "adobe 26 euros et assurance pro 38, les 2 sur le pro", "adobe 26 euros et assurance pro 38, tout sur le pro"]) { await dire("simple", "epargne", [q, "oui"], nues); assert.deepEqual(M().charges.map((c) => [c.nom, c.compte, c.jour ?? null]), [["Adobe", "cp", null], ["Assurance pro", "cp", null]], q); }
  await dire("simple", "epargne", ["ajoute la charge adobe 26 euros le 2 sur le pro", "oui"], nues); assert.equal(M().charges[0].jour, 2, "un vrai jour reste un jour"); assert.match(await muette("simple", "epargne", [LOT, "35"], nues), /Loyer », ça part de quel compte/);
});

test("78. « non, 5 » pendant un achat change la quantité, jamais l'ancien achat", async () => {
  const vieux = () => actif("Apple").ops.find((o) => o.id === "m1"); for (const q of ["non, 5", "non 5", "nan 5", "non c 5", "non c'est 5 actions", "en fait 5", "5 pas 3", "jme suis trompé 5", "non 5 à 120"]) { assert.match(await muette("riche", "patrimoine", ["j'ai acheté 3 apple à 120 l'une", q], titres), /Je corrige : 5 Apple à 120 € l’une\. Tu as payé depuis où/, q); await dire("riche", "patrimoine", ["j'ai acheté 3 apple à 120 l'une", q, "compte courant"], titres); assert.deepEqual([actif("Apple").quantite, vieux().q, vieux().montant, actif("Apple").ops.at(-1).montant], [20, 15, 258000, 60000], q); }
  for (const q of ["non, 12", "12 pas 10", "en fait 12", "jme suis trompé c 12", "c'était 12"]) { await dire("riche", "patrimoine", ["j'ai acheté 10 apple à 150 € l'une", "compte courant", q], titres); assert.deepEqual([actif("Apple").quantite, vieux().q, actif("Apple").ops.at(-1).montant], [27, 15, 180000], q); }
  for (const q of ["non, 3", "3 pas 2", "c'était 3", "non 3 à 230"]) { await dire("riche", "patrimoine", ["j'ai vendu 2 apple à 230 € l'une", ...(q === "non 3 à 230" ? [q, "compte courant"] : ["compte courant", q])], titres); assert.deepEqual([actif("Apple").quantite, vieux().q, actif("Apple").ops.at(-1).montant], [12, 15, 69000], q); }
  // La somme la plus proche décide ; à égalité, une question
  const o = { quantite: 10, prix: 15000 }; assert.equal(ordreCorrige(o, { montant: 15500 }).args.prix, 15500); assert.equal(ordreCorrige(o, { montant: 160000, devise: true }).args.montant, 160000); assert.equal(ordreCorrige({ quantite: 40, prix: 5000 }, { montant: 4500 }).entre.length, 2);
  assert.equal(await dire("riche", "patrimoine", ["j'ai acheté 3 apple à 120 l'une", "non"], titres), "D’accord, je ne note rien."); assert.equal(actif("Apple").quantite, 15); assert.match(await muette("riche", "patrimoine", ["j'ai acheté 3 apple à 120 l'une", "5"], titres), /Tu as payé depuis où/);
});

test("95. les placements : la pire ligne, une autre période, une autre ligne", async () => {
  for (const q of ["et la pire ?", "et la moins bonne ?", "la pire ?"]) assert.match(await muette("riche", "patrimoine", ["quelle est ma meilleure ligne ?", q], titres), /Le moins bon/, q); assert.match(await muette("riche", "patrimoine", ["quelle est ma meilleure ligne ?", "et apple ?"], titres), /^Apple : /);
  for (const q of ["et l'assurance vie ?", "et mon assurance vie"]) assert.match(await muette("riche", "patrimoine", ["combien vaut mon PEA ?", q]), /Je ne vois rien sur une assurance vie/, q); assert.match(await muette("riche", "patrimoine", ["combien vaut mon PEA ?", "et l'assurance vie ?", "et le bitcoin ?"]), /^Bitcoin : 3 000 €/);
  for (const [q, r] of [["et cette semaine ?", /^Je ne suis pas tes placements au jour le jour/], ["et ce mois-ci ?", /sur un mois/], ["et sur un an ?", /sur un an/], ["et depuis le début ?", /depuis l’achat/]]) assert.match(await muette("riche", "patrimoine", ["combien mes placements ont gagné depuis hier ?", q]), r, q);
});

test("101. « et l'an dernier ? » dit ce qui manque, sans se contredire", async () => {
  const an = `${+CLE.slice(0, 4) - 1}`; for (const q of ["et l'an dernier ?", "et l'année dernière ?", "et l'annee derniere"]) { const r = await muette("simple", "epargne", ["combien j'ai dépensé ce mois-ci ?", q]); assert.match(r, new RegExp(`(?:rien pour|rien noté en) .*${an}|${an}.*rien`), `${q} : ${r}`); assert.doesNotMatch(r, /rien noté ce mois-ci/); }
});

test("110. « 10 ans », « 7 % » : elle comprend la réponse à sa propre question", async () => {
  const D = "si je place 1000 euros, j'aurai combien"; for (const q of ["10 ans", "dans 10 ans", "pendant 10 ans", "sur 10 ans", "10", "dix ans", "10ans", "une dizaine d'années"]) { assert.match(await muette("riche", "patrimoine", [D, q]), /Avec quel rendement par an/, q); for (const t of ["7%", "7 %", "7", "7 pour cent"]) assert.match(await muette("riche", "patrimoine", [D, q, t]), /Dans 10 ans, environ 1 967 €/, `${q} ${t}`); }
  assert.match(await muette("riche", "patrimoine", [D, "10 ans", ">4 %"]), /à 4 % par an/); assert.doesNotMatch(await muette("riche", "patrimoine", [D, "10 ans", "7%"]), /pas compris/); assert.match(await muette("riche", "patrimoine", [D, "200 ans"]), /Sur combien d’années/); assert.match(await muette("riche", "patrimoine", [D, "combien il me reste ?"]), /il te restera.+Sur combien d’années/s); assert.equal(duree("80 %", "taux"), null); assert.deepEqual(duree("18 mois", "annees"), { annees: 1.5 });
});

test("116, 122. un logement, un crédit : « et le T2 ? », « et ça finit quand ? »", async () => {
  const biens = () => { const a = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o }); E().actifs.push(a("b1", "locatif", "Studio rue des Lilas", { valeur: 9000000, loyer: 60000, prixAchat: null, cout: 8000000 }), a("b2", "locatif", "T2 avenue du Port", { valeur: 14000000, loyer: 75000, cout: 13000000 }), a("k1", "credit-immo", "Crédit maison", { valeur: 9200000, mensualite: 90000, taux: 2 }), a("k2", "credit-immo", "Crédit T2", { valeur: 8000000, mensualite: 50000, taux: 2 })); };
  const R = "quel est le rendement de mon studio ?"; for (const q of ["et le T2 ?", "et t2", "et l'autre ?", "et celui du T2 ?", "et l'autre appart ?", "et mon t2 ?"]) assert.match(await muette("riche", "patrimoine", [R, q], biens), /« T2 avenue du Port »/, q); assert.match(await muette("riche", "patrimoine", [R, "et le T2 ?", "et l'autre ?"], biens), /« Studio rue des Lilas »/);
  const C = "combien il me reste à rembourser sur mes crédits ?"; for (const q of ["et ça finit quand ?", "ça finit quand ?", "et sa fini quand", "jusqu'à quand ?", "encore combien de temps ?"]) assert.match(await muette("riche", "patrimoine", [C, q], biens), /« Crédit maison » : vers .+« Crédit T2 » : vers /s, q); assert.match(await muette("riche", "patrimoine", [C, "et celui du T2 il finit quand ?"], biens), /^« Crédit T2 » : vers/); assert.match(await muette("riche", "patrimoine", [C, "et celui de la maison ?"], biens), /92 000 € à rembourser/);
});

test("117. « et c'est risqué ? » après une explication, sans chiffre inventé ni conseil", async () => {
  for (const [d, r] of [["c'est quoi un ETF", /sa valeur monte et descend/], ["c'est quoi une SCPI", /ni le prix des parts ni les loyers ne sont garantis/], ["c'est quoi un PER", /bloqué jusqu’à la retraite/]]) for (const q of ["et c'est risqué ?", "et les risques ?", "et c risqué ?", "c'est dangereux ?", "et on peut perdre ?"]) { const x = await muette("riche", "patrimoine", [d, q]); assert.match(x, r, `${d} ${q}`); assert.doesNotMatch(x, /\d+ ?%|je te conseille|tu devrais/); }
  assert.match(await muette("riche", "patrimoine", ["combien je peux perdre avec un etf"]), /récupérer moins que ce que tu as mis/); assert.match(await muette("riche", "patrimoine", ["c'est quoi un ETF", "et le bitcoin c'est risqué ?"]), /perdre toute ta mise/); assert.doesNotMatch(await muette("simple", "budget", ["c'est quoi un ETF", "et c'est risqué ?"]), /bourse|placement|épargne/);
});

test("118, 144. « et mes charges ? », « et l'autre ? » : la réponse vient dans la conversation", async () => {
  for (const q of ["et mes charges ?", "et les charges", "et mes charge", "mes charges ?"]) assert.match(await muette("simple", "epargne", ["combien je gagne par mois", q]), /^Tu as 3 charges : 705 € en tout\./, q); for (const q of ["et les dépenses ?", "et mes dépenses ?"]) assert.match(await muette("simple", "epargne", ["c'est quoi mes charges ?", q]), /42 € de dépenses/, q); assert.match(await muette("simple", "epargne", ["ouvre mes charges"]), /écran/);
  const trois = () => { M().comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 200000 }, { id: "c2", personne: "p1", nom: "Compte courant 4417", solde: 37600 }, { id: "c3", personne: "p1", nom: "Compte courant 2", solde: 54000 }]; }, D = "combien j'ai sur le compte 4417 ?"; for (const q of [D, "cb jai sur le 4417", "combien il y a sur le compte 4417"]) assert.match(await muette("simple", "epargne", [q], trois), /^Sur « Compte courant 4417 », ton dernier solde est de 376 €\.$/, q);
  for (const q of ["et l'autre ?", "et les autres ?"]) assert.match(await muette("simple", "epargne", [D, q], trois), /Compte courant 1 958 €, Compte courant 2 540 €\.$/, q); assert.match(await muette("simple", "epargne", [D, "et sur le compte 2 ?"], trois), /« Compte courant 2 ».+540 €/); assert.match(await muette("simple", "epargne", [D, "et en courses ?"], trois), /Courses : 42 € dépensés/); assert.match(await muette("simple", "epargne", ["combien j'ai sur mes comptes ?"], trois), /En tout 2 874 €/);
  for (const avant of [["il me reste combien ?", "et en courses ?"], ["et en courses ?"], ["c'est quoi mes charges ?", "et les dépenses ?"]]) assert.match(await muette("simple", "epargne", [...avant, D, "et l'autre ?"], trois), /Compte courant 1 958 €, Compte courant 2 540 €\.$/, avant.join());
});

test("121, 123. « spotify aussi », « et 12,50 de pain et gâteaux » : la suite d'un geste", async () => {
  const s = () => M().charges.push({ id: "cs", nom: "Spotify", icone: "tv", montant: 1100, etat: "avenir", compte: "cc" }), D = ["internet et électricité sont passés", "oui"]; for (const q of ["spotify aussi", "et spotify", "et spotify aussi", "le spotify aussi", "spotify pareil"]) { await dire("simple", "epargne", [...D, q], s); assert.deepEqual(M().charges.slice(1).map((c) => c.etat), ["passe", "passe", "passe"], q); } assert.match(await muette("simple", "epargne", [...D, "netflix aussi"], s), /Je ne trouve pas « Netflix »/); assert.match(await muette("simple", "epargne", ["internet et téléphone sont passés", "oui", "netflix aussi"]), /Je ne trouve pas « Netflix »/);
  const P = "j'ai payé 5 euros au macdo"; for (const [q, n] of [["et 12,50 de pain et gateaux", "Courses Pain et gateaux 12.5"], ["et 12,50 € de pain et gâteaux", "Courses Pain et gâteaux 12.5"], ["puis 12,50 de boulangerie", "Courses Boulangerie 12.5"], ["et 12,50 de pain", "Courses Pain 12.5"]]) { const r = await dire("simple", "epargne", [P, q]); assert.doesNotMatch(r, PERDUE, q); assert.deepEqual(ops().sort(), [n, "Restaurant Macdo 5"].sort(), q); }
  assert.match(await muette("simple", "epargne", [P, "et 11 de spotify"], s), /« Spotify » est déjà dans tes charges, à 11 €\. C’est celle-là/); assert.match(await muette("simple", "epargne", [P, "et 12,50"]), /c’est pour quoi/); assert.match(await muette("simple", "epargne", [P, "et 12 de resto et 8 de courses"]), /12 € pour « Resto » et 8 € pour « Courses »/);
});

test("126, 146. « Autres dépenses » est un poste comme un autre", async () => {
  const p = () => { poste("Autres dépenses", 6000); M().depenses = M().depenses.filter((d) => d.id !== "d4"); op("Autres dépenses", "Baskets", 8900); }, autres = () => M().depenses.find((d) => d.nom === "Autres dépenses").budget;
  for (const q of ["combien il me reste dans autres dépenses ?", "combien il me reste en autres dépenses", "cb il reste en autres depenses"]) assert.match(await muette("simple", "epargne", [q], p), /Autres dépenses : 89 € dépensés sur 60 €\. C’est dépassé de 29 €/, q); assert.match(await muette("simple", "epargne", ["combien il me reste ?"], p), /il te restera/);
  for (const q of ["mets 50 en autres dépenses", "met 50 en autre depense", "mets 50 dans autres dépenses"]) { assert.match(await muette("simple", "epargne", [q], p), /« Autres dépenses »/, q); await dire("simple", "epargne", [q, "prévu", "oui"], p); assert.equal(autres(), 5000, q); }
  await dire("simple", "epargne", ["mets 0 en resto, 0 en essence et 50 en autres dépenses", "oui"], p); assert.deepEqual([autres(), M().depenses[1].budget, M().depenses[2].budget], [5000, 0, 0]); await dire("simple", "epargne", ["j'ai payé 12 euros en autres dépenses"], p); assert.ok(ops().includes("Autres dépenses Divers 12"));
});

test("les petites lectures : une correction, une question, une envie de garder", () => {
  const c = (s) => { const x = lireCorrection(s); return x && [x.montant, x.ancien, x.nom]; }; assert.deepEqual(c("non c 34,20 leclerc"), [3420, null, "leclerc"]); assert.deepEqual(c("c'était 46,30 pas 64,30"), [4630, 6430, ""]); assert.deepEqual(c("jme suis trompé, 9,50"), [950, null, ""]);
  for (const s of ["combien j'ai dépensé, 35 ?", "ajoute 35", "35 euros de courses", "non", "non merci", "augmente de 20", "j'ai reçu 35", "non 35 de plus", "loyer 600 et box 30", "non j'ai mis 35 de côté", "20 euros de pain euh non 12", "42 € de courses non 45 €"]) assert.equal(lireCorrection(s), null, s);
  for (const s of ["combien de charges en tout ?", "et sur le pro ?", "cmb il reste", "c'est quoi une charge", "pourquoi ?"]) assert.ok(interroge(s), s); for (const s of ["une charge", "oui", "perso", "je sais pas combien", "42 euros", "déjà payé"]) assert.ok(!interroge(s), s);
  for (const s of ["on garde", "non je les garde", "remettez-la", "ne la supprime pas"]) assert.ok(garde(s), s); for (const s of ["oui", "garde d'enfant 89", "supprime", "je garde mes neveux"]) assert.ok(!garde(s), s);
});

test("après une dépense, « c'était du resto » la change de poste, et rien d'autre ne bouge", async () => {
  const L = ["courses leclerc 30 euros", "déjà payé"], ou = () => M().depenses.flatMap((d) => (d.ops || []).map((o) => `${d.nom} ${o.montant}`)).sort();
  for (const [q, nom] of [["c'était du resto", "Restaurant"], ["non c'était du resto", "Restaurant"], ["mets ça en resto", "Restaurant"], ["non en fait c'était de l'essence", "Essence"], ["range la dans autres dépenses", "Autres dépenses"]]) { await dire("simple", "epargne", [...L, q]); assert.deepEqual(ou(), ["Courses 4200", `${nom} 3000`].sort(), q); }
  for (const q of ["c'était des courses", "c'était du resto ?", "c'était du vol", "non pas 35", "mets ça en bourse", "c'était en espèces"]) { await dire("simple", "epargne", [...L, q]); assert.deepEqual(ou(), ["Courses 3000", "Courses 4200"], q); }
  for (const q of ["c'était du resto", "mets ça en resto"]) { await dire("simple", "epargne", [q]); assert.deepEqual(ou(), ["Courses 4200"], q); }
  await dire("simple", "epargne", [...L, "c'était du resto", "annule"]); assert.deepEqual(ou(), ["Courses 3000", "Courses 4200"]);
});

test("91. une question attend, une dépense est dite entre-temps : « mets plutôt 68 » change la dépense, jamais ce qui attend", async () => {
  const deux = () => { E().actifs.push({ id: "k1", classe: "credit-immo", nom: "Crédit maison", valeur: 9200000, taux: 160, mensualite: 98000 }, { id: "k2", classe: "credit-immo", nom: "Crédit studio", valeur: 8750000, taux: 200, mensualite: 52000 }); M().comptes[0].solde = 500000; }, A = ["j'ai remboursé 1245 sur le crédit maison", "resto avec ma femme 64 euros"];
  for (const q of ["mets plutôt 68", "non, 68", "jme suis trompé 68"]) for (const L of [[...A, "déjà payé", q], [...A, q, "déjà payé"], [...A, q, ">Déjà payé"]]) {
    const r = await dire("riche", "patrimoine", [...L, ">Crédit maison, 92 000 €"], deux), t = [r]; assert.doesNotMatch(r, /68 € .*rembours/, L.join()); const f = await dire("riche", "patrimoine", [...L, ">Crédit maison, 92 000 €", "oui"], deux);
    const o = M().depenses.flatMap((d) => (d.ops || []).filter((x) => x.montant === 6400)); assert.deepEqual(o, [], L.join()); assert.match(`${t} ${f}`, /68 €/, L.join()); assert.match(`${t} ${f}`, /1 245 €/, L.join());
  }
  assert.match(await muette("riche", "patrimoine", [A[0], "mets plutôt 1300"], deux), /Je corrige : .*1 300 €\. Tu as plusieurs lignes/);
});

test("« ça part de quel compte ? » : une somme corrigée se dit, vise la bonne ligne, et ne casse pas la suite", async () => {
  const D = "loyer 780, électricité 64", sans = () => { deux(); M().charges = []; }, sommes = () => M().charges.map((c) => `${c.nom} ${c.montant} ${c.compte}`);
  for (const q of ["loyer 790", "non, 790", "mets plutôt 790", "le loyer c'est 790", "790 pas 780"]) { assert.match(await dire("simple", "epargne", [D, q], sans), /^Je corrige : Loyer, 790 €\. « Loyer », ça part de quel compte/, q); await dire("simple", "epargne", [D, q, "tout sur le perso", "oui"], sans); assert.deepEqual(sommes(), ["Loyer 79000 cc", "Électricité 6400 cc"], q); }
  for (const q of ["non, 65", "élec 65", "non l'électricité c'est 65"]) { assert.match(await dire("simple", "epargne", [D, q], sans), /^Je corrige : Électricité, 65 €\. « Loyer », ça part de quel compte/, q); await dire("simple", "epargne", [D, q, "perso", "pro", "oui"], sans); assert.deepEqual(sommes(), ["Loyer 78000 cc", "Électricité 6500 cp"], q); }
});

test("une question qui attend ne se perd pas quand on parle d'autre chose entre-temps", async () => {
  const sans = () => { deux(); M().charges = []; }, sommes = () => M().charges.map((c) => `${c.nom} ${c.montant} ${c.compte}`).sort();
  await dire("simple", "epargne", ["loyer 780, électricité 64", "combien de charges en tout ?", "et l'urssaf 410 sur le compte pro", "loyer 790", "tout sur le perso", "oui"], sans);
  assert.deepEqual(sommes(), ["Loyer 79000 cc", "Urssaf 41000 cp", "Électricité 6400 cc"].sort());
  const r = await dire("simple", "epargne", ["loyer 780, électricité 64", "azertyuiop", "qsdfghjklm", "wxcvbnazer"], sans); assert.doesNotMatch(r, /ça part de quel compte/); assert.deepEqual(sommes(), []); // trois phrases perdues : elle n'insiste plus
});

test("« 11 de spotify », sans « euros » : jamais une action de bourse", async () => {
  for (const q of ["et 11 de spotify", "11 de spotify", "9,99 de netflix"]) { await dire("riche", "patrimoine", [q]); assert.ok(!E().actifs.some((a) => a.quantite === 11 || a.quantite === 9.99 || /^actions?$/i.test(a.nom)), q); }
});
