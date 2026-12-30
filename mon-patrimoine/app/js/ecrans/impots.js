// « Mes impôts » : l'année passée, celle en cours et celle qui vient. Trois vues : l'impôt estimé avec la tranche, les cases de la déclaration, les dates et les oublis.
// Les calculs viennent de calculs/declaration.js, les textes de contenu/impots.js. Tout est facultatif, et rien n'est envoyé : la personne remplit sa déclaration elle-même.
import { E, maj, photo, auj, parcours } from "../etat.js";
import { anneesVues, etatAnnee, anneeImpot, casesDe, noterPlus, plusDe } from "../calculs/declaration.js";
import { noterRevenu } from "../calculs/revenus-impot.js";
import { profilDe, noterProfil, effacerProfil, foyers, SECOND } from "../calculs/profil.js";
import { SITUATIONS } from "../calculs/impot-revenu.js";
import { instantane } from "../services/cours.js";
import { copierVite } from "../services/fichiers.js";
import { CREDITS } from "../contenu/fiscalite.js";
import { PRUDENCE } from "../contenu/fiches-fiscales.js";
import { CALENDRIER, SANS_DATE, PROBABLE, OUBLIS, OUVRIR, SIMULATEUR, COMPARE, RECOPIE, CASES_CHANGENT, CASES_DE, MOINS_HAUT, NE_NOTE_PAS } from "../contenu/impots.js";
import { h, ico, eur, pct, agir, aller, rendre, vibrer, dire, secouer, ouvrir, fermer, feuille, confirmer, bouton, champ, montant, inter, segments, pastille, pluriel, mention, lire, pluie } from "../ui.js";
import { pepite } from "../pepite.js";

const S = { an: null, foyer: null, vue: "impot", passe: new Set(), ouverte: null, tous: false }, F = {};
const pat = () => parcours() === "patrimoine", prudence = () => (pat() ? PRUDENCE : PRUDENCE.replace(" ou en placement", ""));
// En budget et en épargne, seuls les revenus comptent : les placements restent pour le parcours patrimoine.
const monde = () => (pat() ? E : { ...E, actifs: [] });
const foyerVu = (L = foyers(monde())) => L.find((f) => f.id === S.foyer) || L[0];
const anVu = () => { const L = anneesVues(auj()); return L.includes(S.an) ? S.an : L.find((a) => etatAnnee(a, auj()) !== "faite") ?? L[1]; };
const rond = (c) => eur(c, { rond: true }), env = (c) => (c ? `≈\u00a0${rond(c)}` : "0\u00a0€"), nomDe = (q, f) => (q === SECOND ? "Personne 2" : (E.personnes.length > 1 && E.personnes.find((p) => p.id === q)?.nom) || (f.gens.length > 1 ? `Personne ${f.gens.indexOf(q) + 1}` : ""));
const calcul = (an = anVu(), f = foyerVu()) => anneeImpot(monde(), f, an, { jour: auj(), cours: pat() ? instantane() : null });

/** Une ligne pour les autres pages : la tranche et l'impôt estimé de l'année à déclarer. */
export function resumeImpots() {
  const an = anVu(), Y = calcul(an); return Y.calcul ? `Tranche estimée : ${pct(Y.tranche)}, impôt ${env(Y.total)} pour ${an}` : "Ta tranche, tes cases, les dates";
}
export const carteImpots = () => `<button class="carte vers-pf" data-k="vers-impots" data-a="impots">${pastille("landmark", 8, 44)}<span><b>Mes impôts</b><small>${resumeImpots()}</small></span>${ico("chevron-right", 20)}</button>`;

