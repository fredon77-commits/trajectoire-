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
// Coupe un montant selon des poids, au centime : la somme est toujours juste. Sans poids, à parts égales.
export function repartir(total, poids, pas = 1) {
  const W = somme(poids); if (W === total) return [...poids]; if (!poids.length) return [];
  const brut = poids.map((p) => (W ? (total * p) / W : total / poids.length)), L = brut.map((x) => Math.floor(x / pas) * pas);
  let reste = total - somme(L); for (const i of brut.map((_, i) => i).sort((a, b) => brut[b] - L[b] - (brut[a] - L[a]) || a - b)) if (reste >= pas) { L[i] += pas; reste -= pas; }
  if (reste > 0) L[L.indexOf(Math.max(...L))] += reste; return L;
}
// Un poste payé depuis plusieurs comptes : d.comptes les nomme (d.compte est le premier), d.parts dit le budget de chacun.
// Chaque dépense notée porte le compte qui a payé (o.compte), sinon c'est celui du poste.
export const comptesDe = (d) => (d.comptes?.length > 1 ? d.comptes : [d.compte]);
export const partsDe = (d) => { const L = comptesDe(d), R = L.length > 1 ? repartir(d.budget || 0, L.map((c) => Math.max(0, d.parts?.[c] || 0))) : [d.budget || 0]; return Object.fromEntries(L.map((c, i) => [c, R[i]])); };
// Change les comptes d'un poste sans changer son total : un nouveau compte prend une part moyenne, un compte retiré laisse la sienne aux autres.
export function mettreComptes(d, liste) {
  const { comptes, parts, ...x } = d, L = [...new Set(liste)], P = partsDe(d), n = L.filter((c) => c in P).length, W = somme(L, (c) => P[c]);
  if (L.length < 2) return { ...x, compte: L[0] ?? d.compte };
  const R = repartir(d.budget || 0, L.map((c) => (c in P ? P[c] * n : W))); return { ...x, compte: L[0], comptes: L, parts: Object.fromEntries(L.map((c, i) => [c, R[i]])) };
}
export const mettreBudget = (d, v) => (comptesDe(d).length < 2 || v === null ? { ...d, budget: v } : { ...d, budget: v, parts: partsDe({ ...d, budget: v }) });
export function mettrePart(d, c, v) {
  if (comptesDe(d).length < 2) return { ...d, budget: v };
  const parts = { ...partsDe(d), [c]: v || 0 }; return { ...d, parts, budget: somme(Object.values(parts)) };
}
// Ce qui reste à dépenser dans un poste, ou depuis un de ses comptes. null : pas encore dit. Même partage que « sorties », plus bas.
const faitDe = (d) => { const F = {}; for (const o of d.ops || []) { const c = o.compte ?? d.compte; F[c] = (F[c] || 0) + (o.montant || 0); } return F; };
const restes = (d) => { const L = comptesDe(d), P = partsDe(d), F = faitDe(d), R = repartir(Math.max(0, (d.budget || 0) - depense(d)), L.map((c) => Math.max(0, P[c] - (F[c] || 0)))); return Object.fromEntries(L.map((c, i) => [c, R[i]])); };
export const resteDe = (d, c) => (d.budget === null || d.budget === undefined ? null : c ? restes(d)[c] ?? 0 : Math.max(0, d.budget - depense(d)));
// La personne dit ce qu'elle va encore dépenser : le budget du mois, c'est ce reste plus ce qui est déjà noté. Avec c, seul le reste de ce compte change.
export function mettreReste(d, v, c) {
  if (v === null && !c) return mettreBudget(d, null);
  const L = comptesDe(d), F = faitDe(d), A = restes(d), poids = L.map((x) => A[x]), R = c ? L.map((x) => (x === c ? v || 0 : A[x])) : repartir(v, somme(poids) ? poids : L.map((x) => Math.max(0, d.parts?.[x] || 0))), budget = Math.max(0, depense(d) + somme(R));
  return L.length < 2 ? { ...d, budget } : { ...d, budget, parts: Object.fromEntries(L.map((x, i) => [x, Math.max(0, (F[x] || 0) + R[i])])) };
}
// Changer les comptes d'un poste en cours de mois : c'est le reste qui se partage, pas ce qui est déjà payé.
export function partagerReste(d, liste) {
  const z = mettreComptes(d, liste); if (comptesDe(z).length < 2 || !d.ops?.length || d.budget === null) return z;
  const P = partsDe(mettreComptes({ ...d, budget: resteDe(d), parts: restes(d), ops: [] }, liste)), F = faitDe(d); return { ...z, parts: Object.fromEntries(comptesDe(z).map((c) => [c, Math.max(0, (F[c] || 0) + P[c])])) };
}
// Le poste gagne un compte sans que les parts des autres bougent.
export const ajouterCompte = (d, c) => { const L = comptesDe(d); return L.includes(c) ? d : { ...d, compte: L[0], comptes: [...L, c], parts: { ...partsDe(d), [c]: 0 } }; };
// Ce qui sortira encore du poste, compte par compte. Le reste du poste entier va aux comptes qui n'ont pas utilisé leur part, selon ce qui leur manque.
function sorties(d, fini, ou) {
  const R = {}, P = partsDe(d), noter = (c, x) => { R[c] = (R[c] || 0) + x; }, fait = {};
  for (const o of d.ops || []) { const c = ou(o.compte ?? d.compte); fait[c] = (fait[c] || 0) + (o.montant || 0); if (!o.inclus) noter(c, o.montant || 0); }
  if (fini) return R;
  const parts = {}; for (const c in P) parts[ou(c)] = (parts[ou(c)] || 0) + P[c];
  const L = Object.keys(parts), reste = Math.max(0, (d.budget || 0) - depense(d)); repartir(reste, L.map((c) => Math.max(0, parts[c] - (fait[c] || 0)))).forEach((x, i) => noter(L[i], x));
  return R;
}
export const inclure = (d, si = () => true) => ({ ...d, ops: (d.ops || []).map((o) => (!o.inclus && si(o) ? { ...o, inclus: true } : o)) });

