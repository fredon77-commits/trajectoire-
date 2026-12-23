// Profil de risque et répartition type. Ce sont des repères pédagogiques par profil, pas une recommandation personnelle.
import { somme } from "./budget.js";
import { pocheDe, classeSupport } from "./patrimoine.js";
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
  if (rep.but === 0) borne(1, "Tu en as besoin dans moins de 2 ans : on reste sur du disponible, sans risque de perte.");
  if (rep.but === 1) borne(2, "Avec un horizon de 2 à 5 ans, on limite ce qui peut chuter.");
  if (rep.secours === 0) borne(2, "Pas encore d’épargne de secours : elle passe en premier.");
  if (rep.chute === 0) borne(2, "Une baisse te ferait vendre : mieux vaut peu d’actions.");
  if (rep.dettes === 0) borne(2, "Un crédit qui pèse se rembourse avant de prendre des risques.");
  if (rep.choix === 0) borne(2, "Tu préfères un gain petit mais sûr : on limite ce qui peut baisser.");
  if (rep.choix === 1) borne(3, "Tu acceptes de petites baisses, pas les grosses.");
  if (rep.chute === 1) borne(3, "Une forte baisse te ferait vendre une partie : on garde de l’équilibre.");
  if (rep.savoir === 0) borne(3, "Tu découvres les placements : on évite les profils les plus agités.");
  if (rep.savoir === 1) borne(4, "Le profil le plus agité attend que ces placements te soient familiers.");
  if (rep.chute !== 4 || rep.choix !== 4) borne(4, "Le profil le plus agité est réservé à ceux qui acceptent les plus fortes baisses.");
  return { niveau, score: Math.round(score * 100), freins, secours: (rep.secours ?? 0) < 3, dettes: rep.dettes === 0, court: rep.but === 0 };
}

