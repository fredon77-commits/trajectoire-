import { anneePrete } from "./annee.js";
import { aDesJours } from "./jour-a-jour.js";
import { moisLus, quiPaie } from "../calculs/tendances.js";
import { moisARaconter } from "./ton-mois.js";
import { CONFIG } from "../config.js";
import { E, M, maj, parcours, premium, auj, avoir, bilanDe, compteNom, moisNom, optionsDe, soldesDuJourDe } from "../etat.js";
import { LOUPE } from "../contenu/loupe.js"; import { LECONS } from "../contenu/lecons.js"; import { versions } from "../services/versions.js"; import { comptesDuJour } from "../calculs/possede.js";
import { leMois } from "./bilan.js"; import { depenseDe, etatMois } from "./mois.js"; import { gainDesPlacements } from "./patrimoine-vues.js";
import { chercher, presque, plat as nu, isinValide, etat as etatListe, ouvrir as charger } from "../services/catalogue.js";
import { moteur, fiches } from "../services/moteur.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js"; import { aVirer, decaler, finDite, prevuVu } from "../calculs/budget.js"; import { dormeurs, prochainMois, rythmeDit } from "../calculs/rythme.js"; import { lignes as lignesLues } from "../calculs/arbre.js";
import { CLASSES } from "../contenu/classes.js";
import { h, ico, agir, bouton, aller, rendre, nav, pastille, ouvrir, fermer, feuille, pluriel, eur, faire, dateCourte } from "../ui.js";
import { G, position, ligneActif, ligneDette, lignes, portefeuilles } from "./periodes.js";
import { enCours as monDca, envNom, nomLigne } from "./plan.js";
import { sources } from "../services/cours.js";
import { ouvrirNeuf } from "./actif.js";
import { endroits, nomEnveloppe } from "../calculs/ranger-actif.js";
import { riche, source } from "./aide.js";

