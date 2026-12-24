// Mes frais : par an, puis sur 10 et 20 ans, et ce que ça change si on les baisse. Aucun tarif deviné, aucune banque à quitter.
import { E, maj, photo, auj } from "../etat.js";
import { fraisDe, perte, avenirNet, noterContrat, noterSupport, reglerFrais, fraisNotes, tauxValable } from "../calculs/frais.js";
import { h, ico, eur, pct, agir, bouton, pastille, feuille, ouvrir, dire, vibrer, pluriel, barre, faire, rendre, nombre, lire, montant, mention, dateCourte } from "../ui.js";
import { G, lignes, prenom } from "./periodes.js";
import { envNom } from "./plan.js";
import { ENVELOPPES } from "../contenu/classes.js";

const NOMS = { ...Object.fromEntries(ENVELOPPES.map((x) => [x.id, x.nom])), retraite: "Retraite et épargne salariale", immobilier: "Immobilier", autre: "Autres placements" };
const V = { ouvert: null, r: null, c: null, tout: {} }, P = () => lignes("tout", "tous"), tous = () => fraisDe(E, P(), NOMS);
const virgule = (x) => (x === null || x === undefined ? "" : String(+x.toFixed(4)).replace(".", ","));
const titreContrat = (c) => [c.nom, c.plateforme].filter(Boolean).join(" · ");

/** La carte de la page Patrimoine. */
export function carteFrais() {
  const r = tous(); if (!r.contrats.length) return "";
  return `<button class="carte vers-pf" data-k="mes-frais" data-a="mes-frais">${pastille("receipt", 2, 44)}<span><b>Mes frais</b><small>${r.parAn ? `${r.manque ? "Au moins " : ""}${eur(r.parAn, { rond: true })} par an${r.manque ? `, ${pluriel(r.manque, "frais", "frais")} à compléter` : ""}` : "Combien te coûtent tes placements ?"}</small></span>${ico("chevron-right", 20)}</button>`;
}

