// « Mon bilan » : tout ce qu'on a, où on en est et les trois choses à faire, sur un seul écran. Aucun chiffre n'est calculé ici : ils viennent du mois et du patrimoine.
import { E, maj, auj, avoir, histoire, bilanDe, optionsDe, compteNom, moisNom, moisReel, parcours } from "../etat.js";
import { aVirer, depense, estPassee, finDite, finDuMois, jourReel, joursRestants, leJour, pagesDe, parJour, PEU_DE_JOURS, somme } from "../calculs/budget.js";
import { comptesDuJour } from "../calculs/possede.js";
import { porteChiffres } from "./mes-chiffres.js"; import { aRevoir, carteBoussole, porteEcart } from "./tard.js";
import { constats } from "../calculs/constats.js"; import { totalDepuis } from "../calculs/performance.js";
import { etatPoste } from "../calculs/alertes.js";
import { candidates, trois } from "../calculs/priorites.js"; import { interetsANoter } from "../calculs/rapporte.js"; import { finDAn } from "../calculs/mouvements.js";
import { idees, ouvertes } from "../pepite/idees.js";
import { pepite } from "../pepite.js";
import { h, ico, eur, agir, faire, aller, barre, pluriel, vibrer } from "../ui.js";
import { cols } from "../grand.js";
import { pret, etatMois, budgetsDe, prudenceDe } from "./mois.js";
import { estOk } from "./etapes.js";
import { aRanger } from "./mieux-ranger.js";
import { depots } from "./importer.js";
import { enLettres, lignes, quandPeriode, vieuxPrix } from "./periodes.js";
import { gainDesPlacements } from "./patrimoine-vues.js"; import { ligneNet } from "./fiscalite.js";
import { agesBilan, cadranSeul } from "./fraicheur.js"; import { quandVirer } from "./comptes-mois.js"; import { reperer, hausses } from "../calculs/abonnements.js";

const riche = () => parcours() === "patrimoine", maj1 = (s) => s[0].toUpperCase() + s.slice(1);
/** Le mois dont parle le bilan : celui d'aujourd'hui, sinon le dernier connu. Jamais celui qu'on feuillette. */
export const leMois = () => { const r = moisReel(), K = Object.keys(E.mois).sort(); return E.mois[r] || E.mois[K.filter((k) => k < r).at(-1)] || E.mois[K[0]] || null; };

// --- les chiffres -----------------------------------------------------------------------------------------------
const TON = { vert: "circle-check", neutre: "chart-line", orange: "circle-alert", rouge: "triangle-alert" };
const mot = (ton, t) => `<p class="bl-mot ${ton}">${ico(TON[ton], 18)}<span>${t}</span></p>`;
// f : la fraîcheur du montant, en petit cadran à côté du nom.
const case1 = ([k, nom, v, d, plus = "", f = null]) => `<button data-k="${k}" ${d}><span>${nom}${f ? cadranSeul(f) : ""}</span><b class="${v < 0 ? "bl-moins" : ""}">${plus && v > 0 ? plus : ""}${eur(v)}</b></button>`;
const grille = (L) => `<div class="bl-l">${L.map(case1).join("")}</div>`;
const versMois = 'data-a="bl-mois"', versEtape = (e) => `data-a="bl-etape" data-v="${e}"`;

