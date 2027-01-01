// « Ma fiscalité » : ce qu'il resterait en vendant aujourd'hui, tout ou un portefeuille, et la règle de chaque contrat expliquée simplement.
// Les montants viennent de calculs/net.js, les explications de contenu/fiches-fiscales.js. Un impôt qu'on ne sait pas calculer reste « à compléter », jamais un chiffre inventé.
import { E, maj, photo, auj, avoir } from "../etat.js";
import { contexte, vendre, detail, parLigne, reduire, apresLeCap, regimeDe, dejaDu } from "../calculs/net.js";
import { depuisDebut, interetsCourus, suivies } from "../calculs/depuis-debut.js";
import { noterContrat } from "../calculs/effets.js";
import { instantane } from "../services/cours.js";
import { FISCAL } from "../contenu/taux.js";
import { ficheDe, PRUDENCE, PRUDENCE_COURTE, POUR_TOUS, DEUX_DATES, SUPPOSE } from "../contenu/fiches-fiscales.js";
import { h, ico, eur, pct, agir, aller, rendre, vibrer, dire, nav, bouton, lire, montant, pastille, segments, pluriel, mention, jourLocal } from "../ui.js";
import { pepite } from "../pepite.js";
import { regards, filtre } from "./patrimoine-vues.js";
import { ligneContrat } from "./completer.js";
import { carteImpots } from "./tard.js";
import { carteCompteur } from "./fiscal.js";
import { carteFraisVente } from "./frais-vente.js";
import { G, lignes, portefeuilles, position, prenom, vendue } from "./periodes.js";
import { datee, fPf, fPos } from "./fraicheur.js";

const S = { passe: new Set(), geste: {}, part: {}, mont: {}, quiz: {}, lignes: {} };
const TOUTES = () => lignes("biens", "tous"), ctx = (P) => contexte(E, { jour: auj(), cours: instantane(), positions: P }), manquants = (x) => x.inconnus.reduce((n, y) => n + y.ids.length, 0);
const env = (n) => (n ? `≈\u00a0${eur(n, { rond: true })}` : "0\u00a0€"), rond = (n) => eur(n, { rond: Math.abs(n) >= 100000 }), net = (n, approche) => (approche ? `≈\u00a0${eur(n, { rond: true })}` : rond(n));

const duDeja = () => dejaDu(E, { jour: auj(), cours: instantane() });
const ditDu = (D) => `${D.map((x) => `${env(x.montant)} sur tes ventes de ${x.annee}`).join(" et ")}`;
// --- les trois montants : brut, impôt, net --------------------------------------------------------------------------
const sauf = (n) => (n ? `sans l’impôt de ${pluriel(n, "ligne", "lignes")} à compléter` : "");
/** Le bouton « Fiscalité », avec ses trois montants. brut : ce qui est affiché au-dessus. */
export function boutonNet({ brut, impot, inconnus, frais = 0 }, d, { titre = "Fiscalité", cl = "", du = [], quand = "si tu vendais tout aujourd’hui" } = {}) {
  const n = inconnus.reduce((s, y) => s + y.ids.length, 0), prix = n > 0 && !impot && inconnus.every((y) => y.manque?.quoi?.join() === "cout"), dates = prix && inconnus.every((y) => y.manque.date);
  return `<button class="p-net ${cl}" data-k="p-net" data-a="${d.a || "fiscalite"}"${d.v ? ` data-v="${h(d.v)}"` : ""}${d.o ? ` data-o="${h(d.o)}"` : ""}><span class="pn-t">${ico("landmark", 17)}<b>${titre}</b><small>${quand}</small>${ico("chevron-right", 18)}</span>
  <span class="pn-c"><small>Brut</small><b>${rond(brut)}</b></span>${prix ? `<span class="pn-c large"><small>Impôt et net</small><b>Note ${dates ? (n > 1 ? "tes dates" : "ta date") : n > 1 ? "tes prix" : "ton prix"} d’achat pour les voir</b></span>` : `<span class="pn-c"><small>${frais ? "Impôt et frais" : "Impôt estimé"}</small><b>${n && !impot && !frais ? "à compléter" : env(impot + frais)}</b></span><span class="pn-c fort"><small>${n ? "Net provisoire" : "Net estimé"}</small><b>${net(brut - impot - frais, impot || frais || n)}</b></span>${frais ? `<span class="pn-d">${impot || !n ? `Impôt ${env(impot)}, frais` : "Frais"} de vente ${env(frais)}</span>` : ""}${n ? `<span class="pn-n">${sauf(n)}</span>` : ""}`}${du.length ? `<span class="pn-n">Impôt déjà à prévoir, à part : ${ditDu(du)}</span>` : ""}</button>`;
}
/** Le net de ce qu'on regarde. x : un regard de patrimoine-vues.js. */
export function netDuRegard(x) { const P = TOUTES(); return { ...vendre(ctx(P), x.L.filter((p) => !vendue(p))), brut: x.total }; }
export const carteNet = (R) => (R.x.L.some((p) => p.valeur) ? boutonNet(netDuRegard(R.x), {}, { du: duDeja() }) : "");
/** Pour le bilan : le net de tout le patrimoine sur une ligne. */
export function ligneNet(s) {
  const P = TOUTES(); if (!P.some((p) => p.valeur)) return ""; const x = vendre(ctx(P), P), n = manquants(x);
  return `<button class="bl-net" data-k="bl-net" data-a="fiscalite">${ico("landmark", 20)}<span><small>${n ? "Net provisoire, si tu vendais tout" : "Net, si tu vendais tout"}</small><b>${net(s.net - x.impot - x.frais, x.impot || x.frais || n)}</b><small>brut ${rond(s.net)}${s.dette ? ", crédits retirés" : ""}, ${n && !x.impot ? "impôt à compléter" : x.impot ? `moins ${env(x.impot)} d’impôt estimé` : "pas d’impôt estimé"}${n && x.impot ? `, ${sauf(n)}` : ""}${x.frais ? `, ${x.impot ? "et" : "moins"} ${env(x.frais)} de frais de vente` : ""}${duDeja().length ? `. Déjà à prévoir, à part : ${ditDu(duDeja())}` : ""}</small></span>${ico("chevron-right", 20)}</button>`;
}
/** Le net d'une seule ligne, dans sa fiche. */
export function carteLigneNet(a) {
  const P = TOUTES(), p = P.find((x) => x.id === a.id); if (!p || !p.valeur || p.inconnue) return ""; const r = regimeDe(p); if (r === "compte") return "";
  return `<div class="carte p-net-c">${boutonNet({ ...vendre(ctx(P), [p]), brut: p.valeur }, { a: "fiscalite-pf", v: p.portefeuille, o: a.id }, p.c.id === "obligations-non-cotees" ? { quand: "si tout t’était remboursé au nominal" } : {})}</div>`;
}
export function cartePfNet(x) { const P = TOUTES(), L = x.positions.filter((p) => p.valeur); return L.length ? `<div class="carte p-net-c">${boutonNet({ ...vendre(ctx(P), L), brut: x.valeur }, { a: "fiscalite-pf", v: x.cle })}</div>` : ""; }

