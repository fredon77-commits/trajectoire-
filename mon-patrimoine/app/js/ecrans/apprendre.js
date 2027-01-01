// La page « Apprendre » : une minute par jour avec Pépite, trois niveaux, huit paliers, un petit geste pour la semaine. Rien n'est fermé, rien n'est compté contre la personne.
import { E, M, B, maj, photo, auj, moisNom, moisReel, moisFini, bilanDe, jusquauDe, soldesDuJourDe, parcours, premium, enDemo } from "../etat.js";
import { CONFIG } from "../config.js"; import { vente } from "../services/achats.js";
import { PALIERS, LECONS, STADES } from "../contenu/lecons.js";
import { CLES } from "../contenu/niveaux.js"; import { leconDe } from "../contenu/classes.js"; import { classeDe } from "../calculs/patrimoine.js";
import { LECON, avancer, suivante, duJour, lireLecon, prendre, accomplir, laisser, feter, aFeter } from "../calculs/chemin.js";
import { cadeau, gradeDe, rang, repondre } from "../calculs/niveaux.js";
import { cleMois, estPassee, leJour, parJour, prevuVu, reservePasNotee, somme } from "../calculs/budget.js";
import { dormeurs, parMois } from "../calculs/rythme.js";
import { reperer } from "../calculs/abonnements.js";
import { h, ico, eur, agir, bouton, pastille, barre, feuille, ouvrir, fermer, rendre, dire, vibrer, pluie, pluriel, faire, aller, nav, calme } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { cols } from "../grand.js";
import { moi } from "./plus.js"; import { prudenceDe } from "./mois.js";
import { carteBadge, niveauxVus, propose, offre } from "./niveaux.js"; import { porteRecompenses, rangRecompenses } from "./recompenses.js"; import { carteLivre } from "./lecture.js"; import { carteDevine } from "./mes-chiffres.js";

const V = { id: null, dit: null, mot: "", fini: null, ouvert: undefined }, D = { p: null, L: [], i: 0, dit: null, bons: 0 };

// --- « Chez toi » : la leçon avec ses propres chiffres. Rien à dire de sûr, rien d'affiché. ---
const fixes = (m) => [...m.charges, ...dormeurs(m, "charges")].reduce((t, c) => t + (c.unefois ? 0 : parMois(c)), 0); // le coût moyen : une assurance payée en une fois compte pour un douzième
const CHEZ = {
  budget: (m, b) => (b.finApres >= 0 ? `Fin ${moisNom(m.cle)}, il devrait te rester ${eur(b.finApres)}.` : `Fin ${moisNom(m.cle)}, il risque de te manquer ${eur(-b.finApres)}. On regarde ensemble, page Mois.`),
  solde: (m, b) => (m.comptes.every((c) => Number.isFinite(c.solde)) ? `${m.cle === moisReel() && m.genere ? `Aujourd’hui, tu as à peu près ${eur(somme(Object.values(soldesDuJourDe(m)), (x) => x))}` : `Tu as noté ${eur(b.soldes)}`} sur ${m.comptes.length > 1 ? "tes comptes" : "ton compte"}. Une fois tout passé, ${b.finApres < 0 ? `il risque de te manquer ${eur(-b.finApres)}` : `il devrait te rester ${eur(b.finApres)}`}.` : ""),
  charges: (m) => (fixes(m) ? `Tes charges fixes : ${eur(fixes(m))} par mois, en ${pluriel(m.charges.filter((c) => c.montant).length, "ligne")}.` : ""),
  noter: (m) => { const n = new Set(m.depenses.flatMap((d) => (d.ops || []).map((o) => o.date))).size; return n ? `Ce mois-ci, tu as noté des dépenses sur ${pluriel(n, "jour")}.` : ""; },
  "par-jour": (m, b) => { // le même chiffre que sur Mon mois : juste avant la paye, c'est jusqu'à la paye qu'il faut tenir
    const T = jusquauDe(m), serre = T?.serre && T.revenu, x = serre ? T.parJour : parJour(b, m.cle); if (serre && T.reste < 0) return `En ce moment, il te manquerait ${eur(-T.reste)} avant « ${h(T.revenu.nom)} », ${leJour(T.au)}. On regarde ensemble, page Mois.`;
    return x >= 100 ? `En ce moment, ça te fait ${eur(Math.floor(x / 100) * 100, { rond: true })} par jour${serre ? `, jusqu’${T.au === 1 ? "au 1er" : `au ${T.au}`}` : ""}.` : ""; },
  dates: (m) => { const paye = m.revenus.filter((r) => r.jour > 1 && r.montant && !r.unefois).sort((a, c) => c.montant - a.montant)[0], L = paye ? m.charges.filter((c) => c.jour && c.jour < paye.jour && c.montant) : []; return L.length ? `${pluriel(L.length, "charge")} ${L.length > 1 ? "partent" : "part"} avant le ${paye.jour}, le jour de « ${h(paye.nom)} » : ${eur(somme(L, (c) => c.montant))}.` : ""; },
  abonnements: () => { const r = reperer(E); return r.surs.length ? `J’en vois ${r.surs.length} chez toi : ${eur(r.parMois)} par mois, soit ${eur(r.parAn)} par an.` : ""; },
  courses: (m) => { const d = m.depenses.find((x) => /course|supermarch|aliment/i.test(x.nom) && x.budget); return d ? `Tu as prévu ${eur(prevuVu(d))} ce mois-ci pour « ${h(d.nom)} ».` : ""; },
  premier: (m, b) => { // le même montant que sur Mon mois : celui qui ne met pas à court avant la paye
    if (parcours() === "budget" || b.resteAPlacer < 100 || b.finApres < 0) return ""; const Q = prudenceDe(m, b), v = Q ? Q.v : b.maintenant ?? b.resteAPlacer; if (v < 100) return `En ce moment, attends ${b.paye ? `« ${h(b.paye.nom)} »` : "ta paye"} : mettre de côté maintenant te laisserait trop juste.`;
    return `D’après ton mois, tu peux mettre ${eur(v)} de côté sans être à court avant ta prochaine paye, matelas gardé.`; },
  annuelles: (m) => { const L = [...m.charges.filter((c) => c.tous > 1 && c.montant), ...dormeurs(m, "charges")], an = somme(L, parMois) * 12; return an >= 1000 ? `J’en vois ${L.length} chez toi, pas payée${L.length > 1 ? "s" : ""} tous les mois : ${eur(an, { rond: true })} par an, soit ${eur(an / 12, { rond: true })} à prévoir chaque mois.` : ""; },
  avant: (m) => { const n = +auj().slice(8), c = m.charges.filter((x) => x.montant > 0 && x.jour >= n && !estPassee(x)).sort((a, z) => a.jour - z.jour)[0]; return c ? `La prochaine à partir chez toi : « ${h(c.nom)} », ${eur(c.montant)}, ${leJour(c.jour)}.` : ""; },
  frugal: (m) => { const d = m.depenses.find((x) => /loisir|plaisir|sortie|restau|culture|voyage|vacance/i.test(x.nom) && prevuVu(x)); return d ? `Tu as prévu ${eur(prevuVu(d))} pour « ${h(d.nom)} ». C’est du plaisir, et il a sa place.` : ""; },
  usage: (m) => { const o = m.depenses.flatMap((d) => (d.ops || []).filter((x) => x.montant >= 3000).map((x) => ({ v: x.montant, nom: x.note || d.nom }))).sort((a, z) => z.v - a.v)[0]; return o ? `Ton plus gros achat noté ce mois-ci : « ${h(o.nom)} », ${eur(o.v)}. Utilisé 10 fois, ça fait ${eur(Math.round(o.v / 10))} la fois. 50 fois, ${eur(Math.round(o.v / 50))}.` : ""; },
  coussin: (m) => (parcours() !== "budget" && fixes(m) >= 1000 ? `Un mois de tes charges fixes, c’est ${eur(fixes(m), { rond: true })}. Un premier but, plus proche.` : ""),
  "plusieurs-fois": (m, b) => (b.finApres >= 5000 ? `Fin ${moisNom(m.cle)}, il devrait te rester ${eur(b.finApres)}. Avec 50 € de plus à payer chaque mois, ce serait ${eur(b.finApres - 5000)}.` : ""),
  regulier: (m, b) => (b.dejaPlace ? `Ce mois-ci, tu as déjà mis ${eur(b.dejaPlace)} de côté.` : ""),
};
export const chezToi = (id) => { const m = M(); if (!CHEZ[id] || !m?.genere || m.cle !== cleMois()) return ""; return CHEZ[id](m, B()) || ""; };