export const estPassee = (x) => x.etat === "inclus" || x.etat === "passe";
// Dire qu'une ligne est passée, ou pas encore. Avant de générer, le solde vient d'être recopié : elle est dedans.
// Après, elle est passée depuis ce solde, sauf si elle y était déjà avant un faux geste (dedans).
export function marquer(mois, x, passee) {
  const { dedans, ...r } = x;
  if (passee) return { ...r, etat: estPassee(x) ? x.etat : !mois.genere || dedans ? "inclus" : "passe" };
  return { ...r, etat: "avenir", ...(mois.genere && (dedans || x.etat === "inclus") ? { dedans: true } : {}) };
}

// Un revenu pris sur l'épargne : marqué (repris), ou reconnu à son nom quand la personne l'a écrit elle-même (« Repris de mon livret »). Des intérêts de livret restent un vrai revenu.
export const estRepris = (r) => !!r.repris || /\b(repris|reprise|pris|pioche|retrait|retire|sorti|depuis|vir|virement)\b.*\b(livrets?|epargne(?! salariale)|ldds?|lep|pel|cel|assurance vie)\b/.test(nomPlat(r.nom));
// Options : fini (mois terminé), personnes (pour reconnaître le compte commun), partage ("revenus" ou "moitie").
export function bilan(mois, { fini = false, personnes = [], partage = "revenus" } = {}) {
  const { comptes = [], charges = [], depenses = [], revenus = [], versements = [] } = mois;
  const soldes = somme(comptes, (c) => c.solde);
  const aRecevoir = somme(revenus.filter((r) => r.etat !== "inclus"), (r) => r.montant);
  const chargesAVenir = somme(charges.filter((c) => c.etat !== "inclus"), (c) => c.montant);
  const depensesAVenir = somme(depenses, (d) => resteASortir(d, fini));
  // Un versement coché quitte le compte. Après une mise à jour des soldes, il n'y est déjà plus.
  // Un revenu repris vient de l'épargne elle-même : il remplit le compte, sans gonfler l'épargne conseillée ni ce que le mois dégage.
  const repris = somme(revenus.filter(estRepris), (r) => r.montant), rentre = somme(revenus, (r) => r.montant) - repris;
  // Ce qu'un mois comme celui-ci coûte, sans ce qui n'arrive qu'une fois. Quand il rentre moins de la moitié de ce coût, c'est un mois creux : ce qui reste est une réserve.
  // On garde alors de quoi passer un autre mois pareil avant de conseiller une épargne.
  const coute = somme(charges.filter((c) => !c.unefois), (c) => c.montant) + somme(depenses.filter((d) => !d.unefois), (d) => d.budget || depense(d)), creux = rentre <= 0 || rentre * 2 < coute, garde = creux ? Math.max(0, coute - rentre) : 0;
  const sorti = somme(versements.filter((v) => v.inclus), (v) => v.montant), aSortir = somme(versements.filter((v) => !v.inclus), (v) => v.montant);
  const fin = soldes + aRecevoir - chargesAVenir - depensesAVenir;
  const matelas = mois.matelas ?? 0;
  const communs = new Set(personnes.filter((p) => p.commun).map((p) => p.id));
  // Une ligne sans compte connu va sur le premier : la somme des comptes égale toujours le reste.
  const connus = new Set(comptes.map((c) => c.id)), ou = (c) => (connus.has(c) ? c : comptes[0]?.id), S = depenses.map((d) => sorties(d, fini, ou));
  const parCompte = comptes.map((c) => ({
    id: c.id, nom: c.nom, personne: c.personne, commun: communs.has(c.personne),
    revenus: somme(revenus.filter((r) => !estRepris(r) && ou(r.compte) === c.id), (r) => r.montant),
    fin: (c.solde || 0)
      + somme(revenus.filter((r) => ou(r.compte) === c.id && r.etat !== "inclus"), (r) => r.montant)
      - somme(charges.filter((x) => ou(x.compte) === c.id && x.etat !== "inclus"), (x) => x.montant)
      - somme(S, (x) => x[c.id]),
  }));
  // Conseil du mois entier : il ne bouge pas quand on coche, ni quand on met ses soldes à jour.
  const conseil = Math.max(0, Math.floor((fin + sorti - matelas - repris - garde) / 100) * 100), dejaPlace = sorti + aSortir;
  // Une épargne gelée remplace le conseil et sort tout de suite du reste. Ce qui est vraiment mis de côté s'en déduit.
  const gel = mois.gel > 0 ? mois.gel : 0, gelReste = Math.max(0, gel - dejaPlace), possible = gel || conseil, finApres = fin - aSortir - gelReste, gelManque = gelReste ? Math.max(0, -finApres) : 0;
  // Réduire le gel rend d'abord son matelas à la personne. Si c'est impossible (sansMatelas), l'écran le dit.
  const reduit = (manque) => (manque && gel - manque > dejaPlace ? euros(gel - manque) : 0), gelTrou = gelReste ? Math.max(0, matelas - finApres) : 0, gelPossible = reduit(gelTrou) || reduit(gelManque);
  // Dans ce conseil, ce que le mois dégage vraiment. Le reste était déjà sur les comptes : on ne peut pas le remettre chaque mois.
  const degage = somme(revenus, (r) => r.montant) - repris - somme(charges, (c) => c.montant) - somme(depenses, (d) => (fini ? depense(d) : Math.max(d.budget || 0, depense(d))));
  const parMois = Math.min(possible, Math.max(0, Math.floor(degage / 100) * 100));
  const resteBudgets = fini ? 0 : somme(depenses, (d) => Math.max(0, (d.budget || 0) - depense(d))), faits = mois.virementsFaits || [];
  const proposes = virements(parCompte, partage, faits), partis = versements.filter((v) => !v.inclus && connus.has(v.compte)), cote = mettreDeCote(parCompte, proposes, aSortir + gelReste - somme(partis, (v) => v.montant), partis);
  for (const c of parCompte) c.apres = c.fin - cote[c.id];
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
    epargne: possible, conseil,                   // la somme gelée, sinon celle conseillée pour le mois, matelas gardé
    gel, gelReste, gelManque, gelPossible, sansMatelas: !!gelPossible && !reduit(gelTrou),
    repris, rentre, coute, garde, creux,          // creux : rien ou presque ne rentre ce mois-ci
    parMois, dejaLa: possible - parMois,
    dejaPlace, aSortir, resteAPlacer: Math.max(0, possible - dejaPlace),
    finApres,                                     // ce qu'il restera vraiment, versements cochés compris
  };
}

