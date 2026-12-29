// Des comptes qui paient les charges, des comptes pour le quotidien : combien virer de l'un à l'autre, et dans quel ordre.
// Chaque compte des charges garde ce qui doit encore en partir, plus sa réserve. Le reste va sur les comptes du quotidien, qui démarrent à égalité. Tout est en centimes.
const somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0);

/** La règle de la personne : { charges: [ids des comptes qui paient les charges], reserve: { id: centimes } }. null quand elle n'en a pas, ou qu'elle ne va plus avec ses comptes. */
export function regleVirements(v, comptes) {
  const ids = new Set((comptes || []).map((c) => c.id)), charges = [...new Set(Array.isArray(v?.charges) ? v.charges.map(String) : [])].filter((c) => ids.has(c)); if (!charges.length || charges.length >= ids.size) return null;
  return { charges, reserve: Object.fromEntries(charges.map((c) => [c, Number.isFinite(v?.reserve?.[c]) && v.reserve[c] > 0 ? Math.round(v.reserve[c]) : 0])) };
}
// Le même niveau partout : ceux qui ont le moins reçoivent en premier. Un compte ne descend jamais sous ce qui doit en partir (plancher), et on ne lui reprend rien.
function remplir(Q, total) {
  const R = Object.fromEntries(Q.map((q) => [q.id, 0])); let reste = total;
  for (const q of Q) { const x = Math.min(reste, Math.max(0, q.plancher - q.la)); R[q.id] += x; reste -= x; }
  while (reste > 0) {
    const N = Q.map((q) => ({ q, v: q.la + R[q.id] })).sort((a, b) => a.v - b.v), bas = N.filter((x) => x.v === N[0].v), haut = N.find((x) => x.v > N[0].v), place = haut ? (haut.v - N[0].v) * bas.length : Infinity, x = Math.min(reste, place), part = Math.floor(x / bas.length); let plus = x - part * bas.length;
    for (const { q } of bas) R[q.id] += part + (plus-- > 0 ? 1 : 0); reste -= x;
  }
  return R;
}
/** C : [{ id, personne, la : ce qu'il y aura dessus avant les dépenses, charges à venir retirées ; sort : ce qui en partira encore, dépenses et versements }].
 * Rend { ok, manque, etapes: [{ de, vers, montant, rang, reste, ensuite }], garde: { id: centimes } }. rang 1 : entre les comptes des charges, d'abord. rang 2 : vers le quotidien, ensuite. */
export function repartirComptes(C, regle) {
  const K = C.filter((c) => regle.charges.includes(c.id)).map((c) => ({ ...c, libre: c.la - c.sort - regle.reserve[c.id] })), Q = C.filter((c) => !regle.charges.includes(c.id)).map((c) => ({ ...c, plancher: c.sort })), pool = somme(K, (k) => k.libre); if (!K.length || !Q.length) return null;
  if (pool < 0) return { ok: false, manque: -pool, etapes: [] };
  const R = remplir(Q, pool), source = (q) => [...K].sort((a, b) => (b.personne === q.personne) - (a.personne === q.personne) || b.libre - a.libre)[0], sorties = Object.fromEntries(K.map((k) => [k.id, []])), S = Object.fromEntries(C.map((c) => [c.id, c.la])), etapes = [];
  for (const q of Q) if (R[q.id] > 0) sorties[source(q).id].push(q);
  const poser = (de, vers, montant, rang) => { S[de] -= montant; S[vers] += montant; if (montant >= 100) etapes.push({ de, vers, montant, rang, reste: S[de], ensuite: S[vers] }); };
  const Z = K.map((k) => ({ id: k.id, z: k.libre - somme(sorties[k.id], (q) => R[q.id]) })), plus = Z.filter((x) => x.z > 0).sort((a, b) => b.z - a.z), moins = Z.filter((x) => x.z < 0).sort((a, b) => a.z - b.z);
  for (const v of moins) for (const d of plus) { const x = Math.min(d.z, -v.z); if (x > 0) { d.z -= x; v.z += x; poser(d.id, v.id, x, 1); } }
  for (const k of K) for (const q of sorties[k.id]) poser(k.id, q.id, R[q.id], 2);
  return { ok: true, manque: 0, etapes };
}