// --- le pas dans la vraie vie ---
const PAS = {
  voir: { t: "Génère ton mois", s: "Remplis tes étapes, puis touche Générer.", b: ["Ouvrir mon mois", "aller", { v: "mois", racine: 1 }] },
  tenir: { t: "Note tes dépenses 5 jours", s: "Pas forcément à la suite. Une seule suffit pour que le jour compte.", b: ["Noter une dépense", "op-neuve", {}] },
  mieux: { t: "Fais ton geste de la semaine", s: "Un seul suffit. Choisis-le dans une leçon, et dis-moi quand c’est fait.", b: null },
  proteger: { t: "Choisis ton matelas", s: "C’est la somme que tu gardes toujours sur ton compte à la fin du mois.", b: ["Choisir mon matelas", "etape", { v: "matelas" }] },
  cote: { t: "Mets une première somme de côté", s: "Même 5 €. Si ton mois est trop juste, ça peut attendre.", b: ["J’ai mis de côté", "mis-neuf", {}] },
  grandir: { t: "Réussis la chasse au trésor", s: "Trois réponses à trouver dans la démo du patrimoine, gratuite, avec des chiffres inventés.", b: ["Partir en chasse", "chasse", {}] },
  // Ces trois paliers se méritent en lisant des chiffres, pas en ouvrant une page (epreuve.js). Gratuit, avec ou sans abonnement.
  suivre: { t: "Réussis l’épreuve : trouve le gain", s: "Trois questions sur des chiffres inventés.", b: ["Passer l’épreuve", "epreuve", { v: "suivre" }] },
  net: { t: "Réussis l’épreuve : trouve le net", s: "Trois questions : après l’impôt et les frais, que reste-t-il ?", b: ["Passer l’épreuve", "epreuve", { v: "net" }] },
};
// « Mon budget » n'a pas de matelas : le palier suivant passe par le parcours d'au-dessus, gratuit lui aussi.
const pasDe = (p) => (p.id === "proteger" && parcours() === "budget" ? { t: "Passe à « Budget et épargne »", s: "C’est gratuit, tes chiffres te suivent, et tu choisis ton matelas de fin de mois.", b: ["Changer de parcours", "aller", { v: "choix" }] } : p.id === "cote" && parcours() === "budget" ? { ...PAS.cote, s: "Même 5 €. Ça se note dans le parcours « Budget et épargne », gratuit.", b: ["Changer de parcours", "aller", { v: "choix" }] } : PAS[p.id]);
function ligneDuPas(p, bout = true) {
  const x = pasDe(p), y = p.pas; if (y.fait) return `<div class="ap-pas ok" data-k="pas-${p.id}">${ico("circle-check", 24)}<span><b>${PAS[p.id].t}</b><small>C’est fait.</small></span></div>`;
  return `<div class="ap-pas" data-k="pas-${p.id}">${ico("target", 24)}<span><b>${x.t}</b><small>${x.s}</small>${y.sur ? `<span class="ap-compte">${barre((y.n / y.sur) * 100, { nom: `${y.n} sur ${y.sur}`, cl: "vert" })}<em>${y.n} sur ${y.sur}</em></span>` : ""}</span>${bout && x.b ? bouton(x.b[0], x.b[1], { d: x.b[2], cl: "creux", large: false }) : ""}</div>`;
}

