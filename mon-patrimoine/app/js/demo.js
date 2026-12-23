import { cleMois, moisVide } from "./calculs/budget.js";
// Un foyer inventé, pour essayer le parcours complet. Aucune donnée réelle.
export function exemple(e, id) {
  const cle = cleMois(), jour = new Date();
  const p1 = id(), c1 = id(), c2 = id();
  e.prenom = "Camille"; e.intro = true; e.parcours = "patrimoine"; e.courant = cle;
  e.personnes = [{ id: p1, nom: "Camille", couleur: 1 }];
  const L = (l) => l.map(([nom, icone, montant, plus = {}]) => ({ id: id(), nom, icone, montant, compte: c1, etat: "avenir", ...plus }));
  e.mois[cle] = {
    ...moisVide(cle),
    comptes: [{ id: c1, personne: p1, nom: "Compte courant", solde: 231000 }, { id: c2, personne: p1, nom: "Compte vacances", solde: 14000 }],
    charges: L([["Loyer", "house", 72000], ["Électricité, gaz", "zap", 6800], ["Internet", "wifi", 2999], ["Téléphone", "smartphone", 1299], ["Assurance auto", "car", 4100], ["Mutuelle", "heart-pulse", 3850], ["Streaming", "tv", 1399, { etat: "inclus" }]]),
    depenses: [["Courses", "shopping-cart", 38000, [6240, 4810]], ["Restaurant", "utensils", 9000, [2750]], ["Essence", "fuel", 11000, [5520]], ["Transport", "train-front", 2500, []], ["Loisirs", "ticket", 6000, [1800]], ["Autres dépenses", "package", 10000, [1450]]]
      .map(([nom, icone, budget, ops]) => ({ id: id(), nom, icone, budget, compte: c1, inclus: 0, ops: ops.map((montant) => ({ id: id(), montant, date: `${cle}-${String(Math.max(1, jour.getDate() - 1)).padStart(2, "0")}` })) })),
    revenus: L([["Salaire", "banknote", 218000, { etat: "inclus" }], ["Remboursement", "refresh-cw", 3500]]),
    matelas: 20000, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: Date.now(),
  };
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