/** Le mois en cours en quatre montants qui s'additionnent : sur mes comptes (ce qui est déjà mis de côté n'y est plus), ce qui rentre, ce qui doit partir. La somme fait toujours la fin de mois affichée. */
function partsDuMois(m, b) {
  const rentre = somme(m.revenus.filter((r) => !estPassee(r)), (r) => r.montant), charges = somme(m.charges.filter((c) => !estPassee(c)), (c) => c.montant), cote = b.gelReste, comptes = b.finApres - rentre + charges + b.resteBudgets + cote;
  return { comptes, rentre, charges, depenses: b.resteBudgets, cote };
}
function teteMois(m) {
  const b = bilanDe(m), e = etatMois(m, b), P = partsDuMois(m, b), nom = moisNom(m.cle), v = e.fin, jamais = e.fini && !e.sur ? somme(m.revenus.filter((r) => !estPassee(r)), (r) => r.montant) : 0;
  const attend = e.fini && m.cle < moisReel() && !E.mois[moisReel()], ton = attend ? "neutre" : e.ciel === "orage" ? "rouge" : e.ciel === "nuage" ? "orange" : "vert", dit = e.fini ? (attend ? `${maj1(moisNom(moisReel()))} attend ton solde` : jamais ? `${eur(jamais)} pas encore confirmés : c’est arrivé ?` : e.sur ? "Ce mois est terminé" : "Ce mois est terminé, c’est une estimation") : v < 0 ? "Dans le rouge à la fin du mois" : ton === "vert" ? "Dans le vert" : e.mots;
  return `<div class="bl-tete"><small>Fin ${nom}, il t${finDite(v, e.fini, e.sur)}</small><b class="tres-gros" data-k="grand" data-n="${Math.abs(v)}"></b>${mot(ton, dit)}</div>
  ${e.fini ? "" : grille([["bl-comptes", "Sur mes comptes", P.comptes, versMois, "", agesBilan().comptes], ...(P.rentre ? [["bl-rentre", "Encore à recevoir", P.rentre, versEtape("revenus"), "+"]] : []), ["bl-charges", "Charges à payer", 0 - P.charges, versEtape("charges")], ["bl-dep", b.depense ? "Dépenses à venir" : "Dépenses prévues", 0 - P.depenses, versEtape("depenses")], ...(P.cote ? [["bl-cote", "Montant gelé", -P.cote, versMois]] : [])])}`;
}
// Pas encore généré : on dit où en est la préparation, et le bouton y ramène.
function teteAFaire(m) {
  const L = pagesDe(parcours()), n = m ? L.filter((e) => estOk(e, m)).length : 0, C = comptesDuJour(E, auj()), vieux = C.map((c) => c.cle).sort()[0];
  // Tout vient d'un même mois, le dernier rempli : la même phrase et le même chiffre que « Mon mois ». Les charges sans les salaires feraient peur pour rien.
  const p = vieux && vieux < auj().slice(0, 7) && C.every((c) => c.cle === vieux) && E.mois[vieux]?.genere ? E.mois[vieux] : null, e = p && etatMois(p, bilanDe(p)), etapes = `Mon mois : ${n} ${n > 1 ? "étapes faites" : "étape faite"} sur ${L.length}`;
  if (e) return `<div class="bl-tete"><small>Fin ${moisNom(vieux)}, il t${finDite(e.fin, e.fini, e.sur)}</small><b class="tres-gros" data-k="grand" data-n="${Math.abs(e.fin)}"></b>${mot("neutre", etapes)}</div>`;
  return `<div class="bl-tete"><small>${!C.length ? "Mon bilan" : vieux < auj().slice(0, 7) ? `Mes comptes, d’après ${moisNom(vieux)}` : "Sur mes comptes aujourd’hui"}</small><b class="tres-gros" data-k="grand" ${C.length ? `data-n="${somme(C, (c) => c.solde)}">` : `>${n ? "Il se prépare" : "Il commence ici"}`}</b>${mot("neutre", etapes)}</div>`;
}
/** Tout ce qu'on possède, en parts qui s'additionnent : comptes courants, épargne et placements, biens, moins les dettes. */
function partsDuPatrimoine(s) {
  const courant = (l) => !!s.duMois[l.a.id] || l.a.classe === "compte-courant", B = s.lignes.filter((l) => !l.c.dette);
  return { comptes: somme(s.comptes, (c) => c.solde) + somme(B.filter(courant), (l) => l.valeur), places: somme(B.filter((l) => !courant(l) && l.c.financier), (l) => l.valeur), biens: somme(B.filter((l) => !courant(l) && !l.c.financier), (l) => l.valeur), dettes: s.dette };
}
function tetePatrimoine(s) {
  const P = partsDuPatrimoine(s), A = agesBilan(s), sous = [...s.comptes, ...Object.values(s.duMois)].filter((c) => c.solde <= -100).length, G = gainDesPlacements(s), versPat = 'data-a="aller" data-v="patrimoine" data-racine="1"';
  const dit = s.net < 0 ? ["rouge", "Tes dettes dépassent tes biens"] : sous ? ["orange", sous > 1 ? `${sous} comptes à découvert` : "Un compte à découvert"] : G?.g ? [G.g > 0 ? "vert" : "neutre", `${G.titre} depuis l’achat : ${G.dit}`] : ["vert", s.dette ? "Tes biens dépassent tes dettes" : "Sans crédit ni dette"];
  // Ce que le total a fait en un mois : la question qu'on se pose en ouvrant cette page. Ce n'est pas un gain, on le dit.
  const t = totalDepuis(histoire(s), s, "1m"), evo = t?.g ? mot("neutre", `${eur(t.g, { signe: true, rond: Math.abs(t.g) >= 10000 })} ${t.complet ? quandPeriode("1m") : `depuis le ${enLettres(t.depuis)}`}, ajouts et dépenses compris`) : "";
  return `<div class="bl-tete"><small>Ce que je possède vraiment</small><b class="tres-gros" data-k="grand" data-n="${s.net}" data-rond></b>${mot(...dit)}${evo}</div>
  ${grille([["bl-comptes", "Comptes courants", P.comptes, versMois, "", A.comptes], ["bl-places", "Épargne et placements", P.places, versPat, "", A.places], ...(P.biens ? [["bl-biens", "Immobilier et biens", P.biens, versPat, "", A.biens]] : []), ...(P.dettes ? [["bl-dettes", "Crédits et dettes", -P.dettes, versPat, "", A.dettes]] : [])])}${ligneNet(s)}`;
}

