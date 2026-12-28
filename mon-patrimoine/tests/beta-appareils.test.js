// « Mes appareils » (outils/beta/partage.js) : qui a droit au partage, ce qu'on voit, ce qu'on répond. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, monde, CLE, propres } from "./pepite-aide.js";
import { fausseBase } from "./partage-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.document.visibilityState = "visible"; globalThis.document.documentElement.hasAttribute ??= () => false;
const chaque = globalThis.setInterval; globalThis.setInterval = (...a) => { const t = chaque(...a); t.unref(); return t; }; // sinon le passage toutes les 20 s retient le test
const gestes = {}; globalThis.addEventListener = (e, f) => { (gestes[e] ||= []).push(f); }; const geste = () => gestes.pointerdown?.forEach((f) => f());
const Etat = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), V = await import("../app/js/services/versions.js"), { ailleurs } = await import("../app/js/services/ailleurs.js"), { FAQ } = await import("../app/js/contenu/faq.js");
const { brancherPartage, etatPartage: S, accorderFaq } = await import("../outils/beta/partage.js");
const dodo = (ms) => new Promise((ok) => setTimeout(ok, ms)), jusqua = async (f, quoi) => { for (let i = 0; i < 300; i++) { if (f()) return; await dodo(20); } assert.fail(`${quoi} : ${S.etat}`); };
const B = fausseBase(); let fiche; globalThis.claude = { use: async (n) => (n === "db" ? { doc: (c) => { assert.equal(c, "depart/partage"); return { get: async () => fiche() }; }, collection: (c) => { assert.equal(c, "sync"); return B.collection(); } } : null) };

test("sans la fiche du propriétaire, rien ne s'allume et rien ne part", async () => {
  for (const f of [() => ({ exists: false, data: () => undefined }), () => ({ exists: true, data: () => ({ oui: false }) }), () => { throw { code: "not_granted" }; }]) { fiche = f; assert.equal(await brancherPartage(), false); }
  assert.equal(ailleurs.ligne, null); assert.equal(ailleurs.effacer, ""); assert.equal(B.j.ecrits, 0); assert.ok(FAQ.some((f) => f.r.includes("Ils ne partent sur aucun serveur")));
});
test("chez le propriétaire : ses chiffres partent, la ligne « Mes appareils » dit où il en est", async () => {
  monde("riche"); fiche = () => ({ exists: true, data: () => ({ oui: true }) }); assert.equal(Etat.copieAProposer({ mois: { [CLE]: { genere: 1 } }, vus: {} }), true); assert.equal(await brancherPartage(), true); await jusqua(() => S.etat === "ok", "envoyé"); assert.ok(B.D.has("base") && B.D.has(`mois-${CLE}`) && B.D.has("actifs"));
  assert.match(ailleurs.ligne((i, t, titre, sous) => `${titre} ${sous}`), /Mes appareils Pareils partout/); assert.match(ailleurs.effacer, /compte Claude/); assert.equal(Etat.copieAProposer({ mois: { [CLE]: { genere: 1 } }, vus: {} }), false, "plus besoin de rappeler la copie");
  const t = JSON.stringify([...B.D]); assert.ok(!t.includes("iaTelephone") && !t.includes("sauvegarde"));
});
test("les phrases du site restent vraies une fois le partage allumé", () => {
  assert.equal(accorderFaq(), 0, "déjà fait"); for (const f of FAQ) { assert.ok(!/ne partent sur aucun serveur|nous ne pouvons même pas les voir/.test(f.r), f.id); assert.ok(f.r.trim().split(/\s+/).length <= 130, f.id); } propres(FAQ.map((f) => f.r).join(" "));
});
test("un changement venu d'un autre appareil entre quand l'écran est libre, jamais sous une feuille ouverte", async () => {
  const col = B.collection(), k = `mois-${CLE}`, lu = async () => JSON.parse((await col.doc(k).get()).data().t), n = E().mois[CLE].depenses[0].ops.length, d = (await col.doc(k).get()).data(), m = await lu(); m.depenses[0].ops.push({ id: "loin1", montant: 700, note: "", date: `${CLE}-03` });
  U.ouvrir("essai", () => U.feuille("Essai", "<p>…</p>")); await col.doc(k).set({ ...d, rev: "loin", v: d.v + 1, avant: [d.rev, ...d.avant], t: JSON.stringify(m) }); await dodo(300); assert.equal(E().mois[CLE].depenses[0].ops.length, n); U.fermer("essai");
  await jusqua(() => E().mois[CLE].depenses[0].ops.some((o) => o.id === "loin1"), "reçu"); assert.equal(E().mois[CLE].depenses[0].ops.length, n + 1);
});
test("ce que la personne note part ; le mode démo, jamais", async () => {
  geste(); Etat.maj(() => E().mois[CLE].depenses[0].ops.push({ id: "ici1", montant: 300, note: "", date: `${CLE}-04` })); await jusqua(() => (B.D.get(`mois-${CLE}`) || "").includes("ici1"), "parti"); await jusqua(() => S.etat === "ok", "ok");
  const avant = B.j.ecrits; Etat.entrerDemo(); Etat.maj(() => { E().prenom = "Démo"; }); await dodo(1300); assert.equal(B.j.ecrits, avant); Etat.quitterDemo(); Etat.maj(); await jusqua(() => S.etat === "ok", "retour"); assert.ok(![...B.D.values()].some((t) => t.includes("Démo")));
});
test("la feuille « Mes appareils » : des mots simples, rien de promis de trop", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../outils/beta/partage.js", import.meta.url), "utf8"); for (const m of ["100 %", "garanti", "anonyme", "sécurisé", "publié", "—", "l’appli"]) assert.ok(!src.replace(/\/\/.*|\/\*\*.*?\*\//g, "").includes(m), m);
});
test("tout effacer ici vide aussi la copie du compte", async () => {
  const Coffre = await import("../app/js/services/coffre.js"); geste(); Coffre.effacer(); Etat.remplacer(Etat.neuf()); Etat.maj(); await jusqua(() => [...B.D].filter(([k]) => /^(base|actifs|mois-)/.test(k)).every(([, t]) => JSON.parse(t).t === "null"), "vidé"); assert.equal(V.versions().length, 0); S.m.arreter();
});