// --- Pépite demande, une question à la fois ------------------------------------------------------------------------------
const puce = (a, o, t, d = "") => `<button class="puce" data-a="${a}" data-o="${h(o)}"${d}>${t}</button>`;
function questions(Y) {
  const P = Y.profil, Q = [], an = Y.annee, f = Y.foyer, q = (k, t, corps, aide = "") => Q.push({ k: `${k}:${an}`, t, corps, aide }), ok = E.vus.revOk || [];
  if (!P.situation) q("situation", "Ta situation, pour compter tes parts ?", SITUATIONS.map((s) => puce("im-situation", s.id, h(s.nom))).join(""));
  if (P.situation && E.fiscal?.profil?.enfants === undefined) q("enfants", "Des enfants à ta charge ?", [0, 1, 2, 3].map((n) => puce("im-enfants", n, n === 3 ? "3 ou plus" : n || "Aucun")).join("") + `<button class="puce" data-a="im-profil">En garde alternée</button>`);
  if (P.situation && !P.joint && P.situation !== "couple" && P.enfants + P.alternes > 0 && E.fiscal?.profil?.isole === undefined) q("isole", "Tu élèves tes enfants sans vivre en couple ?", puce("im-isole", "1", "Oui") + puce("im-isole", "0", "Non"), "Ça peut donner une demi-part en plus.");
  for (const g of Y.revenus.gens) {
    const de = nomDe(g.qui, f), cle = `${an}:${g.qui}`, noter = `<button class="puce" data-a="im-rev" data-v="${h(g.qui)}">${g.source ? "Noter le vrai montant" : "Le noter"}</button>`;
    if (!g.source) q(`rev${g.qui}`, `Quel revenu imposable en ${an}${de ? ` pour ${h(de)}` : ""} ?`, noter + `<button class="puce" data-a="im-zero" data-v="${h(g.qui)}">Aucun revenu</button>`, "C’est le cumul « net imposable » du bulletin de décembre.");
    else if (g.source !== "note" && !ok.includes(cle)) q(`rev${g.qui}`, `${de ? `${h(de)} : r` : "R"}evenu imposable ${an}, à peu près ${rond((g.salaires || 0) + (g.pensions || 0))} ?`, puce("im-ok", cle, "Ça me va") + noter, g.source === "mois" ? `D’après ${g.mois > 1 ? `les ${g.mois} mois` : "le mois"} de paie notés sur le site.` : `Comme en ${g.de}, faute de mieux.`);
  }
  if (Y.placements.dividendes + Y.placements.interets > 0 && E.fiscal?.source === undefined && !Y.placements.retenu) q("source", "Ta banque retient l’impôt sur tes dividendes et intérêts ?", puce("im-source", "1", "Oui") + puce("im-source", "0", "Non"), "Les banques françaises le font presque toujours. Un courtier étranger, non.");
  for (const m of Y.manque) {
    if (m.quoi === "charges") q("charges", `Tes loyers de ${an} dépassent la limite du calcul simple. Combien de charges as-tu payées ?`, `<button class="puce" data-a="completer" data-q="charges" data-an="${an}" data-qui="${h(m.qui)}">Noter mes charges</button>`);
    if (m.quoi === "cout") q(`cout${m.actif}`, `Combien avais-tu payé « ${h(E.actifs.find((a) => a.id === m.actif)?.nom || "cette ligne")} » ?`, `<button class="puce" data-a="completer" data-q="cout" data-v="${h(m.actif)}">Noter mon prix d’achat</button>`, "Sans lui, je ne connais pas ton gain.");
    if (m.quoi === "ventes") q("ventes", "Il manque une information sur tes ventes de crypto.", `<button class="puce" data-a="fiscal" data-an="${an}">Voir ce qui manque</button>`);
    if (m.quoi === "contrat") q(`contrat${m.actif}`, "Il me manque la date d’ouverture et le total versé d’un contrat d’où tu as sorti de l’argent.", `<button class="puce" data-a="completer" data-q="ouverture,verse" data-pf="${h(m.cle)}">Les noter</button>`);
  }
  if (E.fiscal?.etranger === undefined) q("etranger", "Un compte dont l’IBAN ne commence pas par FR ?", puce("im-etranger", "1", "Oui") + puce("im-etranger", "0", "Non"), "Certaines banques en ligne en donnent un. Il se déclare, même vide.");
  if (Y.calcul?.impot > 0 && Y.deja === null && Y.revenus.sur) q("deja", `Combien d’impôt a déjà été retiré de tes paies en ${an} ?`, `<button class="puce" data-a="im-rev" data-v="${h(f.gens[0])}">Le noter</button>`, "C’est écrit sur le même bulletin de décembre.");
  return Q;
}
function demander(Y) {
  const T = questions(Y); if (!T.length) return ""; let L = T.filter((q) => !S.passe.has(q.k)); if (!L.length) return `<button class="lien" data-a="im-reprendre">${pluriel(T.length, "réponse", "réponses")} à compléter</button>`; const q = L[0];
  return `<div class="carte fi-q" data-k="q-${h(q.k)}">${pepite({ t: 46 })}<div><small>${T.length > 1 ? `${T.length} petites questions` : "Une petite question"}</small><p><b>${q.t}</b></p>${q.aide ? `<small>${q.aide}</small>` : ""}<div class="puces">${q.corps}</div><button class="lien" data-a="im-passer" data-v="${h(q.k)}">Plus tard</button></div></div>`;
}

