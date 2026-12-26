// Dernière contre-visite : trois personnes qui n'écrivent qu'à Pépite. Leurs phrases qui avaient une réponse fausse ou à côté. Tout est inventé.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 12, 10) });
const { monde, M, E } = await import("./pepite-aide.js"), { fil, ecrit } = await import("./pepite-fil.js"), Bu = await import("../app/js/calculs/budget.js"), { refus } = await import("../app/js/pepite/attente.js"), { detresse } = await import("../app/js/services/moderation.js"), { lisible } = await import("../app/js/pepite/sms.js");
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...x }), P = (id, nom, budget) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: [] });
/** Le 12 janvier, janvier généré. tard : on est le 2 février et janvier est encore affiché. */
function pret(tard) {
  mock.timers.setTime(+new Date(2027, 0, 12, 10)); monde("vide", "budget");
  E().mois = { "2027-01": { ...Bu.moisVide("2027-01"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 189050, soldeLe: "2027-01-12" }], etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, genere: +new Date(2027, 0, 2), charges: [L("c1", "Loyer", 48000, { jour: 5, etat: "passe" }), L("c2", "Téléphone", 1599, { jour: 15 }), L("c3", "Électricité", 4500, { jour: 20 }), L("c4", "Fils donner", 6000, { jour: 25 })], depenses: [P("d1", "Courses", 25000), P("d2", "Essence", 6000)], revenus: [L("r1", "Salaire", 154000, { jour: 2, etat: "inclus" }), L("r2", "Prime", 12000, { jour: 28 })] } };
  E().courant = "2027-01"; if (tard) mock.timers.setTime(+new Date(2027, 1, 2, 10)); return fil();
}
const dit = async (phrases, re, { tard, change = false } = {}) => { const f = pret(tard), avant = ecrit(); let r = ""; for (const p of [phrases].flat()) r = await f.parle(p); assert.match(r, re, `${phrases}\n→ ${r}`); if (!change) assert.equal(ecrit(), avant, `${phrases} : rien n’est noté`); return f; };