// L'argent mis de côté sort du compte noté (v.compte). Sans compte noté, ou gelé, il sort du plus rempli, une fois couverts les comptes à découvert.
function mettreDeCote(parCompte, liste, total, partis = []) {
  const R = Object.fromEntries(parCompte.map((c) => [c.id, c.fin])), P = Object.fromEntries(parCompte.map((c) => [c.id, 0])); for (const v of liste) { R[v.de] -= v.montant; R[v.vers] += v.montant; }
  for (const v of partis) R[v.compte] -= v.montant;
  const L = Object.keys(R).sort((x, y) => R[y] - R[x]); for (const c of L) { const x = Math.min(total, Math.max(0, R[c])); P[c] = x; total -= x; }
  if (L.length) P[L[0]] += total; for (const v of partis) P[v.compte] += v.montant; return P;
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
// Une charge des trois prochains jours met son compte à découvert : ce qu'il faut virer maintenant, et ce qu'il restera à virer dans le mois. Le bandeau et la carte des virements montrent ainsi les mêmes montants.
//   aVirer(mois, { jour, options, b }) rend { charge, compte, trou, maintenant, liste }. charge : la première charge qui coince, ou null. trou : ce qui manque ce jour-là, à l'euro au-dessus.
//   maintenant : les virements à faire tout de suite, vide si aucun compte ne peut aider. liste : tous ceux du mois, { de, vers, montant, tard } ; tard, l'argent qui n'est pas encore là.
export function aVirer(mois, { jour = new Date(), options = {}, b = bilan(mois, options) } = {}) {
  const rien = { charge: null, compte: null, trou: 0, maintenant: [], liste: b.virements }, C = mois.comptes; if (mois.cle !== cleMois(jour) || C.some((c) => c.estime || !Number.isFinite(c.solde))) return rien;
  const j = jour.getDate(), bout = j + joursRestants(mois.cle, jour) - 1, ou = (x) => (C.some((c) => c.id === x) ? x : C[0]?.id);
  // Le solde d'aujourd'hui : le même calcul que la fin de mois, avec seulement ce qui est déjà passé.
  const ici = soldesDuJour(mois, options);
  const sort = (c, k) => somme(mois.charges.filter((x) => !estPassee(x) && x.jour && x.jour <= k && ou(x.compte) === c), (x) => x.montant), entre = (c, k) => somme(mois.revenus.filter((x) => !estPassee(x) && x.jour > j && x.jour <= k && ou(x.compte) === c), (x) => x.montant), avec = (c, k) => ici[c] + entre(c, k) - sort(c, k);
  const x = mois.charges.filter((y) => !estPassee(y) && y.montant && y.jour >= j && y.jour <= j + 3).sort((a, z) => a.jour - z.jour || z.montant - a.montant).find((y) => avec(ou(y.compte), y.jour) < 0); if (!x) return rien;
  const c = ou(x.compte), trou = Math.ceil(-avec(c, x.jour) / 100) * 100, V = b.virements.filter((v) => v.vers === c), prevu = somme(V, (v) => v.montant), P = Object.fromEntries(b.parCompte.map((y) => [y.id, y])), qui = (y) => C.find((z) => z.id === y).personne, du = (y) => V.find((v) => v.de === y)?.montant || 0;
  const libre = (y) => Math.min(ici[y] - sort(y, Math.min(bout, x.jour + 3)), P[y].fin), L = C.map((y) => y.id).filter((y) => y !== c && libre(y) >= trou).sort((a, z) => du(z) - du(a) || (qui(z) === qui(c)) - (qui(a) === qui(c)) || !!P[a].commun - !!P[z].commun || libre(z) - libre(a));
  const tout = V.length && prevu >= trou && V.every((v) => libre(v.de) >= v.montant), maintenant = tout ? V : L.length ? [{ de: L[0], vers: c, montant: Math.max(trou, Math.min(du(L[0]), euros(libre(L[0])))) }] : [];
  if (!maintenant.length) return { ...rien, charge: x, compte: c, trou };
  const suite = bilan(maintenant.reduce((m, v) => virer(m, v, "x"), mois), options).virements; return { charge: x, compte: c, trou, maintenant, liste: [...maintenant, ...suite.map((v) => (v.vers === c ? { ...v, tard: true } : v))] };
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

// Le solde recopié de la banque, sans les virements notés depuis : c'est lui, le « dernier solde ».
export const soldeNote = (mois, c) => (Number.isFinite(c.solde) ? c.solde + somme((mois.virementsFaits || []).filter((v) => (!v.inclus || (v.vu && v.vu !== c.id)) && v.de !== v.vers), (v) => (v.de === c.id ? v.montant : v.vers === c.id ? -v.montant : 0)) : c.solde);
// Un solde recopié dit déjà tout : les virements de ce compte y sont. vu : le seul des deux comptes dont le solde a été recopié depuis.
export const virementsVus = (mois, compte) => (mois.virementsFaits || []).map(({ vu, ...v }) => (v.de !== compte && v.vers !== compte ? { ...v, ...(vu ? { vu } : {}) } : { ...v, inclus: true, ...(vu === compte || !v.inclus ? { vu: compte } : {}) }));

// Geler une somme pour le mois : elle sort du reste tout de suite (voir bilan). Un montant qui n'a pas de sens ne change rien.
export const degeler = ({ gel, ...mois }) => mois;
export const geler = (mois, montant) => (Number.isFinite(montant) && Math.round(montant) > 0 ? { ...mois, gel: Math.round(montant) } : mois);

export const cleMois = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const decaler = (cle, n) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m - 1 + n, 1)); };
export const joursRestants = (cle, jour = new Date()) => {
  const [a, m] = cle.split("-").map(Number), dernier = new Date(a, m, 0).getDate();
  if (cleMois(jour) !== cle) return cleMois(jour) < cle ? dernier : 0;
  return dernier - jour.getDate() + 1;
};
// Le mois (AAAA-MM) d'une date de dépense, ou null si elle n'existe pas ou n'est pas encore passée. auj : AAAA-MM-JJ.
export function moisDeDate(date, auj) {
  const [, a, m, j] = /^([12]\d{3})-(\d\d)-(\d\d)$/.exec(date || "") || []; if (!a || +a < 1900 || date > auj) return null;
  const d = new Date(+a, +m - 1, +j); return d.getMonth() === +m - 1 && d.getDate() === +j ? `${a}-${m}` : null;
}
// Note une dépense dans un autre mois que celui affiché : même poste (par numéro, sinon par nom), créé s'il manque. Ce que le solde de ce mois-là contient déjà n'est pas compté deux fois. Rend le mois changé.
export function noterAilleurs(mois, poste, op, fini = false) {
  const { inclus, compte, ...o } = op, C = new Set(mois.comptes.map((c) => c.id)), L = comptesDe(poste).filter((c) => C.has(c)), la = mois.depenses.find((d) => d.id === poste.id) || mois.depenses.find((d) => nomPlat(d.nom) === nomPlat(poste.nom));
  const { ops, unefois, ...x } = poste, d = la || { ...mettreComptes(x, L.length ? L : [mois.comptes[0]?.id ?? null]), ops: [], budget: mois.genere ? 0 : null }, qui = compte && C.has(compte) ? compte : d.compte, le = mois.comptes.find((c) => c.id === qui)?.soldeLe;
  const y = { ...o, ...(qui !== d.compte || comptesDe(d).length > 1 ? { compte: qui } : {}), ...(le && (le > o.date || (fini && le === o.date)) ? { inclus: true } : {}) }, plein = { ...d, ops: [...(d.ops || []), y] };
  return { ...mois, depenses: la ? mois.depenses.map((z) => (z === la ? plein : z)) : [...mois.depenses, plein] };
}
export const finDuMois = (cle) => { const [a, m] = cle.split("-").map(Number); return `${cle}-${new Date(a, m, 0).getDate()}`; };
// Un mois fini est sûr quand ses soldes ont été recopiés à la fin, et que tout ce qui devait passer est passé. Sinon son reste n'est qu'un calcul.
export const finSure = (mois) => mois.comptes.length > 0 && mois.comptes.every((c) => Number.isFinite(c.solde) && !c.estime && c.soldeLe >= finDuMois(mois.cle)) && [...mois.charges, ...mois.revenus].every((x) => estPassee(x) || !x.montant);
// Ce qui était prévu et n'a jamais été noté. Une fois le mois fini, le bilan le compte comme jamais dépensé.
export const pasNote = (mois) => somme(mois.depenses, (d) => Math.max(0, (d.budget || 0) - depense(d)));
export const parJour = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.floor(Math.min(b.resteBudgets, Math.max(0, b.sansDepenser ?? b.resteBudgets)) / j) : 0; };
// Dans le rouge : ce qu'on peut encore dépenser par jour sans finir sous zéro, à l'euro inférieur.
export const tenable = (b, cle, jour) => { const j = joursRestants(cle, jour); return j ? Math.max(0, euros(b.sansDepenser / j)) : 0; };
// Ce qu'il y a sur les comptes aujourd'hui : le dernier solde, et tout ce qui a été coché ou noté depuis.
export const enCaisse = (mois, b = bilan(mois)) => b.soldes + somme(mois.revenus.filter((r) => r.etat === "passe"), (r) => r.montant) - somme(mois.charges.filter((c) => c.etat === "passe"), (c) => c.montant) - somme(mois.depenses, (d) => depense(d) - dejaSorti(d)) - b.aSortir;
// Le même, compte par compte : { cc : 85,48 €… }. Une épargne gelée n'est pas encore partie.
export const soldesDuJour = ({ gel, ...mois }, options) => estimation({ ...mois, charges: mois.charges.filter(estPassee), revenus: mois.revenus.filter(estPassee) }, { ...options, fini: true });
// Tenir jusqu'au prochain revenu : ce qu'il y a vraiment sur les comptes, jour après jour, sans l'argent dont l'arrivée n'est pas sûre.
//   jusquau(mois, { jour, au, b }) : jour, aujourd'hui (Date). au, le jour du mois visé (28) ; sans lui, tout ce qui reste du mois. b, le bilan déjà calculé, facultatif.
//   Rend null si on ne peut rien dire : mois passé, solde manquant, au déjà passé ou hors du mois. Sinon le moment le plus serré d'ici là :
//   { au, revenu, jours, reste, parJour, prevu, tient, serre, sansDate, attendus }
//     au : le jour visé. revenu : la ligne qui arrive ce jour-là ({ id, nom, montant, jour… }), null si c'est la fin du mois ou un jour demandé sans revenu.
//     jours : jours à tenir, aujourd'hui compris, la veille de au si un revenu y arrive. reste : ce qu'on peut dépenser d'ici là, charges payées (négatif : il manque). parJour : ce reste par jour, jamais négatif.
//     prevu : la part des budgets à dépenser d'ici là, au même rythme chaque jour. tient : le reste suffit pour ces dépenses, à chaque étape. serre : plus serré que le montant par jour de la fin de mois.
//     premier : le premier moment sous zéro ({ jours, reste }), ou null. Le moment rendu est le plus creux, avant que l'argent qui rentre ne remette vraiment le compte au-dessus de zéro : une petite rentrée ne le cache pas.
//     sansDate : charges sans jour connu, comptées comme si elles partaient demain. attendus : revenus sans jour, ou en retard, pas comptés. Aucune date n'est devinée.
export function jusquau(mois, { jour = new Date(), au = null, b = bilan(mois) } = {}) {
  const futur = mois.cle > cleMois(jour), n = joursRestants(mois.cle, jour); if (!n || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const j = futur ? 1 : jour.getDate(), dernier = j + n - 1; if (au !== null && !(Number.isInteger(au) && au >= j && au <= dernier)) return null;
  const le = (x) => (x.jour ? Math.min(x.jour, dernier) : 0); // le 31 d'un mois de 30 jours, c'est le 30
  const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0), C = mois.charges.filter((c) => !estPassee(c) && c.montant > 0), sur = R.filter((r) => le(r) > j || (futur && r.jour)), attendus = R.filter((r) => !sur.includes(r));
  const ici = enCaisse(mois, b);
  // La veille de chaque revenu est un creux. Entre deux revenus, l'argent ne fait que descendre.
  const bout = au === null ? dernier : au > j && sur.some((r) => le(r) === au) ? au - 1 : au, K = [...new Set([...sur.map((r) => le(r) - 1).filter((k) => k >= j && k < bout), bout])].sort((x, y) => x - y);
  const leSoir = (k) => ici + somme(sur.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant), L = K.map((k) => { const jours = k - j + 1, reste = leSoir(k); return { k, jours, reste, prevu: Math.round((b.resteBudgets * jours) / n) }; });
  const p = L.findIndex((y) => y.reste < 0), remonte = p < 0 ? -1 : L.findIndex((y, i) => i > p && leSoir(L[i - 1].k + 1) >= 0), creux = p < 0 ? null : L.slice(p, remonte < 0 ? L.length : remonte).reduce((m, y) => (y.reste < m.reste ? y : m));
  const x = creux || L.reduce((m, y) => (y.reste / y.jours < m.reste / m.jours ? y : m)), revenu = sur.filter((r) => le(r) === x.k + 1).sort((p, q) => q.montant - p.montant)[0] || null, parJourIci = Math.max(0, Math.floor(x.reste / x.jours));
  const fin = b.finApres < 0 ? tenable(b, mois.cle, jour) : parJour(b, mois.cle, jour);
  return { au: revenu ? x.k + 1 : x.k, revenu, jours: x.jours, reste: x.reste, parJour: parJourIci, prevu: x.prevu, tient: L.every((y) => y.reste >= y.prevu), serre: x.reste < 0 ? b.sansDepenser >= 0 : euros(parJourIci) < euros(fin), premier: p < 0 ? null : { jours: L[p].jours, reste: L[p].reste }, sansDate: C.filter((c) => !c.jour), attendus };
}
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
// Le plan se reporte aussi : mêmes lignes, mêmes montants, cases décochées. Un plan fait pour une seule fois ne revient pas ; « deux » ne garde que sa part de chaque mois.
//   restait : { cle, montant, lignes: { id de la ligne : montant } }, ce qui n'avait pas été placé le mois d'avant. mois passé : { cle, faits, sur, place } pour le montrer à côté.
// Ce qui revient chaque mois sur chaque ligne d'un plan, en euros entiers : le même calcul à l'écran et le mois d'après.
export const partMensuelle = (p, total) => { const V = p.lignes.map((l) => l.voulu ?? l.montant); return total === p.montant ? V : repartir(total, V, 100); };
export function reporterPlan(p, de, cle) {
  if (!p?.lignes?.length || de >= cle || p.rythme === "une") return null; const total = p.rythme === "deux" ? p.mensuel || 0 : p.montant; if (!(total > 0)) return null;
  const voulu = (l) => l.voulu ?? l.montant, M = partMensuelle(p, total), neuf = (l) => `${String(l.id).replace(/-\d{4}-\d\d$/, "")}-${cle}`, manque = p.valide ? p.lignes.map((l) => ({ ...l, montant: l.fait ? voulu(l) - l.montant : l.montant })).filter((l) => l.montant > 0) : [];
  const lignes = p.lignes.map(({ fait, cree, pris, avant, apres, parts, actif, voulu: _, ...l }, i) => ({ ...l, id: neuf(l), montant: M[i], fait: false, actif: null })), { restait, dernier, ...x } = p;
  return { ...x, montant: total, lignes, ...(p.rythme === "deux" ? { rythme: "mois", mensuel: total } : {}), ...(manque.length ? { restait: { cle: de, montant: somme(manque, (l) => l.montant), lignes: Object.fromEntries(manque.map((l) => [neuf(l), l.montant])) } } : {}), ...(p.valide ? { dernier: { cle: de, faits: p.lignes.filter((l) => l.fait).length, sur: p.lignes.length, place: somme(p.lignes.filter((l) => l.fait), (l) => l.montant) } } : {}) };
}
// Le plan à reprendre pour un mois qui n'en a pas : celui du mois le plus proche avant lui, ou null.
export const planRepris = (tous, cle) => { const de = Object.keys(tous).filter((k) => k < cle && tous[k].plan).sort().pop(); return de ? reporterPlan(tous[de].plan, de, cle) : null; };

