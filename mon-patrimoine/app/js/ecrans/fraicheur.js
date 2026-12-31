// La pastille de fraîcheur : un petit cadran qui se vide avec le temps, et la date à côté. Vert : à jour. Orange : à revoir bientôt. Rouge : à revoir.
// Dans une liste elle ouvre la ligne du dessous (datee), dans une fiche elle se touche (carteDate), et dans le bandeau elle résume tout le site.
import { E, M, maj, photo, auj, parcours, moisNom } from "../etat.js";
import { comptesDuJour } from "../calculs/possede.js";
import { aParts, classeDe } from "../calculs/mouvements.js";
import { fraicheurActif, fraicheurCompte, fraicheurCharge, fraicheurPosition, reunir, toutFraicheur } from "../calculs/fraicheur.js";
import { lignes } from "./periodes.js";
import { h, ico, eur, agir, bouton, dire, faire, fermer, feuille, jourLocal, ouvrir, pluriel, rendre, vibrer } from "../ui.js";

const MOT = { frais: "à jour", tiede: "à revoir bientôt", vieux: "à revoir", sans: "sans date" };
const cadran = (f, cl = "") => `<i class="fra ${cl}" data-f="${f.etat}" style="--fp:${f.etat === "sans" ? 0 : Math.max(0.06, f.reste).toFixed(2)}" aria-hidden="true"></i>`;
/** « auj. », « hier », « 26 déc. », « nov. 2025 ». */
export const quandF = (f) => { if (!f.date) return "sans date"; if (f.jours < 2) return f.jours ? "hier" : "auj."; const d = jourLocal(f.date); return d.toLocaleDateString("fr-FR", f.jours > 300 ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" }); };
const enClair = (f) => { if (!f.date) return "Je ne sais pas de quand il date."; const d = jourLocal(f.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er "), n = f.jours; if (f.depuis) return `Même montant depuis ${jourLocal(f.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}.`; return `${n < 1 ? "Vu aujourd’hui" : n === 1 ? "Vu hier" : `Vu le ${d}, il y a ${n < 45 ? `${n} jours` : n < 700 ? `${Math.round(n / 30.4)} mois` : `${Math.round(n / 365)} ans`}`}.`; };
/** Le cadran seul, là où la place manque : le lecteur d'écran a le mot. */
export const cadranSeul = (f) => (f ? `${cadran(f)}<span class="lecteur"> ${MOT[f.etat]}</span>` : "");
/** Le début d'une petite ligne sous un nom : le cadran et la date. suite : ce qui vient après, déjà protégé. */
export const datee = (f, suite = "") => (f ? `<span class="fra-d" data-f="${f.etat}">${cadran(f)}<span class="lecteur">${MOT[f.etat]}, </span>${quandF(f)}</span>${suite ? `, ${suite}` : ""}` : suite);
/** Dans une fiche : la même chose, à toucher. */
export const carteDate = (f, genre, id) => (f ? `<button class="fra-b" data-k="fra-b" data-a="fra-voir" data-o="${genre}" data-v="${h(id)}" data-f="${f.etat}">${cadran(f, "fort")}<span><b>${f.etat === "frais" ? "À jour" : f.etat === "sans" ? "Sans date" : f.etat === "tiede" ? "À revoir bientôt" : "À revoir"}</b> ${f.date ? quandF(f).replace("auj.", "vu aujourd’hui") : ""}${f.aRevoir && f.n > 1 ? `, ${pluriel(f.aRevoir, "ligne")} à revoir` : ""}</span>${ico("chevron-right", 16)}</button>` : "");

// --- un montant, un portefeuille, une charge --------------------------------------------------------------------
export const fPos = (p) => fraicheurPosition(p, auj());
export const fPf = (L) => reunir(L.map((p) => ({ v: p.valeur, f: fPos(p) })));
export const fDette = (a) => fraicheurActif(a, { jour: auj() });
export const fLignes = (L) => reunir(L.map((l) => ({ v: l.valeur, f: fDette(l.a) })));
export const fCompte = (c) => { const m = E.mois[c.cle || M()?.cle]; return fraicheurCompte(m?.comptes.find((x) => x.id === c.id) || c, auj(), m?.genere); };
export const fCharge = (l, x, m = M()) => (x.unefois || !(x.montant > 0) ? null : fraicheurCharge(E.mois, l, x, m.cle, auj()));

/** Les quatre cases du Bilan, sans recompter les lignes. s : ce que rend avoir(). */
export function agesBilan(s = null) {
  const C = s ? s.comptes : comptesDuJour(E, auj()), c = C.map((x) => ({ v: x.solde, f: fCompte(x) })); if (!s) return { comptes: reunir(c) };
  const L = lignes("biens", "tous").filter((p) => p.c.id !== "compte-courant" && !s.duMois[p.id] && p.valeur), de = (X) => reunir(X.map((p) => ({ v: p.valeur, f: fPos(p) })));
  return { comptes: reunir(c), places: de(L.filter((p) => p.c.financier)), biens: de(L.filter((p) => !p.c.financier)), dettes: fLignes(s.dettes) };
}

const charges = () => { const m = M(); return !m ? [] : m.charges.map((x) => ({ x, f: fCharge("charges", x, m) })).filter((y) => y.f).map(({ x, f }) => ({ id: x.id, nom: x.nom, montant: x.montant, f })); };
/** Tout le site, d'un coup. null : encore rien à dater. */
export function fTout() {
  const pat = parcours() === "patrimoine", C = comptesDuJour(E, auj()).map((c) => ({ ...c, f: fCompte(c) })), P = pat ? lignes("biens", "tous").filter((p) => p.c.id !== "compte-courant") : [], t = toutFraicheur({ positions: P, dettes: pat ? E.actifs.filter((a) => classeDe(a).dette && a.valeur > 0) : [], comptes: C, charges: charges() }, auj());
  return t.n ? t : null;
}
/** Pour le bandeau du haut : juste le cadran. */
export const fHaut = () => { const t = fTout(); return t ? { cadran: cadran(t, "fort"), dit: `${t.bons} ${t.bons > 1 ? "montants" : "montant"} à jour sur ${t.n}` } : null; };

// --- la feuille -----------------------------------------------------------------------------------------------
const S = { tout: false, un: null }, GESTE = { actif: "actif-prix", compte: "soldes", charge: "fra-charge" };
const rang = (x) => `<div class="fra-r" data-k="fra-${x.genre}-${h(x.id)}"><button class="fra-l" data-a="${GESTE[x.genre]}" data-v="${h(x.id)}">${cadran(x.f, "fort")}<span><b>${h(x.nom || "Sans nom")}</b><small>${x.f.date ? quandF(x.f) : "jamais daté"}${x.genre === "charge" ? ", charge fixe" : x.genre === "compte" ? ", compte" : ""}</small></span><b>${eur(x.v, { rond: Math.abs(x.v) >= 1000000 })}</b></button>${x.f.etat === "frais" || x.genre === "compte" ? "" : `<button class="rond sobre" data-a="fra-bon" data-o="${x.genre}" data-v="${h(x.id)}" aria-label="${h(x.nom)} : c’est toujours juste">${ico("check", 20)}</button>`}</div>`;
function page() {
  const t = fTout(); if (!t) return feuille("Tes montants sont à jour ?", `<p class="doux">Rien à dater pour l’instant. Note un premier montant, sa date s’affichera à côté.</p>`);
  const R = t.L.filter((x) => x.f.etat !== "frais"), B = t.L.filter((x) => x.f.etat === "frais").sort((a, b) => a.f.jours - b.f.jours || Math.abs(b.v) - Math.abs(a.v)), vus = S.tout ? R : R.slice(0, 8), ch = R.filter((x) => x.genre === "charge").length, pat = t.L.some((x) => x.genre === "actif");
  return feuille("Tes montants sont à jour ?", `<div class="fra-tete" data-f="${t.etat}">${cadran({ etat: t.etat, reste: t.bons / t.n }, "fort grand")}<p><b class="tres-gros">${t.bons} sur ${t.n}</b><span>${R.length ? `à jour, ${R.length} à revoir` : "tout est à jour"}</span></p></div>
  <p class="fra-cle" aria-hidden="true">${[["frais", 0.9, "à jour"], ["tiede", 0.45, "bientôt"], ["vieux", 0.08, "à revoir"]].map(([etat, reste, mot]) => `<span>${cadran({ etat, reste })} ${mot}</span>`).join("")}</p>
  ${R.length ? `<div class="titre-bloc"><h2>À revoir</h2><span>le plus vieux d’abord</span></div><div class="liste">${vus.map(rang).join("")}</div>${R.length > vus.length ? `<button class="lien" data-a="fra-tout">Voir les ${R.length - vus.length} autres</button>` : ""}<p class="aide">${ico("info", 16)} <span>Touche une ligne pour changer son montant, ou ${ico("check", 16)} s’il est toujours juste.${pat ? " Une crypto se revoit en quelques jours, un logement deux fois par an." : ""}</span></p>${ch > 2 ? bouton(`Mes ${ch} charges sont toujours justes`, "fra-charges", { cl: "creux", icone: "check-check" }) : ""}` : ""}
  ${B.length ? `<details class="carte det" data-k="fra-ok"><summary><span>${B.length > 1 ? `Les ${B.length} à jour` : "Celui à jour"}</span></summary><div class="liste">${B.map(rang).join("")}</div></details>` : ""}`, { pied: R.some((x) => x.genre === "actif") ? bouton("Actualiser mes montants", "actualiser", { icone: "refresh-cw" }) : R.some((x) => x.genre === "compte") ? bouton("Mettre à jour mes soldes", "soldes", { icone: "refresh-cw" }) : "" });
}
// Une seule ligne : d'où vient la date, et deux gestes.
function un() {
  const { genre, id } = S.un || {}, t = fTout(), x = genre === "portefeuille" ? null : t?.L.find((y) => y.genre === genre && y.id === id); if (genre === "portefeuille") { const L = lignes("biens", "tous").filter((p) => p.portefeuille === id).map((p) => ({ genre: "actif", id: p.id, nom: p.nom, v: p.valeur, f: fPos(p) })).sort((a, b) => (b.f.jours ?? 1e6) - (a.f.jours ?? 1e6)); return feuille("Ses lignes sont à jour ?", `<div class="liste">${L.map(rang).join("")}</div>`, { pied: bouton("Actualiser mes montants", "actualiser", { icone: "refresh-cw" }) }); }
  if (!x) return feuille("De quand il date", `<p class="doux">Ce montant n’est plus là.</p>`);
  return feuille("De quand il date", `<div class="fra-tete" data-f="${x.f.etat}">${cadran(x.f, "fort grand")}<p><b>${h(x.nom)}</b><span>${enClair(x.f)}</span></p></div><p class="doux">${x.f.etat === "frais" ? "Tu peux compter dessus." : "Regarde le vrai montant, puis change-le ici ou dis-moi qu’il n’a pas bougé."}</p>`, { pied: bouton(genre === "actif" && aParts(E.actifs.find((a) => a.id === id) || {}) ? "Changer son prix" : "Changer son montant", GESTE[genre], { d: { v: id }, icone: "pencil", cl: x.f.etat === "frais" ? "creux" : "" }) + (genre === "compte" || x.f.etat === "frais" ? "" : bouton("C’est toujours juste", "fra-bon", { d: { v: id, o: genre }, icone: "check", cl: "creux" })) });
}
const confirmer = (cles) => { const m = M(); for (const k of Object.keys(E.mois).filter((z) => z >= m.cle)) for (const c of E.mois[k].charges) if (cles.has(c.id)) c.vuLe = auj(); };

agir({
  fraicheur: () => { S.tout = false; ouvrir("fraicheur", page); },
  "fra-tout": () => { S.tout = true; vibrer(6); rendre(); },
  "fra-voir": (d) => { S.un = { genre: d.o, id: d.v }; ouvrir("fraicheur-un", un, { petite: d.o !== "portefeuille" }); },
  "fra-charge": (d) => { faire("ligne-ouvrir", { l: "charges", v: d.v }); },
  "fra-bon": (d) => {
    const r = photo(), a = d.o === "actif" && E.actifs.find((x) => x.id === d.v), c = d.o === "charge" && M()?.charges.find((x) => x.id === d.v); if (!a && !c) return;
    maj(() => { if (a) a.bon = auj(); else confirmer(new Set([c.id])); }); vibrer(8); fermer("fraicheur-un"); rendre(); dire(`« ${(a || c).nom} » est à jour`, { annuler: r });
  },
  "fra-charges": () => { const r = photo(), L = charges().filter((x) => x.f.etat !== "frais"); if (!L.length) return; maj(() => confirmer(new Set(L.map((x) => x.id)))); vibrer(12); rendre(); dire(`${pluriel(L.length, "charge confirmée", "charges confirmées")} en ${moisNom(M().cle)}`, { annuler: r }); },
});
