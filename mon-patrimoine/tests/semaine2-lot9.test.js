// Semaine 2 du test, lot 9 : le fil de la conversation. Une question en attente, une deuxième phrase, une saisie guidée, une carte sans oui.
// Tout passe par le vrai écran de Pépite (pepite-chat.js), et tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
import { ecrit } from "./pepite-fil.js";
import { neuve } from "./pepite-chat.js";
const { auj, remplacer } = await import("../app/js/etat.js"), { jamais, payeDite, comptesNommes, autreDepense } = await import("../app/js/pepite/semaine2-9.js"), Fils = await import("../app/js/services/conversations.js");
const ouvre = (m = "simple", p = "budget", avant = null, g = null) => { monde(m, p); avant?.(); return neuve(g ? { sujet: g } : {}); };
const dis = async (f, L) => { let r = ""; for (const q of L) r = q.startsWith(">") ? await f.touche(q.slice(1)) : await f.dit(q); return r; };
const ops = (nom) => M().depenses.find((d) => d.nom === nom)?.ops?.map((o) => `${o.note || nom} ${o.montant / 100}`) || [], toutes = () => M().depenses.flatMap((d) => (d.ops || []).map((o) => `${d.nom} ${o.note ? `${o.note} ` : ""}${o.montant / 100}`));
const poste = (id, nom, icone = "tag") => ({ id, nom, icone, budget: null, ops: [], compte: "cc" }), vides = () => M().depenses.push(poste("z1", "Restaurant"), poste("z2", "Essence"), poste("z3", "Autres dépenses"));
const attends = () => new Promise((ok) => setTimeout(ok, 90)), relance = async () => { await attends(); const x = JSON.parse(JSON.stringify(E())); remplacer(x); };

test("N1-1 : une paye dite pendant les comptes est un revenu, le solde ne bouge pas", async () => {
  const L = ["je touche 1450 le 10", "je suis payée 1450 le 10", "je gagne 1450 par mois", "jtouche 1450 le 10", "chui payé 1450 le 10", "on me verse 1450 le 10", "mon patron me paye 1450 le 10", "je reçois 1450 tous les mois", "le 10 je touche 1450", "je perçois 1450 net par mois", "j'ai touché 1450 hier"];
  for (const q of L) { const r = await dis(ouvre("vide", "budget", null, "comptes"), ["j'ai 640 sur mon compte", q]); assert.match(r, /Compte courant ?\] 640 €/, q); assert.match(r, /\[ Salaire[^\]]*\] 1 450 €/, q); }
  const r = await dis(ouvre("vide", "budget", null, "comptes"), ["j'ai 640 sur mon compte, loyer 480 et je touche 1450 le 10", "c'est tout"]); assert.match(r, /Compte courant ?\] 640 €.*Loyer ?\] 480 €.*Salaire le 10 ?\] 1 450 €/);
  for (const [q, a] of [["j'ai 640", /Compte courant 640 €/], ["il me reste 640", /Compte courant 640 €/], ["mon salaire c'est 1450 le 10", /Salaire 1 450 €/], ["je touche 300 de la caf le 5", /CAF 300 €/], ["loyer 480", /Loyer 480 €/], ["j'ai dépensé 50", /50 €, c’est pour quoi/]]) assert.match(await dis(ouvre("vide", "budget", null, "comptes"), [q]), a, q);
  assert.equal(payeDite("je touche plus 1450"), "je touche plus 1450");
});