// --- l'impôt estimé --------------------------------------------------------------------------------------------------------
const calc = (nom, v, sous = "", cl = "") => `<div class="calcul ${cl}"><span><b>${nom}</b>${sous ? `<small>${sous}</small>` : ""}</span><em>${v}</em></div>`, e100 = (x) => rond(Math.round(x * 100));
// L'escalier : une marche par tranche, remplie jusqu'où va le revenu par part. Pépite se tient sur la marche du haut.
function escalier(X) {
  const q = X.plafonne ? X.imposable / X.foyer.base : X.quotient, T = X.bareme.tranches; let bas = 0; const ici = T.findIndex(([m]) => m === null || q <= m);
  const M = T.map(([max, taux], i) => { const p = q <= bas ? 0 : max === null ? 1 : Math.min(1, (q - bas) / (max - bas)), b = bas; bas = max ?? bas; return `<li class="${i === ici ? "ici" : p ? "fait" : ""}" style="--m:${i};--p:${Math.round(p * 100)}%">${i === ici ? pepite({ t: 34 }) : ""}<i></i><b>${pct(taux)}</b><small>${max === null ? "et plus" : eur(max * 100, { rond: true })}</small>${i === ici ? `<span class="lecteur">Tu es ici, à partir de ${eur(b * 100, { rond: true })}</span>` : ""}</li>`; }).join("");
  const avant = ici ? T[ici - 1][0] : 0, t = T[ici][1]; return `<div class="titre-bloc"><h2>Ton escalier</h2><span>tranche estimée : ${pct(t)}</span></div><div class="carte im-esc" data-k="esc"><ol aria-label="Les tranches, par part">${M}</ol><p>${t ? `Seul l’argent au-dessus de <b>${eur(avant * 100, { rond: true })}</b> par part est taxé à ${pct(t)}. Le reste est taxé moins, ou pas du tout.` : "Tes revenus restent sur la première marche : pas d’impôt dessus."}</p>${X.impot ? `<p class="doux">En tout, ton impôt fait <b>${pct(X.moyen)}</b> du revenu imposable, avec ${X.foyer.parts.toLocaleString("fr-FR")} ${X.foyer.parts >= 2 ? "parts" : "part"}.</p>` : ""}</div>`;
}
function pasAPas(X) {
  const L = [calc("Tes revenus de l’année", e100(X.brut)), X.abattu ? calc("Abattement ou frais", `−\u00a0${e100(X.abattu)}`, "10 % enlevés d’office, ou tes frais réels") : "", X.deductions ? calc("Versements déduits", `−\u00a0${e100(X.deductions)}`) : "", X.age ? calc("Abattement après 65 ans", `−\u00a0${e100(X.age)}`) : "", calc("Revenu imposable", e100(X.imposable)), calc(`Divisé par ${X.foyer.parts.toLocaleString("fr-FR")}`, e100(X.quotient), "tes parts : une par adulte, plus les enfants"), calc("Impôt des marches", e100(X.droits), X.plafonne ? "l’avantage des enfants est limité, et tu atteins la limite" : ""), X.decote ? calc("Coup de pouce des petits impôts", `−\u00a0${e100(X.decote)}`, "la décote, automatique") : "", X.exempte ? calc("Trop petit pour être demandé", "0\u00a0€", "sous 61 €, rien n’est à payer") : "", calc("Impôt sur le revenu", e100(X.impot))];
  return `<details class="det"><summary><span>Le calcul, pas à pas</span></summary><div>${L.join("")}</div></details>`;
}
const LIEN = { gains: "fiscal", crypto: "fiscal", coupons: "fiscal" };
function lignes(Y) {
  if (Y.lignes.length < 2 && !Y.credits) return ""; const l = (x) => { const v = x.montant === null ? `<span class="fc-verif">à compléter</span>` : env(x.montant), c = calc(x.nom, v, [x.note, x.quand === "source" && x.montant ? "déjà pris" : ""].filter(Boolean).join(" ")); return LIEN[x.id] ? `<button class="im-l" data-a="fiscal" data-an="${Y.annee}">${c}${ico("chevron-right", 18)}</button>` : c; };
  return `<div class="titre-bloc"><h2>D’où vient ce chiffre</h2></div><div class="carte im-lignes">${Y.lignes.map(l).join("")}${Y.credits ? calc("Tes crédits d’impôt", `−\u00a0${rond(Y.credits)}`, "garde ou emploi à domicile") : ""}</div>`;
}
const deuxFois = (d) => (d ? `<div class="titre-bloc"><h2>Deux façons de calculer</h2></div><div class="carte fi-dates"><p>Pour tes dividendes, tes intérêts et tes gains, il existe deux calculs. Les voici.</p><div class="deux-c"><div><small>Au taux fixe</small><b>${env(d.fixe * 100)}</b><span>celui d’office</span></div><div><small>Avec ta tranche</small><b>${env(d.bareme * 100)}</b><span>si tu le demandes</span></div></div><p class="aide">${ico("info", 16)} <span>Le choix vaut pour tous ces revenus à la fois. Le simulateur officiel compare aussi les deux.</span></p></div>` : "");
const situationDite = (P) => { const s = SITUATIONS.find((x) => x.id === P.situation), n = P.enfants + P.alternes; return s ? `${s.court || s.nom}${n ? `, ${pluriel(n, "enfant")}` : ""}` : "À compléter"; };
function profil(Y) {
  const f = Y.foyer, r = (g) => { const v = (g.salaires || 0) + (g.pensions || 0); return g.source === "note" ? rond(v) : g.source ? `à peu près ${rond(v)}` : "à compléter"; }, rang = (icone, t, s, a, d = "") => `<button class="rang" data-a="${a}"${d}>${pastille(icone, 1, 40)}<span><b>${t}</b><small>${s}</small></span>${ico("pencil", 18)}</button>`;
  const ajouts = ["garde", "domicile", "per", "pertes"].filter((k) => plusDe(E, f, Y.annee, k)).length;
  return `<div class="titre-bloc"><h2>Tes réponses</h2></div><div class="carte rangs">${rang("users", "Ma situation", situationDite(Y.profil), "im-profil")}${Y.revenus.gens.map((g) => rang("wallet", `Revenu imposable ${Y.annee}`, `${nomDe(g.qui, f) ? `${h(nomDe(g.qui, f))} : ` : ""}${r(g)}`, "im-rev", ` data-v="${h(g.qui)}"`)).join("")}${rang("plus", "Ce qui change mon impôt", ajouts ? pluriel(ajouts, "montant noté", "montants notés") : pat() ? "Garde, aide à domicile, PER, pertes d’avant" : "Garde d’enfant, aide à domicile", "im-plus")}</div>`;
}
const dejaDit = (Y) => (Y.reste === null ? (Y.credits && Y.calcul ? ["Après ce crédit", env(Math.max(0, Y.total - Y.credits))] : "") : Y.reste >= 0 ? ["Reste à payer", env(Y.reste)] : ["Te serait rendu", env(-Y.reste)]);
function vueImpot(Y) {
  return `${demander(Y)}${Y.calcul ? escalier(Y.calcul) : ""}${lignes(Y)}${deuxFois(Y.deux)}${Y.calcul ? `<div class="carte dets">${pasAPas(Y.calcul)}</div>` : ""}${profil(Y)}<p class="aide">${ico("info", 16)} <span>${MOINS_HAUT}</span></p>`;
}

