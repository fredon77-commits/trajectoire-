import { somme } from "./budget.js";
import { CLASSES } from "../contenu/classes.js";

const PAR_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export const classeDe = (a) => PAR_ID[a.classe] || PAR_ID.autre;

// Un actif se renseigne de deux façons : une valeur globale, ou une quantité avec un prix.
export function mesurer(a) {
  const q = a.quantite;
  const parPrix = q > 0 && a.prix !== null && a.prix !== undefined;
  const valeur = parPrix ? Math.round(q * a.prix) : a.valeur || 0;
  const cout = q > 0 && a.prixAchat ? Math.round(q * a.prixAchat) : a.cout || null;
  const gain = cout === null || classeDe(a).dette ? null : valeur - cout;
  return { valeur, cout, gain, pct: gain === null || !cout ? null : (gain / cout) * 100 };
}

export function synthese(actifs) {
  const lignes = actifs.map((a) => ({ a, c: classeDe(a), ...mesurer(a) }));
  const biens = lignes.filter((l) => !l.c.dette), dettes = lignes.filter((l) => l.c.dette);
  const brut = somme(biens, (l) => l.valeur), dette = somme(dettes, (l) => l.valeur);
  const connus = biens.filter((l) => l.gain !== null), cout = somme(connus, (l) => l.cout), gain = somme(connus, (l) => l.gain);
  const groupes = {};
  for (const l of biens) (groupes[l.c.groupe] ??= { id: l.c.groupe, valeur: 0, lignes: [] }), groupes[l.c.groupe].valeur += l.valeur, groupes[l.c.groupe].lignes.push(l);
  const parGroupe = Object.values(groupes).sort((x, y) => y.valeur - x.valeur).map((g) => ({ ...g, part: brut ? (g.valeur / brut) * 100 : 0 }));
  const place = biens.filter((l) => l.c.risque), base = somme(place, (l) => l.valeur);
  return {
    brut, dette, net: brut - dette, lignes, dettes, parGroupe,
    financier: somme(biens.filter((l) => l.c.financier), (l) => l.valeur),
    disponible: somme(biens.filter((l) => l.c.dispo === "immediate"), (l) => l.valeur),
    gain: connus.length ? gain : null, pct: connus.length && cout ? (gain / cout) * 100 : null, connus: connus.length,
    risque: base ? somme(place, (l) => l.valeur * l.c.risque) / base : null,
  };
}

// Points d'attention : des constats, jamais des ordres d'achat ou de vente.
export function constats(s, depensesMois) {
  const L = [];
  if (!s.brut) return L;
  const mois = depensesMois ? s.disponible / depensesMois : null;
  if (mois !== null) L.push(mois < 3
    ? { ton: "alerte", titre: "Épargne de secours légère", texte: `Tu as de quoi tenir ${mois < 1 ? "moins d’un mois" : `environ ${Math.floor(mois)} mois`} sans revenu. Le repère courant est de 3 à 6 mois.` }
    : { ton: "ok", titre: "Épargne de secours en place", texte: `Environ ${Math.floor(mois)} mois de dépenses disponibles tout de suite.` });
  const gros = [...s.lignes].filter((l) => !l.c.dette).sort((a, b) => b.valeur - a.valeur)[0];
  const part = gros ? (gros.valeur / s.brut) * 100 : 0;
  if (part > 50 && s.lignes.length > 1) L.push({ ton: "alerte", titre: "Une ligne pèse lourd", texte: `${gros.a.nom} représente ${part < 100 ? Math.min(99, Math.round(part)) : 100} % de tes biens. Si elle baisse, tout baisse.` });
  const crypto = s.parGroupe.find((g) => g.id === "crypto");
  if (crypto && s.financier && crypto.valeur / s.financier > 0.1) L.push({ ton: "alerte", titre: "Beaucoup de crypto", texte: `${Math.round((crypto.valeur / s.financier) * 100)} % de ton capital financier est en crypto, l’un des placements qui bougent le plus.` });
  if (s.dette && s.brut) { const e = (s.dette / s.brut) * 100; if (e > 60) L.push({ ton: "alerte", titre: "Endettement élevé", texte: `Tes crédits représentent ${Math.round(e)} % de tes biens.` }); }
  if (s.parGroupe.length >= 4 && part < 40) L.push({ ton: "ok", titre: "Bonne variété", texte: `Ton patrimoine est réparti sur ${s.parGroupe.length} familles différentes.` });
  return L;
}

// Une photo par jour au plus, pour tracer la courbe.
export function archiver(historique, s, jour) {
  const point = { d: jour, net: s.net, brut: s.brut };
  const reste = historique.filter((h) => h.d !== jour);
  return [...reste, point].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-730);
}