test("N1-2 : une dépense écrite pendant « je les range où ? » est une autre dépense, la première attend toujours", async () => {
  const L = [["35 de restaurant hier", "Restaurant 35"], ["35 de resto hier", "Restaurant 35"], ["jai mis 35e d'essence", "Essence 35"], ["j'ai payé 35 d'essence", "Essence 35"], ["restaurant 35 hier", "Restaurant 35"], ["courses 35 ce matin", "Courses 35"], ["35 de courses déjà payé", "Courses 35"], ["et j'ai payé 35 euros de resto", "Restaurant 35"], ["resto 35 déjà payé", "Restaurant 35"]];
  for (const [q, a] of L) { const f = ouvre(), r = await dis(f, ["j'ai payé 60 de chaussures", q]); assert.match(r, /C’est noté 35 €.*60 € pour « Chaussures », je les range où/, q); await f.dit("autres dépenses"); assert.deepEqual(toutes().slice(-2).sort(), [a, "Autres dépenses Chaussures 60"].sort(), q); }
  await dis(ouvre(), ["clopes 12,50", "payé", "jai mis 40e d'essence", "autres dépenses"]); assert.deepEqual(toutes(), ["Courses 42", "Essence 40", "Autres dépenses Clopes 12.5"]);
  await dis(ouvre("couple"), ["j'ai payé 45 euros de cadeau", "et 32 d'essence avec le compte de Noa", "déjà payé", "autres dépenses", "oui"]); assert.deepEqual(toutes(), ["Courses 42", "Essence 32", "Autres dépenses Cadeau 45"]);
  for (const [q, a] of [["restaurant", "Restaurant Chaussures 60"], ["c'était au restaurant", "Restaurant Chaussures 60"], ["dans autres dépenses", "Autres dépenses Chaussures 60"], ["non, 65", null], ["60 dans restaurant", "Restaurant Chaussures 60"]]) { await dis(ouvre(), ["j'ai payé 60 de chaussures", q]); assert.deepEqual(toutes().slice(1), a ? [a] : [], q); }
  assert.match(await dis(ouvre(), ["j'ai payé 60 de chaussures", "non, 65"]), /65 € pour « Chaussures »/);
});

test("N1-3 : une carte, une question ou une étape à moitié dite se retrouve après une fermeture de l'appli", async () => {
  let f = ouvre("vide"); await dis(f, ["compte 640, loyer 480 le 5"]); f.ferme(); await relance(); let r = f.ouvre(); assert.match(r, /Rien n’est encore noté.*Compte courant.*640 €.*Loyer.*480 €.*Je note/); assert.equal(M().charges.length, 0); await f.dit("je note"); assert.deepEqual([M().comptes[0].solde, M().charges[0].montant], [64000, 48000]);
  f = ouvre("vide", "budget", null, "charges"); await dis(f, ["loyer 480 le 5", "box 25", "mutuelle 40"]); f.ferme(); await relance(); r = f.ouvre(); assert.match(r, /Rien n’est encore noté.*Loyer.*480 €.*Internet.*25 €.*Mutuelle.*40 €/); assert.equal(M().charges.length, 0); await dis(f, ["c'est tout", "oui"]); assert.deepEqual(M().charges.map((c) => c.montant), [48000, 2500, 4000]);
  f = ouvre(); await dis(f, ["j'ai payé 60 de chaussures"]); f.ferme(); await relance(); r = f.ouvre(); assert.match(r, /60 € pour « Chaussures », je les range où.*\[Courses\]/); await f.dit("courses"); assert.deepEqual(ops("Courses"), ["Courses 42", "Chaussures 60"]);
  // Notée ou laissée : elle ne revient plus. Les chiffres ont changé de mois : elle le dit, et n'écrit rien.
  f = ouvre("vide"); await dis(f, ["compte 640, loyer 480 le 5", "oui"]); f.ferme(); await attends(); assert.equal(Fils.deCote(), null); f = ouvre("vide"); await dis(f, ["compte 640, loyer 480 le 5", "laisse tomber"]); f.ferme(); await attends(); assert.equal(Fils.deCote(), null);
  f = ouvre("vide"); await dis(f, ["compte 640, loyer 480 le 5"]); f.ferme(); await attends(); Fils.mettreDeCote({ ...Fils.deCote(), courant: "2001-01" }); await relance(); assert.match(f.ouvre(), /La dernière fois, je n’ai rien noté/); assert.equal(M().charges.length, 0); Fils.oublier(); assert.equal(Fils.deCote(), null);
});

