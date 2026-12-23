// Profil de risque et répartition type. Ce sont des repères pédagogiques par profil, pas une recommandation personnelle.
export const QUESTIONS = [
  { id: "but", q: "Cet argent, c’est pour quand ?", aide: "L’horizon compte plus que tout le reste.", r: [["Moins de 2 ans", 0], ["2 à 5 ans", 1], ["5 à 10 ans", 3], ["Plus de 10 ans", 4]] },
  { id: "secours", q: "Ta voiture lâche demain. Tu as de quoi payer ?", aide: "Une réserve évite de vendre au pire moment.", r: [["Non, pas du tout", 0], ["Un mois de dépenses", 1], ["Trois mois de dépenses", 3], ["Six mois ou plus", 4]] },
  { id: "chute", q: "Tes 1 000 € deviennent 700 € en trois mois. Tu fais quoi ?", aide: "C’est déjà arrivé en bourse, et ça arrivera encore.", r: [["Je vends tout", 0], ["J’en vends un peu", 1], ["Je ne touche à rien", 3], ["J’en profite pour ajouter", 4]] },
  { id: "revenus", q: "Tes revenus des 12 prochains mois, tu les vois comment ?", aide: "", r: [["Très incertains", 0], ["Variables", 2], ["Plutôt stables", 3], ["Très stables", 4]] },
  { id: "savoir", q: "Un ETF, une obligation, une SCPI…", aide: "Pas de mauvaise réponse, on apprend en route.", r: [["Ça ne me dit rien", 0], ["J’en ai entendu parler", 1], ["Je sais expliquer", 3], ["J’en ai déjà", 4]] },
  { id: "choix", q: "Tu préfères quel placement ?", aide: "Sur un an, pour 1 000 € placés.", r: [["+20 € sûrs", 0], ["Entre −30 et +60 €", 1], ["Entre −120 et +180 €", 3], ["Entre −300 et +400 €", 4]] },
  { id: "dettes", q: "Tu rembourses un crédit conso ou un découvert ?", aide: "Rembourser un crédit cher rapporte souvent plus qu’un placement.", r: [["Oui, et ça pèse", 0], ["Oui, mais ça va", 2], ["Non", 4]] },
];

export const PROFILS = [
  { niveau: 1, nom: "Mode cocon", mot: "Prudent", texte: "Ta priorité : ne pas perdre. Tu acceptes que ça rapporte peu." },
  { niveau: 2, nom: "Mode balade", mot: "Tranquille", texte: "Tu avances doucement, avec une petite part qui peut bouger." },
  { niveau: 3, nom: "Mode rando", mot: "Équilibré", texte: "Ça monte, ça descend, et tu gardes le cap." },
  { niveau: 4, nom: "Mode grand large", mot: "Dynamique", texte: "Tu vises loin et tu sais que ça va secouer." },
  { niveau: 5, nom: "Mode fusée", mot: "Offensif", texte: "Tu cherches la performance longue et tu supportes de grosses chutes." },
];

export function profil(rep) {
  const n = QUESTIONS.length, score = QUESTIONS.reduce((t, q) => t + (rep[q.id] ?? 0), 0) / (n * 4);
  let niveau = Math.min(5, 1 + Math.floor(score * 5));
  const freins = [];
  // Des garde-fous passent avant le score : on n'expose pas un argent dont on aura besoin bientôt.
  const borne = (max, pourquoi) => { if (niveau > max) { niveau = max; freins.push(pourquoi); } };
  if (rep.but === 0) borne(1, "Tu en as besoin dans moins de 2 ans : on reste sur du disponible et sans risque.");
  if (rep.but === 1) borne(2, "Avec un horizon de 2 à 5 ans, on limite ce qui peut chuter.");
  if (rep.secours === 0) borne(2, "Pas encore d’épargne de secours : elle passe en premier.");
  if (rep.chute === 0) borne(2, "Une baisse te ferait vendre : mieux vaut peu d’actions.");
  if (rep.dettes === 0) borne(2, "Un crédit qui pèse se rembourse avant de prendre des risques.");
  return { niveau, score: Math.round(score * 100), freins, secours: (rep.secours ?? 0) < 3, dettes: rep.dettes === 0 };
}

