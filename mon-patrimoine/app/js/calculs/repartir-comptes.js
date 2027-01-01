// Des comptes qui paient les charges, des comptes pour le quotidien : combien virer de l'un à l'autre, et dans quel ordre.
// Chaque compte des charges garde ce qui doit encore en partir, plus sa réserve. Le reste va sur les comptes du quotidien, qui démarrent avec la même somme, avant leurs propres charges. Tout est en centimes.
const somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0);

/** La règle de la personne : { charges: [ids des comptes qui paient les charges], reserve: { id: centimes }, garder : true, le surplus reste sur ces comptes ; false, il va au quotidien ; absent, le mois le dit }. null quand elle n'en a pas, ou qu'elle ne va plus avec ses comptes. */
export function regleVirements(v, comptes) {
  const ids = new Set((comptes || []).map((c) => c.id)), charges = [...new Set(Array.isArray(v?.charges) ? v.charges.map(String) : [])].filter((c) => ids.has(c)); if (!charges.length || charges.length >= ids.size) return null;
  return { charges, reserve: Object.fromEntries(charges.map((c) => [c, Number.isFinite(v?.reserve?.[c]) && v.reserve[c] > 0 ? Math.round(v.reserve[c]) : 0])), ...(typeof v?.garder === "boolean" ? { garder: v.garder } : {}) };
}
// Le même niveau partout : ceux qui ont le moins reçoivent en premier. Un compte ne descend jamais sous ce qui doit en partir (plancher), et on ne lui reprend rien.
// D'abord, de quoi ne passer sous zéro aucun jour, avant la paye non plus (fond) : l'égalité vient après. garder : on s'arrête là, le surplus ne bouge pas.
const trouDe = (q) => (q.fond < 0 ? Math.ceil(-q.fond / 100) * 100 : 0);
function remplir(Q, total, garder) {
  const R = Object.fromEntries(Q.map((q) => [q.id, 0])); let reste = total;
  for (const q of [...Q].sort((a, b) => trouDe(b) - trouDe(a))) { const x = Math.min(reste, Math.max(0, garder ? Math.ceil((q.plancher - q.la) / 100) * 100 : q.plancher - q.la, trouDe(q))); R[q.id] += x; reste -= x; }
  while (reste > 0 && !garder) {
    const N = Q.map((q) => ({ q, v: q.la + (q.part || 0) + R[q.id] })).sort((a, b) => a.v - b.v), bas = N.filter((x) => x.v === N[0].v), haut = N.find((x) => x.v > N[0].v), place = haut ? (haut.v - N[0].v) * bas.length : Infinity, x = Math.min(reste, place), part = Math.floor(x / bas.length); let plus = x - part * bas.length;
    for (const { q } of bas) R[q.id] += part + (plus-- > 0 ? 1 : 0); reste -= x;
  }
  return R;
}
/** C : [{ id, personne, la : ce qu'il y aura dessus avant les dépenses, charges à venir retirées ; sort : ce qui en partira encore, dépenses et versements ; part : les charges à venir déjà retirées de la }].
 * fond : le soir le plus bas du compte d'ici la fin du mois, dépenses comprises, quand on le connaît.
 * Rend { ok, manque, etapes: [{ de, vers, montant, rang, reste, ensuite }], garde: { id: centimes } }. rang 1 : entre les comptes des charges, d'abord. rang 2 : vers le quotidien, ensuite. */