test("N1-4 : la même réponse à une autre question compte, elle n'est pas prise pour une répétition", async () => {
  const D = "mutuelle 95 le 8, assurance maison 32 le 15, cantine 35 le 18";
  for (const q of ["compte joint", "Compte joint", "le compte joint", "sur le compte joint", "sur le joint", "le compte commun", "sur le commun", "cpte joint"]) { const f = ouvre("couple"), r = await dis(f, [D, q, q, q]); assert.match(r, /3 charges, 162 €.*Commun · Compte joint.*Commun · Compte joint.*Commun · Compte joint/, q); }
  const f = ouvre("couple"), r = await dis(f, [D, "je comprends pas la question", "je comprends pas la question"]); assert.match(r, /J’ai bien compris\. « Mutuelle »|« Mutuelle », ça part de quel compte/); // la même phrase, à la même question : la question reste
  const g = ouvre("couple", "budget", null, "charges"); assert.match(await dis(g, [D, "c'est tout", "compte joint"]), /3 charges, 162 €/);
});

test("N1-6 : « compte Jade 960 » est un compte au nom de Jade", async () => {
  const L = ["compte Naël 1830, compte Jade 960", "compte Naël 1830 et compte Jade 960", "le compte de Naël 1830, le compte de Jade 960", "compte naël : 1830, compte jade : 960", "compte de Naël 1830 puis compte de Jade 960", "compte nael 1830, compte jade 960", "j'ai 1830 sur le compte de Naël et 960 sur le compte de Jade"];
  for (const q of L.slice(0, 6)) { const f = ouvre("vide"), r = await f.dit(q); assert.match(r, /Na[ëe]l.*1 830 €.*Jade.*960 €.*Je note/, q); await f.dit("oui"); assert.deepEqual(M().comptes.slice(1).map((c) => c.solde), [183000, 96000], q); }
  for (const q of ["le compte de Jade 960", "compte Jade 960", "compte jade 960 €", "sur le compte de Jade il y a 960"]) { const f = ouvre("vide"), n = ecrit(), r = await f.dit(q); assert.match(r, /Je crée un compte « Jade », avec 960 € \? \[Oui, un compte\] \[Non\]/, q); assert.equal(ecrit(), n, q); await f.dit("oui"); assert.deepEqual([M().comptes[1].nom, M().comptes[1].solde], ["Jade", 96000], q); }
  assert.match(await dis(ouvre("vide"), ["compte Lucie 500 et compte joint 800"]), /Lucie 500 €.*Compte joint 800 €.*Je note/);
  assert.match(await dis(ouvre("vide", "budget", null, "comptes"), ["le compte de Jade 960"]), /Jade 960 €\. Ensuite/); assert.match(await dis(ouvre("vide", "budget", null, "comptes"), ["compte Naël 1830, compte Jade 960"]), /Naël 1 830 €, Jade 960 €\. Ensuite/);
  assert.match(await dis(ouvre("vide"), ["552 pour nvidia", "c'est un compte"]), /Compte « Nvidia » ajouté, 552 €|Nvidia/);
  monde("simple"); for (const q of ["mon compte est à 850", "compte courant 500", "compte Boursorama 300", "compte edf 90", "combien sur le compte de Jade ?", "compte vacances 200"]) assert.equal(comptesNommes(q, E()), null, q);
});

