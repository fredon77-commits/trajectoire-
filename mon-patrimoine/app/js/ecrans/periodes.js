// Ce que les écrans du patrimoine partagent : la période choisie, les positions du moment, et les mêmes mots partout.
import { E, maj, auj } from "../etat.js";
import { positions, periode as calculer, portefeuilles as parEndroit, debutDe, apports, auCourtier, gainTenu, pasLa } from "../calculs/performance.js";
import { vendue } from "../calculs/chiffres.js"; import { classeDe } from "../calculs/patrimoine.js";
import { nomPlateforme } from "../calculs/lecture/contrat.js";
import { aParts, nomPf } from "../calculs/mouvements.js";
import { instantane } from "../services/cours.js";
import { GROUPES } from "../contenu/classes.js";
import { h, eur, pct, data, pastille, ico, agir, jourLocal, vibrer, segments } from "../ui.js";
import { sens, prixUnite, trajet } from "./graphes.js";
import { envNom } from "./plan.js";
import { datee, fDette, fPos } from "./fraicheur.js";
import { grand } from "../grand.js";

/** Les portefeuilles, avec le vrai nom que la personne leur a donné. ou : le type et l'établissement, à écrire dessous quand le nom ne les dit pas. */
export const portefeuilles = (L) => parEndroit(L).map((g) => { const dit = nomPf(E, g.cle), chez = g.plateforme && g.plateforme !== g.nom && g.plateforme !== dit ? g.plateforme : ""; return dit ? { ...g, nom: dit, dit, ou: [g.nom, chez].filter(Boolean).join(", ") } : { ...g, ou: chez }; });
export const G = Object.fromEntries(GROUPES.map((g) => [g.id, g]));
// Le dernier mot est le nom court, quand il y a trop de boutons pour écrire les longs sur un téléphone.
export const PERIODES = [["1j", "1 jour", "en 1 jour", "1 j"], ["7j", "1 semaine", "en 1 semaine", "7 j"], ["1m", "1 mois", "en 1 mois", "1 mois"], ["6m", "6 mois", "en 6 mois", "6 mois"], ["1a", "1 an", "en 1 an", "1 an"], ["5a", "5 ans", "en 5 ans", "5 ans"], ["10a", "10 ans", "en 10 ans", "10 ans"], ["achat", "Depuis l’achat", "depuis l’achat", "Achat"]];
export const V = { qui: "tous", vue: "tout" };
export const quiVu = () => { if (V.qui !== "tous" && !E.personnes.some((p) => p.id === V.qui)) V.qui = "tous"; return V.qui; }; // une personne supprimée ne filtre plus rien
// Un même calcul sert souvent plusieurs fois dans un dessin : on le garde jusqu'à la fin de ce dessin, jamais plus.
const numeros = new WeakMap(); let garde = null, nb = 0;
export function periode(L, c) {
  if (!garde) { garde = new Map(); queueMicrotask(() => { garde = null; }); }
  const k = c + L.map((p) => { if (!numeros.has(p.a)) numeros.set(p.a, ++nb); return numeros.get(p.a); }).join(); if (!garde.has(k)) garde.set(k, calculer(L, c)); return garde.get(k);
}
/** Le gain d'une seule ligne, tel que sa liste l'écrit. */
export const gainLigne = (p, c) => (c === "achat" ? gainTenu(p, periode([p], c)) : periode([p], c));
export const lignes = (vue = "tout", qui = quiVu()) => positions(E, { qui, vue, cours: instantane() });
export const position = (id) => positions({ personnes: E.personnes, actifs: E.actifs.filter((a) => a.id === id) }, { qui: "tous", vue: "biens", cours: instantane() })[0];
// Ce que la personne a touché, si c'est encore une période du site.
const voulue = () => { const c = E.reglages.periode; return PERIODES.some((p) => p[0] === c) ? c : null; };
// Le dernier choix de la personne s'il est possible ici. Sinon la période connue juste au-dessus, puis depuis l'achat. Sans choix : un an, sinon depuis l'achat.
export const cle = (L) => choisie(periodesVues(L));
export const choisie = (P) => { const c = voulue(); if (P.includes(c)) return c; const R = PERIODES.map((p) => p[0]); return (c ? R.slice(R.indexOf(c)) : ["1a", "achat", "6m", "1m", "5a", "7j", "1j"]).find((x) => P.includes(x)) || [...R].reverse().find((x) => P.includes(x)) || "achat"; };

