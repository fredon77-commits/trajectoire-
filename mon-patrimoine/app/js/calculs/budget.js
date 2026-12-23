// Calculs du mois. Tout est en centimes entiers, sans arrondi caché.
//
// Le solde saisi est une photo : ce qui est déjà passé dessus ne doit pas être compté une deuxième fois.
// Chaque charge et chaque revenu a donc un état :
//   "inclus"   déjà dans le solde saisi
//   "avenir"   pas encore passé
//   "passe"    passé depuis la saisie du solde (compte encore dans le calcul, jusqu'à la prochaine mise à jour)
//   null       un revenu dont on n'a pas encore dit s'il est arrivé : compté comme à venir, et l'étape reste à compléter

export const somme = (liste, f = (x) => x) => liste.reduce((t, x) => t + (f(x) || 0), 0);
export const depense = (enveloppe) => somme(enveloppe.ops || [], (o) => o.montant);

// Chaque dépense notée sait si elle est déjà dans le solde saisi (o.inclus).
export const dejaSorti = (enveloppe) => somme((enveloppe.ops || []).filter((o) => o.inclus), (o) => o.montant);
// Ce qui sortira encore d'une enveloppe, vu depuis le solde saisi. Un dépassement compte en entier.
// Une fois le mois fini, le budget non dépensé ne sortira plus : seul le noté compte.
export const resteASortir = (e, fini = false) => (fini ? depense(e) : Math.max(e.budget || 0, depense(e))) - dejaSorti(e);
export const inclure = (d, si = () => true) => ({ ...d, ops: (d.ops || []).map((o) => (!o.inclus && si(o) ? { ...o, inclus: true } : o)) });

export const estPassee = (x) => x.etat === "inclus" || x.etat === "passe";
// Dire qu'une ligne est passée, ou pas encore. Avant de générer, le solde vient d'être recopié : elle est dedans.
// Après, elle est passée depuis ce solde, sauf si elle y était déjà avant un faux geste (dedans).
export function marquer(mois, x, passee) {
  const { dedans, ...r } = x;
  if (passee) return { ...r, etat: estPassee(x) ? x.etat : !mois.genere || dedans ? "inclus" : "passe" };
  return { ...r, etat: "avenir", ...(mois.genere && (dedans || x.etat === "inclus") ? { dedans: true } : {}) };
}

// Options : fini (mois terminé), personnes (pour reconnaître le compte commun), partage ("revenus" ou "moitie").
export function bilan(mois, { fini = false, personnes = [], partage = "revenus" } = {}) {
  const { comptes = [], charges = [], depenses = [], revenus = [], versements = [] } = mois;
  const soldes = somme(comptes, (c) => c.solde);
  const aRecevoir = somme(revenus.filter((r) => r.etat !== "inclus"), (r) => r.montant);
  const chargesAVenir = somme(charges.filter((c) => c.etat !== "inclus"), (c) => c.montant);
  const depensesAVenir = somme(depenses, (d) => resteASortir(d, fini));
  // Un versement coché quitte le compte. Après une mise à jour des soldes, il n'y est déjà plus.
  const sorti = somme(versements.filter((v) => v.inclus), (v) => v.montant), aSortir = somme(versements.filter((v) => !v.inclus), (v) => v.montant);
  const fin = soldes + aRecevoir - chargesAVenir - depensesAVenir;
  const matelas = mois.matelas ?? 0;
  const communs = new Set(personnes.filter((p) => p.commun).map((p) => p.id));
  const parCompte = comptes.map((c) => ({
    id: c.id, nom: c.nom, personne: c.personne, commun: communs.has(c.personne),
    revenus: somme(revenus.filter((r) => r.compte === c.id), (r) => r.montant),
    fin: (c.solde || 0)
      + somme(revenus.filter((r) => r.compte === c.id && r.etat !== "inclus"), (r) => r.montant)
      - somme(charges.filter((x) => x.compte === c.id && x.etat !== "inclus"), (x) => x.montant)
      - somme(depenses.filter((d) => d.compte === c.id), (d) => resteASortir(d, fini)),
  }));
  // Conseil du mois entier : il ne bouge pas quand on coche, ni quand on met ses soldes à jour.
  const possible = Math.max(0, Math.floor((fin + sorti - matelas) / 100) * 100), dejaPlace = sorti + aSortir, finApres = fin - aSortir;
  // Dans ce conseil, ce que le mois dégage vraiment. Le reste était déjà sur les comptes : on ne peut pas le remettre chaque mois.
  const degage = somme(revenus, (r) => r.montant) - somme(charges, (c) => c.montant) - somme(depenses, (d) => (fini ? depense(d) : Math.max(d.budget || 0, depense(d))));
  const parMois = Math.min(possible, Math.max(0, Math.floor(degage / 100) * 100));
  const resteBudgets = fini ? 0 : somme(depenses, (d) => Math.max(0, (d.budget || 0) - depense(d))), faits = mois.virementsFaits || [];
  const proposes = virements(parCompte, partage, faits);
  return {
    soldes, aRecevoir, chargesAVenir, depensesAVenir, fin, matelas, parCompte,
    revenus: somme(revenus, (r) => r.montant),
    charges: somme(charges, (c) => c.montant),
    budgets: somme(depenses, (d) => d.budget),
    depense: somme(depenses, depense),
    resteBudgets,
    sansDepenser: finApres + resteBudgets,        // ce qu'il resterait sans plus rien dépenser
    virements: proposes,
    partageUtile: proposes.length > 0 && JSON.stringify(virements(parCompte, "revenus", faits)) !== JSON.stringify(virements(parCompte, "moitie", faits)),
    epargne: possible,                            // conseillée pour le mois, matelas gardé
    parMois, dejaLa: possible - parMois,
    dejaPlace, aSortir, resteAPlacer: Math.max(0, possible - dejaPlace),
    finApres,                                     // ce qu'il restera vraiment, versements cochés compris
  };
}