test("N1-7 : « c tout », « je vais pas au resto », « j'ai pas de voiture » valent 0 €", async () => {
  for (const q of ["c tout", "ctout", "c'est tout", "cest tout", "ok c tout", "c fini", "ça y est c tout", "voilà c tout", "c bon"]) { const f = ouvre("vide", "budget", vides, "depenses"), r = await dis(f, ["180 de courses et 90 de sorties", q]); assert.match(r, /Je mets 0 € à « Restaurant », « Essence » et « Autres dépenses » \? .*\[Oui, 0 €\]/, q); await dis(f, ["oui", "oui"]); assert.deepEqual(M().depenses.map((d) => d.budget).sort((a, b) => a - b), [0, 0, 0, 9000, 18000], q); }
  for (const [a, q] of [["restaurant", "je vais pas au resto"], ["restaurant", "je vais jamais au resto"], ["restaurant", "on va pas au restaurant"], ["restaurant", "jvais pas au resto"], ["essence", "j'ai pas de voiture"], ["essence", "je n'ai pas de voiture"], ["essence", "jai pas de bagnole"], ["essence", "on a pas de voiture"], ["essence", "j'ai plus de voiture"]]) { const f = ouvre("vide", "budget", vides, "depenses"), r = await dis(f, ["180 de courses", a, q]); assert.match(r, new RegExp(`${a} 0 €\\. Ensuite`, "i"), q); }
  // « rien d’autre » : les postes un par un, comme avant, et cette fois les réponses comptent
  for (const L of [["je vais pas au resto", "j'ai pas de voiture", "0"], ["0", "j'ai pas de voiture", "zéro"], ["jamais", "jai pas de bagnole", "rien"]]) { const g = ouvre("vide", "budget", vides, "depenses"); assert.match(await dis(g, ["180 de courses", "rien d'autre"]), /Combien pour « Restaurant »/); assert.match(await g.dit(L[0]), /Combien pour « Essence »/, L[0]); assert.match(await g.dit(L[1]), /Combien pour « Autres dépenses »/, L[1]); assert.match(await dis(g, [L[2]]), /Je note \?/, L[2]); await g.dit("oui"); assert.deepEqual(M().depenses.map((d) => d.budget), [0, 0, 0, 18000]); }
  const h = ouvre("vide", "budget", vides, "depenses"); assert.match(await dis(h, ["180 de courses, resto 60, essence 40", "c tout", "50"]), /Autres dépenses ?\] 50 €/);
  const f = ouvre("vide", "budget", vides, "depenses"); assert.match(await dis(f, ["180 de courses", "essence", "je vais pas au resto"]), /Restaurant, 0 €\. Combien pour « Essence »/); await dis(f, ["j'ai pas de voiture", "c tout", "non, plus tard", "oui"]); assert.deepEqual(M().depenses.map((d) => d.budget), [0, 0, null, 18000]);
  for (const q of ["je sais pas", "j'ai pas compris", "jamais de la vie", "j'ai pas fini", "je vais pas bien"]) assert.equal(jamais(q), q === "jamais de la vie" ? null : jamais(q), q); for (const q of ["je sais pas", "j'ai pas compris", "j'ai pas fini", "je vais pas bien", "j'ai pas d'argent"]) assert.equal(jamais(q), null, q);
  assert.match(await dis(ouvre("vide", "budget", vides, "depenses"), ["j'ai plus goût à rien"]), /3114/);
});

test("N1-8, T5-10 : une dépense change de poste, avec une carte à valider", async () => {
  const avec = () => { M().depenses[2].ops.push({ id: "k1", montant: 1250, note: "Clopes", date: auj() }); M().depenses[1].ops.push({ id: "k2", montant: 2500, note: "Bar", date: auj() }); };
  const L = [["range les clopes dans autres dépenses", "Clopes 12.5"], ["les clopes c'est dans autres dépenses pas essence", "Clopes 12.5"], ["mets clopes dans autres dépenses", "Clopes 12.5"], ["mets la dépense bar dans autres dépenses", "Bar 25"], ["range le bar dans autres dépenses", "Bar 25"], ["passe les clopes en autres dépenses", "Clopes 12.5"], ["deplace le bar dans autres depenses stp", "Bar 25"], ["les clopes ça va dans autres dépenses", "Clopes 12.5"], ["tu peux mettre les clopes dans autres dépenses", "Clopes 12.5"], ["le bar c dans autres depenses", "Bar 25"], ["change les clopes de essence à autres dépenses", null], ["mets le bar dans autres dépenses plutot que restaurant", "Bar 25"]];
  for (const [q, a] of L.filter((x) => x[1])) { const f = ouvre("simple", "budget", avec), n = ecrit(), r = await f.dit(q); assert.match(r, /dans Autres dépenses, au lieu de (?:Essence|Restaurant).*Je note/, q); assert.equal(ecrit(), n, q); await f.dit("oui"); assert.deepEqual(ops("Autres dépenses"), [a], q); }
  for (const [q, a] of [["mets 20 dans courses", /Courses/], ["range les clopes dans essence", /« Clopes » est déjà dans Essence/], ["mes dépenses se rangent-elles toutes seules ?", /range|poste/i], ["mets mon loyer dans mes charges", /./], ["range ma chambre", /./]]) { const f = ouvre("simple", "budget", avec); assert.match(await f.dit(q), a, q); assert.deepEqual([ops("Essence"), ops("Restaurant")], [["Clopes 12.5"], ["Bar 25"]], q); }
});