// --- les cases ------------------------------------------------------------------------------------------------------------
const vues = (an) => E.vus.casesVues?.[an] || [], cleCase = (c) => (c.qui ? `${c.c}:${c.qui}` : c.c), enEuros = (c) => rond(Math.round(c / 100) * 100);
function uneCase(c, an, f) {
  const k = cleCase(c), ok = vues(an).includes(k), ouverte = S.ouverte === k, de = c.qui ? `, ${h(nomDe(c.qui, f))}` : "", dit = c.etat === "copier" ? RECOPIE(c.ou) : c.etat === "manque" ? "Il me manque une information pour calculer ce montant." : c.etat === "environ" ? `À peu près, d’après tes mois. Le vrai montant est sur ${c.ou}.` : COMPARE(c.ou);
  const v = c.montant === null ? `<small class="${c.etat === "manque" ? "fc-verif" : ""}">${c.etat === "manque" ? "à compléter" : c.c === "8UU" ? "à cocher" : "à recopier"}</small>` : `<b>${c.etat === "environ" ? "≈\u00a0" : ""}${enEuros(c.montant)}</b>`;
  return `<div class="im-case ${ok ? "ok" : ""}" data-k="ca-${h(k)}"><button class="im-c" data-a="im-case" data-v="${h(k)}" aria-expanded="${ouverte}"><em>${ok ? ico("check", 20) : h(c.c)}</em><span><b>${c.nom}${de}</b><small>${ok ? `case ${h(c.c)}, ` : ""}formulaire ${h(c.form)}</small></span><span class="a-v">${v}</span></button>${ouverte ? `<div class="im-dit"><p>${dit}</p>${c.plus ? `<p class="aide">${ico("lightbulb", 16)} <span>${c.plus}</span></p>` : ""}<div class="duo">${c.montant !== null ? bouton("Copier", "im-copier", { cl: "creux", icone: "copy", d: { v: k } }) : c.etat === "manque" ? (c.actif ? bouton("Compléter", "completer", { cl: "creux", d: { q: "cout", v: c.actif } }) : c.ventes ? bouton("Compléter", "fiscal", { cl: "creux", d: { an } }) : bouton("Compléter", "im-rev", { cl: "creux", d: { v: c.qui || f.gens[0] } })) : ""}${bouton(ok ? "À revoir" : "C’est vérifié", "im-verif", { cl: ok ? "creux" : "plein", icone: ok ? "undo-2" : "check", d: { v: k } })}</div></div>` : ""}</div>`;
}
function vueCases(Y) {
  const an = Y.annee, L = casesDe(monde(), Y.foyer, an, Y), n = L.filter((c) => vues(an).includes(cleCase(c))).length; if (!L.length) return `${demander(Y)}<div class="etat-vide">${pepite({ t: 90 })}<p class="doux">Rien à écrire pour l’instant. Dis-moi ton revenu : je prépare tes cases.</p></div>${bouton("Noter mon revenu", "im-rev", { d: { v: Y.foyer.gens[0] } })}`;
  return `<div class="titre-bloc"><h2>Ta feuille, case par case</h2><span>${n} sur ${L.length} vérifiées</span></div><span class="barre im-av" role="img" aria-label="${n} cases vérifiées sur ${L.length}"><i style="width:${Math.round((n / L.length) * 100)}%"></i></span>${an + 1 !== CASES_DE ? mention(CASES_CHANGENT) : ""}<div class="carte im-cases">${L.map((c) => uneCase(c, an, Y.foyer)).join("")}</div>
  ${bouton("Copier toute ma feuille", "im-tout", { cl: "creux", icone: "copy" })}<a class="btn plein large" href="${OUVRIR}" target="_blank" rel="noopener">${ico("external-link", 20)}<span>Ouvrir impots.gouv.fr</span></a><p class="aide">${ico("info", 16)} <span>Le site ne remplit pas et n’envoie pas ta déclaration : c’est toi qui la valides.</span></p>`;
}