// Virements entre comptes pour qu'aucun ne finisse le mois sous zéro, à l'euro et en peu de gestes.
// Chacun couvre d'abord ses propres comptes. Ce qui manque encore est partagé entre ceux qui ont de quoi, selon leurs revenus
// ou à parts égales, et le compte commun ne donne qu'en dernier. Si tout ne suffit pas, on ne propose rien : vider les comptes n'aiderait pas.
const euros = (c) => Math.floor(c / 100) * 100, manque = (c) => Math.ceil(-c.fin / 100) * 100;
export function virements(parCompte, partage = "revenus", faits = []) {
  const C = parCompte.map((c) => ({ ...c, qui: c.personne ?? c.id })), liste = [];
  if (somme(C, (c) => c.fin) < 0) return liste;
  const prendre = (de, vers, montant) => { de.fin -= montant; vers.fin += montant; const v = liste.find((x) => x.de === de.id && x.vers === vers.id); if (v) v.montant += montant; else liste.push({ de: de.id, vers: vers.id, montant }); return montant; };
  const plein = (L) => L.filter((c) => c.fin > 0).sort((a, b) => b.fin - a.fin), creux = (L) => L.filter((c) => c.fin < 0).sort((a, b) => a.fin - b.fin);
  const couvrir = (donnent, recoivent, max = Infinity) => { for (const m of creux(recoivent)) for (const p of plein(donnent)) { const x = Math.min(euros(p.fin), max, m.fin < 0 ? manque(m) : 0); if (x > 0) max -= prendre(p, m, x); } };
  const foyers = [...new Set(C.map((c) => c.qui))].map((q) => C.filter((c) => c.qui === q));
  for (const L of foyers) couvrir(L, L);
  const gens = foyers.filter((L) => !L[0].commun).map((L) => { const siens = new Set(L.map((c) => c.id)); return { L, poids: partage === "moitie" ? 1 : somme(L, (c) => c.revenus), dispo: somme(L, (c) => Math.max(0, euros(c.fin))), deja: somme(faits.filter((v) => siens.has(v.de) && !siens.has(v.vers)), (v) => euros(v.montant)) }; });
  for (const p of parts(somme(creux(C), manque), gens)) couvrir(p.L, C, p.part - p.deja);
  couvrir(C.filter((c) => c.commun), C);
  for (const m of creux(C)) for (const p of plein(C)) if (m.fin < 0) prendre(p, m, Math.min(p.fin, -m.fin)); // les derniers centimes
  return liste;
}
// Coupe un besoin entre des personnes, sans dépasser ce que chacune a. Ce qui est déjà donné compte dans sa part.
function parts(besoin, gens) {
  let G = gens.filter((p) => p.dispo + p.deja > 0);
  for (;;) {
    let reste = besoin + somme(G, (p) => p.deja); G.forEach((p) => { p.part = 0; });
    while (reste >= 100) {
      const L = G.filter((p) => p.part < p.dispo + p.deja).sort((a, b) => b.poids - a.poids); if (!L.length) break;
      const P = somme(L, (p) => p.poids), tour = reste / 100;
      for (const p of L) { const x = Math.min(Math.floor(P ? (tour * p.poids) / P : tour / L.length) * 100, p.dispo + p.deja - p.part); p.part += x; reste -= x; }
      if (reste === tour * 100) { L[0].part += 100; reste -= 100; }
    }
    const suite = G.filter((p) => p.part >= p.deja); if (suite.length === G.length) return G.sort((a, b) => b.part - a.part);
    G = suite; // quelqu'un a déjà donné plus que sa part : les autres se partagent le reste
  }
}
// Virement fait dans la vraie vie : l'argent change de compte, le total ne bouge pas.
const deplacer = (mois, de, vers, x) => mois.comptes.map((c) => (c.id === de ? { ...c, solde: c.solde - x } : c.id === vers ? { ...c, solde: c.solde + x } : c));
export const virer = (mois, { de, vers, montant }, id) => ({ ...mois, comptes: deplacer(mois, de, vers, montant), virementsFaits: [...(mois.virementsFaits || []), { id, de, vers, montant }] });
export function devirer(mois, id) {
  const v = (mois.virementsFaits || []).find((x) => x.id === id); if (!v || v.inclus) return mois;
  return { ...mois, comptes: deplacer(mois, v.de, v.vers, -v.montant), virementsFaits: mois.virementsFaits.filter((x) => x !== v) };
}