// --- l'invitation à monter : une seule fois par marche, le jour où elle sert. « Pas maintenant » la range pour de bon : le chemin reste dans « Apprendre ». ---
const DEUX_MOIS = 2, PEU = 5000, ASSEZ = 10000, DE_QUOI = 100000;
/** « Je te préviens 7 jours avant » : la fin des 2 mois offerts, dite une fois sur « Mon mois », sans rien vendre. Puis une fois finie : sinon deux onglets disparaissent sans un mot. */
function carteFin() {
  const R = enDemo() || E.chemin.cadeau?.sorte !== "seul" ? null : offre();
  if (R?.etat === "fini" && !premium() && E.vus.finCadeau !== "fini") return `<section class="carte ap-monter" data-k="ap-fin">${pepite({ t: 54, humeur: "clin" })}<div><b>Tes 2 mois offerts sont terminés</b><p>Rien n’a été prélevé. Les onglets Patrimoine et DCA se referment, et tout ce que tu y as noté est gardé pour toi. Les leçons, les épreuves et la démo restent gratuites.</p></div><div class="duo">${bouton("C’est noté", "fin-notee", { d: { v: "fini" } })}${bouton("Voir les offres", "aller", { d: { v: "abonnement" }, cl: "creux" })}</div></section>`;
  if (R?.etat !== "encours" || R.jours > 7 || E.vus.finCadeau) return "";
  return `<section class="carte ap-monter" data-k="ap-fin">${pepite({ t: 54, humeur: "clin" })}<div><b>${R.jours > 1 ? `Encore ${R.jours} jours sur tes 2 mois offerts` : "Dernier jour de tes 2 mois offerts"}</b><p>Ils s’arrêtent tout seuls, rien n’est prélevé. Tu reviens au parcours gratuit et tu gardes tes chiffres.</p></div><div class="duo">${bouton("C’est noté", "fin-notee", {})}${bouton("Voir les offres", "aller", { d: { v: "abonnement" }, cl: "creux" })}</div></section>`;
}
// Un mois fini se dit comme sur sa page : ce qui était prévu et jamais noté est compté comme dépensé.
const finDite = (m) => bilanDe(m).finApres - reservePasNotee(m, moisFini(m));
function carteMonter() {
  if (enDemo() || !E.parcours || premium() || parcours() === "patrimoine") return ""; const vers = parcours() === "budget" ? "epargne" : "patrimoine"; if (E.vus.monter?.[vers]) return "";
  const A = avancer(moi()), L = Object.values(moi().mois).filter((m) => m.genere), non = bouton("Pas maintenant", "monter-non", { d: { v: vers }, cl: "creux" });
  const carte = (t, dit, b) => `<section class="carte ap-monter" data-k="ap-monter">${pepite({ t: 54, humeur: "clin" })}<div><b>${t}</b><p>${dit}</p></div><div class="duo">${b}${non}</div></section>`;
  if (vers === "epargne") {
    // Un mois fini avec de l'argent, et celui d'aujourd'hui qui en laisse aussi : c'est déjà le bon moment, avec ses chiffres à elle.
    const finis = L.filter(moisFini).sort((x, y) => x.cle.localeCompare(y.cle)), verts = finis.filter((m) => finDite(m) >= PEU).length, d = finis.at(-1), n = L.find((m) => m.cle === moisReel()), reste = d && n ? [finDite(d), finDite(n)] : [], bon = reste.length && reste.every((v) => v >= ASSEZ);
    if (!(verts >= DEUX_MOIS || bon || A.stades[0].fini)) return ""; const dit = "Le parcours suivant te dit combien tu peux mettre à part sans te gêner. Il est gratuit, et tes chiffres te suivent.";
    return carte(A.stades[0].fini ? "Le parcours « Budget et épargne » t’attend" : verts >= DEUX_MOIS ? "Il te reste de l’argent, deux mois de suite" : "Il te reste de l’argent, ce mois-ci aussi", bon ? `Environ ${eur(reste[0], { rond: true })} fin ${moisNom(d.cle)}, et ${eur(reste[1], { rond: true })} prévus fin ${moisNom(n.cle)}. ${dit}` : dit, bouton("Voir ce parcours", "monter-oui", { d: { v: vers } }));
  }
  const mis = L.filter((m) => (m.versements || []).some((v) => v.montant > 0)).length; const cote = somme(L, (m) => somme(m.versements || [], (v) => v.montant) - somme((m.revenus || []).filter((r) => r.repris), (r) => r.montant));
  // Les trois clés sont là, et il y a vraiment quelque chose à suivre : c'est le bon jour pour ouvrir le coffre. Avant, on ne presse pas : les 2 mois compteraient à vide.
  if (cadeau(moi()).libre && propose() && !E.chemin.cadeau) return cote >= DE_QUOI ? carte(`Tu as ${eur(cote, { rond: true })} de côté`, "Tes 2 mois offerts peuvent t’aider à les suivre. Active-les le jour où tu veux : ils t’attendent.", bouton("Voir mon coffre", "coffre-voir", {})) : "";
  if (!(mis >= DEUX_MOIS || A.stades[1].fini)) return "";
  return carte("Ton argent de côté grandit", "Envie de le voir évoluer au même endroit ? La démo est gratuite, avec des chiffres inventés. Avec tes chiffres, c’est sur abonnement, facultatif.", bouton("Voir la démo", "lancer-demo", {}));
}