// --- depuis le début : ce qui est déjà revenu, à part ---------------------------------------------------------------------
/** L : toutes les positions regardées, vendues comprises. du : l'impôt déjà à payer sur les ventes de l'année. */
function depuisLeDebut(L, C, { du = 0 } = {}) {
  const r = depuisDebut(L), courus = interetsCourus(L.filter((p) => p.valeur > 0), auj()), an = auj().slice(0, 4); if (!r && !courus) return "";
  const attente = courus ? calc(`Intérêts de ${an}, pas encore versés`, `≈\u00a0${eur(courus, { rond: courus >= 1000 })}`, "à part, estimés avec le taux de tes livrets") : ""; if (!r) return `<div class="carte fi-debut" data-k="fi-debut">${attente}</div>`;
  const K = suivies(L).filter((p) => p.valeur > 0), t = K.length ? vendre(C, K) : { impot: 0, frais: 0, inconnus: [] }, flou = manquants(t), g = r.brut - t.impot - t.frais - du, bouge = r.rendu || r.revenus; if (!bouge && !courus) return "";
  return `<div class="carte fi-debut" data-k="fi-debut"><h3>Depuis le début, tout compté</h3>
  ${calc("Ce qu’il te resterait en vendant", net(r.valeur - t.impot - t.frais, t.impot || t.frais || flou), r.sans ? `${r.sans > 1 ? `${r.sans} lignes ne sont pas comptées ici : leurs prix d’achat manquent` : "Une ligne n’est pas comptée ici : son prix d’achat manque"}. Tes comptes et tes livrets sont à part.` : "")}${r.sans ? `<button class="lien" data-a="prix-manquants">${ico("tag", 16)} Noter ce qui manque</button>` : ""}
  ${r.rendu ? calc("Déjà revenu par tes ventes", eur(r.rendu, { signe: true })) : ""}${r.revenus ? calc("Dividendes, loyers, intérêts reçus", eur(r.revenus, { signe: true })) : ""}${r.retenu ? calc("Impôt déjà retenu dessus", eur(-r.retenu)) : ""}${r.frais ? calc("Frais payés à part", eur(-r.frais)) : ""}${du ? calc("Impôt à payer sur tes ventes", `−\u00a0${env(du).replace("≈\u00a0", "")}`, "estimé") : ""}${calc("Tout ce que tu as mis", eur(-r.mis))}
  ${calc("Ton résultat", `≈\u00a0${eur(g, { signe: true, rond: Math.abs(g) >= 1000 })}`, flou ? sauf(flou) : "", g >= 0 ? "fi-tot plus" : "fi-tot moins")}${attente}
  <p class="aide">${ico("info", 16)} <span>L’argent déjà revenu est sur tes comptes, ou replacé. Il compte dans ton résultat, jamais une deuxième fois dans ton patrimoine.</span></p></div>`;
}