const champPct = (a, v, x, { manque, nom, ph = "0" }) => `<span class="euro petit sv-pct ${manque ? "manque" : ""}"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="7" aria-label="${h(nom)}, en pourcentage par an" placeholder="${manque ? "?" : ph}" value="${virgule(x)}" data-c="${a}" data-v="${h(v)}"><b>%</b></span>`;
function contrat(c, max) {
  const on = V.ouvert === c.cle, L = c.lignes, vues = L.filter((l) => l.interne || l.pct !== null), autres = L.filter((l) => !vues.includes(l)), pf = c.pf, texte = pf && c.origine === "publie" ? pf.frais.gestion || pf.frais.garde : "", etage = c.demande || c.pct !== null || c.fixe || c.enveloppe !== "scpi";
  const rangs = [...vues, ...(V.tout[c.cle] ? autres : [])];
  return `<div class="carte sv-contrat ${on ? "on" : ""}" data-k="${h(c.cle)}"><button class="sv-tete" data-a="fr-voir" data-v="${h(c.cle)}" aria-expanded="${on}">${pastille(G[L[0].classe.groupe].icone, G[L[0].classe.groupe].serie, 40)}<span class="sv-nom"><b>${h(titreContrat(c))}</b><small>${[prenom(c.qui) && h(prenom(c.qui)), eur(c.valeur, { rond: true })].filter(Boolean).join(" · ")}</small></span><span class="sv-m"><b>${c.su ? eur(c.parAn, { rond: c.parAn >= 100000 }) : c.manque ? "?" : "–"}</b><small>${c.su ? "par an" : c.manque ? "à remplir" : "facultatif"}</small></span></button>
  ${c.su ? barre((c.parAn / max) * 100, { nom: `${eur(c.parAn)} par an` }) : ""}${c.manque ? `<p class="sv-manque">${ico("pencil", 16)} ${c.su ? `Encore ${c.manque} à compléter` : `${c.manque} à compléter`}</p>` : ""}
  ${on ? `<div class="sv-corps">${etage ? `<div class="sv-champ"><span><b>Frais du contrat</b><small>${c.origine === "toi" ? "noté par toi" : c.origine === "publie" ? (c.taux.length > 1 ? `de ${pct(c.taux[0], { d: 2 })} à ${pct(c.taux.at(-1), { d: 2 })} selon le support` : "tarif publié") : c.demande ? "à compléter" : "facultatif"}</small></span>${champPct("fr-contrat", c.cle, c.pct ?? (c.origine === "publie" && c.taux.length === 1 ? c.taux[0] : null), { manque: c.manqueEnv, ph: c.origine === "publie" ? "…" : "0", nom: `Frais du contrat ${titreContrat(c)}` })}</div>
  ${texte ? `<p class="source">${h(pf.nom)} : ${h(texte)}.${/jusqu’à|au plus/.test(texte) ? " Je compte le maximum." : ""}${c.minimum ? ` Le minimum de ${eur(c.minimum)} par an s’applique.` : ""} <a href="${h(pf.source)}" target="_blank" rel="noopener">Voir la grille</a>, vue le ${dateCourte(pf.verifie).replace(/\.$/, "")}.</p>` : ""}
  ${c.propose ? `<div class="act-q"><small>C’est « ${h(c.propose.nom)} » ? ${h(c.propose.frais.gestion || c.propose.frais.garde || "Ses frais par an ne sont pas publiés ici.")}</small>${bouton("Oui, c’est mon contrat", "fr-de", { cl: "creux", d: { v: c.cle, o: c.propose.id } })}</div>` : ""}
  ${c.origine === "toi" && pf ? `<button class="lien" data-a="fr-publie" data-v="${h(c.cle)}">Reprendre le tarif publié</button>` : ""}
  <div class="sv-champ"><span><b>Frais fixes par an</b><small>facultatif, comme des droits de garde</small></span>${montant("fr-saisie", c.fixeDit, { d: { c: "fr-fixe", v: c.cle, pos: 1 }, nom: "Frais fixes par an" })}</div>` : ""}
  ${rangs.map((l) => `<div class="sv-champ" data-k="${h(l.id)}"><span><b>${h(l.nom)}</b><small>${l.pct !== null ? `${eur(Math.round((l.valeur * l.pct) / 100))} par an` : l.interne ? "frais propres au support, à compléter" : "facultatif"}</small></span>${champPct("fr-support", l.id, l.pct, { manque: l.interne && l.pct === null, nom: `Frais de ${l.nom}` })}</div>`).join("")}
  ${autres.length && !V.tout[c.cle] ? `<button class="lien" data-a="fr-autres" data-v="${h(c.cle)}">${autres.length > 1 ? `Voir les ${autres.length} autres lignes` : "Voir l’autre ligne"}</button>` : ""}
  <button class="lien" data-a="fr-ou">Où trouver ces chiffres ?</button></div>` : ""}</div>`;
}

const curseur = (k, nom, v, max, pas, note) => `<div class="curseur" data-k="fr-${k}"><div><span>${nom}<small class="sv-note">${note}</small></span><b class="sv-val">${pct(v, { d: 2 })}</b></div><input type="range" min="0" max="${max}" step="${pas}" value="${v}" style="--p:${(v / max) * 100}%" aria-label="${nom}" aria-valuetext="${pct(v, { d: 2 })}" data-i="fr-curseur" data-c="fr-regler" data-v="${k}"></div>`;
const rondi = (c) => eur(Math.round(c / 100) * 100, { rond: true });

