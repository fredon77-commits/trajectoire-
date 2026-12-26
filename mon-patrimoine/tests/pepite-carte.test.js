// La carte de Pépite et la barre du bas : une idée à la fois, un geste, et le silence quand on le demande.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monde, E, M, propres } from "./pepite-aide.js";
import { maj } from "../app/js/etat.js";
import { decaler } from "../app/js/calculs/budget.js";
import { faire, nav, fermer } from "../app/js/ui.js";
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null }); await import("../app/js/ecrans/mois.js"); // les gestes « passer », « virer »… vivent là
const { cartePepite, barreDuBas, mesIdees } = await import("../app/js/ecrans/pepite-accueil.js");
const jour = new Date().getDate(), carte = () => propres(cartePepite("mois")), attendu = () => { monde("simple"); maj(() => { M().comptes[0].solde = 300000; M().charges = []; M().revenus = [{ id: "rx", nom: "Prime", montant: 12000, compte: "cc", etat: "avenir", jour: 1 }]; }); };

test("une seule carte, trois réponses possibles, et le bouton fait la chose", { skip: jour < 4 && "début de mois" }, () => {
  attendu(); const c = carte(); assert.match(c, /Prime/); assert.equal(c.match(/data-k="idee-/g).length, 1); for (const a of ["idee-faire", "idee-tard", "idee-non"]) assert.match(c, new RegExp(`data-a="${a}"`));
  faire("idee-faire", { v: c.match(/data-v="([^"]+)"/)[1] }); assert.equal(nav.feuilles.at(-1)?.cle, "soldes"); assert.equal(M().revenus[0].etat, "avenir", "elle ouvre les soldes, elle ne coche rien seule"); assert.doesNotMatch(carte(), /Prime/); fermer("soldes");
});
test("« Plus tard » et « Ne plus me le dire » font taire, sans toucher aux chiffres", { skip: jour < 4 && "début de mois" }, () => {
  for (const a of ["idee-tard", "idee-non"]) { attendu(); const v = carte().match(/data-v="(retard[^"]+)"/)[1], avant = JSON.stringify(M()); faire(a, { v }); assert.doesNotMatch(carte(), /Prime/, a); assert.equal(JSON.stringify(M()), avant, a); }
  assert.equal(E().vus.pepite.non.retard, 1);
});
test("Discrète : aucune carte. Très présente : la carte revient.", { skip: jour < 4 && "début de mois" }, () => {
  attendu(); E().reglages.pepite = "discrete"; assert.equal(carte(), ""); E().reglages.pepite = "presente"; assert.match(carte(), /Prime/); E().reglages.pepite = "nimporte"; assert.match(carte(), /Prime/);
});
test("un mois passé affiché, ou pas de parcours : silence", () => {
  attendu(); const cle = decaler(E().courant, -1); E().mois[cle] = { ...structuredClone(M()), cle }; E().courant = cle; assert.equal(carte(), ""); monde("simple"); E().parcours = null; assert.equal(carte(), "");
});
test("œil fermé : aucun montant dans la carte", { skip: jour < 4 && "début de mois" }, () => {
  attendu(); E().reglages.discret = true; assert.doesNotMatch(carte().replace(/<svg.*?<\/svg>/gs, ""), /\d[\d ,]*€/); E().reglages.discret = false;
});
test("mois pas prêt : une ligne courte, les étapes restent à l'écran", () => { monde("vide"); assert.match(carte(), /idee courte/); });
test("la barre du bas : Pépite au centre, tous les onglets autour, dans l'ordre", () => {
  monde("simple"); const nom = Object.fromEntries(["mois", "placer", "patrimoine", "simuler", "communaute", "plus"].map((x) => [x, ["menu", x]]));
  for (const L of [["mois", "communaute", "plus"], ["mois", "placer", "communaute", "plus"], ["mois", "patrimoine", "simuler", "communaute", "plus"]]) {
    const b = barreDuBas(L, "mois", nom), [g, d] = b.split(/<button class="piece-or".*?<\/button>/s), lus = (s) => [...s.matchAll(/data-v="(\w+)"/g)].map((x) => x[1]);
    assert.deepEqual([...lus(g), ...lus(d)], L); assert.ok(Math.abs(lus(g).length - lus(d).length) <= 1); assert.match(b, /aria-label="Écrire à Pépite/); assert.equal(b.match(/aria-current/g).length, 1);
  }
});
test("les écrans de Pépite : ni emoji, ni tiret long, ni texte de moins de 13 px", () => {
  const lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8"); for (const f of ["js/ecrans/chat.js", "js/ecrans/pepite-accueil.js", "js/pepite/idees.js"]) assert.doesNotMatch(lire(f), /[\u2014\u2013]|\p{Extended_Pictographic}/u, f);
  for (const [, n] of lire("css/pepite.css").matchAll(/font(?:-size)?:[^;{}]*?([\d.]+)px/g)) assert.ok(+n >= 13, `${n}px`); assert.ok(mesIdees);
});
