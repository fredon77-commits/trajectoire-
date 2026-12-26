// Des mois entiers vécus à l'écran par des foyers inventés : ils oublient des dépenses, notent en retard, recopient leur solde quand ils y pensent.
// Un carnet à part tient le vrai compte. À la fin, l'appli doit dire exactement ce qu'il y a à la banque.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 2, 1, 10) });
const { monde, E, M } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), { faire, nav, taire } = await import("../app/js/ui.js"), Bu = await import("../app/js/calculs/budget.js"); await import("../app/js/ecrans/mois.js"); await import("../app/js/ecrans/etapes.js");
let g = 1; const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, entre = (a, b) => a + Math.floor(alea() * (b - a + 1)), chance = (p) => alea() < p, de = (L) => L[entre(0, L.length - 1)];
const el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), euros = (c) => String(c / 100).replace(".", ","), le = (j) => mock.timers.setTime(+new Date(2027, 2, j, 12)), jourDe = (j) => `2027-03-${String(j).padStart(2, "0")}`;
const POSTES = ["Courses", "Restaurant", "Essence", "Santé", "Loisirs", "Vêtements"], tous = (L, f) => L.reduce((t, x) => t + f(x), 0);

function vivre(graine, { comptes: nC }) {
  g = graine; const depart = entre(1, 12), CC = Array.from({ length: nC }, (_, i) => ({ id: `c${i}`, personne: "p1", nom: `Compte ${i + 1}`, solde: entre(-300, 2500) * 100 + entre(0, 99) }));
  const banque = Object.fromEntries(CC.map((c) => [c.id, c.solde])), ligne = (k, i, a, b) => ({ id: `${k}${i}`, nom: `${k} ${i}`, icone: "tag", montant: entre(a, b) * 100 + (chance(0.5) ? entre(1, 99) : 0), jour: entre(depart + 1, 28), etat: "avenir", compte: de(CC).id });
  const charges = Array.from({ length: entre(1, 6) }, (_, i) => ligne("Charge", i, 5, 700)), revenus = Array.from({ length: entre(1, 3) }, (_, i) => ligne("Revenu", i, 100, 2200)), depenses = POSTES.slice(0, entre(1, 6)).map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: entre(0, 40) * 1000, compte: de(CC).id, ops: [] }));
  monde("vide", "budget"); le(depart); E().mois = { "2027-03": { ...Bu.moisVide("2027-03"), comptes: CC.map((c) => ({ ...c, soldeLe: jourDe(depart) })), charges, revenus, depenses, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, genere: +new Date() } }; E().courant = "2027-03"; nav.page = "mois"; nav.feuilles = []; taire();
  const reel = { depense: 0 }, passe = new Set(), vues = Object.fromEntries(CC.map((c) => [c.id, depart])), faits = []; let doute = 0; const retard = Object.fromEntries(charges.map((c) => [c.id, chance(0.2) ? entre(1, 3) : 0]));
  const noter = (d, montant, j, le2, inclus) => { faire("op-neuve", { v: d.id }); faire("op-montant", {}, el(euros(montant))); if (nC > 1) faire("op-compte", { v: d.compte }); if (le2 !== j) faire("op-date", {}, el(jourDe(le2))); faire("op-deja", { o: inclus ? "1" : "0" }); faire("op-ok", {}, el()); };
  const recopier = (j) => {
    const attendu = Etat.B().finApres; faire("soldes", {}); for (const c of CC) { const on = new RegExp(`class="signe on" data-a="solde-signe" data-v="${c.id}"`).test(nav.feuilles.at(-1).vue()); if (on !== banque[c.id] < 0) faire("solde-signe", { v: c.id }); faire("solde-neuf", { v: c.id }, el(euros(Math.abs(banque[c.id])))); if (new RegExp(`data-a="solde-sens" data-o="1" data-v="${c.id}"`).test(nav.feuilles.at(-1).vue())) faire("solde-sens", { v: c.id, o: banque[c.id] < 0 ? "-1" : "1" }); }
    // La personne regarde sa banque : elle coche ce qui est vraiment passé, puis dit d'où vient le reste.
    const vue = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", suite = () => faire("soldes-ok", {}, el()); suite();
    if (vue().includes('role="checkbox"')) { for (const x of [...M().charges, ...M().revenus].filter((y) => y.etat === "avenir")) { const m = vue().match(new RegExp(`data-v="${x.id}" role="checkbox" aria-checked="(true|false)"`)); assert.ok(m, `${x.id} proposé`); assert.equal(m[1], "false", "rien n'est coché d'avance"); if (passe.has(x.id)) faire("solde-passe", { v: x.id }); } suite(); }
    const reste = vue().includes('data-a="ecart-ou"'); if (reste) { const V = [...oublis.keys()]; for (const v of V) faire("ecart-ou", { v }); for (const v of V.slice(0, -1)) faire("ecart-combien", { v }, el(euros(oublis.get(v)))); } if (reste && !M().depenses.some((d) => oublis.has(d.id))) assert.fail(`${graine} le ${j} : un écart demandé sans oubli`);
    if (vue().includes('data-a="solde-vu"')) { assert.ok(M().charges.some((x) => x.etat === "avenir"), "la question porte sur une vraie charge"); faire("solde-vu", {}); } if (vue()) suite(); assert.equal(vue(), "", `foyer ${graine}, le ${j} : la feuille se ferme`);
    for (const c of CC) { assert.equal(M().comptes.find((x) => x.id === c.id).solde, banque[c.id]); vues[c.id] = j; } if (!reste && oubli >= 100) {
      // Le hasard : un revenu arrivé vaut, à un euro près, ce qui a été oublié. Le solde tombe juste, rien n'est demandé. La fiche de la ligne et une dépense notée après coup remettent tout d'aplomb.
      const C = [["revenus", ...M().revenus], ["charges", ...M().charges]].flatMap(([l, ...X]) => X.filter((x) => passe.has(x.id) && x.etat === "avenir").map((x) => [l, x.id])); assert.ok(C.length, `${graine} le ${j} : ${oubli} oubliés, rien demandé`); hasard++;
      for (const [l, v] of C) { faire("ligne-ouvrir", { l, v }); faire("f-etat", { o: "1" }); faire("f-dedans", { o: "1" }); faire("f-ok", {}, el()); assert.equal(M()[l].find((x) => x.id === v).etat, "inclus"); } noter(M().depenses.find((d) => oublis.has(d.id)), oubli, j, j, true); oubli = 0; oublis.clear();
    }
    if (reste) { oubli = 0; oublis.clear(); } assert.equal(tous(M().depenses, (d) => Bu.depense(d)), reel.depense - oubli, `foyer ${graine}, le ${j} : dépensé`); return attendu;
  };
  let oubli = 0; const oublis = new Map();
  for (let j = depart + 1; j <= 31; j++) {
    le(j); for (const x of charges) if (!passe.has(x.id) && x.jour + retard[x.id] <= j) { passe.add(x.id); banque[x.compte] -= x.montant; } for (const x of revenus) if (!passe.has(x.id) && x.jour <= j) { passe.add(x.id); banque[x.compte] += x.montant; }
    for (let n = entre(0, 2); n--;) { const d = de(depenses), montant = entre(100, 9000); banque[d.compte] -= montant; reel.depense += montant; if (chance(0.35)) { oubli += montant; oublis.set(d.id, (oublis.get(d.id) || 0) + montant); } else if (chance(0.25) && j < 31) faits.push([d, montant, j]); else noter(d, montant, j, j, false); }
    if (chance(0.3) || j === 31) { if (faits.length) { for (const [d, m, k] of faits.splice(0)) noter(d, m, j, k, false); } recopier(j); if (chance(0.3)) { /* une dépense notée après coup, déjà dans le solde */ const d = de(depenses), i = M().depenses.find((x) => x.id === d.id), o = i.ops.find((y) => y.inclus && y.date < jourDe(j) && y.montant > 0); if (o) { faire("op-suppr", { e: d.id, v: o.id }); if (!M().depenses.find((x) => x.id === d.id).ops.some((y) => y.id === o.id)) { const avant = tous(M().depenses, (x) => Bu.depense(x)); noter(d, o.montant, j, +o.date.slice(8), true); assert.equal(tous(M().depenses, (x) => Bu.depense(x)), avant + o.montant); } } } }
  }
  const total = tous(CC, (c) => banque[c.id]), b = Etat.B(); assert.equal(oubli, 0, `foyer ${graine} : tout est rangé`); assert.equal(tous(M().depenses, (d) => Bu.depense(d)), reel.depense, `foyer ${graine} : dépensé`);
  assert.equal(b.finApres + b.resteBudgets, total, `foyer ${graine} : le reste, budgets mis à part, est le solde de la banque`); assert.equal(tous(b.parCompte, (c) => c.apres), b.finApres); return doute;
}
let hasard = 0; test.after?.(() => assert.ok(hasard <= 2, `${hasard} coïncidences`));
for (const comptes of [1, 2, 3]) test(`200 foyers vivent mars avec ${comptes} compte${comptes > 1 ? "s" : ""} : au 31, l'appli dit ce que dit la banque`, () => { for (let k = 1; k <= 200; k++) vivre(comptes * 1000 + k, { comptes }); });
