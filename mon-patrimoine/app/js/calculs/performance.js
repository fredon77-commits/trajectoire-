// La performance : ce que l'argent a vraiment gagné, hors versements. Rien n'est inventé : sans prix assez ancien, on le dit.
// Montants en centimes entiers, prix à l'unité en centimes (décimales permises), t en millisecondes, d = "AAAA-MM-JJ".
//
// positions(E, { qui = "tous", vue = "tout", cours }) -> une position par actif, sans les dettes.
//   vue : "tout" (placements, sans compte courant, espèces ni néobanque), "crypto", "biens" (placements, logements et objets). cours : ce que rend cours.js, facultatif.
//   { id, a (l'actif), c (sa classe), nom, nature, groupe, qui, portefeuille (clé), parts (true : quantité × prix),
//     valeur, quantite, prix, prixJour ("AAAA-MM-JJ" du dernier prix, ou null), pru (prix de revient moyen, ou null),
//     cout (des parts encore détenues, ou null si inconnu), latent, latentPct, encaisse (gain déjà pris par des ventes), revenus, frais, total (gain total), totalPct,
//     mise (tout ce qui a été investi), recupere (tout ce que les ventes ont rendu), depuis (premier achat, ou null), ops, points }
//   null veut dire « inconnu », jamais zéro.
// periode(positions, cle, maintenant = Date.now()) -> { g, p, depuis, complet, serie, raison, part, manquent, base }
//   cle : "1j" "2j" "3j" "7j" "14j" "21j" "1m" "3m" "6m" "an" (depuis le 1er janvier) "1a" "2a" "3a" "5a" "10a" "achat". positions : une seule, un portefeuille, une famille ou tout.
//   g : gain hors versements, ou null. p : en % de l'argent engagé sur la période, ou null.
//   depuis : "AAAA-MM-JJ", vrai début du calcul (null si la date d'achat manque). complet : toute la période, pour toutes les lignes.
//   serie : [{ t, v, g }], v = valeur des lignes suivies à cet instant, g = gain depuis le début, en ligne droite entre deux montants notés. Vide s'il y a moins de deux points.
//   raison : null, "cours" (pas de prix assez ancien), "recent" (tout a été acheté pendant la période : depuis = premier achat), "date" (date d'achat inconnue), "mise" (prix d'achat inconnu), "partiel" (certaines lignes manquent), "interets" (que des livrets, sans intérêts notés), "vide".
//   Un prix de départ trop vieux pour la période se dit : raison "cours", depuis = son vrai jour. La courbe finit toujours sur le total de L : une ligne laissée de côté y compte à sa valeur connue, sans gain.
//   part : 0 à 1, valeur des lignes comptées sur la valeur totale. manquent : [id] des lignes laissées de côté.
// serieCours(position, cle, maintenant) -> { serie: [{ t, v }], g, p (de combien une part a bougé, en centimes et en %), pru, ops: [{ t, prix, type, q, montant }], depuis, complet, raison } : le prix d'une part, pour la courbe de la fiche.
// portefeuilles(positions) -> [{ cle, enveloppe, plateforme, qui, nom, valeur, part, positions }], du plus gros au plus petit.
import { nomPlateforme } from "./lecture/contrat.js";
import { classeDe, enPlacement, etatDe, enveloppeDe, clePortefeuille, interetsDedans, fraisAPart, jourDe, seauDe } from "./mouvements.js";
import { somme } from "./budget.js";

