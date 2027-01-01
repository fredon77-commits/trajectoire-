// « Mes impôts » : le calcul de l'année, les cases, la page dans les trois parcours, et ce qui ne doit jamais sortir du site.
import test, { after } from "node:test"; import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { faire, nav } = await import("../app/js/ui.js"), { PAGES_PLUS } = await import("../app/js/ecrans/pages-plus.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { plus } = await import("../app/js/ecrans/plus.js");
const { anneesVues, etatAnnee, anneeImpot, casesDe, noterPlus, creditsDe } = await import("../app/js/calculs/declaration.js"), { foyers, noterProfil, profilDe, effacerProfil, SECOND } = await import("../app/js/calculs/profil.js"), { noterRevenu, revenusDe } = await import("../app/js/calculs/revenus-impot.js");
const { CALENDRIER, OUBLIS } = await import("../app/js/contenu/impots.js"), { enTexte } = await import("../app/js/ecrans/impots.js"), { auj } = await import("../app/js/etat.js");
const nu = (x) => x.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), J = "2026-12-28", e = (x) => x * 100;
const page = () => { nav.page = "impots"; nav.p = {}; return PAGES_PLUS.impots.vue(); }, vue = (v) => { faire("im-vue", { o: v }); return nu(page()); }, foyer = () => foyers(E())[0], annee = (a = 2026) => anneeImpot(E(), foyer(), a, { jour: J }), cases = (a = 2026) => casesDe(E(), foyer(), a, annee(a)), feuille = () => nu(nav.feuilles.at(-1).vue());
const debut = async (m, p) => { await monde(m, p); E().fiscal = {}; E().vus = {}; nav.feuilles = []; nav.pile = []; faire("im-an", { v: "2026" }); faire("im-vue", { o: "impot" }); faire("im-reprendre"); };
after(() => { nav.feuilles = []; nav.pile = []; });

