// Le total de la personne au fil du temps : ce qui l'a fait bouger, et ses fins de mois. Tout part des photos gardées (E.histo), rien n'est estimé.
import { positions, totalDepuis, depuisLe, debutDe } from "./performance.js";
import { synthese } from "./patrimoine.js";
import { somme } from "./budget.js";
import { aPart } from "./a-part.js";

const valeur = (x) => x.net + (x.comptes || 0), dette = (x) => (typeof x.brut === "number" ? x.brut - x.net : null);

/** Ce qui a fait bouger le total sur une période. s : ce que rend possede(). cours : les derniers prix connus.
 * -> null, ou { depuis, complet, total, L: [{ cle, v, biens?, nom?, n? }], manquent } ; les montants de L font exactement le total. */
export function bouge(E, s, cle, { maintenant = Date.now() } = {}) {
  const t = totalDepuis(E.histo, s, cle, maintenant), h = t && (E.histo || []).findLast((x) => x.d === t.depuis); if (!t?.g || !h) return null;
  const seules = synthese(E.actifs), r = depuisLe(positions(E, { vue: "biens" }), t.depuis, maintenant), du = dette(h);
  // Un dividende arrivé sur un compte est déjà dans sa ligne à lui : on ne le compte pas deux fois.
  if (Array.isArray(h.cpt)) for (const c of s.comptes || []) if (c.solde && !h.cpt.includes(c.id)) r.neuves.push({ id: c.id, nom: c.nom, v: c.solde, compte: true });
  const P = Array.isArray(h.cpt) ? aPart(E).filter((x) => x.sorti && h.cpt.includes(x.id)) : [];
  const comptes = s.net - seules.net + somme(P, (x) => x.sorti) - (h.comptes || 0) - somme(r.neuves.filter((x) => x.compte), (x) => x.v) + r.courants - r.sortis, credits = du === null ? 0 : du - seules.dette, N = r.neuves.sort((a, b) => b.v - a.v), seule = N.length > 3 ? [{ cle: "neuve", v: somme(N, (x) => x.v), n: N.length }] : N.map((x) => ({ cle: "neuve", v: x.v, nom: x.nom, ...(x.compte ? { compte: true } : {}) }));
  const reste = t.g - r.gagne - r.revenus - r.verse - comptes - credits - somme(seule, (x) => x.v) + somme(P, (x) => x.sorti);
  return { depuis: t.depuis, complet: t.complet, total: t.g, manquent: r.manquent.length, L: [{ cle: "gagne", v: r.gagne, biens: r.biens }, { cle: "revenus", v: r.revenus }, { cle: "verse", v: r.verse }, { cle: "comptes", v: comptes, ...(r.sortis > 0 ? { recu: true } : {}) }, { cle: "credits", v: credits }, ...seule, ...P.map((x) => ({ cle: "apart", v: -x.sorti, nom: x.nom })), { cle: "reste", v: reste }].filter((x) => x.v) };
}

/** Les fins de mois : la dernière photo de chaque mois, de la plus récente à la plus ancienne. Le mois en cours porte le total d'aujourd'hui.
 * -> [{ cle, d, v, dette, ecart, sur }] ; ecart : avec la photo d'avant, null pour la première ; sur : le mois de cette photo d'avant quand il en manque entre les deux. */
export function finsDeMois(histo, s, jour) {
  const seul = !s.comptes.length && !Object.keys(s.duMois).length, G = new Map();
  for (const x of histo || []) if (x.d < jour && (seul || typeof x.comptes === "number")) { const k = x.d.slice(0, 7), y = G.get(k); if (!y || y.d <= x.d) G.set(k, { cle: k, d: x.d, v: valeur(x), dette: dette(x) }); }
  G.set(jour.slice(0, 7), { cle: jour.slice(0, 7), d: jour, v: s.net, dette: s.dette });
  const L = [...G.values()].sort((a, b) => (a.cle < b.cle ? -1 : 1)), rang = (k) => +k.slice(0, 4) * 12 + +k.slice(5);
  return L.map((x, i) => ({ ...x, ecart: i ? x.v - L[i - 1].v : null, sur: i && rang(x.cle) - rang(L[i - 1].cle) > 1 ? L[i - 1].cle : null })).reverse();
}

/** Le plus haut total connu, et celui d'il y a un an (une photo à quinze jours près). Aujourd'hui compte. -> { haut: { d, v }, an: { d, v } | null } */
export function reperes(histo, s, jour) {
  const seul = !s.comptes.length && !Object.keys(s.duMois).length, P = [...(histo || []).filter((x) => x.d < jour && (seul || typeof x.comptes === "number")).map((x) => ({ d: x.d, v: valeur(x) })), { d: jour, v: s.net }];
  const ms = (d) => Date.parse(`${d}T12:00:00`), but = ms(debutDe("1a", ms(jour))), loin = (x) => Math.abs(ms(x.d) - but), an = P.slice(0, -1).filter((x) => loin(x) <= 15 * 864e5).sort((a, b) => loin(a) - loin(b))[0] || null;
  return { haut: P.reduce((a, x) => (x.v >= a.v ? x : a)), an };
}

/** Les versements du DCA, mois par mois : [{ cle, fait, prevu }], du plus ancien au plus récent, douze mois au plus, à partir du premier mois validé. Un mois sans DCA validé compte zéro. */
export function versementsDca(tous, jour, n = 12) {
  const K = Object.keys(tous).filter((k) => k <= jour.slice(0, 7) && tous[k].plan?.valide).sort(); if (K.length < 2) return [];
  const rang = (k) => +k.slice(0, 4) * 12 + +k.slice(5) - 1, cle = (r) => `${Math.floor(r / 12)}-${String((r % 12) + 1).padStart(2, "0")}`, de = Math.max(rang(K[0]), rang(jour.slice(0, 7)) - n + 1), L = [];
  for (let r = de; r <= rang(jour.slice(0, 7)); r++) { const p = tous[cle(r)]?.plan, X = p?.valide ? p.lignes : []; L.push({ cle: cle(r), fait: somme(X.filter((l) => l.fait), (l) => l.montant), prevu: somme(X, (l) => l.voulu ?? l.montant) }); }
  return L;
}

const LIVRETS = [["livret-a", "Livret A", /\blivret a\b/], ["ldds", "LDDS", /\bldds?\b|\blivret de developpement/], ["lep", "LEP", /\blep\b|\blivret d.?epargne populaire/], ["livret-jeune", "Livret Jeune", /\blivret jeune/]], sobre = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Les livrets vus dans les relevés, vers lesquels de l'argent est parti, et qui manquent au patrimoine. -> [{ classe, nom, montant, n }] */
export function livretsVus(E) {
  const V = Object.values(E.mois || {}).flatMap((m) => (m.versements || []).filter((v) => v.sig && v.montant > 0 && !v.ligne)), a = new Set((E.actifs || []).map((x) => x.classe));
  return LIVRETS.filter(([c, , re]) => !a.has(c) && !(E.actifs || []).some((x) => re.test(sobre(x.nom)))).map(([classe, nom, re]) => { const L = V.filter((v) => re.test(sobre(v.nom))); return { classe, nom, montant: somme(L, (v) => v.montant), n: L.length }; }).filter((x) => x.n);
}
