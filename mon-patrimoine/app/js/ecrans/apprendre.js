// La page « Apprendre » : une minute par jour avec Pépite, six paliers, un petit geste pour la semaine. Rien n'est fermé, rien n'est compté contre la personne.
import { E, M, B, maj, photo, auj, moisNom, moisReel, jusquauDe, soldesDuJourDe, parcours, enDemo } from "../etat.js";
import { PALIERS, LECONS } from "../contenu/lecons.js";
import { LECON, avancer, suivante, duJour, lireLecon, prendre, accomplir, laisser, feter } from "../calculs/chemin.js";
import { repondre } from "../calculs/niveaux.js";
import { cleMois, estPassee, leJour, parJour, prevuVu, somme } from "../calculs/budget.js";
import { dormeurs, parMois } from "../calculs/rythme.js";
import { reperer } from "../calculs/abonnements.js";
import { h, ico, eur, agir, bouton, pastille, barre, feuille, ouvrir, fermer, rendre, dire, vibrer, pluie, pluriel, faire, aller, nav, calme } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { cols } from "../grand.js";
import { moi } from "./plus.js";
import { carteBadge, carteNiveau, motDeCle } from "./niveaux.js"; import { porteRecompenses } from "./recompenses.js"; import { carteLivre } from "./lecture.js"; import { carteDevine } from "./mes-chiffres.js";

const V = { id: null, dit: null, cle: "", ouvert: undefined };

// --- « Chez toi » : la leçon avec ses propres chiffres. Rien à dire de sûr, rien d'affiché. ---
const CHEZ = {
  budget: (m, b) => (b.finApres >= 0 ? `Fin ${moisNom(m.cle)}, il devrait te rester ${eur(b.finApres)}.` : `Fin ${moisNom(m.cle)}, il risque de te manquer ${eur(-b.finApres)}. On regarde ensemble, page Mois.`),
  solde: (m, b) => (m.comptes.every((c) => Number.isFinite(c.solde)) ? `${m.cle === moisReel() && m.genere ? `Aujourd’hui, tu as à peu près ${eur(somme(Object.values(soldesDuJourDe(m)), (x) => x))}` : `Tu as noté ${eur(b.soldes)}`} sur ${m.comptes.length > 1 ? "tes comptes" : "ton compte"}. Une fois tout passé, ${b.finApres < 0 ? `il risque de te manquer ${eur(-b.finApres)}` : `il devrait te rester ${eur(b.finApres)}`}.` : ""),
  charges: (m, b) => (b.charges ? `Tes charges fixes : ${eur(b.charges)} par mois, en ${pluriel(m.charges.filter((c) => c.montant).length, "ligne")}.` : ""),
  noter: (m) => { const n = new Set(m.depenses.flatMap((d) => (d.ops || []).map((o) => o.date))).size; return n ? `Ce mois-ci, tu as noté des dépenses sur ${pluriel(n, "jour")}.` : ""; },
  "par-jour": (m, b) => { // le même chiffre que sur Mon mois : juste avant la paye, c'est jusqu'à la paye qu'il faut tenir
    const T = jusquauDe(m), serre = T?.serre && T.revenu, x = serre ? T.parJour : parJour(b, m.cle); if (serre && T.reste < 0) return `En ce moment, il te manquerait ${eur(-T.reste)} avant « ${h(T.revenu.nom)} », ${leJour(T.au)}. On regarde ensemble, page Mois.`;
    return x >= 100 ? `En ce moment, ça te fait ${eur(Math.floor(x / 100) * 100, { rond: true })} par jour${serre ? `, jusqu’${T.au === 1 ? "au 1er" : `au ${T.au}`}` : ""}.` : ""; },
  dates: (m) => { const paye = m.revenus.filter((r) => r.jour > 1 && r.montant && !r.unefois).sort((a, c) => c.montant - a.montant)[0], L = paye ? m.charges.filter((c) => c.jour && c.jour < paye.jour && c.montant) : []; return L.length ? `${pluriel(L.length, "charge")} ${L.length > 1 ? "partent" : "part"} avant le ${paye.jour}, le jour de « ${h(paye.nom)} » : ${eur(somme(L, (c) => c.montant))}.` : ""; },
  abonnements: () => { const r = reperer(E); return r.surs.length ? `J’en vois ${r.surs.length} chez toi : ${eur(r.parMois)} par mois, soit ${eur(r.parAn)} par an.` : ""; },
  courses: (m) => { const d = m.depenses.find((x) => /course|supermarch|aliment/i.test(x.nom) && x.budget); return d ? `Tu as prévu ${eur(prevuVu(d))} ce mois-ci pour « ${h(d.nom)} ».` : ""; },
  premier: (m, b) => (parcours() !== "budget" && b.resteAPlacer >= 100 && b.finApres >= 0 ? `D’après ton mois, tu pourrais mettre jusqu’à ${eur(b.resteAPlacer)} de côté, matelas gardé.` : ""),
  annuelles: (m) => { const L = [...m.charges.filter((c) => c.tous > 1 && c.montant), ...dormeurs(m, "charges")], an = somme(L, parMois) * 12; return an >= 1000 ? `J’en vois ${L.length} chez toi, pas payée${L.length > 1 ? "s" : ""} tous les mois : ${eur(an, { rond: true })} par an, soit ${eur(an / 12, { rond: true })} à prévoir chaque mois.` : ""; },
  avant: (m) => { const n = +auj().slice(8), c = m.charges.filter((x) => x.montant > 0 && x.jour >= n && !estPassee(x)).sort((a, z) => a.jour - z.jour)[0]; return c ? `La prochaine à partir chez toi : « ${h(c.nom)} », ${eur(c.montant)}, ${leJour(c.jour)}.` : ""; },
  frugal: (m) => { const d = m.depenses.find((x) => /loisir|plaisir|sortie|restau|culture|voyage|vacance/i.test(x.nom) && prevuVu(x)); return d ? `Tu as prévu ${eur(prevuVu(d))} pour « ${h(d.nom)} ». C’est du plaisir, et il a sa place.` : ""; },
  usage: (m) => { const o = m.depenses.flatMap((d) => (d.ops || []).filter((x) => x.montant >= 3000).map((x) => ({ v: x.montant, nom: x.note || d.nom }))).sort((a, z) => z.v - a.v)[0]; return o ? `Ton plus gros achat noté ce mois-ci : « ${h(o.nom)} », ${eur(o.v)}. Utilisé 10 fois, ça fait ${eur(Math.round(o.v / 10))} la fois. 50 fois, ${eur(Math.round(o.v / 50))}.` : ""; },
  coussin: (m, b) => (parcours() !== "budget" && b.charges >= 1000 ? `Un mois de tes charges fixes, c’est ${eur(b.charges, { rond: true })}. Un premier but, plus proche.` : ""),
  "plusieurs-fois": (m, b) => (b.finApres >= 5000 ? `Fin ${moisNom(m.cle)}, il devrait te rester ${eur(b.finApres)}. Avec 50 € de plus à payer chaque mois, ce serait ${eur(b.finApres - 5000)}.` : ""),
  regulier: (m, b) => (b.dejaPlace ? `Ce mois-ci, tu as déjà mis ${eur(b.dejaPlace)} de côté.` : ""),
};
export const chezToi = (id) => { const m = M(); if (!CHEZ[id] || !m?.genere || m.cle !== cleMois()) return ""; return CHEZ[id](m, B()) || ""; };