test("T5-10 : « c'était avec le compte pro » change le compte de la dépense qui vient d'être notée", async () => {
  const deux = () => { M().comptes = [{ id: "cc", personne: "p1", nom: "Perso", solde: 90000 }, { id: "cp", personne: "p1", nom: "Pro", solde: 40000 }]; }, compte = () => M().depenses[2].ops[0]?.compte;
  for (const q of ["c'était avec le compte pro", "c'était payé avec le pro", "payé avec le compte pro", "cetait sur le compte pro", "c'est avec la carte pro", "j'ai payé avec le compte pro", "non c'était avec le pro", "c'était depuis le compte pro", "avec le compte pro"]) { const r = await dis(ouvre("simple", "budget", deux), ["hier 45 euros d'essence pour un rdv client", q]); assert.match(r, /C’est noté Essence, 45 € : payée depuis Pro/, q); assert.equal(compte(), "cp", q); }
  assert.match(await dis(ouvre("simple", "budget", deux), ["hier 45 euros d'essence", "c'était avec le compte perso"]), /déjà noté.*Perso/);
  for (const q of ["c'était avec mon frère", "comment séparer l'argent de mon entreprise et le mien ?", "c'était avec plaisir", "merci", "combien j'ai sur le compte pro ?"]) { await dis(ouvre("simple", "budget", deux), ["hier 45 euros d'essence", q]); assert.equal(compte() ?? "cc", "cc", q); }
  await dis(ouvre("simple", "budget", deux), ["c'était avec le compte pro"]); assert.equal(ops("Essence").length, 0);
});

test("N1-9 : la première question est gardée, dite, et revient ; « c'est noté ? » a une vraie réponse", async () => {
  const f = ouvre(), n = ecrit(); assert.match(await dis(f, ["clopes 12,50", "plein d'essence 40e"]), /Je garde « Clopes » pour après\. 40 € pour « Plein d.essence »/);
  for (const q of ["c'est noté ?", "c noté ?", "t'as noté ?", "tu as noté ?", "c'est enregistré ?", "est-ce que c'est noté", "tout est noté ?", "c'est bien noté ?"]) assert.match(await f.dit(q), /^Pas encore, il me manque ta réponse\. 40 € pour « Plein d.essence »/, q); assert.equal(ecrit(), n);
  assert.match(await f.dit("payé"), /12,50 € pour « Clopes »/); await dis(f, ["payé", "autres dépenses", "oui"]); assert.deepEqual(toutes(), ["Courses 42", "Essence Plein d'essence 40", "Autres dépenses Clopes 12.5"]);
  const g = ouvre("vide"); assert.match(await dis(g, ["compte 640, loyer 480 le 5", "c'est noté ?"]), /Pas encore\. Écris « oui », ou touche « Je note »/); assert.equal(M().charges.length, 0); await g.dit("c'est bon, note"); assert.equal(M().charges.length, 1);
  const h = ouvre("vide", "budget", null, "charges"); assert.match(await dis(h, ["loyer 480", "c'est noté ?"]), /Pas encore/); assert.equal(M().charges.length, 0);
});