export function mesFrais() {
  const r = tous(), notes = fraisNotes(P(), `${+auj().slice(0, 4) - 1}${auj().slice(4)}`);
  if (!r.contrats.length) return `<section class="page-frais"><h1>Mes frais</h1><div class="etat-vide">${pastille("receipt", 2, 72)}<h2>Rien à mesurer pour l’instant</h2><p class="doux">Ajoute une assurance vie, un PEA ou un autre placement. Je te dirai ce qu’il te coûte chaque année.</p>${bouton("Ajouter un placement", "actif-ajouter", { icone: "plus" })}</div></section>`;
  if (V.ouvert === null) V.ouvert = r.contrats.find((c) => c.manque)?.cle ?? "";
  const rend = V.r ?? r.rendement, max = Math.max(1, Math.min(5, Math.ceil(r.taux || 1))), cible = Math.min(max, V.c ?? r.cible ?? Math.round((r.taux / 2) * 20) / 20), C = r.contrats, d10 = perte(C, 10, rend), d20 = perte(C, 20, rend), net = avenirNet(C, 20, rend), mieux = avenirNet(C, 20, rend, cible), gain = mieux - net, gros = Math.max(...C.map((c) => c.parAn), 1);
  const notesA = notes ? `<p class="aide">${ico("info", 16)} Tu as aussi noté ${eur(notes)} de frais ponctuels sur les douze derniers mois. Ils ne sont pas dans ce total.</p>` : "";
  return `<section class="page-frais"><h1>Mes frais</h1>
  <div class="carte-net"><small>${r.manque && r.parAn ? "Au moins, chaque année" : "Chaque année"}</small>${r.taux === null || (!r.parAn && r.manque) ? `<b class="gros">À compléter</b><p>Remplis un premier frais plus bas : le total se calcule tout seul.</p>` : `<b class="tres-gros" data-n="${r.parAn}" data-de="0"${r.parAn >= 100000 ? " data-rond" : ""}></b><p>Soit ${pct(r.taux, { d: 2 })} de ${eur(r.base, { rond: true })}${r.base < r.valeur ? ", la partie que je connais" : ""}.</p><div class="trio"><div><small>En 10 ans</small><b>${rondi(d10)}</b></div><div><small>En 20 ans</small><b>${rondi(d20)}</b></div></div><p>Avec ce que cet argent aurait rapporté, à ${pct(rend, { d: 2 })} par an.</p>`}</div>
  ${r.demandes ? `<div class="carte sv-revue"><b>${r.manque ? "Je complète mes frais" : "Tout est complété"}</b>${barre(((r.demandes - r.manque) / r.demandes) * 100, { cl: "vert", nom: `${r.demandes - r.manque} sur ${r.demandes}` })}<small>${r.demandes - r.manque} sur ${r.demandes}. Un frais que tu ne connais pas reste vide, je ne l’invente pas.</small></div>` : ""}
  ${r.taux ? `<div class="carte curseurs">${curseur("rendement", "Rendement par an", rend, 12, 0.5, "avant frais, une hypothèse")}${curseur("cible", "Et si je payais", cible, max, 0.05, `par an, contre ${pct(r.taux, { d: 2 })} aujourd’hui`)}
  <div class="sv-deux" role="img" aria-label="Dans 20 ans : ${rondi(net)} avec tes frais, ${rondi(mieux)} avec ${pct(cible, { d: 2 })}"><div><small>Dans 20 ans, avec tes frais</small><b>${rondi(net)}</b>${barre((net / Math.max(mieux, 1)) * 100)}</div><div><small>Dans 20 ans, à ${pct(cible, { d: 2 })}</small><b>${rondi(mieux)}</b>${barre(100, { cl: "vert" })}</div></div>
  <p class="sv-dit">${gain >= 100 ? `Il te resterait environ <b>${rondi(gain)}</b> de plus.` : "À ce niveau, rien ne change : tes frais sont déjà plus bas."}</p><p class="aide">${ico("info", 16)} Même rendement chaque année, sans nouveau versement ni impôt. C’est un ordre de grandeur, pas une promesse.</p></div>` : ""}
  <div class="titre-bloc"><h2>Contrat par contrat</h2><span>${eur(r.valeur, { rond: true })}</span></div>${C.map((c) => contrat(c, gros)).join("")}
  ${notesA}<p class="aide">${ico("info", 16)} Tes livrets et comptes ne sont pas dans cette liste. Changer de contrat peut aussi coûter : impôt, pénalité, avantages perdus. Regarde avant de décider.</p>${mention()}</section>`;
}