export const PERIODES = [["1j", "1 J", 1], ["7j", "7 J", 7], ["1m", "1 M"], ["3m", "3 M"], ["6m", "6 M"], ["an", "Janv."], ["1a", "1 A"], ["5a", "5 A"], ["10a", "10 A"], ["achat", "Achat"]];
// Le prix du départ peut avoir quelques jours de plus que la période : un week-end, puis une mise à jour à la main de temps en temps.
const TOLERE = { "1j": 4, "2j": 4, "3j": 4, "7j": 4, "14j": 4, "21j": 5, "1m": 8, "3m": 12, "6m": 20, an: 12, "1a": 31, "2a": 62, "3a": 62, "5a": 92, "10a": 92 }, SANS_GAIN = ["compte-courant", "especes", "especes-titres", "neobanque"];
// L'écart accepté avant de dire « depuis le 19 décembre » au lieu de « aujourd'hui » : en jours de bourse, ou en jours tout court pour une crypto.
const JUSTE = { "1j": 0, "2j": 0, "3j": 0, "7j": 1, "14j": 1, "21j": 2, "1m": 3, "3m": 8, "6m": 12, an: 5 }, vieux = (p, du, debut, cle) => { if (!(cle in JUSTE)) return false; let n = 0; for (const d = new Date(ms(du)); jourDe(d.getTime()) < debut; ) { d.setDate(d.getDate() + 1); if (p.groupe === "crypto" || d.getDay() % 6) n++; } return n > JUSTE[cle]; };
const ms = (d) => Date.parse(`${d}T12:00:00`), ecart = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
export function debutDe(cle, maintenant = Date.now()) {
  const d = new Date(maintenant), jour = d.getDate();
  if (/^\d+j$/.test(cle)) d.setDate(jour - parseInt(cle, 10));
  else if (cle === "an") return `${d.getFullYear() - 1}-12-31`; // le gain d'une période commence après son jour de départ : le 1er janvier compte
  else { const n = { "1m": 1, "3m": 3, "6m": 6, "1a": 12, "2a": 24, "3a": 36, "5a": 60, "10a": 120 }[cle]; if (!n) return null; d.setDate(1); d.setMonth(d.getMonth() - n); d.setDate(Math.min(jour, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  return jourDe(d.getTime());
}
// La courbe du grand chiffre lui-même, au fil des photos connues : versements et retraits compris. histo : ce que rend histoVrai (total.js), où une ligne ajoutée au site après coup ne fait pas une marche. s : ce que rend possede().
// null si aucune photo n'est assez près du début de la période. Une vieille photo sans les comptes du mois ne se compare pas à un total qui les compte.
const PRES = { "1j": [0, 0], "2j": [0, 0], "3j": [0, 0], "7j": [1, 2], "14j": [1, 3], "21j": [2, 4], "1m": [3, 8], "3m": [8, 20], "6m": [12, 25], an: [8, 20], "1a": [15, 31], "2a": [31, 62], "3a": [31, 62], "5a": [46, 92], "10a": [46, 92] };
export function totalDepuis(histo, s, cle, maintenant = Date.now()) {
  const jour = jourDe(maintenant), seul = !s.comptes.length && !Object.keys(s.duMois).length, L = (histo || []).filter((x) => x.d < jour && (seul || typeof x.comptes === "number")).map((x) => ({ d: x.d, v: x.net + (x.comptes || 0) })), debut = debutDe(cle, maintenant); let i = 0, loin = 0;
  // Le départ est une photo dont les prix de chaque ligne sont encore connus : la première, ou la dernière de sa semaine quand elle a plus de six semaines.
  const sure = (k) => !k || k === L.length - 1 || seauDe(L[k].d, jour) !== seauDe(L[k + 1].d, jour);
  if (debut) { const [juste, max] = PRES[cle]; i = L.findLastIndex((x, k) => x.d <= debut && sure(k)); if (i < 0 || ecart(L[i].d, debut) > max) i = L.findIndex((x, k) => x.d > debut && sure(k)); if (!L[i] || (loin = Math.abs(ecart(L[i].d, debut))) > max) return null; loin = loin > juste; }
  return L[i] ? { g: s.net - L[i].v, depuis: L[i].d, complet: !!debut && !loin, serie: [...L.slice(i).map((x) => ({ t: ms(x.d), v: x.v })), { t: maintenant, v: s.net }] } : null;
}
export const cleRef = (r) => (r?.code ? `${r.type}:${String(r.code).toUpperCase()}` : null);

// Tous les prix (ou valeurs) connus, un par jour : cours du marché, puis mises à jour à la main, puis prix payés.
function pointsDe(a, parts, histo) {
  const J = new Map(), poser = (d, v) => { if (d && Number.isFinite(v) && v >= 0) J.set(d, v); };
  if (parts) for (const o of a.ops || []) if (["achat", "vente"].includes(o.t) && !o.auto && !o.seul && o.prix > 0) poser(o.d, o.prix);
  if (parts && !a.ops?.length && a.depuis && a.prixAchat) poser(a.depuis, a.prixAchat);
  for (const [d, v] of histo || []) poser(d, v); for (const [d, v] of a.suivi || []) poser(d, v);
  // La valeur vue ce jour-là : sans les versements, retraits et ventes notés depuis. Sinon un retrait serait compté deux fois, et se lirait comme un gain.
  if (a.maj) poser(a.maj, parts ? a.prix : Number.isFinite(a.valeur) ? Math.max(0, a.valeur - somme((a.ops || []).filter((o) => !o.initial && o.d > a.maj), (o) => o.dv || 0)) : a.valeur);
  return [...J].sort((x, y) => (x[0] < y[0] ? -1 : 1));
}

// De l'argent prêté (crowdfunding, obligation non cotée), suivi pour ce qui est mis : quand le montant monte, on a prêté plus. Ce n'est pas un gain.
const PRETE = new Set(["crowdfunding-immo", "crowdlending", "obligations-non-cotees"]);
const misDe = (a, e, points) => (PRETE.has(a.classe) && !e.parts && !a.ops?.length && e.cout !== null && e.cout === e.valeur && points.length > 1 ? points.map(([d, v], i) => ({ d: !i && e.depuis < d ? e.depuis || d : d, m: v - (i ? points[i - 1][1] : 0) })).filter((x) => x.m).map((x) => ({ t: x.m > 0 ? "achat" : "vente", d: x.d, montant: Math.abs(x.m) })) : null);

export function positions(E, { qui = "tous", vue = "tout", cours = null } = {}) {
  const premier = E.personnes?.[0]?.id || "";
  return E.actifs.flatMap((brut) => {
    const c = classeDe(brut), crypto = c.groupe === "crypto"; if (c.dette || (qui !== "tous" && (brut.qui || premier) !== qui)) return [];
    if (vue !== "biens" && !enPlacement(c)) return []; if (vue === "crypto" && !crypto) return [];
    const m = cours?.[cleRef(brut.ref)], frais = m?.p > 0 && m.d >= (brut.maj || ""), a = frais ? { ...brut, prix: m.p, maj: m.d } : brut, e = etatDe(a), points = pointsDe(a, e.parts, e.parts ? m?.histo : null);
    return [{ id: a.id, a: brut, c, nom: a.nom || c.nom, nature: c.nature, groupe: c.groupe, qui: a.qui || premier, portefeuille: clePortefeuille(a, premier), parts: e.parts, valeur: e.valeur, quantite: e.q, prix: e.prix, prixJour: a.maj || (e.prix !== null || !e.parts ? points.at(-1)?.[0] : null) || null, pru: e.pru, cout: e.cout, latent: e.latent, latentPct: e.latentPct, encaisse: e.encaisse, revenus: e.revenus, attente: e.attente, frais: e.frais, total: e.total, totalPct: e.totalPct, mise: e.mise, recupere: e.recupere, echVendu: e.echVendu, echRecu: e.echRecu, avant: e.avant, investi: e.investi, rendu: e.rendu, realise: e.realise, inconnue: e.inconnue, depuis: e.depuis, ops: e.ops, mis: misDe(a, e, points), points }];
  });
}

// L'argent entré (+) ou sorti (-) d'une ligne ce jour-là. Un versement n'est jamais un gain.
const flux = (p) => (p.mis || p.ops).filter((o) => ["achat", "vente"].includes(o.t)).map((o) => ({ d: o.d, m: o.montant === null ? null : o.t === "achat" ? o.montant : -o.montant }));
const hors = (p) => (interetsDedans(p.a) ? [] : p.ops.filter((o) => o.t === "revenu" || (o.t === "frais" && fraisAPart(p.a))).map((o) => ({ d: o.d, m: o.t === "revenu" ? o.montant || 0 : -(o.montant || 0) })));
/** L'argent vu de la poche : ce qui est mis (−), ce qui est repris ou reçu (+), avec sa date. */
export const argentDe = (p) => [...flux(p).map((f) => ({ d: f.d, m: f.m === null ? null : -f.m })), ...hors(p)];
const avant = (d, jour) => !d || d <= jour;
const parQuantite = (p, jour) => (p.ops.length === 1 && p.ops[0].initial ? (avant(p.ops[0].d, jour) ? p.quantite : 0) : Math.max(0, somme(p.ops.filter((o) => o.q && avant(o.d, jour)), (o) => (o.t === "achat" ? o.q : o.t === "vente" ? -o.q : 0))));
// Un montant versé sur une ligne avec des parts, sans quantité connue : il compte pour ce montant dès son jour.
const enAttente = (p, jour) => (p.parts ? somme(p.ops.filter((o) => o.t === "achat" && !o.initial && !(o.q > 0) && avant(o.d, jour)), (o) => o.montant || 0) : 0);
// Un montant noté avant le premier versement noté ici prouve que la ligne existait déjà : on ne sait pas depuis quand.
const debutVrai = (p) => (!p.parts && p.points[0]?.[0] < p.depuis && p.points[0][1] > 0 ? null : p.depuis);
function valeurA(p, jour, fin) {
  if (jour >= fin) return p.valeur;
  const i = p.points.findLastIndex(([d]) => d <= jour);
  if (i < 0 && garanti(p) && !(debutVrai(p) > jour)) { const [d, v] = p.points[0] || [fin, p.valeur]; return Math.max(0, v - somme(p.ops.filter((o) => o.d > jour && o.d <= d && o.t !== "frais"), (o) => (o.t === "vente" ? -1 : 1) * (o.montant || 0))); }
  if (i < 0) return Math.max(0, somme(flux(p).filter((f) => f.d && f.d <= jour), (f) => f.m || 0)); // achetée, mais aucun prix noté encore : ce qu'elle a coûté, ni gain ni perte
  const [d, v] = p.points[i]; return p.parts ? Math.round(parQuantite(p, jour) * v) + enAttente(p, jour) : Math.max(0, v + somme(flux(p).filter((f) => f.d && f.d > d && f.d <= jour), (f) => f.m || 0));
}
/** L'argent ajouté et retiré après un jour : ni un gain, ni une perte. Une sortie et une entrée du même jour se compensent, c'est le même argent qui change de ligne. */
export function apports(L, des, maintenant = Date.now()) {
  const fin = jourDe(maintenant), J = {}; for (const p of L) if (!SANS_GAIN.includes(p.c.id)) for (const f of flux(p)) if (f.d && f.d > des && f.d <= fin) J[f.d] = (J[f.d] || 0) + (f.m || 0);
  const V = Object.values(J); return { ajoute: somme(V.filter((x) => x > 0), (x) => x), retire: -somme(V.filter((x) => x < 0), (x) => x) };
}
// Le gain accumulé entre deux jours, le premier non compris. Un livret garanti ne gagne que ses intérêts notés : tout autre écart est un versement.
function gainEntre(p, de, a, fin) {
  if (p.nature === "garanti") return somme(p.ops.filter((o) => o.t === "revenu" && o.d > de && o.d <= a), (o) => o.montant || 0);
  const entre = (f) => f.d && f.d > de && f.d <= a; return valeurA(p, a, fin) - valeurA(p, de, fin) - somme(flux(p).filter(entre), (f) => f.m || 0) + somme(hors(p).filter(entre), (f) => f.m);
}
// Un livret garanti est toujours connu : il ne bouge que par des versements et des intérêts. Sans montant de départ, son gain est la somme des intérêts notés.
const garanti = (p) => p.nature === "garanti", interets = (p) => somme(p.ops.filter((o) => o.t === "revenu"), (o) => o.montant || 0);
/** Une action, un ETF, une crypto : le gain de ce qu'on a encore, comme chez le courtier. Ce que les ventes et les dividendes ont déjà rapporté se dit à part. r : son gain depuis l'achat. */
export const auCourtier = (p) => p.parts && ["bourse", "crypto"].includes(p.groupe) && p.quantite > 0 && p.latent !== null;
export const gainTenu = (p, r) => (auCourtier(p) && r.g !== null ? { __proto__: r, g: p.latent, p: p.latentPct } : r);
const totalDe = (p) => (garanti(p) ? p.total ?? interets(p) : p.total), miseDe = (p) => (garanti(p) ? p.mise ?? Math.max(0, p.valeur - interets(p)) : p.mise);
// À partir de quel jour sait-on suivre cette ligne sur la période ? null : on ne sait pas.
function departDe(p, debut, tolere, fin) {
  if (garanti(p)) return p.depuis > debut ? { d: debut, neuf: p.depuis } : { d: debut };
  const dernier = p.points.at(-1)?.[0], premier = p.depuis, vendue = p.parts && !p.quantite; if (!dernier && !vendue) return null;
  if (premier && premier > debut) return dernier > premier || vendue ? { d: debut, neuf: premier } : ecart(premier, fin) <= 7 ? { d: debut, neuf: premier, fige: true } : null;
  const i = p.points.findLastIndex(([d]) => d <= debut), ici = i >= 0 && ecart(p.points[i][0], debut) <= tolere ? debut : p.points[i + 1]?.[0];
  return ici && (dernier > ici || (vendue && p.ops.some((o) => o.d > ici))) ? { d: ici, du: ici === debut ? p.points[i]?.[0] : ici } : null;
}
const eclaircir = (L, n = 140) => (L.length <= n ? L : L.filter((_, i) => i === L.length - 1 || i % Math.ceil(L.length / (n - 1)) === 0));
// Ce qui a été mis en tout. Une crypto échangée contre une autre de la même liste n'est pas de l'argent en plus.
const baseAchat = (L) => somme(L, miseDe) - Math.min(somme(L, (p) => p.echRecu || 0), somme(L, (p) => p.echVendu || 0));
const RIEN = { g: null, p: null, depuis: null, complet: false, serie: [], part: 0, manquent: [], base: null };

// Le premier jour où la moitié de l'argent est suivie. Avec tous, c'est le même pour chaque partie d'un tout : les parties s'additionnent.
function communDe(L, cle, maintenant) {
  const debut = debutDe(cle, maintenant); if (!debut) return null; const fin = jourDe(maintenant), V = L.filter((p) => !SANS_GAIN.includes(p.c.id) && !garanti(p)), C = V.map((p) => ({ p, x: departDe(p, debut, TOLERE[cle], fin) })).filter((o) => o.x && !flux(o.p).some((f) => f.m === null && f.d > o.x.d)), T = somme(V, (p) => p.valeur);
  const jours = [...new Set(C.map((o) => o.x.d))].sort(); return jours.find((d) => somme(C.filter((o) => o.x.d <= d), (o) => o.p.valeur) >= T / 2) || jours.at(-1) || null;
}
// des : le jour de départ, quand un prix trop vieux recule le début (voir la fin). tous : la liste entière dont L est une partie, pour partir du même jour qu'elle.
// melange : le jour du plus vieux prix de départ, quand les autres lignes partent bien du début de la période. Le gain, lui, compte chaque ligne depuis son dernier prix connu à ce moment-là.
export function periode(L, cle, maintenant = Date.now(), des = null, tous = null) {
  const suivis = L.filter((p) => !SANS_GAIN.includes(p.c.id)), T = somme(suivis, (p) => p.valeur), fin = jourDe(maintenant), poids = (X) => (T ? somme(X, (p) => p.valeur) / T : X.length ? 1 : 0);
  if (!suivis.length) return { ...RIEN, raison: "vide" };
  const vifs = suivis.filter((p) => !garanti(p)), muets = !vifs.length;
  const rien = (raison) => ({ ...RIEN, raison, manquent: suivis.map((p) => p.id) });
  const rendre = (dedans, debut, o) => {
    const manquent = suivis.filter((p) => !dedans.includes(p) && (p.valeur || p.ops.some((x) => x.d > (debut || "")))), g = o.g ?? somme(dedans, (p) => (o.fige?.has(p) ? 0 : gainEntre(p, debut, fin, fin)));
    // Au dénominateur, le plus gros montant engagé pendant la période : un arbitrage ne le gonfle pas, un retrait ne fait pas exploser le résultat.
    // Tout acheté pendant la période : c'est le gain depuis l'achat, avec le même pourcentage.
    let base = o.achat || (o.neufs && dedans.every(miseDe) && g === somme(dedans, totalDe)) ? baseAchat(dedans) : undefined;
    if (base === undefined) {
      const J = {}; for (const p of dedans) for (const f of flux(p)) if (f.d > debut && f.d <= fin) J[f.d] = (J[f.d] || 0) + (f.m || 0);
      let c = somme(dedans, (p) => valeurA(p, debut, fin)); base = c; for (const d of Object.keys(J).sort()) base = Math.max(base, (c += J[d]));
    }
    let courbe; // calculée seulement si quelqu'un la dessine
    return { g, p: base > 0 ? (g / base) * 100 : null, depuis: o.depuis, complet: !manquent.length && !o.raison, get serie() { return (courbe ??= tracer(dedans, o.trace || debut, fin, maintenant, !!o.achat, o.fige, L.filter((p) => !dedans.includes(p)), debut)); }, melange: o.melange || null, raison: manquent.length && o.raison !== "cours" ? "partiel" : o.raison || null, part: poids(dedans), manquent: manquent.map((p) => p.id), base };
  };
  if (cle === "achat") {
    const dedans = suivis.filter((p) => totalDe(p) !== null && miseDe(p)); if (muets && !somme(dedans, totalDe)) return rien("interets"); if (!muets && !dedans.some((p) => !garanti(p))) return rien(suivis.some((p) => p.mise && p.parts && p.prix === null) ? "cours" : "mise");
    const dates = dedans.filter((p) => muets || p.depuis || !garanti(p)).map((p) => p.depuis), depuis = dates.every(Boolean) ? dates.sort()[0] : null;
    // Une ligne sans date entre dans la courbe au premier prix connu, avec le gain déjà fait. On part du premier achat daté, ou du jour où la moitié de l'argent est suivie.
    const V = dedans.filter((p) => muets || !garanti(p)), jours = [...new Set(V.map(entree))].sort(), trace = depuis || jours.find((d) => 2 * somme(V.filter((p) => p.depuis || entree(p) <= d), (p) => p.valeur) >= somme(V, (p) => p.valeur)) || jours[0] || fin;
    return rendre(dedans, trace, { achat: true, g: somme(dedans, totalDe), depuis, trace, raison: depuis ? null : "date" });
  }
  const debut = des || debutDe(cle, maintenant), D = suivis.map((p) => ({ p, x: departDe(p, debut, TOLERE[cle], fin) })).filter((o) => o.x); if (muets && !suivis.some((p) => p.ops.some((o) => o.t === "revenu" && o.d > debut))) return rien("interets"); if (!muets && !D.some((o) => !garanti(o.p))) return rien("cours");
  const clairs = D.filter(({ p, x }) => !flux(p).some((f) => f.m === null && f.d > x.d)); if (!clairs.some((o) => muets || !garanti(o.p))) return rien("mise");
  // On part le plus loin possible, tant que la moitié de l'argent est suivie depuis ce jour-là. Les livrets ne comptent pas : ils cacheraient une ligne qui manque.
  const C = clairs.filter((o) => muets || !garanti(o.p)), TV = somme(muets ? suivis : vifs, (p) => p.valeur), jours = [...new Set(C.map((o) => o.x.d))].sort(), seul = jours.find((d) => somme(C.filter((o) => o.x.d <= d), (o) => o.p.valeur) >= TV / 2) || jours.at(-1), avec = tous && !des && !muets ? communDe(tous, cle, maintenant) : null, s = avec && C.some((o) => o.x.d <= avec) ? avec : seul, pris = clairs.filter((o) => o.x.d <= s);
  const P = pris.filter((o) => muets || !garanti(o.p)); if (P.every((o) => o.x.fige)) return rien("cours");
  const neufs = P.every((o) => o.x.neuf) ? P.map((o) => o.x.neuf).sort()[0] : null;
  const tard = s > debut || des ? null : P.filter((o) => o.x.du && vieux(o.p, o.x.du, debut, cle)).map((o) => o.x.du).sort()[0]; // le prix de départ est plus vieux que la période
  // Le texte, le gain et la courbe partent du même jour : celui de ce vieux prix, si toutes les lignes y sont déjà connues.
  // Reculer tout le monde changerait le gain des lignes à jour, et le total ne serait plus la somme de ses parties : dans ce cas, on garde la période et on dit l'âge du prix.
  const direct = (melange) => rendre(pris.map((o) => o.p), s, { neufs, melange, depuis: neufs || tard || s, trace: neufs || s, raison: s > debut || tard ? "cours" : neufs ? "recent" : null, fige: new Set(pris.filter((o) => o.x.fige).map((o) => o.p)) });
  if (!tard) return direct(null); const r = periode(L, cle, maintenant, tard), d = direct(tard), pareil = r.g === d.g && r.depuis === tard && r.manquent.length <= suivis.length - pris.length && r.serie.length > 1 && jourDe(r.serie[0].t) === tard;
  return pareil ? { ...r, complet: false, raison: "cours" } : d;
}
// achat : chaque ligne se cale sur son gain total d'aujourd'hui, et vaut zéro avant d'entrer dans la courbe.
const entree = (p) => p.depuis || p.points[0]?.[0] || jourDe();
// Des espèces nées d'une vente n'existaient pas avant elle : le même argent était encore dans la ligne vendue.
const pasEncore = (p, d) => p.c.id === "especes-titres" && !!p.a.compte && p.points.length > 0 && d < p.points[0][0];
// Une ligne qu'on ne sait pas suivre garde sa première valeur connue avant ce jour-là : elle ne fait pas une fausse marche.
/** Pas encore à elle ce jour-là. */
export const pasLa = (p, d) => debutVrai(p) > d;
const plate = (p, d, fin) => {
  if (pasEncore(p, d) || pasLa(p, d)) return 0; if (d >= fin || !p.points.length || p.points[0][0] <= d || garanti(p)) return valeurA(p, p.points.length ? d : fin, fin);
  const [j, v] = p.points[0]; return p.parts ? Math.round(parQuantite(p, d) * v) + enAttente(p, d) : Math.max(0, v - somme(flux(p).filter((f) => f.d > d && f.d <= j), (f) => f.m || 0));
};
// depart : le jour d'où part le gain écrit. Tout acheté pendant la période, la courbe commence au premier achat, avec ce que les frais ont déjà coûté ce jour-là.
function tracer(L, debut, fin, maintenant, achat, fige, autres = [], depart = debut) {
  const J = eclaircir([...new Set([debut, ...[...L, ...autres].flatMap((p) => [...p.points.map(([d]) => d), ...p.ops.map((o) => o.d)]), fin].filter((d) => d && d >= debut && d <= fin))].sort()); if (J.length < 2) return [];
  const dedans = (p, d) => !achat || (garanti(p) && !p.depuis) || entree(p) <= d, gain = (p, d) => (fige?.has(p) ? 0 : achat ? totalDe(p) - gainEntre(p, d, fin, fin) : gainEntre(p, depart, d, fin));
  // Entre deux montants notés, le gain avance en ligne droite : une maison réévaluée au bout de dix ans n'a pas pris toute sa valeur ce jour-là.
  const sus = new Map(L.map((p) => [p, [...new Set([achat && entree(p) > debut ? entree(p) : debut, ...p.points.map(([d]) => d).filter((d) => d > debut && d < fin), fin])].sort()]));
  const suivi = (p, d) => { const D = sus.get(p), i = D.findLastIndex((x) => x <= d), a = D[i], b = D[i + 1]; if (!a || !b || a === d) return gain(p, d); const x = gain(p, a); return x + Math.round(((gain(p, b) - x) * (ms(d) - ms(a))) / (ms(b) - ms(a))); };
  return J.map((d) => { const X = L.filter((p) => dedans(p, d)); return { t: d === fin ? maintenant : ms(d), v: somme(X, (p) => valeurA(p, d, fin)) + somme(autres, (p) => plate(p, d, fin)), g: somme(X, (p) => suivi(p, d)) }; });
}

export function serieCours(p, cle, maintenant = Date.now()) {
  const fin = jourDe(maintenant), vide = { serie: [], g: null, p: null, pru: p.pru, ops: [], depuis: null, complet: false, raison: "cours" }; if (!p.parts || !p.points.length) return vide;
  const debut = cle === "achat" ? p.depuis || p.points[0][0] : debutDe(cle, maintenant), i = p.points.findLastIndex(([d]) => d <= debut), proche = i >= 0 && ecart(p.points[i][0], debut) <= (TOLERE[cle] ?? 0);
  const L = p.points.slice(proche ? i : i + 1); if (L.length < 2) return vide;
  const juste = proche && (cle === "achat" || !vieux(p, p.points[i][0], debut, cle)), depuis = juste ? debut : L[0][0], g = L.at(-1)[1] - L[0][1], serie = eclaircir(L.map(([d, v], k) => ({ t: ms(juste && !k ? debut : d), v }))), achat = cle === "achat";
  const ops = p.ops.filter((o) => o.d >= depuis && o.d <= fin && o.prix > 0 && ["achat", "vente"].includes(o.t) && !o.auto).map((o) => ({ t: ms(o.d), prix: o.prix, type: o.t, q: o.q, montant: o.montant }));
  return { serie, g, p: L[0][1] > 0 ? (g / L[0][1]) * 100 : null, pru: p.pru, ops, depuis, complet: achat ? !!p.depuis : juste, raison: achat ? (p.depuis ? null : "date") : juste ? null : p.depuis > debut ? "recent" : "cours" };
}

/** La valeur d'une ligne un jour donné. Pas encore achetée : zéro. Connue seulement plus tard : son premier montant connu, moins ce qui a été versé entre les deux. */
export const valeurLe = (p, d, fin = jourDe()) => plate(p, d, fin);
/** Sa valeur était-elle déjà notée ce jour-là ? Sinon valeurLe rend son premier montant connu. */
export const connueLe = (p, d) => pasLa(p, d) || p.points[0]?.[0] <= d || pasEncore(p, d);
/** La quantité détenue ce jour-là, et le dernier prix connu : { q, prix, d } */
export const prixLe = (p, d) => { const x = p.points.findLast(([j]) => j <= d); return { q: d >= jourDe() ? p.quantite : parQuantite(p, d), prix: x ? x[1] : null, d: x ? x[0] : null }; };
/** Le gain entre deux jours, le premier non compris, sur ces valeurs-là : une ligne connue plus tard ne gagne rien avant d'être connue. */
export const gainDu = (p, de, a, fin = jourDe()) => { if (SANS_GAIN.includes(p.c.id)) return 0; if (garanti(p)) return gainEntre(p, de, a, fin); const entre = (f) => f.d && f.d > de && f.d <= a; return plate(p, a, fin) - plate(p, de, fin) - somme(flux(p).filter(entre), (f) => f.m || 0) + somme(hors(p).filter(entre), (f) => f.m); };

/** Depuis un jour précis (celui d'une photo du total), ligne par ligne. Tout s'additionne :
 * gagne (de combien les prix ont bougé), revenus (dividendes, loyers et intérêts notés), verse (l'argent mis, moins l'argent repris ; ce qui attend chez le courtier n'est pas sorti),
 * courants (de combien les comptes notés ici ont bougé), sortis (la part des revenus arrivée sur les comptes), neuves [{ id, nom, v }] (les lignes notées seulement après ce jour-là, comptées dès le départ à leur premier montant connu), manquent (celles dont on ne sait pas partager le gain et les versements). */
export function depuisLe(L, des, maintenant = Date.now()) {
  const fin = jourDe(maintenant), r = { gagne: 0, revenus: 0, verse: 0, courants: 0, sortis: 0, neuves: [], manquent: [], biens: false }, P = new Map(), pf = (p) => { if (!P.has(p.portefeuille)) P.set(p.portefeuille, { attend: 0, recu: 0 }); return P.get(p.portefeuille); };
  for (const p of L) {
    if (p.inconnue) continue; const v0 = plate(p, des, fin), dif = p.valeur - v0; if (v0 > 0 && !connueLe(p, des)) r.neuves.push({ id: p.id, nom: p.nom, v: v0 });
    if (SANS_GAIN.includes(p.c.id)) { if (p.c.id === "especes-titres") pf(p).attend += dif; else r.courants += dif; continue; }
    if (flux(p).some((f) => f.m === null && f.d > des)) { if (dif) r.manquent.push(p.id); continue; }
    // Achetée depuis et jamais réévaluée : elle vaut ce qui y a été mis.
    const x = departDe(p, des, TOLERE["5a"], fin), fige = x ? x.fige : p.depuis > des;
    const R = p.ops.filter((o) => o.t === "revenu" && o.d > des && o.d <= fin), touche = somme(R, (o) => (o.montant || 0) - (o.impot || 0)), dedans = interetsDedans(p.a), recu = dedans ? touche : somme(R, (o) => o.montant || 0), dehors = dedans ? 0 : recu, g = fige ? recu : gainDu(p, des, fin, fin);
    r.gagne += g - recu; r.revenus += touche; r.verse += dif - g + dehors; pf(p).recu += dedans ? 0 : touche; // l'impôt retenu n'est jamais arrivé : ce n'est ni un revenu, ni un retrait
    if (g - recu && !p.c.financier) r.biens = true;
  }
  for (const { attend, recu } of P.values()) { const la = Math.min(recu, Math.max(0, attend)); r.verse += attend - la; r.sortis += recu - la; }
  return r;
}

// Le bouclier : ce que les ventes ont déjà rendu, sur ce qui a été mis dans des lignes qui bougent. Une crypto échangée contre une autre n'est ni une mise en plus, ni de l'argent récupéré.
// Une seule source : les mouvements de chaque ligne, et ce qui a été vendu avant qu'elle soit suivie ici (a.avant). Récupéré : net des frais de vente, avant impôt. Ni un gain, ni un dividende.
// -> { mise, recupere, part (100 au plus), taux (le vrai, même au-dessus de 100), reste, surplus, aRevenir, auDela, lignes, vendues }. lignes : tout, les plus récupérées d'abord. vendues : celles qui n'ont plus de part. aRevenir et auDela : ligne par ligne, une ligne dépassée ne rembourse pas les autres.
export function bouclier(L) {
  const dire = (mise, recupere) => ({ mise, recupere, part: mise > 0 ? Math.min(100, (recupere / mise) * 100) : null, taux: mise > 0 ? (recupere / mise) * 100 : null, reste: Math.max(0, mise - recupere), surplus: Math.max(0, recupere - mise) });
  const lignes = L.filter((p) => p.parts && p.investi > 0 && p.nature === "variable").map((p) => ({ p, vendue: !(p.quantite > 0) && !p.attente, ...dire(p.investi, p.rendu || 0) })).sort((a, b) => b.taux - a.taux || b.mise - a.mise), vendues = lignes.filter((x) => x.vendue);
  return { ...dire(somme(lignes, (x) => x.mise), somme(lignes, (x) => x.recupere)), aRevenir: somme(lignes, (x) => (x.vendue ? 0 : x.reste)), auDela: somme(lignes, (x) => x.surplus), lignes, vendues };
}

const NOMS = { pea: "PEA", cto: "Compte-titres", "assurance-vie": "Assurance vie", per: "PER", livret: "Livrets et comptes", crypto: "Compte crypto", crowdfunding: "Financement participatif", scpi: "SCPI", metaux: "Métaux précieux", "private-equity": "Private equity", immobilier: "Immobilier", retraite: "Épargne retraite et salariale", objets: "Objets", autre: "Autres placements" };
export function portefeuilles(L) {
  const T = somme(L, (p) => p.valeur), G = {};
  for (const p of L) { const e = enveloppeDe(p.a); (G[p.portefeuille] ??= { cle: p.portefeuille, enveloppe: e, plateforme: nomPlateforme(p.a.plateforme), qui: p.qui, nom: NOMS[e] || NOMS.autre, valeur: 0, part: 0, positions: [] }).positions.push(p); G[p.portefeuille].valeur += p.valeur; }
  return Object.values(G).map((g) => ({ ...g, part: T ? (g.valeur / T) * 100 : 0 })).sort((a, b) => b.valeur - a.valeur);
}
