import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { mesurer, enMode, quantite, classeDe } from "../calculs/patrimoine.js";
import { ajouterOp, modifierOp, retirerOp, chiffrerOp, fraisOp, valoriser, changerValeur, verserOuGagner, dater, opsDe, etatDe, aParts, enveloppeDe, clePortefeuille, suivreContrat } from "../calculs/mouvements.js";
import { plafondDe } from "../calculs/plafonds.js";
import { serieCours } from "../calculs/performance.js";
import { finCredit, gainsVentes } from "../calculs/fiche.js";
import { somme } from "../calculs/budget.js";
import { CLASSES } from "../contenu/classes.js";
import { placement } from "./placer.js";
import { h, ico, eur, pct, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, lire, nombre, dire, secouer, ouvrir, fermer, feuille, champ, pastille, pluriel, segments, inter, confirmer, barre, rebaser, saisie } from "../ui.js";
import { envNom } from "./plan.js";
import { essai, passer, champArgent, avecDoute } from "./bouge.js";
import { contratSeul } from "./completer.js";
import { LOUES, seLoue, rendementLoyer, loyersAttendus } from "../calculs/rapporte.js";
export { avecDoute };
import { evolution, trajet, sens, prixUnite } from "./graphes.js";
import { G, V, vieuxPrix, prixDu, enParts, prixDe, lignes, position, periode, portefeuilles, cle, quand, enBref, gain, pc, pourquoiVide, barrePeriodes, periodesVues, enLettres, prenom } from "./periodes.js";

const S = { ops: false };
const trouver = (v) => E.actifs.find((a) => a.id === v);
// Les mots changent avec la ligne : on achète un ETF, on verse sur un livret, on revend une maison.
// Un geste qui n'existe pas pour cette ligne n'est pas proposé : ni dividende sur de l'or, ni loyer sur la maison où l'on vit.
const ROULE = ["voiture", "moto", "bateau"];
// Une action, un ETF, une crypto : on les achète et on les vend. Un PEA entier, une assurance vie, des espèces : on y verse.
const unTitre = (c) => ["bourse", "crypto"].includes(c.groupe) && !["pea", "pea-pme", "cto", "especes-titres", "assurance-vie", "capitalisation"].includes(c.id);
export const mots = (a, c = classeDe(a)) => aParts(a) ? { achat: "J’ai acheté", vente: "J’ai vendu", a: "Achat", v: "Vente", titre: "Achats et ventes", prix: "Mettre à jour le prix", revenu: c.groupe === "crypto" ? (c.id === "bitcoin" ? "" : "Récompense reçue") : c.groupe === "metaux" ? "" : c.groupe === "immobilier" ? "Loyer reçu" : "Dividende ou intérêts reçus" }
  : c.financier && c.groupe === "immobilier" ? { achat: "J’ai acheté des parts", vente: "J’ai vendu des parts", a: "Achat", v: "Vente", titre: "Achats et ventes", prix: "Mettre à jour la valeur", revenu: "Loyer reçu" }
  : unTitre(c) ? { achat: "J’ai acheté", vente: "J’ai vendu", a: "Achat", v: "Vente", titre: "Achats et ventes", prix: "Mettre à jour la valeur", revenu: c.groupe === "crypto" ? "" : "Dividende reçu" } // suivie en euros, mais c'est bien un titre
  : c.financier ? { achat: "J’ai versé", vente: "J’ai retiré", a: "Versement", v: "Retrait", titre: "Versements et retraits", prix: "Mettre à jour le montant", revenu: c.groupe === "crypto" ? "" : "Intérêts reçus" }
  : c.id === "creance" ? { achat: "J’ai encore prêté", vente: "On m’a tout remboursé", a: "Prêt", v: "Remboursement", titre: "Prêts et remboursement", prix: "Mettre à jour le montant", revenu: "" }
  : c.groupe === "immobilier" ? { achat: "J’ai fait des travaux", vente: "Je l’ai vendu", a: "Travaux", v: "Vente", titre: "Achat, travaux, vente", prix: "Mettre à jour la valeur", revenu: LOUES.includes(c.id) ? "Loyer reçu" : c.id === "residence" ? "" : "Argent reçu" }
  : { achat: ROULE.includes(c.id) ? "J’ai payé une réparation" : "J’ai dépensé dessus", vente: "Je l’ai vendu", a: ROULE.includes(c.id) ? "Réparation" : "Dépense", v: "Vente", titre: "Achat, dépenses, vente", prix: "Mettre à jour la valeur", revenu: c.id === "droits" ? "Argent reçu" : "" };
const NOMS = (a, o) => { const m = mots(a); return { achat: o?.initial && !classeDe(a).financier && classeDe(a).id !== "creance" ? "Achat" : m.a, vente: m.v, revenu: (m.revenu || "Argent reçu").replace(/ reçue?s?$/, ""), frais: "Frais" }; };
const qte = (q) => (E.reglages.discret ? "•••" : (q ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: 8 }));

// --- la fiche ---------------------------------------------------------------------------------------------
export function actif() {
  const a = trouver(nav.p.v); if (!a) return `<section class="page-actif"><div class="etat-vide">${ico("search", 40)}<h1>Cette ligne n’existe plus</h1><p class="doux">Elle a été supprimée, ou remplacée.</p></div>${bouton("Voir mon patrimoine", "aller", { d: { v: "patrimoine", racine: 1 } })}</section>`;
  const c = classeDe(a), g = G[c.groupe];
  return `<section class="page-actif"><div class="ac-tete">${pastille(c.icone, g.serie, 52)}<div><h1>${h(a.nom)}</h1><small>${h([c.nom !== a.nom ? c.nom : "", a.enveloppe && a.enveloppe !== "livret" ? envNom(a.enveloppe) : "", a.plateforme, prenom(a.qui)].filter((x, i, L) => x && L.indexOf(x) === i).join(" · "))}</small></div></div>
  ${c.dette ? ficheCredit(a, c) : ficheBien(a, c)}
  <div class="duo">${bouton("Modifier", "actif-modifier", { cl: "creux", icone: "pencil", d: { v: a.id } })}${bouton("Supprimer", "actif-suppr", { cl: "creux rouge", icone: "trash-2", d: { v: a.id } })}</div></section>`;
}
// Une information, son montant, et son explication quand on la touche.
const fait = (nom, valeur, aide, cl = "") => `<details class="det"><summary><span>${nom}</span><b class="${cl}">${valeur}</b></summary><p>${aide}</p></details>`;
const signe = (g, p) => `${eur(g, { signe: true })}${p === null || p === undefined ? "" : ` (${pc(p)})`}`;

