// « Mes chiffres », côté écran : les trois niveaux, le mois choisi, la fiche d'un poste et les devinettes.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, lu } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { nav, faire } = await import("../app/js/ui.js"), { mesChiffres, porteChiffres, carteDevine } = await import("../app/js/ecrans/mes-chiffres.js"), { maj } = await import("../app/js/etat.js"), { bilanPage } = await import("../app/js/ecrans/bilan.js");
const net = (t) => t.replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), fin = () => { nav.feuilles = []; nav.pile = []; };
let g = 5; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
/** Trois mois inventés, à partir du mois de l'aide. */
async function mois3(parcours) {
  await monde("simple", parcours); const D = structuredClone(E().mois["2026-12"]);
  maj((e) => { for (const [cle, f] of [["2026-09", 0.8], ["2026-10", 1], ["2026-11", 1.5], ["2026-12", 0.5]]) { const m = structuredClone(D); m.cle = cle; m.genere = 1; delete m.partiel; m.charges = [{ id: "c1", nom: "Loyer", montant: 70000, etat: "passe", compte: m.comptes[0].id }]; m.revenus = [{ id: "r1", nom: "Salaire", montant: 200000, etat: "passe", compte: m.comptes[0].id }]; m.versements = parcours === "budget" ? [] : [{ id: "v1", montant: 10000, date: `${cle}-04` }]; m.depenses = ["Courses", "Restaurant", "Essence", "<b>Loisirs</b>"].map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: 30000, compte: m.comptes[0].id, ops: Array.from({ length: 7 - i }, (_, j) => ({ id: `${cle}${i}${j}`, montant: Math.round((5000 / (i + 1)) * f * (0.7 + al())), date: `${cle}-${String(1 + Math.floor(al() * 27)).padStart(2, "0")}`, note: "" })) })); e.mois[cle] = m; } e.courant = "2026-12"; });
}