// Un budget baissé pour rattraper ce mois-ci seulement (« Oui, équilibre ») : leger garde le budget d'avant, et le mois suivant le reprend. Changé depuis à la main, c'est le nouveau qui compte.
const sesBudgets = ({ budget, parts }) => ({ budget, ...(parts ? { parts } : {}) });
export const alleger = (d, v) => { const y = mettreBudget(d, Math.max(0, (d.budget || 0) - v)); return { ...y, leger: { de: d.leger?.a === d.budget ? d.leger.de : sesBudgets(d), a: y.budget } }; };
export const habituel = ({ leger, ...d }) => (leger?.de && leger.a === d.budget ? { ...d, ...leger.de } : d);
// suite : { des, champs }, un changement décidé pour plus tard (voir changerSuite).
const suivante = ({ dedans, suite, ...x }, cle) => (!suite ? x : cle >= suite.des ? { ...x, ...suite.champs } : { ...x, suite });
export function moisSuivant(p, cle) {
  return {
    ...moisVide(cle),
    comptes: p.comptes.map(({ estime, neuf, soldeLe, ...c }) => ({ ...c, solde: null })),
    charges: p.charges.filter((c) => !c.unefois).map((c) => ({ ...suivante(c, cle), etat: "avenir" })),
    depenses: p.depenses.filter((d) => !d.unefois).map((d) => ({ ...suivante(habituel(d), cle), ops: [] })),
    revenus: p.revenus.filter((r) => !r.unefois).map((r) => ({ ...suivante(r, cle), etat: null })),
    matelas: p.matelas,
    plan: reporterPlan(p.plan, p.cle, cle),
  };
}