// --- les dates et les oublis ------------------------------------------------------------------------------------------------
const oublisDe = (Y) => { const X = Y.placements, L = OUBLIS.filter((o) => pat() || !o.de), pour = L.filter((o) => o.tous || o.pour?.(X, E, Y.profil)); return { pour, autres: L.filter((o) => !pour.includes(o)) }; };
function vueDates(Y) {
  const an = Y.annee, C = CALENDRIER[an + 1], d = auj(), prochain = C?.find(([x]) => x >= d), sur = C?.every((x) => x[4]), { pour, autres } = oublisDe(Y), faits = E.vus.oublisVus?.[an] || [], un = (o) => `<div class="im-oubli" data-k="ou-${o.id}"><button class="coche" role="checkbox" aria-checked="${faits.includes(o.id)}" aria-label="J’y ai pensé" data-a="im-oubli" data-v="${o.id}">${faits.includes(o.id) ? ico("check", 18) : ""}</button><details class="det"><summary><span>${o.t}</span></summary><p>${o.d}</p></details></div>`;
  return `<div class="titre-bloc"><h2>Les dates de ${an + 1}</h2><span>pour tes revenus de ${an}</span></div>${C ? `<ol class="carte im-dates">${C.map((x) => `<li class="${x[0] < d ? "passe" : x === prochain ? "ici" : ""}"><i>${x[0] < d ? ico("check", 14) : ""}</i><div><small>${x[1]}${x[4] || sur ? "" : ", probable"}</small><b>${x[2]}</b>${x[3] ? `<p>${x[3]}</p>` : ""}</div></li>`).join("")}</ol>${sur ? "" : mention(PROBABLE)}` : `<div class="carte"><p>${SANS_DATE}</p></div>`}
  <div class="titre-bloc"><h2>Les oublis fréquents</h2><span>${pour.filter((o) => faits.includes(o.id)).length} sur ${pour.length}</span></div><div class="carte im-oublis">${pour.map(un).join("")}${autres.length ? (S.tous ? autres.map(un).join("") : `<button class="lien" data-a="im-tous">Voir ${autres.length > 1 ? `les ${autres.length} autres` : "l’autre"}</button>`) : ""}</div>
  <div class="carte rangs"><a class="rang" href="${SIMULATEUR}" target="_blank" rel="noopener">${pastille("landmark", 1, 40)}<span><b>Le simulateur officiel</b><small>Pour comparer avec mon estimation</small></span>${ico("external-link", 18)}</a><a class="rang" href="${CREDITS.source}" target="_blank" rel="noopener">${pastille("book-open", 3, 40)}<span><b>La brochure des impôts</b><small>Réductions et crédits, page par page</small></span>${ico("external-link", 18)}</a></div>`;
}

const VUES = [["impot", "Mon impôt"], ["cases", "Mes cases"], ["dates", "Dates"]], QUAND = (an) => { const L = anneesVues(auj()); return ["passée", "en cours", "à venir"][L.indexOf(an)]; };
export function impots() {
  const an = anVu(), L = foyers(monde()), f = foyerVu(L), Y = calcul(an, f), etat = etatAnnee(an, auj()), B = Y.bareme, r = dejaDit(Y), flou = Y.manque.some((m) => m.quoi !== "revenus");
  return `<section class="page-patrimoine page-fi page-im"><div class="bande"><h1>Mes impôts</h1><div class="p-filtre im-ans" role="radiogroup" aria-label="Année des revenus">${anneesVues(auj()).map((a) => `<button role="radio" aria-checked="${a === an}" data-a="im-an" data-v="${a}"><b>${a}</b><small>${QUAND(a)}</small></button>`).join("")}</div>${L.length > 1 ? segments("im-foyer", L.map((x) => [x.id, h(nomDe(x.id, { gens: [x.id, ""] }) || "Toi")]), f.id, { nom: "La déclaration de" }) : ""}
  <div class="carte-net pt-tete" data-k="im-${an}-${h(f.id)}"><small class="p-titre">Impôt estimé sur ${f.couple ? "les" : "tes"} revenus de ${an}</small>${Y.calcul ? `<b class="tres-gros" data-k="total" data-n="${Y.total}" data-rond></b>` : `<b class="tres-gros im-vide">${Y.total ? env(Y.total) : "À compléter"}</b>`}<p class="p-dit">${Y.calcul ? `Tranche estimée : ${pct(Y.tranche)}${flou ? ". Il manque encore des informations" : ""}.` : "Réponds à Pépite, une question à la fois."} ${etat === "faite" ? `Déclaré au printemps ${an + 1}.` : etat === "ouverte" ? "C’est le moment de déclarer." : `À déclarer au printemps ${an + 1}.`}</p>
  ${r ? `<div class="fi-trois"><p><span><small>${Y.reste === null ? "Crédits d’impôt" : `Déjà retiré ${f.couple ? "des" : "de tes"} paies`}</small><b>${rond(Y.reste === null ? Y.credits : Y.deja)}</b></span><span><small>${r[0]}</small><b>${r[1]}</b></span></p></div>` : ""}</div></div>
  ${segments("im-vue", VUES, S.vue, { nom: "Ce que je regarde" })}${S.vue === "cases" ? vueCases(Y) : S.vue === "dates" ? vueDates(Y) : vueImpot(Y)}
  ${mention(`${prudence()}${B.repris ? ` Le barème de ${an} n’existe pas encore : je prends le dernier connu. Il peut encore changer.` : B.vote ? " Barème voté le 18 décembre 2026, pas encore publié. Il peut encore changer." : ""}`)}</section>`;
}

