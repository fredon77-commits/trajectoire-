// Des mots lus sur des images aux documents : un relevé en tableau est relu comme un PDF, un écran d'appli comme un écran, et deux captures qui se suivent ne font qu'un document.
// ensemble(fichiers, { jour }) -> [{ genre, images, lu ou releve }], la forme de ranger() (vu.js). images : les rangs des fichiers, à partir de 1.
//   fichiers : [{ nom, pages: [{ l, h, mots }] }], une page par image, ou une par page de PDF scanné.
import { sansAccents } from "./texte.js";
import { comprendre, textes } from "./ecran.js";
import { ranger } from "./vu.js";

const plat = (s) => sansAccents(String(s ?? "")).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), milieu = (t) => (t.y + t.y1) / 2, LARGE = 595;
/** Les mots d'une image, posés comme les textes d'une page de PDF : [{ x, x1, y, h, s }]. */
export function enTextes({ l, mots }) {
  const e = LARGE / l, R = []; for (const t of textes(mots).sort((a, b) => milieu(a) - milieu(b))) { const r = R.at(-1); if (r && milieu(t) - r.m < 0.55 * Math.max(t.h, r.h)) { r.T.push(t); r.m = r.T.reduce((s, x) => s + milieu(x), 0) / r.T.length; } else R.push({ m: milieu(t), h: t.h, T: [t] }); }
  return R.flatMap((r) => r.T.map((t) => ({ x: t.x * e, x1: t.x1 * e, y: r.m * e, h: Math.max(5, t.h * e), s: t.seul && t.signe < 0 && !/^\s*[-−–]/.test(t.s) ? `-${t.s}` : t.s })));
}
const douteux = (pages) => pages.flatMap((p) => textes(p.mots).filter((t) => t.seul && !t.sur && /\d[.,]\d\d\b/.test(t.s)).map((t) => t.s.trim()));

// Un relevé en papier : des titres de colonnes (Date, Débit, Crédit), des lignes dessous. Le même lecteur que pour les PDF, avec ses contrôles.
async function enTable(f, o) {
  const { lireMots } = await import("../import.js"), r = await lireMots(f.pages.map(enTextes), f.nom, o); if (!r?.ok || !r.comptes.some((c) => c.ops.length)) return null; const D = [...new Set(douteux(f.pages))];
  return { ...r, format: "photo", verifie: r.verifie, avis: [...(D.length && r.verifie !== true ? [`Je ne suis pas sûre ${D.length > 1 ? "de ces montants" : "de ce montant"} : ${D.slice(0, 5).join(", ")}${D.length > 5 ? "…" : ""}. Compare avec ton image.`] : []), ...(r.avis || [])] };
}

// --- deux captures qui se suivent -----------------------------------------------------------------------------------
const cle = (o) => `${plat(o.libelle)}|${o.montant}`, memeLigne = (a, b) => (a.isin && b.isin ? a.isin === b.isin : plat(a.nom) === plat(b.nom)) && ((a.valeur ?? 0) > 0 && a.valeur === b.valeur || (a.quantite ?? 0) > 0 && a.quantite === b.quantite);
/** Combien de lignes la fin de A partage avec le début de B : la partie qu'on voit deux fois en faisant défiler. */
export function recouvrement(A, B) { for (let n = Math.min(A.length, B.length); n > 0; n--) { const a = A.slice(-n); if (a.every((x, i) => cle(x) === cle(B[i]) && (!x.date || !B[i].date || x.date === B[i].date))) return n; } return 0; }
const accord = (a, b) => !a || !b || plat(a) === plat(b), seul = (D) => (D.comptes?.length === 1 && D.comptes[0].operations?.length ? D.comptes[0] : null);
function suite(A, B) { // B prolonge A : le document réuni, sinon null
  if (!accord(A.etablissement, B.etablissement) || !accord(A.enveloppe, B.enveloppe) || A.fiche || B.fiche) return null;
  const tout = { ...A, images: [...A.images, ...B.images], etablissement: A.etablissement || B.etablissement, produit: A.produit || B.produit, enveloppe: A.enveloppe || B.enveloppe, doutes: [...(A.doutes || []), ...(B.doutes || [])], muets: [...(A.muets || []), ...(B.muets || [])], jour: A.jour || B.jour };
  if (A.lignes?.length && B.lignes?.length) {
    const commun = B.lignes.some((b) => A.lignes.some((a) => memeLigne(a, b))), somme = [...A.lignes, ...B.lignes.filter((b) => !A.lignes.some((a) => memeLigne(a, b)))].reduce((t, x) => t + (x.valeur || 0), 0) + (A.especes || B.especes || 0), total = A.total ?? B.total;
    // Le même compte : des lignes en commun, ou deux moitiés qui font ensemble le total écrit en haut.
    if (!(commun && accord(A.produit, B.produit) && (!A.total || !B.total || A.total === B.total)) && !(total && !(A.total && B.total) && Math.abs(somme - total) <= Math.max(0.05, total * 0.012))) return null;
    // Une ligne muette sur une capture, parce que coupée, et lue sur l'autre : elle n'est plus muette.
    const L = [...A.lignes, ...B.lignes], lus = new Set(L.map((x) => plat(x.nom))); return { ...tout, lignes: L, total, especes: A.especes ?? B.especes, muets: tout.muets.filter((m) => !lus.has(plat(m))) };
  }
  const a = seul(A), b = seul(B); if (a && b && accord(a.numero_fin, b.numero_fin) && a.type === b.type) {
    let P = a, Q = b, n = recouvrement(a.operations, b.operations); if (!n) { const m = recouvrement(b.operations, a.operations); if (m) { P = b; Q = a; n = m; } } if (!n) return null;
    // Une capture prise au milieu de la liste ne montre pas la date du haut : elle vient de la ligne en commun.
    const O = P.operations.map((o, i) => ({ ...o, date: o.date || Q.operations[i - (P.operations.length - n)]?.date || null })), j = O.at(-1)?.date || null, T = [...O, ...Q.operations.slice(n).map((o) => (o.date ? o : { ...o, date: j }))];
    const solde = [P, Q].map((c) => c.solde).filter((x) => x !== null && x !== undefined), noms = [P, Q].map((c) => c.nom).filter((x) => x !== "Compte"), vus = new Set(T.map((o) => plat(o.libelle)));
    return { ...tout, flou: A.flou && B.flou, muets: tout.muets.filter((m) => !vus.has(plat(m))), comptes: [{ ...P, nom: noms[0] || "Compte", numero_fin: a.numero_fin || b.numero_fin, solde: solde[0] ?? null, operations: T }] };
  }
  return null;
}
/** Réunir les captures d'un même compte, dans l'ordre où elles se suivent. */
export function reunir(D) { const L = [...D]; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const r = suite(L[i], L[j]); if (r) { L[i] = r; L.splice(j, 1); j = i; } } return L; }

export async function ensemble(fichiers, { jour, ...o } = {}) {
  const R = [], D = [];
  for (const [i, f] of fichiers.entries()) {
    const r = await enTable(f, { aujourdhui: jour, ...o }).catch(() => null); if (r) { R.push({ genre: "operations", images: [i + 1], releve: r }); continue; }
    for (const p of f.pages) for (const d of comprendre(p, { jour, nom: f.nom }).documents) D.push({ ...d, images: [i + 1] });
  }
  return [...R, ...reunir(D).flatMap((d) => ranger(d, { jour }))].map((d) => ({ ...d, images: [...new Set(d.images)] })).sort((a, b) => (a.images[0] || 0) - (b.images[0] || 0));
}
