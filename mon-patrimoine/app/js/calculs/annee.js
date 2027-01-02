// « Ton année à bord » : ce que les chiffres notés dans l'année racontent. Que du calcul, l'écran est dans ecrans/annee.js.
// Rien n'est deviné et rien n'est jugé : un chapitre sans donnée n'existe pas, et un montant calculé se dit « environ ».
import { somme, depenseVue, prevuVu, compteIci, estRepris, finSure, prevuPasNote } from "./budget.js"; import { quitte } from "./rythme.js";
const DU = "12-26", AU = "01-31", ecart = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 864e5);
/** L'année à raconter ce jour-là : celle qui finit, du 26 décembre au 31 janvier. null le reste du temps. */
export const saison = (jour) => { const an = +jour.slice(0, 4), j = jour.slice(5); return j >= DU ? an : j <= AU ? an - 1 : null; };

const plat = (s) => String(s || "").trim().toLowerCase(), opsDe = (m) => (m.depenses || []).flatMap((d) => (d.ops || []).map((o) => ({ o, d, mois: m.cle })));
/** Ce qui a été mis de côté ce mois-là, moins ce qui a été repris. */
const misDe = (m) => somme(m.versements || [], (v) => v.montant) - somme((m.revenus || []).filter(estRepris), (r) => r.montant);
// Un mois fini se compare aux autres quand la personne l'a rempli elle-même et y a noté des dépenses. Un mois recopié d'un modèle, ou tiré du relevé d'un seul compte, ne dit pas tout : il ne se compare pas.
// Ce qui était prévu et jamais noté compte comme dépensé.
function solde(m) {
  if (!m.genere || m.partiel || !opsDe(m).length) return null;
  // Une charge reportée au mois d'après, ou jamais partie, se compte là-bas, pas deux fois : la même règle que « Mon mois ».
  const entre = somme((m.revenus || []).filter((r) => compteIci(m, r, true) && !estRepris(r)), (r) => r.montant), depenses = somme(m.depenses || [], (d) => (m.apres ? Math.max(prevuVu(d), depenseVue(d)) : depenseVue(d))) + prevuPasNote(m), charges = somme((m.charges || []).filter((c) => compteIci(m, c, true)), quitte);
  return entre > 0 && depenses > 0 ? entre - charges - depenses : null;
}
/** L'année racontée : { an, mois (combien ont été notés), notees, chapitres: [{ id, … }], bref: [{ id, … }], assez }.
 *  o.net : le patrimoine d'aujourd'hui, ou null hors du parcours complet. o.photos : celles du total (histoVrai). o.recu : les dividendes et loyers reçus dans l'année. o.lecons, o.niveau : le chemin dans « Apprendre ». */
export function raconter(E, an, jour, { net = null, recu = 0, lecons = 0, niveau = null, photos = E.histo } = {}) {
  const reel = jour.slice(0, 7), L = Object.values(E.mois || {}).filter((m) => m.cle.startsWith(`${an}-`) && m.cle <= reel).sort((a, b) => (a.cle < b.cle ? -1 : 1)), O = L.flatMap(opsDe), rendu = new Map(), chapitres = [], bref = [];
  for (const { o } of O) if (o.rembourse && o.montant < 0) rendu.set(o.rembourse, (rendu.get(o.rembourse) || 0) - o.montant);
  const vivants = L.filter((m) => m.genere || (m.versements || []).length || opsDe(m).length), notees = O.filter(({ o }) => o.montant > 0);

  // Mis de côté
  const mis = L.map((m) => ({ cle: m.cle, v: misDe(m) })), total = somme(mis, (x) => x.v), avec = mis.filter((x) => x.v > 0);
  if (total >= 100) chapitres.push({ id: "cote", total, repris: L.some((m) => (m.revenus || []).some(estRepris)), mois: avec.length, haut: avec.length > 1 ? avec.reduce((a, b) => (b.v > a.v ? b : a)) : null });

  // Le meilleur mois : celui où il est entré le plus de plus qu'il n'est sorti. Il faut au moins deux mois finis pour comparer.
  const finis = L.filter((m) => m.cle < reel).map((m) => ({ m, cle: m.cle, v: solde(m) })).filter((x) => x.v !== null), top = finis.length > 1 ? finis.reduce((a, b) => (b.v > a.v ? b : a)) : null;
  if (top && top.v >= 100) chapitres.push({ id: "mois", cle: top.cle, v: top.v, sur: finSure(top.m), tous: finis.map(({ cle, v }) => ({ cle, v })) });

  // La plus grosse dépense, une fois retiré ce qui a été remboursé. Les charges fixes n'en sont pas.
  const D = notees.map((x) => ({ ...x, v: x.o.montant - (rendu.get(x.o.id) || 0) })), gros = D.length >= 5 ? D.reduce((a, b) => (b.v > a.v ? b : a)) : null;
  if (gros && gros.v >= 100) chapitres.push({ id: "depense", v: gros.v, nom: gros.o.note || gros.d.nom, poste: gros.o.note ? gros.d.nom : "", date: gros.o.date || "", mois: gros.mois });

  // Le patrimoine : de la première à la dernière photo de l'année. Moins de six semaines ne racontent rien : on dit seulement où il en est.
  if (net !== null) {
    const encours = jour.startsWith(`${an}`), H = (photos || []).filter((x) => x.d <= jour && x.d.slice(0, 4) <= `${an}`).map((x) => ({ d: x.d, v: x.net + (x.comptes || 0), c: typeof x.comptes === "number" })), dernier = encours ? { d: jour, v: net, c: true } : H.filter((x) => x.d.startsWith(`${an}`)).at(-1);
    if (dernier && dernier.v) {
      const P = H.filter((x) => x.c === dernier.c && x.d < dernier.d), avant = P.filter((x) => x.d < `${an}-01-01` && ecart(x.d, `${an}-01-01`) <= 31).at(-1), dans = P.filter((x) => x.d.startsWith(`${an}`)), serie = [...(avant ? [avant] : []), ...dans, dernier], de = serie[0], long = ecart(de.d, dernier.d) >= 42;
      chapitres.push({ id: "patrimoine", v: dernier.v, le: encours ? "" : dernier.d, de: long ? de.d : "", g: long ? dernier.v - de.v : null, depart: long ? de.v : null, serie: long ? serie.map(({ d, v }) => ({ d, v })) : [] });
    }
  }

  // En bref
  if (notees.length >= 5) bref.push({ id: "notees", n: notees.length, mois: new Set(notees.map((x) => x.mois)).size });
  const postes = new Map(); for (const m of L) for (const d of m.depenses || []) { const v = depenseVue(d), k = plat(d.nom); if (v <= 0 || d.fin) continue; const x = postes.get(k) || { nom: d.nom, icone: d.icone, v: 0, n: 0 }; x.v += v; x.n++; postes.set(k, x); }
  const P1 = [...postes.values()].sort((a, b) => b.v - a.v)[0]; if (P1 && postes.size > 1) bref.push({ id: "poste", ...P1 });
  if (recu >= 100) bref.push({ id: "recu", v: recu }); if (lecons > 0) bref.push({ id: "lecons", n: lecons }); if (niveau) bref.push({ id: "niveau", ...niveau });
  return { an, mois: vivants.length, de: vivants[0]?.cle || "", notees: notees.length, chapitres, bref, assez: chapitres.length >= 2 && (vivants.length >= 2 || notees.length >= 10) };
}
