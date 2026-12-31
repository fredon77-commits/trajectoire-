// Ce que l'audit du 30 décembre a trouvé sur la page Mois : un seul chiffre de fin de mois, et une dépense du mois qui commence. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 2, 10) }); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { monde, E, M, propres } = await import("./pepite-aide.js"), ui = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Bu = await import("../app/js/calculs/budget.js");
const { mois } = await import("../app/js/ecrans/mois.js"), { bilanPage: bilan } = await import("../app/js/ecrans/bilan.js"), { guide } = await import("../app/js/ecrans/guide.js"), { plan } = await import("../app/js/ecrans/plan.js"); await import("../app/js/ecrans/comptes-mois.js");
const { faire, nav } = ui, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), feuille = () => net(nav.feuilles.at(-1).vue()), el = (value = "") => ({ value, closest: (q) => (q === ".euro" ? { classList: { toggle() {} } } : null), animate() {} });
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "cc", ...x }), nov = (x = {}) => ({ ...structuredClone(M()), cle: "2026-11", comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000, soldeLe: "2026-11-02" }], charges: [L("l", "Loyer", 60000, { jour: 5, etat: "passe" })], revenus: [], depenses: [{ id: "co", nom: "Courses", icone: "cart", budget: 30000, compte: "cc", ops: [{ id: "a", montant: 10000, date: "2026-11-10", note: "" }] }], versements: [], genere: +new Date(2026, 10, 2), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, matelas: 0, ...x });
const poser = (parcours, L) => { monde("vide", parcours); const M0 = L.map((f) => f()); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; if (parcours === "patrimoine") E().abo = { actif: true, formule: "mensuel" }; E().mois = Object.fromEntries(M0.map((x) => [x.cle, x])); E().courant = M0.at(-1).cle; nav.page = "mois"; nav.feuilles = []; ui.taire(); };