// --- les feuilles : situation, revenus, ce qui change l'impôt --------------------------------------------------------------------
const pm = (nom, k, n, max = 15) => `<div class="compteur"><span>${nom}</span><div><button class="rond" data-a="im-pm" data-v="${k}" data-o="-1" aria-label="Un de moins" ${n < 1 ? "disabled" : ""}>${ico("minus", 18)}</button><b>${n}</b><button class="rond" data-a="im-pm" data-v="${k}" data-o="1" aria-label="Un de plus" ${n >= max ? "disabled" : ""}>${ico("plus", 18)}</button></div></div>`;
function feuilleProfil() {
  const P = profilDe(E), L = foyers(monde()), n = P.enfants + P.alternes; return feuille("Ma situation", `<div class="puces">${SITUATIONS.map((s) => `<button class="puce ${P.situation === s.id ? "on" : ""}" aria-pressed="${P.situation === s.id}" data-a="im-situation" data-o="${s.id}">${ico(s.icone, 17)} ${h(s.nom)}</button>`).join("")}</div><p class="aide">${P.joint ? "Mariage et pacs : une seule déclaration pour deux." : P.situation === "couple" ? "Sans mariage ni pacs, chacun fait sa déclaration." : "Tout est facultatif."}</p>
  ${pm("Enfants à charge", "enfants", P.enfants)}${pm("En garde alternée", "alternes", P.alternes)}
  ${n && L.length > 1 ? `<div class="champ"><span class="et">Les enfants sont sur la déclaration de</span>${segments("im-chez", L.map((f) => [f.id, h(nomDe(f.id, { gens: [f.id, ""] }))]), P.chez || L[0].id, { nom: "Les enfants sont sur la déclaration de" })}</div>` : ""}
  ${n && P.situation && !P.joint && P.situation !== "couple" ? inter("im-seul", P.isole, "J’élève mes enfants sans vivre en couple", { aide: "Ça peut donner une demi-part en plus" }) : ""}
  <details class="det" ${P.naissances.length ? "open" : ""}><summary><span>Plus de 65 ans ?</span></summary><div class="champ"><p class="doux">L’année de naissance suffit. Elle donne un abattement si le revenu est modeste.</p>${foyerVu().gens.map((q) => champ(nomDe(q, foyerVu()) ? `Année de naissance, ${h(nomDe(q, foyerVu()))}` : "Année de naissance", `<input class="saisie" inputmode="numeric" maxlength="4" placeholder="Facultatif" value="${P.naissances.find((x) => x.qui === q)?.annee || ""}" data-c="im-naissance" data-v="${h(q)}">`)).join("")}</div></details>
  <p class="aide">${ico("lock", 16)} <span>Ces réponses servent seulement à ce calcul. Elles ne partent jamais vers une IA. ${NE_NOTE_PAS}</span></p>${E.fiscal?.profil ? `<button class="lien rouge" data-a="im-effacer">Effacer ce que j’ai répondu</button>` : ""}`, { pied: bouton("C’est bon", "fermer") });
}
function feuilleRevenu() {
  const f = foyerVu(), n = nomDe(F.qui, f); return feuille(`Revenus de ${F.an}${n ? `, ${h(n)}` : ""}`, `${F.environ ? `<p class="op-dit">${ico("lightbulb", 18)}<span>D’après tes mois, je dirais à peu près <b>${rond(F.environ)}</b>.</span></p>` : ""}
  ${champ("Net imposable de l’année", montant("im-salaires", F.salaires, { gros: true, focus: true, ph: "À compléter", nom: "Net imposable de l’année" }), "Le cumul « net imposable » de ton bulletin de décembre. Il est un peu plus haut que ce qui arrive sur ton compte.")}
  ${champ("Impôt déjà retiré de tes paies", montant("im-retenu", F.retenu, { ph: "Facultatif", nom: "Impôt déjà retiré" }), "Écrit sur le même bulletin : « impôt sur le revenu prélevé à la source », en cumul.")}
  <details class="det" ${F.pensions || F.frais ? "open" : ""}><summary><span>Retraite, frais réels</span></summary><div class="champ">${champ("Pension de retraite imposable", montant("im-pensions", F.pensions, { ph: "Facultatif", nom: "Pension de retraite imposable" }))}${champ("Frais réels de travail", montant("im-frais", F.frais, { ph: "Facultatif", nom: "Frais réels" }), "Seulement si tu les choisis à la place des 10 %. Trajets, repas : il faut pouvoir les prouver.")}</div></details>`, { pied: bouton("Enregistrer", "im-rev-ok") });
}
const AJOUTS = () => [["garde", "Garde d’un enfant de moins de 6 ans", "Crèche, assistante maternelle, garderie. Ce que tu as payé, aides de la CAF retirées."], ["domicile", "Emploi à domicile", "Ménage, jardin, garde à la maison, soutien scolaire."], ...(pat() ? [["per", "Versements sur un PER", "Ceux que tu veux déduire de tes revenus. Le plafond est écrit sur ton avis d’impôt."], ["pertes", "Pertes sur des titres des années d’avant", "Celles déjà déclarées et pas encore utilisées, dix ans au plus."]] : [])];
const feuillePlus = () => feuille(`Ce qui change mon impôt de ${F.an}`, `${AJOUTS().map(([k, t, d]) => champ(t, montant(`im-p-${k}`, F.plus[k], { ph: "Facultatif", nom: t }), d)).join("")}<p class="aide">${ico("info", 16)} <span>Garde et emploi à domicile : ${CREDITS.taux} % reviennent, dans une limite. ${NE_NOTE_PAS}</span></p>`, { pied: bouton("Enregistrer", "im-plus-ok") });