export const cleMois = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const decaler = (cle, n) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m - 1 + n, 1)); };
export const joursRestants = (cle, jour = new Date()) => {
  const [a, m] = cle.split("-").map(Number), dernier = new Date(a, m, 0).getDate();
  if (cleMois(jour) !== cle) return cleMois(jour) < cle ? dernier : 0;
  return dernier - jour.getDate() + 1;
};
export const parJour = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.floor(b.resteBudgets / j) : 0; };
// Dans le rouge : ce qu'on peut encore dépenser par jour sans finir sous zéro, à l'euro inférieur.
export const tenable = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.max(0, euros(b.sansDepenser / j)) : 0; };
// Revenus attendus qui auraient déjà dû arriver ce mois-ci.
export const enRetard = (mois, jour = new Date()) => (mois.cle === cleMois(jour) ? somme(mois.revenus.filter((r) => !estPassee(r) && (!r.jour || r.jour <= jour.getDate())), (r) => r.montant) : 0);
// Un montant très loin de l'habitude mérite une question, jamais un blocage. repere en euros, avant en centimes.
export const etonnant = (montant, { repere, avant } = {}) => !!montant && ((!!repere && montant > repere * 100) || (!!avant && montant > avant * 3 && montant - avant > 5000));
export const parDate = (a, b) => (a.jour || 99) - (b.jour || 99);
export const leJour = (j) => (j ? `le ${j === 1 ? "1er" : j}` : "");

export const ETAPES = ["comptes", "charges", "depenses", "revenus", "matelas"];
export const etapesDe = (parcours) => (parcours === "budget" ? ETAPES.slice(0, 4) : ETAPES);

export const moisVide = (cle) => ({ cle, comptes: [], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], matelas: null, etapes: {}, genere: null, plan: null });

// Un nouveau mois reprend tout ce qui revient chaque mois. Les soldes sont à ressaisir, et les revenus à confirmer :
// un salaire arrivé le mois dernier n'est pas encore arrivé ce mois-ci.
export function moisSuivant(p, cle) {
  return {
    ...moisVide(cle),
    comptes: p.comptes.map((c) => ({ ...c, solde: null })),
    charges: p.charges.filter((c) => !c.unefois).map(({ dedans, ...c }) => ({ ...c, etat: "avenir" })),
    depenses: p.depenses.filter((d) => !d.unefois).map((d) => ({ ...d, ops: [] })),
    revenus: p.revenus.filter((r) => !r.unefois).map(({ dedans, ...r }) => ({ ...r, etat: null })),
    matelas: p.matelas,
  };
}