// --- les deux cartes du mois ------------------------------------------------------------------------------------
const tuile = (k, d, nom, v, ton, dit, plus = "") => `<button class="carte bl-tuile" data-k="${k}" ${d}><small>${nom}</small><b class="${ton === "rouge" ? "moins" : ""}">${v}</b>${plus}<span class="bl-dit ${ton}">${dit}</span></button>`;
// Sous le matelas gardé : l'argent gelé, ou ce qu'on peut mettre de côté sans se retrouver à court avant la paye. Le même montant que sur « Mon mois ».
const coteDit = (m, b) => { if (m.cle !== moisReel()) return "Gardé jusqu’à la fin du mois"; if (b.gelReste) return `Gardé, et ${eur(b.gelReste)} gelés en plus`; const Q = prudenceDe(m, b), v = Q ? Q.v : b.aMettre; return v > 0 ? `Gardé, et ${eur(v)} à mettre de côté` : "Gardé jusqu’à la fin du mois"; };
function tuiles(m, ok) {
  if (!m || !ok) return riche() || !m ? `<button class="carte bl-tuile large" data-k="bl-prep" ${versMois}><small>Mon mois</small><b>À préparer</b><span class="bl-dit">Tes étapes faites, ta fin de mois s’affiche ici</span></button>` : "";
  const b = bilanDe(m), e = etatMois(m, b), x = b.depense, prevu = budgetsDe(m), j = joursRestants(m.cle), T = e.T, serre = !!T?.serre, tenir = serre ? T.jours : j, court = !e.fini && (tenir <= PEU_DE_JOURS || (serre && !T.revenu)), jour = court ? Math.floor(Math.max(0, serre ? T.reste : Math.min(b.resteBudgets, b.sansDepenser ?? b.resteBudgets)) / 100) * 100 : Math.floor((serre ? T.parJour : parJour(b, m.cle)) / 100) * 100, trop = m.depenses.filter((d) => etatPoste(d).niveau === "trop").length;
  const fin = tuile("bl-fin", versMois, `Fin ${moisNom(m.cle)}`, eur(e.fin), e.fin < 0 ? "rouge" : e.ciel === "soleil" ? "vert" : "orange", e.fini ? "Mois terminé" : b.finApres < 0 ? "Dans le rouge" : e.ciel === "soleil" ? "Dans le vert" : e.mots);
  const dep = tuile("bl-depenses", 'data-a="bl-prevu"', m.cle < moisReel() ? `Dépensé en ${moisNom(m.cle)}` : "Dépensé ce mois", eur(x), trop ? "orange" : "vert", `${prevu ? `sur ${eur(prevu)} prévus` : "Rien n’était prévu"}${trop ? `, ${trop > 1 ? `${trop} catégories débordent` : "une catégorie déborde"}` : ""}`, barre(prevu ? Math.min(100, (x / prevu) * 100) : 0, { cl: trop ? "orange" : "" }));
  const reste = tuile("bl-jour", versMois, court || j <= 1 ? "Disponible" : "Par jour", e.fini ? "–" : eur(jour, { rond: true }), jour ? "vert" : "orange", e.fini ? "Mois terminé" : jour ? (serre && T.revenu ? `jusqu’au ${leJour(T.au).slice(3)}, avant « ${h(T.revenu.nom)} »` : serre ? "en attendant tes revenus" : `pour tes dépenses, ${j > 1 ? (court ? `d’ici le ${+finDuMois(m.cle).slice(8)}` : `encore ${j} jours`) : "aujourd’hui"}`) : serre ? (T.revenu ? `Plus de marge avant ${leJour(T.au)}` : "Plus de marge avant tes revenus") : !b.resteBudgets && b.finApres >= 0 ? (b.budgets ? "Tes budgets du mois sont utilisés" : "Aucune dépense prévue") : b.finApres < 0 ? `Il manque déjà ${eur(-b.finApres, { rond: true })}` : "Plus de marge ce mois-ci");
  const matelas = () => { const plein = b.finApres >= b.matelas; return tuile("bl-matelas", versEtape("matelas"), "Mon matelas", eur(b.matelas), plein ? "vert" : "orange", plein ? coteDit(m, b) : b.finApres < 0 ? "Entamé en entier" : `Il en restera ${eur(b.finApres)}`); };
  return riche() ? fin + dep : dep + (parcours() === "epargne" && b.matelas ? matelas() : reste);
}

