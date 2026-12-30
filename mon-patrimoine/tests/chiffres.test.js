// Les questions sur ses propres chiffres, posées à sa façon : la réponse vient de ce qui est noté, ou Pépite dit qu'elle ne l'a pas. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, CLE, propres } from "./pepite-aide.js";
import { demanderPlan, oublier } from "../app/js/services/cerveau.js";
import { ACTIONS } from "../app/js/pepite/actions.js";
import { pistes, enQuoi } from "../app/js/pepite/chiffres.js";
import { moisNom } from "../app/js/etat.js";

const [an, mm] = CLE.split("-").map(Number), AVANT = mm === 1 ? `${an - 1}-12` : `${an}-${String(mm - 1).padStart(2, "0")}`, passe = moisNom(AVANT);
/** Deux mois notés : le mois en cours, avec deux kebabs et un plein, et le précédent, fini. */
function vecu() {
  monde("riche"); const m = M(), avant = structuredClone(m); m.depenses[1].ops = [{ id: "o2", montant: 1800, note: "Kebab", date: `${CLE}-01` }, { id: "o3", montant: 1250, note: "Kebab", date: `${CLE}-01` }]; m.depenses[2].ops = [{ id: "o4", montant: 5500, note: "", date: `${CLE}-01` }];
  avant.cle = AVANT; avant.depenses[0].ops = [{ id: "p1", montant: 31000, note: "", date: `${AVANT}-10` }]; avant.depenses[1].ops = [{ id: "p2", montant: 9000, note: "Pizza", date: `${AVANT}-12` }]; avant.depenses[2].ops = []; avant.depenses[3].ops = []; avant.charges.forEach((c) => { c.etat = "passee"; }); E().mois[AVANT] = avant;
}
/** Tout ce qu'elle dit : sa réponse écrite, ou la phrase de la lecture. */
async function dit(phrase) { vecu(); oublier(); const p = await demanderPlan(phrase, { page: "chat" }); return propres([p.reponse?.texte, ...p.actions.map((a) => ACTIONS[a.nom].preparer(a.args, E()).phrase)].filter(Boolean).join(" ")); }

test("combien dans un poste, une note ou une charge", async () => {
  for (const [q, r] of [["combien en kebab ce mois ci", "« Kebab », ce mois-ci : 30,50 €, en 2 fois."], ["cmb jai mis dans l'essence", "« Essence » : 55 € ce mois-ci, sur 120 € prévus."], ["j'ai mis combien en pizza", "« Pizza » : 0 € ce mois-ci. 90 € en tout"], ["combien en pizza le mois dernier", `« Pizza », en ${passe} : 90 €.`], ["combien pour le loyer", "« Loyer » : 600 €"], ["on dépense combien en courses par mois", "« Courses » : 310 € par mois en moyenne, sur 1 mois terminé."], ["combien de fois j'ai mangé un kebab ce mois ci", "« Kebab », ce mois-ci : 2 fois, pour 30,50 € en tout."], ["j'ai fait combien de fois restaurant", "« Restaurant », ce mois-ci : 2 fois"]]) assert.ok((await dit(q)).includes(r), `${q} → ${await dit(q)}`);
});
test("ce qui n'est pas noté se dit, sans montant", async () => {
  for (const q of ["combien en chaussures", "on a claqué combien en vêtements", "j'ai dépensé combien en alcool", "on a mis combien chez Lidl"]) { const r = await dit(q); assert.match(r, /^Je ne trouve rien au nom de « /, `${q} → ${r}`); assert.doesNotMatch(r, /\d/, q); }
  const vieux = await dit("combien j'ai dépensé en 2019"); assert.match(vieux, /Je ne peux pas te le dire : ton premier mois ici est/); assert.doesNotMatch(vieux, /€/);
});
test("le mois dernier, la plus grosse dépense, où part l'argent, le meilleur placement", async () => {
  const total = await dit("j'ai dépensé combien le mois dernier"); assert.match(total, /1 105 € sortis\. 400 € de dépenses notées et 705 € de charges\./);
  assert.match(await dit("mon plus gros achat du mois"), /Essence, 55 €/); assert.match(await dit("où part mon argent ?"), /ce qui est prévu :\n1\. Loyer : 600 €, soit 44 %\n2\. Courses/); assert.match(await dit("quel est mon meilleur placement ?"), /ETF Monde, \+25 % \(\+1 000 €\)/);
});
test("une question générale ou un placement ne deviennent pas une dépense", async () => {
  vecu(); for (const q of ["combien pour un mariage", "combien pour vivre seul à Paris", "combien en bourse", "combien de temps pour un virement", "combien j'ai mis dans mon PEA", "combien en ETF", "combien en France gagnent plus de 5000 euros", "combien en impôts si je gagne 30000", "combien en Bitcoin"]) assert.equal(enQuoi(q, E()), null, q);
  assert.match(await dit("combien j'ai mis dans mon PEA"), /ETF Monde : 5 000 €/); assert.match(await dit("combien en livret A"), /Livret A : 3 000 €/);
});
test("quand elle hésite, ses idées tiennent dans le parcours de la personne", () => {
  const TOUT = ["reste", "patrimoine", "epargne-mois", "gain", "depense-total", "achat"]; monde("riche"); assert.equal(pistes("euh", TOUT, E()).length, 2);
  monde("simple", "budget"); const P = pistes("euh", ["patrimoine", "gain", "epargne-mois", "reste", "achat"], E()); assert.equal(P.length, 2); for (const p of P) assert.doesNotMatch(`${p.dit} ${p.essai}`, /épargn|placement|patrimoine|de côté/i);
});
test("ce qu'elle propose de demander, elle sait y répondre", async () => {
  const TOUS = ["reste", "decouvert", "par-jour", "soldes", "a-venir", "depense-total", "ou-part", "compare", "revenus", "achat", "sans-revenu", "tenir", "epargne-tout", "epargne-mois", "epargne-rythme", "abonnements", "dette", "endettement", "patrimoine", "gain", "meilleur-pire", "rapporte", "frais", "manque", "bilan"];
  for (const id of TOUS) { vecu(); const [p] = pistes("euh", [id], E()); if (!p) continue; oublier(); const r = await demanderPlan(p.essai, { page: "chat" }); assert.ok(r.actions.length || r.question || (r.reponse && !r.reponse.hors && !/pas sûre d’avoir|pas compris|ne sais pas répondre/.test(r.reponse.texte)), `${id} : « ${p.essai} » → ${r.reponse?.texte}`); }
});
test("« c'est quoi ce 12,50 du 1 » : elle retrouve la dépense, ou ne prétend rien", async () => {
  const K = await dit("c'est quoi ce 12,50 du 1"); assert.ok(K.includes("Kebab") && K.includes("Restaurant"), K); const P = await dit("c'est quoi ce 90 € du 12"); assert.ok(P.includes("Pizza"), P);
  for (const q of ["c'est quoi le 114", "la prime de 100 euros", "les 5000 euros exonérés"]) assert.doesNotMatch(await dit(q), /rien (?:de |n’est )noté|Kebab|Pizza/, q);
});
test("un nom suivi d'une période : le nom s'arrête où la période commence", async () => {
  const u = await dit("total kebab depuis la rentrée"); assert.ok(u.includes("Kebab"), u); assert.doesNotMatch(u, /« [^»]*(?:depuis|rentrée)[^»]*»/);
});