test("trois années, et la bonne étape selon le jour", () => {
  assert.deepEqual(anneesVues("2027-01-05"), [2026, 2027, 2028]);
  assert.deepEqual([etatAnnee(2025, J), etatAnnee(2026, J), etatAnnee(2026, "2027-05-02"), etatAnnee(2026, "2027-06-11"), etatAnnee(2027, "2027-05-02")], ["faite", "avant", "ouverte", "faite", "avant"]);
  for (const [a, L] of Object.entries(CALENDRIER)) { assert.deepEqual(L.map((x) => x[0]), L.map((x) => x[0]).sort(), a); assert.ok(L.every((x) => x.length === 5 && x[0].startsWith(a))); }
  assert.ok(CALENDRIER[2027].filter((x) => x[2].startsWith("Fin en ligne")).every((x) => !x[4]), "une date pas encore annoncée n’est jamais dite sûre");
});
test("sans rien savoir : aucun chiffre inventé, une seule question à la fois, « Plus tard » suffit", async () => {
  await debut("vide", "patrimoine"); M().revenus = []; assert.equal(annee().calcul, null); let t = nu(page());
  assert.match(t, /À compléter/); assert.doesNotMatch(t, /Tranche estimée/); assert.match(t, /Ta situation, pour compter tes parts \?/); assert.equal(page().split("fi-q").length, 2);
  let n = 0; while (/data-a="im-passer" data-v="([^"]+)"/.test(page()) && n++ < 12) faire("im-passer", { v: /data-a="im-passer" data-v="([^"]+)"/.exec(page())[1] }); assert.match(nu(page()), /réponses? à compléter/); faire("im-reprendre"); assert.match(nu(page()), /Ta situation/);
});
test("les paies des mois suffisent pour une première idée, toujours dite « à peu près »", async () => {
  await debut("simple", "budget"); const r = revenusDe(E(), foyer(), 2026); assert.equal(r.gens[0].source, "mois"); assert.equal(r.sur, false); faire("im-situation", { o: "celibataire" }); faire("im-enfants", { o: "0" });
  const t = nu(page()); assert.match(t, /Net imposable 2026, à peu près/); assert.match(t, /par mois sur ton compte, d’après .* plus l’impôt déjà retiré et la CSG/); assert.ok(cases().every((c) => c.c !== "1AJ" || c.etat === "environ")); assert.match(vue("cases"), /1AJ Salaires formulaire 2042 ≈/);
});
test("un couple pacsé avec un enfant : parts, tranche, reste à payer et cases des deux", async () => {
  await debut("simple", "patrimoine"); E().personnes = E().personnes.slice(0, 1); faire("im-situation", { o: "pacse" }); faire("im-enfants", { o: "1" }); const p = E().personnes[0].id; assert.deepEqual(foyer().gens, [p, SECOND]);
  noterRevenu(E(), { annee: 2026, qui: p, salaires: e(32000), retenu: e(1200) }); noterRevenu(E(), { annee: 2026, qui: SECOND, salaires: e(18000) }); const Y = annee(); assert.equal(Y.calcul.foyer.parts, 2.5); assert.equal(Y.tranche, 11); assert.equal(Y.reste, Y.total - e(1200));
  assert.deepEqual(cases().filter((c) => /^1[AB]J$/.test(c.c)).map((c) => [c.c, c.montant, c.etat]), [["1AJ", e(32000), "note"], ["1BJ", e(18000), "note"]]); const t = nu(page()); assert.match(t, /Déjà retiré de vos paies 1 200 €/); assert.match(t, /Te serait rendu|Reste à payer/); assert.match(t, /avec 2,5 parts/);
});
test("le compte commun n’est pas une personne, et ce qui est à deux n’est compté qu’une fois", async () => {
  await debut("couple", "patrimoine"); const P = E().personnes, a = P[0].id, b = P[1].id; E().personnes = [...P.filter((p) => !p.commun), { id: "cc", nom: "Commun", commun: true }]; const x = { classe: "action", enveloppe: "cto", quantite: 1, prix: 1000, valeur: 1000, maj: J, ops: [{ id: "o1", t: "revenu", d: "2026-05-04", montant: 5000 }] };
  E().actifs = [{ id: "z", nom: "Exemple", qui: "cc", ...x }]; const F = foyers(E()); assert.deepEqual(F.map((f) => f.id), [a, b]); assert.deepEqual(F.map((f) => anneeImpot(E(), f, 2026, { jour: J }).placements.dividendes), [5000, 0]);
});
test("les crédits : la moitié, dans la limite, et jamais dans le chiffre de l’impôt", async () => {
  assert.equal(creditsDe({ enfants: 1, alternes: 0 }, e(3000), null), e(1500)); assert.equal(creditsDe({ enfants: 1, alternes: 0 }, e(9000), null), e(1750)); assert.equal(creditsDe({ enfants: 0, alternes: 0 }, null, e(50000)), e(6000));
  await debut("simple", "budget"); noterProfil(E(), { situation: "marie", enfants: 1 }); const q = foyer().gens[0]; noterRevenu(E(), { annee: 2026, qui: q, salaires: e(60000) }); assert.equal(annee().calcul, null, "un seul des deux revenus : pas de faux impôt"); assert.match(nu(page()), /À compléter Il manque le revenu de l’autre personne/); noterRevenu(E(), { annee: 2026, qui: foyer().gens[1], salaires: 0 }); const avant = annee().total; faire("im-plus"); faire("im-p-garde", {}, { value: "3000", closest: () => ({ classList: { toggle() {} } }) }); globalThis.document.querySelector ??= () => null; faire("im-plus-ok", {}, {});
  const Y = annee(); assert.equal(Y.credits, e(1500)); assert.equal(Y.total, avant); assert.ok(cases().some((c) => c.c === "7GA" && c.montant === e(3000))); assert.match(nu(page()), /Crédits d’impôt 1 500 €/);
});
test("les cases : vérifier une à une, l’avancée se garde par année, et la feuille se copie en texte", async () => {
  await debut("riche", "patrimoine"); noterProfil(E(), { situation: "celibataire", enfants: 0 }); noterRevenu(E(), { annee: 2026, qui: foyer().gens[0], salaires: e(30000) }); E().fiscal.etranger = true; const L = cases(); assert.ok(L.some((c) => c.c === "8UU"));
  let t = vue("cases"); assert.match(t, new RegExp(`0 sur ${L.length} vérifiées`)); assert.match(t, /Cases de la déclaration 2026\. Elles peuvent changer au printemps\./); faire("im-case", { v: "1AJ" }); assert.match(nu(page()), /D’après ce que tu as noté\. Compare avec le cumul « net imposable »/); faire("im-verif", { v: "1AJ" }); assert.match(nu(page()), new RegExp(`1 sur ${L.length} vérifiées`)); assert.deepEqual(E().vus.casesVues, { 2026: ["1AJ"] });
  const x = enTexte(annee(), L); assert.match(x, /^Revenus de 2026, à déclarer en 2027/); assert.match(x, /1AJ {2}Salaires : 30 000 €/); assert.match(x, /C’est une estimation/); assert.doesNotMatch(x, /[\u00a0\u202f—]|undefined|null|NaN/);
});
test("ce que la banque a calculé se recopie : jamais un montant du site en 2CK, 2BH, 2CG", async () => {
  await debut("riche", "patrimoine"); E().actifs[1].ops = [...(E().actifs[1].ops || []), { id: "d1", t: "revenu", d: "2026-06-01", montant: 12000 }]; for (const c of cases().filter((y) => ["2CK", "2BH", "2CG"].includes(y.c))) { assert.equal(c.montant, null); assert.equal(c.etat, "copier"); }
});
test("les dates et les oublis : ce qui est probable est dit, une case à cocher se retient", async () => {
  await debut("riche", "patrimoine"); let t = vue("dates"); assert.match(t, /Les dates de 2027/); assert.match(t, /Vers le 20 mai, probable/); assert.match(t, /Probable, à confirmer/); assert.match(t, /Les oublis fréquents 0 sur/); faire("im-oubli", { v: "relire" }); assert.match(nu(page()), /oublis fréquents 1 sur/);
  faire("im-an", { v: "2025" }); t = nu(page()); assert.match(t, /Les dates de 2026/); assert.doesNotMatch(t, /probable/i); faire("im-an", { v: "2027" }); assert.match(nu(page()), /Les dates seront annoncées au printemps/); assert.equal(new Set(OUBLIS.map((o) => o.id)).size, OUBLIS.length);
});
test("la page existe dans les trois parcours, sans parler de placements à qui gère son budget", async () => {
  for (const p of ["budget", "epargne", "patrimoine"]) { await debut("simple", p); assert.match(nu(plus()), /Mes impôts Ta tranche, tes cases, les dates/); for (const v of ["impot", "cases", "dates"]) { faire("im-tous"); const t = vue(v); assert.match(t, /C’est une estimation, faite avec ce que tu as noté/); if (p === "budget") assert.doesNotMatch(t, /épargne|placement|livret|\bbourse|\bPEA\b|assurance.vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas/i, v); } }
  await debut("riche", "patrimoine"); assert.match(nu(patrimoine()), /Mes impôts À compléter : \d+ questions/); faire("im-situation", { o: "celibataire" }); assert.match(nu(patrimoine()), /Mes impôts Tranche estimée/);
});
test("tout se corrige et tout s’efface, sans toucher aux mois ni au patrimoine", async () => {
  await debut("simple", "patrimoine"); const mois = JSON.stringify(E().mois), biens = JSON.stringify(E().actifs); faire("im-situation", { o: "divorce" }); faire("im-pm", { v: "enfants", o: "1" }); faire("im-pm", { v: "alternes", o: "1" }); faire("im-seul"); const P = profilDe(E()); assert.deepEqual([P.enfants, P.alternes, P.isole], [1, 1, true]); faire("im-pm", { v: "alternes", o: "-1" }); faire("im-pm", { v: "alternes", o: "-1" }); assert.equal(profilDe(E()).alternes, 0);
  faire("im-profil"); assert.match(feuille(), /Elles ne partent vers une IA que si tu l’acceptes, à chaque fois, après avoir vu la liste/); noterRevenu(E(), { annee: 2026, salaires: e(20000) }); effacerProfil(E()); assert.equal(profilDe(E()).situation, null); assert.equal(E().fiscal?.profil, undefined); assert.equal(JSON.stringify(E().mois), mois); assert.equal(JSON.stringify(E().actifs), biens);
});
test("le profil d’impôt ne part jamais vers une IA, et aucun texte ne pousse à un choix", async () => {
  const { message, manques } = await import("../app/js/calculs/demande-ia.js"), { budgetDuMois } = await import("../app/js/services/ia.js"); await debut("riche", "patrimoine"); noterProfil(E(), { situation: "veuf", enfants: 3, naissances: [{ qui: foyer().gens[0], annee: 1951 }] }); noterRevenu(E(), { annee: 2026, salaires: 7654321, retenu: 1234567 }); noterPlus(E(), { annee: 2026, quoi: "garde", montant: 333444 });
  const { readFileSync, readdirSync, statSync } = await import("node:fs"), tous = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? (f === "lib" ? [] : tous(`${d}/${f}`)) : f.endsWith(".js") ? [`${d}/${f}`] : [])), racine = new URL("../app/js", import.meta.url).pathname;
  const permis = /calculs\/(?:profil|op2|avis-impot|revenus-impot|lus-impot|declaration|net|effets|fiscal-crypto)\.js$|contenu\/impots\.js$|ecrans\/(?:impots|declaration|fiscalite|completer|fiscal|bouge)\.js$/; assert.deepEqual(tous(racine).filter((f) => /\bE\.fiscal\b/.test(readFileSync(f, "utf8")) && !permis.test(f)).map((f) => f.slice(racine.length)), [], "un nouveau fichier lit le profil d’impôt : vérifier qu’il ne l’envoie nulle part");
  const dit = JSON.stringify([message(E(), M(), "patrimoine", J), manques(E(), M(), "patrimoine", J), budgetDuMois()]).replace(/[\u00a0\u202f]/g, " "); assert.ok(dit.length > 2000); assert.doesNotMatch(dit, /76 ?543|12 ?345|3 ?334|1951|veuf|net imposable/i);
  for (const v of ["impot", "cases", "dates"]) assert.doesNotMatch(vue(v), /tu devrais|mieux vaut|profite|optimis|garanti|coche la case|reporte ce montant|impôt exact|certifié|\bvous\b|—/i, v); assert.ok(auj());
});
test("se marier en 2026 ne change pas l’impôt de 2025", async () => {
  await debut("vide", "budget"); M().revenus = []; E().personnes = E().personnes.slice(0, 1); const p = E().personnes[0].id; noterRevenu(E(), { annee: 2025, qui: p, salaires: e(30000) }); noterRevenu(E(), { annee: 2026, qui: p, salaires: e(30000) }); noterRevenu(E(), { annee: 2026, qui: SECOND, salaires: e(20000) });
  noterProfil(E(), { situation: "celibataire", enfants: 0 }); faire("im-an", { v: "2025" }); const seul = anneeImpot(E(), foyers(E(), 2025)[0], 2025, { jour: J }).total; assert.ok(seul > 0); faire("im-situation", { o: "marie" }); assert.match(nu(page()), /Mariage : depuis quelle année \? .*2024 ou avant 2025 2026/); faire("im-depuis", { o: "2026" });
  assert.equal(anneeImpot(E(), foyers(E(), 2025)[0], 2025, { jour: J }).total, seul); assert.equal(foyers(E(), 2025)[0].couple, false); assert.equal(foyers(E())[0].couple, true); assert.match(nu(page()), /Impôt estimé sur tes revenus de 2025/); faire("im-an", { v: "2026" }); assert.match(nu(page()), /sur les revenus de 2026/); assert.equal(annee().calcul.foyer.parts, 2); assert.match(nu(page()), /Mariage depuis 2026/);
  faire("im-situation", { o: "pacse" }); assert.equal(profilDe(E()).depuis, null, "une autre situation redemande l’année");
});
test("les paies versées sur le compte joint vont chacune à la bonne personne", async () => {
  await debut("vide", "budget"); const m = M(); E().personnes = [{ id: "a", nom: "Alix" }, { id: "b", nom: "Noa" }, { id: "j", nom: "Commun", commun: true }]; m.comptes = [{ id: "cj", nom: "Compte joint", personne: "j", solde: 0 }]; noterProfil(E(), { situation: "marie", enfants: 0, depuis: 2024 }); const paies = (L) => { m.revenus = L.map(([nom, montant], i) => ({ id: `r${i}`, nom, montant, compte: "cj" })); return revenusDe(E(), foyers(E())[0], 2026).gens; };
  let G = paies([["Salaire Noa", 175000], ["Salaire Alix", 210000]]); assert.deepEqual(G.map((g) => [g.qui, g.paie]), [["a", 210000], ["b", 175000]]); G = paies([["Salaire", 210000], ["Salaire", 175000]]); assert.deepEqual(G.map((g) => g.paie), [210000, 175000]);
  noterRevenu(E(), { annee: 2026, qui: "b", salaires: e(21600) }); G = revenusDe(E(), foyers(E())[0], 2026).gens; assert.equal(G[1].salaires, e(21600)); assert.equal(G[0].paie, 210000, "le salaire de l’autre n’est pas compté deux fois");
  noterRevenu(E(), { annee: 2026, qui: "b", salaires: null }); G = paies([["Salaire", 210000]]); assert.equal(G[1].source, null); assert.equal(annee().calcul, null);
});
test("retraités : l’ancienne limite des 10 % reste un an pour qui n’avait pas d’impôt en 2025", async () => {
  await debut("vide", "budget"); M().revenus = []; E().personnes = E().personnes.slice(0, 1); const p = E().personnes[0].id, pose = (a, x, y) => { noterRevenu(E(), { annee: a, qui: p, salaires: null, pensions: e(x) }); noterRevenu(E(), { annee: a, qui: SECOND, salaires: null, pensions: e(y) }); }; noterProfil(E(), { situation: "marie", enfants: 0, depuis: 2024 });
  pose(2026, 20000, 16000); assert.equal(annee().ancien, null); E().fiscal.etranger = false; for (const v of ["naissance", "naissances"]) faire("im-passer", { v }); assert.match(Array.from({ length: 5 }, () => { const t = page(), v = /data-a="im-passer" data-v="([^"]+)"/.exec(t)?.[1]; if (v) faire("im-passer", { v }); return nu(t); }).join(" "), /Avais-tu une retraite en 2025/); faire("im-reprendre"); pose(2025, 20000, 16000); assert.equal(annee().ancien, true); assert.equal(annee().calcul.abattu, 3600); assert.equal(annee().total, 0); assert.match(nu(page()), /Rien à payer, d’après tes réponses/);
  pose(2025, 40000, 36000); assert.equal(annee().ancien, false); assert.equal(annee().calcul.abattu, 1000); pose(2026, 5000, 4000); assert.equal(annee().ancien, false, "sous la limite, rien ne change");
});
test("les cases de la famille, la garde enfant par enfant, et les réponses qui se corrigent", async () => {
  await debut("vide", "budget"); M().revenus = []; const q = foyer().gens[0]; noterRevenu(E(), { annee: 2026, qui: q, salaires: e(48000) }); noterProfil(E(), { situation: "divorce", enfants: 1, isole: true }); const C = () => cases().map((c) => [c.c, c.dit || c.montant]); assert.deepEqual(C().slice(0, 2), [["T", "à cocher"], ["F", "1"]]); assert.match(vue("cases"), /T Parent isolé formulaire 2042 à cocher/); assert.match(enTexte(annee(), cases()), /T {2}Parent isolé : à cocher/);
  faire("im-vue", { o: "impot" }); noterProfil(E(), { situation: "celibataire", enfants: 0, alternes: 1, isole: false }); noterPlus(E(), { annee: 2026, quoi: "garde", montant: e(5000) }); assert.deepEqual(C().filter(([c]) => /^7G|^H/.test(c)), [["H", "1"], ["7GE", e(5000)]]); assert.equal(annee().credits, e(875)); assert.match(nu(page()), /Célibataire, 1 enfant en garde alternée/);
  noterProfil(E(), { enfants: 2, alternes: 0 }); assert.equal(annee().credits, e(1750), "un seul enfant gardé tant que rien n’est dit"); faire("im-plus"); assert.match(feuille(), /Combien d’enfants de moins de 6 ans gardés/); faire("im-petits", { o: "1" }); globalThis.document.querySelector ??= () => null; faire("im-plus-ok", {}, {}); assert.equal(annee().credits, e(2500)); assert.deepEqual(C().filter(([c]) => /^7G/.test(c)), [["7GA", e(2500)], ["7GB", e(2500)]]);
  faire("im-etranger", { o: "1" }); assert.match(nu(page()), /J’ai un compte hors de France Oui/); assert.match(page(), /data-a="im-etranger" data-o="0"/); assert.match(vue("cases"), /8UU/); faire("im-case", { v: "8UU" }); assert.match(nu(page()), /Recopie ce que disent tes relevés/);
});
test("ce qui ne se peut pas est refusé, et des frais réels trop petits se disent", async () => {
  await debut("vide", "budget"); M().revenus = []; const q = foyer().gens[0], el = (v) => ({ value: v, closest: () => ({ classList: { toggle() {} } }) }); faire("im-rev", { v: q }); faire("im-salaires", {}, el("30000")); faire("im-retenu", {}, el("900000")); globalThis.document.querySelector ??= () => null; faire("im-rev-ok", {}, {}); assert.equal(annee().calcul, null); assert.match(feuille(), /Je travaille à mon compte/);
  faire("im-retenu", {}, el("1500")); faire("im-frais", {}, el("2000")); assert.match(feuille(), /Les 10 % automatiques enlèvent plus : 3 000 €/); faire("im-frais", {}, el("4000")); assert.doesNotMatch(feuille(), /automatiques enlèvent plus/); faire("im-rev-ok", {}, {}); assert.ok(annee().calcul);
});
test("deux retraites sur un seul compte : on demande laquelle est à qui, et aucun montant n’est dit avant", async () => {
  await debut("simple", "budget"); E().personnes = E().personnes.slice(0, 1); const c = M().comptes[0].id, r = (id, nom, montant) => ({ id, nom, montant, compte: c, etat: "inclus" }); for (const m of Object.values(E().mois)) m.revenus = [r("r1", "Retraite", 131000), r("r2", "Retraite Alix", 90000)];
  assert.equal(annee().calcul, null); let t = nu(page()); assert.match(t, /À compléter/); assert.match(t, /Ta situation, pour compter tes parts/); assert.doesNotMatch(t, /Tranche estimée|bulletin de décembre/);
  faire("im-situation", { o: "marie" }); faire("im-depuis", { o: "2025" }); faire("im-enfants", { o: "0" }); t = nu(page()); assert.equal(annee().calcul, null); assert.match(t, /Laquelle de ces rentrées est à l’autre personne \? .*Retraite, 1 310 € Retraite Alix, 900 € Aucune/); assert.doesNotMatch(t, /Personne 2 ?: n/);
  faire("im-aqui", { o: "retraite alix" }); const Y = annee(), [a, b] = Y.revenus.gens; assert.ok(a.pensions > b.pensions && b.pensions > 0 && !a.salaires && !b.salaires); assert.equal(Y.calcul.foyer.parts, 2); t = nu(page()); assert.match(t, /Probablement rien à payer\. Réponds aux questions/); assert.match(t, /Ton escalier, marche par marche/);
  faire("im-rev", { v: a.qui }); assert.match(feuille(), /Pension de retraite imposable.*attestation fiscale de ta caisse.*Salaire, frais réels/); assert.doesNotMatch(feuille(), /bulletin/); nav.feuilles = [];
  noterProfil(E(), { aDeux: [] }); assert.match(nu(page()), /Il manque le revenu de l’autre personne/); assert.match(nu(page()), /attestation fiscale de sa caisse|à peu près/);
});
test("une seule personne, retraite de base et complémentaire : rien à demander, tout est à elle", async () => {
  await debut("simple", "budget"); E().personnes = E().personnes.slice(0, 1); const c = M().comptes[0].id; for (const m of Object.values(E().mois)) m.revenus = [{ id: "r1", nom: "Retraite", montant: 100000, compte: c, etat: "inclus" }, { id: "r2", nom: "Retraite complémentaire", montant: 30000, compte: c, etat: "inclus" }];
  assert.ok(annee().calcul); assert.ok(annee().revenus.gens[0].pensions > e(13000)); assert.doesNotMatch(nu(page()), /autre personne/);
});