const barreNet = (brut, impot) => { const p = brut > 0 ? Math.max(0, Math.min(100, (impot / brut) * 100)) : 0; return `<span class="fi-barre" role="img" aria-label="${pct(p, { d: 1 })} d’impôt et de frais"><i style="width:${(100 - p).toFixed(1)}%"></i></span>`; };

// --- ce qui manque : une question à la fois, un doigt suffit ----------------------------------------------------------
const TRANCHES = FISCAL.baremeRevenus2025.valeur.map((t) => t.taux), DE_QUOI = { pea: "ton PEA", per: "ton PER", assurance: "ton assurance vie" };
function questionsDe(parts, P) {
  const vus = new Set(), Q = []; for (const x of [...parts].sort((a, b) => b.brut - a.brut)) {
    if (x.impot !== null || !x.brut || !x.manque) continue; const m = x.manque, q = m.quoi[0], nom = m.cle ? portefeuilles(P.filter((p) => p.portefeuille === m.cle))[0]?.nom || "" : P.find((p) => p.id === m.actif)?.nom || "", k = `${q}|${m.cle || m.actif || "crypto"}`; if (vus.has(k)) continue; vus.add(k); Q.push({ k, q, m, x, nom });
  } return Q;
}
// Ce qui manque, en deux ou trois mots, à la place du montant : on sait tout de suite quoi répondre.
const COURT = { verse: "total versé ?", tranche: "ta tranche d’impôt ?", cout: "prix d’achat ?", contrat: "quel contrat ?", ventes: "ventes à compléter" };
function manqueCourt(inconnus) {
  const T = new Set(inconnus.map((x) => (x.manque?.quoi?.[0] === "ouverture" ? `plus de ${x.regime === "pea" ? FISCAL.peaDuree.valeur : 8} ans ?` : COURT[x.manque?.quoi?.[0]] || "impôt à compléter"))); return T.size === 1 ? [...T][0] : `${T.size} réponses à donner`;
}
/** ici : la question se pose dans la carte du résultat, sous « à compléter ». Sinon, dans sa propre carte. */
function question({ k, q, m, x, nom }, n, ici = false) {
  const de = nom && nom.toLowerCase() !== (DE_QUOI[x.regime] || "").replace("ton ", "").toLowerCase() ? ` « ${h(nom)} »` : "", versDate = `data-a="completer" data-pf="${h(m.cle || "")}" data-q="ouverture,verse"`, puce = (o, t) => `<button class="puce" data-a="fi-dit" data-v="${h(m.cle)}" data-o="${o}">${t}</button>`;
  const [t, corps] = q === "ouverture" ? [`${x.regime === "pea" ? "Ton PEA" : "Ton assurance vie"}${de} a plus de ${x.regime === "pea" ? FISCAL.peaDuree.valeur : 8} ans ?`, `${puce("oui", "Oui")}${puce("non", "Non")}<button class="puce" ${versDate}>J’ai la date</button>`]
    : q === "verse" ? [`Combien as-tu versé sur ${DE_QUOI[x.regime] || "ce contrat"}${de}, sans les gains ?`, `<button class="puce" ${versDate}>Noter le total versé</button>`]
    : q === "tranche" ? ["Ta tranche d’impôt ? Elle est écrite sur ton avis d’impôt.", TRANCHES.map((v) => `<button class="puce" data-a="fi-tranche" data-v="${h(m.cle)}" data-o="${v}">${pct(v)}</button>`).join("") + `<button class="puce" data-a="impots">Je ne sais pas</button>`]
    : q === "cout" ? [`Combien as-tu payé${nom ? ` pour « ${h(nom)} »` : ""}${m.date ? ", et quand" : ""} ?`, `<button class="puce" data-a="completer" data-q="cout" data-v="${h(m.actif || "")}">Noter mon prix d’achat</button>`]
    : q === "contrat" ? [`« ${h(nom)} » est dans quel contrat ?`, `<button class="puce" data-a="ra-ligne" data-v="${h(m.actif)}">Le ranger</button>`]
    : ["Il manque une information sur tes ventes de crypto de cette année.", `<button class="puce" data-a="compteur-crypto">Voir ce qui manque</button>`];
  return `<div class="${ici ? "fi-q ici" : "carte fi-q"}" data-k="q-${h(k)}">${pepite({ t: 46 })}<div><small>${n > 1 ? `${n} réponses à me donner` : "Une réponse à me donner"}</small><p><b>${t}</b></p><div class="puces">${corps}</div>${n > 1 ? `<button class="lien" data-a="fi-passer" data-v="${h(k)}">Plus tard</button>` : ""}</div></div>`;
}
const demander = (parts, P, ici) => { const T = questionsDe(parts, P); if (!T.length) return ""; let Q = T.filter((q) => !S.passe.has(q.k)); if (!Q.length) { S.passe.clear(); Q = T; } return question(Q[0], T.length, ici); };