export const POCHES = {
  dette: { nom: "Crédit à rembourser", support: "Remboursement de ton crédit cher", enveloppe: "autre", classe: null, risque: 1, pourquoi: "Ce que tu rembourses ne coûte plus d’intérêts. Demande avant à ton organisme s’il y a des frais." },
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
const parPoids = (L) => [...L].sort((a, b) => b.poids - a.poids);
// Partage sans miettes : la plus petite poche rejoint les autres tant qu'une ligne ferait moins de 10 €.
function tasser(montant, lignes) {
  for (let L = parPoids(lignes); ; L = L.slice(0, -1)) { const P = partager(montant, L); if (L.length < 2 || P.every((l) => l.montant >= MINI)) return P; }
}

const NOMS_PARTS = { actions: "La bourse", scpi: "L’immobilier", euros: "Le fonds euros", oblig: "Les obligations", or: "L’or", crypto: "La crypto" };
const FAMILLE = (k) => (k === "monde" || k === "emergents" ? "actions" : k);
// La répartition type, adaptée à ce que la personne a déjà. x vient de existant(). Une part retirée va vers plus calme, jamais vers plus risqué.
export function adapter(p, x = null) {
  const type = p.court ? { livret: 100 } : TYPES[p.niveau], notes = [], X = x || { parts: {}, places: [], secours: null, dettes: 0 };
  let poids = { ...type };
  const secoursFait = X.secours !== null && X.secours >= 3;
  if (p.secours && !secoursFait && !p.court) { // l'épargne de secours d'abord : la moitié au moins va au livret
    const autres = Object.entries(poids).filter(([k]) => k !== "livret"), T = somme(autres, ([, v]) => v), livret = Math.max(50, poids.livret || 0);
    poids = { livret, ...Object.fromEntries(autres.map(([k, v]) => [k, (v / T) * (100 - livret)])) };
    notes.push("Ton épargne de secours passe en premier : la moitié au moins va sur un livret.");
  }
  // Les livrets : pleins, ou déjà assez garnis pour les coups durs.
  const libres = X.places.filter((l) => l.reste >= MINI), pleins = X.places.filter((l) => l.reste < MINI), bloque = {};
  let livret = { reste: X.places.length ? somme(libres, (l) => l.reste) : Infinity };
  if (pleins.length && !libres.length) bloque.livret = "Tes livrets sont pleins : je n’y renvoie rien.";
  else if (pleins.length) livret = { reste: libres[0].reste, support: libres[0].nom + (libres[0].de ? ` de ${libres[0].de}` : ""), classe: libres[0].classe, qui: libres[0].qui };
  if (secoursFait && !p.court) bloque.livret ??= `Tu as déjà environ ${Math.floor(X.secours)} mois de dépenses disponibles : je n’en remets pas sur les livrets.`;
  // Une famille déjà très présente n'est pas renforcée : plus de 40 % du patrimoine, et nettement plus que dans la répartition type.
  for (const [k, part] of Object.entries(X.parts)) {
    const vise = somme(Object.entries(type).filter(([t]) => FAMILLE(t) === k), ([, v]) => v);
    if (k !== "livret" && !(k === "euros" && p.niveau === 1) && part > 40 && part > vise + 10) bloque[k] = `${NOMS_PARTS[k]} pèse déjà ${Math.round(part)} % de ton patrimoine, hors résidence principale : je n’en rajoute pas.`;
  }
  const ote = Object.keys(poids).filter((k) => bloque[FAMILLE(k)]), refuge = ["euros", "livret", ...(p.niveau > 1 ? ["oblig"] : [])].find((k) => !bloque[k]);
  if (ote.length && refuge) {
    const libere = somme(ote, (k) => poids[k]); for (const k of new Set(ote.map(FAMILLE))) notes.push(bloque[k]); for (const k of ote) delete poids[k];
    poids[refuge] = (poids[refuge] || 0) + libere; notes.push(`Cette part rejoint une poche plus calme : ${POCHES[refuge].nom.toLowerCase()}.`);
  }
  if (poids.livret && livret.support) notes.push(`${pleins[0].nom}${pleins[0].de ? ` de ${pleins[0].de}` : ""} plein : la part livret va au ${livret.support}.`);
  if (p.dettes) { for (const k in poids) poids[k] /= 2; poids.dette = 50; notes.push("Tu as dit qu’un crédit pèse : la moitié sert d’abord à le rembourser."); }
  return { poids, notes, livret, refuge: refuge || "euros", dettes: X.dettes || Infinity };
}

export function repartir(montant, p, x = null) {
  const A = adapter(p, x), faire = (poids) => tasser(montant, Object.entries(poids).filter(([, v]) => v > 0).map(([k, v]) => ({ id: k, ...POCHES[k], ...(k === "livret" && A.livret.support ? { support: A.livret.support, classe: A.livret.classe, qui: A.livret.qui } : {}), poids: v })));
  const L = faire(A.poids), max = { livret: A.livret.reste, dette: A.dettes };
  // Un livret presque plein ou un crédit presque fini ne prend que ce qui y rentre, le reste rejoint la poche calme.
  let trop = 0; for (const l of L) if (l.montant > max[l.id]) { trop += l.montant - max[l.id]; l.montant = max[l.id]; }
  if (!trop) return L;
  const cible = L.find((l) => l.id === A.refuge && l.montant < (max[l.id] ?? Infinity)) || L.find((l) => !(l.id in max));
  if (cible) cible.montant += trop; else L.push({ id: "euros", ...POCHES.euros, poids: (trop / montant) * 100, montant: trop });
  const petite = L.find((l) => l.montant < MINI); if (petite && L.length > 1) { const autre = L.filter((l) => l !== petite && !(l.id in max))[0]; if (autre) { autre.montant += petite.montant; L.splice(L.indexOf(petite), 1); } }
  return L.map((l) => ({ ...l, poids: (l.montant / montant) * 100 }));
}

// Quand une partie est déjà versée : on vise la même répartition sur le total, sans refaire ce qui est fait.
export function completer(total, p, faits, x = null) {
  const reste = total - somme(faits, (l) => l.montant); if (reste <= 0) return [];
  const fait = {}; for (const l of faits) fait[l.poche] = (fait[l.poche] || 0) + l.montant;
  const L = repartir(total, p, x).map((l) => ({ ...l, poids: ((l.montant - (fait[l.id] || 0)) / total) * 100 })).filter((l) => l.poids > 0);
  return L.length ? tasser(reste, L) : repartir(reste, p, x);
}

export const ecart = (plan) => plan.montant - plan.lignes.reduce((t, l) => t + (l.montant || 0), 0);

// Tombe juste sans toucher aux lignes fixées à la main ni à celles déjà faites. Une ligne trop petite reste là, à 0 €.
export function ajuster(plan) {
  const libres = plan.lignes.filter((l) => !l.fixe && !l.fait), pris = plan.lignes.filter((l) => l.fixe || l.fait).reduce((t, l) => t + l.montant, 0);
  const reste = plan.montant - pris;
  if (!libres.length || reste < 0) return plan;
  const parts = tasser(reste, libres.map((l) => ({ ...l, vrai: l.poids, poids: l.poids || l.montant || 1 })));
  return { ...plan, lignes: plan.lignes.map((l) => { if (l.fixe || l.fait) return l; const x = parts.find((y) => y.id === l.id); return { ...l, montant: x ? x.montant : 0 }; }) };
}

// Les parts d'un plan validé, par poche. hors : ce que je ne sais pas ranger (PER, crowdfunding…).
export function ciblesDuPlan(plan) {
  const c = {}; let hors = 0;
  for (const l of plan?.lignes || []) { const k = l.poche === "dette" ? null : pocheDe(classeSupport(l), l.nom); if (k) c[k] = (c[k] || 0) + l.montant; else hors += l.montant; }
  const T = somme(Object.values(c)); return T ? { cibles: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v / T) * 100])), hors } : null;
}

