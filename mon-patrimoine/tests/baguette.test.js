// La baguette magique : ce qu'elle trouve, ce qu'elle laisse tranquille, et ce qu'elle change quand on valide.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { ausculterMois, ausculterPatrimoine, appliquer, oublier } from "../app/js/calculs/baguette.js";
import { precise } from "../app/js/pepite/precises.js";

let k = 0; const id = () => `n${k++}`, JOUR = "2026-12-27", poste = (n) => M().depenses.find((d) => d.nom === n), ou = (o) => M().depenses.find((d) => (d.ops || []).some((x) => x.id === o))?.nom ?? null;
const noter = (nom, note, montant, plus = {}) => { const o = { id: id(), note, montant, date: `${M().cle}-12`, ...plus }; let d = poste(nom); if (!d) { d = { id: id(), nom, icone: "tag", budget: 10000, ops: [] }; M().depenses.splice(1, 0, d); } (d.ops ??= []).push(o); return o.id; };
const neuf = (parcours = "patrimoine") => { monde("riche", parcours); for (const d of M().depenses) d.ops = []; return M(); }, trouve = (L, nom) => L.find((t) => t.nom === nom), faire = (L, choix = {}) => appliquer(E(), M().cle, L.map((t) => ({ t, v: t.choix ? choix[t.nom] ?? null : null })).filter((x) => !x.t.choix || x.v), { id, jour: JOUR });

test("le mois : un restaurant dans Courses est montré, coché, puis remis à sa place", () => {
  const m = neuf(), a = noter("Courses", "McDonald's", 1250), b = noter("Restaurant", "Total Energies", 6000), c = noter("Courses", "Carrefour", 5000), { L } = ausculterMois(E(), m);
  assert.deepEqual([trouve(L, "McDonald's").vers, trouve(L, "McDonald's").sur, trouve(L, "Total Energies").vers], ["Restaurant", true, "Essence"]); assert.equal(trouve(L, "Carrefour"), undefined);
  assert.equal(faire(L), 2); assert.deepEqual([ou(a), ou(b), ou(c)], ["Restaurant", "Essence", "Courses"]); assert.equal(ausculterMois(E(), M()).L.length, 0, "une fois corrigé, elle n’en reparle plus");
});
test("le mois : ce que la personne a rangé exprès n’est pas touché", () => {
  const m = neuf(); noter("Vacances", "McDonald's", 1250); noter("Cadeaux", "Sephora", 3000); noter("Mon week-end à Lyon", "Total Energies", 4000); noter("Essence", "Carrefour", 6000); noter("Courses", "Amazon", 2000); noter("Courses", "marché avec Paul", 1500); noter("Restaurant", "", 900);
  assert.deepEqual(ausculterMois(E(), m).L.map((t) => t.nom), []);
});
test("le mois : une dépense notée à la main et lue dans le relevé est une question, jamais cochée d’avance", () => {
  const m = neuf(), a = noter("Courses", "Leclerc", 4500), b = noter("Courses", "Leclerc", 4500, { sig: `${m.cle}-13|-4500|CARTE LECLERC`, date: `${m.cle}-13` }), { L } = ausculterMois(E(), m), t = trouve(L, "Leclerc");
  assert.equal(t.sur, false); assert.equal(t.choix.length, 2); assert.equal(faire(L), 0); assert.ok(ou(a) && ou(b)); assert.equal(faire(L, { Leclerc: "oui" }), 1); assert.deepEqual([ou(a), ou(b)], [null, "Courses"], "la ligne du relevé reste");
});
test("le mois : deux achats du même prix à des jours éloignés, ou deux lignes du relevé, ne sont pas des doublons", () => {
  const m = neuf(); noter("Courses", "Leclerc", 4500, { date: `${m.cle}-02` }); noter("Courses", "Leclerc", 4500, { date: `${m.cle}-20` }); noter("Restaurant", "Chez Léa", 1500, { sig: "x|-1500|CHEZ LEA" }); noter("Restaurant", "Chez Léa", 1500, { sig: "x|-1500|CHEZ LEA#2" });
  assert.deepEqual(ausculterMois(E(), m).L.filter((t) => t.geste.t === "enlever"), []);
});
test("le mois : une charge écrite deux fois, puis « garder les deux » : elle n’en reparle plus", () => {
  const m = neuf(); m.charges.push({ ...m.charges[0], id: id() }); const n = m.charges.length, t = ausculterMois(E(), m).L.find((x) => x.geste.liste === "charges"); assert.ok(t);
  appliquer(E(), m.cle, [{ t, v: "non" }], { id, jour: JOUR }); assert.equal(M().charges.length, n); assert.equal(ausculterMois(E(), M()).L.length, 0); delete E().vus.baguette;
  appliquer(E(), m.cle, [{ t, v: "oui" }], { id, jour: JOUR }); assert.equal(M().charges.length, n - 1);
});
test("le mois : sans mois, ou avec des lignes abîmées, elle ne casse rien", () => {
  neuf(); assert.deepEqual(ausculterMois(E(), undefined), { vus: 0, L: [] }); poste("Courses").ops.push({ id: "z", montant: null }, { id: "y", montant: 5, note: null, date: null }); assert.ok(ausculterMois(E(), M()).L);
});