export const POCHES = {
  livret: { nom: "Livret", support: "Livret A, LDDS ou LEP", enveloppe: "livret", classe: "livret-a", risque: 1, pourquoi: "Disponible tout de suite, capital garanti." },
  euros: { nom: "Fonds euros", support: "Fonds en euros", enveloppe: "assurance-vie", classe: "fonds-euros", risque: 1, pourquoi: "Capital garanti hors frais, un peu plus de rendement." },
  oblig: { nom: "Obligations", support: "ETF obligations d’État zone euro", enveloppe: "assurance-vie", classe: "obligations", risque: 2, pourquoi: "Des prêts à des États, moins agités que les actions." },
  scpi: { nom: "Immobilier", support: "SCPI diversifiée", enveloppe: "assurance-vie", classe: "scpi", risque: 3, pourquoi: "Des loyers sans gérer de locataire. Peu liquide." },
  monde: { nom: "Actions monde", support: "ETF Monde", enveloppe: "pea", classe: "etf", risque: 4, pourquoi: "Des centaines de grandes entreprises en une seule ligne." },
  emergents: { nom: "Actions émergentes", support: "ETF marchés émergents", enveloppe: "pea", classe: "etf", risque: 5, pourquoi: "Asie, Amérique latine : plus de croissance, plus de secousses." },
  or: { nom: "Or", support: "Or (ETC ou pièces)", enveloppe: "cto", classe: "or", risque: 3, pourquoi: "Ne verse rien, mais bouge différemment des actions." },
  crypto: { nom: "Crypto", support: "Bitcoin ou Ethereum", enveloppe: "crypto", classe: "bitcoin", risque: 5, pourquoi: "Très spéculatif : seulement ce que tu peux perdre." },
};

export const TYPES = {
  1: { livret: 60, euros: 40 },
  2: { livret: 30, euros: 40, monde: 20, oblig: 10 },
  3: { livret: 15, euros: 30, monde: 40, scpi: 10, or: 5 },
  4: { livret: 5, euros: 15, monde: 55, emergents: 10, scpi: 10, or: 5 },
  5: { euros: 5, monde: 65, emergents: 20, or: 5, crypto: 5 },
};

// Partage un montant (centimes) selon des poids, en euros entiers, au centime près sur le total.
export function partager(montant, lignes, pas = 100) {
  const W = lignes.reduce((t, l) => t + l.poids, 0);
  if (!W || montant <= 0) return lignes.map((l) => ({ ...l, montant: 0 }));
  const L = lignes.map((l) => { const brut = (montant * l.poids) / W, m = Math.floor(brut / pas) * pas; return { ...l, montant: m, _r: brut - m }; });
  let reste = montant - L.reduce((t, l) => t + l.montant, 0);
  for (const l of [...L].sort((a, b) => b._r - a._r)) { if (reste < pas) break; l.montant += pas; reste -= pas; }
  if (reste > 0) L.reduce((a, b) => (b.montant > a.montant ? b : a)).montant += reste;
  return L.map(({ _r, ...l }) => l);
}

const MINI = 1000; // sous 10 € par ligne, les frais et le suivi n'ont plus de sens

export function repartir(montant, p) {
  let poids = { ...TYPES[p.niveau] };
  if (p.secours) { // l'épargne de secours d'abord : la moitié au moins va au livret
    const autres = Object.entries(poids).filter(([k]) => k !== "livret"), T = autres.reduce((t, [, v]) => t + v, 0);
    const livret = Math.max(50, poids.livret || 0);
    poids = { livret, ...Object.fromEntries(autres.map(([k, v]) => [k, (v / T) * (100 - livret)])) };
  }
  let lignes = Object.entries(poids).map(([k, v]) => ({ id: k, ...POCHES[k], poids: v })).sort((a, b) => b.poids - a.poids);
  for (;;) {
    const L = partager(montant, lignes);
    if (lignes.length < 2 || L.every((l) => l.montant >= MINI)) return L;
    lignes = lignes.slice(0, -1); // la plus petite poche rejoint les autres
  }
}

export const ecart = (plan) => plan.montant - plan.lignes.reduce((t, l) => t + (l.montant || 0), 0);

// Tombe juste sans toucher aux lignes fixées à la main ni à celles déjà faites.
export function ajuster(plan) {
  const libres = plan.lignes.filter((l) => !l.fixe && !l.fait), pris = plan.lignes.filter((l) => l.fixe || l.fait).reduce((t, l) => t + l.montant, 0);
  const reste = plan.montant - pris;
  if (!libres.length || reste < 0) return plan;
  const parts = partager(reste, libres.map((l) => ({ ...l, poids: l.poids || l.montant || 1 })));
  return { ...plan, lignes: plan.lignes.map((l) => parts.find((x) => x.id === l.id) || l) };
}

export const moinsCheres = (plateformes, enveloppe, n = 3) => plateformes
  .filter((p) => p.enveloppes.includes(enveloppe))
  .sort((a, b) => (a.coutAn ?? 1e9) - (b.coutAn ?? 1e9)).slice(0, n);