const ouFeuille = () => feuille("Où trouver mes frais ?", `<div class="fiche-l">${ico("file-text", 22)}<p><b>Frais du contrat.</b> Sur ton relevé annuel ou dans la grille des tarifs, à la ligne « frais de gestion » ou « droits de garde ».</p></div><div class="fiche-l">${ico("chart-pie", 22)}<p><b>Frais du support.</b> Dans le document d’informations clés de ton fonds ou de ton ETF. Ils sont donnés en % par an.</p></div><div class="fiche-l">${ico("mail", 22)}<p><b>Introuvable ?</b> Demande-les par message à ta banque ou à ton assureur.</p></div><p class="aide">${ico("info", 16)} Les frais d’achat et d’entrée se paient une seule fois. Ils ne vont pas ici.</p>`);

const faux = (el, avant, t) => { el.value = avant; dire(t, { ton: "non" }); };
const noter = (d, el, avant, f) => {
  const v = nombre(el.value.replace("%", "")); if (v !== null && !tauxValable(v)) return faux(el, virgule(avant), v > 20 ? "Au-delà de 20 % par an, vérifie ce chiffre." : "Écris par exemple 0,60.");
  if (v === avant || (v === null && avant === null)) return; const r = photo(); vibrer(8); maj(() => f(v)); dire(v === null ? "Frais effacé" : "Frais noté", { annuler: r });
};
const contratDe = (cle) => tous().contrats.find((c) => c.cle === cle);
agir({
  "mes-frais": () => { Object.assign(V, { ouvert: null, r: null, c: null, tout: {} }); faire("aller", { v: "mes-frais" }); },
  "fr-voir": (d) => { V.ouvert = V.ouvert === d.v ? "" : d.v; vibrer(8); rendre(); },
  "fr-autres": (d) => { V.tout[d.v] = true; rendre(); },
  "fr-ou": () => ouvrir("fr-ou", ouFeuille, { petite: true }),
  "fr-contrat": (d, el) => { const c = contratDe(d.v); if (c) noter(d, el, c.pct ?? (c.origine === "publie" && c.taux.length === 1 ? c.taux[0] : null), (v) => noterContrat(E, d.v, "pct", v)); },
  "fr-support": (d, el) => { const l = tous().contrats.flatMap((c) => c.lignes).find((x) => x.id === d.v); if (l) noter(d, el, l.pct, (v) => noterSupport(E, d.v, v)); },
  "fr-fixe": (d, el) => { const c = contratDe(d.v), v = lire(el.value); if (!c || Number.isNaN(v)) return; const n = v ? Math.abs(v) : null; if (n === c.fixeDit) return; if (n > 1e11) return; const r = photo(); maj(() => noterContrat(E, d.v, "fixe", n)); dire(n ? "Frais noté" : "Frais effacé", { annuler: r }); },
  "fr-de": (d) => { const r = photo(); vibrer(); maj(() => noterContrat(E, d.v, "de", d.o)); dire("Tarif publié repris", { annuler: r }); },
  "fr-publie": (d) => { const r = photo(); vibrer(); maj(() => noterContrat(E, d.v, "pct", null)); dire("Tarif publié repris", { annuler: r }); },
  "fr-curseur": (d, el) => { V[d.v === "cible" ? "c" : "r"] = +el.value; rendre(); },
  "fr-regler": (d, el) => { const v = +el.value; V[d.v === "cible" ? "c" : "r"] = null; maj(() => reglerFrais(E, d.v, v)); },
});