// --- le pas dans la vraie vie ---
const PAS = {
  voir: { t: "Génère ton mois", s: "Remplis tes étapes, puis touche Générer.", b: ["Ouvrir mon mois", "aller", { v: "mois", racine: 1 }] },
  tenir: { t: "Note tes dépenses 5 jours", s: "Pas forcément à la suite. Une seule suffit pour que le jour compte.", b: ["Noter une dépense", "op-neuve", {}] },
  mieux: { t: "Fais un geste, un seul", s: "Choisis-en un dans une leçon, et dis-moi quand c’est fait.", b: null },
  proteger: { t: "Choisis ton matelas", s: "C’est la somme que tu gardes toujours sur ton compte à la fin du mois.", b: ["Choisir mon matelas", "etape", { v: "matelas" }] },
  cote: { t: "Mets une première somme de côté", s: "Même 5 €. Si ton mois est trop juste, ça peut attendre.", b: ["J’ai mis de côté", "mis-neuf", {}] },
  grandir: { t: "Essaie la démo du patrimoine", s: "Chiffres inventés, démo gratuite. Le vrai onglet est sur abonnement.", b: ["Lancer la démo", "lancer-demo", {}] },
};
// « Mon budget » n'a pas de matelas : le palier suivant passe par le parcours d'au-dessus, gratuit lui aussi.
const pasDe = (p) => (p.id === "proteger" && parcours() === "budget" ? { t: "Passe à « Budget et épargne »", s: "C’est gratuit, tes chiffres te suivent, et tu choisis ton matelas de fin de mois.", b: ["Changer de parcours", "aller", { v: "choix" }] } : p.id === "cote" && parcours() === "budget" ? { ...PAS.cote, s: "Même 5 €. Ça se note dans le parcours « Budget et épargne », gratuit.", b: ["Changer de parcours", "aller", { v: "choix" }] } : PAS[p.id]);
function ligneDuPas(p, bout = true) {
  const x = pasDe(p), y = p.pas; if (y.fait) return `<div class="ap-pas ok" data-k="pas-${p.id}">${ico("circle-check", 24)}<span><b>${PAS[p.id].t}</b><small>C’est fait.</small></span></div>`;
  return `<div class="ap-pas" data-k="pas-${p.id}">${ico("target", 24)}<span><b>${x.t}</b><small>${x.s}</small>${y.sur ? `<span class="ap-compte">${barre((y.n / y.sur) * 100, { nom: `${y.n} sur ${y.sur}`, cl: "vert" })}<em>${y.n} sur ${y.sur}</em></span>` : ""}</span>${bout && x.b ? bouton(x.b[0], x.b[1], { d: x.b[2], cl: "creux", large: false }) : ""}</div>`;
}