// Mise à jour des soldes en cours de mois : tout ce qui est déjà passé est désormais dans la photo.
// passes : les lignes pas encore cochées que la personne dit passées en recopiant son solde.
export function nouvellePhoto(mois, soldes, passes = []) {
  const vus = new Set(passes), ligne = ({ dedans, ...x }) => (x.etat === "passe" || vus.has(x.id) ? { ...x, etat: "inclus" } : x);
  return {
    ...mois,
    comptes: mois.comptes.map((c) => ({ ...c, solde: soldes[c.id] ?? c.solde })),
    charges: mois.charges.map(ligne),
    revenus: mois.revenus.map(ligne),
    depenses: mois.depenses.map((d) => inclure(d)),
    versements: mois.versements.map((v) => ({ ...v, inclus: true })),
    virementsFaits: (mois.virementsFaits || []).map((v) => ({ ...v, inclus: true })),
  };
}
// Ce que la hausse ou la baisse d'un solde laisse deviner : une paye arrivée, un loyer parti. Une proposition, jamais une décision.
export function deviner(mois, soldes, jour = new Date()) {
  const L = new Set(), seul = mois.comptes.length < 2, ceJour = mois.cle === cleMois(jour) ? jour.getDate() : 0;
  for (const c of mois.comptes) {
    if (!Number.isFinite(soldes[c.id]) || !Number.isFinite(c.solde)) continue;
    const ici = (x) => seul || x.compte === c.id, fait = (l) => somme(mois[l].filter((x) => ici(x) && x.etat === "passe"), (x) => x.montant), attente = (l) => mois[l].filter((x) => ici(x) && !estPassee(x) && x.montant > 0).sort((a, b) => b.montant - a.montant);
    // Écart entre le solde recopié et celui qu'on attendait d'après ce qui est coché et noté.
    let ecart = soldes[c.id] - c.solde - fait("revenus") + fait("charges") + somme(mois.depenses.filter(ici), (d) => depense(d) - dejaSorti(d)) + (seul ? somme(mois.versements.filter((v) => !v.inclus), (v) => v.montant) : 0);
    for (const r of attente("revenus")) if (ecart >= r.montant / 2) { L.add(r.id); ecart -= r.montant; }
    for (const x of attente("charges")) if (Math.abs(ecart + x.montant) <= 100 || (x.jour && x.jour <= ceJour && ecart <= -x.montant * 0.9)) { L.add(x.id); ecart += x.montant; }
  }
  return L;
}
// Supprimer un poste sans perdre ses dépenses : elles passent dans « Autres dépenses », avec le nom du poste en note.
export function garderOps(mois, id, neuf) {
  const x = mois.depenses.find((d) => d.id === id), L = mois.depenses.filter((d) => d.id !== id), ops = (x?.ops || []).map((o) => ({ ...o, note: o.note || x.nom }));
  const autre = L.find((d) => d.fin || d.nom === "Autres dépenses");
  return { ...mois, depenses: autre ? L.map((d) => (d === autre ? { ...d, ops: [...(d.ops || []), ...ops] } : d)) : [...L, { id: neuf, nom: "Autres dépenses", icone: "package", budget: 0, compte: x?.compte, ops, fin: true }] };
}

// Ce qui manque pour valider une étape. Texte vide = l'étape peut passer au vert.
export function manquePour(etape, mois) {
  if (etape === "comptes") {
    if (!mois.comptes.length) return "Ajoute au moins un compte";
    const n = mois.comptes.filter((c) => c.solde === null || c.solde === undefined).length;
    return n ? `${n} solde${n > 1 ? "s" : ""} à renseigner` : "";
  }
  if (etape === "matelas") return mois.matelas === null || mois.matelas === undefined ? "Choisis ton matelas" : "";
  const nom = { charges: "charge", depenses: "budget", revenus: "revenu" }[etape];
  const liste = mois[etape], champ = etape === "depenses" ? "budget" : "montant";
  const n = liste.filter((x) => x[champ] === null || x[champ] === undefined).length;
  if (n) return `${n} ${nom}${n > 1 ? "s" : ""} sans montant`;
  const c = etape === "revenus" ? liste.filter((r) => !r.etat).length : 0;
  return c ? `${c} revenu${c > 1 ? "s" : ""} à confirmer` : "";
}

// Météo du mois : la même information que le montant, en un coup d'œil.
export const meteo = (b) => (b.finApres < 0 ? "orage" : b.finApres < Math.max(b.matelas, 5000) ? "nuage" : "soleil");