// Une crypto ou une pièce d'or n'est pas une part : on parle alors de prix à l'unité.
export const enParts = (c) => c.groupe !== "crypto" && !["or", "argent", "platine"].includes(c.id);
export const prixDe = (c) => (enParts(c) ? "Prix d’une part" : "Prix à l’unité");

export const pc = (p, o = {}) => pct(p, { signe: true, d: Math.abs(p) < 10 ? 2 : 1, ...o });
export const enLettres = (d) => { const x = jourLocal(d), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "long", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) })}`; };
export const enBref = (d) => { const x = jourLocal(d), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "short", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) })}`; };
export const quand = (r, c) => (r.g === null ? "" : r.melange ? `${PERIODES.find((p) => p[0] === c)[2]}, avec un prix du ${enLettres(r.melange)}` : r.depuis && !r.complet && r.raison !== "partiel" && c !== "achat" ? `depuis le ${enLettres(r.depuis)}` : PERIODES.find((p) => p[0] === c)[2]);
/** « depuis l'achat », et le dire quand des ventes y comptent : les lignes, elles, montrent le gain de ce qu'on a encore. */
export const quandTout = (r, c, L) => `${quand(r, c)}${c === "achat" && r.g !== null && L.some((p) => auCourtier(p) && p.recupere) ? ", ventes comprises" : ""}`;
export const quandPeriode = (c) => PERIODES.find((p) => p[0] === c)[2];
export const gain = (r) => `${eur(r.g, { signe: true, rond: Math.abs(r.g) >= 1000000 })}${r.p === null ? "" : ` (${pc(r.p)})`}`;
const VIDE = { cours: "Pas encore de prix noté sur cette période", date: "Il manque la date d’achat", mise: "Il manque le prix d’achat", ouverture: "Il manque la date d’ouverture", verse: "Il manque ce que tu as versé", vide: "Rien à mesurer ici", interets: "Aucun intérêt noté sur cette période" };
// Un titre s'achète. Une assurance vie, un PER, un fonds en euros, un livret s'ouvrent, et on y verse.
export const onVerse = (a, c = classeDe(a)) => c.financier && !c.dette && c.groupe !== "immobilier" && c.groupe !== "metaux" && !aParts(a) && !(["bourse", "crypto"].includes(c.groupe) && !["pea", "pea-pme", "cto", "especes-titres", "assurance-vie", "capitalisation"].includes(c.id));
export const pourquoiVide = (r, a = null) => VIDE[a && onVerse(a) ? { date: "ouverture", mise: "verse" }[r.raison] || r.raison : r.raison] || VIDE.cours;
// Petit gain à droite d'une ligne.
export const petit = (r, p, m = enQuoi(), verse = !!p && onVerse(p.a, p.c)) => (p?.inconnue ? "" : r.raison === "interets" || (p?.nature?.startsWith("garanti") && r.g === 0) ? `<small class="nul">stable</small>` : r.g === 0 ? `<small class="nul">inchangé</small>` : r.g === null ? `<small class="nul">${r.raison === "mise" ? (verse ? "combien versé ?" : "prix d’achat ?") : r.raison === "date" ? "date ?" : "au prix d’achat"}</small>` : enGain(r, m));
// Le gain d'une ligne : les deux d'abord, « +12,50 € (+8 %) », ou un seul des deux au choix. Un seul réglage pour toutes les listes. Sans pourcentage connu, l'euro reste.
const GAINS = [["eur", "€"], ["pct", "%"], ["tout", "€ et %"]], enQuoi = () => (GAINS.some(([k]) => k === E.reglages.gainsEn) ? E.reglages.gainsEn : "tout");
const enGain = (r, m = enQuoi()) => { const e = eur(r.g, { signe: true, rond: Math.abs(r.g) >= 1000000 }), p = r.p === null ? "" : pc(r.p), un = (t, cl = "") => `<small class="${sens(r.g)}${cl}">${t}</small>`; return !p ? un(e) : E.reglages.discret || m === "pct" ? un(p) : m === "tout" ? un(`<span>${e}</span> <span>(${p})</span>`, " g-2") : un(e); };
export const gainsEn = (dit = "gains depuis l’achat") => `<div class="g-en" data-k="g-en"><span>${dit}</span>${segments("gains-en", GAINS, enQuoi(), { nom: "Montrer les gains en euros, en pourcentage ou les deux" })}</div>`;

