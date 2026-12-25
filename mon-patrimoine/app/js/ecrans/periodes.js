// Ce que les écrans du patrimoine partagent : la période choisie, les positions du moment, et les mêmes mots partout.
import { E, maj, auj } from "../etat.js";
import { positions, periode as calculer, bouclier, portefeuilles } from "../calculs/performance.js";
import { classeDe } from "../calculs/patrimoine.js";
import { instantane } from "../services/cours.js";
import { GROUPES } from "../contenu/classes.js";
import { h, eur, pct, data, pastille, agir, jourLocal, vibrer } from "../ui.js";
import { sens, prixUnite } from "./graphes.js";
import { envNom } from "./plan.js";

export { bouclier, portefeuilles };
export const G = Object.fromEntries(GROUPES.map((g) => [g.id, g]));
export const PERIODES = [["1j", "1J", "aujourd’hui", "1 jour"], ["7j", "7J", "en 7 jours", "7 jours"], ["1m", "1M", "en 1 mois", "1 mois"], ["3m", "3M", "en 3 mois", "3 mois"], ["an", "Janv.", "depuis le 1er janvier", "Depuis le 1er janvier"], ["1a", "1A", "en 1 an", "1 an"], ["5a", "5A", "en 5 ans", "5 ans"], ["10a", "10A", "en 10 ans", "10 ans"], ["achat", "Achat", "depuis l’achat", "Depuis l’achat"]];
export const V = { qui: "tous", vue: "tout" };
export const quiVu = () => { if (V.qui !== "tous" && !E.personnes.some((p) => p.id === V.qui)) V.qui = "tous"; return V.qui; }; // une personne supprimée ne filtre plus rien
// Un même calcul sert souvent plusieurs fois dans un dessin : on le garde jusqu'à la fin de ce dessin, jamais plus.
const numeros = new WeakMap(); let garde = null, nb = 0;
export function periode(L, c, tous = null) {
  if (!garde) { garde = new Map(); queueMicrotask(() => { garde = null; }); }
  const k = (tous ? "t" : "") + c + L.map((p) => { if (!numeros.has(p.a)) numeros.set(p.a, ++nb); return numeros.get(p.a); }).join(); if (!garde.has(k)) garde.set(k, calculer(L, c, Date.now(), null, tous)); return garde.get(k);
}
// Une partie des placements (« Sans crypto », « Crypto », un portefeuille) part du même jour que l'ensemble : les gains s'additionnent.
export function periodeVue(L, c) { const T = lignes("tout"), ids = new Set(T.map((p) => p.id)); return periode(L, c, L.length && L.every((p) => ids.has(p.id)) ? T : null); }
export const lignes = (vue = V.vue, qui = quiVu()) => positions(E, { qui, vue, cours: instantane() });
export const position = (id) => positions(E, { qui: "tous", vue: "biens", cours: instantane() }).find((p) => p.id === id);
// Première visite : 1 mois si on a de quoi, sinon depuis l'achat. Ensuite, le dernier choix de la personne.
export const cle = (L) => { const c = E.reglages.periode; return PERIODES.some((p) => p[0] === c) ? c : ((r) => r.g !== null && (r.complet || r.part >= 0.5))(periode(L, "1m")) ? "1m" : "achat"; };

// Une crypto ou une pièce d'or n'est pas une part : on parle alors de prix à l'unité.
export const enParts = (c) => c.groupe !== "crypto" && !["or", "argent", "platine"].includes(c.id);
export const prixDe = (c) => (enParts(c) ? "Prix d’une part" : "Prix à l’unité");

export const pc = (p, o = {}) => pct(p, { signe: true, d: Math.abs(p) < 10 ? 2 : 1, ...o });
export const enLettres = (d) => { const x = jourLocal(d), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "long", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) })}`; };
export const enBref = (d) => { const x = jourLocal(d), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "short", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) })}`; };
export const quand = (r, c) => (r.g === null ? "" : r.melange ? `${PERIODES.find((p) => p[0] === c)[2]}, avec un prix du ${enLettres(r.melange)}` : r.depuis && !r.complet && r.raison !== "partiel" && c !== "achat" ? `depuis le ${enLettres(r.depuis)}` : PERIODES.find((p) => p[0] === c)[2]);
export const gain = (r) => `${eur(r.g, { signe: true, rond: Math.abs(r.g) >= 1000000 })}${r.p === null ? "" : ` (${pc(r.p)})`}`;
const VIDE = { cours: "Pas encore de cours sur cette période", date: "Il manque la date d’achat", mise: "Il manque le prix d’achat", vide: "Rien à mesurer ici", interets: "Aucun intérêt noté sur cette période" };
export const pourquoiVide = (r) => VIDE[r.raison] || VIDE.cours;
// Petit gain à droite d'une ligne.
export const petit = (r, p) => (p?.inconnue ? "" : r.raison === "interets" || (p?.nature?.startsWith("garanti") && r.g === 0) ? `<small class="nul">stable</small>` : r.g === 0 ? `<small class="nul">inchangé</small>` : r.g === null ? `<small class="nul">${r.raison === "mise" ? "prix d’achat ?" : r.raison === "date" ? "date ?" : "pas de cours"}</small>` : `<small class="${sens(r.g)}">${[E.reglages.discret && r.p !== null ? "" : eur(r.g, { signe: true, rond: Math.abs(r.g) >= 100000 }), r.p === null ? "" : pc(r.p)].filter(Boolean).join(" · ")}</small>`);

