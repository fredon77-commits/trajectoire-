import { E, maj, photo, noterPatrimoine } from "../etat.js";
import { nommerPf, nomPf, renommerPortefeuille, supprimerPortefeuille, clePortefeuille } from "../calculs/mouvements.js";
import { h, ico, agir, bouton, aller, retour, rendre, vibrer, nav, texte, dire, ouvrir, fermer, feuille, champ, pastille, pluriel, confirmer } from "../ui.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { sens } from "./graphes.js";
import { envPossibles } from "./actif.js";
import { porteRecaler } from "./courtier.js"; import { ligneContrat } from "./completer.js"; import { cartePfNet } from "./fiscalite.js";
import "./avec-ia.js"; import { carteHisto } from "./tard.js"; import { carteDate, fPf } from "./fraicheur.js";
import { blocChiffres, lire, listeTriee } from "./chiffres.js";
import { G, lignes, periode, portefeuilles, cle, quand, quandTout, gain, gainsAuChoix, courbeGain, horsGain, pourquoiVide, barrePeriodes, periodesVues, pasEncore, ligneActif, prenom, vieuxPrix } from "./periodes.js";

const tous = () => portefeuilles(lignes("biens", "tous"));
const trouver = (v) => tous().find((x) => x.cle === v);
// Un portefeuille : une enveloppe, chez quelqu'un, pour une personne.
export function portefeuille() {
  const x = trouver(nav.p.v); if (!x) return `<section class="page-actif"><div class="etat-vide">${ico("folder-open", 40)}<h1>Ce portefeuille est vide</h1><p class="doux">Il n’a plus aucune ligne.</p></div>${bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 } })}</section>`;
  const k = cle(x.positions), r = periode(x.positions, k), a = k === "achat" ? null : periode(x.positions, "achat"), g = G[x.positions[0].groupe], P = lignes("tout", "tous"), T = P.reduce((t, p) => t + p.valeur, 0), financier = x.positions.every((p) => P.some((y) => y.id === p.id)), sans = x.positions.filter((p) => p.inconnue).length, X = blocChiffres(x.positions, { total: financier && T ? { v: T, nom: "des placements", dit: "tous tes placements" } : null, pf: false, periodes: false });
  const courbe = courbeGain(x.positions, r, k, { cle: `pf-${x.cle}`, haut: 160 }), hors = horsGain(x.positions, r, k);
  return `<section class="page-actif"><div class="ac-tete">${pastille("folder", g.serie, 52)}<div><h1>${h(x.nom)}</h1><small>${h([x.ou, prenom(x.qui), pluriel(x.positions.length, "ligne")].filter(Boolean).join(", "))}</small>${carteDate(fPf(x.positions), "portefeuille", x.cle)}</div></div>
  <div class="carte ac-valeur" data-suivi><div class="ac-total"><small>${x.positions.some(vieuxPrix) ? "Valeur, aux derniers prix connus" : "Valeur aujourd’hui"}</small><b class="tres-gros" data-n="${x.valeur}"></b><p class="ac-per">${r.g === null ? `<span>${pourquoiVide(r)}</span>` : `<b class="${sens(r.g)}">${gain(r)}</b> <span>${quandTout(r, k, x.positions)}${r.manquent?.length ? `, sur ${Math.max(1, Math.min(99, Math.round(r.part * 100)))} % du portefeuille` : ""}</span>`}</p>${sans ? `<p class="ac-per petit fc-verif">${pluriel(sans, "ligne sans prix, pas comptée", "lignes sans prix, pas comptées")}</p>` : ""}${a && a.g !== null ? `<p class="ac-per petit"><span>Depuis l’achat :</span> <b class="${sens(a.g)}">${gain(a)}</b></p>` : ""}</div><div class="s-lu" data-k="s-lu" data-libre="lu" aria-hidden="true"></div>
  <div class="ac-courbe">${courbe ? pasEncore(periodesVues(x.positions), "de valeur", `Voici ${quand(r, k)}.`, x.positions) : ""}${courbe || `<div class="ac-vide"><p>${ico("chart-line", 18)}<span>La courbe commence au deuxième montant noté.</span></p></div>`}${barrePeriodes(k, periodesVues(x.positions))}${courbe && hors ? `<p class="ac-source">${hors}</p>` : ""}</div></div>
  ${carteHisto(`pf:${x.cle}`)}${cartePfNet(x)}<div class="duo">${bouton("Ajouter ici", "rech-pf", { icone: "plus", d: { v: x.cle } })}${porteRecaler(x.cle) || bouton("Actualiser", "actualiser", { cl: "creux", icone: "refresh-cw" })}</div><button class="lien" data-a="importer" data-v="portefeuille">Importer le fichier de ce compte</button>${ligneContrat({ portefeuille: x.cle })}
  ${X.haut}<div class="p-bloc" data-bloc="lignes"><div class="titre-bloc"><h2>Dedans</h2></div>${gainsAuChoix(x.positions)}${listeTriee(`pf-${x.cle}`, lire(x.positions), { rang: (y, o) => ligneActif(y.p, "achat", { sous: false, ...o }), court: true })}</div>${X.suite}
  <div class="duo">${bouton("Modifier", "pf-modifier", { cl: "creux", icone: "pencil", d: { v: x.cle } })}${bouton("Tout supprimer", "pf-suppr", { cl: "creux rouge", icone: "trash-2", d: { v: x.cle } })}</div></section>`;
}
const F = {};
const fiche = () => {
  const x = trouver(F.v), env = x ? ENVELOPPES.filter((e) => x.positions.every((p) => envPossibles(p.c).includes(e.id))) : [];
  return feuille("Modifier le portefeuille", `${champ("Son nom, comme tu veux", texte("pf-titre", F.titre, { ph: "Mon PEA, le nom du contrat…", max: 40 }))}${champ("Banque ou plateforme", texte("pf-nom", F.plateforme, { ph: "Chez qui ?", max: 40 }), "Le nouveau nom s’applique à toutes ses lignes.")}
  ${env.length > 1 ? `<div class="champ"><span class="et">Quel type ?</span><div class="puces">${env.map((e) => `<button class="puce ${F.enveloppe === e.id ? "on" : ""}" data-a="pf-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>` : ""}
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${F.qui === p.id ? "on" : ""}" data-a="pf-qui" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}<p class="aide">${ico("info", 16)} Pour déplacer une seule ligne, reste appuyé dessus et glisse-la ailleurs.</p>`, { pied: bouton("Enregistrer", "pf-ok") });
};
agir({
  portefeuille: (d) => aller("portefeuille", { v: d.v }),
  "pf-modifier": (d) => { const x = trouver(d.v); Object.assign(F, { v: x.cle, titre: nomPf(E, x.cle), plateforme: x.plateforme || "", enveloppe: x.positions[0].a.enveloppe || x.enveloppe, avant: x.positions[0].a.enveloppe || x.enveloppe, qui: x.qui }); ouvrir("pf", fiche, { sur: () => ({ portefeuille: F.v }) }); },
  "pf-titre": (d, el) => { F.titre = el.value; }, "pf-nom": (d, el) => { F.plateforme = el.value; }, "pf-env": (d) => { F.enveloppe = d.v; rendre(); }, "pf-qui": (d) => { F.qui = d.v; rendre(); },
  "pf-ok": () => {
    const x = trouver(F.v), un = x.positions[0].id, r = photo(); maj(() => { renommerPortefeuille(E, F.v, { ...(F.enveloppe !== F.avant ? { enveloppe: F.enveloppe } : {}), plateforme: F.plateforme.trim(), qui: E.personnes.length > 1 ? F.qui : undefined }); const y = E.actifs.find((z) => z.id === un); if (y) nommerPf(E, clePortefeuille(y, E.personnes[0]?.id), F.titre); noterPatrimoine(); });
    const a = E.actifs.find((y) => y.id === un); if (a) nav.p = { ...nav.p, v: clePortefeuille(a, E.personnes[0]?.id) }; vibrer(); fermer("pf"); dire("C’est enregistré", { annuler: r });
  },
  "pf-suppr": (d) => { const x = trouver(d.v); confirmer({ titre: `Supprimer ${x.nom} ?`, texte: `${x.positions.length > 1 ? `Ses ${x.positions.length} lignes disparaissent` : "Sa ligne disparaît"} de ton patrimoine : ${x.positions.slice(0, 4).map((p) => p.nom).join(", ")}${x.positions.length > 4 ? "…" : ""}.`, oui: "Tout supprimer" }, () => { const r = photo(); maj(() => { supprimerPortefeuille(E, x.cle); noterPatrimoine(); }); retour() || aller("patrimoine", {}, { racine: true }); dire(`C’est supprimé : ${x.nom}`, { annuler: r }); }); },
});