const non = (el, t) => { secouer(el); dire(t, { ton: "non" }); };
const note = (f, mot = "C’est noté") => { const r = photo(); maj(() => f()); vibrer(); if (mot) dire(mot, { annuler: r }); };
const lu = (poser) => (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v) && !(v < 0)) poser(v); };
const fiscal = (x) => { E.fiscal = { ...(E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}), ...x }; }, basculer = (cle, an, k) => { const V = { ...(E.vus[cle] || {}) }, L = V[an] || []; V[an] = L.includes(k) ? L.filter((x) => x !== k) : [...L, k]; E.vus[cle] = V; };
const caseVue = (k) => { const Y = calcul(); return casesDe(monde(), Y.foyer, Y.annee, Y).find((c) => cleCase(c) === k); };
/** Toute la feuille, en texte, pour la garder à côté de soi. */
export function enTexte(Y, L) {
  const l = (c) => `${c.c}  ${c.nom}${c.qui ? ` (${nomDe(c.qui, Y.foyer)})` : ""} : ${c.montant === null ? (c.etat === "manque" ? "à compléter" : `à recopier de ${c.ou}`) : `${c.etat === "environ" ? "à peu près " : ""}${enEuros(c.montant)}`}`;
  return [`Revenus de ${Y.annee}, à déclarer en ${Y.annee + 1}`, "", ...L.map(l), "", `${prudence()} ${CASES_CHANGENT}`].join("\n").replace(/[\u00a0\u202f]/g, " ");
}
const copie = async (t, el, mot) => { const suite = copierVite(t); vibrer(); dire((await suite) ? mot : "Ton navigateur refuse la copie. Touche encore.", (await suite) ? {} : { ton: "non" }); if (!(await suite)) secouer(el); };