/** Le même choix, au-dessus d'une liste : seulement s'il y a au moins deux gains à comparer. */
export const gainsAuChoix = (L, dit) => (L.filter((p) => p.nature === "variable" && !p.inconnue).length > 1 ? gainsEn(dit) : "");

// Les périodes sont toujours toutes là, dès qu'il y a une courbe. Le bouton allumé est celui que la personne a touché.
export const barrePeriodes = (c, vues, noms = {}) => { const v0 = voulue(), sur = vues.length && v0 && !vues.includes(v0) ? v0 : c, court = !grand(); return !vues.length ? "" : `<div class="periodes" role="radiogroup" aria-label="Période">${PERIODES.map(([v, t, , bref]) => `<button type="button" role="radio" aria-checked="${v === sur}" data-a="pat-periode" data-v="${v}"${court ? ` aria-label="${noms[v] || t}"` : ""}>${court ? (noms[v] ? "Début" : bref) : noms[v] || t}</button>`).join("")}</div>`; };
// Une période que l'histoire connue ne couvre pas encore : on le dit, et la courbe montre ce qui est connu. Rien n'est inventé.
const IL_Y_A = { "1j": "d’hier", "7j": "d’il y a 1 semaine", "1m": "d’il y a 1 mois", "6m": "d’il y a 6 mois", "1a": "d’il y a 1 an", "5a": "d’il y a 5 ans", "10a": "d’il y a 10 ans" };
// L : les lignes regardées. Achetées après, elles ne manquent pas : elles n’étaient pas encore là.
export const pasEncore = (vues, quoi, voici, L = []) => { const v = voulue(); if (!vues.length || !v || v === "achat" || vues.includes(v)) return ""; const d = debutDe(v), apres = L.length > 0 && L.every((p) => pasLa(p, d)); return `<p class="p-pas">${ico("info", 16)}<span>${apres ? `${L.length > 1 ? "Tu n’avais encore rien ici" : "Tu ne l’avais pas encore"} ${IL_Y_A[v].slice(2)}.` : `Je n’ai pas ${quoi} ${IL_Y_A[v]}.`} ${voici}</span></p>`; };
const COURTES = ["1j", "7j"]; // un jour ou une semaine : seulement si toutes les lignes ont un prix assez frais
export const periodesVues = (L) => PERIODES.map((p) => p[0]).filter((c) => { const r = periode(L, c); return r.g !== null && r.serie.length > 1 && (c === "achat" || (!!r.depuis && r.depuis <= debutDe(c) && (!COURTES.includes(c) || r.complet))); });
agir({
  "gains-en": (d) => { maj(() => { E.reglages.gainsEn = d.o; }); vibrer(6); }, "pat-periode": (d) => { vibrer(6); maj(() => { E.reglages.periode = d.v; }); } });

// La courbe du gain, hors versements : la même série que le gain écrit au-dessus. Un retrait, une vente ou un apport n'y fait jamais une marche.
export const courbeGain = (L, r, c, { cle: nom, haut = 130 }) => trajet(r.serie.map((y) => ({ t: y.t, v: y.g })), { ton: sens(r.g), cle: `${nom}-${c}`, nom: r.g < 0 ? "Perte" : "Gain", mini: (r.base || L.reduce((t, p) => t + p.valeur, 0)) * 0.1, signe: true, haut });
// Ce qui est entré ou sorti pendant la période, et que le gain ne compte pas.
export function horsGain(L, r, c) {
  if (r.g === null || c === "achat" || !r.depuis) return ""; const x = apports(L.filter((p) => !r.manquent.includes(p.id)), r.depuis), S = [x.retire && `${eur(x.retire, { rond: true })} retirés`, x.ajoute && `${eur(x.ajoute, { rond: true })} ajoutés`].filter(Boolean);
  return S.length ? `Sans compter ${S.join(" et ")} : ce n’est ni un gain ni une perte.` : "";
}

