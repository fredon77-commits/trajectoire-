// Mes règles de rangement : proposées quand une ligne importée change de poste, puis modifiables et supprimables une par une.
import { E, M, maj, photo, parcours } from "../etat.js";
import { regles, aProposer, autresLignes, apprendre, changer, oublier, deplacer } from "../calculs/regles.js";
import { accorderLies } from "../calculs/rembourser.js";
import { plat } from "../calculs/classement.js";
import { importPermis } from "./importer.js";
import { h, ico, eur, agir, aller, bouton, pastille, feuille, ouvrir, fermer, dire, vibrer, rendre, inter, pluriel, confirmer } from "../ui.js";

const V = { q: "", cle: null, prop: null, tout: false };
const GENRE = { charge: ["receipt", 1, "Charge fixe"], revenu: ["banknote", 3, "Revenu"], remboursement: ["undo-2", 5, "Remboursement"], retrait: ["banknote", 4, "Retrait"], "virement-interne": ["arrow-left-right", 5, "Entre mes comptes"], epargne: ["arrow-left-right", 5, "Entre mes comptes"], "a-ignorer": ["eye-off", 6, "Pas compté"], depense: ["tag", 2, "Dépense"] };
const mot = (r) => { if (r.genre === "epargne" && r.nom && parcours() !== "budget") return r.nom; const t = r.genre === "epargne" && parcours() !== "budget" ? "Épargne" : GENRE[r.genre][2]; return r.nom && r.nom !== r.titre ? (r.genre === "depense" ? r.nom : `${t} · ${r.nom}`) : t; };

export function mesRegles() {
  const L = regles(E), q = plat(V.q), X = q ? L.filter((r) => plat(`${r.titre} ${r.nom || ""}`).includes(q)) : L, vues = V.tout ? X : X.slice(0, 60);
  if (!L.length) return `<section class="page-regles"><h1>Mes règles</h1><div class="etat-vide">${pastille("tag", 2, 72)}<h2>Aucune règle pour l’instant</h2><p class="doux">Après un import, change la catégorie d’une ligne. Je te proposerai de la ranger toujours comme ça.</p>${bouton("Importer mes documents", "importer", { icone: "file-up" })}${importPermis() ? "" : `<p class="aide">L’import fait partie de l’abonnement.</p>`}</div></section>`;
  return `<section class="page-regles"><h1>Mes règles</h1><p class="doux">${pluriel(L.length, "commerçant")} rangé${L.length > 1 ? "s" : ""} comme tu l’as dit, à chaque import.</p>
  ${L.length > 8 ? `<label class="recherche">${ico("search", 20)}<input type="search" placeholder="Chercher un commerçant" aria-label="Chercher un commerçant" value="${h(V.q)}" data-i="regle-q"></label>` : ""}
  ${X.length ? `<div class="carte liste sv-regles">${vues.map((r) => `<div class="ligne-info" data-k="${h(r.cle)}">${pastille(r.genre === "depense" && r.icone ? r.icone : GENRE[r.genre][0], GENRE[r.genre][1], 40)}<button class="l-op" data-a="regle" data-v="${h(r.cle)}"><span>${h(r.titre)}<small>${h(mot(r))}</small></span></button><button class="rond sobre" data-a="regle-suppr" data-v="${h(r.cle)}" aria-label="Supprimer la règle ${h(r.titre)}">${ico("x", 18)}</button></div>`).join("")}</div>${vues.length < X.length ? bouton(`Voir les ${X.length} règles`, "regle-tout", { cl: "creux" }) : ""}` : `<p class="vide-texte">Rien à ce nom.</p>`}
  <p class="aide">${ico("info", 16)} Une règle s’applique aux prochains imports. Ce qui est déjà rangé ne bouge pas.</p><button class="lien rouge" data-a="regle-vider">Tout oublier</button></section>`;
}