// --- frais : comparés au vrai montant de la ligne --------------------------------------------------------------
const GENRES = { "fonds-euros": "euros", scpi: "scpi", opci: "scpi", or: "or", "or-papier": "or", argent: "argent", etf: "etf", obligations: "etf", "unites-de-compte": "etf", action: "action", bitcoin: "bitcoin", ethereum: "crypto", altcoin: "crypto" };
const GENRE_ENV = { pea: "etf", cto: "etf", "assurance-vie": "etf", per: "etf", crypto: "crypto", metaux: "or", scpi: "scpi" };
function cout(tarif, m) {
  const t = [tarif].flat().find((x) => x && m <= (x.jusqua ?? Infinity)); if (!t) return null;
  const c = Math.max((t.fixe || 0) + (m * (t.pct || 0)) / 100, t.mini || 0); return t.maxi ? Math.min(c, (m * t.maxi) / 100) : c;
}
// montant en centimes, résultat en euros. null si aucun tarif sourcé pour cet usage.
// premiere : tout ce que la plateforme prend la première année, pour ce montant chaque mois (ou une seule fois).
export function fraisLigne(pf, { enveloppe, classe, montant, unefois = false }) {
  const genre = GENRES[classe] || (classe ? null : GENRE_ENV[enveloppe]), va = (x) => !x?.pour || x.pour.includes(genre), t = pf.calcul?.find((x) => x.env.includes(enveloppe) && va(x)); if (!t) return null;
  const m = montant / 100, prog = va(t.prog) ? cout(t.prog, m) : null, un = cout(t.achat, m), achat = prog ?? un, an = (prog !== null ? t.prog.an : null) ?? t.an ?? 0, part = achat !== null && m > 0 ? (achat / m) * 100 : null;
  const seuil = (c) => c !== null && m > 0 && (c / m) * 100 > 1 + 1e-9;
  return { achat, programme: prog !== null, mot: prog !== null ? t.prog.mot || "" : "", sinon: prog !== null ? un : null, an, part, cher: seuil(achat), regrouper: seuil(achat) && (cout(prog !== null ? t.prog : t.achat, m * 2) ?? achat * 2) / (m * 2) < achat / m - 1e-9,
    premiere: achat === null ? null : (unefois ? achat + (an / 100) * m : 12 * achat + (an / 100) * 6.5 * m) + (t.garde || 0) };
}
// Même règle pour tout le monde : le moins cher d'abord, tarif inconnu à la fin. À égalité, l'achat programmé confirmé passe devant.
export function moinsCheres(plateformes, { enveloppe, classe = null, montant = 10000, unefois = false }) {
  const L = plateformes.filter((p) => p.enveloppes.includes(enveloppe)).map((p) => ({ p, f: fraisLigne(p, { enveloppe, classe, montant: montant || 10000, unefois }) }));
  return L.sort((a, b) => (a.f?.premiere ?? 1e9) - (b.f?.premiere ?? 1e9) || (b.f?.programme ?? 0) - (a.f?.programme ?? 0)).map((x) => x.p);
}
