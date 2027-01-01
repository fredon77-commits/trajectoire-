// La baguette magique : elle remplit le site avec l'IA de la personne, un mois, le patrimoine, le DCA, ou tout d'un coup. Les deux voies (tout de suite, ou le message à copier) vivent dans ecrans/avec-ia.js.
// Ici : la section et le mois choisis, la réponse à relire ligne par ligne avant de valider, et le retour à la version précédente. Vérifier ce qui est déjà noté, c'est le scan (ecrans/scan.js).
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine, bilanDe, moisNom, deMois, moisReel } from "../etat.js";
import { manques } from "../calculs/demande-ia.js";
import { SECTIONS } from "../calculs/sections-ia.js";
import { dcaDedans } from "../calculs/table-ia.js";
import { lireReponse, estReponse, proposer, appliquerMois, appliquerRetraits, peser, finAvec, retenir } from "../calculs/reponse-ia.js";
import { rythmeDit, tour } from "../calculs/rythme.js";
import { decaler, leJour, moisModele, moisSuivant, prevuVu } from "../calculs/budget.js";
import { ausculterMois, oublier } from "../calculs/baguette.js"; import { memeNom } from "../calculs/en-vrac.js"; import { ditUnis, unirSurs } from "./meme-paiement.js"; import { nu, reconnaitre } from "../pepite/mots.js";
import * as Catalogue from "../services/catalogue.js";
import { garder, versions, revenirA, apresRetour } from "../services/versions.js";
import { poserDocs, apercuLignes, viderLignes, lignesLues } from "./importer-lignes.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, nav, dire, faire, fermer, vibrer, pluie, pluriel, inter, segments, confirmer } from "../ui.js";
import { parle } from "../pepite.js"; import { sansIA } from "../sans-ia.js"; import { lienSansIA } from "./bascule.js";
import { validerRemplies, sorties, toutVert } from "./etapes.js";
import { oublierCopie, recevoirRangs, viser, voies } from "./avec-ia.js";

// « J'ai payé 60 € de courses », et l'IA répond un budget de 60 € au lieu de 450 : un budget divisé par deux ou plus attend toujours un oui.
const fondu = (x, k) => { const f = x.faire, d = f?.liste === "depenses" && f.ligne && E.mois[k]?.depenses.find((y) => y.id === f.ligne), n = f?.champs?.budget ?? f?.champs?.montant; return !!d && Number.isFinite(n) && n * 2 <= (d.budget || 0); };
const B = {}, remettre = (ou = "mois") => { for (const k in B) delete B[k]; Object.assign(B, { ou, etape: "remplir", voir: new Set(), P: null, pris: new Set(), choix: new Map(), retirer: new Set() }); }; remettre();
const patrimoine = () => parcours() === "patrimoine", note = (i, t) => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`;
export const catalogue = (isin) => (["pret", "partiel"].includes(Catalogue.etat()) ? Catalogue.chercher(isin, { max: 1 }).find((x) => x.ref?.code === isin && x.classe) || null : null);
const grand = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// --- quel mois remplir ? ------------------------------------------------------------------------------------------------
// Le mois d'avant, celui en cours, celui d'après. Le premier de la liste est celui qu'elle choisit : le mois qui se prépare ; en fin de mois, le suivant ; sinon, celui en cours. Tout premier mois : pas encore de choix.
function cibles() {
  const m = M(), reel = moisReel(); if (!m) return []; if (!Object.values(E.mois).some((x) => x.genere)) return [m.cle];
  const ici = m.cle < reel ? reel : m.cle, apres = decaler(ici, 1), choisi = !m.genere ? m.cle : ici === reel && E.mois[ici]?.genere && +auj().slice(8) > 20 ? apres : ici;
  return [...new Set([choisi, decaler(reel, -1), reel, decaler(reel, 1), m.cle])];
}
const cible = () => { const L = cibles(); return L.includes(B.cible) ? B.cible : L[0]; };
// Le mois visé, ou celui qu'il serait une fois ouvert : il n'est créé qu'à la validation.
export function moisVise() {
  const k = cible(); if (!k || E.mois[k]) return E.mois[k]; const de = moisModele(Object.keys(E.mois), k), marque = `${k} ${de} ${E.mois[de].charges.length} ${E.mois[de].revenus.length} ${E.mois[de].depenses.length} ${E.mois[de].comptes.length}`;
  if (B.neuf?.marque !== marque) B.neuf = { marque, m: neufPour(k, de) }; return B.neuf.m;
}
// Un mois passé, ouvert après coup : tout y est déjà passé.
function neufPour(k, de) { const n = { ...moisSuivant(E.mois[de], k), reprise: de }; return k < moisReel() ? { ...n, apres: true, charges: n.charges.map((x) => ({ ...x, etat: "passe" })), revenus: n.revenus.map((x) => ({ ...x, etat: "passe" })) } : n; }
const lance = () => !!E.mois[cible()]?.genere, fin = (X) => bilanDe(X.mois[cible()]).finApres, debut = (k) => k > moisReel() || (+auj().slice(8) <= 8 && !E.mois[k]?.partiel);
const choixMois = () => { const L = cibles(), k = cible(); return L.length < 2 ? "" : `<div class="bag-mois"><b>Quel mois remplir ?</b>${segments("bag-mois", [...L].sort().map((x) => [x, grand(moisNom(x))]), k, { nom: "Quel mois remplir" })}<small>${lance() ? `${grand(moisNom(k))} est déjà lancé : je te montre ce que chaque ligne change avant de valider.` : k < moisReel() ? `${grand(moisNom(k))} est passé : dis ce qui s’est vraiment passé.` : `Tout entre dans ${moisNom(k)}. Je ne touche pas aux autres mois.`}</small></div>`; };

/** Le bouton, en haut, à gauche de la loupe. Il ne bouge pas et ne cache rien : c'est la même taille, avec de l'or et un éclat. */
export function boutonBaguette(page) {
  if (!M() || page === "simuler" || sansIA()) return ""; const v = !patrimoine() ? "mois" : ({ dca: "dca", frais: "frais", rangement: "rangement", bilan: "tout", plus: "tout", mois: "mois", etape: "mois" })[page] || "patrimoine";
  return `<button class="rond nu h-bag" data-k="baguette" data-a="baguette" data-v="${v}" aria-label="Baguette magique : tout remplir avec mon IA">${ico("wand-sparkles", 22)}<i class="h-mot" aria-hidden="true">Baguette</i></button>`;
}
/** Le mois à remplir en premier : celui qui se prépare, le suivant en fin de mois, ou celui en cours à compléter. */
export const moisAFaire = () => cibles()[0];
/** Le mois que l'on s'apprête à créer peut être rempli par elle, d'un coup. */
export const viseIA = (cle) => !sansIA() && cibles().includes(cle);

export function baguette() {
  if (!M()) return `<section class="page-baguette"><h1>Baguette magique</h1>${parle("Commence ton mois, et je pourrai tout relire.")}${bouton("Commencer", "aller", { d: { v: "mois", racine: 1 } })}</section>`; if (B.etape === "remplir" && nav.p.v && !B.section) B.section = nav.p.v;
  return `<section class="page-baguette" data-k="bag-${B.etape}">${{ remplir, reponse }[B.etape]()}</section>`;
}

// --- remplir avec son IA ------------------------------------------------------------------------------------------------
const NOMS = { solde: "le solde", montant: "le montant", jour: "le jour", reste: "ce qu’il reste à payer", mensualite: "la mensualité", taux: "le taux", etablissement: "la banque ou la plateforme", quantite: "la quantité", valeur: "ce qu’il vaut", prix_achat: "ce que tu as payé", compte: "le compte", isin: "le code ISIN" };
const ICONES = { mois: "calendar-days", patrimoine: "gem", rangement: "list-tree", dca: "repeat", frais: "badge-percent", tout: "wand-sparkles" }, sections = () => (patrimoine() ? ["tout", "mois", "patrimoine", "rangement", "dca", "frais"] : ["mois"]), section = () => (sections().includes(B.section) ? B.section : "mois");
const tuiles = () => (sections().length < 2 ? "" : `<div class="bag-tuiles" role="group" aria-label="Que veux-tu mettre à jour ?">${sections().map((x) => `<button class="${section() === x ? "on" : ""}" aria-pressed="${section() === x}" data-a="bag-section" data-v="${x}">${ico(ICONES[x], 22)}<b>${SECTIONS[x].nom}</b></button>`).join("")}</div>`);
const DITS = { mois: "Je remplis tout le mois : tes comptes, tes revenus, tes charges et tes dépenses.", patrimoine: "Je mets à jour tes placements, tes biens et tes crédits, un par un.", rangement: "Je retrouve le type et le portefeuille de chaque ligne de ton patrimoine.", dca: "Je remplis chaque portefeuille, avec tous ses supports et ce que tu y verses.", frais: "Je retrouve ce que te coûtent tes contrats et tes supports.", tout: "Ton mois, ton patrimoine et ton DCA, avec un seul message." };
function remplir() {
  const x = section(), Z = SECTIONS[x].zones || []; viser(x); const m = moisVise(), Q = manques(E, m, parcours(), auj()).filter((y) => Z.includes(y.zone)), n = Q.reduce((t, y) => t + y.quoi.length, 0);
  return `<h1>Baguette magique</h1>${parle(`${DITS[x]} Ce qui est déjà noté reste, sans doublon, et tu vérifies avant de valider.`)}${frais() ? avant() : ""}${tuiles()}
  ${Z.includes("charges") ? choixMois() : ""}<div class="carte bag-ia" data-k="bag-ia-${x}">${voies()}</div>
  ${n ? `<details class="carte det" data-k="bag-manque"><summary><span>Ce qui manque encore : ${pluriel(n, "information")}</span></summary><div class="liste bag-l-manque">${Q.slice(0, 30).map((y) => `<button class="ligne-info" data-a="${y.action[0]}" data-v="${h(y.action[1].v)}"><span><b>${h(y.nom)}</b><small>Il manque ${y.quoi.map((z) => NOMS[z] || z).join(", ")}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div></details>` : ""}
  ${frais() ? "" : avant()}${lienSansIA()}`;
}

