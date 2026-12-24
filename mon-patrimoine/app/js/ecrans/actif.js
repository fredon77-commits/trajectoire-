import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { mesurer, enMode, quantite, classeDe } from "../calculs/patrimoine.js";
import { ajouterOp, modifierOp, retirerOp, completerOp, valoriser, changerValeur, verserOuGagner, dater, opsDe, etatDe, aParts } from "../calculs/mouvements.js";
import { serieCours } from "../calculs/performance.js";
import { finCredit, gainsVentes } from "../calculs/fiche.js";
import { somme } from "../calculs/budget.js";
import { CLASSES } from "../contenu/classes.js";
import { placement } from "./placer.js";
import { h, ico, eur, pct, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, lire, nombre, dire, secouer, ouvrir, fermer, feuille, champ, pastille, pluriel, segments, inter, confirmer, barre } from "../ui.js";
import { envNom } from "./plan.js";
import { evolution, trajet, sens, prixUnite } from "./graphes.js";
import { G, V, enParts, prixDe, lignes, position, periode, portefeuilles, cle, quand, enBref, gain, pc, pourquoiVide, barrePeriodes, periodesVues, enLettres, prenom } from "./periodes.js";

const S = { ops: false };
const trouver = (v) => E.actifs.find((a) => a.id === v);
// Les mots changent avec la ligne : on achète un ETF, on verse sur un livret, on revend une maison.
const mots = (a, c = classeDe(a)) => aParts(a) ? { achat: "J’ai acheté", vente: "J’ai vendu", a: "Achat", v: "Vente", titre: "Achats et ventes", prix: "Mettre à jour le prix", revenu: "Dividende ou intérêts reçus" }
  : c.financier ? { achat: "J’ai versé", vente: "J’ai retiré", a: "Versement", v: "Retrait", titre: "Versements et retraits", prix: "Mettre à jour le montant", revenu: "Intérêts reçus" }
  : { achat: "J’ai fait des travaux", vente: "Je l’ai vendu", a: "Dépense", v: "Vente", titre: "Achat, travaux, vente", prix: "Mettre à jour la valeur", revenu: c.groupe === "immobilier" ? "Loyer reçu" : "Argent reçu" };
