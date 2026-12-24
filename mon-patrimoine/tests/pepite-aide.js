// Ce qu'il faut pour essayer Pépite sans écran : un faux téléphone et des mondes tout prêts. Tout est inventé.
const mem = {}; Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } });
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: true });
globalThis.document ??= { addEventListener() {}, documentElement: { toggleAttribute() {}, setAttribute() {}, dataset: {} }, querySelector: () => null, getElementById: () => null };
const etat = await import("../app/js/etat.js"), { cleMois, mettreComptes } = await import("../app/js/calculs/budget.js");
export const E = () => etat.E, M = () => etat.M(), CLE = cleMois();
export const propres = (s) => String(s ?? "").replace(/[\u00a0\u202f]/g, " ");
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o }), P = (id, nom, budget, o = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: [], ...o });
/** vide : rien n'est rempli. simple : un compte, un mois généré. couple : trois comptes, deux personnes. riche : le parcours complet. */
export function monde(quoi = "simple", parcours = quoi === "riche" ? "patrimoine" : "epargne") {
  const x = etat.neuf(); x.parcours = parcours; x.intro = true; x.abo = { ...x.abo, actif: true, source: "simulation" }; x.personnes = [{ id: "p1", nom: "Moi", couleur: 1 }];
  const m = { cle: CLE, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], matelas: null, etapes: {}, genere: null, plan: null };
  if (quoi !== "vide") {
    m.comptes[0].solde = 90000; m.charges = [L("c1", "Loyer", 60000, { etat: "inclus" }), L("c2", "Internet", 2500, { jour: 28 }), L("c3", "Électricité, gaz", 8000)]; m.revenus = [L("r1", "Salaire", 180000, { etat: "inclus", icone: "banknote" }), L("r2", "CAF", 20000)];
    m.depenses = [P("d1", "Courses", 40000, { ops: [{ id: "o1", montant: 4200, note: "", date: `${CLE}-01` }] }), P("d2", "Restaurant", 10000), P("d3", "Essence", 12000), P("d4", "Autres dépenses", 5000, { fin: true })]; m.matelas = 20000; m.etapes = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }; m.genere = 1;
  }
  if (quoi === "couple") {
    x.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }]; m.comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 90000 }, { id: "cn", personne: "p2", nom: "Compte courant", solde: 70000 }, { id: "cj", personne: "p3", nom: "Compte joint", solde: 50000 }];
    m.depenses = m.depenses.map((d) => mettreComptes(d, ["cj"]));
  }
  if (quoi === "riche") {
    const a = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
    x.actifs = [a("a1", "livret-a", "Livret A", { valeur: 300000 }), a("a2", "etf", "ETF Monde", { quantite: 10, prix: 50000, prixAchat: 40000, enveloppe: "pea" }), a("a3", "bitcoin", "Bitcoin", { quantite: 0.05, prix: 6000000, prixAchat: 5000000, enveloppe: "crypto" })];
    m.plan = { lignes: [{ id: "l1", nom: "Livret A", montant: 10000, enveloppe: "livret", classe: "livret-a", fait: false }, { id: "l2", nom: "ETF Monde", montant: 20000, enveloppe: "pea", classe: "etf", fait: false }] };
  }
  x.mois = { [CLE]: m }; etat.remplacer(x); etat.E.courant = CLE; return etat.E;
}
