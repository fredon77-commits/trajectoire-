// Calculs du mois. Tout est en centimes entiers, sans arrondi caché.
//
// Le solde saisi est une photo : ce qui est déjà passé dessus ne doit pas être compté une deuxième fois.
// Chaque charge et chaque revenu a donc un état :
//   "inclus"   déjà dans le solde saisi
//   "avenir"   pas encore passé
//   "passe"    passé depuis la saisie du solde (compte encore dans le calcul, jusqu'à la prochaine mise à jour)

export const somme = (liste, f = (x) => x) => liste.reduce((t, x) => t + (f(x) || 0), 0);
export const depense = (enveloppe) => somme(enveloppe.ops || [], (o) => o.montant);

// Chaque dépense notée sait si elle est déjà dans le solde saisi (o.inclus).
export const dejaSorti = (enveloppe) => somme((enveloppe.ops || []).filter((o) => o.inclus), (o) => o.montant);
// Ce qui sortira encore d'une enveloppe, vu depuis le solde saisi. Un dépassement compte en entier.
export const resteASortir = (e) => Math.max(e.budget || 0, depense(e)) - dejaSorti(e);
export const inclure = (d, si = () => true) => ({ ...d, ops: (d.ops || []).map((o) => (!o.inclus && si(o) ? { ...o, inclus: true } : o)) });

export function bilan(mois) {
  const { comptes = [], charges = [], depenses = [], revenus = [], versements = [] } = mois;
  const soldes = somme(comptes, (c) => c.solde);
  const aRecevoir = somme(revenus.filter((r) => r.etat !== "inclus"), (r) => r.montant);
  const chargesAVenir = somme(charges.filter((c) => c.etat !== "inclus"), (c) => c.montant);
  const depensesAVenir = somme(depenses, resteASortir);
  // Un versement coché quitte le compte. Après une mise à jour des soldes, il n'y est déjà plus.
  const sorti = somme(versements.filter((v) => v.inclus), (v) => v.montant), aSortir = somme(versements.filter((v) => !v.inclus), (v) => v.montant);
  const fin = soldes + aRecevoir - chargesAVenir - depensesAVenir;
  const matelas = mois.matelas ?? 0;
  const parCompte = comptes.map((c) => ({
    id: c.id, nom: c.nom,
    fin: (c.solde || 0)
      + somme(revenus.filter((r) => r.compte === c.id && r.etat !== "inclus"), (r) => r.montant)
      - somme(charges.filter((x) => x.compte === c.id && x.etat !== "inclus"), (x) => x.montant)
      - somme(depenses.filter((d) => d.compte === c.id), resteASortir),
  }));
  // Conseil du mois entier : il ne bouge pas quand on coche, ni quand on met ses soldes à jour.
  const possible = Math.max(0, Math.floor((fin + sorti - matelas) / 100) * 100), dejaPlace = sorti + aSortir, finApres = fin - aSortir;
  return {
    soldes, aRecevoir, chargesAVenir, depensesAVenir, fin, matelas, parCompte,
    revenus: somme(revenus, (r) => r.montant),
    charges: somme(charges, (c) => c.montant),
    budgets: somme(depenses, (d) => d.budget),
    depense: somme(depenses, depense),
    resteBudgets: somme(depenses, (d) => Math.max(0, (d.budget || 0) - depense(d))),
    virements: virements(parCompte),
    epargne: possible,                            // conseillée pour le mois, matelas gardé
    dejaPlace, aSortir, resteAPlacer: Math.max(0, possible - dejaPlace),
    finApres,                                     // ce qu'il restera vraiment, versements cochés compris
  };
}

// Virements entre comptes pour qu'aucun ne finisse le mois sous zéro, en un minimum de gestes.
export function virements(parCompte) {
  const manque = parCompte.filter((c) => c.fin < 0).map((c) => ({ ...c })).sort((a, b) => a.fin - b.fin);
  const plein = parCompte.filter((c) => c.fin > 0).map((c) => ({ ...c })).sort((a, b) => b.fin - a.fin);
  const liste = [];
  for (const m of manque) for (const p of plein) {
    if (m.fin >= 0) break;
    const montant = Math.min(p.fin, Math.ceil(-m.fin / 100) * 100);
    if (montant <= 0) continue;
    p.fin -= montant; m.fin += montant;
    liste.push({ de: p.id, vers: m.id, montant });
  }
  return liste;
}

export const cleMois = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const decaler = (cle, n) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m - 1 + n, 1)); };
export const joursRestants = (cle, jour = new Date()) => {
  const [a, m] = cle.split("-").map(Number), dernier = new Date(a, m, 0).getDate();
  if (cleMois(jour) !== cle) return cleMois(jour) < cle ? dernier : 0;
  return dernier - jour.getDate() + 1;
};
export const parJour = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.floor(b.resteBudgets / j) : 0; };

export const ETAPES = ["comptes", "charges", "depenses", "revenus", "matelas"];
export const etapesDe = (parcours) => (parcours === "budget" ? ETAPES.slice(0, 4) : ETAPES);

export const moisVide = (cle) => ({ cle, comptes: [], charges: [], depenses: [], revenus: [], versements: [], matelas: null, etapes: {}, genere: null, plan: null });

// Un nouveau mois reprend tout ce qui revient chaque mois. Les soldes, eux, sont à ressaisir : c'est le déclencheur.
export function moisSuivant(p, cle) {
  return {
    ...moisVide(cle),
    comptes: p.comptes.map((c) => ({ ...c, solde: null })),
    charges: p.charges.filter((c) => !c.unefois).map((c) => ({ ...c, etat: "avenir" })),
    depenses: p.depenses.map((d) => ({ ...d, ops: [] })),
    revenus: p.revenus.filter((r) => !r.unefois).map((r) => ({ ...r, etat: r.etat === "passe" ? "avenir" : r.etat })),
    matelas: p.matelas,
  };
}

// Mise à jour des soldes en cours de mois : tout ce qui est déjà passé est désormais dans la photo.
export function nouvellePhoto(mois, soldes) {
  return {
    ...mois,
    comptes: mois.comptes.map((c) => ({ ...c, solde: soldes[c.id] ?? c.solde })),
    charges: mois.charges.map((c) => (c.etat === "passe" ? { ...c, etat: "inclus" } : c)),
    revenus: mois.revenus.map((r) => (r.etat === "passe" ? { ...r, etat: "inclus" } : r)),
    depenses: mois.depenses.map((d) => inclure(d)),
    versements: mois.versements.map((v) => ({ ...v, inclus: true })),
  };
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
  return n ? `${n} ${nom}${n > 1 ? "s" : ""} sans montant` : "";
}

// Météo du mois : la même information que le montant, en un coup d'œil.
export const meteo = (b) => (b.finApres < 0 ? "orage" : b.finApres < Math.max(b.matelas, 5000) ? "nuage" : "soleil");
