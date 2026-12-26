// Les foyers inventés des essais simulés, et ce qu'une conversation y a vraiment écrit, en mots courts. Tout est inventé.
import { E, M, CLE, feuilleValidee, figer, monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
import { mettreComptes, comptesDe, partsDe, estPassee } from "../app/js/calculs/budget.js";
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o });
const A = (id, classe, nom, valeur, o = {}) => ({ id, classe, nom, valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
/** mois : rien n'est encore passé. pro : un compte Perso, un compte Pro. joint : Nadia tient l'appli, avec Karim et un compte joint. etu : une étudiante. interim : un seul revenu, l'intérim. poches : des livrets et des enveloppes. nu : un patrimoine vide. paye : le salaire est déjà arrivé. dubois : BNP et Revolut, deux clients attendus. uber : 4 200 € attendus d'un seul nom. etapes : l'étape des revenus est ouverte. double : deux fois le même pain. */
export const MONDES = {
  mois(p = "epargne") { monde("simple", p); const m = M(); m.comptes[0].solde = 120000; m.charges = [L("c1", "Loyer", 60000, { jour: 5 }), L("c2", "Internet", 2500, { jour: 28 }), L("c3", "Électricité, gaz", 8000), L("c4", "Mutuelle", 4800), L("c5", "Crédit immobilier", 85000, { jour: 5 })]; m.revenus = [L("r1", "Salaire", 180000), L("r2", "CAF", 20000), L("r3", "Pension", 30000)]; },
  budget: () => MONDES.mois("budget"),
  pro() { monde("simple", "epargne"); const m = M(); m.comptes = [{ id: "cp", personne: "p1", nom: "Perso", solde: 150000 }, { id: "cq", personne: "p1", nom: "Pro", solde: 400000 }]; m.charges = []; m.revenus = []; m.depenses = m.depenses.map((d) => mettreComptes(d, ["cp"])); },
  joint(p = "epargne") { monde("couple", p); const x = E(); x.personnes[0].nom = x.prenom = "Nadia"; x.personnes[1].nom = "Karim"; M().charges = M().charges.map((c) => ({ ...c, compte: "cj" })); },
  etu() { monde("simple", "budget"); M().revenus = [L("r1", "Bourse d’études", 46700), L("r2", "Salaire", 38000)]; },
  interim() { monde("simple", "budget"); M().revenus = [L("r1", "Paye intérim", 51200), L("r2", "CAF", 20000)]; },
  poches() { MONDES.mois("patrimoine"); M().revenus[0].montant = 365000; E().actifs = [A("a1", "livret-a", "Livret A", 300000), A("a2", "lep", "LEP", 760000), A("a3", "pea", "PEA (montant global)", 124000, { enveloppe: "pea" }), A("a4", "assurance-vie", "Assurance vie", 1000000, { enveloppe: "assurance-vie" }), A("a5", "pee", "PEE", 200000)]; },
  nu() { MONDES.mois("patrimoine"); },
  paye() { MONDES.mois(); Object.assign(M().revenus[0], { etat: "passe", jour: 3 }); },
  dubois() { MONDES.mois(); const m = M(); m.comptes = [{ id: "bn", personne: "p1", nom: "BNP", solde: 60000 }, { id: "rv", personne: "p1", nom: "Revolut", solde: 20000 }]; m.charges = []; m.depenses = m.depenses.map((d) => mettreComptes(d, ["bn"])); m.revenus = [L("r1", "M. Dubois", 9600, { compte: "bn" }), L("r2", "Mme Cohen", 26010, { compte: "bn" })]; },
  uber() { MONDES.mois("budget"); M().revenus = [L("r1", "Uber", 420000)]; },
  etapes() { MONDES.mois("budget"); const m = M(); m.genere = null; m.etapes = { comptes: 1, charges: 1, depenses: 1 }; },
  double() { MONDES.mois(); M().depenses[0].ops = [["o1", 1200, "Pain", 10], ["o2", 1200, "Pain", 10], ["o3", 4200, "", 4]].map(([id, montant, note, j]) => ({ id, montant, note, date: `${CLE}-${String(j).padStart(2, "0")}` })); },
};
Object.assign(MONDES, {
  retraite() { MONDES.mois("budget"); const m = M(); m.comptes[0].nom = "La Poste"; m.comptes[0].solde = 86000; m.charges = [L("c1", "Loyer", 45000, { jour: 5 }), L("c2", "Mutuelle", 6500), L("c3", "Électricité", 4800)]; m.revenus = [L("r1", "Retraite", 118000, { jour: 9 }), L("r2", "Retraite complémentaire", 31200, { jour: 1 })]; for (const d of m.depenses) d.ops = []; },
  posee() { MONDES.retraite(); const m = M(); for (const x of [...m.charges, ...m.revenus]) x.etat = "passe"; },
  arrivees() { MONDES.mois("budget"); const m = M(); m.genere = null; m.etapes = { comptes: 1, charges: 1, depenses: 1 }; m.revenus = [L("r1", "Paye", 165000, { etat: null, jour: 1 }), L("r2", "Allocations", 48000, { etat: null, jour: 1 })]; },
  seule() { MONDES.arrivees(); M().revenus.pop(); },
  tourne() { MONDES.mois("budget"); const x = E(), m = M(), cle = (([a, n]) => (n === 1 ? `${a - 1}-12` : `${a}-${String(n - 1).padStart(2, "0")}`))(CLE.split("-").map(Number)); m.cle = cle; for (const d of m.depenses) d.ops = []; x.mois = { [cle]: m }; x.courant = cle; },
  vierge() { monde("vide", "budget"); },
});
/** L'écran sous la conversation, quand il compte. */
const SOUS = { etapes: { page: "etape", etape: "revenus" } };
const eu = (c) => (c === null || c === undefined ? "vide" : String(c / 100));
const photo = () => structuredClone({ m: M(), a: E().actifs });
/** Ce qui a changé entre deux photos : « payé 60 Courses @cc », « Salaire 1720 arrivé », « LEP 7650 », « rien ». */
function bouge(a, b) {
  const R = [], seul = b.m.comptes.length === 1, sur = (c) => (seul ? "" : ` @${c}`), suivi = (l, genre) => {
    for (const y of b.m[l]) { const x = a.m[l].find((z) => z.id === y.id), etat = estPassee(y) && !y.auto ? (l === "revenus" ? " arrivé" : " passée") : " à venir";
      if (!x) { R.push(`${genre} ${y.nom} ${eu(y.montant)}${etat}${y.jour ? ` j${y.jour}` : ""}${sur(y.compte)}${y.unefois ? " une fois" : ""}`); continue; }
      const d = [x.nom !== y.nom && `> ${y.nom}`, x.montant !== y.montant && eu(y.montant), (estPassee(x) !== estPassee(y) || (x.etat === null && y.etat)) && etat.trim(), x.jour !== y.jour && `j${y.jour}`, x.compte !== y.compte && `@${y.compte}`].filter(Boolean); if (d.length) R.push(`${x.nom} ${d.join(" ")}`); }
    for (const x of a.m[l]) if (!b.m[l].some((y) => y.id === x.id)) R.push(`supprimé ${x.nom}`);
  };
  suivi("charges", "charge"); suivi("revenus", "revenu"); const vues = new Set();
  for (const y of b.m.depenses) {
    const x = a.m.depenses.find((z) => z.id === y.id), P = (d) => (comptesDe(d).length > 1 ? ` (${comptesDe(d).map((c) => `${c} ${eu(partsDe(d)[c])}`).join(", ")})` : sur(comptesDe(d)[0]));
    if (!x || x.budget !== y.budget || P(x) !== P(y)) R.push(`budget ${y.nom} ${eu(y.budget)}${P(y)}`);
    for (const o of y.ops) { vues.add(o.id); const v = a.m.depenses.flatMap((d) => d.ops.map((p) => ({ ...p, d }))).find((p) => p.id === o.id), dit = (p, d) => `${eu(p.montant)} ${d.nom}${sur(p.compte ?? d.compte)}`; if (!v) R.push(`payé ${dit(o, y)}${o.date === b.jour ? "" : ` le ${+o.date.slice(8)}`}`); else if (dit(v, v.d) !== dit(o, y)) R.push(`corrigé ${dit(o, y)}`); }
  }
  for (const d of a.m.depenses) for (const o of d.ops) if (!vues.has(o.id)) R.push(`retiré ${eu(o.montant)} ${d.nom}`);
  for (const y of b.m.comptes) { const x = a.m.comptes.find((z) => z.id === y.id); if (!x) R.push(`compte ${y.nom} ${eu(y.solde)}`); else if (x.solde !== y.solde && !(feuilleValidee.dits && !feuilleValidee.dits.includes(y.id)) && !(b.m.virementsFaits.length > a.m.virementsFaits.length)) R.push(`solde${sur(y.id)} ${eu(y.solde)}`); }
  for (const v of b.m.virementsFaits.slice(a.m.virementsFaits.length)) R.push(`virement ${eu(v.montant)} ${v.de}>${v.vers}`);
  if (a.m.matelas !== b.m.matelas) R.push(`matelas ${eu(b.m.matelas)}`); for (const v of b.m.versements.slice(a.m.versements.length)) R.push(`versé ${eu(v.montant)} ${v.nom}`);
  for (const y of b.a) { const x = a.a.find((z) => z.id === y.id), v = y.valeur === null ? `q${y.quantite}` : eu(y.valeur); if (!x) R.push(`actif ${y.classe} « ${y.nom} » ${v}`); else if (x.valeur !== y.valeur || x.quantite !== y.quantite) R.push(`${x.nom} ${v}`); }
  for (const x of a.a) if (!b.a.some((y) => y.id === x.id)) R.push(`supprimé ${x.nom}`);
  return R;
}
/** Joue « phrase / phrase / >bouton » dans un foyer. « oui » est dit si une carte attend à la fin. Rend { ecrit, dit, attend, carte }. */
export async function jouer(foyer, phrases) {
  MONDES[foyer](); figer(); feuilleValidee.dits = null; const a = photo(), f = fil(SOUS[foyer] || {}); let dit = "";
  for (const p of phrases.split(" / ")) dit = p.startsWith(">") ? f.toucher(p.slice(1)) : await f.parle(p);
  if (foyer === "tourne") return { dit, attend: f.attend(), carte: /^carte/.test(f.attend()), avant: [], ecrit: Object.values(E().mois).flatMap((m) => m.depenses.flatMap((d) => d.ops.map((o) => `payé ${eu(o.montant)} ${d.nom} ${m.cle === CLE ? "ce mois" : "avant"}`))) };
  const attend = f.attend(), carte = /^carte/.test(attend), avant = bouge(a, { ...photo(), jour: `${CLE}-${String(new Date().getDate()).padStart(2, "0")}` }); if (carte) await f.parle("oui");
  return { dit, attend, carte, avant, ecrit: bouge(a, { ...photo(), jour: `${CLE}-${String(new Date().getDate()).padStart(2, "0")}` }) };
}
/** « a + b », « ?question qui attend », « :ce qu'elle répond », ou plusieurs à la fois séparés par « && ». Rend "" si tout va. */
export function juge(r, attendu) {
  for (const x of attendu.split(" && ")) {
    if (x === "carte") { if (!r.carte || r.avant.length) return `pas de carte, écrit « ${r.avant.join(" + ") || "rien"} »`; continue; }
    if (x.startsWith("?")) { if (!r.attend || r.carte || !new RegExp(x.slice(1), "i").test(r.attend)) return `question « ${r.attend} »`; } else if (x.startsWith(":")) { if (!new RegExp(x.slice(1), "is").test(r.dit)) return `dit « ${r.dit.slice(0, 160)} »`; } else if (x.startsWith("!")) { if (new RegExp(x.slice(1), "is").test(r.dit)) return `dit « ${r.dit.slice(0, 160)} »`; }
    else { const V = x === "rien" ? [] : x.split(" + ").sort(), T = [...r.ecrit].sort(); if (V.join(" + ") !== T.join(" + ")) return `écrit « ${T.join(" + ") || "rien"} »${r.attend && !r.carte ? `, attend « ${r.attend} »` : T.length ? "" : `, dit « ${r.dit.slice(0, 120)} »`}`; }
  } return "";
}
const J = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getDate(); }, NOMS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], ce = +CLE.slice(5) - 1;
/** Hier, jeudi dernier, ce mois-ci et celui d'avant, au jour où l'essai tourne. */
export const datee = (t) => t.replace(/JAUJ/g, `j${new Date().getDate()}`).replace(/HIER/g, `le ${J(1)}`).replace(/JEUDI/g, `le ${J((new Date().getDay() + 3) % 7 || 7)}`).replace(/MOISCI/g, NOMS[ce]).replace(/MOISAVANT/g, NOMS[(ce + 11) % 12]);