function ficheBien(a, c) {
  const g = G[c.groupe], p = position(a.id), parts = p.parts, Q = lignes("tout", "tous"), k = cle([p]), m = mots(a, c), simple = p.nature === "garanti" || c.id === "compte-courant", soldee = parts && !p.quantite;
  const r = periode([p], k), sc = parts ? serieCours(p, k) : null, serie = parts ? sc.serie : r.serie, ops = p.ops, total = somme(Q, (x) => x.valeur), pf = c.financier && portefeuilles(Q).find((x) => x.cle === p.portefeuille);
  const courbe = trajet(serie, { ton: sens(parts && r.g === null && serie.length > 1 ? serie[serie.length - 1].v - serie[0].v : r.g), cle: `${a.id}-${k}`, unite: parts, nom: parts ? prixDe(c) : "Valeur", haut: 170, repere: parts && sc.pru ? { v: sc.pru, nom: `acheté ${prixUnite(sc.pru)} en moyenne` } : null, points: parts ? sc.ops.filter((o) => ["achat", "vente"].includes(o.type) && o.prix).map((o) => ({ t: o.t, v: o.prix, type: o.type })) : [] });
  const taux = c.taux && placement(c.taux), vieux = vieuxPrix(p), part0 = serie.length > 1 && parts ? (serie[serie.length - 1].v / serie[0].v - 1) * 100 : null, unePart = parts && part0 !== null && serie[0].v > 0 && (r.p === null || Math.abs(r.p - part0) > 0.05 || soldee), meme = k === "achat" && p.latent !== null && r.g === p.latent;
  return `<div class="carte ac-valeur" data-suivi><div class="ac-total"><small>${soldee ? "Ligne vendue en entier" : parts ? (vieux ? `Valeur, au ${prixDu(p.prixJour)}` : "Valeur aujourd’hui") : simple ? "Montant" : "Valeur"}</small>${p.inconnue ? `<b class="tres-gros note" data-k="inconnu">Prix à compléter</b>` : `<b class="tres-gros" data-k="valeur" data-n="${p.valeur}"></b>`}${soldee ? (p.total === null ? "" : `<div class="ac-latent">${evolution(p.total, p.totalPct)}<small>${p.total >= 0 ? "gagné au total" : "perdu au total"}</small></div>`) : p.latent !== null && !simple ? `<div class="ac-latent">${evolution(p.latent, p.latentPct)}<small>${p.latent < 0 ? "ta perte" : "ton gain"} si tu vendais tout</small></div>` : ""}${p.inconnue ? bouton("Noter le prix du jour", "actif-prix", { icone: "pencil", d: { v: a.id } }) : vieux ? `<button class="p-lien ac-vieux" data-a="actif-prix" data-v="${h(a.id)}">Mettre le prix à jour</button>` : ""}</div><div class="s-lu" data-k="s-lu" data-libre="lu" aria-hidden="true"></div>
  ${simple && serie.length < 2 ? "" : `<div class="ac-courbe">${parts && serie.length > 1 ? `${r.g === null || soldee || meme ? "" : `<p class="ac-per"><b class="${sens(r.g)}">${gain(r)}</b> <span>${k === "achat" && (p.encaisse || p.revenus || p.frais) ? "depuis l’achat, ventes et revenus compris" : quand(r, k)}</span></p>`}${unePart || r.g === null || meme ? `<p class="ac-per petit"><span>${prixDe(c)} :</span> <b class="${part0 > 0.005 ? "plus" : part0 < -0.005 ? "moins" : "nul"}">${pc(part0)}</b> <span>${sc.complet ? quand({ g: 0, complet: true }, k) : `depuis le ${enLettres(sc.depuis)}`}</span></p>` : ""}` : simple && (r.g === 0 || r.raison === "interets") ? `<p class="ac-per"><b>Stable</b> <span>${quand({ g: 0, depuis: r.depuis, complet: r.complet, raison: r.raison }, k)}.${taux ? " Un livret ne baisse pas, ses intérêts tombent en fin d’année." : ""}</span></p>` : r.g !== null ? `<p class="ac-per"><b class="${sens(r.g)}">${gain(r)}</b> <span>${simple ? `d’intérêts ${k === "achat" ? "depuis le début" : quand(r, k)}` : quand(r, k)}</span></p>` : ""}${courbe || (simple ? "" : vide(a, r, k))}${courbe && parts ? `<p class="ac-source">${ico("info", 14)} ${a.ref ? "Prix de tes achats, de tes ventes et de tes mises à jour." : "Chaque point est un prix que tu as noté."}</p>` : ""}${barrePeriodes(k, periodesVues([p]))}</div>`}</div>
  ${taux ? livret(a, p, taux) : ""}
  <div class="duo">${bouton(soldee ? "J’en ai racheté" : m.achat, "mouvement", { icone: "plus", d: { v: a.id, t: "achat" }, off: false })}${soldee ? "" : bouton(m.vente, "mouvement", { cl: "creux", icone: "minus", d: { v: a.id, t: "vente" } })}</div>
  <div class="liste-gestes">${geste(m.prix, "refresh-cw", "actif-prix", a, p.prixJour ? `vu le ${enLettres(p.prixJour)}` : "")}${!m.revenu || c.id === "compte-courant" || c.id === "especes" ? "" : geste(m.revenu, "hand-coins", "mouvement", a, "", "revenu")}${parts || !c.financier ? geste("Frais payés", "receipt", "mouvement", a, "", "frais") : ""}</div>${rapportDe(a)}
  ${simple ? "" : `<div class="titre-bloc"><h2>${parts ? "Ma plus-value" : "Ce que j’ai gagné"}</h2></div><div class="carte dets">
  ${p.latent === null ? `<button class="det-manque" data-a="${soldee ? "mouvement" : p.cout === null ? "actif-achat" : "actif-prix"}" data-v="${h(a.id)}" data-t="achat">${ico("info", 18)}<span>${p.cout === null ? "Ajoute ton prix d’achat pour connaître ta plus ou moins-value." : "Ajoute le prix actuel pour connaître ta plus ou moins-value."}</span>${ico("chevron-right", 18)}</button>` : soldee ? "" : fait(p.latent < 0 ? "Perte en cours" : "Gain en cours", signe(p.latent, p.latentPct), "Ce que tu gagnerais ou perdrais en vendant tout aujourd’hui, avant impôts et frais. Tant que tu ne vends pas, ça bouge. On dit aussi « plus-value latente ».", sens(p.latent))}
  ${p.encaisse !== null && p.recupere ? fait("Gain déjà encaissé", signe(p.encaisse), parts ? "Le gain pris sur les parts que tu as vendues : prix de vente moins prix d’achat moyen." : "Ce que tu as retiré en plus de ce que tu avais mis.", sens(p.encaisse)) : ""}
  ${p.revenus ? fait(NOMS(a).revenu, eur(p.revenus, { signe: true }), "Tout ce que cette ligne t’a versé, sans rien vendre.", "plus") : ""}${p.frais ? fait("Frais payés", eur(-p.frais), "Les frais que tu as notés. Ils sont retirés du gain total.", "moins") : ""}
  ${p.total !== null && (p.encaisse || p.revenus || p.frais) ? fait("Gain total", signe(p.total, p.totalPct), "Gain en cours, gain encaissé et revenus reçus, moins les frais.", `fort ${sens(p.total)}`) : ""}</div>
  <div class="titre-bloc"><h2>Ma ligne</h2></div><div class="carte dets">
  ${parts ? fait("Quantité", qte(p.quantite), `${enParts(c) ? "Le nombre de parts que tu as" : "Ce que tu as"} aujourd’hui, après tes achats et tes ventes.`) + fait("Prix actuel", p.prix === null ? "à compléter" : prixUnite(p.prix), p.prixJour ? `Vu le ${enLettres(p.prixJour)}. Touche « ${m.prix} » pour le changer.` : `Touche « ${m.prix} » pour le noter.`) + (soldee ? "" : fait("Prix d’achat moyen", p.pru === null ? "à compléter" : prixUnite(p.pru), "La moyenne de tes prix d’achat, en tenant compte des quantités. Vendre ne la change pas.")) : ""}
  ${p.cout !== null && !soldee ? fait(parts ? "Coût des parts détenues" : "Ce que ça m’a coûté", eur(p.cout), parts ? "Ce que tu as payé pour les parts qu’il te reste." : "Ce que tu as mis, moins ce que tu as retiré.") : ""}${p.mise && p.mise !== p.cout ? fait("Total investi", eur(p.mise), "Tout ce que tu as mis depuis le début, ventes comprises.") : ""}
  ${p.recupere ? fait("Mise déjà récupérée", `${eur(p.recupere)}${p.mise ? ` (${pct(Math.round((p.recupere / p.mise) * 100))})` : ""}`, "Ce que tes ventes ont déjà remis sur ton compte.") : ""}
  ${total && !soldee && !p.inconnue && Q.some((x) => x.id === p.id) ? fait("Part de mes placements", pct((p.valeur / total) * 100), "Le poids de cette ligne dans tous tes placements, sans les logements ni les objets.") : ""}</div>`}
  ${pf ? `<button class="carte vers-pf" data-a="portefeuille" data-v="${h(pf.cle)}">${pastille("folder", g.serie, 44)}<span><b>${h(pf.nom)}</b><small>${h([pf.plateforme !== pf.nom ? pf.plateforme : "", pluriel(pf.positions.length, "ligne")].filter(Boolean).join(" · "))}</small></span><b>${eur(pf.valeur, { rond: true })}</b>${ico("chevron-right", 20)}</button>` : ""}
  ${contratSeul(a)}${c.groupe === "crypto" || (c.financier && enveloppeDe(a) === "cto") ? `<button class="carte vers-pf" data-a="fiscal">${pastille("landmark", g.serie, 44)}<span><b>Mes ventes et mon impôt de l’année</b><small>Titres et crypto réunis</small></span>${ico("chevron-right", 20)}</button>` : ""}
  ${journal(a, p, ops)}`;
}
// Un bien loué : le loyer du mois se confirme d'un doigt, puis ce que le bien rapporte, avec la définition à côté du chiffre.
const MOIS = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long" }), de = (x) => (/^[aeiouyéèêh]/i.test(x) ? `d’${x}` : `de ${x}`), an = (x) => `${pct(x, { d: 1 })} par an`;
export const loyersVus = (L) => L.map((x) => `<div class="loyer-l" data-k="lo-${h(x.actif)}-${x.mois}"><button data-a="loyer-recu" data-v="${h(x.actif)}" data-t="${x.mois}">${ico("circle-check", 20)}<span>J’ai reçu ${eur(x.montant)}<small>Loyer ${de(MOIS(x.mois))}, ${h(x.nom)}</small></span></button><button class="lien" data-a="loyer-passer" data-v="${h(x.actif)}" data-t="${x.mois}" aria-label="Passer le loyer ${de(MOIS(x.mois))}, ${h(x.nom)}">Passer</button></div>`).join("");
function rapportDe(a) {
  const r = rendementLoyer(a, auj()); if (!r) return ""; const L = loyersAttendus([a], auj()), manque = (action, t) => `<button class="det-manque" data-a="${action}" data-v="${h(a.id)}">${ico("info", 18)}<span>${t}</span>${ico("chevron-right", 18)}</button>`, DE = { mois: "ton loyer du mois, sur un an", notes: "les loyers que tu as notés ces 12 derniers mois" }, CH = { mois: "tes charges du mois, sur un an", notes: "les frais que tu as notés ces 12 derniers mois" };
  return `${L.length ? `<div class="titre-bloc"><h2>${L.length > 1 ? "Loyers à confirmer" : "Loyer à confirmer"}</h2></div><div class="liste-gestes">${loyersVus(L)}</div>` : ""}<div class="titre-bloc"><h2>Ce qu’il rapporte</h2></div><div class="carte dets">
  ${r.loyersDe ? "" : manque("actif-modifier", "Donne ton loyer par mois pour connaître ton rendement.")}${r.base === null ? manque("actif-achat", "Ajoute ce que le bien t’a coûté pour connaître ton rendement.") : ""}
  ${r.brut === null ? "" : fait("Rendement brut", an(r.brut), `${eur(r.loyers)} de loyers sur un an, divisés par ${eur(r.base)}. Je prends ${DE[r.loyersDe]}.`, "fort")}${r.net !== null ? fait("Rendement net", an(r.net), `${eur(r.loyers)} de loyers, moins ${eur(r.charges)} de charges, divisés par ${eur(r.base)}. Je prends ${CH[r.chargesDe]}.`, "fort") : r.brut === null ? "" : manque("actif-modifier", "Donne tes charges par mois pour le rendement net.")}</div>
  ${r.brut === null ? "" : `<p class="aide">${ico("info", 16)} <span>Brut : un an de loyers, divisé par le prix d’achat et les travaux. Net : la même chose, charges retirées. Avant crédit et impôts.</span></p>`}`;
}
// Le compte où le dernier loyer est arrivé. Sans lui, l'appli prend le seul compte, ou demande.
const compteLoyer = (a) => { const l = opsDe(a).filter((o) => o.t === "revenu").at(-1)?.lie?.find((x) => x.t === "actif" || x.t === "op"); return l ? (l.t === "actif" ? l.id : l.actif) : null; };
const gesteLoyer = (x) => { const a = trouver(x.actif), c = compteLoyer(a); return { type: "revenu", actif: x.actif, montant: x.montant, date: x.date, ...(c && trouver(c) ? { argent: c } : {}) }; };
const demanderLoyer = (x) => { ouvrirOp(trouver(x.actif), "revenu"); O.montant = x.montant; O.d = x.date; rendre(); };
const geste = (t, icone, action, a, sous = "", op) => `<button data-a="${action}" data-v="${h(a.id)}"${op ? ` data-t="${op}"` : ""}>${ico(icone, 20)}<span>${t}${sous ? `<small>${sous}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`;
const vide = (a, r, k) => `<div class="ac-vide"><p>${ico("chart-line", 18)}<span><b>${pourquoiVide(r)}.</b> ${r.raison === "date" ? "Dis-moi quand tu l’as acheté et la courbe part de là." : "La courbe se dessine à chaque prix que tu notes."}</span></p>${r.raison === "date" ? bouton("Ajouter la date d’achat", "actif-date", { cl: "creux", large: false, d: { v: a.id } }) : ""}</div>`;

// Un livret : ce qu'il rapporte et la place qu'il reste.
function livret(a, p, t) {
  const plein = t.plafond ? (p.valeur / (t.plafond * 100)) * 100 : null, reste = t.plafond ? t.plafond * 100 - p.valeur : null;
  return `<div class="carte livret"><div class="deux-c"><span><small>Taux</small><b>${t.taux === null ? "à vérifier" : pct(t.taux, { d: 2 })}</b></span><span><small>Rapporte par an</small><b>${t.taux === null ? "–" : `≈ ${eur(Math.round((Math.min(p.valeur, (t.plafond || Infinity) * 200) * t.taux) / 100), { rond: true })}`}</b></span></div>
  ${plein === null ? "" : `<div class="li-place"><p><b>${reste > 0 ? `Encore ${eur(reste, { rond: true })} de place` : "Plafond atteint"}</b><small>sur ${eur(t.plafond * 100, { clair: true })}</small></p>${barre(plein, { cl: plein >= 100 ? "pleine" : "verte", nom: `${Math.min(100, Math.round(plein))} % du plafond` })}${reste < 0 ? `<small>${p.revenus && p.valeur - p.revenus <= t.plafond * 100 ? "Au-dessus du plafond grâce à tes intérêts, c’est normal. Tu ne peux simplement plus verser." : "Tu es au-dessus du plafond des versements. Seuls les intérêts peuvent le dépasser : vérifie le montant."}</small>` : ""}</div>`}
  <details class="det"><summary><span>Comment ça marche ?</span></summary><p>${h(t.phrase)} ${h(t.impot)}${t.conditions ? ` ${h(t.conditions)}` : ""}</p></details></div>`;
}
function ficheCredit(a, c) {
  const f = finCredit(a.valeur || 0, a.mensualite, a.taux);
  return `<div class="carte ac-valeur"><div class="ac-total"><small>Il reste à payer</small><b class="tres-gros" data-n="${a.valeur || 0}"></b></div>
  ${a.emprunte > 0 && a.valeur <= a.emprunte ? `<div class="cr-part">${barre((1 - a.valeur / a.emprunte) * 100, { cl: "verte", nom: "Part déjà remboursée" })}<small><b>${pct(Math.floor((1 - a.valeur / a.emprunte) * 100))} remboursé</b> sur ${eur(a.emprunte)} empruntés</small></div>` : ""}
  ${f.jamais ? `<p class="aide alerte">${ico("triangle-alert", 16)} À ce rythme, ta mensualité ne couvre pas les intérêts : le reste ne baisse pas. Vérifie les montants, puis parles-en à ton organisme.</p>` : f.mois ? `<p class="cr-fin">${ico("flag", 20)}<span>Terminé vers <b>${f.fin.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b><small>encore ${pluriel(f.mois, "mensualité")}, si rien ne change</small></span></p>` : `<button class="det-manque" data-a="actif-modifier" data-v="${h(a.id)}">${ico("info", 18)}<span>Ajoute la mensualité et je te dis quand ce sera fini.</span>${ico("chevron-right", 18)}</button>`}</div>
  <div class="duo">${bouton("J’ai remboursé", "credit-rembourser", { icone: "check", d: { v: a.id } })}${bouton("Mettre à jour", "actif-prix", { cl: "creux", icone: "refresh-cw", d: { v: a.id } })}</div>
  <div class="carte dets">${a.mensualite ? fait("Mensualité", eur(a.mensualite), "Ce que tu rembourses chaque mois, intérêts compris.") : ""}${a.taux !== null && a.taux !== undefined ? fait("Taux", pct(a.taux, { d: 2 }), "Le prix de ce crédit, par an.") : ""}${f.interets ? fait("Intérêts encore à payer", `≈ ${eur(f.interets, { rond: true })}`, "Une estimation, sans l’assurance ni les frais. Rembourser plus tôt la fait baisser, parfois avec des frais.") : ""}${a.mensualite ? fait("Par an", eur(a.mensualite * 12), "Douze mensualités.") : ""}</div>`;
}

// --- achats et ventes -----------------------------------------------------------------------------------------
const ICONE = { achat: "plus", vente: "minus", revenu: "hand-coins", frais: "receipt" };
function journal(a, p, ops) {
  const m = mots(a), gains = gainsVentes(ops, p.parts), L = ops.filter((o) => p.parts || !o.initial || o.d || o.montant !== null).reverse(), vus = S.ops ? L : L.slice(0, 6);
  return `<div class="titre-bloc"><h2>${m.titre}</h2><span>${L.length ? pluriel(L.length, "mouvement") : ""}</span></div>${L.length ? `<div class="carte liste journal">${vus.map((o) => { const x = gains[o.id]; return `<button class="actif" data-k="${h(o.id)}" data-a="mv-voir" data-v="${h(a.id)}" data-op="${h(o.id)}"><i class="jo ${o.t}">${ico(ICONE[o.t], 18)}</i><span><b>${NOMS(a, o)[o.t]}</b><small>${o.d ? enBref(o.d) : "date à compléter"}${o.q && o.prix ? ` · ${qte(o.q)} × ${prixUnite(o.prix)}${fraisOp(o) > 0 ? `, ${eur(fraisOp(o))} de frais` : ""}` : ""}</small></span><span class="a-v"><b>${o.montant === null ? (p.parts ? "prix ?" : "montant ?") : eur(o.t === "frais" || (o.t === "vente" && !p.parts) ? -o.montant : o.montant)}</b>${x !== undefined && x !== null ? `<small class="${sens(x)}">${eur(x, { signe: true })}</small>` : ""}</span></button>`; }).join("")}</div>${L.length > 6 ? bouton(S.ops ? "Réduire" : `Voir les ${L.length} mouvements`, "mv-tous", { cl: "creux" }) : ""}` : `<p class="aide">${p.parts ? "Note tes achats et tes ventes : je calcule ton prix moyen et ton gain tout seul." : `Rien de noté pour l’instant. Touche « ${m.achat} » la prochaine fois.`}</p>`}`;
}

// Une vente de crypto : contre quoi ? C'est ce qui décide si elle compte dans le seuil de l'année.
const CONTRE_QUOI = [["euros", "Des euros"], ["paiement", "Un achat payé avec"], ["echange", "Une autre crypto"], ["non", "Simple transfert"]];
const contreQuoi = () => !O.crypto || !["achat", "vente"].includes(O.t) || O.initial ? "" : O.t === "achat" ? inter("mv-recu", O.contre === "echange", "Reçu contre une autre crypto", { aide: "Ce n’est pas de l’argent nouveau" })
  : `<div class="champ"><span class="et">Contre quoi ?</span><div class="puces">${CONTRE_QUOI.map(([v, t]) => `<button class="puce ${O.contre === v ? "on" : ""}" data-a="mv-contre" data-v="${v}" aria-pressed="${O.contre === v}">${t}</button>`).join("")}</div><small>${!O.contre ? "Dis-le-moi pour savoir si elle compte dans tes ventes de l’année." : O.contre === "euros" || O.contre === "paiement" ? "Compte dans tes ventes crypto de l’année." : "Ne compte pas dans tes ventes crypto de l’année."}</small></div>${O.t === "vente" && !O.id && O.contre === "echange" && autresCryptos().length ? `<div class="champ mv-vers"><span class="et">Contre laquelle ?</span><div class="puces">${[...autresCryptos().map((a) => [a.id, a.nom]), ["ailleurs", "Pas dans ma liste"]].map(([v, t]) => `<button class="puce ${O.vers === v ? "on" : ""}" data-a="mv-vers" data-v="${h(v)}" aria-pressed="${O.vers === v}">${h(t)}</button>`).join("")}</div></div>${O.vers && O.vers !== "ailleurs" ? champ("Combien en as-tu reçu ?", `<span class="euro nu"><input inputmode="decimal" autocomplete="off" value="${h(O.trecu)}" placeholder="0" data-i="mv-recu-q" data-nombre></span>`) : ""}` : ""}`;

// --- noter un mouvement ------------------------------------------------------------------------------------------
const O = {};
// L'argent d'en face : le compte choisi, et son vrai solde s'il manque.
const A = { argent: null, solde: null }, CHAMPS = { q: "quantite", prix: "prix", montant: "montant" }, CHIFFRES = ["q", "prix", "montant"];
const argentDit = () => ({ ...(A.argent ? { argent: A.argent } : {}), ...(A.solde === null ? {} : { solde: A.solde }) });
const autresCryptos = () => E.actifs.filter((a) => a.id !== O.v && classeDe(a).groupe === "crypto" && a.classe !== "nft");
// Le geste à simuler. null : l'achat de départ, ou un échange sans l'autre crypto. Ceux-là gardent leur chemin direct.
function gesteOp() {
  const actif = O.v, o = O.id && trouver(actif)?.ops?.find((x) => x.id === O.id), y = O.source;
  if (O.id) { if (!o || o.initial || (O.contre || null) !== y.contre) return null; const L = O.libre ? (CHIFFRES.some((k) => O[k] !== y[k]) ? CHIFFRES : []) : O.montant !== y.montant ? ["montant"] : []; return { type: "corriger", actif, op: O.id, ...Object.fromEntries(L.map((k) => [CHAMPS[k], O[k]])), ...(O.d && O.d !== y.d ? { date: O.d } : {}), ...(O.cout !== y.cout ? { cout: O.cout } : {}), ...argentDit() }; }
  const g = { type: O.t, actif, date: O.d || auj(), montant: O.montant, ...(O.libre ? { quantite: O.q, prix: O.prix } : {}), ...(O.cout !== null && !O.parts && O.t === "vente" ? { cout: O.cout } : {}) };
  if (O.contre === "echange") return O.t === "vente" && autresCryptos().some((x) => x.id === O.vers) ? { ...g, type: "echange", contre: O.vers, ...(O.recu > 0 ? { recu: O.recu } : {}) } : null;
  return { ...g, ...(O.t === "vente" && O.contre === "paiement" ? { contre: "paiement" } : O.t === "vente" && O.contre === "non" ? { contre: "non", argent: "rien" } : argentDit()) };
}
// Une ligne sans nombre de parts : seul le coût de la part vendue dit le gain. Facultatif, et jamais deviné.
const euros_ = (a) => O.t === "vente" && !O.parts && unTitre(classeDe(a));
const pret = () => O.montant !== null && O.montant >= 0 && (!O.libre || O.q > 0);
function ouvrirOp(a, t, o) {
  A.argent = A.solde = null;
  const parts = aParts(a), libre = parts && ["achat", "vente"].includes(t);
  Object.assign(O, { coupe: false, v: a.id, t, id: o?.id || null, initial: !!o?.initial, d: o ? o.d : auj(), q: o?.q ?? null, prix: o ? o.prix ?? null : libre ? a.prix ?? null : null, montant: o?.montant ?? null, cout: o?.cout ?? null, tape: {}, ordre: [], frais: Math.max(0, (o && fraisOp(o)) || 0), tq: o?.q ? quantite(o.q) : "", parts, libre, crypto: classeDe(a).groupe === "crypto", contre: o?.contre || (t === "vente" && !o?.auto && !(o && a.classe === "nft") ? "euros" : null), vers: null, recu: null, trecu: "" }); O.source = { q: O.q, prix: O.prix, montant: O.montant, d: O.d, contre: O.contre || null, cout: O.cout }; ouvrir("mv", feuilleOp, { sur: () => ({ actif: O.v, ligne: O.id }) });
}
const brouillon = () => ({ d: O.d || null, t: O.t, q: O.libre ? O.q : null, prix: O.libre ? O.prix : null, montant: O.montant, ...(O.cout !== null && !O.parts && O.t === "vente" ? { cout: O.cout } : {}), ...(O.crypto && ["achat", "vente"].includes(O.t) ? { contre: O.contre || undefined } : {}) });
const essayer = () => { const a = trouver(O.v); return O.id ? modifierOp(a, O.id, brouillon()) : ajouterOp(a, { id: id(), ...brouillon() }); };
function apercu(a) {
  if (O.montant === null || (O.libre && !(O.q > 0))) return ""; const r = essayer(); if (!r.ok) return `<p class="aide alerte">${ico("triangle-alert", 16)} ${h(r.erreur)}</p>`;
  const x = etatDe(a), y = etatDe(r.a);
  if (O.id) return ""; const t = O.t === "vente" && O.parts && y.encaisse !== null ? `Tu encaisses ${eur(O.montant)}, dont <b class="${sens(y.encaisse - x.encaisse)}">${eur(y.encaisse - x.encaisse, { signe: true })}</b> de ${y.encaisse < x.encaisse ? "perte" : "gain"}. ${y.q ? `Il te restera ${qte(y.q)}.` : "Tu auras tout vendu."}` : O.t === "achat" && O.parts && y.pru ? (x.pru && Math.abs(x.pru - y.pru) > 0.5 ? `Ton prix d’achat moyen passera de ${prixUnite(x.pru)} à <b>${prixUnite(y.pru)}</b>.` : `Tu en auras ${qte(y.q)}.`) : euros_(a) && O.cout !== null ? `Tu encaisses ${eur(O.montant)}, dont <b class="${sens(O.montant - O.cout)}">${eur(O.montant - O.cout, { signe: true })}</b> de ${O.montant < O.cout ? "perte" : "gain"}.` : y.valeur !== x.valeur ? `Cette ligne passera à <b>${eur(y.valeur)}</b>.` : "";
  return t ? `<p class="op-dit">${ico("lightbulb", 18)}<span>${t}</span></p>` : "";
}
// Ce qui ressemble à une erreur de frappe : on pose la question une fois, on n'enregistre pas en silence.
export const enorme = (avant, v, parts) => !!avant && v !== null && v !== undefined && (parts ? Math.abs(v / avant - 1) > 0.6 : v > 0 && Math.abs(v - avant) > 10000 && (v > avant * 5 || v < avant / 5));
const placeSur = (a) => { const t = classeDe(a).taux && placement(classeDe(a).taux); return t?.plafond ? t.plafond * 100 - mesurer(a).valeur : null; };
function doutes(a) {
  const D = [], jours = a.maj && O.d ? Math.abs(new Date(O.d) - new Date(a.maj)) / 864e5 : 999;
  if (!O.id && opsDe(a).some((o) => o.t === O.t && o.d === O.d && o.montant === O.montant && (o.q ?? null) === (O.q ?? null))) D.push("Tu as déjà noté exactement le même mouvement ce jour-là.");
  if (O.libre && O.prix && jours < 32 && enorme(a.prix, O.prix, true)) D.push(`Tu notes ${prixUnite(O.prix)} l’unité, alors que le dernier prix connu est ${prixUnite(a.prix)}.`);
  const place = !O.id && O.t === "achat" ? placeSur(a) : null; if (place !== null && O.montant > place) D.push(`${classeDe(a).nom} : ${place > 0 ? `il ne reste que ${eur(place)} de place avant le plafond` : "le plafond est déjà atteint"}. La banque refuserait ce versement.`);
  return D;
}
// La même ligne deux fois, ou un contrat noté en entier et aussi ligne par ligne : l'argent compterait double.
const GLOBAL = { pea: "pea", "pea-pme": "pea", cto: "cto", "assurance-vie": "assurance-vie", capitalisation: "assurance-vie", "assurance-vie-lux": "assurance-vie" }, plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function doublons(n, L = E.actifs) {
  const moi = E.personnes[0]?.id, ici = L.filter((a) => a.id !== n.id && (a.qui || moi) === (n.qui || moi) && (!plat(a.plateforme) || !plat(n.plateforme) || plat(a.plateforme) === plat(n.plateforme)) && (mesurer(a).valeur > 0)), c = classeDe(n), g = GLOBAL[c.id];
  const memes = ici.filter((a) => a.classe === n.classe && (["bitcoin", "ethereum"].includes(c.id) || (a.ref && n.ref && a.ref.code === n.ref.code) || (plat(a.nom) === plat(n.nom) && !!plat(n.nom))));
  if (memes.length) return [`Tu as déjà « ${memes[0].nom} ». Si c’est la même ligne, ouvre-la et touche « ${mots(memes[0]).achat} » : sinon elle comptera deux fois.`];
  const double = g ? ici.find((a) => !GLOBAL[a.classe] && a.enveloppe === g) : ici.find((a) => GLOBAL[a.classe] && GLOBAL[a.classe] === n.enveloppe); if (!double) return [];
  return [g ? `Tu as déjà des lignes dans ce contrat, comme « ${double.nom} ». Le montant global et le détail compteraient deux fois.` : `Tu as déjà « ${double.nom} » en montant global. Si cette ligne est dedans, elle compterait deux fois.`];
}
const enFace = () => { const g = pret() && O.contre !== "paiement" && O.contre !== "non" && gesteOp(); if (!g || (O.id && !A.argent)) return ""; const s = essai(g); return champArgent(s, ["achat", "frais"].includes(O.t) ? -1 : 1, { solde: A.solde, choisi: A.argent }); };
// --- plafonds : un livret se bloque à son plafond, sauf si la personne dit que ses intérêts le font dépasser. Un PEA bloque ce qu'on a versé, jamais ce qu'il vaut.
const plafond = (a) => plafondDe(a, E.actifs, E.personnes[0]?.id), court = (c) => eur(c, { clair: true }), solde = (a) => { const l = plafond(a); return l?.sur === "solde" && !aParts(a) ? l : null; };
const bloque = (el, v, max) => { if (!(v > max)) return [v, false]; el.value = saisie(max); vibrer(12); return [max, true]; };
const arret = (p, coupe, action) => (coupe ? `<p class="aide alerte" role="status">${ico("info", 16)}<span>${p.autres ? `Avec ton autre ligne ${h(p.nom)}, il reste ${court(p.max)} jusqu’au plafond de ${court(p.legal)}.` : `${h(p.nom)} : ${p.sur === "solde" ? "le plafond est de" : "tu ne peux pas verser plus de"} ${court(p.legal)}.`} J’ai bloqué là.</span></p>${action ? `<button class="lien" data-a="${action}">C’est plus, avec les intérêts</button>` : ""}` : "");
const auMax = (p, v, action) => (p.max > 0 && (v ?? 0) < p.max ? `<div class="puces"><button class="puce" data-a="${action}">Au plafond : ${court(p.max)}</button></div>` : "");
// Ce qu'on peut encore verser ici. En corrigeant un versement, sa propre somme redevient libre.
const aVerser = (a) => { if (!a || O.t !== "achat" || O.libre || O.parts) return null; const l = plafond(a); if (!l || (l.sur === "versements" && (a.cout ?? null) === null)) return null; const n = (O.id && opsDe(a).find((o) => o.id === O.id)?.montant) || 0; return { ...l, place: Math.max(0, l.max - (l.dedans - n)) }; };
const placeDite = (l) => `<p class="aide ${O.coupe || !l.place ? "alerte" : ""}" role="status">${ico("info", 16)}<span>${l.place ? `${O.coupe ? "J’ai bloqué là : il" : "Il"} reste ${court(l.place)} de place avant le plafond de ${court(l.legal)}.` : `${h(l.nom)} : le plafond de ${court(l.legal)} est atteint, tu ne peux plus verser. Les intérêts, eux, se notent avec « Intérêts reçus ».`}</span></p>${l.place && l.sur === "solde" && O.montant !== l.place ? `<div class="puces"><button class="puce" data-a="mv-plein">Jusqu’au plafond : ${court(l.place)}</button></div>` : ""}`;
function feuilleOp() {
  const a = trouver(O.v); if (!a) return feuille("Mouvement", ""); const l = aVerser(a), m = mots(a), titres = { achat: m.achat, vente: m.vente, revenu: m.revenu || "Argent reçu", frais: "Frais payés" };
  return feuille(O.id ? `${NOMS(a, { initial: O.initial })[O.t]}${O.d ? ` du ${enLettres(O.d)}` : ""}` : titres[O.t], `${champ("Quand ?", `<input class="saisie ac-date" type="date" max="${auj()}" value="${O.d || ""}" data-i="mv-d">`, O.initial && !O.d ? "Avec la date, je peux calculer ton gain sur chaque période." : "")}
  ${O.libre ? `${champ(enParts(classeDe(a)) ? "Combien de parts ?" : "Combien ?", `<span class="euro nu"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${h(O.tq)}" placeholder="0" data-i="mv-q" data-nombre ${O.id ? "" : "data-focus"}></span>`)}${O.t === "vente" && !O.id && a.quantite > 0 ? `<div class="puces"><button class="puce ${O.q === a.quantite ? "on" : ""}" data-a="mv-tout">Tout vendre (${qte(a.quantite)})</button><button class="puce" data-a="mv-moitie">La moitié</button></div>` : ""}<div class="deux">${champ(prixDe(classeDe(a)), montant("mv-prix", O.prix, { fin: 8, nom: prixDe(classeDe(a)) }))}${champ("Montant total", montant("mv-montant", O.montant, { nom: "Montant total" }))}</div><p class="aide">${O.frais ? `Dont <b>${eur(O.frais)} de frais</b> : c’est l’écart entre le total et quantité × prix.` : "Deux suffisent, je calcule le troisième. Si tu donnes les trois, l’écart est compté comme des frais."}</p>` : `${champ("Combien ?", montant("mv-montant", O.montant, { gros: true, focus: !O.id && l?.place !== 0 }))}${l ? placeDite(l) : ""}${euros_(a) ? champ("Cette part t’avait coûté combien ?", montant("mv-cout", O.cout, { nom: "Coût de la part vendue" }), "Facultatif. Avec cette somme, je calcule ton gain ou ta perte sur la vente.") : ""}`}
  ${contreQuoi()}${enFace()}${apercu(a)}`, { pied: bouton(O.id ? "Enregistrer" : "C’est noté", "mv-ok") + (O.id ? bouton("Supprimer ce mouvement", "mv-suppr", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
// La dernière ligne d'un PEA change de banque : la date d'ouverture et le total versé la suivent (suivreContrat).
const poser = (a) => maj(() => { const i = E.actifs.findIndex((x) => x.id === a.id), un = E.personnes[0]?.id, cle = i < 0 ? null : clePortefeuille(E.actifs[i], un); if (i < 0) E.actifs.push(a); else E.actifs[i] = a; if (cle) suivreContrat(E, cle, a); noterPatrimoine(); });
// Ce que la personne tape reste ce qu'elle a tapé. Le reste se recalcule à chaque chiffre : la quantité jamais, l'écart devient des frais.
function toucher(k, v) {
  O.tape[k] = v; O.ordre = [...O.ordre.filter((x) => x !== k), k]; const T = O.tape, S = O.source, vente = O.t === "vente", dit = (x) => x in T, f0 = O.id ? Math.max(0, fraisOp({ ...S, t: O.t }) || 0) : 0; let x;
  if (O.id) { const q = dit("q") ? T.q : S.q, prix = dit("prix") ? T.prix : S.prix, suit = q > 0 && prix !== null ? Math.round(q * prix) + (vente ? -f0 : f0) : null; x = chiffrerOp({ q, prix, montant: dit("montant") ? T.montant : CHIFFRES.some((y) => T[y] === null) ? null : suit }, O.ordre, vente); }
  else x = chiffrerOp({ q: T.q, montant: T.montant, prix: dit("prix") ? T.prix : dit("q") && dit("montant") ? null : S.prix }, O.ordre, vente); // le prix proposé cède dès que la personne donne les deux autres
  for (const n of CHIFFRES) O[n] = T[n] === null ? null : x[n]; O.frais = CHIFFRES.some((n) => O[n] === null) ? 0 : x.frais;
  if (!dit("q")) O.tq = O.q === null ? "" : quantite(O.q); rendre();
}

// --- mettre à jour un prix, une valeur, une date --------------------------------------------------------------------
const P = {};
function feuillePrix() {
  const a = trouver(P.v); if (!a) return feuille("Prix", ""); const lim = solde(a), c = classeDe(a), parts = aParts(a), m = mots(a, c), avant = parts ? a.prix : a.valeur, jour = a.maj, dif = P.x === null || P.x < 0 || avant === null || avant === undefined ? null : P.x - avant, demande = !c.dette && !parts && P.x !== null && dif && verserOuGagner(a, P.x, auj()) === "demander";
  return feuille(c.dette ? "Ce qu’il reste à payer" : m.prix, `<p class="doux">${h(a.nom)}${avant ? `, ${parts ? "dernier prix" : "dernière valeur"} : <b>${parts ? prixUnite(avant) : eur(avant)}</b>${jour ? ` le ${enLettres(jour)}` : ""}` : ""}</p>${montant("prix-x", P.x, { gros: true, focus: true, fin: parts ? 8 : 0, nom: m.prix })}${lim ? arret(lim, P.coupe, "prix-interets") + auMax(lim, P.x, "prix-plein") : ""}${P.x < 0 ? `<p class="aide alerte">${ico("triangle-alert", 16)} Un montant négatif ne se note pas ici.</p>` : ""}
  ${dif && !demande && !c.dette ? `<p class="op-dit">${ico(dif > 0 ? "trending-up" : "trending-down", 18)}<span><b class="${sens(dif)}">${parts ? `${pc((dif / avant) * 100)}` : eur(dif, { signe: true })}</b> depuis la dernière fois${parts ? `. Ta ligne vaut maintenant ${eur(Math.round(a.quantite * P.x))}.` : verserOuGagner(a, P.x, auj()) === "versement" ? `, compté comme un ${dif > 0 ? "versement" : "retrait"}.` : ", compté comme un gain."}</span></p>` : ""}
  ${demande ? `<div class="champ"><span class="et">${eur(Math.abs(dif))} de ${dif > 0 ? "plus" : "moins"} : ça vient d’où ?</span>${segments("prix-ou", dif > 0 ? [["versement", "J’ai ajouté de l’argent"], ["gain", "Ça a pris de la valeur"]] : [["versement", "J’ai retiré de l’argent"], ["gain", "Ça a baissé"]], P.ou, { nom: "Origine de la différence" })}<small>Un versement n’est jamais compté comme un gain.</small></div>` : ""}`, { pied: bouton("Enregistrer", "prix-ok") });
}
// Le prix d'achat a sa propre feuille : on ne le confond plus avec le prix du jour.
const H = {};
const opAchat = (a) => { const L = opsDe(a).filter((o) => o.t === "achat"), vide = (o) => (aParts(a) ? o.prix : o.montant) === null || (aParts(a) ? o.prix : o.montant) === undefined; return L.find(vide) || L.find((o) => o.initial) || L[0]; };
function feuilleAchat() {
  const a = trouver(H.v); if (!a) return feuille("Prix d’achat", ""); const c = classeDe(a), parts = aParts(a), q = opAchat(a)?.q ?? a.quantite;
  return feuille(parts ? "Combien tu l’as payé ?" : "Ce que ça t’a coûté", `<p class="doux">${h(a.nom)}${parts ? `, ${qte(q)}${enParts(c) ? ` part${q > 1 ? "s" : ""}` : ""}` : ""}. C’est le prix du jour de l’achat, pas celui d’aujourd’hui.</p>
  ${parts ? `<div class="deux">${champ(enParts(c) ? "Prix d’une part, à l’achat" : "Prix à l’unité, à l’achat", montant("achat-x", H.x, { focus: true, fin: 8, nom: "Prix d’achat à l’unité" }))}${champ("Ou montant total payé", montant("achat-t", H.t, { nom: "Montant total payé" }))}</div>` : montant("achat-t", H.t, { gros: true, focus: true, nom: "Ce que ça t’a coûté" })}
  <p class="aide">${ico("info", 16)} Tu le trouves sur ton relevé, souvent sous le nom « prix de revient » ou « PRU ».</p>`, { pied: bouton("Enregistrer", "achat-ok") });
}
const D = {};
const feuilleDate = () => { const a = trouver(D.v); return feuille("Depuis quand ?", `<p class="doux">La date d’achat de ${h(a?.nom || "cette ligne")}. Une date approchée suffit, je calcule ton gain à partir de là.</p>${champ("Acheté le", `<input class="saisie ac-date" type="date" max="${auj()}" value="${D.d || ""}" data-i="date-x">`)}`, { pied: bouton("Enregistrer", "date-ok") }); };
const R = {};
const gesteCredit = () => ({ type: "credit", actif: R.v, montant: R.x, ...(R.mode === "plus" ? { anticipe: true } : { ...(R.taux > 0 || R.taux === 0 ? { taux: R.taux } : {}), ...(R.reste !== null ? { reste: R.reste } : {}) }), ...argentDit() });
function feuilleRembourser() {
  const a = trouver(R.v); if (!a) return feuille("J’ai remboursé", ""); const s = R.x > 0 ? essai(gesteCredit()) : null, du = s?.ok && s.lignes.find((l) => l.cle === "du"), sansTaux = R.mode === "mois" && (a.taux === null || a.taux === undefined);
  return feuille("J’ai remboursé", `${segments("remb-mode", [["mois", "Ma mensualité"], ["plus", "Une somme en plus"]], R.mode, { nom: "Ce que j’ai remboursé" })}${montant("remb-x", R.x, { gros: true, focus: true, nom: "Montant remboursé" })}
  ${sansTaux ? `<p class="aide">${ico("info", 16)} Une mensualité paie aussi des intérêts. Il me faut le taux, ou ce qu’il reste à payer d’après ta banque.</p><div class="deux">${champ("Taux par an", `<span class="euro"><input inputmode="decimal" autocomplete="off" value="${h(R.tt)}" placeholder="0" data-i="remb-taux" data-nombre aria-label="Taux par an"><b>%</b></span>`)}${champ("Ou reste à payer", montant("remb-reste", R.reste, { nom: "Reste à payer" }))}</div>` : ""}
  ${s ? champArgent(s, -1, { solde: A.solde, choisi: A.argent }) : ""}${du ? `<p class="op-dit">${ico("flag", 18)}<span>Il resterait <b>${eur(du.apres)}</b>${du.apres ? "" : ". Bravo, c’est fini"}.${du.note ? ` ${h(du.note)}` : ""}</span></p>` : ""}`, { pied: bouton("C’est noté", "remb-ok") });
}

// --- modifier, ou créer -------------------------------------------------------------------------------------------------
const F = {};
const ENV_CLASSE = { derives: ["cto", "autre"], obligations: ["cto", "assurance-vie", "per", "autre"], monetaire: ["cto", "assurance-vie", "per", "autre"], pea: ["pea"], "pea-pme": ["pea"], cto: ["cto"], "assurance-vie-lux": ["assurance-vie"], pel: [] };
export const envPossibles = (c) => ENV_CLASSE[c.id] || ({ bourse: ["pea", "cto", "assurance-vie", "per", "autre"], assurance: ["assurance-vie", "per", "autre"], crypto: ["crypto", "autre"], metaux: ["metaux", "cto", "autre"] })[c.groupe] || (["scpi", "opci"].includes(c.id) ? ["scpi", "assurance-vie", "autre"] : []);
const negatif = (a) => (F.mode === "quantite" && !classeDe(a).dette ? ["quantite", "prix", "prixAchat"] : ["valeur", "cout", "mensualite", "taux", "emprunte", "loyer", "charges"]).some((k) => a[k] < 0);
function fiche() {
  const a = F.a, c = classeDe(a), suivi = !!a.ops?.length, par = F.mode === "quantite" && !c.dette, x = mesurer(suivi ? a : enMode(a, par ? "quantite" : "valeur")), g = G[c.groupe], taux = c.taux && placement(c.taux), env = envPossibles(c), lim = plafond(a), bout = lim?.sur === "solde", logement = c.groupe === "immobilier" && !c.financier && c.id !== "sci";
  return feuille(F.neuf ? h(a.nom || c.nom) : "Modifier", `<div class="fiche-tete">${pastille(c.icone, g.serie, 52)}<div><small>${c.dette ? "Reste à rembourser" : "Valeur"}</small><b class="gros">${eur(x.valeur)}</b>${x.gain !== null ? evolution(x.gain, x.pct) : ""}</div></div>
  ${champ("Nom", texte("ac-nom", a.nom, { ph: c.nom, max: 60 }))}
  ${suivi ? `<p class="aide">${ico("info", 16)} ${aParts(a) ? "La quantité et le prix d’achat viennent de tes achats et ventes : touche un mouvement dans la fiche pour le corriger." : "Le total versé vient de tes mouvements : touche-en un dans la fiche pour le corriger."}</p>` : c.dette || bout || (logement && F.mode === "valeur") ? "" : segments("ac-mode", [["valeur", "Un montant"], ["quantite", "Quantité × prix"]], F.mode, { nom: "Façon de saisir" })}
  ${suivi ? "" : par ? `<div class="deux">${champ(c.unite ? `Combien (${c.unite})` : "Combien j’en ai", `<input class="saisie" inputmode="decimal" value="${quantite(a.quantite)}" placeholder="0" data-i="ac-quantite" data-nombre ${F.neuf ? "data-focus" : ""}>`)}${champ("Prix actuel, à l’unité", montant("ac-prix", a.prix, { ph: "Facultatif", fin: 8 }))}</div>${champ("Prix d’achat, à l’unité", montant("ac-achat", a.prixAchat, { ph: "Facultatif", fin: 8 }), "Pour connaître ta plus ou moins-value.")}${x.sansPrix ? `<p class="aide">${ico("info", 16)} ${a.prixAchat ? "Sans prix actuel, je compte cette ligne à son prix d’achat." : "Sans aucun prix, je ne compte pas cette ligne. Tu pourras le compléter plus tard."}</p>` : ""}`
    : `${champ(c.dette ? "Il reste à payer" : "Ça vaut aujourd’hui", montant("ac-valeur", a.valeur, { gros: true, focus: F.neuf }))}${bout ? arret(lim, F.coupe, "ac-interets") + auMax(lim, a.valeur, "ac-plein") : ""}${origine()}${c.dette ? "" : ["disponible"].includes(c.groupe) ? "" : champ("Ce que ça m’a coûté", montant("ac-cout", a.cout, { ph: "Facultatif" }), lim ? `Ce que tu y as versé, ${court(lim.legal)} au plus. Sa valeur peut monter au-dessus.` : "Pour connaître ta plus ou moins-value.")}${lim && !bout ? arret(lim, F.coupe) : ""}`}
  ${c.dette ? `<div class="deux">${champ("Mensualité", montant("ac-mensualite", a.mensualite, { ph: "Facultatif" }))}${champ("Taux", `<span class="euro"><input inputmode="decimal" value="${a.taux === null || a.taux === undefined ? "" : h(String(a.taux).replace(".", ","))}" placeholder="Facultatif" data-i="ac-taux" data-nombre><b>%</b></span>`)}</div>${champ("Emprunté au départ", montant("ac-emprunte", a.emprunte, { ph: "Facultatif" }), "Pour voir la part déjà remboursée.")}` : ""}
  ${seLoue(a) ? `<div class="deux">${champ("Loyer par mois", montant("ac-loyer", a.loyer ?? null, { ph: "Facultatif", nom: "Loyer par mois" }))}${champ("Charges par mois", montant("ac-charges", a.charges ?? null, { ph: "Facultatif", nom: "Charges par mois" }))}</div><p class="aide">${ico("info", 16)} <span>Charges : copropriété, assurance, taxe foncière. Sans le crédit ni les impôts. Chaque mois, je te demanderai si le loyer est arrivé.</span></p>` : ""}
  ${suivi || c.dette || c.groupe === "disponible" ? "" : champ("Acheté le", `<input class="saisie ac-date" type="date" max="${auj()}" value="${a.depuis || ""}" data-i="ac-depuis">`, "Facultatif. Avec la date, je calcule ton gain depuis l’achat. Plusieurs achats ? Tu les ajouteras dans la fiche.")}
  ${negatif(a) ? `<p class="aide alerte">${ico("triangle-alert", 16)} Un montant négatif ne se note pas ici.${a.valeur < 0 && c.groupe === "disponible" ? " Si ton compte est dans le rouge, c’est un découvert : il se range dans ce que tu dois." : ""}</p>${a.valeur < 0 && !par && c.groupe === "disponible" ? bouton(`Noter un découvert de ${eur(-a.valeur, { clair: true })}`, "ac-decouvert", { cl: "creux" }) : ""}` : ""}
  ${taux ? `<p class="aide">${ico("info", 16)} ${h(taux.nom)} : ${pct(taux.taux, { d: 2 })} par an${taux.plafond ? `, plafond ${eur(taux.plafond * 100, { clair: true })}` : ""}.${bout && x.valeur > lim.max ? " <b>Au-dessus du plafond : seuls les intérêts le permettent.</b>" : ""}</p>` : ""}
  ${env.length ? `<div class="champ"><span class="et">Dans quel portefeuille ?</span><div class="puces">${env.map((e) => `<button class="puce ${a.enveloppe === e ? "on" : ""}" data-a="ac-env" data-v="${e}">${envNom(e)}</button>`).join("")}</div></div>` : ""}
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${(a.qui || E.personnes[0].id) === p.id ? "on" : ""}" data-a="ac-qui" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  ${(c.groupe === "objets" && c.id !== "creance") || (logement && !a.plateforme) ? "" : champ(c.dette ? "Organisme" : "Banque ou plateforme", texte("ac-pf", a.plateforme, { ph: "Facultatif", max: 40 }))}`,
  { pied: bouton(F.neuf ? "Ajouter" : "Enregistrer", "ac-ok") });
}
// Changer la valeur dans « Modifier » pose la même question que « Mettre à jour » : un retrait n'est pas une perte.
function change() {
  const v = trouver(F.a.id), n = F.a.valeur; if (F.neuf || !v || v.ops?.length || F.mode !== "valeur" || aParts(v) || classeDe(v).dette || !(v.valeur > 0) || !(n >= 0) || n === null || n === v.valeur || F.a.cout !== v.cout) return null;
  return { dif: n - v.valeur, quoi: verserOuGagner(v, n, auj()) };
}
function origine() {
  const x = change(); if (!x || x.quoi === "gain") return ""; if (x.quoi === "versement") return `<p class="aide">${ico("info", 16)} ${eur(Math.abs(x.dif))} de ${x.dif > 0 ? "plus, comptés comme un versement" : "moins, comptés comme un retrait"}.</p>`;
  return `<div class="champ"><span class="et">${eur(Math.abs(x.dif))} de ${x.dif > 0 ? "plus" : "moins"} : ça vient d’où ?</span>${segments("ac-ou", x.dif > 0 ? [["versement", "J’ai ajouté de l’argent"], ["gain", "Ça a pris de la valeur"]] : [["versement", "J’ai retiré de l’argent"], ["gain", "Ça a baissé"]], F.ou, { nom: "Origine de la différence" })}<small>Un versement n’est jamais compté comme un gain.</small></div>`;
}
const ouvrirFiche = (a, neuf) => { F.a = { ...a }; F.base = { ...a }; F.neuf = neuf; F.ou = null; F.coupe = false; F.libre = !neuf && a.valeur > plafond(a)?.max; F.mode = solde(a) ? "valeur" : neuf ? classeDe(a).saisie : aParts(a) ? "quantite" : "valeur"; ouvrir("actif", fiche, { sur: () => (F.neuf ? {} : { actif: F.a.id }), relire: () => { if (F.neuf) return; const x = trouver(F.a.id); if (!x) return void fermer("actif"); F.a = rebaser(F.base, F.a, x); F.base = { ...x }; } }); };
// Une ligne neuve, depuis une famille, la recherche ou un portefeuille.
export function ouvrirNeuf({ classe, nom, ref, enveloppes, ...plus }) {
  const c = CLASSES.find((x) => x.id === classe) || CLASSES.find((x) => x.id === "autre"), e = envPossibles(c), permis = enveloppes?.length ? e.filter((x) => enveloppes.includes(x)) : e;
  ouvrirFiche({ id: id(), classe: c.id, nom: nom || c.nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: permis[0] || e[0] || null, plateforme: "", qui: V.qui !== "tous" ? V.qui : undefined, ...(ref ? { ref } : {}), ...plus }, true);
}

