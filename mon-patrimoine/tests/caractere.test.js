// Le caractère de Pépite : un avis, des chiffres vrais, jamais un ordre d'achat, et la sécurité avant tout. Attendus écrits à la main.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, propres } from "./pepite-aide.js";
const { demanderPlan } = await import("../app/js/services/cerveau.js"), { RISQUE } = await import("../app/js/contenu/risque.js");
const dit = async (t) => (await demanderPlan(t, { page: "chat" })).reponse || {}, texte = async (t) => propres((await dit(t)).texte);

test("elle contredit quand on veut tout miser, avec les chiffres de la personne", async () => {
  monde("riche");
  for (const t of ["je veux mettre toutes mes économies sur le bitcoin", "j'ai envie de tout mettre en crypto", "je vide mon livret A pour acheter du bitcoin"]) { const r = await dit(t); assert.match(r.texte, /pas d’accord avec toi/, t); assert.match(propres(r.texte), /Sur 3 000 €, une baisse de moitié, c’est 1 500 € en moins/, t); assert.equal(r.risque, true, t); }
  assert.match(await texte("j'investis mon matelas de sécurité en bourse, bonne idée ?"), /pas d’accord/); assert.match(await texte("je vais faire un crédit pour investir en bourse"), /je te freine/);
  assert.match(await texte("un ami m'a dit que cette crypto va faire x10"), /Je me méfie/); assert.match(await texte("je veux acheter une rolex à crédit"), /payer comptant/);
});
test("elle ne dit jamais d'acheter, de vendre ou de garder, et rappelle qui décide", async () => {
  monde("riche"); const L = ["la bourse a baissé, je vends tout ?", "c'est le bon moment pour acheter des actions ?", "tu en penses quoi de mon portefeuille ?", "où investir 10000 euros ?", "es-tu responsable si je perds de l'argent ?"];
  for (const t of L) { const r = await dit(t); assert.equal(r.risque, true, t); assert.doesNotMatch(r.texte, /\b(achète|vends|garde) (tes|ton|ta|du|des|le|la)\b(?! quoi)/i, t); }
  assert.match(await texte("la bourse a baissé, je vends tout ?"), /Je ne peux pas te dire de vendre ou de garder/); assert.match(RISQUE, /fondateur.*équipe/);
});
test("« où investir ? » : ni répartition, ni placement, ni montant à mettre quelque part, la personne choisit", async () => {
  monde("riche"); for (const q of ["où investir 10000 euros ?", "j’ai 10 000 €, j’en fais quoi ?", "je place 500 euros où ?"]) {
    const r = await dit(q), t = r.texte.replace(/[\u00a0\u202f]/g, " "); assert.match(t, /ce choix est le tien|ordre/i, q); assert.doesNotMatch(t, /^- .* : [\d ]+ €$/m, q); assert.doesNotMatch(t, /répartition type|ton profil|recommande/i, q); if (r.action) assert.notEqual(r.action[0], "vers-profil", q);
  }
});
test("« contredis-moi » s'appuie sur du vrai, ou le dit quand il n'y a rien", async () => {
  monde("riche"); assert.match(await texte("contredis-moi"), /Beaucoup de crypto/); monde("vide", "epargne"); assert.match(await texte("contredis-moi"), /rien à me mettre sous la dent/);
  const x = monde("simple", "epargne"); assert.match(await texte("contredis-moi"), /rien à te reprocher/); x.mois[x.courant].comptes[0].solde = 0; assert.match(await texte("contredis-moi"), /Ton mois finit dans le rouge/);
});
test("la sécurité, le parcours budget et les phrases d'action passent avant son avis", async () => {
  monde("riche"); assert.ok((await dit("j'ai tout perdu en bourse, je veux mourir")).urgence); assert.ok((await dit("j'ai peur de mon mari quand on parle d'argent")).secours); assert.ok(!(await dit("j'ai peur, je n'en peux plus de l'argent")).ton);
  for (const [t, nom] of [["mets mon livret A à 5000 euros", "actif-mettre"], ["ajoute mon crédit conso 120 euros", "ligne-mettre"], ["combien vaut mon patrimoine ?", "lire"]]) assert.equal((await demanderPlan(t, {})).actions[0]?.nom, nom, t);
  monde("simple", "budget"); const r = await dit("je veux mettre toutes mes économies sur le bitcoin"); assert.ok(!r.risque); assert.match(await texte("je stresse pour mes factures"), /il te reste 325 €/);
});