const NOMS = (a) => { const m = mots(a); return { achat: m.a, vente: m.v, revenu: aParts(a) ? "Dividende ou intérêts" : m.revenu.replace(/ reçus?$/, ""), frais: "Frais" }; };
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
  const courbe = trajet(serie, { ton: sens(parts && r.g === null && serie.length > 1 ? serie[serie.length - 1].v - serie[0].v : r.g), cle: `${a.id}-${k}`, unite: parts, nom: parts ? prixDe(c) : "Valeur", haut: 170, repere: parts && sc.pru ? { v: sc.pru, nom: "prix d’achat moyen" } : null, points: parts ? sc.ops.filter((o) => ["achat", "vente"].includes(o.type) && o.prix).map((o) => ({ t: o.t, v: o.prix, type: o.type })) : [] });
  const taux = c.taux && placement(c.taux);
  return `<div class="carte ac-valeur" data-suivi><div class="ac-total"><small>${soldee ? "Ligne vendue en entier" : parts ? "Valeur aujourd’hui" : simple ? "Montant" : "Valeur"}</small><b class="tres-gros" data-n="${p.valeur}"></b>${soldee ? (p.total === null ? "" : `<div class="ac-latent">${evolution(p.total, p.totalPct)}<small>${p.total >= 0 ? "gagné au total" : "perdu au total"}</small></div>`) : p.latent !== null && !simple ? `<div class="ac-latent">${evolution(p.latent, p.latentPct)}<small>gain latent</small></div>` : ""}</div><div class="s-lu" data-libre="lu"></div>
  ${simple && serie.length < 2 ? "" : `<div class="ac-courbe">${parts && serie.length > 1 ? `<p class="ac-per"><span>${prixDe(c)}</span> ${r.g === null || soldee ? "" : `<b class="${sens(r.g)}">${gain(r)}</b> <span>${quand(r, k)}</span>`}</p>` : simple && (r.g === 0 || r.raison === "interets") ? `<p class="ac-per"><b>Stable</b> <span>${quand({ g: 0, depuis: r.depuis, complet: r.complet, raison: r.raison }, k)}.${taux ? " Un livret ne baisse pas, ses intérêts tombent en fin d’année." : ""}</span></p>` : r.g !== null ? `<p class="ac-per"><b class="${sens(r.g)}">${gain(r)}</b> <span>${simple ? `d’intérêts ${k === "achat" ? "depuis le début" : quand(r, k)}` : quand(r, k)}</span></p>` : ""}${courbe || (simple ? "" : vide(a, r, k))}${barrePeriodes(k, periodesVues([p]))}</div>`}</div>
  ${taux ? livret(a, p, taux) : ""}
  <div class="duo">${bouton(soldee ? "J’en ai racheté" : m.achat, "mouvement", { icone: "plus", d: { v: a.id, t: "achat" }, off: false })}${soldee ? "" : bouton(m.vente, "mouvement", { cl: "creux", icone: "minus", d: { v: a.id, t: "vente" } })}</div>
  <div class="liste-gestes">${geste(m.prix, "refresh-cw", "actif-prix", a, p.prixJour ? `vu le ${enLettres(p.prixJour)}` : "")}${c.id === "compte-courant" || c.id === "especes" ? "" : geste(m.revenu, "hand-coins", "mouvement", a, "", "revenu")}${parts || !c.financier ? geste("Frais payés", "receipt", "mouvement", a, "", "frais") : ""}</div>
  ${simple ? "" : `<div class="titre-bloc"><h2>${parts ? "Ma plus-value" : "Ce que j’ai gagné"}</h2></div><div class="carte dets">
  ${p.latent === null ? `<button class="det-manque" data-a="${soldee ? "mouvement" : "actif-modifier"}" data-v="${h(a.id)}" data-t="achat">${ico("info", 18)}<span>${p.cout === null ? "Ajoute ton prix d’achat pour connaître ta plus ou moins-value." : "Ajoute le prix actuel pour connaître ta plus ou moins-value."}</span>${ico("chevron-right", 18)}</button>` : soldee ? "" : fait("Gain latent", signe(p.latent, p.latentPct), "Ce que tu gagnerais ou perdrais en vendant tout aujourd’hui, avant impôts et frais. Tant que tu ne vends pas, ça bouge.", sens(p.latent))}
  ${p.encaisse !== null && (p.recupere || parts) ? fait("Gain déjà encaissé", signe(p.encaisse), parts ? "Le gain pris sur les parts que tu as vendues : prix de vente moins prix d’achat moyen." : "Ce que tu as retiré en plus de ce que tu avais mis.", sens(p.encaisse)) : ""}
  ${p.revenus ? fait(NOMS(a).revenu, eur(p.revenus, { signe: true }), "Tout ce que cette ligne t’a versé, sans rien vendre.", "plus") : ""}${p.frais ? fait("Frais payés", eur(-p.frais), "Les frais que tu as notés. Ils sont retirés du gain total.", "moins") : ""}
  ${p.total !== null && (p.encaisse || p.revenus || p.frais) ? fait("Gain total", signe(p.total, p.totalPct), "Gain latent, gain encaissé et revenus reçus, moins les frais.", `fort ${sens(p.total)}`) : ""}</div>
  <div class="titre-bloc"><h2>Ma ligne</h2></div><div class="carte dets">
  ${parts ? fait("Quantité", qte(p.quantite), `${enParts(c) ? "Le nombre de parts que tu as" : "Ce que tu as"} aujourd’hui, après tes achats et tes ventes.`) + fait("Prix actuel", p.prix === null ? "à compléter" : prixUnite(p.prix), p.prixJour ? `Vu le ${enLettres(p.prixJour)}. Touche « ${m.prix} » pour le changer.` : `Touche « ${m.prix} » pour le noter.`) + (soldee ? "" : fait("Prix d’achat moyen", p.pru === null ? "à compléter" : prixUnite(p.pru), "La moyenne de tes prix d’achat, en tenant compte des quantités. Vendre ne la change pas.")) : ""}
  ${p.cout !== null && !soldee ? fait(parts ? "Coût des parts détenues" : "Ce que ça m’a coûté", eur(p.cout), parts ? "Ce que tu as payé pour les parts qu’il te reste." : "Ce que tu as mis, moins ce que tu as retiré.") : ""}${p.mise && p.mise !== p.cout ? fait("Total investi", eur(p.mise), "Tout ce que tu as mis depuis le début, ventes comprises.") : ""}
  ${p.recupere ? fait("Mise déjà récupérée", `${eur(p.recupere)}${p.mise ? ` (${pct(Math.round((p.recupere / p.mise) * 100))})` : ""}`, "Ce que tes ventes ont déjà remis sur ton compte.") : ""}
  ${c.financier && total && !soldee ? fait("Part de mes placements", pct((p.valeur / total) * 100), "Le poids de cette ligne dans tous tes placements, sans les logements ni les objets.") : ""}</div>`}
  ${pf ? `<button class="carte vers-pf" data-a="portefeuille" data-v="${h(pf.cle)}">${pastille("folder", g.serie, 44)}<span><b>${h(pf.nom)}</b><small>${h([pf.plateforme !== pf.nom ? pf.plateforme : "", pluriel(pf.positions.length, "ligne")].filter(Boolean).join(" · "))}</small></span><b>${eur(pf.valeur, { rond: true })}</b>${ico("chevron-right", 20)}</button>` : ""}
  ${c.groupe === "crypto" ? `<button class="carte vers-pf" data-a="fiscal">${pastille("landmark", g.serie, 44)}<span><b>Ventes crypto et impôt</b><small>Le compteur de l’année</small></span>${ico("chevron-right", 20)}</button>` : ""}
  ${journal(a, p, ops)}`;
}
const geste = (t, icone, action, a, sous = "", op) => `<button data-a="${action}" data-v="${h(a.id)}"${op ? ` data-t="${op}"` : ""}>${ico(icone, 20)}<span>${t}${sous ? `<small>${sous}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`;
const vide = (a, r, k) => `<div class="ac-vide"><p>${ico("chart-line", 18)}<span><b>${pourquoiVide(r)}.</b> ${r.raison === "date" ? "Dis-moi quand tu l’as acheté et la courbe part de là." : "La courbe se dessine à chaque prix que tu notes."}</span></p>${r.raison === "date" ? bouton("Ajouter la date d’achat", "actif-date", { cl: "creux", large: false, d: { v: a.id } }) : ""}</div>`;

// Un livret : ce qu'il rapporte et la place qu'il reste.
function livret(a, p, t) {
  const plein = t.plafond ? (p.valeur / (t.plafond * 100)) * 100 : null, reste = t.plafond ? t.plafond * 100 - p.valeur : null;
  return `<div class="carte livret"><div class="deux-c"><span><small>Taux</small><b>${t.taux === null ? "à vérifier" : pct(t.taux, { d: 2 })}</b></span><span><small>Rapporte par an</small><b>${t.taux === null ? "–" : `≈ ${eur(Math.round((Math.min(p.valeur, (t.plafond || Infinity) * 200) * t.taux) / 100), { rond: true })}`}</b></span></div>
  ${plein === null ? "" : `<div class="li-place"><p><b>${reste > 0 ? `Encore ${eur(reste, { rond: true })} de place` : "Plafond atteint"}</b><small>sur ${eur(t.plafond * 100, { clair: true })}</small></p>${barre(plein, { cl: plein >= 100 ? "pleine" : "verte", nom: `${Math.min(100, Math.round(plein))} % du plafond` })}${reste < 0 ? `<small>Au-dessus du plafond grâce aux intérêts, c’est normal. Tu ne peux simplement plus verser.</small>` : ""}</div>`}
  <details class="det"><summary><span>Comment ça marche ?</span></summary><p>${h(t.phrase)} ${h(t.impot)}${t.conditions ? ` ${h(t.conditions)}` : ""}</p></details></div>`;
}
function ficheCredit(a, c) {
  const f = finCredit(a.valeur || 0, a.mensualite, a.taux);
  return `<div class="carte ac-valeur"><div class="ac-total"><small>Il reste à payer</small><b class="tres-gros" data-n="${a.valeur || 0}"></b></div>
  ${f.jamais ? `<p class="aide alerte">${ico("triangle-alert", 16)} À ce rythme, ta mensualité ne couvre pas les intérêts : le reste ne baisse pas. Vérifie les montants, puis parles-en à ton organisme.</p>` : f.mois ? `<p class="cr-fin">${ico("flag", 20)}<span>Terminé vers <b>${f.fin.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b><small>encore ${pluriel(f.mois, "mensualité")}, si rien ne change</small></span></p>` : `<button class="det-manque" data-a="actif-modifier" data-v="${h(a.id)}">${ico("info", 18)}<span>Ajoute la mensualité et je te dis quand ce sera fini.</span>${ico("chevron-right", 18)}</button>`}</div>
  <div class="duo">${bouton("J’ai remboursé", "credit-rembourser", { icone: "check", d: { v: a.id } })}${bouton("Mettre à jour", "actif-prix", { cl: "creux", icone: "refresh-cw", d: { v: a.id } })}</div>
  <div class="carte dets">${a.mensualite ? fait("Mensualité", eur(a.mensualite), "Ce que tu rembourses chaque mois, intérêts compris.") : ""}${a.taux !== null && a.taux !== undefined ? fait("Taux", pct(a.taux, { d: 2 }), "Le prix de ce crédit, par an.") : ""}${f.interets ? fait("Intérêts encore à payer", `≈ ${eur(f.interets, { rond: true })}`, "Une estimation, sans l’assurance ni les frais. Rembourser plus tôt la fait baisser, parfois avec des frais.") : ""}${a.mensualite ? fait("Par an", eur(a.mensualite * 12), "Douze mensualités.") : ""}</div>`;
}

// --- achats et ventes -----------------------------------------------------------------------------------------
const ICONE = { achat: "plus", vente: "minus", revenu: "hand-coins", frais: "receipt" };
function journal(a, p, ops) {
  const m = mots(a), N = NOMS(a), gains = gainsVentes(ops, p.parts), L = [...ops].reverse(), vus = S.ops ? L : L.slice(0, 6);
  return `<div class="titre-bloc"><h2>${m.titre}</h2><span>${ops.length ? pluriel(ops.length, "mouvement") : ""}</span></div>${L.length ? `<div class="carte liste journal">${vus.map((o) => { const x = gains[o.id]; return `<button class="actif" data-k="${h(o.id)}" data-a="mv-voir" data-v="${h(a.id)}" data-op="${h(o.id)}"><i class="jo ${o.t}">${ico(ICONE[o.t], 18)}</i><span><b>${N[o.t]}</b><small>${o.d ? enBref(o.d) : "date à compléter"}${o.q && o.prix ? ` · ${qte(o.q)} × ${prixUnite(o.prix)}` : ""}</small></span><span class="a-v"><b>${o.montant === null ? "prix ?" : eur(o.t === "frais" || (o.t === "vente" && !p.parts) ? -o.montant : o.montant)}</b>${x !== undefined && x !== null ? `<small class="${sens(x)}">${eur(x, { signe: true })}</small>` : ""}</span></button>`; }).join("")}</div>${L.length > 6 ? bouton(S.ops ? "Réduire" : `Voir les ${L.length} mouvements`, "mv-tous", { cl: "creux" }) : ""}` : `<p class="aide">${p.parts ? "Note tes achats et tes ventes : je calcule ton prix moyen et ton gain tout seul." : "Rien de noté pour l’instant."}</p>`}`;
}

// Une vente de crypto : contre quoi ? C'est ce qui décide si elle compte dans le seuil de l'année.
const CONTRE_QUOI = [["euros", "Des euros"], ["paiement", "Un achat payé avec"], ["echange", "Une autre crypto"], ["non", "Simple transfert"]];
const contreQuoi = () => !O.crypto || !["achat", "vente"].includes(O.t) || O.initial ? "" : O.t === "achat" ? inter("mv-recu", O.contre === "echange", "Reçu contre une autre crypto", { aide: "Ce n’est pas de l’argent nouveau" })
  : `<div class="champ"><span class="et">Contre quoi ?</span><div class="puces">${CONTRE_QUOI.map(([v, t]) => `<button class="puce ${O.contre === v ? "on" : ""}" data-a="mv-contre" data-v="${v}" aria-pressed="${O.contre === v}">${t}</button>`).join("")}</div><small>${!O.contre ? "Dis-le-moi pour savoir si elle compte dans tes ventes de l’année." : O.contre === "euros" || O.contre === "paiement" ? "Compte dans tes ventes crypto de l’année." : "Ne compte pas dans tes ventes crypto de l’année."}</small></div>`;

// --- noter un mouvement ------------------------------------------------------------------------------------------
const O = {};
function ouvrirOp(a, t, o) {
  const parts = aParts(a), libre = parts && ["achat", "vente"].includes(t);
  Object.assign(O, { v: a.id, t, id: o?.id || null, initial: !!o?.initial, d: o ? o.d : auj(), q: o?.q ?? null, prix: o ? o.prix ?? null : libre ? a.prix ?? null : null, montant: o?.montant ?? null, dernier: o ? ["q", "prix"] : ["prix"], tq: o?.q ? quantite(o.q) : "", parts, libre, crypto: classeDe(a).groupe === "crypto", contre: o?.contre || (t === "vente" && !o?.auto && !(o && a.classe === "nft") ? "euros" : null) }); ouvrir("mv", feuilleOp);
}
const brouillon = () => ({ d: O.d || null, t: O.t, q: O.libre ? O.q : null, prix: O.libre ? O.prix : null, montant: O.montant, ...(O.crypto && ["achat", "vente"].includes(O.t) ? { contre: O.contre || undefined } : {}) });
const essayer = () => { const a = trouver(O.v); return O.id ? modifierOp(a, O.id, brouillon()) : ajouterOp(a, { id: id(), ...brouillon() }); };
function apercu(a) {
  if (O.montant === null || (O.libre && !(O.q > 0))) return ""; const r = essayer(); if (!r.ok) return `<p class="aide alerte">${ico("triangle-alert", 16)} ${h(r.erreur)}</p>`;
  const x = etatDe(a), y = etatDe(r.a);
  if (O.id) return ""; const t = O.t === "vente" && O.parts && y.encaisse !== null ? `Tu encaisses ${eur(O.montant)}, dont <b class="${sens(y.encaisse - x.encaisse)}">${eur(y.encaisse - x.encaisse, { signe: true })}</b> de ${y.encaisse < x.encaisse ? "perte" : "gain"}. ${y.q ? `Il te restera ${qte(y.q)}.` : "Tu auras tout vendu."}` : O.t === "achat" && O.parts && y.pru ? (x.pru && Math.abs(x.pru - y.pru) > 0.5 ? `Ton prix d’achat moyen passera de ${prixUnite(x.pru)} à <b>${prixUnite(y.pru)}</b>.` : `Tu en auras ${qte(y.q)}.`) : y.valeur !== x.valeur ? `Cette ligne passera à <b>${eur(y.valeur)}</b>.` : "";
  return t ? `<p class="op-dit">${ico("lightbulb", 18)}<span>${t}</span></p>` : "";
}
function feuilleOp() {
  const a = trouver(O.v); if (!a) return feuille("Mouvement", ""); const m = mots(a), titres = { achat: m.achat, vente: m.vente, revenu: m.revenu, frais: "Frais payés" };
  return feuille(O.id ? `${NOMS(a)[O.t]}${O.d ? ` du ${enLettres(O.d)}` : ""}` : titres[O.t], `${champ("Quand ?", `<input class="saisie ac-date" type="date" max="${auj()}" value="${O.d || ""}" data-i="mv-d">`, O.initial && !O.d ? "Avec la date, je peux calculer ton gain sur chaque période." : "")}
  ${O.libre ? `${champ(enParts(classeDe(a)) ? "Combien de parts ?" : "Combien ?", `<span class="euro nu"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${h(O.tq)}" placeholder="0" data-i="mv-q" ${O.id ? "" : "data-focus"}></span>`)}${O.t === "vente" && !O.id && a.quantite > 0 ? `<div class="puces"><button class="puce ${O.q === a.quantite ? "on" : ""}" data-a="mv-tout">Tout vendre (${qte(a.quantite)})</button><button class="puce" data-a="mv-moitie">La moitié</button></div>` : ""}<div class="deux">${champ(prixDe(classeDe(a)), montant("mv-prix", O.prix, { fin: 8, nom: prixDe(classeDe(a)) }))}${champ("Montant total", montant("mv-montant", O.montant, { nom: "Montant total" }))}</div><p class="aide">Deux suffisent, je calcule le troisième.${O.t === "achat" ? " Compte les frais dans le montant si tu veux un gain exact." : ""}</p>` : champ("Combien ?", montant("mv-montant", O.montant, { gros: true, focus: !O.id }))}
  ${contreQuoi()}${apercu(a)}`, { pied: bouton(O.id ? "Enregistrer" : "C’est noté", "mv-ok") + (O.id ? bouton("Supprimer ce mouvement", "mv-suppr", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
const poser = (a) => maj(() => { const i = E.actifs.findIndex((x) => x.id === a.id); if (i < 0) E.actifs.push(a); else E.actifs[i] = a; noterPatrimoine(); });
const toucher = (k, v) => { O[k] = v; O.dernier = [...O.dernier.filter((x) => x !== k), k].slice(-2); const x = completerOp({ q: O.q, prix: O.prix, montant: O.montant }, O.dernier); if (O.dernier.length > 1) { for (const n of ["q", "prix", "montant"]) if (!O.dernier.includes(n) && x[n] !== null) { O[n] = x[n]; if (n === "q") O.tq = quantite(x.q); } } rendre(); };

// --- mettre à jour un prix, une valeur, une date --------------------------------------------------------------------
const P = {};
function feuillePrix() {
  const a = trouver(P.v); if (!a) return feuille("Prix", ""); const c = classeDe(a), parts = aParts(a), m = mots(a, c), avant = parts ? a.prix : a.valeur, jour = a.maj, dif = P.x === null || avant === null || avant === undefined ? null : P.x - avant, demande = !c.dette && !parts && P.x !== null && dif && verserOuGagner(a, P.x, auj()) === "demander";
  return feuille(c.dette ? "Ce qu’il reste à payer" : m.prix, `<p class="doux">${h(a.nom)}${avant ? `, ${parts ? "dernier prix" : "dernière valeur"} : <b>${parts ? prixUnite(avant) : eur(avant)}</b>${jour ? ` le ${enLettres(jour)}` : ""}` : ""}</p>${montant("prix-x", P.x, { gros: true, focus: true, fin: parts ? 8 : 0, nom: m.prix })}
  ${dif && !demande && !c.dette ? `<p class="op-dit">${ico(dif > 0 ? "trending-up" : "trending-down", 18)}<span><b class="${sens(dif)}">${parts ? `${pc((dif / avant) * 100)}` : eur(dif, { signe: true })}</b> depuis la dernière fois${parts ? `. Ta ligne vaut maintenant ${eur(Math.round(a.quantite * P.x))}.` : verserOuGagner(a, P.x, auj()) === "versement" ? `, compté comme un ${dif > 0 ? "versement" : "retrait"}.` : ", compté comme un gain."}</span></p>` : ""}
  ${demande ? `<div class="champ"><span class="et">${eur(Math.abs(dif))} de ${dif > 0 ? "plus" : "moins"} : ça vient d’où ?</span>${segments("prix-ou", dif > 0 ? [["versement", "J’ai ajouté de l’argent"], ["gain", "Ça a pris de la valeur"]] : [["versement", "J’ai retiré de l’argent"], ["gain", "Ça a baissé"]], P.ou, { nom: "Origine de la différence" })}<small>Un versement n’est jamais compté comme un gain.</small></div>` : ""}`, { pied: bouton("Enregistrer", "prix-ok") });
}
const D = {};
const feuilleDate = () => { const a = trouver(D.v); return feuille("Depuis quand ?", `<p class="doux">La date d’achat de ${h(a?.nom || "cette ligne")}. Une date approchée suffit, je calcule ton gain à partir de là.</p>${champ("Acheté le", `<input class="saisie ac-date" type="date" max="${auj()}" value="${D.d || ""}" data-i="date-x">`)}`, { pied: bouton("Enregistrer", "date-ok") }); };
const R = {};
const feuilleRembourser = () => { const a = trouver(R.v), reste = Math.max(0, (a?.valeur || 0) - (R.x || 0)); return feuille("J’ai remboursé", `<p class="doux">Combien de capital en moins ? Une mensualité contient aussi des intérêts : prends le chiffre de ton échéancier si tu l’as.</p>${montant("remb-x", R.x, { gros: true, focus: true })}${R.x ? `<p class="op-dit">${ico("flag", 18)}<span>Il resterait <b>${eur(reste)}</b>${reste ? "" : ". Bravo, c’est fini"}.</span></p>` : ""}`, { pied: bouton("C’est noté", "remb-ok") }); };

// --- modifier, ou créer -------------------------------------------------------------------------------------------------
const F = {};
const ENV_CLASSE = { derives: ["cto", "autre"], obligations: ["cto", "assurance-vie", "per", "autre"], monetaire: ["cto", "assurance-vie", "per", "autre"], pea: ["pea"], "pea-pme": ["pea"], cto: ["cto"], "assurance-vie-lux": ["assurance-vie"], pel: [] };
export const envPossibles = (c) => ENV_CLASSE[c.id] || ({ bourse: ["pea", "cto", "assurance-vie", "per", "autre"], assurance: ["assurance-vie", "per", "autre"], crypto: ["crypto", "autre"], metaux: ["metaux", "cto", "autre"] })[c.groupe] || (["scpi", "opci"].includes(c.id) ? ["scpi", "assurance-vie", "autre"] : []);
const negatif = (a) => (F.mode === "quantite" && !classeDe(a).dette ? ["quantite", "prix", "prixAchat"] : ["valeur", "cout", "mensualite", "taux"]).some((k) => a[k] < 0);
function fiche() {
  const a = F.a, c = classeDe(a), suivi = !!a.ops?.length, par = F.mode === "quantite" && !c.dette, x = mesurer(suivi ? a : enMode(a, par ? "quantite" : "valeur")), g = G[c.groupe], taux = c.taux && placement(c.taux), env = envPossibles(c);
  return feuille(F.neuf ? h(a.nom || c.nom) : "Modifier", `<div class="fiche-tete">${pastille(c.icone, g.serie, 52)}<div><small>${c.dette ? "Reste à rembourser" : "Valeur"}</small><b class="gros">${eur(x.valeur)}</b>${x.gain !== null ? evolution(x.gain, x.pct) : ""}</div></div>
  ${champ("Nom", texte("ac-nom", a.nom, { ph: c.nom, max: 60 }))}
  ${suivi ? `<p class="aide">${ico("info", 16)} ${aParts(a) ? "La quantité et le prix d’achat viennent de tes achats et ventes : touche un mouvement dans la fiche pour le corriger." : "Le total versé vient de tes mouvements : touche-en un dans la fiche pour le corriger."}</p>` : c.dette ? "" : segments("ac-mode", [["valeur", "Un montant"], ["quantite", "Quantité × prix"]], F.mode, { nom: "Façon de saisir" })}
  ${suivi ? "" : par ? `<div class="deux">${champ(c.unite ? `Combien (${c.unite})` : "Combien j’en ai", `<input class="saisie" inputmode="decimal" value="${quantite(a.quantite)}" placeholder="0" data-i="ac-quantite" ${F.neuf ? "data-focus" : ""}>`)}${champ("Prix actuel, à l’unité", montant("ac-prix", a.prix, { ph: "Facultatif", fin: 8 }))}</div>${champ("Prix d’achat, à l’unité", montant("ac-achat", a.prixAchat, { ph: "Facultatif", fin: 8 }), "Pour connaître ta plus ou moins-value.")}${x.sansPrix ? `<p class="aide">${ico("info", 16)} ${a.prixAchat ? "Sans prix actuel, je compte cette ligne à son prix d’achat." : "Sans aucun prix, cette ligne compte pour 0 €. Tu pourras le compléter plus tard."}</p>` : ""}`
    : `${champ(c.dette ? "Il reste à payer" : "Ça vaut aujourd’hui", montant("ac-valeur", a.valeur, { gros: true, focus: F.neuf }))}${c.dette ? "" : ["disponible"].includes(c.groupe) ? "" : champ("Ce que ça m’a coûté", montant("ac-cout", a.cout, { ph: "Facultatif" }), "Pour connaître ta plus ou moins-value.")}`}
  ${c.dette ? `<div class="deux">${champ("Mensualité", montant("ac-mensualite", a.mensualite, { ph: "Facultatif" }))}${champ("Taux", `<span class="euro"><input inputmode="decimal" value="${a.taux === null || a.taux === undefined ? "" : h(String(a.taux).replace(".", ","))}" placeholder="Facultatif" data-i="ac-taux"><b>%</b></span>`)}</div>` : ""}
  ${suivi || c.dette || c.groupe === "disponible" ? "" : champ("Acheté le", `<input class="saisie ac-date" type="date" max="${auj()}" value="${a.depuis || ""}" data-i="ac-depuis">`, "Facultatif. Avec la date, je calcule ton gain depuis l’achat. Plusieurs achats ? Tu les ajouteras dans la fiche.")}
  ${negatif(a) ? `<p class="aide alerte">${ico("triangle-alert", 16)} Un montant négatif ne se note pas ici.${a.valeur < 0 && c.groupe === "disponible" ? " Si ton compte est dans le rouge, c’est un découvert : il se range dans ce que tu dois." : ""}</p>${a.valeur < 0 && !par && c.groupe === "disponible" ? bouton(`Noter un découvert de ${eur(-a.valeur, { clair: true })}`, "ac-decouvert", { cl: "creux" }) : ""}` : ""}
  ${taux ? `<p class="aide">${ico("info", 16)} ${h(taux.nom)} : ${pct(taux.taux, { d: 2 })} par an${taux.plafond ? `, plafond ${eur(taux.plafond * 100, { clair: true })}` : ""}.${x.valeur > (taux.plafond || Infinity) * 100 ? " <b>Tu dépasses le plafond des versements : normal si ce sont des intérêts.</b>" : ""}</p>` : ""}
  ${env.length ? `<div class="champ"><span class="et">Dans quel portefeuille ?</span><div class="puces">${env.map((e) => `<button class="puce ${a.enveloppe === e ? "on" : ""}" data-a="ac-env" data-v="${e}">${envNom(e)}</button>`).join("")}</div></div>` : ""}
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${(a.qui || E.personnes[0].id) === p.id ? "on" : ""}" data-a="ac-qui" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  ${c.groupe === "objets" && c.id !== "creance" ? "" : champ(c.dette ? "Organisme" : "Banque ou plateforme", texte("ac-pf", a.plateforme, { ph: "Facultatif", max: 40 }))}`,
  { pied: bouton(F.neuf ? "Ajouter" : "Enregistrer", "ac-ok") });
}
const ouvrirFiche = (a, neuf) => { F.a = { ...a }; F.neuf = neuf; F.mode = neuf ? classeDe(a).saisie : aParts(a) ? "quantite" : "valeur"; ouvrir("actif", fiche); };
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
  "actif-modifier": (d) => { const a = trouver(d.v); if (a) ouvrirFiche(a, false); },
  "actif-suppr": (d) => { const a = trouver(d.v); if (!a) return; confirmer({ titre: `Supprimer ${a.nom} ?`, texte: a.ops?.length ? `Cette ligne et ses ${a.ops.length} mouvements disparaissent de ton patrimoine.` : "Cette ligne disparaît de ton patrimoine." }, () => { const r = photo(); maj(() => { E.actifs = E.actifs.filter((x) => x.id !== a.id); noterPatrimoine(); }); retour() || aller("patrimoine", {}, { racine: true }); dire(`C’est supprimé : ${a.nom}`, { annuler: r }); }); },
  mouvement: (d) => { const a = trouver(d.v); if (a) ouvrirOp(a, d.t); },
  "mv-voir": (d) => { const a = trouver(d.v), o = a && opsDe(a).find((x) => x.id === d.op); if (o) ouvrirOp(a, o.t, o); },
  "mv-contre": (d) => { O.contre = d.v; rendre(); }, "mv-recu": () => { O.contre = O.contre === "echange" ? null : "echange"; rendre(); },
  "mv-d": (d, el) => { O.d = el.value || null; rendre(); },
  "mv-q": (d, el) => { const v = nombre(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v)) { O.tq = el.value; toucher("q", v === null ? null : Math.min(1e12, v)); } },
  "mv-prix": (d, el) => num(el, (v) => toucher("prix", v), 8), "mv-montant": (d, el) => num(el, (v) => (O.libre ? toucher("montant", v) : ((O.montant = v), rendre()))),
  "mv-tout": () => { const q = trouver(O.v).quantite; O.tq = quantite(q); toucher("q", q); }, "mv-moitie": () => { const q = +(trouver(O.v).quantite / 2).toFixed(8); O.tq = quantite(q); toucher("q", q); },
  "mv-ok": (d, el) => {
    if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un nombre est illisible ou négatif."); const a = trouver(O.v), r = essayer(); if (!r.ok) return non(el, r.erreur);
    const defaire = photo(), x = etatDe(a), y = etatDe(r.a), g = O.t === "vente" && O.parts && !O.id && y.encaisse !== null ? y.encaisse - (x.encaisse || 0) : null; poser(r.a); vibrer([12, 30, 20]); fermer("mv"); if (!O.id && (O.t !== "frais") && !(g < 0)) pluie(g > 0 ? 26 : 12);
    dire(O.id ? "C’est corrigé" : `${NOMS(a)[O.t]} : c’est noté${g ? `, ${eur(g, { signe: true })}` : ""}`, { annuler: defaire });
  },
  "mv-suppr": (d, el) => { const a = trouver(O.v), r = retirerOp(a, O.id); if (!r.ok) return non(el, r.erreur); const defaire = photo(); poser(r.a); fermer("mv"); dire("Mouvement supprimé", { annuler: defaire }); },
  "actif-prix": (d) => { const a = trouver(d.v); if (!a) return; Object.assign(P, { v: a.id, x: (aParts(a) ? a.prix : a.valeur) ?? null, ou: null }); ouvrir("prix", feuillePrix); },
  "prix-x": (d, el) => num(el, (v) => { P.x = v; }, aParts(trouver(P.v)) ? 8 : 0), "prix-ou": (d) => { P.ou = d.o; rendre(); },
  "prix-ok": (d, el) => {
    const a = trouver(P.v), parts = aParts(a), dette = classeDe(a).dette; if (P.x === null || P.x < 0 || document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Il manque un montant lisible.");
    let quoi = parts || dette ? "gain" : verserOuGagner(a, P.x, auj()); if (quoi === "demander") { if (!P.ou) return non(el.closest(".feuille").querySelector(".segments"), "Dis-moi d’où vient la différence."); quoi = P.ou; }
    const r = parts || dette ? { ok: true, a: valoriser(a, P.x, auj()) } : changerValeur(a, P.x, quoi, id(), auj()); if (!r.ok) return non(el, r.erreur); const defaire = photo(); poser(r.a); vibrer(); fermer("prix"); dire(`${a.nom} : c’est à jour`, { annuler: defaire });
  },
  "actif-date": (d) => { const a = trouver(d.v); if (!a) return; D.v = a.id; D.d = opsDe(a).find((o) => o.t === "achat")?.d || ""; ouvrir("date", feuilleDate); },
  "date-x": (d, el) => { D.d = el.value; },
  "date-ok": (d, el) => { if (!D.d || D.d > auj()) return non(el, D.d ? "Cette date n’est pas encore passée." : "Il manque la date."); const a = trouver(D.v), r = photo(); poser(dater(a, D.d)); vibrer(); fermer("date"); dire("Date enregistrée", { annuler: r }); },
  "credit-rembourser": (d) => { const a = trouver(d.v); R.v = a.id; R.x = a.mensualite || null; ouvrir("rembourser", feuilleRembourser); }, "remb-x": (d, el) => num(el, (v) => { R.x = v; }),
  "remb-ok": (d, el) => { const a = trouver(R.v); if (!(R.x > 0)) return non(el, "Il manque le montant."); const r = photo(), v = Math.max(0, (a.valeur || 0) - R.x); poser(valoriser(a, v, auj())); vibrer(); fermer("rembourser"); pluie(v ? 14 : 44); dire(v ? `Il reste ${eur(v)}` : "Crédit terminé, bravo !", { annuler: r }); },
  "ac-nom": (d, el) => { F.a.nom = el.value; }, "ac-pf": (d, el) => { F.a.plateforme = el.value; }, "ac-depuis": (d, el) => { F.a.depuis = el.value || null; },
  "ac-mode": (d) => { const x = mesurer(enMode(F.a, F.mode)); F.mode = d.o; if (d.o === "valeur" && (F.a.valeur === null || F.a.valeur === undefined) && x.valeur) { F.a.valeur = x.valeur; F.a.cout = x.cout; } rendre(); }, "ac-env": (d) => { F.a.enveloppe = d.v; rendre(); }, "ac-qui": (d) => { F.a.qui = d.v; rendre(); },
  "ac-valeur": (d, el) => num(el, (v) => { F.a.valeur = v; }), "ac-cout": (d, el) => num(el, (v) => { F.a.cout = v; }), "ac-prix": (d, el) => num(el, (v) => { F.a.prix = v; }, 8), "ac-achat": (d, el) => num(el, (v) => { F.a.prixAchat = v; }, 8), "ac-mensualite": (d, el) => num(el, (v) => { F.a.mensualite = v; }),
  "ac-quantite": (d, el) => { const v = nombre(el.value); if (!Number.isNaN(v)) { F.a.quantite = v === null ? null : Math.min(1e12, v); rendre(); } }, "ac-taux": (d, el) => { const v = nombre(el.value); el.closest(".euro").classList.toggle("faux", v < 0); if (!Number.isNaN(v)) F.a.taux = v; },
  "ac-ok": (d, el) => {
    let a = { ...F.a, nom: F.a.nom.trim() || classeDe(F.a).nom }; const suivi = !!a.ops?.length, vieux = trouver(a.id), neuf = F.neuf;
    if (negatif(a)) return non(el, "Un montant négatif ne se note pas ici."); if (a.depuis && a.depuis > auj()) return non(el, "Cette date d’achat n’est pas encore passée.");
    if (!suivi) { if (F.mode === "quantite") { if (!(a.quantite > 0)) return non(el, "Il manque la quantité."); a.valeur = null; a.cout = null; } else { if (a.valeur === null || a.valeur === undefined) return non(el, "Il manque un montant."); a.quantite = a.prix = a.prixAchat = null; } }
    if (!a.depuis) delete a.depuis; const v = aParts(a) ? a.prix : a.valeur, avant = vieux && (aParts(vieux) ? vieux.prix : vieux.valeur); if (!suivi && v !== null && v !== undefined && (neuf || v !== avant)) a = valoriser(a, v, auj());
    const r = photo(); poser(a); vibrer(); fermer("actif"); if (neuf) { pluie(14); aller("patrimoine", {}, { racine: true }); dire(`C’est ajouté : ${a.nom}`, { annuler: r }); } else dire("C’est enregistré", { annuler: r });
  },
  "ac-decouvert": () => { const r = photo(), a = F.a, v = -a.valeur; maj(() => { const x = trouver(a.id); if (x) x.valeur = 0; E.actifs.push({ id: id(), classe: "decouvert", nom: "Découvert", valeur: v, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: a.plateforme || "", qui: a.qui }); noterPatrimoine(); }); vibrer(); fermer("actif"); if (F.neuf) aller("patrimoine", {}, { racine: true }); dire(`Découvert de ${eur(v)} noté`, { annuler: r }); },
});