// Un prix de plus de deux mois se dit, partout où on le voit.
export const joursDepuis = (d) => (d ? Math.max(0, Math.round((+jourLocal(auj()) - +jourLocal(d)) / 864e5)) : null);
export const mouvant = (p) => p.valeur > 0 && (p.parts || p.nature === "variable") && !vendue(p);
export const vieuxPrix = (p) => mouvant(p) && fPos(p).etat === "vieux";
export const prixDu = (d, parts = true) => { const x = jourLocal(d), m = x.toLocaleDateString("fr-FR", { month: "long", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) }); return `${parts ? "prix" : "montant"} ${/^[aeiouyéh]/i.test(m) ? "d’" : "de "}${m}`; };
export const familleCrypto = (p) => ({ bitcoin: "bitcoin", ethereum: "ethereum", stablecoin: "stables" })[p.c.id] || "autres";
export const CRYPTOS = { bitcoin: ["Bitcoin", 8], ethereum: ["Ethereum", 1], autres: ["Autres cryptos", 5], stables: ["Cryptos stables", 3] };
// Où est rangée une ligne, en quelques mots.
export const rangement = (a, c = classeDe(a)) => [a.enveloppe && a.enveloppe !== "livret" && envNom(a.enveloppe) !== a.nom ? envNom(a.enveloppe) : c.nom !== a.nom ? c.nom : "", nomPlateforme(a.plateforme)].filter(Boolean).join(", ");
export const combien = (q) => (E.reglages.discret ? "•••" : (q ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: Math.abs(q ?? 0) >= 1 ? 4 : 8 }));
/** « Alix », ou « Alix et Noa » pour une ligne à deux. */
export const deQui = (a) => [prenom(a.qui), a.avec && a.avec.qui !== a.qui && E.personnes.some((p) => p.id === a.avec.qui) ? prenom(a.avec.qui) : ""].filter(Boolean).join(" et ");
export const prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === (qui || E.personnes[0].id))?.nom) || "";
export { vendue };
// Une ligne à toucher. trie : ce que la liste compare, "pct" ou "eur" ; ce chiffre-là s'écrit toujours. sous : ce qui la distingue d'une autre du même nom (enveloppe et banque), sinon sa quantité. montre : le montant à écrire quand ce n'est pas celui de la fiche. note : un mot de plus.
export const ligneActif = (p, c, { sous = true, montre = p.valeur, note = "", trie = null } = {}) => {
  const r = gainLigne(p, c), deja = c === "achat" && auCourtier(p) ? p.total - p.latent : 0, m = trie && enQuoi() !== trie ? "tout" : enQuoi(), place = sous ? nomPf(E, p.portefeuille) || rangement(p.a, p.c) : "", qui = deQui(p.a), t = [sous ? place : p.parts ? `${combien(p.quantite)}${p.prix === null ? "" : ` × ${prixUnite(p.prix)}`}` : p.c.nom !== p.nom ? p.c.nom : "", place.includes(qui) ? "" : qui, deja >= 100 ? `${eur(deja, { signe: true, rond: true })} déjà encaissés` : deja <= -100 ? `${eur(deja, { rond: true })} sur tes ventes` : !auCourtier(p) && c === "achat" && p.encaisse >= 100 && p.total > p.valeur ? `${eur(p.encaisse, { rond: true })} déjà encaissés` : "", note].filter(Boolean).join(", ");
  return `<button class="actif" data-k="${h(p.id)}"${data({ a: "actif", v: p.id })} data-prise="pa:${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${vendue(p) ? h(t) : datee(fPos(p), h(t))}</small></span><span class="a-v"><b${p.inconnue ? ' class="note"' : ""}>${vendue(p) ? "Vendu" : p.inconnue ? "prix à noter" : eur(montre, { rond: Math.abs(montre) >= 1000000 })}</b>${vendue(p) ? (p.total === null ? "" : `<small class="${sens(p.total)}">${eur(p.total, { signe: true })}</small>`) : (p.nature === "variable" || p.latent !== null) && !(p.nature === "usage" && r.g === null) ? petit(r, p, m) : ""}</span></button>`;
};
export const ligneDette = (l) => `<button class="actif" data-k="${h(l.a.id)}"${data({ a: "actif", v: l.a.id })}>${pastille(l.c.icone, G[l.c.groupe].serie, 40)}<span><b>${h(l.a.nom)}</b><small>${datee(fDette(l.a), h([l.a.mensualite ? `${eur(l.a.mensualite)} par mois` : l.c.nom !== l.a.nom ? l.c.nom : "", l.a.plateforme, deQui(l.a)].filter(Boolean).join(", ")))}</small></span><span class="a-v"><b>${eur(-l.valeur, { rond: l.valeur >= 1000000 })}</b></span></button>`;
