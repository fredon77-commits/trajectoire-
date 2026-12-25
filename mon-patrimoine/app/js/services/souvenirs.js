// La mémoire de Starflit : les phrases que Pépite a déjà apprises, écrites en chiffres. Une question neuve est comparée à toutes, et les plus proches votent.
// Elle rattrape ce que le classeur seul laisse passer : une tournure déjà vue, un appel à l'aide dit autrement. Rien de personnel ici : ce sont des phrases d'exemple, jamais celles de la personne.
// Partagé avec outils/entrainer.mjs, qui écrit contenu/souvenirs.js.

const K = 12, PAIRE = 0.45, GRAND = 1 << 14;
/** Le code d'un mot : un signe pour les plus courants, deux pour les autres. Le dernier signe dit « un mot rare ». */
export const codes = (signes, n) => { const S = signes.length, fin = S - 1; let U = fin; while (U > 0 && U + (fin - U) * S < n) U--; return { U, fin, S, max: U + (fin - U) * S, dire: (i) => (i < 0 ? signes[fin] : i < U ? signes[i] : signes[U + Math.floor((i - U) / S)] + signes[(i - U) % S]) }; };

/** donnees : { mots, classes: [[sujet, poids, "phrases codées"]] } ; signes : les signes du code ; motsDe(phrase) -> ses mots. Rend f(phrase) -> { max, parts }. Rien n'est déplié avant la première phrase ; f.avancer() déplie un peu, et dit s'il en reste. */
export function rappeler(donnees, signes, motsDe) {
  let m = null, travail = null;
  function* ouvrir() {
    const V = donnees.mots.split(" "), rang = new Map(V.map((w, i) => [w, i])), { U, fin, S } = codes(signes, V.length), T = new Int16Array(128); [...signes].forEach((c, i) => { T[c.charCodeAt(0)] = i; });
    const mots = [], debut = [0], sujet = [], poids = [], ids = donnees.classes.map((c) => c[0]);
    for (const [c, [, p, s]] of donnees.classes.entries()) { for (let j = 0; j <= s.length; j++) { const x = s.charCodeAt(j); if (j === s.length || x === 32) { debut.push(mots.length); sujet.push(c); poids.push(p); continue; } const v = T[x]; mots.push(v === fin ? -1 : v < U ? v : U + (v - U) * S + T[s.charCodeAt(++j)]); } if (c % 80 === 79) yield; }
    // Combien de phrases portent chaque mot, chaque paire : ce qui est rare pèse plus. Une phrase est rangée une fois par mot, même s'il y revient.
    const N = sujet.length, cle = new Map(), listes = [], rares = new Float32Array(N), parPhrase = Array(N);
    for (let i = 0; i < N; i++) {
      const L = [], voir = (k) => { let r = cle.get(k); if (r === undefined) { cle.set(k, (r = listes.length)); listes.push([i]); } else { const l = listes[r]; if (l[l.length - 1] === i) return; l.push(i); } L.push(r); };
      for (let j = debut[i]; j < debut[i + 1]; j++) { const a = mots[j]; if (a < 0) rares[i]++; else voir(a); if (j > debut[i]) { const b = mots[j - 1]; if (a < 0 || b < 0) rares[i] += PAIRE * PAIRE; else voir((b + 1) * GRAND + a); } } parPhrase[i] = L; if (i % 1500 === 1499) yield;
    }
    const val = new Float32Array(listes.length); for (const [k, r] of cle) val[r] = Math.log((1 + N) / (1 + listes[r].length)) * (k >= GRAND ? PAIRE : 1); yield;
    const seul = Math.log((1 + N) / 2) ** 2, norme = new Float32Array(N); for (let i = 0; i < N; i++) { let n = rares[i] * seul; for (const r of parPhrase[i]) n += val[r] * val[r]; norme[i] = Math.sqrt(n) || 1; }
    return { rang, cle, val, listes, norme, sujet, poids, ids, jamais: Math.log(1 + N), Q: new Float32Array(N) };
  }
  const avancer = () => { if (m) return false; travail ??= ouvrir(); const x = travail.next(); if (x.done) { m = x.value; travail = null; } return !m; };
  const f = (phrase) => {
    while (avancer()); const W = motsDe(phrase).map((w) => m.rang.get(w) ?? -1), X = new Set(); let n = 0; W.forEach((a, i) => { if (a < 0) n += m.jamais ** 2; else X.add(a); if (i) { if (a < 0 || W[i - 1] < 0) n += (m.jamais * PAIRE) ** 2; else X.add((W[i - 1] + 1) * GRAND + a); } });
    const vus = [], { Q } = m; for (const k of X) { const r = m.cle.get(k); if (r === undefined) { n += (m.jamais * (k >= GRAND ? PAIRE : 1)) ** 2; continue; } const v = m.val[r], v2 = v * v; n += v2; for (const i of m.listes[r]) { if (!Q[i]) vus.push(i); Q[i] += v2; } }
    n = Math.sqrt(n) || 1; const H = []; for (const i of vus) { const s = Q[i] / m.norme[i] / n; Q[i] = 0; if (H.length < K || s > H[K - 1][1]) { let j = Math.min(H.length, K - 1); while (j > 0 && H[j - 1][1] < s) { H[j] = H[j - 1]; j--; } H[j] = [i, s]; } }
    const parts = new Map(); let tout = 0; for (const [i, s] of H) { const v = s ** 3 * m.poids[i], id = m.ids[m.sujet[i]]; tout += v; parts.set(id, (parts.get(id) || 0) + v); } for (const [id, v] of parts) parts.set(id, v / (tout || 1));
    return { max: H[0]?.[1] || 0, parts };
  };
  f.avancer = avancer; return f;
}
