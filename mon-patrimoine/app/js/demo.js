import { cleMois, moisVide } from "./calculs/budget.js";
import { profil } from "./calculs/repartition.js";
// Un foyer inventé, pour essayer le parcours complet. Aucune donnée réelle.
export function exemple(e, id) {
  const cle = cleMois(), jour = new Date();
  const p1 = id(), c1 = id(), c2 = id();
  e.prenom = "Camille"; e.intro = true; e.parcours = "patrimoine"; e.courant = cle;
  e.personnes = [{ id: p1, nom: "Camille", couleur: 1 }];
  // Ce dont le jour est passé est coché : la démo reste crédible le 3 comme le 28, et le reste de fin de mois ne change pas.
  const L = (l) => l.map(([nom, icone, montant, plus = {}]) => ({ id: id(), nom, icone, montant, compte: c1, etat: plus.jour < jour.getDate() ? "passe" : "avenir", ...plus }));
  e.mois[cle] = {
    ...moisVide(cle),
    comptes: [{ id: c1, personne: p1, nom: "Compte courant", solde: 231000 }, { id: c2, personne: p1, nom: "Compte vacances", solde: 14000 }],
    charges: L([["Loyer", "house", 72000, { jour: 5 }], ["Électricité, gaz", "zap", 6800, { jour: 12 }], ["Internet", "wifi", 2999, { jour: 18 }], ["Téléphone", "smartphone", 1299, { jour: 20 }], ["Assurance auto", "car", 4100, { jour: 8 }], ["Mutuelle", "heart-pulse", 3850, { jour: 28 }], ["Streaming", "tv", 1399, { etat: "inclus" }]]),
    depenses: [["Courses", "shopping-cart", 38000, [6240, 4810]], ["Restaurant", "utensils", 9000, [2750]], ["Essence", "fuel", 11000, [5520]], ["Transport", "train-front", 2500, []], ["Loisirs", "ticket", 6000, [1800], { comptes: [c1, c2], parts: { [c1]: 4000, [c2]: 2000 } }], ["Autres dépenses", "package", 10000, [1450], { fin: true }]]
      .map(([nom, icone, budget, ops, plus]) => ({ id: id(), nom, icone, budget, compte: c1, ops: ops.map((montant) => ({ id: id(), montant, date: `${cle}-${String(Math.max(1, jour.getDate() - 1)).padStart(2, "0")}` })), ...plus })),
    revenus: L([["Salaire", "banknote", 218000, { etat: "inclus" }], ["Remboursement", "refresh-cw", 3500, { unefois: true }]]),
    matelas: 20000, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: Date.now(),
  };
  // Un profil équilibré, comme ses placements : livrets, fonds euros, actions, un peu de SCPI.
  e.reponses = { but: 3, secours: 3, chute: 3, revenus: 3, savoir: 3, choix: 1, dettes: 2 };
  e.profil = { ...profil(e.reponses), date: Date.now() };
  const A = (classe, nom, x) => ({ id: id(), classe, nom, enveloppe: null, plateforme: "", ...x });
  e.actifs = [
    A("livret-a", "Livret A", { valeur: 620000 }), A("ldds", "LDDS", { valeur: 180000 }),
    A("fonds-euros", "Fonds euros", { valeur: 540000, cout: 500000, enveloppe: "assurance-vie" }),
    A("etf", "ETF Monde", { quantite: 1420, prix: 612, prixAchat: 498, enveloppe: "pea" }),
    A("etf", "ETF marchés émergents", { quantite: 60, prix: 2480, prixAchat: 2610, enveloppe: "pea" }),
    A("scpi", "SCPI diversifiée", { valeur: 300000, cout: 300000 }), A("bitcoin", "Bitcoin", { valeur: 84000, cout: 61000, enveloppe: "crypto" }),
    A("voiture", "Voiture", { valeur: 750000 }), A("credit-auto", "Crédit auto", { valeur: 310000, mensualite: 14500 }),
  ];
  // Courbe d'exemple : une progression régulière avec quelques creux.
  const fin = 620000 + 180000 + 540000 + 869040 + 148800 + 300000 + 84000 + 750000 - 310000;
  e.histo = Array.from({ length: 13 }, (_, i) => { const d = new Date(jour.getFullYear(), jour.getMonth() - 12 + i, 1), n = Math.round(fin * (0.74 + (i / 12) * 0.25 + [0, .01, .02, 0, -.02, -.01, .01, .02, .015, 0, -.015, .005, 0][i])); return { d: `${cleMois(d)}-01`, net: n, brut: n + 310000 }; });
  e.objectifs = [{ id: id(), nom: "Voyage au Japon", icone: "plane", cible: 350000, deja: 120000 }];
  return e;
}