// L'épargne gelée le mois d'avant et pas encore mise de côté : elle est toujours sur le compte, on propose de la garder. { cle, montant }, ou null si ce mois a déjà répondu (gel, gelVu).
export function gelDAvant(tous, mois) {
  if (mois.gel > 0 || mois.gelVu) return null; const cle = tous[mois.reprise] ? mois.reprise : decaler(mois.cle, -1), p = cle < mois.cle ? tous[cle] : null, montant = p?.gel > 0 ? p.gel - somme(p.versements, (v) => v.montant) : 0;
  return montant >= 100 ? { cle, montant } : null;
}

// Le mois dont un nouveau mois reprend les lignes : le plus proche avant lui, sinon le premier après.
export const moisModele = (cles, cle) => { const L = [...cles].sort(); return L.filter((k) => k < cle).pop() ?? L.find((k) => k > cle) ?? null; };
// Ce qu'il restera sur chaque compte à la fin du mois.
// Une épargne gelée y est encore : le mois d’après propose de la garder, sans la retirer deux fois.
export const estimation = (mois, options) => Object.fromEntries(bilan({ ...mois, gel: null }, options).parCompte.map((c) => [c.id, c.apres]));
// Préparer un mois à venir sans attendre les vrais soldes. Ce qui reste fin février ne contient pas encore la paye de mars.
export const estimer = (mois, montants) => ({ ...mois, comptes: mois.comptes.map((c) => (c.id in montants ? { ...c, solde: montants[c.id], estime: true } : c)), revenus: mois.revenus.map((r) => (r.etat ? r : { ...r, etat: "avenir" })) });