// Où ranger ce commerçant : les postes et les lignes du mois affiché, puis les cas à part.
function ou(r) {
  const m = M(), P = [], sel = (g, n) => r.genre === g && (n === undefined || plat(r.nom || "") === plat(n)), puce = (t, c, on, i) => { P.push(c); return `<button class="puce ${on ? "on" : ""}" data-a="regle-ou" data-v="${P.length - 1}" aria-pressed="${on}">${i ? ico(i, 16) : ""}${h(t)}</button>`; };
  const bloc = (t, L) => (L.length ? `<div><p class="et">${t}</p><div class="puces">${L.join("")}</div></div>` : ""), postes = m?.depenses || [], absent = r.genre === "depense" && r.nom && !postes.some((d) => plat(d.nom) === plat(r.nom)) ? [{ nom: r.nom, icone: r.icone || "tag" }] : [];
  const html = `${bloc("Une dépense", [...absent, ...postes].map((d) => puce(d.nom, { genre: "depense", nom: d.nom, icone: d.icone }, sel("depense", d.nom), d.icone || "tag")))}${bloc("Une charge fixe", [...new Set([r.titre, ...(r.genre === "charge" && r.nom ? [r.nom] : [])])].map((n) => puce(n, { genre: "charge", nom: n }, sel("charge", n) || (r.genre === "charge" && !r.nom && n === r.titre), "receipt")))}${bloc("Une rentrée d’argent", (m?.revenus || []).slice(0, 8).map((x) => puce(x.nom, { genre: "revenu", nom: x.nom }, sel("revenu", x.nom), "banknote")))}${parcours() === "budget" ? "" : bloc("De l’argent placé", [puce("Investissement", { genre: "epargne", nom: "Investissement" }, sel("epargne", "Investissement"), "trending-up"), puce("DCA", { genre: "epargne", nom: "DCA" }, sel("epargne", "DCA"), "refresh-cw"), puce("Mis de côté", { genre: "epargne" }, r.genre === "epargne" && !r.nom, "piggy-bank")])}${bloc("Autre chose", [puce("Entre mes comptes", { genre: "virement-interne" }, sel("virement-interne") || (r.genre === "epargne" && parcours() === "budget"), "arrow-left-right"), puce("Ne pas compter", { genre: "a-ignorer" }, sel("a-ignorer"), "eye-off")])}`;
  V.choix = P; return html;
}
const feuilleRegle = () => { const r = regles(E).find((x) => x.cle === V.cle); return r ? feuille(h(r.titre), `<p class="doux">Range toujours « ${h(r.titre)} » dans :</p>${ou(r)}`, { pied: bouton("Supprimer cette règle", "regle-suppr", { cl: "creux rouge", icone: "trash-2", d: { v: r.cle } }) }) : feuille("Règle supprimée", ""); };

/** Après avoir changé le poste d'une ligne importée. Vrai si une question s'ouvre. */
export function proposerRegle(op, poste) {
  const c = op?.sig ? aProposer(E, op, poste) : null; if (!c) return false;
  V.prop = { c, poste: { id: poste.id, nom: poste.nom, icone: poste.icone }, mois: E.courant, sauf: op.id, autres: true }; setTimeout(() => ouvrir("regle-prop", feuilleProp, { petite: true }), 320); return true;
}
const autres = () => { const { c, poste, mois, sauf } = V.prop; return E.mois[mois] ? autresLignes(E.mois[mois], c.cle, poste.id, sauf) : []; };
function feuilleProp() {
  const { c, poste } = V.prop, A = autres();
  return feuille("Ranger toujours comme ça ?", `<div class="sv-vers"><b>${h(c.nom)}</b>${ico("arrow-right", 20)}<span>${ico(poste.icone || "tag", 18)}${h(poste.nom)}</span></div><p class="doux">Au prochain import, je le range là tout seul.</p>${A.length ? inter("regle-autres", V.prop.autres, `Ranger aussi ${A.length > 1 ? `les ${A.length} autres lignes` : "l’autre ligne"} du mois`, { aide: eur(A.reduce((t, x) => t + x.o.montant, 0)) }) : ""}`, { sous: "Dépense modifiée", pied: bouton("Oui, toujours", "regle-oui", { icone: "check" }) + bouton("Juste cette fois", "fermer", { cl: "creux" }) });
}

agir({
  regles: () => { Object.assign(V, { q: "", tout: false }); aller("mes-regles"); }, "regle-q": (d, el) => { V.q = el.value; rendre(); }, "regle-tout": () => { V.tout = true; rendre(); },
  regle: (d) => { V.cle = d.v; ouvrir("regle", feuilleRegle); },
  "regle-ou": (d) => { const x = V.choix?.[+d.v]; if (!x) return; const r = photo(); vibrer(); maj(() => changer(E, V.cle, x)); fermer("regle"); dire("Règle changée", { annuler: r }); },
  "regle-suppr": (d) => { const r = photo(); vibrer(8); fermer("regle"); maj(() => oublier(E, d.v)); dire("Règle supprimée", { annuler: r }); },
  "regle-vider": () => confirmer({ titre: "Oublier toutes mes règles ?", texte: "Au prochain import, je rangerai avec mes propres repères. Ce qui est déjà rangé ne bouge pas.", oui: "Tout oublier" }, () => { const r = photo(); maj(() => { for (const x of regles(E)) oublier(E, x.cle); }); dire("Règles oubliées", { annuler: r }); }),
  "regle-autres": () => { V.prop.autres = !V.prop.autres; vibrer(8); rendre(); },
  "regle-oui": () => { const { c, poste, mois } = V.prop, A = V.prop.autres ? autres().map((x) => x.o.id) : [], r = photo(); vibrer(); maj(() => { apprendre(E, c, { genre: "depense", nom: poste.nom, icone: poste.icone }); if (A.length) { deplacer(E.mois[mois], poste.id, A); A.forEach((x) => accorderLies(E, mois, x)); } }); fermer("regle-prop"); dire("C’est retenu", { annuler: r }); },
});