export function repartirComptes(C, regle) {
  const K = C.filter((c) => regle.charges.includes(c.id)).map((c) => ({ ...c, libre: c.la - c.sort - regle.reserve[c.id] })), Q = C.filter((c) => !regle.charges.includes(c.id)).map((c) => ({ ...c, plancher: c.sort })), pool = somme(K, (k) => k.libre); if (!K.length || !Q.length) return null;
  if (pool < 0) return { ok: false, manque: -pool, etapes: [] };
  const R = remplir(Q, pool, regle.garder), source = (q) => [...K].sort((a, b) => (b.personne === q.personne) - (a.personne === q.personne) || b.libre - a.libre)[0], sorties = Object.fromEntries(K.map((k) => [k.id, []])), S = Object.fromEntries(C.map((c) => [c.id, c.la])), etapes = [];
  for (const q of [...Q].sort((a, b) => trouDe(b) - trouDe(a))) if (R[q.id] > 0) sorties[source(q).id].push(q);
  const poser = (de, vers, montant, rang) => { S[de] -= montant; S[vers] += montant; if (montant >= 100) etapes.push({ de, vers, montant, rang, reste: S[de], ensuite: S[vers] }); };
  const Z = K.map((k) => ({ id: k.id, z: k.libre - somme(sorties[k.id], (q) => R[q.id]) })), plus = Z.filter((x) => x.z > 0).sort((a, b) => b.z - a.z), moins = Z.filter((x) => x.z < 0).sort((a, b) => a.z - b.z);
  for (const v of moins) for (const d of plus) { const x = Math.min(d.z, -v.z); if (x > 0) { d.z -= x; v.z += x; poser(d.id, v.id, x, 1); } }
  for (const k of K) for (const q of sorties[k.id]) poser(k.id, q.id, R[q.id], 2);
  return { ok: true, manque: 0, etapes };
}

// --- selon les dates : un virement ne part que d'un argent déjà là ---------------------------------------------------------
const euros = (c) => Math.floor(c / 100) * 100;
/** Le soir le plus bas d'un compte d'ici la fin du mois, ses dépenses prévues parties au même rythme chaque jour. la : ce qu'il aura à la fin, avant ses dépenses ; du, n : aujourd'hui, et les jours qui restent. */
export function fondDe(la, revenus, charges, depenses, du, n) {
  const x = la - somme(revenus, (r) => r.montant) + somme(charges, (c) => c.montant), fin = du + n - 1;
  return Math.min(...Array.from({ length: n }, (_, i) => x + somme(revenus.filter((r) => r.jour > du && Math.min(r.jour, fin) <= du + i), (r) => r.montant) - somme(charges.filter((c) => Math.min(c.jour, fin) <= du + i), (c) => c.montant) - Math.round((depenses * (i + 1)) / n)));
}
/** Le moment le plus creux d'un compte d'ici la fin du mois, sans ses dépenses. la : ce qu'il aura à la fin, tout compté ; revenus, charges : [{ jour, montant }] encore attendus. Un revenu sans jour, ou en retard, n'est compté qu'à la fin. Rend { bas, avant } : avant, le premier jour sous zéro. depuis : le creux à partir de ce jour-là, une fois passé ce qui y tombe. */
export function creuxDe(la, revenus = [], charges = [], jour = 0, depuis = jour) {
  const sur = revenus.filter((r) => r.jour > jour); let x = la - somme(revenus, (r) => r.montant), bas = x + somme(charges.filter((c) => c.jour > jour), (c) => c.montant), avant = null; x = bas;
  for (const e of [...charges.filter((c) => c.jour > jour).map((c) => ({ j: c.jour, m: -c.montant })), ...sur.map((r) => ({ j: r.jour, m: r.montant }))].sort((a, b) => a.j - b.j || a.m - b.m)) { x += e.m; if (x < 0) avant ??= e.j; bas = e.j <= depuis ? x : Math.min(bas, x); }
  return { bas, avant };
}
const poserA = (C, de, vers, x) => C.map((c) => (c.id === de ? { ...c, la: c.la - x, bas: c.bas - x, fond: c.fond - x } : c.id === vers ? { ...c, la: c.la + x, bas: c.bas + x, fond: c.fond + x } : c)); // fond inconnu : le reste
/** La règle, étalée. C : comme repartirComptes, avec bas (le creux du compte), avant (son jour), dates (les jours où un revenu y arrive) et creux(jour), son creux à partir de ce jour-là.
 * En plus, chaque étape porte tard: true quand elle attend un revenu, avec jour quand il est connu : ce jour-là, l'argent est vraiment sur le compte, et rang 0 quand elle avance de quoi payer une charge qui part avant la paye (pour: le jour). court : ce qui manque avant la paye, sans compte pour l'avancer. */
