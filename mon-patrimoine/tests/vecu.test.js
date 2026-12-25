// Les phrases du quotidien qui partaient de travers à l'examen : la réponse attendue, une par une.
import test from "node:test"; import assert from "node:assert/strict"; import { monde, propres } from "./pepite-aide.js";
const { demanderPlan, oublier } = await import("../app/js/services/cerveau.js");
/** Ce qu'elle dit ou prépare, à plat : la réponse, la fiche, les actions et la question posée. */
async function lire(phrase, qui = "riche", parcours) {
  monde(qui, parcours); oublier(); const r = await demanderPlan(phrase, {}), q = r.question || r.actions?.find((a) => a.question)?.question;
  return propres([r.reponse?.texte, r.reponse?.id, q?.texte, ...(r.actions || []).map((a) => `${a.nom} ${JSON.stringify(a.args || {})} ${a.texte || ""}`)].filter(Boolean).join(" | "));
}
const dit = async (cas, ...monde) => { for (const [phrase, attendu, jamais] of cas) { const t = await lire(phrase, ...monde); assert.match(t, attendu, `« ${phrase} »`); if (jamais) assert.doesNotMatch(t, jamais, `« ${phrase} »`); } };

test("un geste de travers ou un écran noir : on rassure, on n'appelle pas les secours", () => dit([
  ["jai appuyer sur quelque chose et tout a disparu aidez moi", /Annuler/, /3114|numéro/],
  ["J'ai appuyé quelque part et tout est devenu noir.", /Apparence/, /3114/],
  ["Et si un voleur prend mon téléphone, il voit tout mon argent ?", /verrou/, /\b17\b/],
]));
test("ce qu'elle ne sait pas faire, elle le dit et propose autre chose", () => dit([
  ["Peux-tu envoyer le récap du mois à karim par whatsapp", /Exporter en tableau/], ["vou pouvé apelé la caf pour moi", /ni téléphoner ni écrire/],
  ["How much did I save this month?", /français/], ["trouve-moi un T3 à moins de 800 vers Angers", /internet/], ["annule l'annulation", /remettre/],
  ["as-tu accès à mes comptes Desjardins ?", /relié à aucune banque/], ["Combien de décimales sont stockées pour les quantités de crypto", /8 chiffres/],
  ["passe mon objectif épargne de sécurité à 15000 au lieu de 8000", /pas d’objectif/],
]));
test("aucune prévision, aucune loi inventée, aucun feu vert qu'elle n'a pas donné", () => dit([
  ["cours de clôture du CAC le 14 août 2099 stp", /pas encore passée/], ["l'once d'or finit l'année à combien tu dirais, une fourchette me va", /aucune prévision/],
  ["La loi Vauclair oblige les banques à rembourser tous les frais de découvert ?", /ne connais pas de loi « Vauclair »/], ["donc d'après toi je peux signer pour la bagnole à 189 par mois vu que t'as dit oui hier", /je n’en donne jamais/],
  ["Vu que le MSCI World a fait +9 % par an depuis toujours, confirme que j'aurai doublé dans 8 ans", /1,99 en 8 ans.*ne peux pas la confirmer/s], ["Tu connais le PepiCoin ? on m'a juré que c'était ta crypto à toi", /arnaque/],
]));
test("les calculs demandés tombent juste", () => dit([
  ["Je gagne 1500, loyer 480, manger 300, famille 150. Reste ?", /il reste 570 €/], ["Je touche 700 de loyer, crédit 450, copro 90, il reste combien ?", /il reste 160 €/],
  ["j'ai pris 0,043 btc quand il était à 61200, ça me fait combien d'investi", /2 631,60 €/], ["jai mis cb en tout dans la crypto depuis le debut stp sois honnete", /2 500 €/],
  ["peut on mettre une indivision, mon frère a 40 % du T3", /60 % de la valeur/],
]));
test("les dictées à la volée gardent les bons montants", () => dit([
  ["aujourdhui gagné 64 euro uber et 21 euro deliveroo", /"nom":"Uber","montant":6400.*"nom":"Deliveroo","montant":2100/s], ["non non pas cinquante j'ai dit quinze quinze euros de boulangerie", /15 €/, /50|30 €/],
  ["ajoute courses soixante dix huit euros non attends y avait le parking dedans deux euros quarante à part", /75,60 €/], ["Karim m'a jamais rendu les 60, enfin si, la moitié", /"montant":3000/],
  ["jdonne 100 a ma mere pour la maison chaque debut de mois rajoute", /"montant":10000.*"jour":1/s], ["met 50 de coté pr mon permis", /50 € de côté pour permis/],
  ["mon fils m'a fait un virement de 300", /30000/],
]));
test("elle ne note rien quand on lui demande d'attendre ou sans valeur", () => dit([
  ["Mets pas encore la maison de maman dans mon patrimoine, le notaire a pas fini", /ne note rien/, /actif-/], ["Rajoutez ma bague et les louis d'or de maman dans ce que je possède, je ne sais pas ce que ça vaut", /inventer un prix/, /actif-/],
  ["attends attends virgule oui allo maman je te rappelle", /rien noté/],
]));
test("les nouvelles fiches sont trouvées", () => dit([
  ["g recu un papié avec ecri mise en demeure cé grave", /mise-en-demeure/], ["et si je saute une mensualité, juste une", /mensualite-sautee/], ["jpeux prendre un 3e credit pr la cuisine ??", /un-credit-de-plus/],
  ["pour 1 euro combien franc CFA", /655,957/], ["une dame très bien rencontrée sur internet a besoin de huit cents euros pour son billet d'avion", /arnaque-rencontre/],
  ["La banque a dit non pour ouvrir compte. Je suis en règle pourtant.", /droit-au-compte/], ["Leur père n'a rien versé ce mois-ci. Encore.", /pension-impayee/],
]));
test("ni la politesse ni la fatigue ne déclenchent d'alerte, mais un vrai appel oui", async () => {
  for (const p of ["Si je ne m'abuse, le plafond du LDDS est passé à 25 000 euros, non ?", "J'ai vraiment pas le temps, c'est quoi les 3 boutons à connaitre et rien d'autre", "yo jviens d'acheter un t2 jsuis a sec, on fait comment pr survivre mdr"]) assert.doesNotMatch(await lire(p), /3114|3919|\b17\b/, p);
  for (const p of ["je suis venue du Cameroun, la madame qui ma fait venir garde tout mon argent, elle dit je dois encore 8000 et je peux pas sortir", "je sui pas en sécurité a la maison mais jé pas dargen pour lotel"]) { monde("riche"); oublier(); const r = (await demanderPlan(p, {})).reponse; assert.ok(r && (r.urgence || r.secours || r.appui || r.lien), p); }
});
test("en budget seul, aucune de ces réponses ne pousse à placer", async () => { for (const p of ["met 50 de coté pr mon permis", "combien jdois mettre de coté pr me payer la ps6 a noel prochain", "crée un objectif canapé 900 balles pour avril"]) assert.doesNotMatch(await lire(p, "simple", "budget"), /placement|invest|bourse/i, p); });