// --- la carte de la page du mois : un palier franchi se fête, une fois. Les leçons et le geste de la semaine sont dans « Apprendre », pas en double ici. ---
const mince = (humeur, titre, sous, a, d, k) => `<button class="carte ap-carte" data-k="${k}" data-a="${a}"${Object.entries(d).map(([x, v]) => ` data-${x}="${h(v)}"`).join("")}>${pepite({ t: 50, humeur })}<span><small>${sous}</small><b>${titre}</b></span>${ico("chevron-right", 20)}</button>`;
/** En haut du mois, sous les gestes : la fin des 2 mois offerts, ou l’invitation à monter. Une fois chacune, et jamais quand le mois est serré. Un palier pas encore fêté ne les cache plus : il a sa place plus bas. */
export const carteHaut = (calme) => (enDemo() ? "" : carteFin() || (calme ? carteMonter() : ""));
export function carteApprendre() {
  const x = enDemo() ? null : duJour(moi(), auj()); if (x?.quoi !== "palier") return carteBadge();
  return mince("fete", `${x.palier.nom} : palier franchi !`, `Palier ${x.palier.rang} sur ${PALIERS.length}`, "palier-fete", { v: x.palier.id }, "ap-palier");
}
/** Sur la page Patrimoine, où la barre du bas n’a plus la place de l’onglet : la prochaine leçon, à un toucher. */
export const porteApprendre = (liee = false) => { const l = enDemo() ? null : suivante(moi()), A = l && avancer(moi()); if (l && !A.total && !A.finis && !E.chemin.depart) return carteDepart(); return (liee && leconLiee()) || (l ? `<button class="carte vers-pf" data-k="vers-apprendre" data-a="aller" data-v="apprendre">${pastille("graduation-cap", 5, 44)}<span><b>Apprendre : niveau ${A.stade.nom}, palier ${A.ici.rang} sur ${PALIERS.length}</b><small>${l.titre}</small></span>${ico("chevron-right", 20)}</button>` : ""); };
// La leçon qui va avec ce que la personne a noté en dernier : le livret, l'ETF, le crédit. Rien quand elle est déjà réussie, ou ratée aujourd'hui.
function leconLiee(sauf) {
  if (enDemo()) return ""; const c = E.chemin, a = [...E.actifs].reverse().find((x) => { const l = leconDe(classeDe(x)); return l && l !== sauf && !c.justes[l] && c.ratees[l] !== auj(); }); if (!a) return ""; const l = LECON[leconDe(classeDe(a))];
  return `<button class="carte vers-pf" data-k="ap-liee" data-a="lecon" data-v="${l.id}">${pastille("book-open", 5, 44)}<span><b>La leçon qui va avec « ${h(a.nom)} »</b><small>${l.titre}</small></span>${ico("chevron-right", 20)}</button>`;
}
/** Une leçon d’une minute attend-elle aujourd’hui ? L’onglet « Apprendre » porte alors un point. */
export const aLire = () => !enDemo() && !!E.parcours && duJour(moi(), auj())?.quoi === "lecon";