export function etalerComptes(C0, regle) {
  let C = C0, avances = [], court = null; if (!repartirComptes(C, regle)?.ok) return repartirComptes(C, regle);
  const tient = (c) => (regle.charges.includes(c.id) ? c.bas - c.sort - regle.reserve[c.id] : c.bas), libre = (c) => euros(Math.max(0, tient(c))), couper = () => {
    const P = Object.fromEntries(C.map((c) => [c.id, c.bas < c.la ? euros(tient(c)) : tient(c)])), B = Object.fromEntries(C.map((c) => [c.id, c.bas])), X = [], T = [];
    for (const v of repartirComptes(C, regle).etapes) {
      const x = Math.max(0, Math.min(v.montant, P[v.de])); P[v.de] -= x; B[v.de] -= x; B[v.vers] += x; if (v.rang === 1) P[v.vers] += x;
      if (x >= 100) X.push({ ...v, montant: x }); if (v.montant - x >= 100) T.push({ ...v, montant: v.montant - x, tard: true }); else if (x >= 100) X.at(-1).montant = v.montant;
    }
    return { X, T, B };
  };
  // Les virements du jour ne suffisent pas à tenir jusqu'à la paye : ce qui manque est avancé en une fois, d'un seul compte si possible, un compte des charges d'abord, puis la même personne.
  for (let tour = 0; tour < 2 && !court; tour++) for (const id of regle.charges) {
    if (couper().B[id] > -100) continue; const moi = C.find((c) => c.id === id), trou = Math.ceil(-moi.bas / 100) * 100; let reste = trou;
    for (const d of C.filter((c) => c.id !== id && libre(c) >= 100).sort((a, b) => (libre(b) >= trou) - (libre(a) >= trou) || regle.charges.includes(b.id) - regle.charges.includes(a.id) || (b.personne === moi.personne) - (a.personne === moi.personne) || libre(b) - libre(a))) {
      const x = Math.min(reste, libre(d)); avances.push({ de: d.id, vers: id, montant: x, rang: 0, pour: moi.avant }); C = poserA(C, d.id, id, x); reste -= x; if (reste < 100) break;
    }
    if (reste >= 100) court = { compte: id, montant: reste, avant: moi.avant };
  }
  // Ce qui attend : jour de paye après jour de paye, ce que les comptes peuvent alors donner. Un petit reste passe au jour suivant.
  const { X, T } = couper(), suite = [], jours = [...new Set(C0.flatMap((c) => c.dates || []))].sort((a, b) => a - b); let reste = T, faits = X;
  for (const [i, jour] of (T.length ? jours : []).entries()) {
    for (const v of faits) C = poserA(C, v.de, v.vers, v.montant); faits = []; const avant = C; C = C.map((c) => { const c0 = C0.find((y) => y.id === c.id); return { ...c, bas: c0.creux(jour) + c.la - c0.la, fond: undefined }; });
    const P = couper(); if (i < jours.length - 1 && somme(P.X, (v) => v.montant) < 5000) { C = avant; continue; } faits = P.X; reste = P.T; suite.push(...P.X.map((v) => ({ ...v, tard: true, jour }))); if (!reste.length) break;
  }
  const E = []; for (const v of [...avances, ...X, ...suite, ...reste]) { const la = E.find((y) => y.de === v.de && y.vers === v.vers && !!y.tard === !!v.tard && y.jour === v.jour); if (la) la.montant += v.montant; else E.push({ ...v }); }
  return { ok: true, manque: 0, etapes: E, ...(court ? { court } : {}) };
}