// Mise à jour des soldes en cours de mois : tout ce qui est déjà passé est désormais dans la photo.
// passes : les lignes pas encore cochées que la personne dit passées en recopiant son solde.
export function nouvellePhoto(mois, soldes, passes = []) {
  const vus = new Set(passes), ligne = ({ dedans, ...x }) => (x.etat === "passe" || vus.has(x.id) ? { ...x, etat: "inclus" } : x);
  return {
    ...mois,
    comptes: mois.comptes.map(({ estime, ...c }) => ({ ...c, solde: soldes[c.id] ?? c.solde })),
    charges: mois.charges.map(ligne),
    revenus: mois.revenus.map(ligne),
    depenses: mois.depenses.map((d) => inclure(d)),
    versements: mois.versements.map((v) => ({ ...v, inclus: true })),
    virementsFaits: (mois.virementsFaits || []).map(({ vu, ...v }) => ({ ...v, inclus: true })),
  };
}
// Les lignes, en plus petit nombre, dont la somme fait exactement ce total. null si aucune, ou s'il y a trop de lignes pour que ce soit un indice.
function combinaison(L, total) {
  if (L.length > 12) return null; let mieux = null, n = Infinity;
  for (let k = 0; k < 1 << L.length; k++) { let t = 0, c = 0; for (let i = 0; i < L.length; i++) if ((k >> i) & 1) { t += L[i].montant; c++; } if (t === total && c < n) { n = c; mieux = k; } }
  return mieux === null ? null : L.filter((_, i) => (mieux >> i) & 1);
}
// Ce que la hausse ou la baisse d'un solde laisse deviner : une paye arrivée, un loyer parti. Une proposition, jamais une décision.
export function deviner(mois, soldes, jour = new Date()) {
  const L = new Set(), seul = mois.comptes.length < 2, ceJour = mois.cle === cleMois(jour) ? jour.getDate() : 0;
  for (const c of mois.comptes) {
    if (!Number.isFinite(soldes[c.id]) || !Number.isFinite(c.solde)) continue;
    const ici = (x) => seul || x.compte === c.id, fait = (l) => somme(mois[l].filter((x) => ici(x) && x.etat === "passe"), (x) => x.montant), attente = (l) => mois[l].filter((x) => ici(x) && !estPassee(x) && x.montant > 0).sort((a, b) => b.montant - a.montant);
    // Écart entre le solde recopié et celui qu'on attendait d'après ce qui est coché et noté.
    let ecart = soldes[c.id] - c.solde - fait("revenus") + fait("charges") + somme(mois.depenses.flatMap((d) => d.ops.filter((o) => !o.inclus && (seul || (o.compte ?? d.compte) === c.id))), (o) => o.montant) + somme(mois.versements.filter((v) => !v.inclus && (seul || v.compte === c.id)), (v) => v.montant);
    // Quelques lignes expliquent l'écart au centime : c'est presque sûrement elles.
    const juste = combinaison([...attente("revenus"), ...attente("charges").map((x) => ({ ...x, montant: -x.montant })), ...(seul ? [] : mois.versements.filter((v) => !v.inclus && v.montant > 0 && !mois.comptes.some((y) => y.id === v.compte)).map((v) => ({ id: null, montant: -v.montant })))], ecart);
    if (juste) { juste.forEach((x) => x.id !== null && L.add(x.id)); continue; }
    for (const r of attente("revenus")) if (ecart >= r.montant / 2) { L.add(r.id); ecart -= r.montant; }
    for (const x of attente("charges")) if (Math.abs(ecart + x.montant) <= 100 || (x.jour && x.jour <= ceJour && ecart <= -x.montant * 0.9)) { L.add(x.id); ecart += x.montant; }
  }
  return L;
}