// Une période sans rien à montrer est grisée ; on peut la toucher pour lire pourquoi.
export const barrePeriodes = (c, vues = []) => `<div class="periodes" role="radiogroup" aria-label="Période">${PERIODES.map(([v, t, , long]) => `<button type="button" role="radio" class="${vues.includes(v) ? "" : "vide"}" aria-checked="${v === c}" aria-label="${long}${vues.includes(v) ? "" : ", pas encore de données"}" data-a="pat-periode" data-v="${v}">${t}</button>`).join("")}</div>`;
export const periodesVues = (L) => PERIODES.map((p) => p[0]).filter((c) => periode(L, c).g !== null);
agir({ "pat-periode": (d) => { vibrer(6); maj(() => { E.reglages.periode = d.v; }); } });

// Un prix de plus de deux mois se dit, partout où on le voit.
export const joursDepuis = (d) => (d ? Math.max(0, Math.round((+jourLocal(auj()) - +jourLocal(d)) / 864e5)) : null);
export const mouvant = (p) => p.valeur > 0 && (p.parts || p.nature === "variable") && !vendue(p);
export const vieuxPrix = (p) => mouvant(p) && p.prixJour && joursDepuis(p.prixJour) > 60;
export const prixDu = (d) => { const x = jourLocal(d), m = x.toLocaleDateString("fr-FR", { month: "long", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) }); return `prix ${/^[aeiouyéh]/i.test(m) ? "d’" : "de "}${m}`; };
export const familleCrypto = (p) => ({ bitcoin: "bitcoin", ethereum: "ethereum", stablecoin: "stables" })[p.c.id] || "autres";
export const CRYPTOS = { bitcoin: ["Bitcoin", 8], ethereum: ["Ethereum", 1], autres: ["Autres cryptos", 5], stables: ["Cryptos stables", 3] };
// Où est rangée une ligne, en quelques mots.
export const rangement = (a, c = classeDe(a)) => [a.enveloppe && a.enveloppe !== "livret" && envNom(a.enveloppe) !== a.nom ? envNom(a.enveloppe) : c.nom !== a.nom ? c.nom : "", a.plateforme].filter(Boolean).join(" · ");
export const combien = (q) => (E.reglages.discret ? "•••" : (q ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: 8 }));
export const prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === (qui || E.personnes[0].id))?.nom) || "";
export const vendue = (p) => p.parts && !p.quantite && p.ops.length > 0;
export const ligneActif = (p, c, { sous = true } = {}) => {
  const r = periode([p], c), vieux = vieuxPrix(p) ? `<em>${prixDu(p.prixJour)}</em>` : "", t = [sous ? rangement(p.a, p.c) : p.parts ? `${combien(p.quantite)}${p.prix === null ? "" : ` × ${prixUnite(p.prix)}`}` : p.c.nom !== p.nom ? p.c.nom : "", V.qui === "tous" ? prenom(p.a.qui) : ""].filter(Boolean).join(" · ");
  return `<button class="actif" data-k="${h(p.id)}"${data({ a: "actif", v: p.id })}>${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b>${t || vieux ? `<small>${vieux}${vieux && t ? " · " : ""}${h(t)}</small>` : ""}</span><span class="a-v"><b${p.inconnue ? ' class="note"' : ""}>${vendue(p) ? "Vendu" : p.inconnue ? "prix à noter" : eur(p.valeur, { rond: p.valeur >= 1000000 })}</b>${vendue(p) ? (p.total === null ? "" : `<small class="${sens(p.total)}">${eur(p.total, { signe: true })}</small>`) : (p.nature === "variable" || p.latent !== null) && !(p.nature === "usage" && r.g === null) ? petit(r, p) : ""}</span></button>`;
};
export const ligneDette = (l) => `<button class="actif" data-k="${h(l.a.id)}"${data({ a: "actif", v: l.a.id })}>${pastille(l.c.icone, G[l.c.groupe].serie, 40)}<span><b>${h(l.a.nom)}</b><small>${h([l.a.mensualite ? `${eur(l.a.mensualite)} par mois` : l.c.nom !== l.a.nom ? l.c.nom : "", l.a.plateforme, V.qui === "tous" ? prenom(l.a.qui) : ""].filter(Boolean).join(" · "))}</small></span><span class="a-v"><b>${eur(-l.valeur, { rond: l.valeur >= 1000000 })}</b></span></button>`;
// Descendre jusqu'à un bloc de la page. Sert aussi à la recherche : « où est l'argent », « bouclier ».
export function allerBloc(v) { const x = document.querySelector(`.page-patrimoine [data-bloc="${CSS.escape(v)}"]`); if (!x) return false; x.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return true; }