// --- la page de tout --------------------------------------------------------------------------------------------------
const etiquette = (r) => { const R = r.regimes.filter((x) => x !== "compte"); return ficheDe(R[0] || r.regimes[0]).etiquette; };
const montantDe = (r) => (r.inconnus.length ? `<b>${rond(r.brut)}</b><small class="fc-verif">${manqueCourt(r.inconnus)}</small>` : `<b>${net(r.net, r.impot || r.frais)}</b>${ditImpot(r)}`);
const ditImpot = (r) => (r.impot ? `<small>impôt ${env(r.impot)}</small>` : `<small class="plus">pas d’impôt</small>`);
const rang = (r) => `<button class="actif" data-k="fi-${h(r.cle)}" data-a="fiscalite-pf" data-v="${h(r.cle)}">${pastille(ficheDe(r.regime).icone, G[r.positions[0].groupe].serie, 40)}<span><b>${h(r.nom)}</b><small>${datee(fPf(r.positions), h([r.ou, prenom(r.qui), etiquette(r) === "pas d’impôt" ? "" : etiquette(r)].filter(Boolean).join(", ")))}</small></span><span class="a-v">${montantDe(r)}</span></button>`;
export function fiscalite() {
  const s = avoir(), P = TOUTES(), R = regards(s, P), x = R.x, L = x.L.filter((p) => !vendue(p)), C = ctx(P), d = detail(C, L), t = d.total, n = manquants(t), reste = x.total - t.impot - t.frais, noms = new Map(portefeuilles(L).map((y) => [y.cle, y])), rangs = d.rangs.map((r) => ({ ...r, nom: r.regime === "logement" ? "Épargne logement" : noms.get(r.cle)?.nom || r.nom, ou: noms.get(r.cle)?.ou || "" }));
  if (!L.some((p) => p.valeur)) return `<section class="page-actif"><h1>Ma fiscalité</h1><div class="etat-vide">${pepite({ t: 110 })}<p class="doux">Ajoute une première ligne à ton patrimoine : je te dirai sa règle d’impôt.</p></div>${bouton("Ajouter une ligne", "actif-ajouter", { icone: "plus" })}</section>`;
  const comptes = x.v === "tout" ? s.comptes.reduce((a, c) => a + c.solde, 0) : 0;
  return `<section class="page-patrimoine page-fi"><div class="bande"><h1>Ma fiscalité</h1>${filtre(R)}<div class="carte-net pt-tete" data-k="fi-${x.v}"><small class="p-titre">${x.v === "tout" ? "Ce qu’il te resterait en vendant tout" : x.v === "crypto" || x.titre === "Ma crypto" ? "Net, si tu vendais toute ta crypto" : x.livrets ? "Net, si tu retirais tout ton capital financier" : "Net, si tu vendais tous tes placements"}</small><b class="tres-gros" data-k="total" data-n="${reste}" data-rond></b><p class="p-dit">${n ? "Net provisoire" : "Net estimé"} aujourd’hui, ${t.frais ? "impôt et frais de vente retirés" : "impôt retiré"}${n ? `, ${sauf(n)}` : ""}.</p>
  <div class="fi-trois">${barreNet(x.total, t.impot + t.frais)}<p${t.frais ? ` class="trio"` : ""}><span><small>Brut</small><b>${rond(x.total)}</b></span><span><small>Impôt estimé</small><b>${n && !t.impot ? "à compléter" : env(t.impot)}</b></span>${t.frais ? `<span><small>Frais de vente</small><b>${env(t.frais)}</b></span>` : ""}</p></div></div></div>
  ${duDeja().length ? `<button class="carte fi-du" data-a="fiscal">${ico("receipt", 20)}<span><b>Impôt déjà à prévoir, à part</b><small>${ditDu(duDeja())}, à payer l’année d’après. Il n’est pas retiré du net.</small></span>${ico("chevron-right", 20)}</button>` : ""}${mention(PRUDENCE)}
  ${demander(t.parts, P)}
  ${depuisLeDebut(x.L, C, { du: x.v === "tout" ? duDeja().reduce((n, y) => n + y.montant, 0) : 0 })}
  <div class="p-bloc" data-bloc="pf"><div class="titre-bloc"><h2>Chaque portefeuille</h2><span>net, s’il est vendu seul</span></div><div class="carte liste">${rangs.map(rang).join("")}${comptes ? `<div class="actif fixe" data-k="fi-cc">${pastille("wallet", G.disponible.serie, 40)}<span><b>Les comptes de ton mois</b><small>déjà à toi</small></span><span class="a-v"><b>${rond(comptes)}</b><small class="plus">pas d’impôt</small></span></div>` : ""}${s.dette && x.v === "tout" ? `<div class="actif fixe" data-k="fi-det">${pastille("receipt", 5, 40)}<span><b>Crédits et dettes</b><small>à rendre</small></span><span class="a-v"><b>${rond(-s.dette)}</b></span></div>` : ""}
  ${Math.abs(d.effet) >= 100 ? `<div class="actif fixe" data-k="fi-effet">${pastille("layers", 1, 40)}<span><b>Tout vendre la même année</b><small>${d.effet > 0 ? "un abattement ou un seuil ne sert qu’une fois par an" : "une perte réduit l’impôt d’un gain"}</small></span><span class="a-v"><b>${eur(d.effet, { signe: true, rond: true })}</b><small>d’impôt</small></span></div>` : ""}</div></div>
  ${carteFraisVente(t)}${x.L.some((p) => p.c.groupe === "crypto") ? carteCompteur() : ""}<button class="carte vers-pf" data-a="fiscal">${pastille("receipt", 8, 44)}<span><b>Mes ventes de l’année</b><small>Ce que tu as déjà vendu, et ce que ça coûte</small></span>${ico("chevron-right", 20)}</button>${carteImpots()}</section>`;
}