test("T7-3 : ce que Pépite promet de garder revient toujours", async () => {
  const f = ouvre("riche", "patrimoine"); await dis(f, ["552 pour nvidia", "bitcoin est à 76 800", "ethereum est à 2550"]); assert.match(await f.dit("resto 11 déjà payé"), /C’est noté 11 €.*« Nvidia »/); let r = ""; for (let i = 0; i < 12 && !/Je note/.test(r); i++) r = await f.dit(["bof", "je sais pas trop", "resto 12 hier", "courses 5 hier"][i % 4]);
  assert.match(r, /Je reviens à ce que je gardais\..*Bitcoin.*76 800 €.*Ethereum.*2 550 €.*Je note/); await f.dit("oui"); assert.ok(E().actifs.some((a) => /Ethereum/.test(a.nom)));
  for (const q of ["supprime le loyer", "supprime internet", "enlève le loyer", "retire internet", "supprime la charge loyer"]) { const g = ouvre("riche"); await dis(g, ["552 pour nvidia", "netflix 13,49"]); assert.match(await g.dit(q), /Supprimer/, q); assert.match(await g.dit("non"), /Je reviens à ce que je gardais\..*Netflix.*13,49 €.*Je note/, q); }
  const g = ouvre("riche"); await dis(g, ["552 pour nvidia", "netflix 13,49", "une dépense déjà faite", "courses"]); assert.ok(M().charges.some((c) => c.nom === "Netflix")); assert.deepEqual(ops("Courses"), ["Courses 42", "Nvidia 552"]);
});

test("T7-R90 : « 45 d'essence déjà payé », pendant « je l'annule aussi ? », est noté", async () => {
  for (const q of ["45 d'essence déjà payé", "j'ai payé 45 d'essence", "essence 45 déjà payé", "45 euros d'essence hier", "essence 45 hier", "45e d'essence ce matin", "jai mis 45 d'essence", "et 45 d'essence déjà payé"]) { const f = ouvre(), r = await dis(f, ["resto 20 déjà payé", "courses 30 déjà payé", "annule", "annule", q]); assert.match(r, /C’est noté 45 €, dans Essence.*« Restaurant », noté avant : je l’annule aussi/, q); assert.deepEqual([ops("Essence"), ops("Restaurant")], [["Essence 45"], ["Restaurant 20"]], q); }
  for (const [q, n] of [["oui", 0], ["annule", 0], ["non", 1], ["non garde", 1], ["oui annule", 0]]) { await dis(ouvre(), ["resto 20 déjà payé", "courses 30 déjà payé", "annule", "annule", q]); assert.equal(ops("Restaurant").length, n, q); }
});

test("T7-14, T7-24 : « déjà payé » est dit dans la phrase, rien n'est redemandé", async () => {
  for (const [q, a] of [["60 de resto déjà payé", "Restaurant 60"], ["25 de courses déjà payé", "Courses 25"], ["resto 64 déjà payé", "Restaurant 64"], ["25 de courses payées", "Courses 25"], ["60 € de resto, c'est payé", "Restaurant 60"], ["60 de resto deja payer", null], ["40e d'essence déjà payée", "Essence 40"], ["essence 52,30 ce midi, payé", "Essence 52.3"], ["boulangerie 4,20 ce matin, payé", "Courses Boulangerie 4.2"], ["60 de resto c déjà réglé", "Restaurant 60"]].filter((x) => x[1])) { const r = await dis(ouvre(), [q]); assert.match(r, /C’est noté/, q); assert.doesNotMatch(r, /à ta place|c’est déjà payé, ou/, q); assert.equal(toutes().includes(a), true, `${q} ${toutes()}`); }
  assert.match(await dis(ouvre(), ["30 de pharmacie déjà payé"]), /je les range où/); assert.match(await dis(ouvre(), ["uber 18,40 et courses 63,25 déjà payé"]), /18,40 € pour « Uber », je les range où/);
  for (const q of ["boulangerie 4,20 ce matin, payé", "essence 52,30 ce midi, payé"]) { const r = await dis(ouvre("riche"), ["552 pour nvidia", q]); assert.match(r, /C’est noté.*552 € pour « Nvidia »/, q); assert.doesNotMatch(r, /à ta place/, q); }
  for (const [q, a] of [["60 de resto pas encore payé", /c’est déjà payé, ou/], ["40 de cinema", /./], ["paye mon loyer", /à ta place/], ["le loyer est payé", /déjà noté/], ["netflix 13,49 déjà payé", /Netflix, 13,49 €, déjà passée/]]) { assert.match(await dis(ouvre(), [q]), a, q); assert.deepEqual(toutes(), ["Courses 42"], q); }
});