agir({
  impots: (d) => { if (d?.an) S.an = +d.an; if (d?.v) S.vue = d.v; aller("impots"); },
  "im-an": (d) => { S.an = +d.v; S.ouverte = null; vibrer(6); rendre(); }, "im-foyer": (d) => { S.foyer = d.o; S.ouverte = null; vibrer(6); rendre(); }, "im-vue": (d) => { S.vue = d.o; vibrer(6); rendre(); },
  "im-passer": (d) => { S.passe.add(d.v); vibrer(6); rendre(); }, "im-reprendre": () => { S.passe.clear(); rendre(); }, "im-tous": () => { S.tous = true; rendre(); },
  "im-situation": (d) => note(() => noterProfil(E, { situation: d.o }), null), "im-enfants": (d) => (d.o === "3" ? (note(() => noterProfil(E, { enfants: 3 }), null), ouvrir("im-profil", feuilleProfil)) : note(() => noterProfil(E, { enfants: +d.o }))), "im-isole": (d) => note(() => noterProfil(E, { isole: d.o === "1" })),
  "im-seul": () => note(() => noterProfil(E, { isole: !profilDe(E).isole }), null), "im-chez": (d) => note(() => noterProfil(E, { chez: d.o }), null), "im-pm": (d) => note(() => { const P = profilDe(E); noterProfil(E, { enfants: P.enfants, alternes: P.alternes, [d.v]: Math.max(0, P[d.v] + +d.o) }); }, null),
  "im-naissance": (d, el) => { const n = +el.value, bon = Number.isInteger(n) && n > 1900 && n <= +auj().slice(0, 4); if (el.value.trim() && !bon) return non(el, "Écris une année sur quatre chiffres."); note(() => noterProfil(E, { naissances: [...profilDe(E).naissances.filter((x) => x.qui !== d.v), ...(bon ? [{ qui: d.v, annee: n }] : [])] }), null); },
  "im-profil": () => ouvrir("im-profil", feuilleProfil),
  "im-effacer": () => confirmer({ titre: "Effacer ces réponses ?", texte: "Ta situation, tes revenus imposables et tes montants à déduire. Tes mois et ton patrimoine ne bougent pas.", oui: "Effacer" }, () => { note(() => { effacerProfil(E); E.vus.revOk = []; }, "Réponses effacées"); fermer("im-profil"); }),
  "im-source": (d) => note(() => fiscal({ source: d.o === "1" })), "im-etranger": (d) => note(() => fiscal({ etranger: d.o === "1" })), "im-ok": (d) => note(() => { E.vus.revOk = [...new Set([...(E.vus.revOk || []), d.o])]; }), "im-zero": (d) => note(() => noterRevenu(E, { annee: anVu(), qui: d.v, salaires: 0 })),
  "im-rev": (d) => { const an = anVu(), f = foyerVu(), q = f.gens.includes(d.v) ? d.v : f.gens[0], g = calcul(an, f).revenus.gens.find((x) => x.qui === q), n = g.source === "note"; Object.assign(F, { an, qui: q, salaires: n ? g.salaires : null, pensions: n ? g.pensions : null, frais: n ? g.frais : null, retenu: g.retenu, environ: n ? null : (g.salaires || 0) + (g.pensions || 0) }); ouvrir("im-rev", feuilleRevenu); },
  "im-salaires": lu((v) => { F.salaires = v; }), "im-pensions": lu((v) => { F.pensions = v; }), "im-retenu": lu((v) => { F.retenu = v; }), "im-frais": lu((v) => { F.frais = v; }),
  "im-rev-ok": (d, el) => { if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un montant est illisible ou négatif."); if (F.salaires === null && F.pensions === null) return non(el, "Il manque le revenu imposable de l’année."); note(() => noterRevenu(E, { annee: F.an, qui: F.qui, salaires: F.salaires, pensions: F.pensions, frais: F.frais, retenu: F.retenu })); fermer("im-rev"); },
  "im-plus": () => { const an = anVu(), f = foyerVu(); Object.assign(F, { an, plus: Object.fromEntries(AJOUTS().map(([k]) => [k, plusDe(E, f, an, k)])) }); ouvrir("im-plus", feuillePlus); },
  "im-p-garde": lu((v) => { F.plus.garde = v; }), "im-p-domicile": lu((v) => { F.plus.domicile = v; }), "im-p-per": lu((v) => { F.plus.per = v; }), "im-p-pertes": lu((v) => { F.plus.pertes = v; }),
  "im-plus-ok": (d, el) => { if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un montant est illisible ou négatif."); const q = foyerVu().gens[0]; note(() => { for (const [k] of AJOUTS()) noterPlus(E, { annee: F.an, qui: q, quoi: k, montant: F.plus[k] || null }); }); fermer("im-plus"); },
  "im-case": (d) => { S.ouverte = S.ouverte === d.v ? null : d.v; vibrer(6); rendre(); },
  "im-verif": (d) => { const an = anVu(), Y = calcul(), L = casesDe(monde(), Y.foyer, an, Y).map(cleCase), avant = vues(an).includes(d.v); maj(() => basculer("casesVues", an, d.v)); vibrer(); if (avant) return; S.ouverte = L.slice(L.indexOf(d.v) + 1).find((k) => !vues(an).includes(k)) || null; if (L.every((k) => vues(an).includes(k))) { pluie(); dire("Toutes tes cases sont vérifiées"); } },
  "im-copier": (d, el) => { const c = caseVue(d.v); if (c?.montant !== null && c) copie(String(Math.round(c.montant / 100)), el, `${eur(Math.round(c.montant / 100) * 100, { rond: true })} copié pour la case ${c.c}`); },
  "im-tout": (d, el) => { const Y = calcul(); copie(enTexte(Y, casesDe(monde(), Y.foyer, Y.annee, Y)), el, "Ta feuille est copiée"); },
  "im-oubli": (d) => { maj(() => basculer("oublisVus", anVu(), d.v)); vibrer(6); },
});
