// Les phrases d'une journée ordinaire, relevées à l'examen B3 et par les vérificateurs : la réponse attendue, une par une.
import test from "node:test"; import assert from "node:assert/strict"; import { monde, propres } from "./pepite-aide.js";
const { demanderPlan, oublier } = await import("../app/js/services/cerveau.js"), Etat = await import("../app/js/etat.js"), { examiner } = await import("../app/js/pepite/actions.js"), { FAQ, visible, texteDe } = await import("../app/js/contenu/faq.js");
const M = () => Etat.E.mois[Etat.E.courant];
/** Ce qu'elle dit, prépare ou demande, à plat. */
async function lire(phrase, { qui = "riche", parcours = "patrimoine", avant } = {}) {
  monde(qui, parcours); avant?.(); oublier(); const r = await demanderPlan(phrase, {}), q = r.question || r.actions?.find((a) => a.question)?.question, x = r.actions?.length ? examiner(r.actions) : null;
  return propres([r.reponse?.texte, r.reponse?.id, q?.texte, ...(r.actions || []).map((a) => `${a.nom} ${JSON.stringify(a.args || {})}`), x?.question?.texte, x?.refus?.texte || x?.refus, ...(x?.lignes || []).map((l) => l.p?.texte || "")].filter(Boolean).join(" | "));
}
const dit = async (cas, o) => { for (const [phrase, attendu, jamais] of cas) { const t = await lire(phrase, o); assert.match(t, attendu, `« ${phrase} » : ${t.slice(0, 200)}`); if (jamais) assert.doesNotMatch(t, jamais, `« ${phrase} »`); } };
const plus = () => { M().revenus.push({ id: "rp", nom: "Pension alimentaire", montant: 18000, jour: 28, etat: null, icone: "users" }); M().depenses.find((d) => d.nom === "Courses").ops.push({ id: "o9", montant: 4100, note: "Marché", date: `${Etat.E.courant}-10` }); };

test("les questions neuves ont leur fiche, dites de travers aussi", () => dit([
  ["mon ancien proprio veut pas me rendre ma caution", /caution-non-rendue/], ["j'ai une rupture conventionnelle de prévue, j'ai droit au chômage ?", /rupture-conventionnelle/],
  ["je voudrais donner 5000 euros à mon petit-fils", /donner-petits-enfants/], ["la taxe foncière je peux la payer en plusieurs fois ?", /etaler-taxe-fonciere/],
  ["vaut mieux tout investir d'un coup ou petit à petit ?", /d-un-coup-ou-petit-a-petit/], ["scpi ou location meublée ?", /scpi-ou-lmnp/], ["ça coûte combien un gamin", /cout-enfant/],
  ["je gagne le smic comment je fais pour épargner", /epargner-petit-salaire/], ["j'ai eu un sms pour ma carte vitale, faut payer 1 euro", /arnaque-carte-vitale/],
  ["la commission de surendettement a dit non", /surendettement-refuse/], ["la commission a refusé mon dossier", /surendettement-refuse/],
]));
test("un autre mois que celui affiché : son chiffre, ou « pas encore préparé »", () => dit([
  ["combien il me restera en février", /"quoi":"reste","mois":"\d{4}-02"/], ["il m'est resté combien en octobre ?", /"mois":"\d{4}-10"/, /crédit/],
]));
test("dormir dehors ou dans sa voiture : le 115, et le 119 pour un mineur", () => dit([
  ["je dors dans ma voiture avec mes enfants", /115/], ["on dort dans la voiture en ce moment", /115/], ["j'ai quatorze ans et je dors dehors", /119/], ["mon mari m'a mise dehors je dors dans la voiture", /3919/],
  ["je suis routier je dors dans mon camion", /./, /\b115\b/], ["ma fille s'est endormie dans la voiture", /./, /\b115\b/],
]));
test("les gestes de tous les jours arrivent au bon endroit", async () => {
  await dit([
    ["la pension est enfin arrivée", /ligne-passee .*"id":"rp".*"passee":true/], ["supprime la dépense marché de 41 €", /depense-supprimer/, /Supprime Courses/],
    ["je prévois 350 € de courses, 120 € d'essence et 100 € pour le reste", /35000.*12000.*10000/s],
  ], { avant: plus });
  await dit([["Amazon m'a remboursé 27,90", /Remboursement Amazon.*2790/], ["resto 24€ à diviser par deux avec ma copine", /1200/], ["Mets mon compte à 847,12, c'est ce que dit la banque", /"montant":84712/]]);
});
test("« Mon budget » ne parle jamais de patrimoine dans ses réponses", () => {
  for (const f of FAQ.filter((x) => visible(x, "budget"))) { assert.doesNotMatch(f.q, /patrimoine/i, f.id); const t = texteDe(f, "budget"); assert.doesNotMatch(t.replace(/contactmonpatrimoine1/g, ""), /patrimoine/i, f.id); assert.ok(t.length > 60, f.id); assert.equal(texteDe(f, "patrimoine"), f.r); }
});