// --- postes de dépense ---------------------------------------------------------------------------
// « Autres dépenses », même renommé : le poste de secours, celui qui range ce qui n'a pas de place.
export const secours = (mois) => mois.depenses.find((d) => d.fin) || mois.depenses.find((d) => d.nom === "Autres dépenses");
// Supprimer un poste sans perdre ses dépenses : elles passent dans le poste choisi, sinon celui de secours, avec leur compte et le nom du poste en note.
export function garderOps(mois, id, neuf, vers) {
  const x = mois.depenses.find((d) => d.id === id), L = mois.depenses.filter((d) => d.id !== id); if (!x?.ops?.length) return { ...mois, depenses: L };
  const but = L.find((d) => d.id === vers) || secours({ depenses: L }) || { id: neuf, nom: "Autres dépenses", icone: "package", budget: 0, compte: x.compte, ops: [], fin: true };
  const ops = x.ops.map((o) => ({ ...o, ...(!o.compte && x.compte !== but.compte ? { compte: x.compte } : {}), note: o.note || x.nom })), plein = { ...but, ops: [...(but.ops || []), ...ops] };
  return { ...mois, depenses: L.includes(but) ? L.map((d) => (d === but ? plein : d)) : [...L, plein] };
}
export const renommerPoste = (mois, id, { nom, icone }) => ({ ...mois, depenses: mois.depenses.map((d) => (d.id === id ? { ...d, nom, icone } : d)) });
export const rangerPostes = (mois, ordre) => { const r = (d) => { const i = ordre.indexOf(d.id); return i < 0 ? 1e6 : i; }; return { ...mois, depenses: [...mois.depenses].sort((a, b) => r(a) - r(b)) }; };
// Une catégorie change pour ce mois et les suivants. Les mois passés restent tels qu'ils ont été vécus.
export const dansLaSuite = (tous, cle, f) => { for (const k of Object.keys(tous)) if (k >= cle) tous[k] = f(tous[k]); };
// Une charge, un budget ou un revenu qui revient, ajouté, changé ou arrêté : les mois déjà préparés suivent. liste : "charges", "depenses" ou "revenus". cle : le mois où la personne agit.
//   Chaque fonction change tous (à appeler dans maj()) et rend { mois: [les mois touchés], … }. Un mois passé ne bouge jamais.
const nomPlat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const apresLui = (tous, cle) => Object.keys(tous).filter((k) => k > cle).sort(), jumelle = (m, liste, x) => m[liste].find((y) => y.id === x.id) || m[liste].find((y) => nomPlat(y.nom) === nomPlat(x.nom) && !y.unefois);
const attendue = (liste, x) => { const { dedans, ops, ...y } = x; return liste === "depenses" ? { ...y, ops: [] } : { ...y, etat: liste === "revenus" ? null : "avenir" }; };
export function ajouterSuite(tous, cle, liste, x) {
  const L = [cle]; tous[cle] = { ...tous[cle], [liste]: [...tous[cle][liste], x] };
  if (!x.unefois) for (const k of apresLui(tous, cle)) { const m = tous[k]; if (jumelle(m, liste, x)) continue; const y = attendue(liste, x); if (!m.comptes.some((c) => c.id === y.compte)) y.compte = m.comptes[0]?.id ?? null; tous[k] = { ...m, [liste]: [...m[liste], y] }; L.push(k); }
  return { mois: L };
}
// des : le premier mois au nouveau montant. Sans réponse : ce mois-ci si la ligne n'est pas encore passée, sinon le suivant.
export function changerSuite(tous, cle, liste, id, champs, { des = null } = {}) {
  const x = tous[cle]?.[liste].find((y) => y.id === id); if (!x) return { mois: [], des: null }; const debut = des || (liste !== "depenses" && estPassee(x) ? decaler(cle, 1) : cle), L = [];
  for (const k of [cle, ...apresLui(tous, cle)]) if (k >= debut) { const m = tous[k], y = jumelle(m, liste, x); if (!y || (k !== cle && (y.unefois || (liste !== "depenses" && y.etat === "inclus")))) continue; tous[k] = { ...m, [liste]: m[liste].map((z) => (z === y ? { ...z, ...champs } : z)) }; L.push(k); }
  if (debut > cle) tous[cle] = { ...tous[cle], [liste]: tous[cle][liste].map((z) => (z === x ? { ...z, suite: { des: debut, champs: { ...z.suite?.champs, ...champs } } } : z)) }; // les mois pas encore préparés le prendront
  return { mois: L, des: debut };
}
// Une charge ou un revenu ajouté, corrigé ou supprimé à la main : les mois déjà préparés suivent, sauf là où la personne avait mis autre chose. avant : null si la ligne est neuve. apres : null si elle s'en va. Rend les mois touchés.
export function suivreLigne(tous, cle, liste, avant, apres) {
  const L = [], pareil = (a, b) => (a ?? null) === (b ?? null), seule = (z) => !z || !!z.unefois, part = !seule(avant) && seule(apres), vient = !seule(apres) && (seule(avant) || pareil(avant.montant, null));
  if (seule(avant) && seule(apres)) return L; if (!part && pareil(apres.montant, null)) return L;
  for (const k of apresLui(tous, cle)) {
    const m = tous[k], y = jumelle(m, liste, avant || apres), la = (c) => m.comptes.some((z) => z.id === c); if (y && (y.unefois || estPassee(y))) continue;
    if (!y) { if (!vient) continue; const z = { ...attendue(liste, apres), ...(m.genere ? { etat: "avenir" } : {}) }; if (!la(z.compte)) z.compte = m.comptes[0]?.id ?? null; tous[k] = { ...m, [liste]: [...m[liste], z] }; L.push(k); continue; }
    if (part) { if (!pareil(y.montant, avant.montant)) continue; tous[k] = { ...m, [liste]: m[liste].filter((z) => z !== y) }; L.push(k); continue; }
    if (!avant) continue; const C = ["nom", "icone", "montant", "jour", "compte"].filter((c) => !pareil(avant[c], apres[c]) && pareil(y[c], avant[c]) && (c !== "compte" || la(apres[c]))); if (!C.length) continue;
    const n = { ...y }; for (const c of C) if (apres[c] === undefined) delete n[c]; else n[c] = apres[c]; tous[k] = { ...m, [liste]: m[liste].map((z) => (z === y ? n : z)) }; L.push(k);
  }
  return L;
}
// Arrêter une ligne qui revient. Déjà passée ce mois-ci, elle a vraiment été payée : elle reste dans ce mois (gardee) et ne reviendra plus.
export function arreterSuite(tous, cle, liste, id) {
  const m = tous[cle], x = m?.[liste].find((y) => y.id === id); if (!x) return { mois: [], gardee: false }; const gardee = liste === "depenses" ? !!x.ops?.length : estPassee(x), L = [cle];
  tous[cle] = { ...m, [liste]: gardee ? m[liste].map((y) => (y === x ? { ...y, unefois: true } : y)) : m[liste].filter((y) => y !== x) };
  for (const k of apresLui(tous, cle)) { const n = tous[k], y = jumelle(n, liste, x); if (!y || y.unefois || (liste === "depenses" ? y.ops?.length : estPassee(y))) continue; tous[k] = { ...n, [liste]: n[liste].filter((z) => z !== y) }; L.push(k); }
  return { mois: L, gardee };
}
// Un compte s'en va : ses lignes et sa part des postes passent aux autres. Seul son solde disparaît du total.
export function retirerComptes(mois, partis) {
  const loin = new Set(partis), comptes = mois.comptes.filter((c) => !loin.has(c.id)), a = comptes[0]?.id ?? null, ligne = (x) => (loin.has(x.compte) ? { ...x, compte: a } : x);
  return {
    ...mois, comptes, charges: mois.charges.map(ligne), revenus: mois.revenus.map(ligne),
    depenses: mois.depenses.map((d) => { const L = comptesDe(d).filter((c) => !loin.has(c)); return { ...mettreComptes(d, L.length ? L : [a]), ops: (d.ops || []).map(({ compte, ...o }) => (compte && !loin.has(compte) ? { ...o, compte } : o)) }; }),
    virementsFaits: (mois.virementsFaits || []).filter((v) => !loin.has(v.de) && !loin.has(v.vers)),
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
  if (n) return `${n} ${nom}${n > 1 ? "s" : ""} sans montant`;
  const c = etape === "revenus" ? liste.filter((r) => !r.etat).length : 0;
  return c ? `${c} revenu${c > 1 ? "s" : ""} à confirmer` : "";
}

// Un mois commencé en cours de route : on demande ce qui reste à dépenser, pas le mois entier.
export const entame = (mois, jour = new Date()) => !mois.genere && mois.cle === cleMois(jour) && jour.getDate() > 8;
// Les étapes remplies mais pas encore validées : tout y est, il ne manque que l'accord de la personne.
// Une étape vide n'en fait pas partie : « aucune charge » est une réponse à donner soi-même. Sans les comptes, rien. doute(etape) : une question attend, l'étape est à ouvrir.
export function etapesRemplies(mois, parcours, doute = () => false) {
  const L = etapesDe(parcours).filter((e) => !mois.etapes[e] && !manquePour(e, mois) && (e === "matelas" || mois[e].length > 0) && !doute(e));
  return (mois.etapes.comptes && !manquePour("comptes", mois)) || L.includes("comptes") ? L : [];
}
// Passe ces étapes au vert. Des dépenses validées en cours de mois ne valent que pour la fin du mois (partiel).
export function validerEtapes(mois, liste, jour = new Date()) {
  const { partiel, ...m } = mois, dep = liste.includes("depenses") && !mois.genere, part = dep ? entame(mois, jour) : partiel;
  return { ...m, etapes: { ...mois.etapes, ...Object.fromEntries(liste.map((e) => [e, 1])) }, ...(part ? { partiel: true } : {}) };
}

// Météo du mois : la même information que le montant, en un coup d'œil.
export const meteo = (b) => (b.finApres < 0 ? "orage" : b.finApres < Math.max(b.matelas, 5000) || b.creux ? "nuage" : "soleil"); // sans rien ou presque qui rentre, jamais « beau temps »