// --- les trois choses à faire --------------------------------------------------------------------------------------
// Un avis sur ses placements (« Beaucoup de crypto ») n'est pas une chose à faire : il reste dans l'onglet Patrimoine, sous « À remarquer ».
const A_FAIRE = new Set(["compte-double", "dettes-cheres"]);
const joursDepuis = (d) => Math.round((Date.parse(auj()) - Date.parse(d)) / 864e5);
export function aFaire(jour = new Date()) {
  const m = leMois(); if (!m || !E.parcours) return [];
  const ok = pret(m) && m.cle === moisReel(), L = ouvertes(idees({ ...E, parcours: parcours(), courant: m.cle }, jour, { depots: depots().permis ? depots() : null }), E.vus.pepite), n = jour.getDate();
  const vieux = ok ? m.comptes.filter((c) => c.soldeLe && c.soldeLe < auj()).map((c) => ({ c, j: joursDepuis(c.soldeLe) })).filter((x) => x.j >= 7).sort((a, b) => b.j - a.j) : [];
  const vrai = (c) => jourReel(m.cle, c.jour), part = ok ? m.charges.filter((c) => !estPassee(c) && c.montant > 0 && c.jour && vrai(c) >= n && vrai(c) <= n + 3).sort((a, b) => vrai(a) - vrai(b) || b.montant - a.montant)[0] : null, compte = part && (m.comptes.find((c) => c.id === part.compte) || m.comptes[0]);
  const limite = ok ? m.depenses.map((d) => ({ d, ...etatPoste(d) })).filter((x) => x.niveau === "seuil" && depense(x.d) > 0).sort((a, b) => a.reste - b.reste)[0] : null;
  const B = riche() && E.actifs.length ? lignes("biens", "tous") : [], mal = B.length ? constats(E, { jour: auj(), eur }).find((c) => A_FAIRE.has(c.regle)) : null;
  const V = ok && m.comptes.length > 1 ? aVirer(m, { options: optionsDe(m), b: bilanDe(m) }).liste[0] : null, qui = (c) => compteNom(c, m);
  return trois(candidates({ eur, virement: V ? { montant: V.montant, de: qui(V.de), vers: qui(V.vers), tard: !!V.tard, quand: quandVirer(m, V), regle: !!E.virements } : null, idees: L, soldes: vieux.length ? { jours: vieux[0].j, noms: vieux.map((x) => x.c.nom) } : null, charge: part ? { nom: part.nom, dans: vrai(part) - n, montant: part.montant, compte: compte?.nom || "ton compte" } : null, poste: limite ? { id: limite.d.id, nom: limite.d.nom, reste: limite.reste } : null, ranger: ok ? aRanger(m) : 0, sansPrix: B.filter((p) => p.inconnue).length, vieux: B.filter(vieuxPrix).length, interets: { an: finDAn(auj()), L: interetsANoter(B, auj()).map((p) => p.a) }, constat: mal, hausse: ok ? hausses(reperer(E))[0] || null : null, revoir: ok ? aRevoir() : null }));
}
function liste(L) {
  if (!L.length) return `<div class="carte bl-rien">${pepite({ t: 56, humeur: "fete" })}<div><b>Rien à faire aujourd’hui</b><p>Tout est en ordre. Reviens quand tu veux.</p></div></div>`;
  return `<ol class="bl-faire">${L.map((x, i) => `<li><button class="carte bl-${x.ton}" data-k="bf-${h(x.id)}" data-a="bl-faire" data-v="${h(x.id)}"><i class="bl-n">${i + 1}</i><span><b>${h(x.titre)}</b><small>${h(x.texte)}</small></span>${ico("chevron-right", 20)}</button></li>`).join("")}</ol>`;
}