// --- la carte de la page du mois : un palier franchi se fête, une fois. Les leçons et le geste de la semaine sont dans « Apprendre », pas en double ici. ---
const mince = (humeur, titre, sous, a, d, k) => `<button class="carte ap-carte" data-k="${k}" data-a="${a}"${Object.entries(d).map(([x, v]) => ` data-${x}="${h(v)}"`).join("")}>${pepite({ t: 50, humeur })}<span><small>${sous}</small><b>${titre}</b></span>${ico("chevron-right", 20)}</button>`;
export function carteApprendre() {
  const x = enDemo() ? null : duJour(moi(), auj()); if (x?.quoi !== "palier") return carteNiveau() || carteBadge();
  return mince("fete", `${x.palier.nom} : palier franchi !`, `Palier ${x.palier.rang} sur ${PALIERS.length}`, "palier-fete", { v: x.palier.id }, "ap-palier");
}
/** Une leçon d’une minute attend-elle aujourd’hui ? L’onglet « Apprendre » porte alors un point. */
export const aLire = () => !enDemo() && !!E.parcours && duJour(moi(), auj())?.quoi === "lecon";

// --- la page ---
const rangLecon = (l, lues) => `<button class="ap-l ${lues[l.id] ? "ok" : ""}" data-k="l-${l.id}" data-a="lecon" data-v="${l.id}"><i>${ico(lues[l.id] ? "check" : "book-open", 18)}</i><span>${l.titre}</span>${ico("chevron-right", 18)}</button>`;
function palier(p, ici, lues, pas) {
  const on = (V.ouvert === undefined ? ici.id : V.ouvert) === p.id, reste = [p.n < p.lecons.length ? `${p.n} sur ${p.lecons.length} leçons` : "Leçons lues", p.pas.fait ? "" : "un pas à faire"].filter(Boolean).join(" · ");
  return `<div class="ap-palier ${p.fini ? "fini" : p.id === ici.id ? "ici" : ""}" data-k="p-${p.id}"><button class="ap-tete" data-a="palier-voir" data-v="${p.id}" aria-expanded="${on}">${pastille(p.fini ? "check" : p.icone, p.fini ? 3 : p.teinte, 46)}<span><b>${p.rang}. ${p.nom}</b><small>${p.fini ? "Palier franchi" : reste}</small></span>${ico("chevron-down", 20)}</button>
  ${on ? `<div class="ap-corps"><p class="doux">${p.but}</p>${p.lecons.map((l) => rangLecon(l, lues)).join("")}${ligneDuPas(p, p.id !== pas?.id)}</div>` : ""}</div>`;
}
export function apprendre() {
  const A = avancer(moi()), lues = E.chemin.lues, lu = Object.values(lues).includes(auj()), l = suivante(E), g = E.chemin.geste && LECON[E.chemin.geste.id], tout = A.finis === PALIERS.length, p = A.ici, pas = A.paliers.find((x) => !x.pas.fait);
  const dit = A.total ? `${pluriel(A.total, "leçon lue", "leçons lues")} en ${pluriel(A.jours, "jour")}` : "Une minute par jour, et tu avances.";
  return `<section class="page-apprendre"><div class="bande"><div class="ap-haut">${pepite({ t: 84, humeur: tout ? "fete" : "content" })}<div><small>${tout ? "Les six paliers" : `Palier ${p.rang} sur ${PALIERS.length}`}</small><h1>${tout ? "Tu les as tous franchis" : p.nom}</h1><p>${tout ? "Reviens relire ce que tu veux, quand tu veux." : p.but}</p></div></div>
  <div class="ap-trajet" role="img" aria-label="${pluriel(A.finis, "palier franchi", "paliers franchis")} sur ${PALIERS.length}">${A.paliers.map((x) => `<i class="${x.fini ? "ok" : x.id === p.id ? "ici" : ""}"><b style="width:${Math.round(((x.n + (x.pas.fait ? 1 : 0)) / (x.lecons.length + 1)) * 100)}%"></b></i>`).join("")}</div>
  <small>${dit}</small></div>
  ${cols(`${carteNiveau()}${l ? `<section class="carte ap-jour" data-k="ap-jour" aria-label="La minute du jour"><small>${lu ? "Ta minute est faite. La suite demain, ou tout de suite" : A.total ? "Ta minute du jour" : "Ta première minute"}</small><h2>${l.titre}</h2>${bouton(lu ? "Lire la suite" : "C’est parti", "lecon", { d: { v: l.id }, cl: lu ? "creux" : "plein", icone: "book-open" })}</section>` : `<section class="carte ap-jour" data-k="ap-jour"><small>Bravo</small><h2>Tu as lu les ${LECONS.length} leçons</h2><p class="doux">Elles restent toutes ici. Et je suis là si tu as une question.</p></section>`}
  ${g ? `<section class="carte ap-geste" data-k="ap-geste"><small>Ton geste de la semaine</small><b>${g.geste}</b><div class="duo">${bouton("C’est fait", "geste-fait", { icone: "check" })}${g.ou ? bouton(g.ou[0], g.ou[1], { d: g.ou[2], cl: "creux" }) : bouton("Pas cette fois", "geste-non", { cl: "creux" })}</div>${g.ou ? `<button class="lien" data-a="geste-non">Pas cette fois</button>` : ""}</section>` : ""}
  ${carteDevine()}${porteRecompenses()}${pas && !g ? `<div class="titre-bloc"><h2>Le geste de « ${pas.nom} »</h2></div><div class="carte ap-pas-seul">${ligneDuPas(pas)}</div>` : ""}
  ${carteLivre()}`,
  `<div class="titre-bloc"><h2>Les six paliers</h2><span>Tout est ouvert</span></div><div class="ap-paliers">${A.paliers.map((x) => palier(x, p, lues, g ? null : pas)).join("")}</div>
  <p class="mention">${ico("info", 16)}<span>Ces leçons expliquent. Elles ne te disent jamais où placer ton argent.</span></p>`)}</section>`;
}