// Un montant négatif est gardé tel quel à l'écran, signalé, et refusé à l'enregistrement : jamais retourné en positif sans le dire.
const num = (el, f, fin = 0) => { const v = lire(el.value, fin); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v)) { f(v); rendre(); } };
const non = (el, t) => { secouer(el); dire(t, { ton: "non" }); };
agir({
  actif: (d) => { if (!trouver(d.v)) return; S.ops = false; if (nav.page === "actif" && nav.p.v === d.v) return void fermer(); aller("actif", { v: d.v }); },
  "mv-tous": () => { S.ops = !S.ops; rendre(); },
  "loyer-recu": (d, el) => { const x = loyersAttendus(E.actifs, auj()).find((y) => y.actif === d.v && y.mois === d.t); if (!x) return; const s = essai(gesteLoyer(x)); if (!s.ok) return demanderLoyer(x); passer(el, s, { titre: `Loyer ${de(MOIS(x.mois))}, ${x.nom}` }); },
  "loyer-passer": (d) => { const a = trouver(d.v); if (!a) return; const annuler = photo(); vibrer(8); maj(() => { E.actifs = E.actifs.map((x) => (x.id === a.id ? { ...x, sansLoyer: [...new Set([...(x.sansLoyer || []), d.t])].slice(-24) } : x)); }); dire(`Je ne demande plus le loyer ${de(MOIS(d.t))}`, { annuler }); },
  "loyers-recus": () => {
    const L = loyersAttendus(E.actifs, auj()).filter((x) => V.qui === "tous" || (trouver(x.actif).qui || E.personnes[0]?.id) === V.qui), annuler = photo(), faits = []; let reste = null; if (!L.length) return;
    maj(() => { for (const x of L) { const s = essai(gesteLoyer(x)); if (s.ok) { s.appliquer(E); faits.push(x); } else reste ??= x; } noterPatrimoine(); }); if (faits.length) { vibrer([12, 30, 20]); dire(`${pluriel(faits.length, "loyer noté")}, ${eur(somme(faits, (x) => x.montant))}`, { annuler }); } if (reste) demanderLoyer(reste);
  },
  "actif-modifier": (d) => { const a = trouver(d.v); if (a) ouvrirFiche(a, false); },
  "actif-suppr": (d) => { const a = trouver(d.v); if (!a) return; confirmer({ titre: `Supprimer ${a.nom} ?`, texte: a.ops?.length ? `Cette ligne et ses ${a.ops.length} mouvements disparaissent de ton patrimoine.` : "Cette ligne disparaît de ton patrimoine." }, () => { const r = photo(); maj(() => { E.actifs = E.actifs.filter((x) => x.id !== a.id); noterPatrimoine(); }); retour() || aller("patrimoine", {}, { racine: true }); dire(`C’est supprimé : ${a.nom}`, { annuler: r }); }); },
  mouvement: (d) => { const a = trouver(d.v); if (a) ouvrirOp(a, d.t); },
  "mv-voir": (d) => { const a = trouver(d.v), o = a && opsDe(a).find((x) => x.id === d.op); if (o) ouvrirOp(a, o.t, o); },
  "mv-contre": (d) => { O.contre = d.v; rendre(); }, "mv-recu": () => { O.contre = O.contre === "echange" ? null : "echange"; rendre(); },
  "mv-d": (d, el) => { O.d = el.value || null; rendre(); },
  "mv-q": (d, el) => { const v = nombre(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v)) { O.tq = el.value; toucher("q", v === null ? null : Math.min(1e12, v)); } },
  "mv-cout": (d, el) => num(el, (v) => { O.cout = v; rendre(); }), "mv-prix": (d, el) => num(el, (v) => toucher("prix", v), 8), "mv-montant": (d, el) => num(el, (v) => { if (O.libre) return toucher("montant", v); const l = aVerser(trouver(O.v)); [O.montant, O.coupe] = l ? bloque(el, v, l.place) : [v, false]; }),
  "mv-plein": () => { O.montant = aVerser(trouver(O.v))?.place ?? O.montant; O.coupe = false; vibrer(8); rendre(); },
  "mv-tout": () => { const q = trouver(O.v).quantite; O.tq = quantite(q); toucher("q", q); }, "mv-moitie": () => { const q = +(trouver(O.v).quantite / 2).toFixed(8); O.tq = quantite(q); toucher("q", q); },
  "arg-choix": (d) => { A.argent = d.v; A.solde = null; vibrer(6); rendre(); }, "arg-solde": (d, el) => num(el, (v) => { A.solde = v; }),
  "mv-vers": (d) => { O.vers = d.v; rendre(); }, "mv-recu-q": (d, el) => { const v = nombre(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v)) { O.trecu = el.value; O.recu = v; rendre(); } },
  "mv-ok": (d, el) => {
    if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un nombre est illisible ou négatif."); if (!O.d && !O.initial) return non(el, "Il manque la date.");
    const a = trouver(O.v), l = aVerser(a); if (l && O.montant > l.place) return non(el, l.place ? `Il reste ${court(l.place)} de place.` : `Plafond de ${court(l.legal)} atteint.`);
    if (O.libre && !(O.q > 0)) return non(el, "Il manque la quantité."); if (O.libre && O.montant === null && (!O.id || O.source.montant !== null)) return non(el, "Il manque le prix ou le montant.");
    const g = gesteOp(), fete = (x) => { fermer("mv"); if (!O.id && O.t !== "frais" && !(x < 0)) pluie(x > 0 ? 26 : 12); };
    if (O.t === "vente" && O.contre === "echange" && !O.id && !O.vers && autresCryptos().length) return non(document.querySelector(".mv-vers") || el, "Contre quelle crypto ?");
    if (g) { const s = essai(g); if (["argent", "solde"].includes(s.manque[0])) setTimeout(() => document.querySelector(".feuille .champ.argent")?.scrollIntoView({ block: "center", behavior: "smooth" }), 30); return passer(el, { ...s, enEuros: !O.parts }, { titre: O.id ? `Mouvement corrigé, ${a.nom}` : `${NOMS(a)[O.t]}, ${a.nom}`, fin: () => fete(s.lignes.find((l) => l.cle === "encaisse")?.ecart || 0) }); }
    const r = essayer(); if (!r.ok) return non(el, r.erreur);
    avecDoute(doutes(a), () => { const defaire = photo(), x = etatDe(a), y = etatDe(r.a), z = O.t === "vente" && O.parts && !O.id && y.encaisse !== null ? y.encaisse - (x.encaisse || 0) : null; poser(r.a); vibrer([12, 30, 20]); fete(z);
      dire(O.id ? "C’est corrigé" : `${NOMS(a)[O.t]} : c’est noté${z ? `, ${eur(z, { signe: true })}` : ""}`, { annuler: defaire }); });
  },
  "mv-suppr": (d, el) => {
    const a = trouver(O.v); if (a.ops?.some((o) => o.id === O.id && !o.initial)) return passer(el, essai({ type: "supprimer", actif: a.id, op: O.id }), { titre: `Mouvement supprimé, ${a.nom}`, fin: () => fermer("mv") });
    const r = retirerOp(a, O.id); if (!r.ok) return non(el, r.erreur); const defaire = photo(); poser(r.a); fermer("mv"); dire("Mouvement supprimé", { annuler: defaire });
  },
  "actif-prix": (d) => { const a = trouver(d.v); if (!a) return; Object.assign(P, { v: a.id, x: (aParts(a) ? a.prix : a.valeur) ?? null, ou: null, coupe: false, libre: a.valeur > solde(a)?.max }); ouvrir("prix", feuillePrix, { sur: () => ({ actif: P.v }) }); },
  "actif-achat": (d) => { const a = trouver(d.v); if (!a) return; const o = opAchat(a); Object.assign(H, { v: a.id, x: o?.prix ?? null, t: o?.montant ?? null }); ouvrir("achat", feuilleAchat, { sur: () => ({ actif: H.v }) }); },
  "achat-x": (d, el) => num(el, (v) => { const a = trouver(H.v), q = opAchat(a)?.q ?? a.quantite; H.x = v; H.t = v === null || v < 0 ? null : Math.round(q * v); }, 8),
  "achat-t": (d, el) => num(el, (v) => { const a = trouver(H.v), q = opAchat(a)?.q ?? a.quantite; H.t = v; H.x = !aParts(a) || v === null || v < 0 || !(q > 0) ? null : +(v / q).toFixed(8); }),
  "achat-ok": (d, el) => {
    const a = trouver(H.v), parts = aParts(a), o = opAchat(a), v = parts ? H.x : H.t; if (v === null || v < 0 || H.t < 0) return non(el, v === null ? "Il manque le prix d’achat." : "Un montant négatif ne se note pas ici.");
    avecDoute(parts && a.prix && (v > a.prix * 20 || v < a.prix / 20) ? [`Tu l’aurais payé ${prixUnite(v)} l’unité, et il vaut ${prixUnite(a.prix)}.`] : [], () => {
      const r = o ? modifierOp(a, o.id, parts ? { prix: v, montant: H.t } : { montant: v }) : { ok: true, a: { ...a, [parts ? "prixAchat" : "cout"]: v } }; if (!r.ok) return non(el, r.erreur);
      const defaire = photo(); poser(r.a); vibrer(); fermer("achat"); dire(`${a.nom} : prix d’achat noté`, { annuler: defaire });
    });
  },
  "prix-interets": () => { P.libre = true; P.coupe = false; rendre(); document.querySelector('[data-i="prix-x"]')?.focus(); }, "prix-plein": () => { P.x = solde(trouver(P.v)).max; P.coupe = false; vibrer(8); rendre(); },
  "prix-x": (d, el) => num(el, (v) => { const l = solde(trouver(P.v)); [P.x, P.coupe] = l && !P.libre ? bloque(el, v, l.max) : [v, false]; }, aParts(trouver(P.v)) ? 8 : 0), "prix-ou": (d) => { P.ou = d.o; rendre(); },
  "prix-ok": (d, el) => {
    const a = trouver(P.v), parts = aParts(a), dette = classeDe(a).dette; if (P.x === null || P.x < 0 || document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Il manque un montant lisible.");
    const avant = parts ? a.prix : a.valeur, titre = `${a.nom} : c’est à jour`, fou = !parts && enorme(avant, P.x, false) ? [`${a.nom} passerait de ${eur(avant)} à ${eur(P.x)}, soit ${pct((P.x / avant - 1) * 100, { signe: true, d: 0 })}.`] : [];
    if (!parts && !dette && !P.ou && verserOuGagner(a, P.x, auj()) === "demander") return non(el.closest(".feuille").querySelector(".segments"), "Dis-moi d’où vient la différence.");
    if (parts && !P.x) return avecDoute([`${a.nom} ne vaudrait plus rien du tout.`], () => { const r = photo(); poser(valoriser(a, 0, auj())); fermer("prix"); dire(titre, { annuler: r }); });
    passer(el, essai({ type: "prix", actif: a.id, ...(parts ? { prix: P.x } : { montant: P.x }), ...(P.ou ? { quoi: P.ou } : {}) }), { titre, carte: false, doutes: fou, fin: () => fermer("prix") });
  },
  "actif-date": (d) => { const a = trouver(d.v); if (!a) return; D.v = a.id; D.d = opsDe(a).find((o) => o.t === "achat")?.d || ""; ouvrir("date", feuilleDate, { sur: () => ({ actif: D.v }) }); },
  "date-x": (d, el) => { D.d = el.value; },
  "date-ok": (d, el) => { if (!D.d || D.d > auj()) return non(el, D.d ? "Cette date n’est pas encore passée." : "Il manque la date."); const a = trouver(D.v), r = photo(); poser(dater(a, D.d)); vibrer(); fermer("date"); dire("Date enregistrée", { annuler: r }); },
  "credit-rembourser": (d) => { const a = trouver(d.v); A.argent = A.solde = null; Object.assign(R, { v: a.id, x: a.mensualite || null, mode: a.mensualite ? "mois" : "plus", taux: null, tt: "", reste: null }); ouvrir("rembourser", feuilleRembourser, { sur: () => ({ actif: R.v }) }); }, "remb-x": (d, el) => num(el, (v) => { R.x = v; }), "remb-reste": (d, el) => num(el, (v) => { R.reste = v; }), "remb-mode": (d) => { R.mode = d.o; rendre(); },
  "remb-taux": (d, el) => { const v = nombre(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v)) { R.tt = el.value; R.taux = v; rendre(); } },
  "remb-ok": (d, el) => { const a = trouver(R.v); if (!(R.x > 0)) return non(el, "Il manque le montant."); if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un nombre est illisible ou négatif."); passer(el, { ...essai(gesteCredit()), enEuros: true }, { titre: `Remboursement, ${a.nom}`, fin: (s) => { fermer("rembourser"); pluie(s.lignes.find((l) => l.cle === "du")?.apres ? 14 : 44); } }); },
  "ac-nom": (d, el) => { F.a.nom = el.value; }, "ac-pf": (d, el) => { F.a.plateforme = el.value; }, "ac-depuis": (d, el) => { F.a.depuis = el.value || null; },
  "ac-mode": (d) => { const x = mesurer(enMode(F.a, F.mode)); F.mode = d.o; if (d.o === "valeur" && (F.a.valeur === null || F.a.valeur === undefined) && x.valeur) { F.a.valeur = x.valeur; F.a.cout = x.cout; } rendre(); }, "ac-env": (d) => { F.a.enveloppe = d.v; rendre(); }, "ac-qui": (d) => { F.a.qui = d.v; rendre(); },
  "ac-valeur": (d, el) => num(el, (v) => { const l = solde(F.a); [F.a.valeur, F.coupe] = l && !F.libre ? bloque(el, v, l.max) : [v, false]; }),
  "ac-cout": (d, el) => num(el, (v) => { const l = plafond(F.a); [F.a.cout, F.coupe] = l?.sur === "versements" ? bloque(el, v, l.max) : [v, false]; }),
  "ac-interets": () => { F.libre = true; F.coupe = false; rendre(); document.querySelector('[data-i="ac-valeur"]')?.focus(); }, "ac-plein": () => { F.a.valeur = solde(F.a).max; F.coupe = false; vibrer(8); rendre(); },
  "ac-prix": (d, el) => num(el, (v) => { F.a.prix = v; }, 8), "ac-achat": (d, el) => num(el, (v) => { F.a.prixAchat = v; }, 8), "ac-emprunte": (d, el) => num(el, (v) => { F.a.emprunte = v; }), "ac-mensualite": (d, el) => num(el, (v) => { F.a.mensualite = v; }), "ac-loyer": (d, el) => num(el, (v) => { F.a.loyer = v; }), "ac-charges": (d, el) => num(el, (v) => { F.a.charges = v; }),
  "ac-quantite": (d, el) => { const v = nombre(el.value); if (!Number.isNaN(v)) { F.a.quantite = v === null ? null : Math.min(1e12, v); rendre(); } }, "ac-taux": (d, el) => { const v = nombre(el.value); el.closest(".euro").classList.toggle("faux", v < 0); if (!Number.isNaN(v)) F.a.taux = v; },
  "ac-ou": (d) => { F.ou = d.o; rendre(); },
  "ac-ok": (d, el) => {
    let a = { ...F.a, nom: F.a.nom.trim() || classeDe(F.a).nom }; const suivi = !!a.ops?.length, vieux = trouver(a.id), neuf = F.neuf;
    if (negatif(a)) return non(el, "Un montant négatif ne se note pas ici."); if (a.depuis && a.depuis > auj()) return non(el, "Cette date d’achat n’est pas encore passée.");
    if (!suivi) { if (F.mode === "quantite") { if (!(a.quantite > 0)) return non(el, "Il manque la quantité."); a.valeur = null; a.cout = null; } else { if (a.valeur === null || a.valeur === undefined) return non(el, "Il manque un montant."); a.quantite = a.prix = a.prixAchat = null; } }
    const x = change(); if (x?.quoi === "demander" && !F.ou) return non(el.closest(".feuille").querySelector(".ac-ou, .segments[aria-label='Origine de la différence']") || el, "Dis-moi d’où vient la différence.");
    if (x && (x.quoi === "versement" || (x.quoi === "demander" && F.ou === "versement"))) { const y = changerValeur({ ...a, valeur: vieux.valeur }, a.valeur, "versement", id(), auj()); if (!y.ok) return non(el, y.erreur); a = y.a; }
    if (!(a.loyer > 0)) delete a.loyer; if (a.charges === null) delete a.charges; if (!a.depuis) delete a.depuis; const v = aParts(a) ? a.prix : a.valeur, avant = vieux && (aParts(vieux) ? vieux.prix : vieux.valeur); if (!suivi && !a.ops?.length && v !== null && v !== undefined && (neuf || v !== avant)) a = valoriser(a, v, auj());
    avecDoute(neuf ? doublons(a) : aParts(a) && enorme(vieux?.prix, a.prix, true) ? [`${a.nom} passerait de ${prixUnite(vieux.prix)} à ${prixUnite(a.prix)} l’unité.`] : [], () => {
      const r = photo(); poser(a); vibrer(); fermer("actif"); if (neuf) { pluie(14); aller("patrimoine", {}, { racine: true }); dire(`C’est ajouté : ${a.nom}`, { annuler: r }); } else dire("C’est enregistré", { annuler: r });
    });
  },
  "ac-decouvert": () => { const r = photo(), a = F.a, v = -a.valeur; maj(() => { const x = trouver(a.id); if (x) x.valeur = 0; E.actifs.push({ id: id(), classe: "decouvert", nom: "Découvert", valeur: v, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: a.plateforme || "", qui: a.qui }); noterPatrimoine(); }); vibrer(); fermer("actif"); if (F.neuf) aller("patrimoine", {}, { racine: true }); dire(`Découvert de ${eur(v)} noté`, { annuler: r }); },
});