const S = { q: "", pf: null, ref: undefined, plus: false };
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().trim();
// Ce que les gens tapent autour du mot utile, et leurs raccourcis.
const VIDES = new Set("mes mon ma le la les l de du des d un une et est c ce cest ou voir montre moi j ai je combien chez a au aux en sur dans pour quel quelle mien miens il me te se ne pas que qui comment faire veux voudrais peux puis stp svp ton ta tes notre nos actif actifs ligne lignes ajouter ajoute supprimer supprime modifier modifie changer change corriger corrige enlever enleve mettre met renseigner saisir trouver chercher ouvrir".split(" ")), ALIAS = { btc: "bitcoin", xbt: "bitcoin", eth: "ethereum", ether: "ethereum", av: "assurance", immo: "immobilier", appart: "appartement", compte: "compte", cb: "compte" };
export const motsDe = (texte) => { const M = nu(texte).split(" ").filter(Boolean), U = M.filter((x) => !VIDES.has(x)), G4 = M.filter((x) => x.length > 3); return (U.length ? U : G4.length ? G4 : M).map((x) => ALIAS[x] || x); };
const GR = Object.fromEntries(CLASSES.map((c) => [c.id, c])), tete = (x) => (x.length > 3 ? x.replace(/s$/, "") : x);
const dedans = (M, cle) => M.every((x) => (x.length < 3 ? cle.includes(` ${x} `) : cle.includes(` ${tete(x)}`))), proche = (M, cle) => { const L = cle.split(" "); return M.every((x) => cle.includes(` ${tete(x)}`) || L.some((y) => presque(tete(x), y))); };
const LIVRETS = ["livret-a", "ldds", "lep", "livret-jeune", "livret-bancaire", "cel", "pel"], deja = (r) => E.actifs.some((a) => (r.ref && a.ref?.code === r.ref.code) || (["bitcoin", "ethereum"].includes(r.classe) && a.classe === r.classe));
const cleDe = (a) => ` ${nu([a.nom, a.genre, GR[a.classe]?.nom, G[GR[a.classe]?.groupe]?.nom, a.plateforme, a.enveloppe && a.enveloppe !== "livret" ? envNom(a.enveloppe) : "", a.enveloppe, a.ref?.code, a.ref?.symbole, LIVRETS.includes(a.classe) && "livret epargne"].filter(Boolean).join(" "))} `;
/** Les lignes de la personne : nom, type, famille, courtier, enveloppe, symbole ou code. Une petite faute passe si rien ne colle exactement. */
export function chezMoi(texte, actifs = E.actifs) { const M = motsDe(texte); if (!M.length) return []; const C = actifs.map((a) => [a, cleDe(a)]), R = C.filter(([, k]) => dedans(M, k)); return (R.length ? R : C.filter(([, k]) => proche(M, k))).map(([a]) => a); }
const exact = (texte, actifs) => { const M = motsDe(texte); return actifs.every((a) => dedans(M, cleDe(a))); };
// « 32,50 », « 430 € », « 1 250 » : un montant se cherche tel quel. Sans centimes, on montre aussi ceux qui en ont, après les ronds.
export const sommeDe = (t) => { const x = /^[-+−]?\s*(\d{1,3}(?:[\s.]\d{3})+|\d{1,7})(?:[,.](\d{1,2}))?\s*(?:€|e|eur|euros?)?$/i.exec(String(t).trim()); if (!x) return null; const c = x[2] || "", de = +x[1].replace(/\D/g, "") * 100 + +c.padEnd(2, "0"); return { de, a: de + [99, 9, 0][c.length] }; };
const vaut = (S, v) => Number.isFinite(v) && Math.abs(v) >= S.de && Math.abs(v) <= S.a && v !== 0, rond = (S, v) => (Math.abs(v) === S.de ? 0 : 1);
// Dans le mois en cours : une charge, un poste, un revenu.
const enCours = (l, x) => (l === "depenses" ? prevuVu(x) : x.montant || 0);
const duMois = (texte) => { const m = M(), T = motsDe(texte), S = sommeDe(texte); if (!m || !T.length) return []; const L = [["revenus", "Revenu"], ["charges", "Charge"], ["depenses", "Budget"]].flatMap(([l, t]) => m[l].filter((x) => x.nom && (S ? vaut(S, enCours(l, x)) : dedans(T, ` ${nu(`${x.nom} ${t}`)} `))).map((x) => ({ l, t, x }))); return S ? L.sort((p, q) => rond(S, enCours(p.l, p.x)) - rond(S, enCours(q.l, q.x))) : L; };
// Une dépense notée, dans tous les mois : par son montant, par sa note, puis par son poste. La plus récente d'abord.
const achats = (texte) => { const T = motsDe(texte), S = sommeDe(texte), r = (d, o) => (S ? (vaut(S, o.montant) ? rond(S, o.montant) : 9) : o.note && dedans(T, ` ${nu(o.note)} `) ? 0 : dedans(T, ` ${nu(d.nom)} `) ? 1 : 9); return T.length ? Object.values(E.mois).flatMap((m) => m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ m: m.cle, d, o, r: r(d, o) })))).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || ((a.o.date || a.m) < (b.o.date || b.m) ? 1 : -1)) : []; };
// Le reste, une seule fois chacun, du plus récent au plus ancien : ce qui revient plus tard, ce qui est mis de côté, une charge ou un revenu d'un autre mois, une ligne lue dans un relevé.
const plusLoin = (texte) => {
  const T = motsDe(texte), S = sommeDe(texte), m0 = M(); if (!T.length || !m0) return []; const R = [], vus = new Set(duMois(texte).map(({ l, x }) => `${l}|${nu(x.nom)}`)), bon = (nom, v) => (S ? vaut(S, v) : dedans(T, ` ${nu(nom)} `)), mettre = (c, x) => { if (!vus.has(c)) { vus.add(c); R.push({ ...x, r: S ? rond(S, x.v) : 0 }); } }, NOMS = [["charges", "Charge", "receipt"], ["revenus", "Revenu", "banknote"]];
  for (const [l, t, i] of NOMS) for (const x of dormeurs(m0, l)) if (x.nom && bon(`${x.nom} ${t}`, x.montant)) mettre(`${l}|${nu(x.nom)}`, { n: x.nom, sous: `${rythmeDit(x)}, prochaine fois en ${moisNom(prochainMois(x, m0.cle))}`, v: x.montant, i, a: "etape", d: { v: l === "charges" ? "charges" : "comptes" } });
  for (const m of Object.values(E.mois).sort((a, b) => (a.cle < b.cle ? 1 : -1))) {
    const nom = moisNom(m.cle, { annee: true });
    if (niveau()) for (const x of m.versements || []) if (bon(`${x.sorte || ""} ${x.nom || ""} mis de cote epargne`, x.montant)) mettre(`v|${x.id}`, { n: x.nom || x.sorte || "Mis de côté", sous: `Mis de côté en ${nom}`, v: x.montant, i: "sprout", a: "rech-ligne", d: { m: m.cle, l: "versements", v: x.id } });
    if (m !== m0) for (const [l, t, i] of [...NOMS, ["depenses", "Budget", "wallet"]]) for (const x of m[l]) if (x.nom && bon(`${x.nom} ${t}`, enCours(l, x))) mettre(`${l}|${nu(x.nom)}`, { n: x.nom, sous: `${t} de ${nom}`.replace(/ de (?=[aeo])/, " d’"), v: enCours(l, x), i, a: "rech-ligne", d: { m: m.cle, l, v: x.id } });
    for (const x of lignesLues(m)) if (x.sig && x.quoi !== "depense" && !(niveau() && x.quoi === "cote") && bon(`${x.nom} ${x.libelle}`, x.montant) && !(x.x && vus.has(`${x.quoi === "charge" ? "charges" : "revenus"}|${nu(x.x.nom)}`))) mettre(`r|${m.cle}|${x.id}`, { n: x.nom, sous: `Dans ton relevé${x.date ? `, ${dateCourte(x.date)}` : ""}`, v: x.montant, i: "list-tree", a: "rech-lue", d: { m: m.cle } });
  }
  return R.sort((a, b) => a.r - b.r);
};
// Les supports de son DCA, même ceux qui ne sont pas encore dans son patrimoine : par leur nom, leur portefeuille ou leur montant.
const duDca = (texte) => { const T = motsDe(texte), S = sommeDe(texte), m = M(); if (niveau() < 2 || !premium() || !m || !T.length) return []; const p = monDca().p; return (p?.lignes || []).filter((l) => l.nom && (S ? vaut(S, l.montant) : dedans(T, ` ${nu(`${l.nom} ${l.plateforme || ""}`)} `))).map((l) => ({ n: nomLigne(l), sous: `Mon DCA${l.plateforme ? `, ${h(l.plateforme)}` : ""}`, v: l.montant, i: "repeat", a: "loupe-dca", d: { v: l.id } })); };
const niveau = () => ({ budget: 0, epargne: 1, patrimoine: 2 })[parcours()] ?? 0;
const lus = () => sources.filter((x) => x.haut && x.detail() !== null).map((x) => ({ n: x.nom, m: "comptes lire synchroniser connecter actualiser", i: x.icone, a: x.action, d: {}, de: 2 }));
const SI = { annee: anneePrete, recit: () => !!moisARaconter(), comptes: () => M()?.comptes.length > 1, lance: () => !!M()?.genere, jours: aDesJours, compare: () => moisLus(E, auj()).filter((x) => x.entier).length > 1, deux: () => E.personnes.length > 1 && !!M() && !!quiPaie(E, M(), false), versions: () => versions().length > 0, livre: () => !!E.chemin.livre, regles: () => premium() && Object.keys(E.appris?.marchands || {}).length > 0, abo: () => niveau() > 0 || premium() }, liste = () => [...LOUPE, ...lus()].filter((x) => (CONFIG.communaute || x.d.v !== "communaute") && (x.seul === undefined || x.seul === niveau()) && (!x.si || SI[x.si]()));
const VERBES = new Set(["ajouter", "supprimer", "modifier", "changer", "corriger", "enlever", "mettre"]);
// Un mot du nom compte plus qu'un mot de la liste, et le nom le plus court passe devant : « patrimoine » ouvre « Mon patrimoine » avant son scan.
const mots = (t) => plat(t).split(/[\s',]+/).filter(Boolean), commence = (L, x) => L.some((y) => (x.length < 3 ? y === x : y.startsWith(x)));
// Trois lettres : « net » n’est ni Netflix ni nettoyer. Dans le nom d’une entrée, le début suffit ; dans ses mots, il faut le mot entier.
const colle = (N, S, x) => commence(N, x) || (x.length === 3 ? S.includes(x) || S.includes(`${x}s`) : commence(S, x));
function ecrans(q) {
  const T = motsDe(q).map(tete), V = mots(q).filter((v) => VERBES.has(v)), R = liste().map((x) => { const N = mots(x.n), S = mots(x.m); return [x, T.length && T.every((t) => colle(N, S, t)) ? T.filter((t) => !commence(N, t)).length : -1, V.length && commence(N, V[0]) ? 0 : 1]; }).filter(([, r]) => r >= 0).sort((a, b) => a[1] - b[1] || a[2] - b[2] || (a[1] ? 0 : mots(a[0].n).length - mots(b[0].n).length));
  return { ici: R.filter(([x]) => x.de <= niveau()).map(([x]) => x), ailleurs: R.some(([x]) => x.de > niveau()), net: R.some(([x, r]) => !r && x.de <= niveau()) };
}
// Une réponse tout de suite, pour qui veut juste un chiffre : « combien il me reste », « solde », « patrimoine ».
const CHIFFRES = [
  [/\b(?:rest\w*|fin d[eu] mois|fin|vivre|decouvert|solde)\b/, 0, () => { const m = leMois(); if (!m?.genere) return null; const { fin: v, fini, sur } = etatMois(m, bilanDe(m)); return { n: `Fin ${moisNom(m.cle)}, il t${finDite(v, fini, sur)}`, v: Math.abs(v), i: "calendar-days", a: "bl-mois", d: {} }; }],
  [/\b(?:soldes?|comptes?|banque)\b/, 0, () => { const C = comptesDuJour(E, auj()); return C.length ? { n: "Sur mes comptes aujourd’hui", v: C.reduce((t, c) => t + c.solde, 0), i: "landmark", a: "bl-mois", d: {} } : null; }],
  [/\b(?:depens\w*|budget)\b/, 0, () => { const m = leMois(); return m?.genere ? { n: `Dépensé en ${moisNom(m.cle)}`, v: depenseDe(m), i: "wallet", a: "bl-mois", d: {} } : null; }],
  [/\b(?:epargn\w*|mettre de cote)\b/, 1, () => { const m = leMois(), v = m?.genere ? bilanDe(m).aMettre : 0; return v > 0 ? { n: `À mettre de côté en ${moisNom(m.cle)}`, v, i: "sprout", a: "bl-mois", d: {} } : null; }],
  [/\b(?:matelas|reserve|securite)\b/, 1, () => { const m = leMois(); return m?.genere && m.matelas ? { n: "Mon matelas", v: m.matelas, i: "shield-check", a: "bl-etape", d: { v: "matelas" } } : null; }],
  [/\b(?:gel\w*)\b/, 1, () => { const m = leMois(), v = m?.genere ? bilanDe(m).gelReste : 0; return v > 0 ? { n: `Gelés en ${moisNom(m.cle)}`, v, i: "lock", a: "bl-mois", d: {} } : null; }],
  [/\b(?:vir(?:er|ements?)|transf\w*)\b/, 0, () => { const m = leMois(), v = m?.genere && m.comptes.length > 1 ? aVirer(m, { options: optionsDe(m), b: bilanDe(m) }).liste[0] : null; return v ? { n: `${v.tard ? "Plus tard, virer" : "À virer"} de ${compteNom(v.de, m)} vers ${compteNom(v.vers, m)}`, v: v.montant, i: "arrow-left-right", a: "loupe-vers", d: { v: "mois", k: "virements", m: m.cle } } : null; }],
  [/\b(?:patrimoine|total|net|fortune|possede)\b/, 2, () => (E.actifs.length ? { n: "Ce que je possède vraiment", v: avoir().net, i: "gem", a: "aller", d: { v: "patrimoine", racine: 1 } } : null)],
  [/\b(?:plus[ -]value|moins[ -]value|gains?|pertes?|performance)\b/, 2, () => { const g = E.actifs.length ? gainDesPlacements(avoir()) : null; return g ? { n: `${g.titre} depuis l’achat`, dit: g.dit, i: "chart-line", a: "aller", d: { v: "patrimoine", racine: 1 } } : null; }],
];
const chiffres = (q) => CHIFFRES.filter(([re, de]) => de <= niveau() && re.test(q)).map(([, , f]) => f()).filter(Boolean).slice(0, 2);
// Ses comptes par leur nom, et ses mois : « décembre », « janvier 2027 ».
const mesComptes = (texte) => { const m = M(), T = motsDe(texte); return m && T.length ? m.comptes.filter((c) => dedans(T, ` ${nu(`${compteNom(c.id, m)} compte`)} `)) : []; };
const mesMois = (texte) => { const T = motsDe(texte); if (!T.length || !E.parcours) return []; const K = Object.keys(E.mois).sort().reverse(), apres = K[0] && decaler(K[0], 1); return [...K, ...(apres ? [apres] : [])].filter((k) => dedans(T, ` ${nu(moisNom(k, { annee: true }))} `) && T.some((x) => /[a-z]{3}/.test(x))).map((k) => ({ k, neuf: !E.mois[k] })).slice(0, 3); };
// Les leçons d'une minute, par leur titre. Celles qui parlent de mettre de côté attendent le parcours d'après.
const lecons = (texte) => { const T = motsDe(texte); return T.length && T[0].length > 2 ? LECONS.filter((l) => (niveau() || !["cote", "grandir"].includes(l.palier)) && dedans(T, ` ${nu(l.titre)} `)).slice(0, 2).map((l) => ({ n: l.titre, sous: "Leçon d’une minute", i: "graduation-cap", a: "lecon", d: { v: l.id } })) : []; };
const rang = ({ n, i, a, d, sous, v, dit }) => `<button class="rang-r" data-a="${a}"${Object.entries(d).map(([k, x]) => ` data-${k}="${h(x)}"`).join("")}>${ico(i, 20)}<span>${h(n)}${sous ? `<small> ${sous}</small>` : ""}</span>${dit ? `<b>${dit}</b>` : v === undefined ? "" : `<b class="${v < 0 ? "moins" : ""}">${eur(v)}</b>`}${ico("chevron-right", 18)}</button>`;
const nomTape = () => { const x = S.q.trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
// Ce qu'on a tapé, tel quel : toujours proposé, et en tête quand rien ne ressemble vraiment.
const autreBien = () => `<button class="actif" data-k="ca-autre-bien" data-a="rech-autre">${pastille("package", G.objets.serie, 40)}<span><b>Autre bien : « ${h(S.q.trim())} »</b><small>Un objet, un animal, une collection…</small></span>${ico("plus", 20)}</button>`;
const connu = (r, i) => { const c = CLASSES.find((x) => x.id === r.classe); return `<button class="actif" data-k="ca-${h(r.id)}" data-a="rech-ajouter" data-v="${i}">${pastille(c?.icone || "search", c ? G[c.groupe].serie : 0, 40)}<span><b>${h(r.nom || "Un titre que je ne connais pas")}</b><small>${h(r.detail || c?.nom || "")}${!r.saisir && deja(r) ? ", déjà chez toi" : ""}</small></span>${ico("plus", 20)}</button>`; };
let trouves = [];

export function recherche() {
  const q = plat(S.q.trim()), ajout = nav.p.v === "ajout", riches = niveau() === 2, prix = ajout ? null : sommeDe(S.q); trouves = q && riches && !prix ? chercher(S.q, { max: 20 }).filter((r) => r.classe !== "autre" && (ajout || !deja(r))) : [];
  const X = q && !ajout && !prix ? ecrans(S.q) : { ici: [], ailleurs: false, net: false }, ec = ajout ? [] : q ? [...X.ici.slice(0, 5), ...lecons(S.q)] : liste().filter((x) => x.de <= niveau()).slice(0, 5), vite = q.length > 2 && !ajout ? chiffres(q) : [], cpt = q.length > 1 && !ajout ? mesComptes(S.q).slice(0, 4) : [], dates = q.length > 2 && !ajout ? mesMois(S.q) : [], surLeSite = !!(X.net || vite.length || cpt.length || dates.length), aides = q.length > 2 && !ajout && !prix ? moteur(rendre)?.chercher(S.q, 2, undefined, true) || [] : [];
  const moi0 = riches ? (prix ? E.actifs.filter((a) => vaut(prix, mesurer(a).valeur)) : q ? chezMoi(S.q) : ajout ? [] : [...E.actifs].sort((a, b) => mesurer(b).valeur - mesurer(a).valeur).slice(0, 4)) : [], pf = q && riches && !ajout ? portefeuilles(lignes("biens", "tous")).filter((x) => dedans(motsDe(S.q), ` ${nu(`${x.nom} ${x.plateforme} ${x.enveloppe}`)} `)).slice(0, 4) : [], mois = q.length > 1 && !ajout ? duMois(S.q).slice(0, 4) : [], toutes = q.length > 1 && !ajout ? achats(S.q) : [], loin = q.length > (prix ? 1 : 2) && !ajout ? plusLoin(S.q) : [], dca = q.length > 1 && !ajout ? duDca(S.q) : [], notes = toutes.slice(0, S.ops ? 60 : 6), aMoi = !!(mois.length || notes.length || loin.length || pf.length || dca.length || cpt.length || dates.length), trouve = aMoi || !!ec.length, pres = !!q && !prix && moi0.length > 0 && !exact(S.q, moi0), moi = pres && trouve ? [] : moi0, code = nu(S.q).replace(/ /g, "").toUpperCase(), isin = /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code);
  // Une réponse est déjà là : un titre au nom seulement voisin (« Frasers » pour « frais ») n’a rien à faire ici.
  if (!ajout && !isin && (surLeSite || trouve || moi.length)) trouves = trouves.filter((r) => r.clair || dedans(motsDe(S.q), ` ${nu(`${r.nom || ""} ${r.detail || ""} ${GR[r.classe]?.nom || ""} ${G[GR[r.classe]?.groupe]?.nom || ""}`)} `));
  const autre = q.length > 2 && riches && !isin && !prix && (ajout || !(moi.length || surLeSite || trouve)), clair = trouves.some((r) => r.clair || !r.classe);
  const ligne = (a) => { const p = position(a.id); return p ? ligneActif(p, "achat") : ligneDette({ a, c: classeDe(a), valeur: mesurer(a).valeur }); }, bloc = (t, corps, sous = "") => `<div class="titre-bloc"><h2>${t}</h2>${sous ? `<span>${sous}</span>` : ""}</div>${corps}`;
  // Le site a déjà la réponse : ce qu’on pourrait ajouter passe après.
  const biensApres = surLeSite || (!ajout && (aMoi || (aides.length > 0 && !clair)));
  const biens = trouves.length || autre ? bloc("Ajouter à mon patrimoine", `<div class="carte liste">${autre && !clair ? autreBien() : ""}${(S.plus ? trouves : trouves.slice(0, clair ? 6 : 3)).map(connu).join("")}${autre && clair ? autreBien() : ""}</div>${trouves.length > (clair ? 6 : 3) && !S.plus ? bouton("Voir plus de résultats", "rech-plus", { cl: "creux" }) : ""}`) : "";
  return `<section class="page-recherche"><label class="recherche grande">${ico("search", 22)}<input type="search" placeholder="${ajout ? "ETF Monde, Bitcoin, FR00…" : riches ? "Un actif, un montant, un écran" : "Un montant, un écran, un mot"}" aria-label="Chercher" value="${h(S.q)}" data-i="rech-q" data-focus autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="60"></label>
  ${S.pf ? `<p class="aide">${ico("folder", 16)} La ligne ira dans ${h(S.pf.nom)}.</p>` : ""}
  ${!q && ajout ? `<div class="puces">${["Livret A", "Bitcoin", "Or", "Fonds euros", "SCPI", "Action", "ETF"].map((t) => `<button class="puce" data-a="rech-mot" data-v="${t}">${t}</button>`).join("")}</div><p class="doux">Tape un nom, un symbole ou un code ISIN (12 caractères, il commence par deux lettres).</p>` : ""}
  ${isin && !moi.length && (!trouves.length || !trouves[0].classe) ? `<p class="op-dit">${ico("info", 18)}<span>${isinValide(code) ? "Ce code ISIN est bien écrit, mais je ne connais pas ce titre. Tu peux l’ajouter en lui donnant un nom." : "Ce code ISIN a une erreur : un caractère ne colle pas. Vérifie-le sur l’appli de ton courtier."}</span></p>` : ""}
  ${pf.length ? bloc("Portefeuilles", `<div class="carte liste">${pf.map((x) => `<button class="actif" data-k="rp-${h(x.cle)}" data-a="portefeuille" data-v="${h(x.cle)}">${pastille("folder", G[x.positions[0].groupe].serie, 40)}<span><b>${h(x.nom)}</b><small>${h([x.plateforme, pluriel(x.positions.length, "ligne")].filter(Boolean).join(", "))}</small></span><span class="a-v"><b>${eur(x.valeur)}</b></span></button>`).join("")}</div>`) : ""}
  ${moi.length ? bloc(!q ? "Mes plus grosses lignes" : pres ? "Résultats proches" : "Dans ton patrimoine", `<div class="carte liste">${(S.moi ? moi : moi.slice(0, 6)).map(ligne).join("")}</div>${q && moi.length > 6 && !S.moi ? bouton(`Voir mes ${moi.length} lignes`, "rech-moi", { cl: "creux" }) : ""}`, q && moi.length > 1 ? pluriel(moi.length, "ligne") : "") : ""}
  ${vite.length ? `<div class="carte liste rangs-r vite" data-k="vite">${vite.map(rang).join("")}</div>` : ""}
  ${mois.length || cpt.length || dates.length ? bloc("Mon mois", `<div class="carte liste rangs-r">${dates.map(({ k, neuf }) => rang({ n: `${neuf ? "Préparer " : ""}${neuf ? moisNom(k, { annee: true }) : moisNom(k, { annee: true }).replace(/^./, (x) => x.toUpperCase())}`, i: "calendar-days", a: neuf ? "mois-preparer" : "voir-mois", d: { v: k } })).join("")}${cpt.map((c) => rang({ n: compteNom(c.id, M()), sous: "Compte", i: "landmark", a: "compte-corriger", d: { v: c.id }, v: (M().genere ? soldesDuJourDe()[c.id] : c.solde) ?? undefined })).join("")}${mois.map(({ l, t, x }) => `<button class="rang-r" data-k="rm-${h(x.id)}" data-a="ligne-ouvrir" data-l="${l}" data-v="${h(x.id)}">${ico({ revenus: "banknote", charges: "receipt", depenses: "wallet" }[l], 20)}<span>${h(x.nom)}<small> ${t}</small></span><b>${eur(l === "depenses" ? prevuVu(x) : x.montant || 0)}</b>${ico("chevron-right", 18)}</button>`).join("")}</div>`) : ""}
  ${notes.length ? bloc("Mes dépenses", `<div class="carte liste rangs-r">${notes.map(({ m, d, o }) => `<button class="rang-r" data-k="ro-${h(o.id)}" data-a="rech-op" data-v="${h(o.id)}" data-e="${h(d.id)}" data-m="${m}">${ico(d.icone || "wallet", 20)}<span>${h(o.note || d.nom)}<small> ${o.note ? h(d.nom) : "Dépense"}${o.date ? `, ${dateCourte(o.date)}` : ""}</small></span><b>${eur(o.montant)}</b>${ico("chevron-right", 18)}</button>`).join("")}</div>${toutes.length > notes.length ? bouton(`Voir ${toutes.length > 60 ? "les 60 plus récentes" : `les ${toutes.length} dépenses`}`, "rech-ops", { cl: "creux" }) : ""}`, toutes.length > 1 ? pluriel(toutes.length, "ligne") : "") : ""}
  ${dca.length ? bloc("Dans ton DCA", `<div class="carte liste rangs-r" data-k="dca">${dca.slice(0, S.ops ? 40 : 5).map(rang).join("")}</div>${dca.length > 5 && !S.ops ? bouton("Tout voir", "rech-ops", { cl: "creux" }) : ""}`) : ""}
  ${loin.length ? bloc("Ailleurs dans tes mois", `<div class="carte liste rangs-r" data-k="loin">${loin.slice(0, S.ops ? 40 : 5).map((x) => rang({ ...x, v: Math.abs(x.v) })).join("")}</div>${loin.length > 5 && !S.ops ? bouton("Tout voir", "rech-ops", { cl: "creux" }) : ""}`) : ""}
  ${ec.length ? bloc(q ? "Sur le site" : "Raccourcis", `<div class="carte liste rangs-r">${ec.map(rang).join("")}</div>`) : ""}
  ${biensApres ? "" : biens}
  ${aides.length ? bloc("Réponses", `<div class="faq">${aides.map((f) => `<details data-k="fa-${h(f.id)}"><summary>${h(f.q)}${ico("chevron-down", 18)}</summary><div>${riche(fiches().texteDe(f, parcours()))}${source(f)}</div></details>`).join("")}</div>`) : ""}
  ${biensApres ? biens : ""}
  ${q && riches && etatListe() === "charge" ? `<p class="aide attente">${ico("loader-circle", 18)} J’ouvre la grande liste des actions et ETF…</p>` : ""}${etatListe() === "partiel" && q && riches ? `<p class="aide">${ico("info", 16)} La grande liste n’a pas pu s’ouvrir en entier. Tu peux quand même créer ta ligne à la main.</p>` : ""}
  ${q && !ec.length && X.ailleurs && !moi.length && !pf.length ? `<div class="carte rech-plus-haut">${ico("signpost", 22)}<p><b>C’est dans un autre parcours</b><small>Tu peux en changer quand tu veux, tes chiffres te suivent.</small></p>${bouton("Voir les parcours", "aller", { d: { v: "choix" }, cl: "creux" })}</div>` : q && !moi.length && !cpt.length && !dates.length && !vite.length && !mois.length && !notes.length && !loin.length && !dca.length && !pf.length && !ec.length && !aides.length && !trouves.length && !autre && etatListe() !== "charge" ? `<div class="etat-vide petit"><p class="doux">${prix ? `Aucune ligne à « ${h(S.q)} ».` : `Rien trouvé pour « ${h(S.q)} ».`} ${prix ? "Essaie sans les centimes, ou le nom de la dépense." : riches ? "Essaie le code ISIN, ou crée la ligne à la main." : "Essaie un seul mot, ou laisse Pépite te guider."}</p>${riches || prix ? "" : bouton("Me laisser guider par Pépite", "pepite", { cl: "creux", icone: "signpost" })}</div>` : ""}
  ${q && riches && !biensApres && !prix ? bouton("Je ne le trouve pas, je le crée", "rech-main", { cl: "creux", icone: "pen-line" }) : ""}</section>`;
}
const MAIN = ["etf", "action", "fonds", "obligations", "altcoin", "fonds-euros", "scpi", "or", "crowdfunding-immo", "private-equity", "livret-bancaire", "per", "autre"];
const feuilleMain = () => feuille("C’est quoi ?", `<p class="doux">Choisis ce qui ressemble le plus à « ${h(S.q.trim())} ».</p><div class="grille-classes">${MAIN.map((x) => CLASSES.find((c) => c.id === x)).filter(Boolean).map((c) => `<button class="classe creuse" data-a="rech-creer" data-v="${c.id}">${pastille(c.icone, G[c.groupe].serie, 40)}<b>${c.nom}</b></button>`).join("")}</div>`, { pied: bouton("Voir toutes les familles", "actif-ajouter", { cl: "creux" }) });
const suite = () => { const { nom, ...x } = S.pf || {}; return x; };
function partir(v, q = "") {
  S.q = q; S.pf = null; S.plus = S.moi = S.ops = false; if (niveau() === 2 && etatListe() !== "pret") { const vu = () => { if (nav.page === "recherche" && S.q) rendre(); }; charger(vu).then(vu); }
  aller("recherche", { v });
}
agir({
  chercher: (d) => partir(d.v || "", d.q || ""),
  "rech-op": (d) => { if (E.courant !== d.m) maj(() => { E.courant = d.m; }); faire("op-ouvrir", { e: d.e, v: d.v }); },
  "rech-ligne": (d, el) => { if (!E.mois[d.m]) return; if (E.courant !== d.m) maj(() => { E.courant = d.m; }); if (d.l === "versements") faire("mis-ouvrir", { v: d.v }, el); else faire("ligne-ouvrir", { l: d.l, v: d.v }, el); },
  "rech-lue": (d) => { if (E.mois[d.m] && E.courant !== d.m) maj(() => { E.courant = d.m; }); faire("arbre", {}); },
  // Un support de son DCA : sa page, puis sa fiche.
  "loupe-dca": (d) => { aller("dca", {}, { racine: true }); setTimeout(() => faire("dca-ligne", { v: d.v }), 60); },
  // Une page, puis l’endroit exact.
  "loupe-vers": (d) => { if (d.m && E.mois[d.m] && E.courant !== d.m) maj(() => { E.courant = d.m; }); if (d.v === "baguette") faire("baguette", {}); else aller(d.v, {}, { racine: true }); setTimeout(() => document.querySelector(`main [data-k="${d.k}"]`)?.scrollIntoView?.({ block: "start", behavior: "instant" }), 90); },
  "rech-pf": (d) => { const x = portefeuilles(lignes("biens", "tous")).find((y) => y.cle === d.v), p = x?.positions[0], vide = !x && endroits(E).find((y) => y.cle === d.v); partir("ajout"); S.pf = vide ? { nom: [nomEnveloppe(vide.enveloppe), vide.plateforme].filter(Boolean).join(", "), enveloppe: vide.enveloppe, plateforme: vide.plateforme, qui: vide.qui || undefined } : x ? { nom: `${x.nom}${x.plateforme && x.plateforme !== x.nom ? `, ${x.plateforme}` : ""}`, enveloppe: p.a.enveloppe || null, plateforme: x.plateforme || "", qui: p.a.qui } : null; rendre(); },
  "rech-q": (d, el) => { S.q = el.value; S.plus = S.moi = S.ops = false; rendre(); }, "rech-ops": () => { S.ops = true; rendre(); }, "rech-moi": () => { S.moi = true; rendre(); }, "rech-mot": (d) => { S.q = d.v; rendre(); }, "rech-plus": () => { S.plus = true; rendre(); },
  "rech-ajouter": (d) => { const r = trouves[+d.v]; if (!r) return; S.ref = r.ref || undefined; if (!r.classe) return ouvrir("main", feuilleMain); ouvrirNeuf({ classe: r.classe, nom: r.dit ? nomTape() : r.saisir ? "" : r.nom, ref: S.ref, enveloppes: r.enveloppes, ...suite() }); },
  "rech-autre": () => { S.ref = undefined; ouvrirNeuf({ classe: "autre", nom: nomTape(), ...suite() }); },
  "rech-main": () => { S.ref = undefined; ouvrir("main", feuilleMain); }, "rech-creer": (d) => { fermer("main"); ouvrirNeuf({ classe: d.v, nom: S.ref ? "" : S.q.trim(), ref: S.ref, ...suite() }); },
});