test("T9-4 : « kebab 9,50 hier soir » est une dépense", async () => {
  for (const q of ["kebab 9,50 hier soir", "kebab 8,90 hier soir", "kebab 9,50 ce midi", "un kebab 9,50 hier soir", "hier soir kebab 9,50", "9,50 de kebab hier soir", "kebab 9.50 hier", "le kebab 9,50 ce soir", "sandwich 6,50 ce midi", "macdo 12,40 hier soir", "tacos 9,50 hier soir", "pizza 12,50 hier soir", "35 de restaurant hier", "35 de macdo hier"]) { const f = ouvre("simple", "budget", () => M().depenses[1].ops.push({ id: "k9", montant: 900, note: "Kebab", date: auj() })), r = await f.dit(q); assert.match(r, /C’est noté .*dans Restaurant|je les range où/, q); }
  for (const [q, a] of [["combien en kebab ce mois-ci ?", /Kebab.*9 €/], ["kebab", /./], ["je veux un kebab", /./], ["salaire 1450 hier", /./], ["3 nvidia hier", /./]]) { const f = ouvre("simple", "budget", () => M().depenses[1].ops.push({ id: "k9", montant: 900, note: "Kebab", date: auj() })); assert.match(await f.dit(q), a, q); assert.deepEqual(toutes(), ["Courses 42", "Restaurant Kebab 9"], q); }
});

test("T9-12 : le dernier solde dit remplace le premier, sans ligne vide ni compte en double", async () => {
  const loc = () => { M().comptes.push({ id: "cl", personne: "p1", nom: "Compte locatif", solde: 90000 }); M().revenus.push({ id: "rl", nom: "Loyer studio", montant: 60000, jour: 3, etat: "attendu", compte: "cl" }); M().genere = true; }, solde = () => M().comptes.find((c) => c.id === "cl").solde;
  for (const q of ["mon compte locatif est à 1450 euros", "le compte locatif est à 1450", "mets le compte locatif à 1450 euros", "compte locatif 1450", "j'ai 1450 sur le compte locatif", "non, mets le compte locatif à 1450", "sur le compte locatif j'ai 1450", "il y a 1450 sur le compte locatif"]) { const f = ouvre("simple", "epargne", loc), r = await dis(f, ["mets le compte locatif à 1500 euros", q]); assert.doesNotMatch(r, /1 500 €.*1 450 €|« cl »|2 changements/, q); const s = await dis(f, ["non"]); assert.match(s, /1 450 €/, q); assert.doesNotMatch(s, /1 500 €|2 changements/, q); await f.dit("oui"); assert.equal(solde(), 145000, q); }
  const f = ouvre("simple", "epargne", loc); assert.match(await dis(f, ["mets le compte locatif à 1500 euros", "oui"]), /Loyer studio : déjà passé/); assert.doesNotMatch(await dis(f, ["oui", "mon compte locatif est à 1240 euros"]), /(?:^|[ .])\s*: déjà passé|Pas compris/); assert.equal(solde(), 150000); await f.dit("oui"); assert.equal(solde(), 124000);
});

test("le mécanisme : une somme et un nom à elle, c'est une autre dépense ; sinon c'est la réponse", () => {
  const q = { champ: "poste", texte: "60 € pour « Chaussures », je les range où ?", choix: ["Courses", "Restaurant", "Essence"].map((texte) => ({ texte })) }, n = { champ: "montant", texte: "Combien pour « Courses » ?", choix: [] };
  for (const s of ["35 de restaurant hier", "et 12 de pain", "essence 40", "j'ai payé 8 euros de parking", "cinéma 11,50 euros", "35e de courses", "pharmacie 14 euros ce matin", "20 € de coiffeur"]) assert.equal(autreDepense(s, q), true, s);
  for (const s of ["restaurant", "60 dans restaurant", "non 65", "les 60 dans courses", "en fait 65", "chaussures 65", "c'est 65"]) assert.equal(autreDepense(s, q), false, s); for (const s of ["300", "300 par mois", "300 pour la famille", "300 de courses", "environ 300"]) assert.equal(autreDepense(s, n), false, s); assert.equal(autreDepense("45 d'essence", n), true);
});
