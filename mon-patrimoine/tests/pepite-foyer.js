// Un foyer de deux personnes et cinq comptes, le 8 janvier 2027 : Camille (courant, sorties), Léo (courant, auto) et le compte joint. Tout est inventé.
// À charger avant tout le reste : la date du test est fixée ici.
import { mock } from "node:test"; mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 8, 19, 30) });
const { E, M, monde } = await import("./pepite-aide.js"), { mettreComptes } = await import("../app/js/calculs/budget.js"), { enregistrer } = await import("../app/js/etat.js");
const L = (id, nom, montant, compte, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte, ...o }), O = (id, montant, compte, o = {}) => ({ id, montant, note: "", date: "2027-01-03", compte, inclus: true, ...o });
export function foyer(parcours = "epargne") {
  monde("couple", parcours); const x = E(), m = M(); x.prenom = "Camille"; x.personnes = [{ id: "p1", nom: "Camille", couleur: 1 }, { id: "p2", nom: "Léo", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }];
  m.comptes = [["cc", "p1", "Compte courant", 261700], ["cs", "p1", "Compte sorties", 28600], ["cl", "p2", "Compte courant", 199200], ["ca", "p2", "Compte auto", 31800], ["cj", "p3", "Compte joint", 108500]].map(([id, personne, nom, solde]) => ({ id, personne, nom, solde, soldeLe: "2027-01-01" }));
  m.charges = [L("h1", "Netflix", 1400, "cj", { jour: 22 }), L("h2", "Loyer", 89000, "cj", { jour: 5, etat: "inclus" }), L("h3", "Électricité, gaz", 7800, "cj", { jour: 10 }), L("h4", "Internet", 2900, "cj", { jour: 12 }), L("h5", "Crédit auto", 18900, "ca", { jour: 10 }), L("h6", "Assurance auto", 5400, "ca", { jour: 8 }), L("h7", "Forfait tel", 1200, "cc", { jour: 15 }), L("h8", "Téléphone Léo", 1600, "cl", { jour: 20 })];
  const P = (id, nom, budget, comptes, ops = [], o = {}) => mettreComptes({ id, nom, icone: "tag", budget, compte: comptes[0], ops, ...o }, comptes);
  m.depenses = [P("d1", "Courses", 48000, ["cj", "cc", "cl"], [O("o1", 6240, "cj"), O("o2", 990, "cj", { note: "Picard" })]), P("d2", "Restaurant", 16000, ["cs", "cl"], [O("o3", 2400, "cs"), O("o4", 2400, "cl", { note: "Resto part de Léo", date: "2027-01-06" })]), P("d3", "Essence", 12000, ["ca"], [O("o5", 4500, "ca")]), P("d4", "Autres dépenses", 10000, ["cc"], [O("o6", 2200, "cc", { note: "Ciné" })], { fin: true })];
  m.revenus = [L("r1", "Salaire", 195000, "cc", { jour: 28, etat: "inclus" }), L("r2", "Paye Léo", 172000, "cl", { jour: 31, etat: "inclus" })]; m.versements = []; m.virementsFaits = []; m.matelas = 30000; return x;
}