// --- un portefeuille, ou une seule ligne -----------------------------------------------------------------------------------
const calc = (nom, v, sous = "", cl = "") => `<div class="calcul ${cl}"><span><b>${nom}</b>${sous ? `<small>${sous}</small>` : ""}</span><em>${v}</em></div>`;
// D'où vient l'impôt : chaque morceau, dans l'ordre où il se calcule.
function morceaux(x) {
  const T = (k) => pct(FISCAL[k].valeur), g = x.gain, L = []; if (g !== null) L.push(calc(g < 0 ? "Perte comprise dedans" : "Gain compris dedans", eur(g, { signe: g > 0 }), [x.regime === "crypto" ? "calculé sur toutes tes cryptos" : "", x.frais ? "frais de vente déjà retirés" : ""].filter(Boolean).join(", ")));
  const D = x.detail; if (x.regime === "assurance" && D) { if (D.abattu) L.push(calc("Abattement de l’année", `−\u00a0${eur(D.abattu)}`, "la part de gain sans impôt sur le revenu")); L.push(calc("Impôt", env(D.impot)), calc("Prélèvements sociaux", env(D.sociaux), `${T("prelevementsSociauxReduits")}${g > 0 && D.base < g - 100 ? ` de ${eur(D.base)} de gains sur les unités de compte. Ceux du fonds en euros les ont déjà payés` : ""}`)); }
  else if (["immobilier", "parts"].includes(x.regime) && D && x.impot) { if (D.frais || D.travaux) L.push(calc("Frais et travaux au forfait", `−\u00a0${eur(D.frais + D.travaux)}`, "ils réduisent ton gain")); L.push(calc("Impôt", env(D.impot + D.surtaxe), D.surtaxe ? "surtaxe comprise" : ""), calc("Prélèvements sociaux", env(D.sociaux))); }
  else if (x.regime === "per" && x.impot !== null && x.brut) L.push(calc("Sur tes versements", env(Math.round(((x.brut - Math.max(0, g || 0)) * (x.tranche || 0)) / 100)), `ta tranche, ${pct(x.tranche || 0)}`), calc("Sur les gains", env(Math.round((Math.max(0, g || 0) * FISCAL.pfu.valeur) / 100)), T("pfu")));
  else if (x.regime === "pea" && x.impot && !x.ferme) L.push(calc("Prélèvements sociaux, et rien d’autre", env(x.impot), `${T("prelevementsSociaux")} du gain, car le plan a plus de ${FISCAL.peaDuree.valeur} ans`));
  else if (x.regime === "metaux" && x.libre) L.push(calc("Détenu depuis 22 ans ou plus", "0\u00a0€", "exonéré, si tu peux le prouver"));
  else if (x.regime === "metaux") { L.push(calc("Taxe sur le prix", env(x.impot), T("metauxTaxe"))); if (x.autre !== null && x.autre !== undefined) L.push(calc("L’autre calcul, sur le gain", env(x.autre), "avec une facture et une date d’achat")); }
  else if (x.regime === "titres" && x.deja) L.push(calc(x.deja < 0 ? "Tes pertes de l’année" : "Tes gains déjà notés cette année", eur(x.deja, { signe: true }), x.deja < 0 ? "elles réduisent ce gain" : "déjà comptés à part"));
  if (x.op && x.impot) L.push(calc("Impôt", env(x.impot), "avec ta tranche, case 2OP : tu l’as noté dans Mes impôts"));
  if (x.avant) L.push(calc(x.avant < 0 ? "Tes pertes déjà notées cette année" : "Tes gains déjà notés cette année", eur(x.avant, { signe: x.avant > 0 }), "comptés aussi : tu passerais au-dessus du seuil"));
  if (x.sansAvant) L.push(`<p class="aide">${ico("info", 16)} <span>Tu passerais au-dessus de ${eur(FISCAL.cryptoSeuil.valeur * 100)} : tes ventes déjà faites cette année seraient taxées aussi. Il me manque un prix pour les ajouter.</span></p>`);
  if (x.petit) L.push(`<p class="aide">${ico("info", 16)} <span>${x.regime === "crypto" ? `Tes ventes de l’année restent sous ${eur(FISCAL.cryptoSeuil.valeur * 100)} : rien à payer.` : `La vente ne dépasse pas ${eur(FISCAL.objetsSeuil.valeur * 100)} : rien à payer.`}</span></p>`);
  if (x.ferme) L.push(`<p class="aide alerte">${ico("triangle-alert", 16)} <span>Avant ${FISCAL.peaDuree.valeur} ans, un retrait ferme le plan : je calcule le plan entier.</span></p>`); return L.join("");
}
// L'or et l'argent : plus rien à payer après 22 ans, à condition de choisir l'impôt sur le gain et de prouver la date.
function noteMetal(parts) {
  const M = parts.filter((x) => x.regime === "metaux"); if (!M.length) return "";
  const moins = M.some((x) => !x.libre && x.autre !== null && x.autre !== undefined && x.autre < x.impot), attend = M.filter((x) => !x.libre);
  const dates = attend.map((x) => `${M.length > 1 ? `${h(x.nom || "Ligne")} : ` : ""}${x.le ? `à partir du <b>${leJour(x.le)}</b>` : "ajoute la date d’achat pour connaître le jour"}`).join("<br>");
  return `<p class="aide">${ico("info", 16)} <span><b>0\u00a0% après 22 ans de détention</b>, avec l’impôt sur le gain et une preuve de la date (facture).${dates ? `<br>${dates}` : ""}</span></p>${moins ? `<p class="aide">${ico("lightbulb", 16)} <span>Aujourd’hui, l’autre calcul te coûte <b>moins</b> que la taxe sur le prix. Avec la facture, tu peux le demander au moment de la vente (formulaire 2092).</span></p>` : ""}`;
}
const ENTIER = ["immobilier", "objet", "residence", "usage"], cible = () => { const P = TOUTES(), p = nav.p.o ? P.find((x) => x.id === nav.p.o) : null, L = p ? [p] : P.filter((x) => x.portefeuille === nav.p.v); return { P, p, tous: L, L: L.filter((x) => x.valeur && !vendue(x)) }; };
const premierRegime = (L) => { const M = {}; for (const p of L) { const r = regimeDe(p); M[r] = (M[r] || 0) + p.valeur; } const O = Object.entries(M).sort((a, b) => (a[0] === "compte" ? 1 : 0) - (b[0] === "compte" ? 1 : 0) || b[1] - a[1]); return O.map((x) => x[0]); };
// Ce qui est vendu dans la fiche ouverte : tout, ou la part choisie. Un PEA trop jeune se ferme : on compte le plan entier.
function choisi(C, L, k, regime) {
  const c = C.contrats.get(L[0].portefeuille), ferme = regime === "pea" && c?.mur === false, bloque = ferme || L.some((p) => ENTIER.includes(regimeDe(p))), part = bloque ? 100 : S.part[k] ?? 100, V = ferme && nav.p.o ? C.P.filter((p) => p.portefeuille === L[0].portefeuille) : L; return { bloque, part, V: reduire(V, part / 100) };
}
// Les frais de vente notés, sous les trois montants : combien, et comment ils se comptent.
const ditFrais = (r) => (r.frais ? calc("Frais de vente", `−\u00a0${eur(r.frais)}`, r.fraisParts.some((y) => y.ordres) ? "tes frais par ordre, un ordre par ligne" : "la part que tu as notée") : "");
const resultat = (r, P) => { const manque = r.inconnus.length > 0; return `<div class="fi-res"><span><small>Brut</small><b>${rond(r.brut)}</b></span><span><small>Impôt estimé</small><b>${manque && !r.impot ? "à compléter" : env(r.impot)}</b></span><span class="fort"><small>${manque ? "Net provisoire" : "Net estimé"}</small><b>${manque && !r.impot ? "à compléter" : net(r.net, r.impot || r.frais)}</b></span></div>${ditFrais(r)}${manque ? `<p class="aide">${sauf(manquants(r))}</p>${demander(r.parts, P, true)}` : barreNet(r.brut, r.impot + r.frais)}`; };
function simulateur(C, L, f, k, regime, P) {
  const g = f.gestes.find((x) => x.id === S.geste[k]) || f.gestes.find((x) => x.calcul) || f.gestes[0]; if (!g) return ""; const { bloque, part, V } = choisi(C, L, k, regime), r = vendre(C, V), manque = r.inconnus.length > 0;
  const choix = f.gestes.length > 1 ? segments("fi-geste", f.gestes.map((x) => [x.id, x.nom]), g.id, { d: { v: k }, nom: "Ce que je fais" }) : "", zero = `<b class="tres-gros plus" data-k="fi-zero">0\u00a0€ d’impôt</b>`;
  const corps = g.zero ? `${zero}<p>${g.dit}</p>` : `<p>${g.dit}</p>${bloque ? "" : `<div class="curseur fi-cur"><div><span>${nav.p.o ? "J’en vends" : regime === "titres" || regime === "crypto" ? "Je vends" : "Je sors"}</span><b class="sv-val">${pct(part < 1 ? +part.toFixed(1) : Math.round(part))}</b></div><input type="range" min="5" max="100" step="5" value="${part}" style="--p:${Math.max(0, ((part - 5) / 95) * 100)}%" aria-label="Quelle part" aria-valuetext="${pct(part)}" data-i="fi-part" data-v="${h(k)}"><div class="puces">${[25, 50, 75, 100].map((v) => `<button class="puce ${part === v ? "on" : ""}" data-a="fi-part-pose" data-v="${h(k)}" data-o="${v}" aria-pressed="${part === v}">${v === 100 ? "Tout" : pct(v)}</button>`).join("")}</div>${r.brut > 0 || part < 100 ? `<label class="fi-mont"><span>Ou un montant</span>${montant("fi-montant", S.mont[k] ?? null, { d: { v: k }, nom: "Montant à sortir", ph: "En euros" })}</label>` : ""}</div>`}
  <div class="fi-res"><span><small>Brut</small><b>${rond(r.brut)}</b></span><span><small>Impôt estimé</small><b>${manque ? "à compléter" : env(r.impot)}</b></span><span class="fort"><small>Net estimé</small><b>${manque ? "à compléter" : net(r.net, r.impot || r.frais)}</b></span></div>${manque ? demander(r.parts, P, true) : barreNet(r.brut, r.impot + r.frais)}
  ${ditFrais(r)}${r.parts.length === 1 ? morceaux(r.parts[0]) : r.gain !== null ? calc(r.gain < 0 ? "Perte comprise dedans" : "Gain compris dedans", eur(r.gain, { signe: r.gain > 0 })) : ""}${[...new Set(r.parts.flatMap((x) => x.suppose))].filter((x) => SUPPOSE[x]).map((x) => `<p class="aide">${ico("info", 16)} <span>${SUPPOSE[x]}</span></p>`).join("")}${noteMetal(r.parts)}`;
  return `<div class="carte fi-sim" data-k="sim-${g.id}">${choix}${corps}<p class="aide">${PRUDENCE_COURTE}</p></div>`;
}
const leJour = (d) => { const x = jourLocal(d), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`; };
function deuxDates(C, L, k, regime) {
  const x = apresLeCap(C, L[0].portefeuille); if (!x) return ""; const { V, part } = choisi(C, L, k, regime), a = vendre(C, V), b = vendre(x.C, V); if (a.inconnus.length || b.inconnus.length) return "";
  const col = (t, r) => `<div><small>${t}</small><b>${env(r.impot)}</b><span>d’impôt</span></div>`; return `<div class="titre-bloc"><h2>Ce que change la date</h2>${part < 100 ? `<span>pour ${pct(part)}</span>` : ""}</div><div class="carte fi-dates"><div class="deux-c">${col("Aujourd’hui", a)}${col(`À partir du ${leJour(x.le)}`, b)}</div><p class="aide">${ico("info", 16)} <span>${DEUX_DATES}</span></p></div>`;
}
function quiz(regime, f) {
  if (!f.quiz) return ""; const [q, vrai, dit] = f.quiz, r = S.quiz[regime] ?? E.vus.quizFiscal?.[regime], puce = (o, t) => `<button class="puce ${r === undefined ? "" : (o === "1") === vrai ? "bon" : ""}" data-a="fi-quiz" data-v="${regime}" data-o="${o}" ${r === undefined ? "" : "disabled"}>${t}</button>`;
  return `<div class="carte fi-quiz" data-k="quiz-${regime}"><small>Vrai ou faux ?</small><p><b>${q}</b></p><div class="puces">${puce("1", "Vrai")}${puce("0", "Faux")}</div>${r === undefined ? "" : `<p class="op-dit">${ico(r === (vrai ? 1 : 0) ? "circle-check" : "lightbulb", 18)}<span><b>${r === (vrai ? 1 : 0) ? "Bien vu." : `C’est ${vrai ? "vrai" : "faux"}.`}</b> ${dit}</span></p>`}</div>`;
}
const det = (t, corps, ouvert) => (corps ? `<details class="det" ${ouvert ? "open" : ""}><summary><span>${t}</span></summary><p>${corps}</p></details>` : "");
const LIGNES = 6;
function uneParUne(C, L, k) {
  if (L.length < 2) return ""; const N = parLigne(C, L), T = [...L].sort((a, b) => b.valeur - a.valeur), vus = S.lignes[k] ? T : T.slice(0, LIGNES + 1 === T.length ? LIGNES + 1 : LIGNES);
  return `<div class="titre-bloc"><h2>Ligne par ligne</h2><span>net, si elle est vendue seule</span></div><div class="carte liste">${vus.map((p) => { const r = N.get(p.id); return `<button class="actif" data-k="fl-${h(p.id)}" data-a="fiscalite-pf" data-v="${h(p.portefeuille)}" data-o="${h(p.id)}">${pastille(p.c.icone, G[p.groupe].serie, 40)}<span><b>${h(p.nom)}</b><small>${datee(fPos(p))}, brut ${rond(p.valeur)}</small></span><span class="a-v">${montantDe(r)}</span></button>`; }).join("")}${vus.length < T.length ? `<button class="lien" data-a="fi-lignes" data-v="${h(k)}">Voir les ${T.length} lignes</button>` : ""}</div>`;
}
const regle = (f) => `<div class="titre-bloc"><h2>${f.nom}, simplement</h2></div><div class="carte fi-regle">${det("Ce qui se passe", f.passe, true)}${det("Ce qui est taxé", f.taxe)}${det("Ce qui change avec le temps", f.temps)}${det("Bon à savoir", f.limite)}${det("Où le vérifier", `<a href="${h(f.source)}" target="_blank" rel="noopener">La règle sur ${f.chez}</a>`)}</div>`;
// Tout est vendu : plus rien à simuler, il reste la règle.
const regleSeule = (r) => { const f = ficheDe(r); return `<section class="page-actif page-fi"><h1>La règle d’impôt</h1>${regle(f)}${quiz(r, f)}${bouton("Voir ma fiscalité", "fiscalite", { cl: "creux" })}<p class="aide">${ico("info", 16)} <span>${POUR_TOUS}</span></p></section>`; };
export function fiscalitePf() {
  const { P, p, L, tous } = cible(); if (!L.length && tous.length) return regleSeule(regimeDe(tous[0])); if (!L.length) return `<section class="page-actif"><div class="etat-vide">${ico("folder-open", 40)}<h1>Rien à calculer ici</h1><p class="doux">Cette ligne ou ce portefeuille n’a pas de valeur connue.</p></div>${bouton("Voir ma fiscalité", "fiscalite")}</section>`;
  const C = ctx(P), R = premierRegime(L), regime = R[0], f = ficheDe(regime), pf = portefeuilles(P.filter((x) => x.portefeuille === L[0].portefeuille))[0], k = `${L[0].portefeuille}|${p?.id || ""}`, t = vendre(C, L), nom = p ? p.nom : pf.nom, dates = deuxDates(C, L, k, regime), melange = !p && R.filter((x) => x !== "compte").length > 1;
  return `<section class="page-actif page-fi"><div class="ac-tete">${pastille(f.icone, G[L[0].groupe].serie, 52)}<div><h1>${h(nom)}</h1><small>${h([p ? pf.nom : pf.ou, prenom(L[0].qui), melange ? "" : f.etiquette].filter(Boolean).join(", "))}</small></div></div>
  ${melange ? `<div class="carte fi-sim"><p>Si tu vendais tout ce qui est ici. Plusieurs règles se mélangent : touche une ligne pour voir la sienne.</p>${resultat(t, P)}<p class="aide">${PRUDENCE_COURTE}</p></div>${uneParUne(C, L, k)}` : `${simulateur(C, L, f, k, regime, P)}${dates}
  ${regle(f)}${quiz(regime, f)}${uneParUne(C, L, k)}`}
  ${depuisLeDebut(tous, C)}${ligneContrat({ portefeuille: L[0].portefeuille })}
  <p class="aide">${ico("info", 16)} <span>${POUR_TOUS}</span></p>${mention(PRUDENCE)}</section>`;
}

const repondre = (cle, x) => { const r = photo(), z = noterContrat(JSON.parse(JSON.stringify({ actifs: E.actifs, contrats: E.contrats, personnes: E.personnes, fiscal: E.fiscal })), { portefeuille: cle, ...x }, { jour: auj() }); if (!z.ok) return dire(z.erreur || "Je n’ai pas pu le noter.", { ton: "non" }); maj(() => noterContrat(E, { portefeuille: cle, ...x }, { jour: auj() })); vibrer(); dire("C’est noté", { annuler: r }); };
agir({
  fiscalite: () => aller("fiscalite"), "fiscalite-pf": (d) => { const p = d.o && position(d.o); aller("fiscalite-pf", { v: d.v || p?.portefeuille, ...(d.o ? { o: d.o } : {}) }); },
  "fi-dit": (d) => repondre(d.v, { mur: d.o === "oui" }), "fi-tranche": (d) => repondre(d.v, { tranche: +d.o }), "fi-passer": (d) => { S.passe.add(d.v); vibrer(6); rendre(); },
  "fi-geste": (d) => { S.geste[d.v] = d.o; vibrer(6); rendre(); }, "fi-part": (d, el) => { S.part[d.v] = +el.value; delete S.mont[d.v]; rendre(); }, "fi-part-pose": (d) => { S.part[d.v] = +d.o; delete S.mont[d.v]; vibrer(6); rendre(); },
  // Un montant en euros : la part se calcule sur ce que vaut le tout. Au-delà, c'est tout.
  "fi-montant": (d, el) => { const v = lire(el.value), tout = cible().L.reduce((n, p) => n + p.valeur, 0), faux = Number.isNaN(v) || v < 0; el.closest(".euro").classList.toggle("faux", faux); if (faux || !tout) return; S.mont[d.v] = v; S.part[d.v] = v > 0 ? Math.min(100, (v / tout) * 100) : 100; rendre(); }, "fi-lignes": (d) => { S.lignes[d.v] = true; rendre(); },
  "fi-quiz": (d) => { S.quiz[d.v] = +d.o; maj(() => { E.vus.quizFiscal = { ...(E.vus.quizFiscal || {}), [d.v]: +d.o }; }); vibrer(); },
});