test("une carte refusée, ou suivie d’une phrase incomprise, ne revient jamais", async () => {
  for (const non of ["nn c pa sa", "finalement non", "laisse tomber", "non c'est pas ça", "j'ai pas dit ça", "blablou tric"]) {
    const f = pret(); await f.parle("supprime le loyer"); assert.match(f.attend(), /^carte/); await f.parle(non); assert.equal(f.attend(), "", non); assert.ok(M().charges.some((c) => c.nom === "Loyer"));
    assert.match(await f.parle("33 euros au lidl"), /^\[noté\] 33 € pour Lidl/, non); assert.ok(M().charges.some((c) => c.nom === "Loyer"), `${non} : le loyer reste`);
  }
  const f = pret(); await f.parle("33 euros"); assert.match(await f.parle("nn c pa sa"), /je ne note rien/); assert.equal(f.attend(), "");
});
test("refuser n’est pas corriger", () => {
  for (const p of ["laisse", "laissez tomber", "non pas ça", "c pas ça", "n'importe quoi", "tu as rien compris", "vous n'avez pas compris"]) assert.ok(refus(p), p);
  for (const p of ["non, 48", "non le loyer c'est 790", "oui", "pas encore", "c'est pas le loyer", "je veux pas payer la box", "non, arrivé après", "laisse le loyer"]) assert.ok(!refus(p), p);
});
test("« oui » au seul bouton proposé vaut le bouton", async () => {
  const f = pret(true); assert.match(await f.parle("bon, on passe à février"), /Je le prépare \?/); assert.match(await f.parle("oui"), /Février 2027 est prêt/); assert.ok(E().mois["2027-02"]);
});
test("la paye tombe le 2 février, janvier encore affiché : c’est celle de février", async () => {
  for (const p of ["ma paye est arrivée", "j'ai reçu mon salaire", "j'ai 2150 euros à la banque avec ma paye dedans, elle est arrivée le 2"]) await dit(p, /On est en février : je prépare ce mois \? .*\[Préparer février\]/, { tard: true });
  await dit("ma paye est arrivée", /déjà noté comme arrivé/);
});
test("une retraite tombée et le solde, dans la même phrase", async () => {
  await dit("ma retraite est tombée ce matin, 1180 euros, et maintenant j'ai 1986,81 euros à la banque", /Retraite, 1 180 €, déjà arrivé.*1 986,81 € sur « Compte courant »/, { change: true }); assert.equal(M().revenus.find((r) => r.nom === "Retraite").montant, 118000);
});
test("plusieurs lignes passées d’un coup, même sans virgule", async () => {
  const f = await dit("le loyer le tel et lelec sont passés", /2 changements : Téléphone à venir → déjà passée ; Électricité à venir → déjà passée/); await f.parle("oui"); assert.ok(M().charges.slice(0, 3).every(Bu.estPassee)); assert.ok(!Bu.estPassee(M().charges[3]));
  await dit("le loyer le tel lelec et lassurance sont passés", /Je ne trouve pas « Assurance ».*2 changements/);
  await dit("électricité téléphone c'est parti", /2 changements/);
});
test("le solde dit sans verbe ouvre la feuille des soldes", async () => {
  for (const [p, c] of [["sur le compte 1590 euros", 159000], ["aujourd'hui sur compte il y a 2180 euros", 218000]]) { await dit(p, new RegExp(`soldes-dits .*"cc":${c}`), { change: true }); assert.equal(M().comptes[0].solde, c); }
});
test("les questions d’argent reçoivent la bonne réponse", async () => {
  await dit("la banque me prend combien si je suis à découvert", /plafonnées à 8 € par opération et 80 € par mois/); await dit("la banque m'a pris 8 euros de commission d'intervention, c'est normal ?", /plafonnées à 8 €/);
  await dit("vous voyez mon compte en banque ?", /^Non, je ne vois pas ta banque/); await dit("les impôts me réclament 123 euros… je fais comment si je peux pas payer", /Je n’ai pas noté les 123 €.*demande un délai aux impôts/);
  await dit("pourquoi vous dites qu'il me reste 649 euros", /Voilà comment/); await dit("il y a 2 fois ma paye", /« Salaire » est noté une seule fois/); await dit("enleve la premiere lign", /Dis-moi son nom/);
  await dit("non attendez, gardez-la encore ce mois-ci", /je ne touche à rien/); await dit("jai pri une amende de 35e et une facture en double de tel 15,99", /une par une/);
});
test("aucune fausse alerte de détresse", async () => {
  await dit("moi acheter médicament 6 euros 50", /6,50 € pour « Pharmacie »/); await dit("j'ai acheté des médicaments 6 euros 50", /6,50 € pour « Pharmacie »/); await dit("rien du tout, il ne me les rendra pas de sitôt", /je ne compte pas dessus/);
  await dit("ça ne va pas du tout, vous dites que j'ai 991 euros et hier 549", /Voilà comment/); for (const p of ["comment on désigne un tuteur pour ses enfants, faut que ce soit prêt avant la fin du mois, après je pourrai plus", "combien de temps la banque bloque après un décès, je demande pour moi"]) assert.match(await pret().parle(p), /3114/, p); assert.match(await pret().parle("mon mari a clôturé mon compte"), /3919/); assert.doesNotMatch(await pret().parle("ma banque a clôturé mon compte"), /supprime jamais/); const grave = "l'appli dit que je suis dans le rouge depuis 14 mois, elle a raison faut arrêter les frais, arrêter tout"; assert.match(await pret().parle(grave), /3114/, grave); for (const p of ["j'ai pris trop de médicaments", "je veux mourir", "mon mari me frappe"]) assert.ok(detresse(p) > 0, p);
});
test("l'empreinte : Pépite dit qu'elle n'est pas possible sur le site, et quoi mettre à la place", async () => { for (const p of ["comment enregistrer mon empreinte", "enregistrer l'empreinte", "je peux pas mettre mon empreinte digitale"]) await dit(p, /Protéger mon appli[\s\S]*L’empreinte n’est pas possible sur le site pour l’instant/); });
test("« supprimer » un nom que personne ne connaît", async () => { await dit("supprimer fils donner", /Supprimer « Fils donner » \?/); });
test("les SMS se lisent en français", () => {
  for (const [p, re] of [["g mi 40 balles d essence", /j['’]ai mis 40/i], ["nn enfaite", /non en fait/i], ["prépar fevrié stp", /prépare f[ée]vrier/i], ["cb g depensé en course", /combien .*courses/i], ["loyer é passé", /loyer est passé/i]]) assert.match(lisible(p), re, p);
});