test("un mois terminé donne le même chiffre sur Mois, sur Bilan et chez Pépite", () => {
  le(2026, 12, 2); poser("epargne", [nov]); const v = 100000 - 60000 - 30000; for (const [nom, t] of [["Mois", net(mois())], ["Pépite", net(guide())]]) assert.match(t, /Fin novembre, il te serait resté/, nom); assert.match(mois(), new RegExp(`data-n="${v}"`)); assert.match(bilan(), new RegExp(`data-n="${v}"`)); assert.match(net(guide()), /il te serait resté 100 €/);
  M().comptes[0] = { ...M().comptes[0], solde: 90000, soldeLe: "2026-11-30" }; for (const c of M().depenses) c.ops = c.ops.map((o) => ({ ...o, inclus: true })); M().charges[0].inclus = true; for (const t of [net(mois()), net(bilan()), net(guide())]) assert.match(t, /Fin novembre, il t’est resté/);
});
test("DCA : un mois terminé ne parle pas de matelas, il propose de préparer le mois", () => {
  le(2026, 12, 2); poser("patrimoine", [nov]); nav.page = "plan"; const t = net(plan()); assert.doesNotMatch(t, /ne dépasse pas ton matelas/); assert.match(t, /Novembre est terminé\. Prépare ton mois/);
});
test("une dépense du 2 décembre va en décembre, même si ce mois n’est pas encore préparé", () => {
  le(2026, 12, 2); poser("budget", [nov]); faire("op-neuve"); faire("op-montant", {}, el("45")); faire("op-env", { v: "co" }); faire("op-ok", {}, el()); assert.match(feuille(), /Dans quel mois la compter \? .*En décembre .*En novembre, le mois affiché/); faire("op-ranger", { v: "2026-12" }, el());
  const d = E().mois["2026-12"]; assert.ok(d, "décembre s’ouvre"); assert.equal(d.genere, null); assert.equal(d.depenses.find((x) => x.nom === "Courses").ops[0].montant, 4500); assert.equal(E().mois["2026-11"].depenses[0].ops.length, 1); assert.equal(E().courant, "2026-11"); assert.match(net(ui.bulleVue()), /comptée en décembre\. Il te reste à préparer ce mois/);
  nav.feuilles = [];
});
test("Bilan : ce qui est déjà mis de côté n’est plus « sur mes comptes »", () => {
  le(2026, 11, 20); poser("epargne", [nov]); const avant = /data-k="bl-comptes"[^>]*><span>[^<]+<\/span><b[^>]*>([^<]+)</.exec(propres(bilan()))[1]; M().versements = [{ id: "v", nom: "Livret", montant: 5000, date: "2026-11-20", compte: "cc" }]; const apres = /data-k="bl-comptes"[^>]*><span>[^<]+<\/span><b[^>]*>([^<]+)</.exec(propres(bilan()))[1];
  const n = (t) => +t.replace(/[^\d,-]/g, "").replace(",", "."); assert.equal(n(avant) - n(apres), 50); assert.doesNotMatch(net(bilan()), /Montant gelé/);
});
test("Combien virer : le compte d’où partent les charges garde les charges ; sans charge, le compte joint sert au quotidien", () => {
  const ouvrir = (compte) => { le(2026, 11, 2); poser("epargne", [nov]); E().personnes.push({ id: "p9", nom: "Commun", couleur: 5, commun: true }); M().comptes.push({ id: "cj", personne: "p9", nom: "Compte joint", solde: 540000, soldeLe: "2026-11-02" }); if (compte) M().charges[0].compte = compte; else M().charges = []; faire("regle-virements"); const f = nav.feuilles.at(-1).vue(); nav.feuilles = []; nav.pile = []; nav.page = "mois"; return f; };
  const role = (f, c) => new RegExp(`data-k="rv-${c}">.*?aria-checked="true" data-a="rv-sorte" data-o="(.)"`, "s").exec(f)[1];
  let f = ouvrir("cj"); assert.equal(role(f, "cj"), "1"); assert.equal(role(f, "cc"), "0"); assert.match(net(f), /600 € de charges partent d’ici chaque mois/); f = ouvrir("cc"); assert.equal(role(f, "cj"), "0"); assert.equal(role(f, "cc"), "1"); f = ouvrir(null); assert.equal(role(f, "cj"), "0");
});
test("sans jour de paye, le site le demande au lieu d’annoncer un manque", () => {
  le(2026, 11, 25); const M0 = (jour) => () => nov({ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 150000, soldeLe: "2026-11-02" }], revenus: [L("s", "Salaire", 150000, { etat: "passe", inclus: true, ...(jour ? { jour } : {}) })], depenses: [{ id: "co", nom: "Courses", icone: "cart", budget: 70000, compte: "cc", ops: [] }] });
  poser("budget", [M0(0)]); let t = net(mois()); assert.match(t, /« Salaire » arrive quel jour \?/, t.slice(0, 600)); assert.doesNotMatch(t, /il en manquerait/); poser("budget", [M0(28)]); t = net(mois()); assert.doesNotMatch(t, /arrive quel jour/);
});
test("un premier mois jamais commencé et déjà passé devient le mois d’aujourd’hui ; un mois commencé reste", () => {
  const e = (x) => ({ mois: { "2026-09": { ...nov(), cle: "2026-09", genere: null, etapes: {}, comptes: [{ id: "cc", solde: null }], depenses: [], ...x } }, courant: "2026-09" }); assert.deepEqual(Object.keys(Etat.avancerVide(e(), "2026-11").mois), ["2026-11"]); assert.equal(Etat.avancerVide(e(), "2026-11").mois["2026-11"].cle, "2026-11");
  assert.deepEqual(Object.keys(Etat.avancerVide(e({ genere: 1 }), "2026-11").mois), ["2026-09"]); assert.deepEqual(Object.keys(Etat.avancerVide(e(), "2026-09").mois), ["2026-09"]);
});
test("l’année payée d’avance s’arrête à sa date, sans jours en plus", () => {
  le(2026, 11, 25); E().abo = { actif: true, base: "annuel", expire: new Date(2026, 10, 24, 9).toISOString() }; assert.equal(Etat.premium(), false); E().abo.expire = new Date(2026, 10, 26).toISOString(); assert.equal(Etat.premium(), true); nav.feuilles = []; nav.pile = [];
});