test("la page parle avec trois mois, dans les trois niveaux, sans chiffre cassé", async () => {
  for (const p of ["budget", "epargne", "patrimoine"]) {
    await mois3(p); const v = mesChiffres(), t = net(v); assert.doesNotMatch(v, /undefined|NaN|null|Infinity|<b>Loisirs<\/b>/, p);
    for (const mot of ["Sur 100 € qui entrent", "Où va ton argent", "Mois après mois", "Tes habitudes", "Tes plus gros achats", "En un an, à ce rythme", "Un mois normal chez toi", "Tes records", "Le mois le plus chargé"]) assert.ok(t.includes(mot), `${p} : ${mot}`);
    const n = [...v.matchAll(/<i class="(charges|depenses|cote|reste)" style="--i/g)].length; assert.equal(n, 100, "cent pièces, ni plus ni moins");
    if (p === "budget") assert.doesNotMatch(t, /[ée]pargne|placement|livret|\bbourse|matelas|mis de côté|invest/i); else { assert.match(t, /Mis de côté/); assert.match(t, /Mis de côté, mois par mois/); }
  }
  fin();
});
test("les charges fixes d'une année, les mois qui manquent dits, et la porte qui donne déjà un chiffre", async () => {
  await mois3("budget"); assert.doesNotMatch(net(mesChiffres()), /Tes charges fixes|pointillé/, "une seule charge ne fait pas une section");
  maj((e) => { for (const m of Object.values(e.mois)) m.charges.push({ id: "c2", nom: "Électricité", montant: 10000, etat: "passe", compte: m.comptes[0].id }); }); let t = net(mesChiffres());
  assert.match(t, /Tes charges fixes 800 € par mois 9 600 € en un an, soit 40 € sur 100 € qui entrent/); assert.match(t, /Loyer 8 400 € Électricité 1 200 €/); assert.match(net(porteChiffres()), /Mes chiffres (Au 28, \d+ € de (plus|moins) qu’en novembre|Où va ton argent)/);
  maj((e) => { delete e.mois["2026-10"]; }); t = mesChiffres(); assert.match(net(t), /Le trait en pointillé/); assert.equal((t.match(/class="[^"]*saut/g) || []).length, 1); fin();
});
test("toucher un mois le montre, et ses chiffres sont ceux des dépenses notées", async () => {
  await mois3("epargne"); faire("mc-mois", { v: "2026-11" }); const t = net(mesChiffres()), total = E().mois["2026-11"].depenses.flatMap((d) => d.ops).reduce((s, o) => s + o.montant, 0);
  assert.match(t, /Novembre 2026/); assert.ok(t.replace(/\s/g, "").includes(`${(total / 100).toFixed(2).replace(".", ",")}€notés`), t.slice(0, 400)); faire("mc-mois", { v: "2026-12" }); fin();
});
test("la fiche d'un poste : ses mois, son année, et un « et si » qui ne change rien", async () => {
  await mois3("budget"); const avant = JSON.stringify(E().mois); faire("mc-poste", { v: "courses" }); let t = net(nav.feuilles.at(-1).vue()); assert.match(t, /Par mois, en moyenne/); assert.match(t, /En un an, à ce rythme/); assert.match(t, /Et si tu en dépensais un peu moins/);
  faire("mc-moins", { o: "30" }); const u = net(nav.feuilles.at(-1).vue()); assert.notEqual(u, t); assert.equal(JSON.stringify(E().mois), avant); fin();
  faire("mc-poste", { v: "nexistepas" }); assert.doesNotMatch(nav.feuilles.at(-1).vue(), /undefined/); fin();
});
test("la devinette du jour : une seule, la première réponse compte, et le score ne gronde pas", async () => {
  await mois3("budget"); const vue = () => nav.feuilles.at(-1).vue(), jeu = () => E().chemin.devine, dites = new Set();
  for (let i = 0; i < 30; i++) {
    const c = carteDevine(); if (!c) { assert.ok(i >= 5, `${i} questions seulement`); break; } assert.match(net(c), /La devinette du jour Une question sur ton argent à toi/);
    faire("mc-devine", {}); assert.match(vue(), /Ne plus me poser de devinette/); faire("mc-dire", { v: "0" }, null); const a = vue(); assert.equal([...a.matchAll(/le-r bon/g)].length, 1); assert.match(net(a), /C’est ça\.|Voilà le vrai chiffre\./); assert.match(net(a), /Demain, j’en ai une autre\.|Tu as fait le tour\./); assert.doesNotMatch(net(a), /undefined|NaN|\b0 juste/);
    faire("mc-dire", { v: "1" }, null); assert.equal(vue(), a, "la première réponse compte"); assert.match(net(carteDevine()), /C’est fait pour aujourd’hui/); assert.ok(!dites.has(jeu().id)); dites.add(jeu().id); fin();
    maj((e) => { e.chemin.devine = { ...e.chemin.devine, jour: "2026-12-27" }; }); // le lendemain
  }
  assert.equal(carteDevine(), "", "la réserve est vide : plus de carte"); fin();
});
test("une dépense notée après la réponse ne transforme pas une bonne réponse en faute", async () => {
  await mois3("budget"); faire("mc-devine", {}); faire("mc-dire", { v: "0" }, null); maj((e) => { const d = e.chemin.devine; e.chemin.devine = { ...d, vues: { ...d.vues, [d.id]: d.vues[d.id] ? 0 : 1 } }; });
  const t = net(nav.feuilles.at(-1).vue()); assert.match(t, /C’est fait pour aujourd’hui\. À demain\./); assert.doesNotMatch(t, /C’est ça|vrai chiffre/); fin();
});
test("« Petits jeux » coupés : plus de devinette, plus de mois raconté, et on les remet dans « Plus »", async () => {
  await mois3("epargne"); faire("mc-jamais", {}); assert.equal(carteDevine(), ""); assert.equal(E().reglages.jeux, false); const { plus } = await import("../app/js/ecrans/plus.js"); assert.match(net(plus()), /Petits jeux/); faire("jeux", {}); assert.ok(carteDevine()); fin();
});
test("semaine après semaine : la semaine en cours est claire, et la moyenne attend trois semaines pleines", async () => {
  await mois3("budget"); const t = mesChiffres(); assert.match(t, /Semaine après semaine/); assert.match(net(t), /en moyenne/); assert.match(net(t), /la semaine n’est pas finie/); fin();
});

test("sans dépense notée : une page qui dit quoi faire, et aucune porte vide dans Bilan", async () => {
  await monde("vide", "budget"); assert.match(net(mesChiffres()), /Note tes dépenses, ou fais lire un relevé/); assert.equal(porteChiffres(), ""); assert.equal(carteDevine(), ""); await mois3("epargne"); assert.match(bilanPage(), /data-v="mes-chiffres"/); assert.ok(lu); fin();
});
test("des mois venus d'un relevé : on compare les dépenses seules, et les cent pièces disent où elles vont", async () => {
  await mois3("epargne"); maj((e) => { for (const k of ["2026-10", "2026-11"]) { e.mois[k].genere = null; e.mois[k].apres = true; } }); faire("mc-mois", { v: "2026-11" }); const v = mesChiffres(), t = net(v);
  assert.match(t, /Sur 100 € dépensés/); assert.doesNotMatch(t, /Sur 100 € qui entrent|Ce qui est entré|de rentrées/); assert.match(t, /Tes dépenses, mois après mois/); assert.equal([...v.matchAll(/<i class="(charges|depenses|cote|reste)" style="--i/g)].length, 100); assert.doesNotMatch(v, /undefined|NaN/); faire("mc-mois", { v: "2026-12" }); fin();
});
test("dans un mois passé, le compte des abonnements dit que c’est celui d’aujourd’hui", async () => {
  await mois3("budget"); maj((e) => { for (const m of Object.values(e.mois)) m.charges.push({ id: "a1", nom: "Netflix", montant: 1500, etat: "passe", compte: m.comptes[0].id }, { id: "a2", nom: "Spotify", montant: 1200, etat: "passe", compte: m.comptes[0].id }); });
  const voir = (cle) => { nav.p = { cle }; return net(mesChiffres()); }; assert.match(voir("2026-10"), /Aujourd’hui 2 abonnements, 324 € en un an/); assert.match(voir("2026-12"), /Dont 2 abonnements, 324 € en un an/); fin();
});