export function bilanPage() {
  const m = leMois(), ok = !!m && pret(m), s = riche() ? avoir() : null, plein = !!s && (E.actifs.length > 0 || s.comptes.length > 0), L = aFaire(), T = tuiles(m, ok);
  return `<section class="page-bilan"><h1 class="lecteur">Mon bilan</h1><div class="bande">${plein ? tetePatrimoine(s) : ok ? teteMois(m) : teteAFaire(m)}</div>
  ${cols(T ? `<div class="bl-tuiles">${T}</div>` : "", `<div class="titre-bloc bl-titre"><h2>${L.length > 2 ? "3 choses à faire" : L.length ? pluriel(L.length, "chose à faire", "choses à faire") : "À faire"}</h2>${L.length ? `<span>${L[0].ton === "alerte" ? "La plus pressée d’abord" : "Quand tu veux"}</span>` : ""}</div>${liste(L)}<div class="bl-portes">${m?.genere ? porteEcart(m) : ""}${porteChiffres()}${m ? carteBoussole() : ""}</div>`)}</section>`;
}

// Le bilan parle du mois en cours : avant d'ouvrir quoi que ce soit, on s'y replace.
const replacer = () => { const m = leMois(); if (m && E.courant !== m.cle) maj(() => { E.courant = m.cle; }); };
agir({
  bilan: () => aller("bilan", {}, { racine: true }),
  "bl-prevu": (d, el) => { replacer(); faire("prevu-reel", {}, el); },
  "bl-ecart": (d, el) => { replacer(); faire("ecart-fin", {}, el); },
  "bl-mois": () => { replacer(); aller("mois", {}, { racine: true }); },
  "bl-etape": (d) => { replacer(); const m = leMois(); if (!m || !pret(m)) return aller("mois", {}, { racine: true }); faire("etape", { v: d.v }); },
  "bl-faire": (d, el) => { const x = aFaire().find((y) => y.id === d.v); if (!x) return; vibrer(); replacer(); faire(x.action[0], x.action[1], el); },
});