// --- la leçon ---
function leconFeuille() {
  const l = LECON[V.id]; if (!l) return feuille("Leçon", ""); const p = PALIERS.find((x) => x.id === l.palier), [q, R, bon, suite] = l.q, dit = V.dit, juste = dit === bon, chez = chezToi(l.id), pris = E.chemin.geste?.id === l.id, deja = E.chemin.faits[l.id], n = suivante(E, l.id);
  return feuille(l.titre, `<div class="lecon">${parle(l.texte[0], { humeur: dit === null ? "content" : juste ? "fete" : "clin" })}${l.texte.slice(1).map((t) => `<p>${t}</p>`).join("")}
  ${l.exemple ? `<p class="le-ex"><small>Un exemple</small>${l.exemple}</p>` : ""}${chez ? `<p class="le-chez"><small>Chez toi</small>${chez}</p>` : ""}
  <fieldset class="le-q"><legend>${q}</legend>${R.map((r, i) => `<button type="button" class="le-r ${dit === null ? "" : i === bon ? "bon" : i === dit ? "non" : "autre"}" data-a="lecon-dire" data-v="${i}" ${dit === null ? "" : "disabled"}>${dit !== null && i === bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</fieldset>
  ${dit === null ? "" : `<div class="le-suite" role="status"><p><b>${juste ? "C’est ça." : "Pas tout à fait."}</b> ${suite}</p>${V.cle ? `<p class="le-cle">${ico("key-round", 18)} <span>${V.cle}</span></p>` : ""}
  ${l.geste && !deja ? `<div class="le-geste"><small>Un petit geste pour la semaine</small><b>${l.geste}</b>${pris ? `<p class="note-ok">${ico("circle-check", 18)} C’est noté. Dis-moi quand c’est fait.</p>${l.ou ? bouton(l.ou[0], l.ou[1], { d: l.ou[2], cl: "creux", large: false }) : ""}` : bouton("Je le fais", "geste-prendre", { d: { v: l.id }, cl: "creux", icone: "leaf", large: false })}</div>` : ""}
  ${l.fiche ? `<button class="lien" data-a="fiche-aide" data-v="${l.fiche}">En savoir plus</button>` : ""}</div>`}</div>`,
  { sous: `Palier ${PALIERS.indexOf(p) + 1} · ${p.nom}`, pied: dit === null ? "" : `${bouton("Terminé", "lecon-fin")}${n ? `<button class="lien" data-a="lecon" data-v="${n.id}">La suite : ${n.titre}</button>` : ""}` });
}
function feteFeuille() {
  const A = avancer(moi()), p = A.paliers.find((x) => x.id === V.fete) || A.ici, n = A.paliers.find((x) => !x.fini), haut = p.id === "grandir";
  return feuille("Palier franchi !", `<div class="ap-fete">${pepite({ t: 130, humeur: "fete" })}<h3>${p.rang}. ${p.nom}</h3><p>${p.fini ? PALIERS.find((x) => x.id === p.id).fini || "" : ""}</p>${n ? `<p class="doux">La suite : <b>${n.nom}</b>. ${n.but}</p>` : ""}</div>`, { pied: haut && parcours() !== "patrimoine" ? bouton("Voir l’abonnement Patrimoine", "palier-suite", { d: { v: "abonnement" } }) + bouton("Continuer comme ça", "fermer", { cl: "creux" }) : n ? bouton("Voir la suite", "palier-suite", { d: { v: "apprendre" } }) : bouton("Super", "fermer") });
}

agir({
  lecon: (d) => { if (!LECON[d.v]) return; Object.assign(V, { id: d.v, dit: null, cle: "" }); ouvrir("lecon", leconFeuille); document.querySelector(".f-corps")?.scrollTo?.({ top: 0 }); },
  "lecon-dire": (d, el) => {
    const l = LECON[V.id]; if (!l || V.dit !== null) return; V.dit = +d.v; const juste = V.dit === l.q[2]; vibrer(juste ? [12, 40, 24] : 10);
    maj(() => { E.chemin = repondre(lireLecon(E.chemin, V.id, auj()), V.id, juste, auj()); }); V.cle = motDeCle(V.id, juste); if (juste) pluie(16, el); setTimeout(() => document.querySelector(".le-suite")?.scrollIntoView({ block: "nearest", behavior: calme() ? "instant" : "smooth" }), 60);
  },
  "lecon-fin": () => { fermer("lecon"); const x = duJour(moi(), auj()); if (x?.quoi === "palier") return faire("palier-fete", { v: x.palier.id }); if (Object.values(E.chemin.lues).length === 1) dire("C’est ta première leçon. À demain pour la deuxième !"); },
  "geste-prendre": (d) => { const r = photo(), avant = E.chemin.geste; maj(() => { E.chemin = prendre(E.chemin, d.v, auj()); }); vibrer(); if (avant && avant.id !== d.v) dire("C’est ton nouveau geste de la semaine", { annuler: r }); },
  "geste-fait": (d, el) => { if (!E.chemin.geste) return; const r = photo(); maj(() => { E.chemin = accomplir(E.chemin, auj()); }); vibrer([12, 40, 24]); pluie(24, el); dire("Bravo, un geste de plus", { annuler: r }); },
  "geste-non": () => { const r = photo(); maj(() => { E.chemin = laisser(E.chemin); }); dire("Pas de souci, une autre fois", { annuler: r }); },
  "palier-voir": (d) => { const ici = avancer(moi()).ici.id, on = V.ouvert === undefined ? ici : V.ouvert; V.ouvert = on === d.v ? null : d.v; vibrer(8); rendre(); },
  "palier-fete": (d) => { V.fete = d.v; maj(() => { E.chemin = feter(E.chemin, d.v); }); vibrer([15, 30, 40]); ouvrir("palier-fete", feteFeuille, { petite: true }); setTimeout(() => pluie(34), 120); },
  "palier-suite": (d) => { fermer("palier-fete"); V.ouvert = undefined; if (d.v === "apprendre" && nav.page === "apprendre") return rendre(); aller(d.v, {}, { racine: d.v === "apprendre" && parcours() !== "patrimoine" }); },
});