const P = (...L) => { neuf(); E().actifs = L.map((a, i) => ({ id: `x${i}`, enveloppe: null, plateforme: "", valeur: null, quantite: null, prix: null, ...a })); return ausculterPatrimoine(E(), {}).L; }, titre = (nom, classe, enveloppe, plus = {}) => ({ nom, classe, enveloppe, quantite: 2, prix: 10000, ...plus });
test("le patrimoine : un ETF noté en action, un fonds non coté, un livret mal nommé", () => {
  const L = P(titre("iShares Core MSCI World UCITS ETF", "action", "cto"), titre("EQT Nexus ELTIF", "action", "cto"), titre("Nvidia", "etf", "cto"), { nom: "LDDS", classe: "livret-bancaire", valeur: 100000 });
  assert.deepEqual(L.map((t) => [t.geste.id, t.geste.classe, t.sur]).sort(), [["x0", "etf", true], ["x1", "private-equity", true], ["x2", "action", true], ["x3", "ldds", true]]);
  assert.equal(faire(L), 4); assert.deepEqual(E().actifs.map((a) => a.classe), ["etf", "private-equity", "action", "ldds"]); assert.equal(E().actifs[0].quantite, 2); assert.equal(ausculterPatrimoine(E(), {}).L.length, 0);
});
test("le patrimoine : « EQT » tout seul est une question, et l’action du PEA est laissée tranquille", () => {
  assert.deepEqual(P(titre("EQT", "action", "cto")).map((t) => [t.geste.classe, t.sur]), [["private-equity", false]]); assert.deepEqual(P(titre("EQT", "action", "pea")), []); assert.deepEqual(P(titre("EQT", "action", "cto", { ref: { type: "isin", code: "SE0012853455" } })), []);
});
test("le patrimoine : une ligne à sa place n’est jamais signalée", () => {
  assert.deepEqual(P(titre("LVMH", "action", "pea"), titre("Amundi MSCI World UCITS ETF", "etf", "pea"), { nom: "Bitcoin", classe: "bitcoin", enveloppe: "crypto", quantite: 0.1, prix: 5000000 }, { nom: "Livret A", classe: "livret-a", valeur: 300000 }, { nom: "Assurance vie", classe: "assurance-vie", valeur: 500000 }, { nom: "Appartement", classe: "locatif", valeur: 15000000 }, { nom: "Crédit maison", classe: "credit-immo", valeur: 9000000 }, titre("Total", "action", "pea"), titre("Mon fonds", "fonds", "assurance-vie"), { nom: "", classe: "action", quantite: 1 }), []);
});
test("le patrimoine : une crypto ou une entreprise américaine dans un PEA est une question, le compte se choisit", () => {
  const L = P(titre("Tesla", "action", "pea"), { nom: "Bitcoin", classe: "bitcoin", enveloppe: "pea", valeur: 5000 }); assert.equal(L.length, 2); assert.ok(L.every((t) => !t.sur && t.choix.at(-1).v === "non")); faire(L, { Tesla: "cto", Bitcoin: "crypto" }); assert.deepEqual(E().actifs.map((a) => a.enveloppe), ["cto", "crypto"]);
});
test("le patrimoine : la même ligne deux fois au même endroit, et seulement là", () => {
  const L = P(titre("LVMH", "action", "pea"), titre("LVMH", "action", "pea"), titre("LVMH", "action", "cto")); assert.equal(L.length, 1); faire(L, { LVMH: "oui" }); assert.equal(E().actifs.length, 2);
  assert.deepEqual(P(titre("LVMH", "action", "pea"), titre("LVMH", "action", "pea", { quantite: 3 })), []); assert.deepEqual(P(titre("LVMH", "action", "pea", { plateforme: "Courtier A" }), titre("LVMH", "action", "pea", { plateforme: "Courtier B" })), []);
});
test("la liste des titres, quand elle est chargée, a le dernier mot", () => {
  neuf(); E().actifs = [{ id: "c", nom: "Fonds Exemple", classe: "action", enveloppe: "cto", quantite: 1, prix: 1, ref: { type: "isin", code: "FR0000000001" } }]; assert.deepEqual(ausculterPatrimoine(E(), {}).L, []); assert.equal(ausculterPatrimoine(E(), { catalogue: () => ({ classe: "etf" }) }).L[0].geste.classe, "etf");
  const t = ausculterPatrimoine(E(), { catalogue: () => ({ classe: "etf" }) }).L[0]; oublier(E(), t, JOUR); assert.deepEqual(ausculterPatrimoine(E(), { catalogue: () => ({ classe: "etf" }) }).L, []);
});
test("Pépite ouvre la baguette quand on la demande, et une baguette de pain reste une dépense", () => {
  neuf(); for (const p of ["passe la baguette", "Coup de baguette magique !", "ouvre la baguette magique", "vérifie que tout est à sa place", "vérifie que mes dépenses sont bien classées", "remets tout à sa place"]) assert.equal(precise(p, E())?.actions?.[0].args.ecran, "baguette", p); for (const p of ["une baguette", "baguette 1,20", "j'ai acheté une baguette", "la baguette coûte combien"]) assert.notEqual(precise(p, E())?.actions?.[0]?.args.ecran, "baguette", p);
});