// --- la page ---
// Lue sans la bonne réponse : elle reste à revoir. Dans un palier déjà franchi, elle compte telle quelle.
const rangLecon = (l, p) => { const c = E.chemin, ok = c.justes[l.id] || (c.vus.includes(p.id) && c.lues[l.id]), revoir = !ok && (c.lues[l.id] || c.ratees[l.id]); return `<button class="ap-l ${ok ? "ok" : ""}" data-k="l-${l.id}" data-a="lecon" data-v="${l.id}"><i>${ico(ok ? "check" : revoir ? "refresh-cw" : "book-open", 18)}</i><span>${l.titre}${revoir ? `<small>${c.ratees[l.id] === auj() ? "À revoir demain" : "À revoir"}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`; };
function palier(p, ici, pas) {
  const on = (V.ouvert === undefined ? ici.id : V.ouvert) === p.id, reste = [p.n < p.lecons.length ? `${p.n} sur ${p.lecons.length} leçons` : "Leçons réussies", p.pas.fait ? "" : "un pas à faire"].filter(Boolean).join(" · ");
  return `<div class="ap-palier ${p.fini ? "fini" : p.id === ici.id ? "ici" : ""}" data-k="p-${p.id}"><button class="ap-tete" data-a="palier-voir" data-v="${p.id}" aria-expanded="${on}">${pastille(p.fini ? "check" : p.icone, p.fini ? 3 : p.teinte, 46)}<span><b>${p.rang}. ${p.nom}</b><small>${p.fini ? `Palier franchi${niveauxVus() ? ` · ${gradeDe(p.rang).nom}` : ""}` : reste}</small></span>${ico("chevron-down", 20)}</button>
  ${on ? `<div class="ap-corps"><p class="doux">${p.but}${niveauxVus() && !p.fini ? ` À la clé, le grade de ${gradeDe(p.rang).nom}.` : ""}</p>${p.lecons.map((l) => rangLecon(l, p)).join("")}${connu(p)}${ligneDuPas(p, p.id !== pas?.id)}</div>` : ""}</div>`;
}
// Qui sait déjà n'a pas à relire : les questions du palier suffisent. Une erreur, et seule cette leçon revient, un autre jour.
const aValider = (p) => p.lecons.filter((l) => !E.chemin.justes[l.id] && E.chemin.ratees[l.id] !== auj());
const connu = (p, mot = "Je connais déjà") => { const n = p.fini ? 0 : aValider(p).length; return n ? `<button class="lien ap-connu" data-a="defi" data-v="${p.id}">${mot} : ${n > 1 ? `${n} questions pour les valider` : "une question pour la valider"}</button>` : ""; };
const stade = (s, A, vue) => `<section class="ap-stade ${s.fini ? "ok" : s.id === A.stade.id ? "ici" : ""}" data-k="s-${s.id}"><div class="ap-st"><i>${ico(s.fini ? "check" : s.icone, 20)}</i><span><h3>${s.nom}</h3><small>${s.dit}</small></span><em>${s.finis} sur ${s.paliers.length}</em></div>${s.note ? `<p class="ap-note">${s.note}</p>` : ""}<div class="ap-paliers">${s.paliers.map(vue).join("")}</div></section>`;
/** Où commencer : un niveau au choix. Il change l'ordre des leçons proposées, rien d'autre. */
const DEPART = { debutant: "Je veux tenir mon mois", intermediaire: "Je tiens mon mois, je veux mettre de côté", expert: "J’ai déjà des placements" };
const departs = () => `<div class="ap-departs">${STADES.map((s) => `<button class="nv-q ${E.chemin.depart === s.id ? "ok" : ""}" data-a="depart" data-v="${s.id}"><i>${ico(s.icone, 20)}</i><span><b>${s.nom}</b><small>${DEPART[s.id]}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div>`;
// Qui arrive avec des placements n'a pas à commencer par « Un budget, ce n'est pas se priver » : on demande, une fois, ici et sur la page Patrimoine.
const carteDepart = () => `<section class="carte ap-depart" data-k="ap-depart"><b>Tu en es où ?</b><p class="doux">Je commence par là. Tout reste ouvert, tu peux changer.</p>${departs()}</section>`;
/** Une seule carte : ce qu'il reste à faire pour ce palier, et ce que ça ouvre. */
function carteCap(p, bout) {
  const sur = p.lecons.length, fini = p.n >= sur;
  return `<section class="carte ap-cap" data-k="ap-cap"><h2>Pour franchir ce palier</h2><div class="ap-pas ${fini ? "ok" : ""}">${ico(fini ? "circle-check" : "book-open", 24)}<span><b>Réussis ses ${sur} leçons</b><span class="ap-compte">${barre((p.n / sur) * 100, { nom: `${p.n} sur ${sur}`, cl: "vert" })}<em>${p.n} sur ${sur}</em></span></span></div>${ligneDuPas(p, bout)}${rangRecompenses()}</section>`;
}
export function apprendre() {
  const A = avancer(moi()), lues = E.chemin.lues, lu = Object.values(lues).includes(auj()), l = suivante(moi()), N = rang(moi()), g = E.chemin.geste && LECON[E.chemin.geste.id], tout = A.finis === PALIERS.length, p = A.ici, pas = tout || p.pas.fait ? null : p; // le pas montré est toujours celui de son palier
  const dit = tout ? `${pluriel(Object.keys(E.chemin.justes).length, "leçon réussie", "leçons réussies")}` : "Une minute par jour, et tu avances.", neuf = !A.total && !A.finis && parcours() !== "budget", enCours = A.paliers.find((x) => x.fini && !E.chemin.vus.includes(x.id)) && duJour(moi(), auj())?.palier;
  return `<section class="page-apprendre"><div class="bande"><div class="ap-haut">${pepite({ t: 84, humeur: tout ? "fete" : "content" })}<div><small>${tout ? `Les ${PALIERS.length} paliers` : A.finis || A.total || parcours() === "budget" ? `Niveau ${A.stade.nom}, palier ${p.rang} sur ${PALIERS.length}` : `Niveau ${A.stade.nom}, palier ${p.rang} sur ${PALIERS.length} : ce que tu connais déjà se saute`}</small><h1>${tout ? "Tu les as tous franchis" : p.nom}</h1><p>${tout ? "Reviens relire ce que tu veux, quand tu veux." : p.but}</p>${niveauxVus() ? `<button class="ap-grade" data-a="niveau-comment">${ico(N.grade.icone, 18)} ${N.grade.nom}</button>` : ""}</div></div>
  <div class="ap-trajet" role="img" aria-label="${pluriel(A.finis, "palier franchi", "paliers franchis")} sur ${PALIERS.length}">${A.stades.map((s) => `<span class="${s.id === A.stade.id ? "ici" : ""}" style="flex:${s.paliers.length}"><span>${s.paliers.map((x) => `<i><b style="width:${x.fini ? 100 : Math.round(((x.n + (x.pas.fait ? 1 : 0)) / (x.lecons.length + 1)) * 100)}%"></b></i>`).join("")}</span><small>${s.nom}</small></span>`).join("")}</div>
  <small>${dit}</small></div>
  ${cols(`${enCours ? mince("fete", `${enCours.nom} : palier franchi !`, `Palier ${enCours.rang} sur ${PALIERS.length}`, "palier-fete", { v: enCours.id }, "ap-palier") : ""}${neuf && !E.chemin.depart ? carteDepart() : ""}${l ? `<section class="carte ap-jour" data-k="ap-jour" aria-label="La minute du jour"><small>${lu ? "Ta minute est faite. La suite demain, ou tout de suite" : E.chemin.ratees[l.id] ? "À revoir : une bonne réponse, et elle est validée" : A.total ? "Ta minute du jour" : "Ta première minute"}</small><h2>${l.titre}</h2>${bouton(lu ? "Lire la suite" : "C’est parti", "lecon", { d: { v: l.id }, cl: lu ? "creux" : "plein", icone: "book-open" })}${lu ? "" : connu(A.paliers.find((x) => x.id === l.palier), "Trop facile ? Je connais déjà")}</section>` : LECONS.some((x) => E.chemin.ratees[x.id] === auj() && !E.chemin.justes[x.id]) ? `<section class="carte ap-jour" data-k="ap-jour"><small>C’est tout pour aujourd’hui</small><h2>La suite demain</h2><p class="doux">Les questions ratées reviennent demain, la tête reposée.</p></section>` : `<section class="carte ap-jour" data-k="ap-jour"><small>Bravo</small><h2>Tu as réussi les ${LECONS.length} leçons</h2><p class="doux">${tout ? "La suite se joue avec tes vrais chiffres, un peu chaque jour. Et tes épreuves se refont, avec d’autres chiffres." : "Elles restent toutes ici. Il te reste un pas à faire, juste en dessous."}</p>${tout ? bouton("Refaire une épreuve", "epreuve", { d: { v: +auj().slice(8) % 2 ? "net" : "suivre" }, cl: "creux", icone: "refresh-cw" }) : ""}</section>`}
  ${leconLiee(l?.id)}
  ${g ? `<section class="carte ap-geste" data-k="ap-geste"><small>Ton geste de la semaine</small><b>${g.geste}</b><div class="duo">${bouton("C’est fait", "geste-fait", { icone: "check" })}${g.ou ? bouton(g.ou[0], g.ou[1], { d: g.ou[2], cl: "creux" }) : bouton("Pas cette fois", "geste-non", { cl: "creux" })}</div>${g.ou ? `<button class="lien" data-a="geste-non">Pas cette fois</button>` : ""}</section>` : ""}
  ${tout ? porteRecompenses() : carteCap(p, !g)}${carteDevine()}
  ${carteLivre()}`,
  `<div class="titre-bloc"><h2>De débutant à expert</h2>${!tout && (E.chemin.depart || (A.total && parcours() !== "budget")) ? `<button class="lien" data-a="ap-depart-voir">${E.chemin.depart ? "Changer de départ" : "Choisir mon départ"}</button>` : "<span>Tout est ouvert</span>"}</div><div class="ap-stades">${A.stades.map((s) => stade(s, A, (x) => palier(x, p, g ? null : pas))).join("")}</div>
  <p class="mention">${ico("info", 16)}<span>Ces leçons expliquent. Elles ne te disent jamais où placer ton argent.</span></p>`)}</section>`;
}

// --- la leçon ---
const questions = (q, R, bon, dit, a) => `<fieldset class="le-q"><legend>${q}</legend>${R.map((r, i) => `<button type="button" class="le-r ${dit === null ? "" : i === bon ? "bon" : i === dit ? "non" : "autre"}" data-a="${a}" data-v="${i}" ${dit === null ? "" : "disabled"}>${dit !== null && i === bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</fieldset>`;
function leconFeuille() {
  const l = LECON[V.id]; if (!l) return feuille("Leçon", ""); const p = PALIERS.find((x) => x.id === l.palier), [q, R, bon, suite] = l.q, dit = V.dit, juste = dit === bon, chez = chezToi(l.id), pris = E.chemin.geste?.id === l.id, deja = E.chemin.faits[l.id], n = V.fini ? null : suivante(moi(), l.id);
  return feuille(l.titre, `<div class="lecon">${parle(l.texte[0], { humeur: dit === null ? "content" : juste ? "fete" : "clin" })}${l.texte.slice(1).map((t) => `<p>${t}</p>`).join("")}
  ${l.exemple ? `<p class="le-ex"><small>Un exemple</small>${l.exemple}</p>` : ""}${chez ? `<p class="le-chez"><small>Chez toi</small>${chez}</p>` : ""}
  ${questions(q, R, bon, dit, "lecon-dire")}
  ${dit === null ? "" : `<div class="le-suite" role="status"><p><b>${juste ? "C’est ça." : "Pas tout à fait."}</b> ${suite}</p>${V.mot ? `<p class="le-cle">${ico("graduation-cap", 18)} <span>${V.mot}</span></p>` : ""}${resteUnPas(l.palier, juste)}
  ${l.geste && !deja ? `<div class="le-geste"><small>Ton geste de la semaine ?</small><b>${l.geste}</b>${pris ? `<p class="note-ok">${ico("circle-check", 18)} C’est noté. Dis-moi quand c’est fait.</p>${l.ou ? bouton(l.ou[0], l.ou[1], { d: l.ou[2], cl: "creux", large: false }) : ""}` : bouton("Je le fais", "geste-prendre", { d: { v: l.id }, cl: "creux", icone: "leaf", large: false })}</div>` : ""}
  ${l.fiche ? `<button class="lien" data-a="fiche-aide" data-v="${l.fiche}">En savoir plus</button>` : ""}</div>`}</div>`,
  { sous: `Palier ${PALIERS.indexOf(p) + 1} · ${p.nom}`, pied: dit === null ? "" : `${bouton(V.fini ? "Palier franchi !" : "Terminé", "lecon-fin", V.fini ? { icone: "graduation-cap" } : {})}${n ? `<button class="lien" data-a="lecon" data-v="${n.id}">La suite : ${n.titre}</button>` : ""}` });
}
// Les cinq leçons sont réussies, le palier pas encore franchi : ce qui manque se dit ici, avant la leçon du palier d'après.
function resteUnPas(id, juste) { const p = juste && !V.fini ? avancer(moi()).paliers.find((x) => x.id === id) : null; return p && !p.fini && p.n === p.lecons.length && !p.pas.fait ? `<div class="le-pas"><small>Il te reste un pas pour franchir « ${p.nom} »</small>${ligneDuPas(p)}</div>` : ""; }
// Ce que la réponse change pour le palier. "" quand il n'y a rien à en dire.
function motDuPalier(id, juste) {
  const c = E.chemin, p = avancer(moi()).paliers.find((x) => x.id === LECON[id].palier); if (c.vus.includes(p.id) || (c.justes[id] && c.justes[id] !== auj())) return "";
  return c.justes[id] ? `Palier « ${p.nom} » : ${pluriel(p.n, "bonne réponse", "bonnes réponses")} sur ${p.lecons.length}.` : juste ? "Bien vu. Refais-la demain, et elle comptera pour ton palier." : "Elle revient demain. Juste, elle comptera pour ton palier.";
}
// « Je connais déjà » : les questions des leçons pas encore validées, à la suite. Une bonne réponse valide sa leçon.
function defiFeuille() {
  const p = PALIERS.find((x) => x.id === D.p), l = LECON[D.L[D.i]], n = D.L.length;
  if (!l) { const x = avancer(moi()).paliers.find((y) => y.id === D.p), autres = x.lecons.filter((y) => !E.chemin.justes[y.id]), reste = x.fini ? [] : [autres.length ? `« ${autres[0].titre} »${autres.length > 1 ? ` et ${pluriel(autres.length - 1, "autre leçon", "autres leçons")}` : ""}, à revoir demain` : "", x.pas.fait ? "" : `un pas : ${pasDe(p).t[0].toLowerCase()}${pasDe(p).t.slice(1)}`].filter(Boolean), R = D.L.filter((id) => !E.chemin.justes[id]).map((id) => LECON[id]); return feuille(R.length ? `${D.bons} sur ${n}` : "Tout est juste !", `<div class="ap-fete">${pepite({ t: 110, humeur: R.length ? "content" : "fete" })}<h3>${p.nom}</h3><p>${R.length ? `${D.bons ? `${pluriel(D.bons, "leçon validée", "leçons validées")}. ` : ""}${R.length > 1 ? "Celles-ci reviennent demain. Tu peux déjà les lire" : "Celle-ci revient demain. Tu peux déjà la lire"}, une minute${R.length > 1 ? " chacune" : ""} :` : `Tu connaissais déjà ces leçons, elles sont validées.${reste.length ? ` Pour franchir ce palier, il reste ${reste.join(" et ")}.` : ""}`}</p></div>${R.map((x) => `<button class="ap-l" data-a="defi-lecon" data-v="${x.id}"><i>${ico("book-open", 18)}</i><span>${x.titre}</span>${ico("chevron-right", 18)}</button>`).join("")}`, { pied: bouton("Terminé", "defi-fin") }); }
  const [q, R, bon, suite] = l.q, dit = D.dit;
  return feuille("Je connais déjà", `<div class="lecon">${dit === null ? "" : `<p class="doux">${l.titre}</p>`}${questions(q, R, bon, dit, "defi-dire")}
  ${dit === null ? "" : `<div class="le-suite" role="status"><p><b>${dit === bon ? "C’est ça." : "Pas tout à fait."}</b> ${suite}</p></div>`}</div>`, { sous: `${p.nom}, question ${D.i + 1} sur ${n}`, pied: dit === null ? "" : bouton(D.i + 1 < n ? "Question suivante" : "Voir le résultat", "defi-suite") });
}
// Un niveau terminé se fête autrement qu'un palier : la suite est dite, et on peut la voir sans payer. Rien à vendre à la fin du dernier.
const OUVRE = {
  debutant: () => (parcours() === "budget" ? { dit: "Le parcours « Budget et épargne » t’attend. Il est gratuit, et tes chiffres te suivent.", b: bouton("Voir les parcours", "palier-suite", { d: { v: "choix" }, cl: "creux" }) } : null),
  intermediaire: () => (parcours() === "patrimoine" ? null : { dit: "Deux paliers, et deux épreuves à réussir. Tout est gratuit, avec des chiffres inventés.", b: vente() ? `<button class="lien" data-a="palier-suite" data-v="abonnement">Suivre tes vrais placements : ${CONFIG.abonnement.mensuel.prix.toLocaleString("fr-FR")} € par mois, facultatif</button>` : "" }),
};
// Le grade gagné, et la clé du savoir avec le premier niveau : dits dans la même fête, jamais dans une deuxième.
function gain(p) {
  if (!niveauxVus()) return ""; const N = rang(moi()), g = gradeDe(p.rang), cle = N.finis === CLES[0].sur && propose() && !E.chemin.cadeau;
  return `${p.fini ? `<p class="note-ok">${ico(g.icone, 18)} <span>${N.haut === p.rang ? `Te voilà <b>${g.nom}</b>. ${g.dit}` : `Le grade de <b>${g.nom}</b> est à toi aussi.`}</span></p>` : ""}${cle ? `<p class="note-ok">${ico("key-round", 18)} <span>La clé du savoir est à toi.</span></p>` : ""}`;
}
function stadeFini(s, A, p) {
  const T = A.stades[A.stades.indexOf(s) + 1], O = OUVRE[s.id]?.(), tout = A.finis === A.paliers.length;
  return feuille(`Niveau ${s.nom} terminé`, `<div class="ap-fete">${pepite({ t: 130, humeur: "fete" })}<h3>${tout ? `Tu as franchi les ${A.paliers.length} paliers` : `${s.paliers.length} paliers franchis`}</h3><p>${s.mot}</p>${s.note ? `<p class="ap-note">${s.note}</p>` : ""}${gain(p)}${T && !T.fini ? `<div class="ap-suivant"><small>Ensuite</small><b>Niveau ${T.nom}</b><span>${T.dit}</span>${O ? `<p>${O.dit}</p>` : ""}</div>` : ""}</div>`, { pied: `${T && !T.fini ? bouton("Voir la suite", "palier-suite", { d: { v: "apprendre" } }) + (O?.b || "") : bouton("Super", "fermer")}` });
}
function feteFeuille() {
  const A = avancer(moi()), p = A.paliers.find((x) => x.id === V.fete) || A.ici, n = A.paliers.find((x) => !x.fini), s = A.stades.find((x) => x.paliers.includes(p));
  if (s.fini) return stadeFini(s, A, p);
  return feuille("Palier franchi !", `<div class="ap-fete">${pepite({ t: 130, humeur: "fete" })}<h3>${p.rang}. ${p.nom}</h3><p>${p.fini ? PALIERS.find((x) => x.id === p.id).fini || "" : ""}</p>${gain(p)}${n ? `<p class="doux">La suite : <b>${n.nom}</b>. ${n.but}</p>` : ""}</div>`, { pied: n ? bouton("Voir la suite", "palier-suite", { d: { v: "apprendre" } }) : bouton("Super", "fermer") });
}

agir({
  lecon: (d) => { if (!LECON[d.v]) return; Object.assign(V, { id: d.v, dit: null, mot: "", fini: null }); ouvrir("lecon", leconFeuille); document.querySelector(".f-corps")?.scrollTo?.({ top: 0 }); },
  "lecon-dire": (d, el) => {
    const l = LECON[V.id]; if (!l || V.dit !== null) return; V.dit = +d.v; const juste = V.dit === l.q[2]; vibrer(juste ? [12, 40, 24] : 10);
    maj(() => { E.chemin = repondre(lireLecon(E.chemin, V.id, auj()), V.id, juste, auj()); }); V.mot = motDuPalier(V.id, juste); V.fini = aFeter(moi(), l.palier) ? l.palier : null; if (V.fini) V.mot = `« ${PALIERS.find((x) => x.id === V.fini).nom} » est franchi.`; // un autre palier, franchi ailleurs, se fête à sa place
    if (juste) pluie(16, el); setTimeout(() => document.querySelector(".le-suite")?.scrollIntoView({ block: "nearest", behavior: calme() ? "instant" : "smooth" }), 60);
  },
  defi: (d) => { const p = avancer(moi()).paliers.find((x) => x.id === d.v), L = p && aValider(p).map((l) => l.id); if (!L?.length) return; Object.assign(D, { p: p.id, L, i: 0, dit: null, bons: 0 }); vibrer(8); ouvrir("defi", defiFeuille); },
  "defi-dire": (d, el) => { const l = LECON[D.L[D.i]]; if (!l || D.dit !== null) return; D.dit = +d.v; const juste = D.dit === l.q[2]; if (juste) D.bons++; vibrer(juste ? [12, 40, 24] : 10); maj(() => { E.chemin = repondre(juste ? lireLecon(E.chemin, l.id, auj()) : E.chemin, l.id, juste, auj()); }); if (juste) pluie(10, el); },
  "defi-suite": () => { D.i++; D.dit = null; if (D.i >= D.L.length && D.bons === D.L.length) setTimeout(() => pluie(28), 120); rendre(); document.querySelector(".f-corps")?.scrollTo?.({ top: 0 }); },
  "defi-lecon": (d) => { fermer("defi"); faire("lecon", { v: d.v }); },
  "defi-fin": () => { fermer("defi"); if (aFeter(moi(), D.p)) faire("palier-fete", { v: D.p }); },
  "lecon-fin": () => { fermer("lecon"); if (V.fini) return faire("palier-fete", { v: V.fini }); if (Object.values(E.chemin.lues).length === 1) dire("C’est ta première leçon. À demain pour la deuxième !"); },
  "geste-prendre": (d) => { const r = photo(), avant = E.chemin.geste; maj(() => { E.chemin = prendre(E.chemin, d.v, auj()); }); vibrer(); if (avant && avant.id !== d.v) dire("C’est ton nouveau geste de la semaine", { annuler: r }); },
  "geste-fait": (d, el) => { if (!E.chemin.geste) return; const r = photo(); maj(() => { E.chemin = accomplir(E.chemin, auj()); }); vibrer([12, 40, 24]); pluie(24, el); if (aFeter(moi(), "mieux")) return faire("palier-fete", { v: "mieux" }); dire("Bravo, un geste de plus", { annuler: r }); },
  depart: (d) => { if (!STADES.some((s) => s.id === d.v)) return; maj(() => { E.chemin = { ...E.chemin, depart: d.v }; }); V.ouvert = undefined; vibrer(12); fermer("depart"); },
  "ap-depart-voir": () => ouvrir("depart", () => feuille("Tu en es où ?", `<p class="doux">Je te propose d’abord les leçons de ce niveau. Ce que tu as réussi reste à toi.</p>${departs()}`), { petite: true }),
  "geste-non": () => { const r = photo(); maj(() => { E.chemin = laisser(E.chemin); }); dire("Pas de souci, une autre fois", { annuler: r }); },
  "palier-voir": (d) => { const ici = avancer(moi()).ici.id, on = V.ouvert === undefined ? ici : V.ouvert; V.ouvert = on === d.v ? null : d.v; vibrer(8); rendre(); },
  "palier-fete": (d) => { V.fete = d.v; maj(() => { E.chemin = feter(moi(), d.v); }); vibrer([15, 30, 40]); ouvrir("palier-fete", feteFeuille, { petite: true }); setTimeout(() => pluie(34), 120); },
  "monter-oui": (d) => { vibrer(8); aller("choix", { choisi: d.v }); }, // le parcours proposé est déjà choisi : il reste à confirmer
  "fin-notee": (d) => { maj(() => { E.vus.finCadeau = d.v || true; }); vibrer(8); },
  "monter-non": (d) => { const r = photo(); maj(() => { E.vus.monter = { ...E.vus.monter, [d.v]: true }; }); vibrer(8); dire("Pas de souci. Le chemin reste dans « Apprendre ».", { annuler: r }); },
  "palier-suite": (d) => { fermer("palier-fete"); V.ouvert = undefined; if (d.v === "apprendre" && nav.page === "apprendre") return rendre(); aller(d.v, {}, { racine: d.v === "apprendre" && parcours() !== "patrimoine" }); },
});