// --- sa réponse ------------------------------------------------------------------------------------------------------------
const mensuelle = (x) => x.rythme?.v === "mois" && !x.rythme.flou && !B.voir.has(x.id) && (!x.options || B.choix.get(x.id) === "autre");
const TITRES = { personne: "Personnes", comptes: "Comptes", revenus: "Revenus", charges: "Charges fixes", depenses: "Dépenses prévues", matelas: "Fin de mois" };
// Ce qui sera écrit : les lignes allumées, et celles où la personne a dit « c'est la même » ou « c'est en plus ». Une question sans réponse ne change rien.
const cochees = () => (B.P?.mois || []).map((x) => (x.options ? retenir(x, B.choix.get(x.id)) : B.pris.has(x.id) && !x.rythme?.flou ? retenir(x) : null)).filter(Boolean);
const enPuces = (x, L, on, a) => `<div class="puces">${L.map(([v, t]) => `<button class="puce ${on === v ? "on" : ""}" aria-pressed="${on === v}" data-a="${a}" data-v="${x.id}" data-o="${h(v)}">${h(t)}</button>`).join("")}</div>`;
const bouge = (n) => (n ? `<em class="${n < 0 ? "moins" : "plus"}">${eur(n, { signe: true })} sur ta fin de mois</em>` : "");
// Une ligne neuve qui rentre ou qui part : elle dit quand elle revient. Un toucher pour le changer.
const RYTHMES = [["mois", "Chaque mois"], ["fois", "Une seule fois"], ["3", "Tous les 3 mois"], ["12", "Une fois par an"]], tousDe = (x) => (+x.rythme.v > 1 ? +x.rythme.v : 0);
function rythmeBloc(x) {
  const r = x.rythme; if (!r || (x.options && B.choix.get(x.id) !== "autre")) return ""; const n = tousDe(x), dit = r.v === "mois" ? "Chaque mois" : r.v === "fois" ? "Une seule fois" : grand(rythmeDit({ tous: n }));
  if (r.v === "mois" && !r.flou && !B.voir.has(x.id)) return ""; // « chaque mois » va de soi : un seul lien, sous la liste, pour en changer
  if (!r.flou && !B.voir.has(x.id)) return `<button class="puce bag-ry" data-a="bag-voir" data-v="${x.id}" aria-label="${h(x.nom)} : ${dit.toLowerCase()}. Changer">${ico("repeat", 16)}${dit}${n && r.du !== cible() ? `, à partir de ${moisNom(r.du)}` : ""}</button>`;
  return `<div class="bag-ry-o"><small>${h(x.nom)} revient quand ?</small>${enPuces(x, RYTHMES.some(([v]) => v === r.v) ? RYTHMES : [...RYTHMES, [r.v, dit]], r.v, "bag-rythme")}${n ? `<label><span>La prochaine fois</span><select class="saisie" data-c="bag-du" data-v="${x.id}" aria-label="La prochaine fois pour ${h(x.nom)}">${r.flou ? `<option value="" selected>Choisis le mois</option>` : ""}${tour(n, cible()).map((k) => `<option value="${k}" ${!r.flou && r.du === k ? "selected" : ""}>${grand(moisNom(k))}</option>`).join("")}</select></label>` : ""}</div>`;
}
// Ce qui est déjà noté autrement : garder ou changer, les deux chiffres sous les yeux.
const deuxDits = (x) => { const F = x.dit.filter((t) => t.includes(" → ")).map((t) => t.split(" → ")), reste = x.dit.filter((t) => !t.includes(" → ")); return { avant: F.map((f) => f[0]).join(", "), apres: F.map((f) => f[1]).join(", "), reste }; };
// En cours de mois, une ligne reste éteinte quand son argent a déjà pu sortir du solde : on dit pourquoi, et c'est la personne qui tranche.
const dejaSorti = (x) => { const j = x.faire?.neuf?.jour ?? x.faire?.champs?.jour; return x.quoi === "revenus" ? "Peut-être déjà dans ton solde. Active si tu l’attends encore." : j ? `Datée ${leJour(j).replace(/^le /, "du ")} : peut-être déjà sortie de ton solde. Active si elle doit encore partir.` : "Active si cet argent doit encore partir."; };
function rangee(x) {
  if (x.options) { const on = B.choix.get(x.id), o = x.options.find((y) => y.v === on); return `<div class="bag-q2" data-k="r-${x.id}"><div><b>${h(x.nom)}</b><small>${x.dit.map(h).join(", ")}<em class="bag-doute">${h(x.doute)}</em>${bouge(o?.effet)}</small></div>${enPuces(x, x.options.map((y) => [y.v, y.texte]), on, "bag-choix")}${rythmeBloc(x)}</div>`; }
  if (x.etat === "change") { const { avant: a, apres: b, reste: R } = deuxDits(x), on = B.pris.has(x.id), reste = !on && x.faire?.champs?.deja ? [...R.filter((t) => !/déjà dépensé|^reste |dépassé/.test(t)), "si tu gardes ton montant, tes dépenses notées ne bougent pas"] : R; return `<div class="bag-q2" data-k="r-${x.id}"><div><b>${h(x.nom)}</b><small>${B.dit ? "Déjà noté autrement." : "Ton IA dit autre chose que toi."}${reste.length ? ` ${reste.map((t) => grand(h(t))).join(". ")}.` : ""}${on ? bouge(x.effet) : ""}</small></div>${enPuces(x, [["non", `Garder ${a}`], ["oui", `Mettre ${b}`]], on ? "oui" : "non", "bag-change")}</div>`; }
  return `<div data-k="r-${x.id}">${inter("bag-prend", B.pris.has(x.id) && !x.rythme?.flou, h(x.nom), { aide: `${x.dit.map(h).join(", ")}${x.doute ? `<em class="bag-doute">${h(x.doute)}</em>` : ""}${x.passe && !B.pris.has(x.id) && !x.doute ? `<em class="bag-doute">${dejaSorti(x)}</em>` : ""}${x.rythme?.flou ? "" : bouge(x.effet)}`, d: { v: x.id } })}${rythmeBloc(x)}</div>`;
}
// Avant de valider : ce que la fin du mois devient. Un mois qui n'est pas lancé n'en a pas encore.
function effet() {
  if (!lance() || !(B.P.mois.some((x) => x.etat !== "pareil") || B.P.retraits?.some((x) => x.l !== "actifs"))) return ""; const k = cible(), L = cochees(), X = retires(), avant = fin(E), apres = L.length || X.length ? finAvec(E, k, L, fin, { jour: auj(), id, retraits: X }) : avant;
  return `<div class="carte bag-fin" data-k="bag-fin" role="status"><span>Fin ${moisNom(k)}</span><b class="${apres < 0 ? "moins" : ""}">${avant === apres ? eur(avant) : `<s>${eur(avant)}</s>${ico("arrow-right", 16)}${eur(apres)}`}</b><small>${avant === apres ? "Rien ne bouge avec ce que tu as choisi." : "Avec ce que tu as choisi ci-dessous."}</small></div>`;
}
// Le résumé, avant tout accord : ce qui s'ajoute, ce qui se corrige, ce que le fichier ne contient plus, ce qui est déjà juste.
function bilan() {
  const { mois, retraits = [] } = B.P, c = (f) => mois.filter(f).length, a = c((x) => x.etat === "neuf"), b = c((x) => !["neuf", "pareil"].includes(x.etat)), j = c((x) => x.etat === "pareil"), T = [[a, "à ajouter", "plus"], [b, "à compléter ou corriger", "pencil"], [retraits.length, "plus dans ton fichier", "trash-2"], [j, j > 1 ? "déjà justes" : "déjà juste", "check"]].filter(([n]) => n);
  return T.length > 1 || retraits.length ? `<div class="bag-bilan" data-k="bag-bilan" role="status" aria-label="Ce que j’ai comparé">${T.map(([n, t, i]) => `<span>${ico(i, 15)}<b>${n}</b> ${t}</span>`).join("")}</div>` : "";
}
// Ce que l'IA n'a pas retrouvé dans un fichier complet. Éteint au départ : retirer, c'est la personne qui le décide, ligne par ligne ou d'un geste.
function absents() {
  const R = B.P.retraits || []; if (!R.length) return ""; const un = R.length === 1, des = `dès ${moisNom(cible())}`;
  return `<div class="carte bag-g bag-abs" data-k="bag-abs"><b class="bag-q">Plus dans ton fichier</b><p class="doux">Ton IA ne ${un ? "l’a pas retrouvée" : "les a pas retrouvées"}. Ce que tu n’actives pas reste chez toi. Active-le seulement si ton fichier couvre tout.</p>${R.map((x) => inter("bag-retirer", B.retirer.has(x.id), `Retirer « ${h(x.nom)} »`, { aide: [...x.dit.map(h), x.l !== "actifs" && des].filter(Boolean).join(", "), d: { v: x.id } })).join("")}${!un && R.some((x) => !B.retirer.has(x.id)) ? `<button class="lien" data-a="bag-reconstruire">Mon fichier couvre tout : retirer les ${R.length}</button>` : ""}</div>`;
}
// Ce que la comparaison a donné, en une phrase : juste mais incomplet, à corriger, ou plus dans le fichier.
function verdict() {
  const { mois, patrimoine: L, retraits: X = [] } = B.P, a = mois.filter((x) => x.etat === "neuf").length + L.length, b = mois.filter((x) => !["neuf", "pareil"].includes(x.etat)).length, j = mois.some((x) => x.etat === "pareil"), x = X.length, n = a + b + x;
  if (x && !a && !b) return `J’ai comparé avec ce que tu avais noté : ${x > 1 ? `${x} lignes ne sont plus` : "une ligne n’est plus"} dans ton fichier.`;
  if (x) return `J’ai comparé avec ce que tu avais noté : ${[a && `${a} à ajouter`, b && `${b} à corriger`].filter(Boolean).join(", ")}, et ${x > 1 ? `${x} lignes que ton fichier ne contient plus` : "une ligne que ton fichier ne contient plus"}.`;
  if (j && a && !b) return `Ce que tu avais noté est juste, mais incomplet : ${a > 1 ? `il manquait ${a} lignes` : "il manquait une ligne"}.`;
  if (j || b) return `J’ai comparé avec ce que tu avais noté : ${[a && `${a} à ajouter`, b && `${b} à compléter ou corriger`].filter(Boolean).join(", ")}.`;
  return `J’ai lu ${pluriel(n, "information")} utile${n > 1 ? "s" : ""}.`;
}
// Son IA n'a pas dit le compte : un seul geste le choisit pour toutes ces lignes.
const deQuelCompte = ({ l, n, sur, comptes }) => `<div class="carte" data-k="bag-ou-${l}"><b class="bag-q">${l === "revenus" ? (n > 1 ? `Ces ${n} revenus arrivent sur quel compte ?` : "Ce revenu arrive sur quel compte ?") : n > 1 ? `Ces ${n} lignes partent de quel compte ?` : "Cette ligne part de quel compte ?"}</b><div class="puces">${comptes.map((nom, i) => { const on = sur.length === 1 && sur[0] === i; return `<button class="puce ${on ? "on" : ""}" aria-pressed="${on}" data-a="bag-compte" data-v="${i}" data-o="${l}">${h(nom)}</button>`; }).join("")}</div></div>`;
// Un total à côté de son détail : le plus souvent un doublon, parfois de l'argent en plus. La personne a le dernier mot.
const refusee = (x) => `<div class="ligne-info"><span><b>${h(x.texte)}</b><small>${h(x.raison)}</small></span></div>${x.plus ? `<button class="lien" data-a="bag-plus" data-v="${h(x.plus)}">Non, c’est en plus : l’ajouter</button>` : ""}`;
function duMois() {
  const { mois, refus, avis } = B.P, utiles = mois.filter((x) => x.etat !== "pareil"), pareils = mois.length - utiles.length, groupes = Object.keys(TITRES).map((q) => [q, utiles.filter((x) => x.quoi === q)]).filter(([, L]) => L.length), changes = utiles.filter((x) => x.etat === "change" && !B.pris.has(x.id)), toutes = utiles.filter((x) => x.etat !== "change" && !x.doute && !x.options && !x.rythme?.flou && !B.pris.has(x.id)), sans = utiles.filter((x) => x.options && !B.choix.has(x.id)).length, flous = utiles.filter((x) => x.rythme?.flou && (!x.options || B.choix.get(x.id) === "autre")), k = cible();
  return `${avis.map((t) => note("info", h(t))).join("")}${(B.P.poser || []).map(deQuelCompte).join("")}${bilan()}${mois.length || B.P.retraits?.some((x) => x.l !== "actifs") ? choixMois() : ""}${effet()}${groupes.length ? `<div class="titre-bloc"><h2>Dans ton mois ${deMois(k)}</h2>${toutes.length > 1 ? `<button class="lien" data-a="bag-tout">Tout prendre</button>` : ""}</div>${changes.length > 1 ? `<button class="lien bag-neufs" data-a="bag-neufs">Prendre les ${changes.length} nouveaux chiffres de mon IA</button>` : ""}${groupes.map(([q, L]) => `<div class="carte bag-g" data-k="bag-g-${q}"><b class="bag-q">${TITRES[q]}</b>${L.map(rangee).join("")}${L.filter(mensuelle).length ? `<button class="lien bag-quand" data-a="bag-quand" data-v="${q}">Une ligne ne revient pas chaque mois ?</button>` : ""}</div>`).join("")}${sans ? note("info", `${pluriel(sans, "question")} sans réponse : je n’y touche pas tant que tu n’as pas choisi.`) : toutes.length ? note("info", lance() ? "Ce que tu n’actives pas ne change rien. Active seulement ce qui manque vraiment." : "Une ligne éteinte ne sera pas remplie.") : ""}` : ""}
  ${absents()}${flous.length ? note("calendar-days", `${flous.slice(0, 4).map((x) => `« ${h(x.nom)} »`).join(", ")}${flous.length > 4 ? ` et ${pluriel(flous.length - 4, "autre")}` : ""} : choisis le mois où ça revient, sinon je ne l’ajoute pas.`) : ""}
  ${pareils ? note("check", `${pluriel(pareils, "ligne")} déjà à jour.`) : ""}
  ${refus.length && refus.length < 4 ? `<div class="carte bag-non" data-k="bag-refus"><b class="bag-q">${pluriel(refus.length, "ligne")} que je ne peux pas prendre</b>${refus.map(refusee).join("")}</div>` : refus.length ? `<details class="carte det bag-non" data-k="bag-refus"><summary><span>${pluriel(refus.length, "ligne")} que je ne peux pas prendre</span></summary>${refus.slice(0, 40).map(refusee).join("")}</details>` : ""}`;
}
const eteintes = () => B.P.mois.filter((x) => x.etat !== "pareil" && x.etat !== "change" && !x.options && !B.pris.has(x.id)).length;
function reponse() {
  const { mois, patrimoine: L } = B.P, r = retires().length, n = mois.filter((x) => x.etat !== "pareil").length + L.length + (B.P.retraits?.length || 0), soldes = !r && cochees().length > 0 && cochees().every((x) => x.faire.soldes);
  if (lignesLues("bag-retour")) return `<h1>La réponse de ton IA</h1>${apercuLignes()}`; const k = cochees().length;
  return `<h1>${B.dit ? "Voici ce que je remplis" : "La réponse de ton IA"}</h1>${parle(n ? `${verdict()} ${k || r ? "Regarde, puis valide : rien ne change avant." : lance() ? "Rien n’est encore ajouté : plus bas, active seulement ce qui manque." : "Active plus bas ce que tu veux garder."}` : mois.length ? "J’ai comparé avec ce que tu avais noté : tout est déjà juste. Rien à changer." : "Je n’ai rien trouvé de nouveau dans cette réponse.")}${duMois()}${attente.dca && k ? note("repeat", `Ton DCA vient juste après : ${pluriel(attente.dca.rangs.length - 1, "versement")} à vérifier.`) : ""}
  <div class="collant">${k && eteintes() ? `<small class="bag-reste">${eteintes() > 1 ? `${eteintes()} lignes laissées de côté ne seront pas ajoutées` : "1 ligne laissée de côté ne sera pas ajoutée"}</small>` : ""}${!k && !r && attente.dca ? bouton("Voir mon DCA", "bag-dca", { icone: "repeat" }) : bouton(k ? (soldes ? "Mettre à jour mes soldes" : `Remplir ${pluriel(k, "ligne")}${r ? `, en retirer ${r}` : ""}`) : r ? `Retirer ${pluriel(r, "ligne")}` : n ? "Choisis au moins une ligne" : "Rien à remplir", "bag-remplir", { icone: "check", off: !k && !r })}<button class="lien" data-a="bag-retour">Revenir à la baguette</button></div>`;
}
let partis = 0; const retires = () => (B.P?.retraits || []).filter((x) => B.retirer?.has(x.id)), auMoisAussi = () => cochees().length > 0 || retires().some((x) => x.l !== "actifs");
const icone = (nom, liste) => reconnaitre(nom, liste)?.icone || null, faireMois = (R) => { const P = cochees(), k = cible(), m = moisVise(); B.base = null; if (auMoisAussi() && !E.mois[k]) { B.base = JSON.parse(JSON.stringify(m)); E.mois[k] = m; } if (P.length) E.courant = k; B.soldes = Object.assign({}, ...P.map((x) => x.faire.soldes || {})); const { fait } = appliquerMois(E, k, P, { jour: auj(), id, icone }); partis = appliquerRetraits(E, k, retires()); B.unis = unirSurs([k]); if (partis) noterPatrimoine(); for (const r of R || []) if (r.ligne.qui && !E.personnes.some((p) => p.id === r.ligne.qui)) r.ligne.qui = E.personnes[0]?.id; return fait; };
// Chaque ligne vient d’être relue : les étapes complètes passent au vert, sans les rouvrir une par une.
// L'IA a donné les dépenses du mois : une catégorie de départ dont elle ne dit rien passe à 0 €, au lieu de laisser une étape à finir. C'est dit, et ça s'annule avec le reste.
const sansUnMot = (m, C) => { const D = C.filter((x) => x.quoi === "depenses"); if (!m || m.genere || D.length < 2) return []; const Z = m.depenses.filter((d) => d.budget === null && !d.ops?.length && !D.some((x) => memeNom(x.nom, d.nom))); for (const d of Z) d.budget = 0; return Z.map((d) => d.nom); };
const auVert = () => { const m = M(); if (m && !m.genere && !sorties(m).length) validerRemplies(); };
// Un mois lancé : les soldes donnés par l'IA passent par la feuille des soldes, qui demande où est parti l'écart.
const porterSoldes = (S, k) => { if (S && Object.keys(S).length) setTimeout(() => faire("soldes-dits", { mois: k, ...S }), 60); };
const bravo = (n, k = cible()) => [n ? `${grand(moisNom(k))} : ${pluriel(n, "ligne")} remplie${n > 1 ? "s" : ""}` : "", partis ? `${pluriel(partis, "ligne")} retirée${partis > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ") + (B.unis?.length ? `. ${ditUnis(B.unis)}` : "");
/** Lire une réponse collée, ici ou chez Pépite. false : ce n'en est pas une. dit : la personne vient de le dire à son IA connectée, alors tout est déjà allumé, sauf les doutes. */
export function recevoir(texte, dit = false, place = {}) {
  const dca = patrimoine() ? dcaDedans(texte) : null; attente.dca = dca; if (dca && !estReponse(texte)) { versDca(); return "dca"; } if (!estReponse(texte) || !M()) return false; const lu = lireReponse(texte), k = cible(), P = proposer(E, moisVise(), lu, { parcours: parcours(), jour: auj(), id, place }); if (lance()) peser(E, k, P.mois, fin, { jour: auj(), id, prudent: !debut(k) }); if (lu.coupe) P.avis.unshift("La réponse a l’air coupée avant la fin. Tu peux demander à ton IA de continuer, puis recoller le tout.");
  P.refus.unshift(...lu.refus); const { ou, section: x, neuf } = B; remettre(ou); Object.assign(B, { etape: "reponse", P, section: x, neuf, cible: k, texte, dit, place, pris: new Set(P.mois.filter((x) => x.sur || (dit && !x.doute && !x.options && !x.rythme?.flou && x.etat !== "pareil" && !fondu(x, k))).map((x) => x.id)), choix: new Map(P.mois.filter((x) => x.choix).map((x) => [x.id, x.choix])) }); viderLignes();
  if (P.patrimoine.length) poserDocs([{ id: "ia", nom: "la réponse de ton IA", lu: { ok: true, format: "ia", lignes: P.patrimoine, avis: [], sur: 1, devise: "EUR", date: auj(), monCap: true } }], { avant: duMois, aussiMois: () => B.P.mois.length > 0, sortie: "bag-retour", arrivee: ou, quoi: "La réponse de ton IA", plus: () => cochees().length, moins: () => retires().length, ouvrir: () => auMoisAussi() && ouvrirMois(k), aussi: (R) => bravo(faireMois(R)), base: () => B.base, fini: () => { const S = B.soldes; auVert(); remettre(ou); porterSoldes(S, k); apresTout(S && Object.keys(S).length); } });
  return true;
}
const relireAvec = (x) => { if (B.etape !== "reponse" || !B.texte) return; const { pris, choix, retirer } = B; recevoir(B.texte, B.dit, { ...B.place, ...x }); Object.assign(B, { pris, choix, retirer }); vibrer(8); rendre(); };
const ouvrirReponse = () => { vibrer(); if (nav.page === "baguette") { rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: B.ou }); };
/** Chez Pépite : la réponse de l'IA collée dans la conversation part ici, tout entière. */
export const collee = (texte, phrase = "", ou = "", cle = null, dit = false) => { if (ou && ou !== B.ou) remettre(ou); const k = cle || moisCite(phrase); if (k) B.cible = k; const r = recevoir(texte, dit); if (r && r !== "dca") ouvrirReponse(); return !!r; };
/** Le mois que la personne nomme (« pour janvier », « ce mois-ci », « le mois prochain »), s'il peut être rempli. Sinon, le choix habituel. */
function moisCite(phrase) {
  const s = nu(phrase), L = cibles(), k = L.find((x) => new RegExp(`\\b${nu(moisNom(x))}\\b`).test(s)); if (k) return k;
  return /\bmois (?:prochain|suivant|d apres)\b/.test(s) ? [...L].sort().at(-1) : /\b(?:ce mois|mois en cours|aujourd hui)\b/.test(s) ? L.find((x) => x === moisReel()) : null;
}

// --- revenir en arrière ---------------------------------------------------------------------------------------------------
// Ce que la baguette ou un import a rempli reste corrigeable ligne par ligne, et le tout s'annule d'un toucher, même des jours après.
const LISTES = { comptes: "Compte", revenus: "Revenu", charges: "Charge fixe", depenses: "Dépense prévue", actifs: "Patrimoine", mois: "Mois préparé", matelas: "Fin de mois", plan: "Mon DCA" }, BLOCS = ["matelas", "plan"]; // ceux-là se corrigent sur leur page
const dansListe = (X, { l, cle, id: v }) => (l === "actifs" ? X.actifs : X.mois[cle]?.[l] || []).find((x) => x.id === v);
const vraie = ({ l, cle, id: v }) => (l === "actifs" ? E.actifs : l === "mois" ? (E.mois[cle] ? [{ id: v, nom: `${grand(moisNom(cle))}, créé avec ce remplissage` }] : []) : l === "matelas" ? (E.mois[cle]?.matelas != null ? [{ id: v, nom: `Matelas, ${eur(E.mois[cle].matelas)}` }] : []) : l === "plan" ? (E.mois[cle]?.plan ? [{ id: v, nom: `DCA, ${pluriel(E.mois[cle].plan.lignes.length, "support")}` }] : []) : E.mois[cle]?.[l] || []).find((x) => x.id === v), combien = (l, x) => (l === "comptes" ? x.solde : l === "depenses" ? prevuVu(x) : l === "actifs" ? x.valeur : x.montant);
const quand = (t) => { const d = new Date(t), j = new Date(), meme = d.toDateString() === j.toDateString(), heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`; return meme ? `aujourd’hui à ${heure}` : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} à ${heure}`; };
function ligneDe(v, x, i) {
  const y = vraie(x), nom = h(y.nom || LISTES[x.l]), n = combien(x.l, y), sous = `${LISTES[x.l]}${x.cle && x.l !== "mois" ? `, ${moisNom(x.cle)}` : ""}${x.neuf ? "" : ", modifié"}`; if (x.l === "mois" || BLOCS.includes(x.l)) return `<div class="ligne-info" data-k="v-${v.n}-${i}"><span><b>${nom}</b><small>${sous}</small></span></div>`;
  return `<div class="ligne-info bag-l" data-k="v-${v.n}-${i}"><button data-a="bag-l" data-v="${v.n}" data-o="${i}"><span><b>${nom}</b><small>${sous}</small></span>${Number.isFinite(n) ? `<b>${eur(n)}</b>` : ""}${ico("pencil", 16)}</button><button class="rond sobre" data-a="bag-l-suppr" data-v="${v.n}" data-o="${i}" aria-label="Supprimer ${nom}">${ico("trash-2", 18)}</button></div>`;
}
const lignesDe = (v) => v.L.filter((x) => x.l !== "mois").length || v.L.length;
// Avant de défaire : ce qui part, dit en clair. Un mois créé par ce remplissage part avec tout ce qu'on y a noté depuis.
// Le mois d'abord, la réponse ensuite : revenir en arrière garde le mois, et ce qu'on y a noté depuis.
function ouvrirMois(k) { if (E.mois[k]) return; const m = moisVise(); maj(() => { E.mois[k] = m; E.courant = k; }); }
function defaire(v) {
  const M0 = v.L.filter((x) => x.l === "mois" && E.mois[x.cle]), L = v.L.filter((x) => x.l !== "mois" && vraie(x) && !M0.some((m) => m.cle === x.cle)), neuves = L.filter((x) => x.neuf), X = apresRetour(v.n) || E, dit = (x, y) => y && JSON.stringify([combien(x.l, y), y.jour, y.tous, y.nom, x.l === "actifs" ? [y.quantite, y.prix, y.prixAchat, y.cout] : 0]), bouge = L.filter((x) => !x.neuf && (BLOCS.includes(x.l) ? JSON.stringify(X.mois[x.cle]?.[x.l]) !== JSON.stringify(E.mois[x.cle]?.[x.l]) : dit(x, dansListe(X, x)) !== dit(x, vraie(x)))), vides = bouge.filter((x) => x.vide), changees = bouge.filter((x) => !x.vide), noms = (T) => { const N = [...new Set(T.map((x) => `« ${BLOCS.includes(x.l) ? LISTES[x.l] : vraie(x).nom || LISTES[x.l]} »`))]; return N.slice(0, 5).join(", ") + (N.length > 5 ? ` et ${N.length - 5} de plus` : ""); };
  const depuis = M0.reduce((t, x) => t + E.mois[x.cle].depenses.reduce((n, d) => n + (d.ops?.length || 0), 0), 0);
  return [M0.length && `${M0.map((x) => grand(moisNom(x.cle))).join(" et ")} disparaît en entier${depuis ? `, avec ${pluriel(depuis, "dépense")} que tu y as notée${depuis > 1 ? "s" : ""}` : ""}.`, neuves.length && `Je retire ${noms(neuves)}.`, changees.length && `Je remets comme avant ${noms(changees)}.`, vides.length && `${vides.length > 1 ? "Les soldes" : "Le solde"} de ${noms(vides)} ${vides.length > 1 ? "redeviennent vides" : "redevient vide"} : il faudra le noter toi-même.`, M0.length ? "Tu pourras le remettre juste après." : "Ce que tu as noté ou retapé toi-même depuis ne bouge pas. Tu pourras tout remettre juste après."].filter(Boolean).join(" ");
}
const defait = { quoi: "", f: null }, frais = () => !!defait.f || Date.now() - (versions()[0]?.quand || 0) < 18 * 36e5; // le jour même, on peut vouloir l'annuler ; ensuite, on revient surtout pour remplir
export function avant() {
  const L = versions(), remettreCarte = defait.f ? `<div class="bag-v" data-k="v-defait"><span><b>${h(defait.quoi)}</b><small>Tu viens de l’annuler.</small></span>${bouton("Remettre", "bag-redo", { icone: "redo-2", cl: "creux" })}</div>` : ""; if (!L.length) return remettreCarte ? `<div class="carte bag-avant" data-k="bag-avant">${remettreCarte}</div>` : ""; const une = (v, i) => { const X = v.L.map((x, j) => [x, j]).filter(([x]) => vraie(x)); return `<div class="bag-v" data-k="v-${v.n}"><span><b>${h(v.quoi)}</b><small>${grand(quand(v.quand))}${v.L.length && !/^Le scan/.test(v.quoi) ? `, ${pluriel(lignesDe(v), "ligne")}` : ""}${v.moins ? `, ${v.L.length ? v.moins : pluriel(v.moins, "ligne")} retirée${v.moins > 1 ? "s" : ""}` : ""}</small></span>${bouton(i ? "Revenir avant celui-ci" : "Revenir à la version précédente", "bag-revenir", { icone: "undo-2", cl: "creux", d: { v: v.n } })}
  ${X.length ? `<details class="det" data-k="v-d-${v.n}"><summary><span>Corriger ou supprimer une ligne</span></summary><div class="liste">${X.map(([x, j]) => ligneDe(v, x, j)).join("")}</div></details>` : ""}</div>`; };
  return `<div class="carte bag-avant" data-k="bag-avant">${remettreCarte}<b class="bag-q">Mon dernier remplissage</b>${une(L[0], 0)}${L.length > 1 ? `<details class="det" data-k="v-autres"><summary><span>Les remplissages d’avant (${L.length - 1})</span></summary>${L.slice(1).map((v, i) => une(v, i + 1)).join("")}</details>` : ""}</div>`;
}
const version = (d) => { const x = versions().find((v) => v.n === +d.v)?.L[+d.o], y = x && vraie(x); if (y && x.cle && x.cle !== E.courant) maj(() => { E.courant = x.cle; }); return y ? x : null; };

// Un autre rythme change ce que la ligne fait à la fin du mois.
const rythmer = (x) => { if (lance()) peser(E, cible(), [x], fin, { jour: auj(), id, prudent: false }); vibrer(8); rendre(); };
/** Le DCA lu dans la grande réponse passe après le reste : son propre résumé à valider. */
const attente = { dca: null }, versDca = () => { const T = attente.dca; attente.dca = null; if (T) recevoirRangs({ ...T, tout: B.section === "dca" }); }, apresTout = (soldes) => { if (attente.dca && !soldes) setTimeout(versDca, 700); };
export const resteDca = () => (!attente.dca || !patrimoine() ? "" : `<button class="carte bag-autre" data-k="reste-dca" data-a="bag-dca">${ico("repeat", 22)}<span><b>Il reste ton DCA</b><small>${pluriel(attente.dca.rangs.length - 1, "versement")} lu${attente.dca.rangs.length > 2 ? "s" : ""} dans la réponse de ton IA</small></span>${ico("chevron-right", 18)}</button>`);
// « C'est en plus » : la question est réglée, le scan ne la repose pas.
const tranche = (m, noms) => { if (m && noms.length) for (const t of ausculterMois(E, m).L) if (/^(?:reunis|charge|deux|revenu):/.test(t.cle) && noms.some((n) => nu(t.nom) === n || nu(t.dit).includes(n))) oublier(E, t, auj()); };
agir({
  baguette: (d) => {
    const x = sections().includes(d.v) ? d.v : "mois", ici = nav.page === "baguette"; remettre(x === "patrimoine" ? "patrimoine" : "mois"); B.section = x; viderLignes(); vibrer(12); if (d.m) { fermer("preparer"); fermer("historique"); B.cible = d.m; } if (patrimoine()) Catalogue.ouvrir(() => {}).catch(() => {});
    if (ici) { nav.p.v = x; rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: x });
  },
  "bag-section": (d) => { if (B.section === d.v) return; B.section = d.v; B.ou = d.v === "patrimoine" ? "patrimoine" : "mois"; nav.p.v = d.v; vibrer(8); rendre(); }, "bag-dca": versDca,
  "bag-quand": (d) => { for (const x of B.P?.mois || []) if (x.quoi === d.v && mensuelle(x)) B.voir.add(x.id); rendre(); },
  "bag-voir": (d) => { B.voir.add(d.v); rendre(); },
  "bag-mois": (d) => { if (B.cible === d.o || !cibles().includes(d.o)) return; B.cible = d.o; oublierCopie(); vibrer(8); if (B.etape === "reponse" && B.texte) recevoir(B.texte, B.dit, B.place); rendre(); },
  // Le compte change pour toutes ces lignes ; ce que la personne avait déjà choisi dans l’aperçu reste.
  "bag-compte": (d) => relireAvec({ [d.o]: +d.v }), "bag-plus": (d) => relireAvec({ plus: [...(B.place?.plus || []), d.v] }),
  "bag-tout": () => { for (const x of B.P?.mois || []) if (!["pareil", "change"].includes(x.etat) && !x.doute && !x.options && !x.rythme?.flou) B.pris.add(x.id); vibrer(8); rendre(); },
  "bag-retirer": (d) => { if (B.retirer.has(d.v)) B.retirer.delete(d.v); else B.retirer.add(d.v); vibrer(8); rendre(); }, "bag-reconstruire": () => { for (const x of B.P?.retraits || []) B.retirer.add(x.id); vibrer(); rendre(); },
  "bag-neufs": () => { for (const x of B.P?.mois || []) if (x.etat === "change") B.pris.add(x.id); vibrer(8); rendre(); }, "bag-change": (d) => { if (d.o === "oui") B.pris.add(d.v); else B.pris.delete(d.v); vibrer(8); rendre(); },
  "bag-choix": (d) => { if (B.choix.get(d.v) === d.o) B.choix.delete(d.v); else B.choix.set(d.v, d.o); vibrer(8); rendre(); },
  "bag-rythme": (d) => { const x = B.P?.mois.find((y) => y.id === d.v); if (!x) return; x.rythme0 = !!x.rythme.flou; x.rythme = +d.o > 1 ? { v: d.o, du: x.rythme.du || cible(), ...(x.rythme.flou && x.rythme.v === d.o ? { flou: true } : {}) } : { v: d.o }; if (+d.o > 1) B.voir.add(x.id); else { if (x.rythme0 && !x.options) B.pris.add(x.id); B.voir.delete(x.id); } rythmer(x); },
  "bag-du": (d, el) => { const x = B.P?.mois.find((y) => y.id === d.v); if (!x || !el.value) return; const flou = x.rythme.flou; x.rythme = { v: x.rythme.v, du: el.value }; B.voir.delete(x.id); if (flou && !x.options) B.pris.add(x.id); rythmer(x); },
  "bag-revenir": (d) => {
    const v = versions().find((x) => x.n === +d.v); if (!v) { rendre(); return dire("Cette version n’est plus gardée.", { ton: "non" }); }
    confirmer({ titre: "Revenir à la version précédente ?", texte: defaire(v), oui: "Oui, revenir", non: "Non, garder" }, () => { const f = revenirA(v.n); if (!f) return dire("Cette version n’est plus gardée.", { ton: "non" }); Object.assign(defait, { quoi: v.quoi, f }); vibrer(); rendre(); dire("C’est revenu comme avant", { annuler: () => { defait.f = null; return f(); }, mot: "Remettre" }); });
  },
  "bag-redo": () => { const f = defait.f; defait.f = null; if (f) { f(); vibrer(); dire("C’est remis"); } rendre(); },
  "bag-l": (d) => { const x = version(d); if (!x) return rendre(); if (x.l === "actifs") faire("actif", { v: x.id }); else if (x.l === "comptes") faire("etape", { v: "comptes" }); else faire("ligne-ouvrir", { l: x.l, v: x.id }); },
  "bag-l-suppr": (d) => { const x = version(d); if (!x) return rendre(); if (x.l === "actifs") { const r = photo(), nom = vraie(x).nom; maj(() => { E.actifs = E.actifs.filter((a) => a.id !== x.id); noterPatrimoine(); }); dire(`Supprimé : ${nom}`, { annuler: r }); } else if (x.l === "comptes") faire("compte-suppr", { v: x.id }); else faire("ligne-suppr", { l: x.l, v: x.id }); rendre(); },
  "bag-prend": (d) => { if (!B.pris.delete(d.v)) B.pris.add(d.v); vibrer(8); rendre(); }, "bag-retour": () => { const { section: x, cible: vise } = B; viderLignes(); attente.dca = null; remettre(B.ou); Object.assign(B, { section: x, cible: vise }); if (nav.page === "baguette") rendre(); else retour(); globalThis.scrollTo?.(0, 0); },
  "bag-remplir": (d, el) => { const { ou } = B, k = cible(), C = cochees(), X = retires(); let n = 0; if (!C.length && !X.length) return; defait.f = null; if (auMoisAussi()) ouvrirMois(k); const r = photo();
    const S = Object.assign({}, ...C.map((x) => x.faire.soldes || {})); if (C.length && !X.length && C.every((x) => x.faire.soldes && !x.faire.alias)) { remettre(ou); aller("mois", {}, { racine: true }); apresTout(true); return porterSoldes(S, k); }
    const enPlus = C.filter((x) => x.options && B.choix.get(x.id) === "autre").map((x) => nu(x.nom)); let zeros = []; maj(() => { n = faireMois(); tranche(E.mois[k], enPlus); zeros = sansUnMot(E.mois[k], C); }); auVert(); const pret = !M().genere && toutVert(M()), revient = garder(r, { quoi: "La réponse de ton IA", cle: k, base: B.base }); remettre(ou); vibrer(); if (n) pluie(20, el); aller(X.length && !C.length && X.every((x) => x.l === "actifs") ? "patrimoine" : "mois", {}, { racine: true }); porterSoldes(S, k); apresTout(Object.keys(S).length); dire((pret ? "Tout est vert : touche Générer" : bravo(n, k) || "Rien n’a changé") + (zeros.length ? `. Rien pour ${zeros.join(", ")} : 0 €` : ""), { annuler: revient }); },
});
