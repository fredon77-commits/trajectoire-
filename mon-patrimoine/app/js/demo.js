import { cleMois, decaler, finDuMois, moisVide } from "./calculs/budget.js";
import { patrimoineExemple } from "./demo-patrimoine.js";
// Ses achats d'un mois ordinaire, inventés : jour, catégorie, ce que c'est, combien. Les trois mois d'avant en sont des variantes, pour que « Mes chiffres » ait de quoi raconter.
const ACHATS = [[2, "Courses", "Supermarché", 7240], [3, "Restaurant", "Boulangerie", 640], [5, "Essence", "Station-service", 5210], [6, "Courses", "Marché", 2380], [7, "Loisirs", "Cinéma", 1190], [8, "Autres dépenses", "Pharmacie", 1435], [9, "Courses", "Supermarché", 6815], [11, "Restaurant", "Le petit bistrot", 2350], [12, "Transport", "Billet de train", 1980], [13, "Courses", "Marché", 1960], [14, "Restaurant", "Boulangerie", 580], [16, "Courses", "Supermarché", 7490], [17, "Autres dépenses", "Cadeau", 2990], [19, "Essence", "Station-service", 4870], [20, "Courses", "Marché", 2240], [21, "Loisirs", "Piscine", 1250], [23, "Courses", "Supermarché", 6130], [24, "Restaurant", "Pizzeria", 2780], [25, "Autres dépenses", "Coiffeur", 2800], [27, "Loisirs", "Librairie", 1590], [28, "Restaurant", "Boulangerie", 610]];
const AVANT = [{ n: 3, f: 0.93, sans: [16, 19], solde: 212000, mis: 25000 }, { n: 2, f: 1.12, sans: [7], solde: 226000, mis: 15000 }, { n: 1, f: 1.01, sans: [11, 14], solde: 219000, mis: 22000 }];
function moisAvant(e, id, D) {
  for (const { n, f, sans, solde, mis } of AVANT) {
    const cle = decaler(D.cle, -n), der = +finDuMois(cle).slice(8), le = (j) => `${cle}-${String(Math.min(j, der)).padStart(2, "0")}`, vecu = (x) => ({ ...x, id: id(), etat: null });
    e.mois[cle] = {
      ...moisVide(cle), comptes: D.comptes.map((c, i) => ({ ...c, solde: i ? c.solde : solde, soldeLe: le(1) })), charges: D.charges.map(vecu), revenus: D.revenus.filter((r) => !r.unefois).map((r) => ({ ...vecu(r), etat: "inclus" })),
      depenses: D.depenses.map((d) => {
        const ops = ACHATS.filter((a) => a[1] === d.nom && !sans.includes(a[0])).map(([j, , note, v], i) => ({ id: id(), montant: Math.round((v * f + ((i * 137 + n * 61) % 240)) / 5) * 5, date: le(j + (i % 2 ? n - 2 : 0)), note }));
        return { ...d, ops, budget: Math.ceil(ops.reduce((t, o) => t + o.montant, 0) / 500) * 500 }; // tout ce qui était prévu a été noté
      }),
      versements: [{ id: id(), montant: mis, date: le(6) }], matelas: D.matelas, etapes: { ...D.etapes }, genere: new Date(`${le(1)}T09:00:00`).getTime(),
    };
  }
}
// Un foyer inventé, pour essayer le parcours complet. Aucune donnée réelle.
export function exemple(e, id) {
  const cle = cleMois(), jour = new Date();
  const p1 = id(), c1 = id(), c2 = id();
  e.prenom = "Camille"; e.intro = true; e.parcours = "patrimoine"; e.courant = cle;
  e.personnes = [{ id: p1, nom: "Camille", couleur: 1 }];
  // Dès le 10, ses achats sont répartis depuis le début du mois. Avant, les quelques premiers datent d'hier.
  const quand = jour.getDate(), faits = (nom, ops) => (quand < 10 ? ops.map((montant) => ({ id: id(), montant, date: `${cle}-${String(Math.max(1, quand - 1)).padStart(2, "0")}` })) : ACHATS.filter((a) => a[1] === nom && a[0] < quand).map(([j, , note, montant]) => ({ id: id(), montant, note, date: `${cle}-${String(j).padStart(2, "0")}` })));
  // Ce dont le jour est passé est coché : la démo reste crédible le 3 comme le 28, et le reste de fin de mois ne change pas.
  const L = (l) => l.map(([nom, icone, montant, plus = {}]) => ({ id: id(), nom, icone, montant, compte: c1, etat: plus.jour < jour.getDate() ? "passe" : "avenir", ...plus }));
  e.mois[cle] = {
    ...moisVide(cle),
    comptes: [{ id: c1, personne: p1, nom: "Compte courant", solde: 231000 }, { id: c2, personne: p1, nom: "Compte vacances", solde: 14000 }],
    charges: L([["Loyer", "house", 72000, { jour: 5 }], ["Électricité, gaz", "zap", 6800, { jour: 12 }], ["Internet", "wifi", 2999, { jour: 18 }], ["Téléphone", "smartphone", 1299, { jour: 20 }], ["Assurance auto", "car", 4100, { jour: 8 }], ["Mutuelle", "heart-pulse", 3850, { jour: 28 }], ["Streaming", "tv", 1399, { etat: "inclus" }]]),
    depenses: [["Courses", "shopping-cart", 38000, [6240, 4810]], ["Restaurant", "utensils", 9000, [2750]], ["Essence", "fuel", 11000, [5520]], ["Transport", "train-front", 2500, []], ["Loisirs", "ticket", 6000, [1800], { comptes: [c1, c2], parts: { [c1]: 4000, [c2]: 2000 } }], ["Autres dépenses", "package", 10000, [1450], { fin: true }]]
      .map(([nom, icone, budget, ops, plus]) => ({ id: id(), nom, icone, budget, compte: c1, ops: faits(nom, ops), ...plus })),
    revenus: L([["Salaire", "banknote", 218000, { jour: 1, etat: "inclus" }], ["Remboursement", "refresh-cw", 3500, { unefois: true }]]),
    matelas: 20000, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: Date.now(),
  };
  moisAvant(e, id, e.mois[cle]);
  patrimoineExemple(e, id, jour);
  return e;
}
