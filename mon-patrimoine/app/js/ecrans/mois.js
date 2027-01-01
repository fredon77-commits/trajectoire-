import { carteAnnee, revoirAnnee } from "./annee.js";
import { carteTonMois } from "./ton-mois.js"; import { cartePoint } from "./point.js";
import { carteCinq, carteLundi } from "./jeux.js"; import { carteJours } from "./jour-a-jour.js"; import { jourAJour } from "../calculs/jour-a-jour.js";
import { E, M, B, maj, photo, id, auj, noterPatrimoine, moisNom, deMois, moisReel, parcours, compteNom, bilanDe, jusquauDe, soldesDuJourDe, soldesConnusDe, nonNoteDe, enDemo, copieAProposer, moisDOuverture, moisFini, commence, alaDate, optionsDe } from "../etat.js";
import { programmer, jourIci, jourReel, quiManque, compteDepuis, finDite, partiAvant, direAvant, passeLundi, etapesDe, pagesDe, moisSuivant, moisModele, nouvellePhoto, laissees, decaler, depense, depenseVue, prevuVu, parJour, PEU_DE_JOURS, dernierNote, reservePasNotee, enRetard, joursRestants, meteo, cleMois, estPassee, marquer, comptesDe, partsVues, virer, devirer, manquePour, parDate, leJour, somme, degeler, choisirEpargne, gelDAvant, estRepris, finSure, finDuMois, moisDeDate, noterAilleurs, dejaDansSolde, soldeVieux, enRoute, rangerEcart, rangerArrivee, avantBudget, resteDe, sansApres, soldeDeFin, reporterRevenus, planRepris } from "../calculs/budget.js";
import { aGarder, avantPaye, premieres, rares, grosMois } from "../calculs/epargne.js"; import { misParMois, moisLus } from "../calculs/tendances.js"; import { livrets, mouvementDe, placeDe, relierMis, sansLivret } from "../calculs/mis-de-cote.js";
import { h, ico, eur, agir, bouton, aller, rendre, pluie, vibrer, montant, texte, pastille, lire, dire, secouer, ouvrir, fermer, feuille, champ, segments, inter, barre, calme, pluriel, dateCourte, confirmer, nav, faire, lireSolde, taire } from "../ui.js";
import { cols } from "../grand.js";
import { annoncer, recentrer } from "../gestes.js";
import { pepite, meteoDessin } from "../pepite.js";
import { fiches } from "../services/moteur.js";
import { INFO, estOk, toutVert, resteAFaire, surprise, ligneNeuve, auPasse, avantDebut, avancement, remplies, validerRemplies, reprendreBandeau, sorties, sansBudget, categorieDite, categoriesEnPlus } from "./etapes.js";
import { etat } from "./intro.js";
import { dernierCompte } from "../calculs/payeur.js";
import { riche, source } from "./aide.js";
import { degelerDca, pasDe, planGele } from "../calculs/dca.js"; import { carteAPart } from "./a-part.js"; import { planResume, dcaVus, horsPlan } from "./plan.js"; import { aFlot, aRevoir, attendVirement, parCompte } from "./comptes-mois.js";
import { cartePepite } from "./pepite-accueil.js"; import { resteDca, viseIA } from "./baguette.js"; import { carteVite } from "./vite.js"; import { porteTraite, peutTraite } from "./traite.js"; import { dansLAn, dormeurs, prochainMois, rythmeDit } from "../calculs/rythme.js"; import { carteApprendre, carteHaut } from "./apprendre.js"; import { porteRecompenses } from "./recompenses.js"; import { motDuMis, motDuTrop } from "../pepite/mot-du-mis.js";
import { carteAbos } from "./mes-abos.js"; import { carteRevoir, commeAvant, ligneEcart, rappelImpot, ligneARefaire } from "./tard.js"; import { lienChiffres } from "./mes-chiffres.js"; import { soldeNote } from "../calculs/budget.js";
import { gelerReste, dejaMis } from "../pepite/semaine2-5.js";
import { boutonRembourse, motRembourse } from "./remboursement.js"; import { accorderLies } from "../calculs/rembourser.js";
import { proposerRegle } from "./mes-regles.js"; import { retenirNote } from "../calculs/regles.js"; import { carteManques, carteRanger, pasDepense } from "./mieux-ranger.js"; import { carteArbre } from "./arbre.js"; import { cartePayee } from "./meme-paiement.js";
import { importPermis } from "./importer.js";
import { carteAlertes, couleurPoste, ligneSeuil, phraseSeuil } from "./alertes-budget.js";

const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Le tableau s'affiche dès que le mois a été généré. Une ligne oubliée ensuite se signale, elle ne fait pas disparaître le reste.
// Sans aucun solde (un retour en arrière), il n'y a rien à montrer : la préparation revient, tout le reste gardé.
// Un mois généré dans un autre parcours, avec un matelas déjà choisi, reste généré quand on en change.
export const pret = (m) => !!m.genere && etapesDe(parcours()).every((e) => m.etapes[e] || (e === "matelas" && Number.isFinite(m.matelas))) && (m.cle !== moisReel() || m.comptes.some((c) => Number.isFinite(c.solde)));
export function mois() {
  const m = M();
  return `<section class="page-mois" data-k="mois-${m.cle}">${pret(m) ? tableau(m) : preparation(m)}</section>`;
}

// Le titre ouvre le menu des mois, les flèches passent au mois d'avant ou d'après.
const fleche = (m, n) => `<button class="rond ${n < 0 ? "recul" : ""}" data-a="mois-pas" data-o="${n}" aria-label="${n < 0 ? "Mois d’avant" : "Mois d’après"}, ${moisNom(decaler(m.cle, n), { annee: true })}">${ico("chevron-right", 22)}</button>`;
// Avant le tout premier mois, il n'y a rien à lire : la flèche s'efface. Remplir un mois passé reste possible par le titre.
const tete = (m) => `<div class="tete-mois">${Object.keys(E.mois).some((k) => k < m.cle) ? fleche(m, -1) : `<span class="rond" aria-hidden="true"></span>`}<div><h1><button class="m-titre" data-a="historique" aria-haspopup="dialog">${cap(moisNom(m.cle, { annee: true }))}${ico("chevron-down", 20)}</button></h1></div>${fleche(m, 1)}</div>`;

// Le mois à préparer ensuite : celui d'après, ou le mois en cours si on en a sauté plusieurs.
const dernier = () => Object.keys(E.mois).sort().pop();
const suivant = () => { const a = decaler(dernier(), 1), b = moisReel(); return a > b ? a : b; };
const inviter = () => `<button class="bandeau" data-a="nouveau-mois">${pastille("calendar-plus", 4, 40)}<span><b>Prépare ${moisNom(suivant())}</b><small>Je reprends tes lignes, tu mets tes soldes à jour.</small></span>${ico("chevron-right", 20)}</button>`;
const choixMois = (m) => {
  const j = new Date(), a = cleMois(j), b = decaler(a, 1);
  if (m.genere || Object.keys(E.mois).length > 1 || j.getDate() < 20 || ![a, b].includes(m.cle)) return "";
  return `<div class="segments" role="radiogroup" aria-label="Mois à préparer">${[a, b].map((c) => `<button role="radio" aria-checked="${c === m.cle}" data-a="mois-cle" data-v="${c}">${cap(moisNom(c))}</button>`).join("")}</div>`;
};
// Un mois relu plus tard, ou préparé d'avance, ne s'installe pas : on dit où on est, et comment revenir.
const retourBandeau = (m) => { const reel = moisReel(), r = E.mois[reel] ? reel : dernier(); return m.cle !== r ? `<button class="bandeau" data-a="voir-mois" data-v="${r}">${pastille("clock", 4, 40)}<span><b>Tu ${m.genere || m.cle < r ? "regardes" : "prépares"} ${moisNom(m.cle)}</b><small>Revenir à ${moisNom(r)}${r === reel ? ", le mois en cours" : ""}</small></span>${ico("chevron-right", 20)}</button>` : ""; };
// Depuis le mois en cours, le suivant déjà préparé reste à un geste.
const suiteBandeau = (m) => { const cle = decaler(moisReel(), 1), s = m.cle === moisReel() && E.mois[cle]; return s && (!s.genere || new Date().getDate() >= 20) ? `<button class="bandeau" data-a="voir-mois" data-v="${cle}">${pastille("calendar-days", 3, 40)}<span><b>${cap(moisNom(cle))} ${s.genere ? "est prêt" : "à préparer"}</b><small>${s.genere ? "Voir ce que tu as préparé" : "Continuer à le remplir"}</small></span>${ico("chevron-right", 20)}</button>` : ""; };
// L'appli laissée ouverte et reprise un autre jour : on repart du mois en cours, sauf si une feuille attend une réponse.
let vuLe = auj(); document.addEventListener("visibilitychange", () => { if (document.hidden) { vuLe = auj(); return; } if (vuLe === auj() || !M() || nav.page !== "mois" || nav.feuilles.length) return; vuLe = auj(); const cle = moisDOuverture(E); if (cle !== E.courant) maj(() => { E.courant = cle; }); });
const supprimer = (m) => (m && Object.keys(E.mois).length > 1 ? `<button class="lien discret" data-a="mois-suppr">${ico("trash-2", 16)} Supprimer ${moisNom(m.cle, { annee: true })}</button>` : "");
// Tout ce qui a été rempli se corrige d’ici, à tout moment : une ligne, sans répéter les montants de la page.
const MODIFS = { comptes: "Comptes", charges: "Charges", depenses: "Budgets", matelas: "Matelas" };
const modifs = (p) => `<nav class="modifs" data-k="modifs" aria-label="Changer ce que j’ai prévu"><span>${ico("pencil", 16)} Changer ce que j’ai prévu</span><div>${pagesDe(p).map((e) => `<button data-a="etape" data-v="${e}" data-k="md-${e}">${MODIFS[e]}</button>`).join("")}</div></nav>`;

// Il ne manque qu'un mot : ces postes-là, tu n'y dépenses rien, ou tu les remplis ?
const carteVides = (V) => `<div class="carte vides"><p><b>${pluriel(V.length, "catégorie")} sans montant</b><small>${V.map((d) => h(d.nom)).join(", ")}</small></p><div class="duo">${bouton("Je mets 0 €", "depenses-zero", { d: { v: "mois" }, icone: "check" })}${bouton("Je les remplis", "etape", { cl: "creux", d: { v: "depenses" } })}</div></div>`;
function preparation(m) {
  const L = pagesDe(parcours()), n = L.filter((e) => estOk(e, m)).length, fait = n === L.length, reel = moisReel(), pleines = remplies(m), suivante = L.find((e) => !estOk(e, m)), vides = sansBudget(m), dernieres = !fait && pleines.length === L.length - n; // tout est rempli : un seul geste valide et génère
  // Rien d'autre qu'un solde et un revenu : écrire tout d'une traite va plus vite que valider étape par étape.
  const facile = peutTraite(m) && m.comptes.length === 1 && !m.charges.length && !m.depenses.some((d) => d.budget !== null || d.ops?.length) && !m.etapes.charges;
  // Le tout premier mois : ce que la page d'accueil a déjà calculé avec elle, sinon ce que ça va lui demander.
  const X = E.vus.essai, neuf = Object.keys(E.mois).length === 1 && m.cle === reel, r = X && ["compte", "rentre", "part"].every((k) => Number.isFinite(X[k])) ? X.compte + X.rentre - X.part : null, N = ["", "une étape", "deux étapes", "trois étapes", "quatre étapes"][L.length];
  const premier = !neuf ? "" : r !== null ? `Ton premier calcul : ${r < 0 ? `il te manquerait ${eur(-r)}` : eur(r)}. Avec tes ${N}, il sera plus juste.` : n ? "" : `${cap(N)}, cinq minutes, et tu sauras ce qu’il te reste.`;
  const mot = fait ? "Tout est noté : génère ton mois." : premier || (n ? `Encore ${pluriel(L.length - n, "étape")}.` : m.apres ? "Ce mois est déjà passé : remplis-le comme tu t’en souviens." : m.cle > reel ? "Prépare-le tranquillement, tout reste modifiable." : joursRestants(m.cle) <= 10 ? "On part de ton solde d’aujourd’hui, jusqu’à la fin du mois." : m.revenus.some((r) => r.jour) ? "Note ton solde d’aujourd’hui. Tes rentrées, je sais déjà quand elles arrivent." : "Ta paye ou ta pension est arrivée ? C’est le bon moment pour remplir tes étapes.");
  return `<div class="bande">${tete(m)}
  <div class="avancee"><div><h2>${E.prenom ? `Bonjour ${h(E.prenom)}` : m.cle < reel ? `On remplit ${moisNom(m.cle)}` : "On prépare ton mois"}</h2><p>${mot}</p></div><div class="anneau" style="--p:${(n / L.length) * 100}" role="img" aria-label="${n} étapes sur ${L.length}"><b>${n}/${L.length}</b></div></div></div>
  ${carteAnnee() || carteTonMois()}${retourBandeau(m)}${suiteBandeau(m)}${m.cle < reel && m.cle === dernier() ? inviter() : choixMois(m)}
  ${resteDca()}${fait ? "" : `${carteVite("mois", { rouge: m.comptes.every((c) => Number.isFinite(c.solde)) && B().finApres < 0 })}${facile ? `<p class="ou-pas">Ou étape par étape</p>` : suivante && !pleines.length ? `<button class="btn ${n ? "" : "creux "}sans-ia" data-a="etape" data-v="${suivante}">${ico(n ? "arrow-right" : "pencil", 20)}<span>${n ? `Continuer : ${resteAFaire(m).dit}` : "Je remplis à la main"}</span></button>` : ""}`}
  ${reprendreBandeau(m)}
  ${suivante === "depenses" && vides.length ? carteVides(vides) : ""}
  ${pleines.length && !(facile && pleines.every((e) => e === "comptes")) ? `<button class="bandeau valider" data-a="tout-valider"${dernieres ? ` data-g="1"` : ""}>${pastille(dernieres ? "sparkles" : "check-check", 3, 40)}<span><b>${dernieres ? "Tout est juste, générer mon mois" : "Valider ce qui est déjà rempli"}</b><small>${pleines.map((e) => INFO[e].nom).join(", ")}. Tout reste modifiable.</small></span>${ico("chevron-right", 20)}</button>` : ""}
  <div class="etapes">${L.map((e) => { const x = avancement(e, m), i = INFO[e]; return `<button class="etape ${x.ok ? "ok" : x.pleine ? "pleine" : ""}" data-k="${e}" data-a="etape" data-v="${e}">${pastille(i.icone, i.teinte, 48)}<span class="e-nom"><b>${i.nom}</b><small>${x.dit ?? ((m.apres && auPasse(m, e)) || avantDebut(m, e) || i.liste || i.phrase).split(/[.?]/)[0].trim()}</small></span>${etat(x.ok, x.mot)}</button>`; }).join("")}</div>${!fait && facile ? porteTraite() : ""}
  ${m.cle >= reel ? carteApprendre() : ""}
  ${fait ? `<div class="collant"><button class="btn generer" data-a="generer">${ico("sparkles", 22)}<span>Générer mon mois</span></button></div>` : ""}`;
}

// Valider d'un coup ne laisse pas des charges non cochées sans le dire. Même question que dans l'étape, posée une fois pour tous les comptes.
function passeesFeuille() {
  const m = M(), L = sorties(m), reste = m.charges.filter((c) => c.montant).length - L.length; if (!L.length) return feuille("C’est noté", "");
  return feuille(`On est le ${new Date().getDate()} : tout est déjà passé ?`, `<p class="doux">Si ces charges sont déjà sorties de ton compte, je ne les retire pas une deuxième fois.</p><div class="liste">${L.map((c) => `<div class="ligne-info" data-k="${c.id}"><span>${h(c.nom)}${c.jour ? `<small>${leJour(c.jour)}</small>` : ""}</span><b>${eur(c.montant)}</b></div>`).join("")}</div>${reste ? `<p class="aide">${ico("info", 16)} ${pluriel(reste, "autre charge", "autres charges")} plus tard dans le mois : je ${reste > 1 ? "les" : "la"} garde à venir.</p>` : ""}`, { pied: bouton("Oui, tout est passé", "tout-valider", { icone: "check", d: { v: "oui" } }) + bouton("Non, pas encore", "tout-valider", { cl: "creux", d: { v: "non" } }) + `<button class="lien" data-a="tout-valider" data-v="voir">Ça dépend, je regarde une par une</button>` });
}

// --- tableau du mois ------------------------------------------------------------
// Avant le prochain revenu, le compte peut être plus serré que la fin du mois : on le dit, avec un montant par jour qui tient vraiment.
const finDe = (m) => `du ${+finDuMois(m.cle).slice(8)}`; // « du 31 »
const parJourDit = (c) => eur(Math.floor(c / 100) * 100, { rond: true }); // à l'euro inférieur : arrondi au-dessus, il ne tiendrait pas
// Les deux chiffres qui comptent sous le grand : ce qu'il y a avant la paye, et ce qu'il faut en garder. Des cases, pas des phrases.
const reperes = (L) => (L.length ? `<div class="m-reps">${L.map(([k, nom, v, dit]) => `<div data-k="rep-${k}"><small>${nom}</small><b>${eur(v)}</b><small>${dit}</small></div>`).join("")}</div>` : "");
// Le cas simple : ça tient, on sait quand la paye arrive, et rien n'est en retard.
const casesDe = (T, venus) => !!T.revenu && T.reste >= 0 && !venus.length && (T.prevu || 0) - T.reste < 100;
function tenir(T, venus = [], garde = 0, plusTard = []) {
  const du = somme(T.attendus, (r) => r.montant), plus = (T.prevu || 0) - T.reste, flou = somme(T.sansDate, (c) => c.montant), manque = T.reste < 0, x = T.parJour, la = T.attendus.slice(0, 2).map((r) => `« ${h(r.nom)} »`), tant = `${T.revenu ? `Jusqu’au ${leJour(T.au).slice(3)}, ` : T.attendus.length > 2 ? `Tant que tes revenus de ${eur(du)} ne sont pas arrivés, ` : `Tant que ${la.join(" et ")}, ${eur(du)}, ${la.length > 1 ? "ne sont" : "n’est"} pas là, `}`;
  // Quand ça manque, un seul chiffre, le même que chez Pépite et sur le bilan : ce qu'il manque une fois les charges payées.
  const V = [...venus].sort((x, y) => x.jour - y.jour).map((r) => `« ${h(r.nom)} »${venus.length > 1 ? ` (${leJour(r.jour)})` : ""}`);
  if (manque && V.length) return `<em>Sans ${V.length > 1 ? `${V.slice(0, -1).join(", ")} et ${V.at(-1)}` : V[0]}, il te manquerait ${eur(-T.reste)}${T.revenu ? ` avant ${leJour(T.au)}` : ""}${T.prevu ? ", sans compter tes dépenses d’ici là" : ""}.</em>`;
  if (manque) return `<em>${T.revenu ? `Avant « ${h(T.revenu.nom)} », ${leJour(T.au)}, ` : tant}il te manquerait ${eur(-T.reste)}${T.prevu ? ", sans compter tes dépenses d’ici là" : ""}.</em>`;
  // Prévu plus que possible : ce qu'on peut dépenser, et ce qui manquerait en suivant ses prévisions. Pas une troisième somme.
  if (plus >= 100 && !V.length) return `<em>${tant}tu peux dépenser ${eur(T.reste)} en tout. <b class="m-trop">Avec tes dépenses prévues, il te manquerait ${eur(plus)}.</b></em>${T.revenu && du ? `<em>Sans compter ${eur(du)} attendus, pas encore arrivés.</em>` : ""}${flou ? `<em>${eur(flou)} de charges sans date sont déjà retirés.</em>` : ""}`;
  if (casesDe(T, venus)) return `${reperes([["avant", `À dépenser avant ${leJour(T.au)}`, T.reste, T.jours < 2 || garde ? `puis « ${h(T.revenu.nom)} », ${eur(T.revenu.montant)}` : x >= 100 && T.jours > PEU_DE_JOURS ? `soit ${parJourDit(x)} par jour` : "en tout"], ...plusTard])}${du ? `<em>Sans compter ${eur(du)} attendus, pas encore arrivés.</em>` : ""}${flou ? `<em>${eur(flou)} de charges sans date sont déjà retirés.</em>` : ""}`;
  return `<em>${tant}il te reste ${eur(T.reste)}${T.jours < 2 || garde ? "" : x >= 100 && T.jours > PEU_DE_JOURS && plus < 100 ? `, soit ${parJourDit(x)} par jour` : " en tout"}.</em>${T.revenu && du ? `<em>Sans compter ${eur(du)} attendus, pas encore arrivés.</em>` : ""}${flou ? `<em>${eur(flou)} de charges sans date sont déjà retirés.</em>` : ""}`;
}
// Où va l'argent du mois, d'un coup d'œil. Chaque part est un montant de l'appli, et chaque ligne mène à son détail.
// Tout ce qui sortira des postes : le budget, ou ce qui est déjà dépensé quand il a débordé. Le même total partout sur la page.
export const budgetsDe = (m) => somme(m.depenses, prevuVu); // ce que la personne a prévu, sans les débordements
export const prevuDe = (m, fini) => somme(m.depenses, (d) => (fini ? depenseVue(d) : Math.max(prevuVu(d), depenseVue(d)))), depenseDe = (m) => somme(m.depenses, depenseVue);
// Les premiers jours, une chose à la fois : comparer ses contrats attend que le mois soit bien en place.
const installe = () => Object.values(E.mois).some((x) => x.genere && Date.now() - x.genere > 6 * 864e5);
// Une dépense dans une catégorie sans budget n'entame pas les autres : « 12 € sur 217 € » serait faux, on la dit à part.
const depenseDit = (m, fini) => { const t = depenseDe(m), hors = fini || !budgetsDe(m) ? 0 : somme(m.depenses.filter((d) => !prevuVu(d)), (d) => Math.max(0, depenseVue(d))), x = t - hors; return `${eur(x)} dépensé${x >= 200 ? "s" : ""}${fini ? "" : ` sur ${eur(budgetsDe(m))}`}${hors >= 1 ? `, et ${eur(hors)} pas prévu${hors >= 200 ? "s" : ""}` : ""}`; };
function composition(m, b, fini) {
  const garde = reservePasNotee(m, fini);
  // Le mois en cours : ce que j'ai aujourd'hui, plus ce qui arrive, moins ce qui doit encore partir. Les morceaux font toujours ce total. Une charge déjà payée n'y est plus.
  const payer = somme(m.charges.filter((x) => !estPassee(x)), (x) => x.montant), dit = fini ? ["Charges fixes", b.charges, garde ? "Dépenses, notées ou non" : "Dépenses", prevuDe(m, fini) + garde, b.dejaPlace + b.gelReste] : [m.charges.some(estPassee) ? "Charges à payer" : "Charges fixes", payer, depenseDe(m) ? "Dépenses à venir" : "Dépenses prévues", b.resteBudgets, b.gelReste];
  const P = [["charges", dit[0], dit[1], 'data-a="etape" data-v="charges"'], ["depenses", dit[2], dit[3], 'data-a="etape" data-v="depenses"'], ["cote", parcours() === "budget" ? "Mis à part" : "Épargne", dit[4], parcours() === "budget" ? 'data-a="fiche-aide" data-v="reste-fin-de-mois"' : 'data-a="mois-epargne"'], ["reste", "Fin de mois", b.finApres - garde, 'data-a="fiche-aide" data-v="reste-fin-de-mois"']].filter((x) => x[2] > 0);
  // Ce qui doit encore arriver se lit avec le reste : solde, plus ce qui rentre, moins ce qui part, et la somme tombe juste. La barre, elle, ne montre que où va l'argent.
  const rentre = fini ? 0 : somme(m.revenus.filter((r) => !estPassee(r)), (r) => r.montant);
  if (P.length < 2 && !rentre) return "";
  return `<div class="compo"><div class="empile" aria-hidden="true">${P.map(([c, , v]) => `<i class="k-${c}" style="flex-grow:${v}"></i>`).join("")}</div><div class="compo-l">${rentre > 0 ? `<button data-k="rentre" data-a="etape" data-v="revenus"><span><i class="k-rentre"></i>À rentrer</span><b>${eur(rentre, { signe: true })}</b></button>` : ""}${P.filter(([c]) => c !== "reste" || P.length < 2).map(([c, nom, v, d]) => `<button data-k="${c}" ${d}><span><i class="k-${c}"></i>${nom}</span><b>${eur(v)}</b></button>`).join("")}</div></div>`;
}
// Un mois terminé où une paye n'a jamais été marquée arrivée : le chiffre la compte, alors on le dit et on demande. Un seul total à l'écran.
const apresLui = (m) => { const n = E.mois[moisReel()]; return n && decaler(m.cle, 1) === n.cle ? n : null; };
const jamaisArrive = (x, m) => `<div class="jamais" data-k="jamais"><em>J’y compte ${eur(x)} attendus. C’est bien arrivé ?</em><div class="puces"><button class="puce" data-a="revenus-arrives">Oui</button>${apresLui(m) ? `<button class="puce" data-a="revenus-tard">Pas encore, je l’attends</button>` : ""}<button class="puce" data-a="etape" data-v="revenus">Non, je corrige</button></div></div>`;
// Ce qui devait déjà être là : un seul montant, et le geste qui le règle. Le reste se voit dans « Comment je calcule ».
const attendu = (m, x, sans) => { const L = m.revenus.filter((r) => !estPassee(r) && r.montant > 0); const A = arrivables(m), V = L.filter((r) => m.cle === moisReel() && r.jour && r.jour <= +auj().slice(8)); return `<div class="jamais" data-k="attendu"><em>${V.length && somme(V, (r) => r.montant) === x ? `${V.map((r) => `« ${h(r.nom)} »`).join(" et ")}, ${eur(x)}, ${V.length > 1 ? "devaient" : "devait"} arriver${V.length > 1 ? "" : ` ${leJour(V[0].jour)}`} : j’y compte toujours.` : `J’y compte ${L.length === 1 ? `« ${h(L[0].nom)} », ` : ""}${eur(x)} pas encore arrivé${L.length === 1 && x < 200 ? "" : "s"}.`}${sans < 0 ? ` Sans ça, il te manquerait ${eur(-sans)}.` : ""}</em><div class="puces"><button class="puce" data-a="soldes" data-v="arrive">${A.length === 1 && L.length > 1 ? `« ${h(A[0].nom)} », c’est arrivé` : "C’est arrivé"}</button></div></div>`; };
// Une paye dont le jour vient de passer : la question d'abord, pas une alerte sur un argent qui est peut-être déjà là.
const devait = (V) => `<div class="jamais" data-k="devait"><em>${V.length === 1 ? `« ${h(V[0].nom)} » devait arriver ${leJour(V[0].jour)}. C’est fait ?` : `${V.map((r) => `« ${h(r.nom)} »`).join(" et ")} devaient arriver. C’est fait ?`}</em><div class="puces"><button class="puce" data-a="soldes" data-v="arrive">Oui, c’est arrivé</button><button class="puce" data-a="pas-encore">Pas encore</button></div></div>`;
const arrivee = (m) => { const A = arrivables(m); return `<div class="puces" data-k="attendu"><button class="puce" data-a="soldes" data-v="arrive">${A.length === 1 ? `« ${h(A[0].nom)} », c’est arrivé` : "C’est arrivé"}</button></div>`; };
// Attendues ces jours-ci, et que le dernier solde noté ne pouvait pas contenir : on demande avant de s'alarmer. « Pas encore » vaut jusqu'à demain.
const noteLe = (m, r) => { const c = m.comptes.find((x) => x.id === r.compte) || m.comptes[0]; return c?.soldeLe?.slice(0, 7) === m.cle ? +c.soldeLe.slice(8) : 0; }, venuesDe = (m) => (m.cle === moisReel() ? m.revenus.filter((r) => !estPassee(r) && r.montant > 0 && r.jour && r.jour <= +auj().slice(8) && noteLe(m, r) < +auj().slice(8)) : []);
export const aConfirmer = (m) => venuesDe(m).filter((r) => r.pasEncore !== auj());
const quandNote = (c) => (c.soldeLe ? `le ${dateCourte(c.soldeLe)}` : "au départ");
/** Le temps qu’il fait ce mois-ci, et les mots pour le dire : la même réponse sur « Mon mois » et sur « Mon bilan ». */
export function etatMois(m, b = bilanDe(m)) {
  const t = meteo(b), fini = m.cle < moisReel();
  // Un compte sous zéro aujourd’hui se dit, même quand le mois finit bien : la fin du mois ne paie pas les frais de découvert.
  const J = m.cle === moisReel() && m.comptes.every((c) => Number.isFinite(c.solde)) ? soldesDuJourDe(m) : {}, dessous = m.comptes.filter((c) => J[c.id] <= -100), flot = dessous.length ? aFlot(m, b, J) : {}, tousAFlot = dessous.every((c) => flot[c.id]), revoir = dessous.filter((c) => !flot[c.id] && aRevoir(c, J));
  const T = fini ? null : jusquauDe(m), demande = !fini && T?.serre ? aConfirmer(m) : [], serre = !!T?.serre && !demande.length, sur = fini && finSure(m), oubli = fini && moisFini(m) ? reservePasNotee(m, fini) : 0, rougeAvant = serre && T.reste < 0 && !!T.revenu, ciel = rougeAvant ? "orage" : t === "soleil" && (serre || demande.length || dessous.length || b.finApres < oubli) ? "nuage" : t;
  const mots = fini ? "Mois terminé" : demande.length && t !== "orage" ? (demande.every((r) => /\b(?:sal|pay|pai)/i.test(r.nom)) ? "Ta paye est arrivée ?" : "De l’argent à confirmer") : rougeAvant && t !== "orage" ? `Dans le rouge avant ${leJour(T.au)}` : serre && t !== "orage" ? (T.revenu ? `${T.prevu - T.reste >= 100 ? "Trop juste" : "Serré"} jusqu’au ${leJour(T.au).slice(3)}` : "Serré en attendant tes revenus") : dessous.length && t !== "orage" ? (!tousAFlot ? (dessous.some((c) => !flot[c.id] && !aRevoir(c, J)) ? "À découvert aujourd’hui" : revoir.length > 1 ? "Des soldes à mettre à jour" : "Un solde à mettre à jour") : somme(Object.values(flot), (V) => V.length) > 1 ? "Des virements à noter" : "Un virement à noter") : b.creux && t !== "orage" ? (m.partiel ? "Ça tient jusqu’à la fin du mois" : b.rentre > 0 ? "Peu d’argent rentre ce mois-ci" : "Rien ne rentre ce mois-ci") : { soleil: "Beau temps en vue", nuage: "Ça passe, mais c’est juste", orage: "On regarde ensemble" }[t];
  return { fini, J, dessous, flot, T, serre, demande, sur, ciel, mots, fin: b.finApres - reservePasNotee(m, fini) };
}
// La baguette propose de préparer le mois d'après : le faire à la main reste possible, juste à côté.
const aLaMain = (m) => { const k = decaler(m.cle, 1); return m.cle === moisReel() && !E.mois[k] && viseIA(k) && +auj().slice(8) > 20 ? `<button class="lien a-la-main" data-a="mois-preparer" data-v="${k}">Préparer ${moisNom(k)}</button>` : ""; };
// Un seul compte : ce qu'il y a dessus aujourd'hui tient en une ligne, sous le grand chiffre. À partir de deux, « Compte par compte » le dit.
function monSolde(m, J) {
  const c = m.comptes[0], v = m.cle === moisReel() ? J[c.id] : m.cle > moisReel() ? soldeNote(m, c) : null; if (m.comptes.length > 1 || m.cle < moisReel()) return ""; const su = Number.isFinite(v), ecart = su && m.cle === moisReel() && c.soldeLe === auj() ? c.solde - v : 0, note = Math.abs(ecart) < 1 ? "" : ecart > 0 ? `${eur(c.solde)} à ta banque, moins ${eur(ecart)} qu’elle n’a pas encore retirés` : `${eur(c.solde)} à ta banque, plus ${eur(-ecart)} arrivés depuis`; // le solde vient d’être tapé, et un autre chiffre s’affiche : on dit pourquoi
  return `<button class="m-solde" data-k="m-solde" data-a="compte-corriger" data-v="${h(c.id)}"><span>${m.cle > moisReel() ? "Au départ sur ton compte" : `Aujourd’hui sur ton compte${su && c.soldeLe !== auj() && Math.abs(v - c.solde) >= 1 ? ", estimé" : ""}`}${note ? `<small>${note}</small>` : ""}</span><b class="${v < 0 ? "bl-moins" : ""}">${su ? eur(v) : "À noter"}</b>${ico("pencil", 16)}</button>`;
}
// Le mois en cours n'est pas encore préparé : ça passe avant le chiffre du mois d'avant, qu'on prendrait pour celui d'aujourd'hui.
const attendMois = () => { const k = suivant(); return `<div class="m-attend" data-k="attend"><div><b>${cap(moisNom(k))} attend ton solde</b><p>Je reprends tes lignes. Dis-moi ce que tu as sur ton compte, et je te donne ta fin de mois.</p></div>${bouton(`Préparer ${moisNom(k)}`, "nouveau-mois", { icone: "calendar-plus", cl: "soleil" })}</div>`; };
/** Ce que la page dit déjà en toutes lettres, Pépite ne le redit pas dessous. */
const dejaDit = (m, b, e) => (x) => { const id = x.id || ""; return id.startsWith("tenir-") || (id.startsWith("retard-") && (e.demande?.length > 0 || e.serre || enRetard(m) > 0)) || x.sujet === "rouge" || (x.sujet === "epargne" && b.aMettre > 0) || (["depasse", "vite"].includes(x.sujet) && !!carteAlertes(m)) || (x.action?.[0] === "fiche-aide" && x.action[1]?.v === "solutions" && ((e.serre && e.T.reste < 0) || (!x.action[1].pour && b.finApres + b.gelReste < 0))); };
function tableau(m) {
  const b = B(), p = parcours(), j = joursRestants(m.cle), e = etatMois(m, b), { fini, J, dessous, flot, T, serre, demande, sur, ciel, mots } = e, nom = moisNom(m.cle), retard = enRetard(m), jamais = fini && !finSure(m) ? somme(m.revenus.filter((r) => !estPassee(r) && !r.reporte), (r) => r.montant) : 0, trous = etapesDe(p).filter((e) => manquePour(e, m));
  const invite = m.cle === dernier() && fini; // pas avant le 1er : sans les soldes de ce jour-là, le mois suivant ne mène à rien
  const sans = b.finApres - retard;
  // Une paye dont le jour est passé, et que le dernier solde noté ne pouvait pas contenir : on demande d'abord si elle est là.
  const venus = !fini ? venuesDe(m) : [];
  const garde = reservePasNotee(m, fini), v = b.finApres - garde; // le chiffre affiché
  // Le reste du mois n'est pas tout à dépenser : le loyer du 3 arrive avant la paye. Les autres parcours le lisent dans la carte de l'épargne.
  // Une paye de toute fin de mois gonfle le chiffre alors qu'elle paiera le mois d'après : on le dit dès le premier jour, avec ce qu'il faut garder.
  const tardifs = p === "budget" && !fini && m.cle === moisReel() ? m.revenus.filter((r) => !estPassee(r) && r.montant > 0 && r.jour > +auj().slice(8) && r.jour >= +finDuMois(m.cle).slice(8) - 7) : [], grosse = b.finApres > 0 && somme(tardifs, (r) => r.montant) * 3 >= b.finApres ? tardifs.sort((x, y) => y.montant - x.montant)[0] : null, dedans = serre ? null : grosse; // serré, la phrase « Jusqu’au 30 » dit déjà la paye : il reste à dire ce qu’il faudra en garder
  const G2 = p === "budget" && !fini && b.finApres > 0 ? aGarder(m, { suite: E.mois[decaler(m.cle, 1)], tot: !!dedans || (!!grosse && T.reste >= 0) }) : null, court = G2 && !G2.flou && b.finApres < G2.total ? G2.total - b.finApres : 0;
  const suite = () => {
    if (fini && sur) return b.finApres < 0 || b.parCompte.some((c) => c.fin < 0) ? "Ce mois est terminé." : "Ce mois est terminé, bravo.";
    if (fini) return `C’est une estimation, d’après ce que tu as ${m.apres ? "rempli" : "noté"}${garde >= 100 ? `, avec les ${eur(garde)} prévus que tu n’as pas notés` : ""}. ${finVue(m) ? `Ton solde du ${jourDuLendemain(m)} donne le vrai chiffre : je l’ai déjà.` : `Pour le vrai chiffre, mets ton solde ${finDe(m)}.`}`;
    if (b.gelManque && b.finApres + b.gelReste >= 0) { return b.sansDepenser >= 100 ? `Pour garder tes ${eur(b.gelReste)} gelés, dépense au plus ${eur(b.sansDepenser)} d’ici la fin du mois.` : `Tes ${eur(b.gelReste)} gelés ne tiennent plus ce mois-ci.`; }
    if (j < 2 && b.resteBudgets && b.sansDepenser >= 0) return `Si tu ne dépenses plus rien aujourd’hui, il te restera ${eur(b.sansDepenser)}.`;
    if (b.finApres < 0) return b.sansDepenser < 0 ? `Même sans autre dépense, il manquerait ${eur(-b.sansDepenser)}.` : `Pour ne pas finir dans le rouge, dépense au plus ${eur(b.sansDepenser)} d’ici la fin du mois.`;
    return b.resteBudgets && j <= 7 && b.resteBudgets > (3 * b.budgets * j) / +finDuMois(m.cle).slice(8) ? `Encore ${eur(b.resteBudgets)} de dépenses prévues d’ici la fin du mois. As-tu tout noté ?` : b.resteBudgets ? `Tu peux encore dépenser ${eur(b.resteBudgets)} d’ici le ${+finDuMois(m.cle).slice(8)}${court || j <= PEU_DE_JOURS ? "" : `, soit ${parJourDit(parJour(b, m.cle))} par jour`} : c’est déjà retiré de ce chiffre.` : b.budgets ? "Tes budgets du mois sont utilisés" : "Aucune autre dépense prévue d’ici la fin du mois";
  };
  const noms = G2 && [...G2.L.slice(0, 2).map((c) => h(c.nom)), ...(G2.L.length > 2 ? [pluriel(G2.L.length - 2, "autre", "autres")] : [])], creux = dedans ? jourAJour(m, { b })?.bas : null, tient = creux && creux.v >= 0 && creux.j < dedans.jour;
  const aCote = G2 ? [["garder", `À garder pour ${moisNom(decaler(m.cle, 1))}`, G2.total, noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0]]] : [];
  // Le mois est fini : la paye arrivée ces jours-là fait l'essentiel du chiffre, et le mois d'après l'attend déjà. « Bravo », oui, mais pas « tout est à toi ».
  const finiPaye = p === "budget" && fini && v > 0 ? m.revenus.filter((r) => estPassee(r) && r.montant * 3 >= v && r.jour >= +finDuMois(m.cle).slice(8) - 7).sort((x, y) => y.montant - x.montant)[0] : null, neufs = finiPaye && decaler(m.cle, 1) === moisReel() && !E.mois[moisReel()]?.genere ? premieres(m, E.mois[moisReel()] || null) : [], pris = somme(neufs, (c) => c.montant);
  const bilanPaye = finiPaye ? reperes([["dont", "Dont ta paye de fin de mois", finiPaye.montant, `« ${h(finiPaye.nom)} », pour ${moisNom(decaler(m.cle, 1))}`], ...(pris >= 1000 ? [["garder", `Part début ${moisNom(decaler(m.cle, 1))}`, pris, `${h(neufs[0].nom)}${neufs.length > 1 ? ` et ${pluriel(neufs.length - 1, "autre", "autres")}` : ""}`]] : [])]) : "";
  const cases = serre ? "" : reperes([...(dedans ? [tient ? ["avant", "Le jour où tu auras le moins", creux.v, `${leJour(creux.j)}, avant « ${h(dedans.nom)} », ${eur(dedans.montant)}`] : ["avant", "Compté dedans", dedans.montant, `« ${h(dedans.nom)} », ${leJour(dedans.jour)}`]] : []), ...aCote]);
  const garder = `${cases}${G2 ? `${serre && !casesDe(T, venus) ? reperes(aCote) : ""}${court >= 100 ? `<em data-k="garder">Avec tes dépenses prévues, il manquerait ${eur(court)} pour début ${moisNom(decaler(m.cle, 1))}.</em>` : ""}${G2.flou ? `<div class="jamais" data-k="sans-jour"><em>« ${h(G2.flou.nom)} » arrive quel jour ? S’il est là avant, tu n’as rien à garder.</em><div class="puces"><button class="puce" data-a="etape" data-v="revenus">Noter le jour</button></div></div>` : ""}` : ""}${bilanPaye}`;
  // Une semaine sans rien noter : le « à dépenser » reste le même alors que l'argent, lui, a peut-être bougé.
  const vu = m.cle === moisReel() && m.genere && !fini ? dernierNote(m) : null, muet = vu && Date.parse(auj()) - Date.parse(vu) >= 7 * 864e5 ? vu : null, silence = muet ? `<em data-k="muet">Rien de noté depuis ${`${leJour(+muet.slice(8))}${muet.slice(0, 7) === m.cle ? "" : ` ${moisNom(muet.slice(0, 7))}`}`}. Si tu as dépensé depuis, ${m.comptes.length > 1 ? "mets tes soldes" : "mets ton solde"} à jour : ces chiffres en dépendent.</em>` : "";
  // Une seule histoire à la fois. Le point du jour d'abord : trente secondes, et il laisse sa place à l'année ou au mois qui vient de finir. Il porte déjà l'idée de Pépite.
  const point = m.cle === moisReel() ? cartePoint() : "", raconte = point || carteAnnee() || (m.cle === moisReel() || fini ? carteTonMois() : "");
  return `<div class="bande">${invite && moisReel() > m.cle ? attendMois() : ""}${tete(m)}
  <div class="carte-reste ${ciel} ${v < 0 ? "neg" : ""}">${meteoDessin(ciel, 118)}<small class="ciel-mot">${mots}</small><span>Fin ${nom}, il t${finDite(v, fini, sur)}</span><b class="tres-gros" data-n="${Math.abs(v)}" data-de="0"></b>
  ${b.aSortir + b.gelReste >= 100 ? `<em>${eur(b.aSortir + b.gelReste)} ${p === "budget" ? "mis à part" : p === "patrimoine" ? "de DCA" : "d’épargne"}, déjà retirés de ce chiffre</em>` : ""}
  ${(m.comptes.length > 1 ? dessous : []).map((c) => flot[c.id] ? attendVirement(m, c.id, flot[c.id]) : aRevoir(c, J) ? `<em>« ${h(compteNom(c.id, m))} » : ${eur(c.solde)} notés ${quandNote(c)}. Depuis, tu as noté plus de sorties que ça : mets ce solde à jour.</em>` : `<em>« ${h(compteNom(c.id, m))} » est à découvert de ${eur(-J[c.id])} aujourd’hui.</em>`).join("")}${demande.length ? devait(demande) : serre ? `${tenir(T, venus, j <= 10 ? G2?.total : 0, aCote)}${T.attendus.length ? arrivee(m) : ""}` : `<em>${suite()}</em>`}${silence}${garder}${retard && !fini && !serre && !demande.length ? attendu(m, retard, sans) : ""}${jamais ? jamaisArrive(jamais, m) : ""}${serre && T.reste < 0 && b.finApres + b.gelReste >= 0 ? `<button class="puce m-solutions" data-a="fiche-aide" data-v="solutions">${ico("life-buoy", 16)} Voir les solutions</button>` : ""}</div>
  ${monSolde(m, J)}${composition(m, b, fini)}${ligneEcart(m, b)}</div>
  ${cols(`${raconte}${retourBandeau(m)}${suiteBandeau(m)}${invite && moisReel() <= m.cle ? inviter() : ""}
  ${trous.map((e) => `<button class="bandeau rouge" data-k="t-${e}" data-a="etape" data-v="${e}">${ico("circle-alert", 22)}<span><b>${manquePour(e, m)}</b><small>${/confirmer$/.test(manquePour(e, m)) ? "Déjà sur ton compte, ou pas encore ? Touche pour répondre." : "Compté 0 € en attendant. Touche pour compléter."}</small></span>${ico("chevron-right", 20)}</button>`).join("")}
  <div class="gestes">${[["op-neuve", "plus", "Noter une dépense"], ...(m.genere && m.cle === moisReel() ? [["rentre-neuf", "banknote", "J’ai reçu de l’argent"]] : []), ...(!fini ? [["soldes", "refresh-cw", m.comptes.length > 1 ? "Mettre à jour mes soldes" : "Mettre à jour mon solde"]] : moisFini(m) && !sur ? [finVue(m) ? ["soldes", "refresh-cw", `Reprendre ${m.comptes.length > 1 ? "mes soldes" : "mon solde"} du ${jourDuLendemain(m)}`, "lendemain"] : ["soldes", "refresh-cw", `Mettre ${m.comptes.length > 1 ? "mes soldes" : "mon solde"} ${finDe(m)}`]] : []), ...(importPermis() && m.cle <= moisReel() ? [["importer", "file-up", "Importer mes relevés", "releve"]] : [])].map(([a, i, x, v], k) => `<button class="${k ? "" : "fort"}" data-a="${a}"${v ? ` data-v="${v}"` : ""}>${ico(i, 24)}<span>${x}</span></button>`).join("")}</div>
  ${m.cle === moisReel() ? carteHaut(!serre && b.finApres >= 0) : invite ? carteHaut(false) : ""}${b.finApres + b.gelReste < 0 && !fini ? coince(m, b) : m.genere && !fini ? dejaPartie(m) : ""}${m.cle === moisReel() ? carteCinq() || (serre || b.finApres < 0 ? "" : carteLundi()) : ""}
  ${p === "budget" && m.genere && m.cle === moisReel() && !G2?.L.some((c) => c.tous) ? carteGros(m, b) : ""}${modifs(p)}
  ${resteDca()}${m.comptes.length > 1 ? parCompte(m, b) : ""}${carteAPart()}
  ${corrigeCarte(m)}
  <div class="titre-bloc"><h2>Mes dépenses</h2><span>${depenseDe(m) || budgetsDe(m) ? depenseDit(m, fini) : ""}</span></div>${carteAlertes(m)}${cartePayee(m)}${carteRanger(m)}${carteArbre(m)}${importPermis() ? carteManques(m) : ""}
  <div class="carte liste">${postes(m)}<div class="ajouts"><button class="ajout" data-a="ligne-neuve" data-l="depenses">${ico("plus", 18)} Ajouter une catégorie</button><button class="ajout" data-a="categories">${ico("layers", 18)} Gérer</button></div></div>${lienChiffres()}
  ${p === "budget" ? "" : epargne(m, b, fini)}
  ${p === "patrimoine" ? dcaVus(m) + planResume(m, b) : ""}`, `${point ? "" : cartePepite("mois", dejaDit(m, b, e))}
  ${carteVite("mois", { rouge: b.finApres < 0 })}${aLaMain(m)}
  ${m.cle === moisReel() ? carteApprendre() || porteRecompenses({ mois: true }) : ""}
  ${fini ? "" : (demande.length ? "" : carteJours(m, b)) + avenir(m)}
  ${(m.cle === moisReel() && installe() && carteRevoir()) || carteAbos()}
  ${!enDemo() && copieAProposer(E) ? `<div class="carte constat copie">${ico("shield-check", 24)}<div><b>Garde une copie de tes chiffres</b><p>Ils sont seulement sur cet appareil. Avec une copie, tu retrouves tout si tu en changes.</p>${bouton("Faire une copie", "copie-voir", { cl: "creux", large: false, icone: "download" })}</div><button class="rond sobre" data-a="copie-non" aria-label="Plus tard">${ico("x", 18)}</button></div>` : ""}
  `)}`;
}

// Dans le rouge : d'abord qui prévenir, puis des pistes tirées de ses propres chiffres. Jamais de reproche, et jamais rogner sur ce qui nourrit ou soigne.
const VITAL = /course|aliment|nourrit|manger|supermarche|epicerie|cantine|bebe|sante|pharmac|medec|medic|hygiene/, nu = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Un mois rempli avec une version qui ne regardait pas les dates : des charges déjà parties étaient retirées une deuxième fois. On dit ce qui a changé, une fois.
function corrigeCarte(m) {
  const L = m.charges.filter((c) => m.corrige?.includes(c.id) && estPassee(c)); if (!L.length || m.cle !== moisReel()) return ""; const n = L.length > 1;
  return `<div class="carte constat" data-k="corrige">${ico("calendar-days", 22)}<div><b>${n ? `${L.length} charges comptées` : `« ${h(L[0].nom)} » compté`} comme déjà payé${n ? "es" : ""}</b><p>${eur(somme(L, (c) => c.montant))}. On est le ${new Date().getDate()} : ${n ? "elles étaient retirées" : "c’était retiré"} une deuxième fois. Ton chiffre est corrigé.</p><div class="duo">${bouton("C’est ça", "corrige-ok", { icone: "check" })}${bouton("Pas encore payé", "corrige-non", { cl: "creux" })}</div></div></div>`;
}
// La date range presque toutes les charges (calculs/budget.js, dater). Restent celles du jour même, ou sans date : elles sont peut-être déjà parties, et retirées une deuxième fois. On demande, une par une.
const compteDe = (m, x) => m.comptes.find((c) => c.id === x.compte) || m.comptes[0];
const aDemander = (m) => (m.cle !== moisReel() ? [] : m.charges.filter((c) => { const s = compteDe(m, c), k = s?.soldeLe?.slice(0, 7) === m.cle ? +s.soldeLe.slice(8) : s?.soldeLe ? 0 : new Date().getDate(); return !estPassee(c) && !c.reporte && !c.main && !c.pasDedans && c.montant > 0 && Number.isFinite(s?.solde) && (c.jour ? [c.jour, jourReel(m.cle, c.jour)].includes(k) : k > 5); }).sort((x, y) => y.montant - x.montant).slice(0, 3));
// Le solde a été recopié le jour même où une charge part : le site ne peut pas savoir si elle y est déjà. Une question, une seule charge à la fois.
function dejaPartie(m) {
  const c = aDemander(m).find((x) => x.jour); if (!c) return ""; const lundi = jourReel(m.cle, c.jour) !== jourIci(m.cle, c.jour);
  return `<div class="carte constat" data-k="vj-${h(c.id)}">${ico("calendar-days", 22)}<div><b>« ${h(c.nom)} », ${eur(c.montant)} : déjà parti de ton compte ?</b><p>${lundi ? `Le ${c.jour} tombait un week-end : la banque le passe le lundi.` : `Ça part ${leJour(c.jour)}, le jour de ton solde.`} Tes ${eur(compteDe(m, c).solde)} le comptent déjà ?</p><div class="duo">${bouton("Oui, déjà parti", "charge-partie", { icone: "check", d: { v: c.id } })}${bouton("Pas encore", "charge-reste", { cl: "creux", d: { v: c.id } })}</div></div></div>`;
}
// En fin de mois, un gros reste prévu est souvent un poste déjà payé ailleurs, ou jamais baissé.
const tropPrevu = (m) => { const J = joursRestants(m.cle), N = +finDuMois(m.cle).slice(8); return m.cle !== moisReel() || J > 12 ? [] : m.depenses.map((d) => ({ d, r: (d.budget || 0) - depense(d) })).filter(({ d, r }) => r >= 5000 && r > (2 * d.budget * J) / N).sort((x, y) => y.r - x.r).slice(0, 2); };
function coince(m, b) {
  const reste = (d) => (d.budget || 0) - depense(d), gros = m.depenses.filter((d) => !VITAL.test(nu(d.nom))).sort((x, y) => reste(y) - reste(x))[0], C = m.charges.filter((c) => !estPassee(c) && c.montant), l = ["revenus", "charges", "depenses"].find((k) => m[k].some((x) => surprise(k, x, m))), drole = l && m[l].find((x) => surprise(l, x, m));
  const piste = (i, titre, sous, a, d) => `<button class="piste" data-a="${a}"${Object.entries(d).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}>${ico(i, 20)}<span><b>${titre}</b>${sous ? `<small>${sous}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`;
  const V = aDemander(m), T = tropPrevu(m), J = joursRestants(m.cle), Q = quiManque(m, { options: optionsDe(m) }), alleger = gros && gros !== drole && !T.some((x) => x.d === gros) && reste(gros) > 0 ? piste(gros.icone || "tag", `Alléger « ${h(gros.nom)} »`, `encore ${eur(reste(gros))} prévus`, "ligne-ouvrir", { l: "depenses", v: gros.id }) : "";
  // Tes charges passent toutes : rien à demander à personne, ce qui manque vient des dépenses encore prévues.
  const passe = !Q && b.sansDepenser >= 0, prevenir = piste("phone", "Qui prévenir, et dans quel ordre", "avant la date, il y a souvent plus de solutions", "fiche-aide", { v: "solutions" });
  return `<div class="carte coince" data-k="coince"><b>Que faire ?</b>${passe ? `<p class="doux" data-k="coince-passe">Tes charges passent toutes. Ce qui manque vient de tes dépenses encore prévues.</p>` : ""}
  ${V.map((c) => `<div class="verif" data-k="vf-${c.id}"><p><b>${h(c.nom)}, ${eur(c.montant)}</b><span>Déjà retiré de tes ${eur(compteDe(m, c).solde)} ?</span></p><div class="duo">${bouton("Oui, déjà parti", "charge-partie", { icone: "check", d: { v: c.id } })}${bouton("Pas encore", "charge-reste", { cl: "creux", d: { v: c.id } })}</div></div>`).join("")}
  ${T.map(({ d, r }) => piste("calendar-days", `${h(d.nom)} : encore ${eur(r)} ${J > 1 ? `en ${J} jours` : "aujourd’hui"} ?`, "si c’est déjà fait, baisse ce qui reste", "ligne-ouvrir", { l: "depenses", v: d.id })).join("")}
  ${drole ? piste("search", `Vérifier « ${h(drole.nom)} »`, `${eur(l === "depenses" ? prevuVu(drole) : drole.montant)}, c’est bien ça ?`, "ligne-ouvrir", { l, v: drole.id }) : ""}
  ${passe ? alleger || piste("shopping-cart", "Revoir mes dépenses prévues", "", "etape", { v: "depenses" }) : prevenir}
  <details class="det" data-k="coince-plus"><summary><span>D’autres pistes, et le calcul</span></summary>
  ${C.length > V.length ? piste("receipt", "Voir mes charges à venir", `${pluriel(C.length, "charge")}, ${eur(somme(C, (c) => c.montant))}. L’une peut attendre ?`, "etape", { v: "charges" }) : ""}
  ${piste("banknote", "Ajouter un revenu oublié", "", "ligne-neuve", { l: "revenus" })}
  ${m.comptes.length === 1 ? piste("wallet", "Tu paies aussi depuis un autre compte ?", "ajoute-le, sinon je ne vois pas son argent", "etape", { v: "comptes" }) : ""}
  ${passe ? prevenir : alleger}
  ${monCalcul()}</details></div>`;
}
// Le reste du mois, posé comme une addition avec les montants de la personne.
function monCalcul() {
  const m = M(); if (!m?.genere) return ""; const b = B(), fini = m.cle < moisReel(), depuis = [...new Set(m.comptes.map((c) => c.soldeLe))], faites = b.depensesAVenir - b.resteBudgets, L = [[m.comptes.length > 1 ? "Sur tes comptes" : "Sur ton compte", b.soldes, depuis.length === 1 && depuis[0] ? `solde du ${dateCourte(depuis[0])}` : ""], ["À recevoir ce mois-ci", b.aRecevoir, ""], ["Charges pas encore dans ce solde", -b.chargesAVenir, ""], ...(fini ? [["Dépenses notées depuis", -b.depensesAVenir, ""]] : faites >= 1 && b.resteBudgets ? [["Dépenses notées depuis ce solde", -faites, ""], ["Dépenses encore prévues", -b.resteBudgets, ""]] : [[faites >= 1 ? "Dépenses notées depuis ce solde" : "Dépenses encore prévues", -b.depensesAVenir, ""]]), [parcours() === "budget" ? "Mis à part" : "Mis de côté ou gelé", -(b.aSortir + b.gelReste), ""]];
  return `<div class="liste mon-calcul">${L.filter((x, i) => !i || x[1]).map(([nom, v, sous], i) => `<div class="ligne-info"><span>${nom}${sous ? `<small>${sous}</small>` : ""}</span><b>${eur(v, { signe: !!i })}</b></div>`).join("")}<div class="ligne-info total-l"><span>Fin ${moisNom(m.cle)}</span><b>${eur(b.finApres)}</b></div></div>`;
}
// Qui prévenir quand l'argent va manquer. Tout vient des fiches de l'aide (loyer-impaye, credit-pour-decouvert, surendettement), avec leurs sources.
function solutionsFeuille(v) {
  const C = M().charges.filter((c) => !estPassee(c) && c.montant), loyer = (c) => /\bloyer/.test(nu(c.nom)), Q = quiManque(M(), { options: optionsDe(M()) }), passe = !v && !Q && M().cle === moisReel() && B().sansDepenser >= 0, x = C.find((c) => c.id === v) || Q?.c || C.find(loyer) || [...C].sort((a, b) => b.montant - a.montant)[0], bientot = Q?.revenu && Q.revenu.jour - Q.jour <= 10, credit = x && /credit|pret|emprunt|mensualite/.test(nu(x.nom)), avant = x?.jour === new Date().getDate() ? " aujourd’hui" : x?.jour > new Date().getDate() ? ` avant ${leJour(x.jour)}` : " sans attendre";
  const lien = (t, id) => `<button class="lien" data-a="fiche-aide" data-v="${id}">${t}</button>`, pas = (n, titre, t, plus = "") => `<div class="carte" data-k="s${n}"><b>${n}. ${titre}</b><p class="doux">${t}</p>${plus}</div>`;
  const MIS = parcours() === "budget" ? 0 : [decaler(M().cle, -1), M().cle].reduce((t, k) => { const y = E.mois[k]; return y ? t + somme(y.versements || [], (z) => z.montant) - somme(y.revenus.filter(estRepris), (z) => z.montant || 0) : t; }, 0);
  const LIV = parcours() === "patrimoine" ? E.actifs.filter((a) => ["livret-a", "ldds", "lep", "livret-jeune", "livret-bancaire"].includes(a.classe) && a.valeur >= 1000).sort((a, b) => b.valeur - a.valeur) : [], dabord = LIV.length || MIS >= 1000;
  const epargne = LIV.length ? `<p class="doux">Tu as ${eur(somme(LIV, (a) => a.valeur))} sur ${LIV.length > 1 ? "tes livrets" : `« ${h(LIV[0].nom || "ton livret")} »`}. Reprends ce qui manque : c’est le plus simple, et c’est fait pour ça.</p>${LIV.slice(0, 3).map((a) => bouton(`Ouvrir ${h(a.nom || "mon livret")}`, "sol-livret", { icone: "piggy-bank", d: { v: a.id } })).join("")}` : `<p class="doux">Tu as mis ${eur(MIS)} de côté depuis ${moisNom(decaler(M().cle, -1))}. Reprends ce qui manque : c’est le plus simple, et c’est fait pour ça.</p>${bouton("J’ai repris de mon livret", "repris-neuf", { icone: "piggy-bank" })}`;
  // Souvent, il suffit que la paye arrive : on le demande avant tout le reste.
  const RR = M().revenus.filter((r) => !estPassee(r) && r.montant > 0).sort((a, b) => (a.jour || 99) - (b.jour || 99)), R = RR[0], RV = RR.filter((r) => r.jour && r.jour <= new Date().getDate()), paye = R ? `<div class="carte d-abord" data-k="sp"><b>${RV.length > 1 ? `${RV.map((r) => `« ${h(r.nom)} »`).join(" et ")} : c’est arrivé ?` : `« ${h(R.nom)} » est arrivé ?`}</b><p class="doux">${RV.length > 1 ? `${eur(somme(RV, (r) => r.montant))} en tout, et la date est passée` : `${eur(R.montant)}${R.jour ? `, attendu ${leJour(R.jour)}` : " attendus"}`}. Regarde ton compte. Si c’est là, mets ton solde à jour, et je recalcule tout.</p>${bouton("Oui, c’est arrivé", "sol-arrive", { icone: "check" })}</div>` : "";
  const retard = R?.jour && R.jour <= new Date().getDate(), creancier = (n) => (x && loyer(x) ? pas(n, "Ton propriétaire ou ton agence", `Écris-lui${avant} : dis combien tu peux payer tout de suite, et propose le reste en plusieurs fois. Ta Caf ou ta MSA peut aussi t’aider.`, lien("Tout savoir sur le loyer en retard", "loyer-impaye")) : pas(n, x ? `Appelle pour « ${h(x.nom)} »` : "Ceux que tu dois payer", `Contacte-les${avant} : demande un report, ou de payer en plusieurs fois.`, credit ? lien("Je n’arrive plus à rembourser", "surendettement") : ""));
  const banque = (n) => pas(n, "Ta banque", bientot ? `Il manque ${eur(Q.manque)} jusqu’à « ${h(Q.revenu.nom)} », ${leJour(Q.revenu.jour)}. Demande si elle accepte un petit découvert quelques jours, et ce qu’il coûte.` : "Elle peut étaler un découvert ou décaler un prélèvement. Demande-le avant la date.", lien("Et prendre un crédit ?", "credit-pour-decouvert"));
  const loin = `${pas(3, "Un Point conseil budget", "C’est gratuit et confidentiel. Quelqu’un regarde tes comptes avec toi, sans te juger, et fait les démarches avec toi.", lien("Je suis à découvert tous les mois", "decouvert-tous-les-mois"))}
  ${pas(4, "Le 34 14", "Si tu ne peux vraiment plus payer tes crédits ou tes dettes. La Banque de France étudie ton dossier gratuitement.", `<a class="btn creux large" href="tel:3414">${ico("phone", 20)}<span>Appeler le 34 14</span></a>`)}`, plie = (t, corps, k) => `<details class="det" data-k="${k}"><summary><span>${t}</span></summary>${corps}</details>`;
  const mot = `<p class="doux">${dabord ? "Si ça ne suffit pas, parles-en tôt" : "Plus tu en parles tôt, plus il y a de solutions"}. Un appel ou un mail suffit pour commencer.</p>`, etapes = `${mot}${bientot ? banque(1) + creancier(2) : creancier(1) + banque(2)}${plie("Si ça arrive souvent, ou si c’est plus grave", loin, "s-loin")}`;
  const depense = `<div class="carte d-abord" data-k="sd"><b>Tes charges passent toutes</b><p class="doux">Rien à demander à personne. Pour ne pas finir dans le rouge, dépense au plus ${eur(Math.max(0, B().sansDepenser))} d’ici la fin du mois.</p>${bouton("Revoir mes dépenses prévues", "sol-depenses", { icone: "pencil" })}</div>`, epargner = dabord ? `<div class="carte d-abord" data-k="s0"><b>D’abord, ton épargne</b>${epargne}</div>` : "";
  return feuille(passe ? "Que faire ?" : "Qui prévenir, et dans quel ordre", `${paye}${passe ? depense + epargner + plie("Et si ça ne suffit pas", etapes, "s-suite") : retard ? plie("Non, pas encore", epargner + etapes, "s-attend") : epargner + etapes}
  <button class="lien" data-a="fiche-aide" data-v="dans-le-rouge">D’où vient ce chiffre ?</button>`);
}

const enveloppe = (d, passe, pasNote) => {
  const x = depenseVue(d), p = prevuVu(d), r = p - x, D = compteDepuis(d), part = p ? (x / p) * 100 : x > 0 ? 100 : 0; // ce qui était déjà parti avant de remplir ses budgets se voit aussi
  return `<button class="env ${r < 0 && !(D && x <= D.mois) ? "trop" : ""}" data-k="${d.id}" data-a="env" data-v="${d.id}">${pastille(d.icone || "tag", r < 0 ? 8 : 2, 40)}<span class="env-c"><span><b>${h(d.nom)}</b><em>${r < 0 ? (D && x <= D.mois && !passe ? "plus vite que prévu" : p ? `${eur(-r)} de trop` : `${eur(-r)}, pas prévu`) : passe ? (r ? `${eur(r)} pas ${pasNote ? "notés" : "dépensés"}` : "") : `reste ${eur(r)}`}</em></span>${barre(part, { cl: couleurPoste(d), nom: `${Math.round(part)} % utilisé` })}${p || x ? `<small>${x < 0 ? `${eur(-x)} remboursés` : `${eur(x)} dépensé${x >= 200 ? "s" : ""}`}${p ? `${D ? ` depuis le ${D.jour},` : ""} sur ${eur(p)}${D ? ` des ${eur(D.mois)} du mois` : ""}` : ""}</small>` : ""}</span></button>`;
};

// Un poste à 0 € où rien n'est noté n'apprend rien : il attend sous les autres, replié.
const postes = (m) => {
  const dort = (d) => !d.budget && !(d.ops || []).length, Z = m.depenses.filter(dort), L = Z.length > 1 && Z.length < m.depenses.length ? m.depenses.filter((d) => !dort(d)) : m.depenses;
  return (L.map((d) => enveloppe(d, m.cle < moisReel(), reservePasNotee(m, m.cle < moisReel()) > 0)).join("") || `<p class="vide-texte">Aucune catégorie de dépense.</p>`) + (L.length < m.depenses.length ? `<details class="det dort" data-k="dort"><summary><span>${Z.length} catégories à 0 €</span></summary>${Z.map((d) => enveloppe(d)).join("")}</details>` : "");
};

// Ce qui est mis de côté dans le mois. Les versements cochés dans la répartition se gèrent là-bas.
const epargne = (m, b, fini) => gelRappel(m, b, fini) + carteEpargne(m, b, fini);
// Ce qui était gelé le mois d'avant est encore sur le compte : on le garde d'un geste, ou on dit non.
function gelRappel(m, b, fini) {
  const g = !fini && !b.gel && gelDAvant(E.mois, m); if (!g || b.finApres < 100) return ""; const tient = b.finApres >= g.montant;
  return `<div class="carte constat" data-k="gel-avant">${ico("lock", 22)}<div><b>Tu gardes tes ${eur(g.montant)} de côté ?</b><p>Tu les avais gelés en ${moisNom(g.cle)}. ${tient ? "Si tu ne les as pas placés, ils sont encore sur ton compte." : `Il te restera ${eur(b.finApres)} fin ${moisNom(m.cle)} : choisis ce que tu peux garder.`}</p><div class="duo">${tient ? bouton("Oui, je les garde", "gel-garder", { icone: "lock", d: { v: g.montant } }) : bouton("Choisir", "gel-ouvrir", { icone: "lock" })}${bouton("Non", "gel-non", { cl: "creux" })}</div></div></div>`;
}
// Ce que les comptes peuvent donner tout de suite, et ce qui attend la paye (calculs/epargne.js, les mêmes chiffres que Pépite).
function quandMettre(b) {
  if (!b.attend) return ""; const paye = b.paye ? `« ${h(b.paye.nom)} »${b.paye.jour ? `, ${leJour(b.paye.jour)}` : ""}` : "ta paye";
  return `<p class="aide quand">${ico("calendar-days", 16)} ${b.maintenant ? `Maintenant : <b>${eur(b.maintenant)}</b>. Après ${paye} : encore ${eur(b.attend)}.` : `Attends ${paye} : avant, ton compte serait trop juste.`}</p>`;
}
// Le montant de son choix, avant de geler ou de répartir : écrit ici, il passe devant celui que je calcule. Vide, on revient au calcul.
const libre = (b) => { const on = b.voulu !== undefined; return `<label class="ep-libre" data-k="ep-libre"><span>${on ? "Mon montant" : "Un autre montant"}</span>${montant("ep-voulu", on ? b.voulu : null, { ph: String(Math.round((b.dejaPlace && b.aMettre ? b.dejaPlace + b.aMettre : b.epargne) / 100)), nom: "Le montant d’épargne de mon choix" })}</label>`; };
// Trois pas, toujours les mêmes : je choisis, je gèle, je répartis (ou je vire). n : celui où elle en est.
const pasEp = (n) => `<ol class="ep-pas">${["Je choisis", "Je gèle", parcours() === "patrimoine" ? "Je répartis" : "Je vire"].map((t, i) => `<li data-e="${i + 1 < n ? "fait" : i + 1 === n ? "ici" : ""}"${i + 1 === n ? ' aria-current="step"' : ""}><i>${i + 1 < n ? ico("check", 14) : i + 1}</i>${t}</li>`).join("")}</ol>`;
// Ce qui est vraiment parti, et ce qui reste, sur la même barre que le total. Rien de parti, rien à montrer.
const partEp = (b, total) => { const pat = parcours() === "patrimoine", f = pat ? "Déjà versé" : "Déjà viré", r = !b.gel ? "Encore possible" : pat ? "Reste à verser" : "Reste à virer"; return b.dejaPlace >= 100 && total > b.dejaPlace ? `<div class="ep-part" data-k="ep-part">${barre((b.dejaPlace / total) * 100, { cl: "vert" })}<p><span>${f} <b>${eur(b.dejaPlace)}</b></span><span>${r} <b>${eur(total - b.dejaPlace)}</b></span></p></div>` : ""; };
// Ce que le montant choisi laisse à la fin du mois, comparé au matelas : une seule phrase.
function laisseEp(b) {
  const fin = b.finApres - b.aMettre, M_ = b.matelas || 0, mot = (ton, i, t) => `<p class="ep-mot ${ton}" data-k="ep-fin">${ico(i, 18)}<span>${t}</span></p>`;
  return fin < 0 ? mot("non", "triangle-alert", `Il te manquerait <b>${eur(-fin)}</b> à la fin du mois.`) : fin < M_ ? mot("non", "triangle-alert", `Tu grignotes <b>${eur(M_ - fin)}</b> de ton matelas : il te restera ${eur(fin)} à la fin du mois.`) : !M_ ? mot("oui", "info", `Il te restera <b>${eur(fin)}</b> à la fin du mois.`) : mot("oui", "shield-check", `Ton matelas de ${eur(M_)} est gardé${fin - M_ >= 100 ? `, et il te restera ${eur(fin - M_)} en plus` : ""}.`);
}
// Ce qui a été mis de côté en tout, dès le deuxième mois : le chiffre qu'on a envie de voir grandir, sans commentaire. Ce qui a été repris est retiré. « Mes chiffres » le détaille quand deux mois en ont.
function cumul(m) {
  if (parcours() !== "epargne" || m.cle !== moisReel()) return ""; const Lus = moisLus(E, auj()), C = misParMois(Lus, auj()), L = C ? C.L : Lus.filter((x) => x.cote).map((x) => ({ cle: x.cle, v: x.cote })), T = somme(L, (x) => x.v), d = L[0]?.cle; if (!(T > 0) || d >= m.cle) return "";
  const dit = `<span>De côté depuis ${moisNom(d, { annee: d.slice(0, 4) !== m.cle.slice(0, 4) })}</span><b>${eur(T)}</b>`; return C ? `<button class="ligne-info ep-cumul" data-k="ep-cumul" data-a="aller" data-v="mes-chiffres">${dit}${ico("chevron-right", 18)}</button>` : `<p class="ligne-info ep-cumul" data-k="ep-cumul">${dit}</p>`;
}
// Son DCA déjà écrit, ou celui du mois d'avant : un toucher le prend, et ses lignes restent telles quelles.
const prevu = (m, b, n, L) => { if (parcours() !== "patrimoine") return ""; const ici = m.plan?.lignes.length, Q = ici ? m.plan : planRepris(E.mois, m.cle), T = Q ? somme([...Q.lignes, ...L], (x) => x.montant || 0) : 0; return T !== n && T >= 100 && T > b.dejaPlace && T <= b.finApres + b.dejaPlace ? `<button class="lien" data-a="ep-conseil" data-v="${T}">${ici ? "Prendre mon DCA prévu" : "Comme mon dernier DCA"}, ${eur(T)}</button>` : ""; };
function carteEpargne(m, b, fini) {
  const p = parcours(), v = b.epargne, choix = b.voulu !== undefined, ici = sansApres(m), reprises = ici.revenus.filter(estRepris), reprendre = p === "epargne" && !fini && (b.finApres < b.matelas || Object.values(E.mois).some((x) => x.versements?.length || x.revenus.some(estRepris))) ? `<button class="lien" data-a="repris-neuf">J’ai repris de mon livret</button>` : "", duPlan = new Set((m.plan?.lignes || []).map((l) => l.id)), L = ici.versements.filter((x) => !duPlan.has(x.id));
  const dOu = (x) => { const v = mouvementDe(E, m.cle, "revenus", x.id); return !v ? "repris de ton épargne" : v.seul ? `vente de « ${h(v.a.nom)} »,` : `repris de « ${h(v.a.nom)} »,`; };
  const nomme = (x) => `${x.sorte ? `<b class="mis-sorte">${h(x.sorte)}</b> · ` : ""}${x.nom ? `${h(x.nom)}, ` : ""}`, rendu = somme(reprises, (x) => x.montant || 0), replie = L.length + reprises.length > 3, liste = L.length || reprises.length ? `${replie ? `<details class="mis-replie" data-k="mis"><summary><span>${L.length ? `<b>${eur(somme(L, (x) => x.montant))}</b> mis de côté` : `<b>${eur(rendu)}</b> repris`}<small>${L.length ? `en ${L.length} fois` : ""}${L.length && reprises.length ? ` · ${eur(rendu)} repris` : ""}</small></span>${ico("chevron-down", 18)}</summary>` : ""}<div class="liste mis">${reprises.map((x) => `<div class="ligne-info" data-k="${x.id}"><button class="l-op" data-a="repris-ouvrir" data-v="${x.id}"><b>${eur(x.montant || 0)}</b><small>${dOu(x)}${x.jour ? ` ${leJour(x.jour)}` : ""}</small></button>${sansLivret(E, m.cle, "revenus", x) ? `<button class="lien" data-a="mis-livret" data-l="revenus" data-v="${x.id}">De quel livret ?</button>` : ""}<button class="rond sobre" data-a="repris-suppr" data-v="${x.id}" aria-label="Supprimer ${eur(x.montant || 0)}, ${dOu(x)}">${ico("x", 18)}</button></div>`).join("")}${L.map((x) => `<div class="ligne-info" data-k="${x.id}"><button class="l-op" data-a="mis-ouvrir" data-v="${x.id}"><b>${eur(x.montant)}</b><small>${nomme(x)}${x.nom ? "" : "mis de côté"}${x.date ? `${x.nom ? "" : " "}le ${dateCourte(x.date)}` : ""}</small></button>${sansLivret(E, m.cle, "versements", x) ? `<button class="lien" data-a="mis-livret" data-l="versements" data-v="${x.id}">Sur quel livret ?</button>` : ""}<button class="rond sobre" data-a="mis-suppr" data-v="${x.id}" aria-label="Supprimer ${eur(x.montant)} mis de côté">${ico("x", 18)}</button></div>`).join("")}</div>${replie ? "</details>" : ""}` : "";
  const trop = !fini && motDuTrop(b), alerte = trop ? `<p class="aide alerte">${ico("triangle-alert", 16)} ${trop}</p>` : "";
  const suite = trop && p === "epargne" ? bouton("J’ai repris de mon livret", "repris-neuf", { cl: "soleil" }) : p === "patrimoine" ? (m.plan?.valide ? "" : bouton("Répartir mon DCA", "vers-plan", { icone: "arrow-right", cl: "soleil" })) : bouton("J’ai mis de côté", "mis-neuf", { icone: "check", cl: "soleil" }), de = deMois(m.cle), dca = b.gelDca || p === "patrimoine";
  // Un mois terminé : ce qui a été mis de côté, et rien à conseiller. L'argent qui reste sert au mois d'après.
  if (fini && !b.gelReste) return b.dejaPlace || reprises.length ? `<div class="carte epargne"><small>Mis de côté ce mois-là</small><b class="gros" data-n="${b.dejaPlace}" data-de="0"></b>${liste}</div>` : "";
  // Gelé : le total, ce qui est parti, ce qui reste, et un seul geste à faire.
  if (b.gel) return `<div class="carte epargne gelee">${fini ? "" : pasEp(b.gelReste && !(dca && m.plan?.valide) ? 3 : 4)}<small>${ico("lock", 16)} ${dca ? "Mon DCA" : "Mon épargne"} ${de}, ${dca ? "gelé" : "gelée"}</small><b class="gros" data-n="${b.gel}" data-de="0"></b>${partEp(b, b.gel)}
  ${b.gelReste ? `<p class="gel-fin">Fin de mois : <b>${eur(b.finApres)}</b></p>` : `<p class="note-ok">${ico("circle-check", 18)} Tout est ${p === "patrimoine" ? "versé" : "viré"}, c’est fait. Fin de mois : ${eur(b.finApres)}</p>`}
  ${b.gelManque ? `<div class="gel-non"><p>Il te manquerait ${eur(b.gelManque)} pour garder ces ${eur(b.gelReste)}.</p>${fini || b.gelDca || !b.gelPossible ? "" : `${bouton(`Réduire à ${eur(b.gelPossible)}`, "gel-reduire", { d: { v: b.gelPossible - b.dejaPlace } })}${b.matelas ? `<p class="aide">${b.sansMatelas ? `Attention : même réduit, tu n’auras plus ton matelas de ${eur(b.matelas)}.` : `Réduit, il te restera ton matelas de ${eur(b.matelas)}.`}</p>` : ""}`}</div>` : b.matelas && b.finApres < b.matelas ? `<p class="aide">${ico("info", 16)} Ton matelas de ${eur(b.matelas)} est entamé : il en reste ${eur(b.finApres)}.</p>${!fini && b.gelPossible && !b.gelDca && !b.sansMatelas ? `<button class="lien" data-a="gel-reduire" data-v="${b.gelPossible - b.dejaPlace}">Réduire à ${eur(b.gelPossible)} pour le retrouver</button>` : ""}` : ""}
  ${b.gelManque || fini || !b.gelReste ? "" : p === "epargne" && !trop ? bouton("C’est viré", "mis-neuf", { icone: "check", cl: "soleil" }) : suite}${fini || !b.gelReste ? "" : `${tardEp(b)}<button class="lien" data-a="degeler">${ico("lock-open", 16)} Dégeler pour changer le montant</button>`}
  ${liste}${p === "epargne" && !trop && !fini && !b.gelManque ? commeAvant(m, b) : ""}${!fini && reprendre ? `<div class="gel-liens">${reprendre}</div>` : ""}</div>`;
  // Rien ou presque ne rentre : ce qui reste sert aux mois suivants. On ne pousse pas à le placer.
  if (b.creux && b.finApres >= 100 && !choix) { const n = b.garde ? Math.floor(Math.max(0, b.finApres - b.matelas) / b.garde) : 0; return `<div class="carte epargne"><small>${ico("shield", 16)} Ta réserve pour les mois suivants</small><b class="gros" data-n="${b.finApres}" data-de="0"></b>
  <p>${m.partiel ? `D’ici la fin du mois, garde ce qui reste pour la suite. Quand ta paye sera notée, je te dirai combien mettre de côté.` : `${b.rentre > 0 ? "Peu d’argent rentre ce mois-ci" : "Je ne vois aucun revenu ce mois-ci"} : garde ce qui reste pour la suite.`}${b.coute && !m.partiel ? ` Un mois comme celui-ci te coûte ${eur(b.coute, { rond: true })}${n ? `, tu as de quoi en passer ${n > 1 ? `${n} autres` : "un autre"}${b.matelas ? " sans toucher à ton matelas" : ""}` : ""}.` : ""}</p>
  ${v ? `<p class="aide">${ico("info", 16)} Si tu veux quand même en mettre de côté, reste sous ${eur(v)}.</p>` : ""}${libre(b)}${b.dejaPlace ? `<p class="note-ok">${ico("circle-check", 18)} Déjà mis de côté : ${eur(b.dejaPlace)}</p>` : ""}${liste}
  ${p === "patrimoine" ? "" : `<div class="duo">${bouton("J’ai repris de mon livret", "repris-neuf", { cl: "creux" })}${bouton("J’ai mis de côté", "mis-neuf", { cl: "creux" })}</div>`}<div class="gel-liens"><button class="lien" data-a="ligne-neuve" data-l="revenus">Ajouter un revenu</button><button class="lien" data-a="gel-ouvrir">Geler un montant</button></div></div>`; }
  // Sans matelas choisi, aucun montant n'est juste : on le demande d'abord.
  if (m.matelas === null && v) return `<div class="carte epargne-non">${pastille("shield", 4, 44)}<div><b>Choisis d’abord ton matelas</b><p>C’est la somme que tu veux toujours garder sur ton compte. Je calcule ton épargne juste après.</p>${bouton("Choisir mon matelas", "etape", { d: { v: "matelas" }, cl: "creux" })}${b.dejaPlace ? `<p class="note-ok">${ico("circle-check", 18)} Déjà mis de côté : ${eur(b.dejaPlace)}</p>` : ""}${liste}${reprendre}</div></div>`;
  if (!v && !choix) return `<div class="carte epargne-non">${pastille("shield", 4, 44)}<div><b>${b.dejaPlace ? "Rien de plus à mettre de côté" : "Pas d’épargne ce mois-ci"}</b><p>${b.finApres < 0 ? "On remet d’abord le mois à l’équilibre." : `Il te restera ${eur(b.finApres, { rond: true })}, ton matelas est à ${eur(b.matelas)}. On le protège d’abord.`}</p>${alerte}${liste}${cumul(m)}${b.finApres >= 100 ? libre(b) : ""}${reprendre}</div></div>`;
  const T = Math.max(b.matelas + v, 1), w = b.aMettre, L0 = prudence(m, b), n = choix ? b.voulu : v, autre = choix && n !== v;
  // Tout ce qui était possible est déjà parti, ou il y en a trop : plus rien à choisir, on dit où elle en est.
  if (trop || (!w && !choix)) return `<div class="carte epargne"><small>${trop ? "Épargne conseillée" : "Mis de côté"} en ${moisNom(m.cle)}</small><b class="gros" data-n="${trop ? v : b.dejaPlace}" data-de="0"></b>${trop ? alerte : `<p class="note-ok">${ico("circle-check", 18)} C’est fait pour ce mois-ci</p>`}${liste}${p === "epargne" && !trop ? commeAvant(m, b) : ""}${cumul(m)}
  ${libre(b)}${!trop && p === "epargne" ? bouton("J’en mets encore", "mis-neuf", { icone: "plus", cl: "creux" }) : suite}${trop ? "" : reprendre}</div>`;
  // Le montant du mois : celui que le matelas permet, un peu moins, ou un peu plus. Il se change ici, puis il se gèle.
  const fleche = (o, i, t) => `<button type="button" class="rond" data-a="ep-pas" data-o="${o}" aria-label="${t}"${o < 0 && n <= b.dejaPlace ? " disabled" : ""}>${ico(i, 22)}</button>`;
  return `<div class="carte epargne">${pasEp(1)}<small>${autre ? "Mon montant" : p === "patrimoine" ? "DCA que tu peux te permettre" : L0 ? "Au plus, tu pourrais mettre de côté" : "Épargne conseillée"} en ${moisNom(m.cle)}</small>
  <div class="ep-choix" data-k="ep-choix">${fleche(-1, "minus", "Un peu moins")}${montant("ep-voulu", n, { gros: true, nom: "Le montant d’épargne de mon choix" })}${fleche(1, "plus", "Un peu plus")}</div>
  ${autre ? `<button class="lien" data-a="ep-conseil">${v ? `Revenir ${p === "epargne" && prudenceDe(m, { ...b, voulu: undefined, aMettre: b.resteAPlacer }) ? "au maximum" : p === "patrimoine" ? "à ce que tu peux te permettre" : "au montant conseillé"}, ${eur(v)}` : "Effacer mon montant"}</button>` : prevu(m, b, n, L)}
  ${partEp(b, n)}${laisseEp(b)}${L0}${b.maintenant ? "" : quandMettre(b)}
  ${bouton("Geler ce montant", "ep-geler", { icone: "lock", cl: L0 && p === "epargne" ? "creux" : "soleil", off: !w || b.finApres < w })}${p === "epargne" ? `<button class="lien" data-a="mis-neuf">${ico("check", 16)} C’est déjà viré</button>` : ""}
  <details class="det ep-calcul" data-k="ep-calcul"><summary><span>Comment je calcule</span></summary><p class="aide" data-k="ep-dit"><span>Ce qu’il te restera à la fin du mois, moins ton matelas.${b.attend && b.maintenant ? ` « Maintenant », c’est ce que tu peux virer aujourd’hui sans être à court avant ${b.paye ? `« ${h(b.paye.nom)} »` : "ta paye"}.` : ""}</span></p>${b.maintenant ? quandMettre(b) : ""}${b.dejaLa >= 100 && b.parMois && !m.partiel ? `<p class="aide ep-deja">${eur(b.dejaLa)} étaient là avant ce mois-ci, matelas mis à part. ${eur(b.parMois)} viennent de ce mois-ci${b.dejaPlace >= 100 ? `, dont ${eur(b.dejaPlace)} déjà mis de côté` : ""}.</p>` : ""}<div class="partage" role="img" aria-label="${eur(b.matelas)} de matelas, ${eur(v)} à mettre de côté"><i class="mat" style="flex:${Math.max(6, (b.matelas / T) * 100)}"></i><i class="ep" style="flex:${Math.max(6, (v / T) * 100)}"></i></div>
  <div class="legende"><span><i class="mat"></i>Matelas ${eur(b.matelas, { rond: true })}</span><span><i class="ep"></i>À mettre de côté ${eur(v, { rond: true })}</span></div>${b.dejaLa && !b.parMois ? `<p class="aide">${ico("info", 16)} Cet argent est déjà sur tes comptes : ton mois, lui, ne dégage rien en plus.</p>` : ""}${L0 ? "" : rareDit(m)}</details>${rappelImpot(true)}
  ${liste}${p === "epargne" ? commeAvant(m, b) : ""}${cumul(m)}${reprendre}</div>`;
}
// Le conseil garde le matelas, et rien d'autre. Si le début du mois prochain coûte plus que ce qui restera, on le dit avec le montant qui suffirait : un toucher le prend, le lien « Revenir à… » en revient. Il laisse aussi le matelas : sinon le compte tomberait à un euro la veille de la paye. Au niveau complet, la phrase seule : le montant conseillé s'en tient au matelas (demandes de Fred, 28/12 et 31/12).
/** Ce que le début du mois d'après demande avant la paye, si tout le montant conseillé part de côté : { A, reste, v, n }, ou null quand ça tient. v : le montant qui suffirait à tenir. Pépite et la carte disent la même chose. */
export function prudenceDe(m, b = bilanDe(m)) {
  if (parcours() === "budget" || m.cle !== moisReel() || b.voulu !== undefined || !b.aMettre) return null; const k = decaler(m.cle, 1), A = avantPaye(m, E.mois[k]), reste = b.finApres - b.aMettre, manque = A ? A.total - reste : 0;
  return manque < 5000 ? null : { A, reste, manque, v: Math.max(0, Math.floor((b.aMettre - manque - b.matelas) / 100) * 100), n: moisNom(k) };
}
function prudence(m, b) {
  const p = parcours(), Q = prudenceDe(m, b); if (!Q) return ""; const { A, reste, manque, v, n } = Q;
  return `<div class="aide alerte ep-prudence" data-k="ep-prudence">${ico("triangle-alert", 16)} <span>En ${n}, il te faudra environ ${eur(A.total, { rond: true })} avant « ${h(A.paye.nom)} », ${leJour(A.paye.jour)}. Si tu mets tout de côté, ${reste > 0 ? `il ne te restera que ${eur(reste, { rond: true })} : il en manquerait environ ${eur(manque, { rond: true })}` : "il ne te restera rien"}.${A.sansJour ? ` J’ai compté « ${h(A.sansJour[0])} »${A.sansJour.length > 1 ? ` et ${pluriel(A.sansJour.length - 1, "autre charge", "autres charges")}` : ""} dedans : ${A.sansJour.length > 1 ? "leur jour n’est pas noté" : "son jour n’est pas noté"}.` : ""}</span></div>${p === "patrimoine" ? "" : bouton(v ? `Mettre plutôt ${eur(v)} de côté${b.matelas ? ", matelas gardé" : ""}` : "Tout garder sur mon compte", "ep-prudent", { icone: "shield", cl: "soleil", d: { v: b.dejaPlace + v } })}`;
}
// Une cotisation du trimestre qui tombe le mois prochain : le montant conseillé ne la garde pas, alors on la rappelle avant de virer.
const rareDit = (m) => { const L = m.cle === moisReel() ? rares(m, E.mois[decaler(m.cle, 1)]) : [], n = moisNom(decaler(m.cle, 1)); return L.length ? `<p class="aide" data-k="ep-rare">${ico("calendar-days", 16)} <span>En ${n}, « ${h(L[0].nom)} » part : ${eur(L[0].montant)}${L.length > 1 ? `, et ${pluriel(L.length - 1, "autre charge", "autres charges")}` : ""}. Garde de quoi payer.</span></p>` : ""; };
// Geler n'est pas virer : quand le compte ne peut pas encore donner cette somme, on dit ce qui la rendra possible.
// Gelé, mais pas encore sur le compte : on le dit ici aussi, avec la paye qui le permettra.
const tardEp = (b) => { const x = bilanDe({ ...degelerDca(M()), gel: undefined }); return !b.gelManque && x.paye && b.gelReste > (x.maintenant || 0) ? quandMettre({ paye: x.paye, maintenant: Math.min(b.gelReste, x.maintenant || 0), attend: b.gelReste - Math.min(b.gelReste, x.maintenant || 0) }) : ""; };
const tardGel = (b, v) => { const B0 = B(); return b && !b.gelManque && B0.paye && v > (B0.maintenant || 0) ? `<p class="aide" data-k="gel-tard">${ico("calendar-days", 16)} <span>Aujourd’hui, ton compte ne peut pas encore les donner en entier. Vire-les après « ${h(B0.paye.nom)} »${B0.paye.jour ? `, ${leJour(B0.paye.jour)}` : ""}.</span></p>` : ""; };
// Geler : la somme choisie sort du reste de fin de mois et ne bouge plus, même si les dépenses changent.
const G = { v: null };
function gelFeuille() {
  const m = M(), v = net(G.v), b = v ? bilanDe(gelerReste(m, v)) : null, mis = dejaMis(m);
  return feuille(m.gel ? "Modifier l’épargne gelée" : "Geler mon épargne", `${montant("gel-montant", v, { gros: true, d: { pos: 1 }, nom: "Montant à geler" })}
  ${!b ? `<p class="gel-mot">Combien veux-tu mettre à l’abri ce mois-ci${mis ? `, en plus des ${eur(mis)} déjà mis de côté` : ""} ?</p>` : b.gelManque ? `<p class="gel-mot non">Il te manquerait ${eur(b.gelManque)} pour garder ces ${eur(v)}.</p>` : `<p class="gel-mot">${eur(v)} gelés${mis ? `, en plus des ${eur(mis)} déjà mis de côté. Fin` : ", fin"} de mois : <b>${eur(b.finApres)}</b></p>${b.matelas && b.finApres < b.matelas ? `<p class="gel-mot non">Tu n’auras plus ton matelas de ${eur(b.matelas)} en entier.</p>` : ""}`}
  ${tardGel(b, v)}<p class="aide">${ico("lock", 16)} Ce montant ne bougera plus, même si tes dépenses changent. Il vaut pour ce mois-ci, et tu peux le dégeler quand tu veux.</p>`, { pied: bouton(v ? `Geler ${eur(v)}` : "Geler", "gel-ok", { icone: "lock" }) });
}
const V = { x: null, neuf: true, livret: null };
// Au parcours complet, l'argent arrive tout de suite sur son livret : le dernier choisi, ou le seul.
// Le compte d'où part l'épargne d'habitude : celui de la dernière fois, proposé et modifiable.
const compteHabituel = () => { const C = M().comptes; if (C.length < 2) return null; for (const k of Object.keys(E.mois).filter((x) => x <= M().cle).sort().reverse()) { const v = (E.mois[k].versements || []).findLast((x) => !x.sig && C.some((c) => c.id === x.compte)); if (v) return v.compte; } return null; };
const livretHabituel = () => { const L = livrets(E); if (!L.length) return null; for (const k of Object.keys(E.mois).sort().reverse()) for (const x of [...(E.mois[k].versements || [])].reverse()) { const a = placeDe(E, k, "versements", x.id); if (a && L.some((y) => y.id === a.id)) return a.id; } return L.length === 1 ? L[0].id : null; };
const misLivret = () => (V.neuf && !V.x.sorte && livrets(E).length ? `<div class="champ"><span class="et">Sur quel livret ?</span><div class="puces">${[...livrets(E).map((a) => [a.id, a.nom]), ["", "Je dirai après"]].map(([k, n]) => `<button class="puce ${(V.livret || "") === k ? "on" : ""}" data-a="mis-sur" data-v="${h(k)}" aria-pressed="${(V.livret || "") === k}">${h(n)}</button>`).join("")}</div></div>` : "");
// Ce qu'il y a aujourd'hui sur le compte d'où part l'argent, et s'il passerait sous zéro : on le dit avant, pas après.
function misDessous() {
  const m = M(), c = V.x.compte || (m.comptes.length === 1 ? m.comptes[0].id : null); if (!V.neuf || V.x.inclus || !c || m.cle !== moisReel() || m.comptes.some((x) => !Number.isFinite(x.solde))) return null;
  const la = soldesDuJourDe(m)[c]; return { nom: compteNom(c, m), la, apres: la - (V.x.montant || 0) };
}
// Un virement qui laisse un creux avant la paye : dit avant de valider, comme pour un montant gelé. Rien si le creux existait déjà.
function misCreux() {
  const m = M(); if (!V.x.montant || V.x.inclus || !m.genere || moisFini(m)) return null;
  const avec = { ...m, versements: V.neuf ? [...m.versements, V.x] : m.versements.map((z) => (z.id === V.x.id ? V.x : z)) }, X = jourAJour(avec, { b: bilanDe(avec) }), Y = jourAJour(m, { b: B() });
  return X && X.bas.v < 0 && !(Y && Y.bas.v < 0) ? X : null;
}
const creuxMot = () => { const X = misCreux(), r = X && M().revenus.filter((y) => !estPassee(y) && y.montant > 0 && y.jour > X.bas.j).sort((y, z) => y.jour - z.jour)[0]; return X ? `<p class="gel-mot non" data-k="mis-creux">Avec ce montant, il te manquerait ${eur(-X.bas.v)} ${leJour(X.bas.j)}${r ? `, avant « ${h(r.nom)} »` : ""}.</p>` : ""; };
const misMot = (x = misDessous()) => (!x ? creuxMot() : V.x.montant && x.apres < 0 ? `<p class="gel-mot non">Il y a ${eur(x.la)} sur « ${h(x.nom)} » aujourd’hui. Avec ce montant, il passerait à ${eur(x.apres)}.</p>` : `<p class="aide">${ico("wallet", 16)} Il y a ${eur(x.la)} sur « ${h(x.nom)} » aujourd’hui.</p>${creuxMot()}`);
// Où va cet argent : facultatif, et le mois d'après la même ligne revient, à cocher.
const misNom = () => { if (parcours() !== "epargne" || V.x.sig) return ""; const N = [...new Set(Object.keys(E.mois).sort().reverse().slice(0, 6).flatMap((k) => (E.mois[k].versements || []).filter((v) => v.nom && !v.sig).map((v) => v.nom)))].filter((n) => n !== V.x.nom).slice(0, 4); return champ("Où va cet argent ?", texte("mis-nom", V.x.nom || "", { ph: "Livret A, assurance vie…", max: 40 }) + (N.length ? `<div class="puces">${N.map((n) => `<button class="puce" data-a="mis-nomme" data-v="${h(n)}">${h(n)}</button>`).join("")}</div>` : ""), "Facultatif. Le mois prochain, je te le repropose."); };
const misFeuille = () => feuille(V.neuf ? "J’ai mis de côté" : "Argent mis de côté", `${montant("mis-montant", net(V.x.montant), { gros: true, focus: V.neuf, d: { pos: 1 }, nom: "Montant mis de côté" })}<p class="doux">Sur un livret, une assurance-vie… Je le retire de ce qu’il te restera fin ${moisNom(M().cle)}.</p>${M().comptes.length > 1 ? `<div class="champ"><span class="et">Depuis quel compte ?</span><div class="puces">${M().comptes.map((c) => `<button class="puce ${c.id === V.x.compte ? "on" : ""}" data-a="mis-compte" data-v="${c.id}" aria-pressed="${c.id === V.x.compte}">${h(compteNom(c.id))}</button>`).join("")}</div></div>` : ""}<div class="champ"><span class="et">C’est quoi ?</span><div class="puces">${[[null, "Mis de côté", "piggy-bank"], ["Investissement", "Investissement", "trending-up"], ...(parcours() === "patrimoine" || V.x.sorte === "DCA" ? [["DCA", "DCA", "refresh-cw"]] : [])].map(([k, t, ic]) => `<button class="puce ${(V.x.sorte || null) === k ? "on" : ""}" data-a="mis-sorte" data-v="${k || ""}" aria-pressed="${(V.x.sorte || null) === k}">${ico(ic, 16)}${t}</button>`).join("")}</div></div>${misLivret()}${misNom()}${misMot()}${inter("mis-inclus", V.x.inclus, "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après ce virement." })}`, { pied: bouton("Enregistrer", "mis-ok", { icone: "check" }) });
// L'inverse : de l'argent revient du livret. Il remplit le compte, sans devenir une épargne à refaire.
const W = { x: null, neuf: true };
const reprisFeuille = () => feuille(W.neuf ? "J’ai repris de mon livret" : "Argent repris", `${montant("repris-montant", net(W.x.montant), { gros: true, focus: W.neuf, d: { pos: 1 }, nom: "Montant repris" })}<p class="doux">D’un livret, d’une assurance-vie… Il revient sur ton compte. Ce n’est pas un revenu : je ne te conseillerai pas de le remettre de côté.</p>
  ${M().comptes.length > 1 ? `<div class="champ"><span class="et">Sur quel compte ?</span><div class="puces">${M().comptes.map((c) => `<button class="puce ${c.id === W.x.compte ? "on" : ""}" data-a="repris-compte" data-v="${c.id}" aria-pressed="${c.id === W.x.compte}">${h(compteNom(c.id))}</button>`).join("")}</div></div>` : ""}${inter("repris-inclus", W.x.etat === "inclus", "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après ce virement." })}`, { pied: bouton("Enregistrer", "repris-ok", { icone: "check" }) });

// Ce qui tombe tous les 3 mois ou une fois par an se prépare : le mois où ça part, et combien garder d'ici là.
// Au niveau facile, une grosse charge rare du mois d'après se voit venir : ça passe, ou combien il manquerait.
function carteGros(m, b) {
  const G = grosMois(m, b, E.mois[decaler(m.cle, 1)]); if (!G) return ""; const env = (c) => eur(Math.round(Math.abs(c) / 1000) * 1000), n = moisNom(G.cle), manque = G.bas.v;
  return `<button class="bandeau${manque < 0 ? " rouge" : ""}" data-k="gros-mois" data-a="etape" data-v="charges">${ico(manque < 0 ? "circle-alert" : "calendar-days", 22)}<span><b>${n[0].toUpperCase()}${n.slice(1)} : « ${h(G.x.nom)} », ${eur(G.x.montant)}${G.autres ? `, et ${pluriel(G.autres, "autre charge rare", "autres charges rares")}` : ""}</b><small>${manque >= 0 ? `D’après ce que tu as noté, ça passe : il te resterait environ ${env(G.fin)} fin ${n}.` : `D’après ce que tu as noté, il te manquerait environ ${env(manque)}${G.bas.j < +finDuMois(G.cle).slice(8) ? ` ${leJour(G.bas.j)}${G.avant ? `, avant « ${h(G.avant)} »` : ""}` : ` fin ${n}`}. Garde-les dès maintenant, ou demande un délai avant la date.`}</small></span>${ico("chevron-right", 20)}</button>`;
}
function plusTard(m) {
  const L = [...dormeurs(m, "charges"), ...m.charges.filter((x) => x.retour && !x.plein).map((x) => ({ ...x, montant: dansLAn(x), tous: 12, du: x.retour }))].filter((x) => x.montant > 0).map((x) => ({ x, k: prochainMois(x, m.cle) })).sort((a, b) => a.k.localeCompare(b.k) || b.x.montant - a.x.montant); if (!L.length) return "";
  const dans = (k) => { let n = 0; for (let c = m.cle; c < k; c = decaler(c, 1)) n++; return n; };
  return `<div class="titre-bloc"><h2>Plus tard</h2><span>pas ce mois-ci</span></div><div class="carte liste a-venir">${L.map(({ x, k }) => { const n = dans(k); return `<button class="ligne-info" data-k="${x.id}" data-a="etape" data-v="charges"><span><b>${h(x.nom)}</b><small>en ${moisNom(k, { annee: k.slice(0, 4) !== m.cle.slice(0, 4) })} · ${rythmeDit(x)}${n > 1 ? `. Garde ${eur(Math.ceil(x.montant / n / 100) * 100)} par mois d’ici là` : ""}</small></span><b>${eur(-x.montant, { signe: true })}</b></button>`; }).join("")}</div>`;
}
function avenir(m) {
  // Pas de case à cocher ici : cocher après avoir recopié son solde comptait la même somme deux fois. Ce qui est passé se dit en mettant ses soldes à jour, un seul endroit.
  const L = [...aCocher(m).filter((x) => x.etat !== "passe"), ...programmer(m).charges.filter((x) => x.op).map((x) => ({ ...x, l: "charges" }))].sort(parDate), tard = plusTard(m); if (!L.length) return tard;
  const jumeau = (x) => m.comptes.length > 1 && L.some((y) => y !== x && y.nom === x.nom); // deux « Salaire » : on dit à qui
  return `<div class="titre-bloc"><h2>Ce qui doit passer</h2><span>encore ${L.length}</span></div><div class="carte liste a-venir">${L.map((x) => `<button class="ligne-info" data-k="${x.id}" ${x.op ? `data-a="op-ouvrir" data-e="${x.op}"` : `data-a="ligne-ouvrir" data-l="${x.l}"`} data-v="${x.id}"><span><b>${h(x.nom)}</b>${x.jour || jumeau(x) ? `<small>${[x.l === "revenus" && m.cle === moisReel() && x.jour && x.jour <= +auj().slice(8) ? `attendu ${leJour(x.jour)}, pas encore arrivé` : leJour(jourIci(m.cle, x.jour)), x.l === "charges" ? passeLundi(m, x) : "", jumeau(x) ? h(compteNom(x.compte, m)) : ""].filter(Boolean).join(" · ")}</small>` : ""}</span><b class="${x.l === "revenus" ? "plus" : ""}">${eur(x.l === "revenus" ? x.montant : -x.montant, { signe: true })}</b></button>`).join("")}</div><p class="aide">${ico("info", 16)} Ton reste de fin de mois en tient déjà compte. Une charge qui a une date se coche toute seule, le lendemain.</p>${tard}`;
}

// --- générer : la scène -----------------------------------------------------------
function scene(m, fini) {
  if (calme()) return fini();
  const el = document.createElement("div"); el.className = "scene"; el.setAttribute("role", "status"); el.setAttribute("aria-label", "Calcul de ton mois");
  const L = pagesDe(parcours());
  el.innerHTML = `<div class="sc-centre"><div class="sc-pot"></div>${L.map((e, i) => `<span class="sc-carte" style="--i:${i};--a:${(i / L.length) * 360 - 90}deg">${pastille(INFO[e].icone, INFO[e].teinte, 58)}</span>`).join("")}<div class="sc-pepite">${pepite({ t: 132, humeur: "fete" })}</div></div><p class="sc-mots"><span>On rassemble tes comptes</span><span>On retire tes charges</span><span>On prévoit tes dépenses</span><span>Et voilà</span></p><small>Touche pour passer</small>`;
  document.body.append(el);
  let ok = false; const fin = () => { if (ok) return; ok = true; clearTimeout(t); fini(); el.classList.add("sort"); setTimeout(() => el.remove(), 420); };
  const t = setTimeout(fin, 2700); el.addEventListener("pointerdown", fin);
}

// --- noter ou modifier une dépense -----------------------------------------------------
const O = { cat: null, neuf: "", env: null, montant: null, note: "", compte: null, choisi: false, op: null, de: null, date: "", avant: "", garde: null, deux: null };
// N'importe quel compte a pu payer, même si le poste en prévoit d'autres. Ceux du poste viennent d'abord.
const payeurs = (d) => [...new Set([...(d ? comptesDe(d) : []), ...M().comptes.map((c) => c.id)])].filter((c) => M().comptes.some((x) => x.id === c));
// Parmi les comptes du poste, le dernier utilisé est proposé.
const dernierPayeur = (d) => (d ? dernierCompte(d, payeurs(d)) : null);
const hier = (n = -1) => { const j = new Date(); j.setDate(j.getDate() + n); return auj(j); }, demain = () => hier(1);
// Une dépense qui partira plus tard : comptée tout de suite dans la fin de mois, retirée du compte le jour dit.
const aVenirDit = (date, c, m) => (moisDeDate(date, "9999") && date > auj() ? `<p class="aide" data-k="op-plus-tard">${ico("calendar-clock", 16)} <span>Elle partira ${leJour(+date.slice(8))} ${moisNom(date.slice(0, 7))}. ${date.slice(0, 7) === m.cle ? "Ta fin de mois la compte déjà" : `Je la compte en ${moisNom(date.slice(0, 7))}`}, ${m.comptes.length > 1 && c ? `« ${h(compteNom(c, m))} »` : "ton compte"} ne bouge pas avant.</span></p>` : "");
// Payée avant que le solde soit recopié, elle est déjà dedans : la compter encore fausserait la fin du mois. Le même jour, on demande.
// cat : le nom d'une catégorie qui n'existe pas encore, écrit dans la fiche. Elle se crée en enregistrant la dépense.
const sienne = (m) => (O.cat === null ? m.depenses.find((x) => x.id === O.env) : categorieDite(O.cat, m, O.neuf)), compteOp = (m) => m.comptes.find((c) => c.id === (O.compte ?? sienne(m)?.compte)) || m.comptes[0];
function dejaLa(m) {
  if ((!O.env && !O.cat) || moisDeDate(O.date, auj()) !== m.cle) return { demande: false, oui: false }; const x = dejaDansSolde(m, compteOp(m)?.id, O.date);
  if (O.op && O.date === O.avant && O.compte === O.deCompte && O.dit === null) return { demande: x !== false, oui: !!O.op.inclus };
  return { demande: x !== false, oui: O.dit ?? x };
}
function dejaBloc(m) {
  const D = dejaLa(m), c = compteOp(m); if (!D.demande) return "";
  return `<div class="champ deja"><span class="et">Cet achat est déjà parti de tes ${eur(c.solde)} ?</span>${segments("op-deja", [["1", "Oui, déjà"], ["0", "Pas encore"]], D.oui === null ? "" : D.oui ? "1" : "0", { nom: "Mon solde compte déjà cette dépense" })}</div>`;
}
function opFeuille() {
  const m = M(), d = sienne(m), P = payeurs(d), v = O.montant || 0, vif = O.cat === null, vieux = O.op && O.date === O.avant ? !!O.op.avant : avantBudget(m, O.date), reste = d && (d.budget || 0) - depense(d) + (O.op && O.de === d.id && !O.op.avant ? O.op.montant : 0) - (vieux ? 0 : v);
  return feuille(O.op ? "Modifier la dépense" : "Noter une dépense", `${montant("op-montant", net(O.montant), { gros: true, focus: !O.op })}${v < 0 ? `<p class="aide">${ico("refresh-cw", 16)} Remboursement : ces ${eur(-v)} reviennent dans ta catégorie.</p>` : ""}<div class="champ"><span class="et">Dans quelle catégorie ?</span><div class="puces">${m.depenses.map((x) => `<button class="puce ${vif && x.id === O.env ? "on" : ""}" data-a="op-env" data-v="${x.id}" aria-pressed="${vif && x.id === O.env}">${ico(x.icone || "tag", 18)}${h(x.nom)}</button>`).join("")}<button class="puce ${vif ? "" : "on"}" data-a="op-cat" aria-expanded="${!vif}">${ico("plus", 18)}Autre catégorie</button></div>${vif ? "" : `${texte("op-nom", O.cat, { ph: "Écris son nom", max: 40, focus: true, nom: "Nom de la nouvelle catégorie" })}${O.cat ? "" : `<div class="puces">${categoriesEnPlus(m).map(([n, i]) => `<button class="puce" data-a="op-cat" data-v="${h(n)}">${ico(i, 18)}${h(n)}</button>`).join("")}</div>`}`}</div>
  ${P.length > 1 ? `<div class="champ"><span class="et">${O.date > auj() ? "Quel compte paiera ?" : "Quel compte a payé ?"}</span><div class="puces">${m.comptes.map((c) => c.id).filter((c) => P.includes(c)).map((c) => `<button class="puce ${c === O.compte ? "on" : ""}" data-a="op-compte" data-v="${c}" aria-pressed="${c === O.compte}">${h(compteNom(c, m))}</button>`).join("")}</div></div>` : ""}
  ${O.op || m.cle !== moisReel() ? champ("Date", texte("op-date", O.date, { type: "date" })) : `<div class="champ"><span class="et">Quand ?</span>${segments("op-quand", [["0", "Aujourd’hui"], ["1", "Hier"], ["x", "Avant"], ["p", "Plus tard"]], O.autre || (O.date === auj() ? "0" : O.date === hier() ? "1" : O.date > auj() ? "p" : "x"), { nom: "Quand est-ce payé ?" })}${O.autre ? texte("op-date", O.date, { type: "date", nom: O.autre === "p" ? "Quel jour sera-t-elle prélevée ?" : "Quel jour as-tu payé ?" }) : ""}</div>`}${aVenirDit(O.date, O.compte ?? d?.compte, m)}${jumelle(m, d, v)}${dejaBloc(m)}${champ("Note", texte("op-note", O.note, { ph: "Facultatif", max: 40 }))}${d && (vif || d.budget) ? `<p class="aide ${!vieux && reste < 0 && d.budget && -reste >= d.budget ? "alerte" : ""}">${vieux ? `Elle date d’avant le ${dateCourte(m.partiel)}, quand tu as rempli tes budgets : ils ne bougent pas.` : reste < 0 ? `« ${h(d.nom)} » dépassera de ${eur(-reste)}.${d.budget && -reste >= d.budget ? ` ${eur(v)}, c’est bien ce montant ?` : ""}` : `Il restera ${eur(reste)} dans « ${h(d.nom)} ».`}</p>` : ""}${m.cle === moisReel() ? "" : `<p class="aide">${ico("info", 16)} Tu regardes ton mois ${deMois(m.cle)}. ${O.op ? "Cette dépense y est comptée." : "Si la date est d’un autre mois, je te demande où la compter."}</p>`}${O.op ? `<div class="duo op-autres">${boutonRembourse(O.op)}${bouton("Supprimer", "op-suppr", { cl: "creux rouge", icone: "trash-2", d: { v: O.op.id, e: O.de } })}</div>${pasDepense(O.op)}` : ""}`, { pied: O.op ? bouton("Enregistrer", "op-ok", { icone: "check" }) : `<div class="duo">${bouton("Et une autre", "op-encore", { icone: "plus", cl: "creux" })}${bouton("Enregistrer", "op-ok", { icone: "check" })}</div>` });
}
// La date et le mois affiché ne vont pas ensemble : la personne décide, rien n'est rangé en silence.
const voisin = (k) => [decaler(E.courant, -1), decaler(E.courant, 1)].includes(k);
// Le même montant, déjà dans ce poste ces jours-ci : lue dans un relevé ou déjà tapée. On le dit avant d'enregistrer, sans bloquer.
function jumelle(m, d, v) {
  if (O.op || !d || !(v >= 100)) return ""; const le = O.date || auj(), large = v % 100 ? 10 : 3, x = (d.ops || []).find((o) => o.montant === v && o.date && Math.abs(Date.parse(o.date) - Date.parse(le)) <= large * 864e5);
  return x ? `<p class="aide alerte" data-k="jumelle">${ico("copy", 16)} <span>Tu as déjà ${eur(v)} dans « ${h(d.nom)} » ${x.date === auj() ? "aujourd’hui" : `le ${dateCourte(x.date)}`}. Si c’est la même, ne l’ajoute pas.</span></p>` : "";
}
// Le mois d'aujourd'hui n'est pas encore préparé : il s'ouvre avec les lignes du mois d'avant, et la dépense y va.
const aOuvrir = (k) => k === moisReel() && !E.mois[k] && k > E.courant && !O.op;
function opMoisFeuille() {
  const k = moisDeDate(O.date, auj()), ici = E.courant, an = { annee: k?.slice(0, 4) !== ici.slice(0, 4) }; if (!k) return feuille("Date à revoir", "");
  return feuille("Dans quel mois la compter ?", `<p class="doux">Cette dépense est du ${dateCourte(O.date)}${an.annee ? ` ${k.slice(0, 4)}` : ""}, et tu regardes ${moisNom(ici, an)}.</p>`, { pied: (E.mois[k] || aOuvrir(k) ? bouton(`En ${moisNom(k, an)}`, "op-ranger", { icone: "calendar-days", d: { v: k } }) : "") + (voisin(k) ? bouton(`En ${moisNom(ici, an)}, le mois affiché`, "op-ranger", { cl: "creux", d: { v: ici } }) : "") + bouton("Changer la date", "fermer", { cl: "creux", icone: "pencil" }) });
}
// « Et une autre » : la fiche reste ouverte, vide, à la même date. La catégorie se redemande, pour ne rien ranger au mauvais endroit.
function uneAutre() { const D = M().depenses; Object.assign(O, { encore: false, cat: null, env: D.length === 1 ? D[0].id : null, montant: null, note: "", compte: null, choisi: false, dit: null, deux: null }); if (O.env) O.compte = dernierPayeur(D[0]); rendre(); setTimeout(() => document.querySelector('.voile:not(.sort) [data-i="op-montant"]')?.focus(), 60); }
function garderOp(el, cle) {
  const x = sienne(M()), creee = !!x && !M().depenses.includes(x); if (!x) return; const D = dejaLa(M()), { compte, date, inclus, avant: vieille, ...o } = O.op || { id: id() }, dite = O.date || date || (O.op ? null : auj()), ailleurs = cle !== E.courant, r = photo();
  // Déplacée à un jour que le solde du compte ne connaît pas encore : elle n'y est plus, la fin de mois la retire.
  const sortie = !!O.op && (O.date !== O.avant || O.compte !== O.deCompte) && compteOp(M())?.soldeLe < dite;
  const qui = O.compte && (comptesDe(x).length > 1 || O.compte !== x.compte) && payeurs(x).includes(O.compte) ? { compte: O.compte } : {}, neuf = { ...o, montant: O.montant, note: O.note.trim(), ...(dite ? { date: dite } : {}), ...qui, ...((D.demande ? D.oui : inclus && !sortie) ? { inclus: true } : {}), ...((!O.op || O.date !== O.avant ? avantBudget(M(), dite) : vieille) ? { avant: true } : {}) }, finAvant = bilanDe(M()).finApres;
  let retenue = false, ouvert = false;
  maj(() => {
    if (O.op?.sig && neuf.note !== (O.op.note || "")) retenue = retenirNote(E, O.op, neuf.note);
    const avant = O.op && M().depenses.find((y) => y.id === O.de);
    // La catégorie neuve vit aussi dans les mois déjà préparés, à 0 € prévu : rien ne change dans leurs comptes.
    if (creee && !ailleurs) { M().depenses.push(x); for (const k of Object.keys(E.mois)) if (k > cle && !E.mois[k].depenses.includes(categorieDite(x.nom, E.mois[k], x.id))) E.mois[k] = { ...E.mois[k], depenses: [...E.mois[k].depenses, { ...categorieDite(x.nom, E.mois[k], x.id), budget: 0 }] }; }
    if (!ailleurs && avant === x) x.ops = x.ops.map((y) => (y.id === neuf.id ? neuf : y)); else { if (avant) avant.ops = avant.ops.filter((y) => y.id !== neuf.id); if (!ailleurs) (x.ops ??= []).push(neuf); }
    if (ailleurs && !E.mois[cle]) { const p = E.mois[moisModele(Object.keys(E.mois), cle)]; E.mois[cle] = { ...moisSuivant(p, cle), reprise: p.cle }; ouvert = true; }
    if (ailleurs) E.mois[cle] = noterAilleurs(E.mois[cle], x, { ...neuf, compte: O.compte }, moisFini(E.mois[cle]));
    accorderLies(E, cle, neuf.id);
  });
  // Déjà dans le solde, elle libère ce qui était gardé pour elle : la fin de mois monte. Sans un mot, on croit à une erreur.
  const rend = O.op && neuf.inclus && !ailleurs && O.montant < O.op.montant ? Math.max(0, finAvant - bilanDe(M()).finApres) : 0;
  const libre = !O.op && neuf.inclus && O.montant > 0 && !ailleurs ? bilanDe(M()).finApres - finAvant : 0;
  vibrer(); if (O.encore && !O.op) uneAutre(); else fermer("op"); if (ailleurs) return dire(`Dépense comptée en ${moisNom(cle)}${ouvert ? ". Il te reste à préparer ce mois" : ""}`, { annuler: r });
  if (!O.op || O.de === x.id || !proposerRegle(neuf, x)) dire(O.op ? (O.op.montant === O.montant ? (retenue ? "Note retenue : je la remettrai aux prochains imports" : "Dépense modifiée") : E.reglages.discret ? "Montant modifié" : `Dépense modifiée : ${eur(O.montant)} au lieu de ${eur(O.op.montant)}${rend >= 100 ? `. Ton solde ne bouge pas, et je garde ${eur(rend)} de plus pour la suite de « ${x.nom} »` : ""}`) : neuf.montant < 0 ? "Remboursement noté" : libre > 0 ? `Notée. Elle était déjà dans ton solde : je ne garde plus ${eur(libre)} pour « ${x.nom} », ta fin de mois remonte` : creee ? `Notée, dans ta nouvelle catégorie « ${x.nom} »${neuf.date > auj() && !neuf.inclus ? `. Elle partira ${leJour(+neuf.date.slice(8))}` : ""}` : (neuf.avant ? `Notée. Elle date d’avant le ${dateCourte(M().partiel)}, quand tu as rempli tes budgets : ils ne bougent pas` : phraseSeuil(x, neuf)) || (neuf.inclus ? "Notée. Ton solde la comptait déjà" : neuf.date > auj() ? `Notée. Elle partira ${leJour(+neuf.date.slice(8))}` : "Dépense notée"), { annuler: r });
}
// Un mois rempli en cours de route : ce qui était parti avant ne se devine pas, la personne peut le dire.
const AV = { v: null, montant: null };
function avantFeuille() {
  const x = M().depenses.find((y) => y.id === AV.v), D = x && compteDepuis(x); if (!D) return feuille("C’est noté", ""); const reste = D.mois - Math.max(AV.montant || 0, partiAvant(x)) - depenseVue(x);
  return feuille(`« ${h(x.nom)} » avant le ${D.jour}`, `<p class="doux">Entre le 1er et le ${D.jour}, tu avais déjà dépensé combien ? À peu près, ça suffit.</p>${montant("avant-montant", AV.montant, { gros: true, focus: true, nom: `Déjà dépensé avant le ${D.jour}` })}${AV.montant === null ? "" : `<p class="aide">${reste < 0 ? `Tu es à ${eur(-reste)} au-dessus de tes ${eur(D.mois)}.` : `Il te reste ${eur(reste)} sur tes ${eur(D.mois)} du mois.`}</p>`}`, { pied: bouton("Enregistrer", "avant-ok", { icone: "check" }) + bouton("Rien avant", "avant-ok", { cl: "creux", d: { o: 0 } }) });
}
function envFeuille(v) {
  const m = M(), d = m.depenses.find((x) => x.id === v); if (!d) return feuille("Catégorie supprimée", "");
  const x = depenseVue(d), p = prevuVu(d), r = p - x, P = partsVues(d), C = comptesDe(d), qui = (o) => o.compte ?? d.compte, D = compteDepuis(d), vite = !!D && r < 0 && x <= D.mois, parti = partiAvant(d);
  return feuille(h(d.nom), `<div class="env-grand"><b class="gros ${r < 0 && !vite ? "moins" : ""}">${eur(Math.abs(r))}</b><span>${vite ? `de plus que prévu depuis le ${D.jour}` : r < 0 ? "au-dessus du budget" : "encore disponibles"}</span>${barre(p ? (x / p) * 100 : 100, { cl: couleurPoste(d) })}<small>${x < 0 ? `${eur(-x)} remboursés` : `${eur(x)} dépensé${x >= 200 ? "s" : ""}`}${D ? ` depuis le ${D.jour},` : ""} sur ${eur(p)}</small></div>${D ? `<div class="depuis" data-k="depuis"><p class="aide">Tu as rempli ton mois le ${D.jour} : sur tes ${eur(D.mois)}, je compte ${eur(D.part)} pour les jours qui restent.${parti > 0 ? ` Les ${eur(parti)} d’avant le ${D.jour} sont à part, ton solde les compte déjà.` : ""}</p>${bouton(`Dire ce qui était déjà dépensé avant le ${D.jour}`, "avant-dire", { cl: "creux", icone: "pencil", d: { v: d.id } })}</div>` : ""}${ligneSeuil(d)}${d.fin ? carteRanger(m) : ""}
  ${C.length > 1 ? `<div class="liste">${C.map((c) => `<div class="ligne-info"><span>${h(compteNom(c, m))}</span><b>${eur(somme(d.ops.filter((o) => qui(o) === c), (o) => o.montant))} sur ${eur(P[c])}</b></div>`).join("")}</div>` : ""}
  ${(d.ops || []).length ? `<div class="liste">${[...d.ops].reverse().map((o) => `<div class="ligne-info" data-k="${o.id}"><button class="l-op" data-a="op-ouvrir" data-v="${o.id}" data-e="${d.id}"${o.rembourse ? "" : ` data-prise="${o.id}"`}><span>${h(o.note || d.nom)}<small>${[dateCourte(o.date), o.date > auj() ? "à venir" : "", o.avant && o.inclus ? "déjà dans ton solde" : "", motRembourse(o), C.length > 1 || (o.compte && o.compte !== d.compte) ? h(compteNom(qui(o), m)) : ""].filter(Boolean).join(" · ")}</small></span><b class="${o.montant < 0 ? "plus" : ""}">${o.montant < 0 ? eur(-o.montant, { signe: true }) : eur(o.montant)}</b></button><button class="rond sobre" data-a="op-suppr" data-v="${o.id}" data-e="${d.id}" aria-label="Supprimer cette dépense">${ico("x", 18)}</button></div>`).join("")}</div><p class="aide">Touche une dépense pour la modifier.</p>` : `<p class="vide-texte">Aucune dépense notée ici.</p>`}`,
  { pied: bouton("Noter une dépense", "op-neuve", { icone: "plus", d: { v: d.id } }) + `<div class="duo">${bouton("Modifier", "ligne-ouvrir", { cl: "creux", d: { l: "depenses", v: d.id }, icone: "pencil" })}${d.fin ? "" : bouton("Supprimer cette catégorie", "ligne-suppr", { cl: "creux rouge", d: { l: "depenses", v: d.id }, icone: "trash-2" })}</div>` });
}

// --- mettre les soldes à jour -----------------------------------------------------
// Une question à la fois : les soldes, puis ce qui est déjà passé, puis d'où vient le reste. Seules les charges dont le jour est passé sont cochées d'avance ; en retard à la banque, elles se décochent.
let soldes = {}, dits = {}, depart = {}, moins = {}, creux = {}, partis = [], combien = {}, venu = null, reste = false, vu = false, pas = 1, trou = null, hors = false, fait = false, pourGenerer = false, arrivees = [], enMoins = null;
// Un mois fini, ou pas encore généré, tient sur une seule page : tout y est proposé, il n'y a pas d'écart à expliquer.
const guide = (m) => !!m.genere && !moisFini(m) && m.cle === moisReel() && !pourGenerer;
// Les comptes changés à la main. Les autres gardent leur solde d'aujourd'hui d'après ce qui est noté.
const changes = () => Object.fromEntries(Object.entries(soldes).filter(([k, v]) => v !== depart[k]));
// Une ligne dite passée depuis la dernière fois peut se décocher ici : le mois est alors relu sans elle.
const dedite = (x) => x.etat === "passe" && dits[x.id] === false, relu = (m) => (Object.values(dits).includes(false) ? { ...m, revenus: m.revenus.map((x) => (dedite(x) ? { ...x, etat: "avenir" } : x)), charges: m.charges.map((x) => { if (dits[x.id] !== false) return x; const { auto, ...y } = x; return { ...y, etat: "avenir", main: true }; }) } : m);
const aCocher = (m) => [...m.revenus.map((x) => ({ ...x, l: "revenus" })), ...m.charges.map((x) => ({ ...x, l: "charges" })).sort(parDate)].filter((x) => x.montant && !x.reporte && (x.etat === "passe" ? guide(m) && !x.repris : !estPassee(x)));
// Un mois fini se confirme avec le solde de son dernier jour : tout ce qui était prévu est proposé comme passé. Avant de générer, seule la date d'une charge compte.
const coche = (m, x) => dits[x.id] ?? (x.etat === "passe" || (moisFini(m) && !soldeDeFin(m, x)) || (pourGenerer && x.l === "charges" && !!x.jour && x.jour < new Date().getDate()));
// Une charge comptée partie parce que son jour est passé, et rien d'autre.
const deSaDate = (x) => x.l === "charges" && x.etat === "passe" && !!x.auto;
const passes = (m) => aCocher(m).filter((x) => x.etat !== "passe" && coche(m, x)).map((x) => x.id);
// L'argent parti sans être noté (montant), arrivé sans être noté (trop), ou des dépenses notées que la banque n'a pas encore retirées (route, et garde quand c'est la réponse retenue).
// Dans les deux sens on demande : une paye déjà sur le compte et encore attendue serait comptée deux fois.
const AILLEURS = "autre", MIS = "mis", ROUTE = "route";
function ecart(mois) {
  const rien = { montant: 0, trop: 0, compte: null, garde: [], route: [] }, m = relu(mois); if (!guide(m) || m.comptes.some((c) => !Number.isFinite(c.solde) || !Number.isFinite(soldes[c.id]) || sensFlou(c.id)) || (!Object.keys(changes()).length && m === mois && !Object.values(dits).includes(true))) return rien;
  const x = nonNoteDe(m, soldes, passes(m)); if (x.montant >= 100) return { ...rien, ...x }; if (x.montant > -100) return rien;
  const route = enRoute(m, -x.montant, auj()), petit = Math.abs(x.montant) >= 50 && Math.abs(x.montant) < 500 ? Math.abs(x.montant) : 0; return x.montant > -500 ? { ...rien, garde: hors ? [] : route, enRoute: route, petit } : { ...rien, trop: -x.montant, compte: x.compte, route: hors ? [] : route, garde: !hors && venu === ROUTE ? route : [] };
}
// « C'est arrivé » coche tout ce qui était attendu. Si le solde tapé ne contient que l'une des rentrées, au centime, on décoche l'autre au lieu de chercher 150 € « partis ».
function trierArrivees(m, X) {
  const A = arrivees.filter((r) => dits[r.id]), n = A.length; if (n < 2 || n > 4 || X.montant < 100) return null; const d0 = dits;
  for (let k = 1; k < 2 ** n - 1; k++) { const non = A.filter((_, i) => k & (1 << i)); dits = { ...d0, ...Object.fromEntries(non.map((r) => [r.id, false])) }; const Y = ecart(m); if (!Y.montant && !Y.trop && !Y.petit) { const la = A.filter((r) => !non.includes(r)), noms = (L) => L.map((r) => `« ${r.nom} »`).join(" et "); return { la: somme(la, (r) => r.montant), nom: noms(la), non: noms(non) }; } }
  dits = d0; return null;
}
// L'écart annoncé avant de cocher quoi que ce soit : il ne change pas quand on revient en arrière. La paye déjà ajoutée au solde proposé en fait partie : sinon « 1 463 € de plus » pour 177 € de moins.
const toutLEcart = (m) => { const d = dits; dits = Object.fromEntries(arrivees.filter((r) => d[r.id]).map((r) => [r.id, true])); const X = ecart(m); dits = d; return X; };
const ranges = (m) => partis.filter((v) => m.depenses.some((d) => d.id === v));
// Plusieurs réponses : la personne dit combien pour chacune, et la dernière prend ce qui reste. « Autre chose » est toujours la dernière. null : il manque un montant, ou c'est trop.
const finale = () => (partis.includes(AILLEURS) ? AILLEURS : partis.at(-1)), partage = (X) => { const D = finale(), A = partis.filter((v) => v !== D), t = somme(A, (v) => combien[v] || 0); return partis.length && A.every((v) => combien[v] > 0) && t <= X.montant ? { ...Object.fromEntries(A.map((v) => [v, combien[v]])), [D]: X.montant - t } : null; };
// Les charges encore attendues, dans l'argent que les postes choisis n'expliquent pas : un loyer parti sans être coché serait compté deux fois.
const oublis = (m, X) => { const R = X.montant ? partage(X) : null; if (!R) return []; const P = passes(m), t = somme(Object.keys(R), (v) => (v === MIS ? 0 : v === AILLEURS ? R[v] : Math.max(0, R[v] - (resteDe(m.depenses.find((d) => d.id === v)) || 0)))), J = new Date().getDate() + 3; return aCocher(m).filter((x) => x.l === "charges" && x.etat !== "passe" && !P.includes(x.id) && x.montant <= t && (!x.jour || x.jour <= J)); };
const dit = (m, X) => (!X.montant || (!!partage(X) && (vu || !oublis(m, X).length))) && (!X.trop || (!!venu && (reste || !venu.startsWith("partie:"))));
const apresPhoto = (mois, X = ecart(mois)) => {
  const m = relu(mois), R = (X.montant && partage(X)) || {}, avant = (m.comptes.find((c) => c.id === X.compte) || m.comptes[0])?.soldeLe, n = rangerArrivee(rangerEcart(nouvellePhoto(m, soldes, passes(m), X.garde.map((o) => o.id)), R, X.compte, () => ({ id: id(), date: auj(), note: "Pas noté sur le moment", ...(avant ? { trou: avant } : {}) })), X, venu, id(), new Date().getDate());
  return R[MIS] > 0 ? { ...n, versements: [...n.versements, { id: id(), montant: R[MIS], date: auj(), compte: X.compte ?? n.comptes[0]?.id, inclus: true }] } : n;
};
// « Salaire » de l'un ou de l'autre : dès deux comptes, on dit lequel.
const aQui = (x, m) => (m.comptes.length > 1 ? compteNom(x.compte, m) : "");
const puceSolde = (a, v, on, i, t) => `<button class="puce ${on ? "on" : ""}" data-a="${a}" data-v="${v}" aria-pressed="${on}">${i ? ico(i, 18) : ""}${t}</button>`;
// Une dépense notée fait exactement la différence : c'est presque toujours ta banque qui a un jour de retard. Une question à elle seule, avant toute autre.
const routeBloc = (X) => `<p>Tu as noté ${X.route.map((o) => `<b>${h(o.nom)}, ${eur(o.montant)}</b>`).join(" et ")}. Ta banque ${X.route.length > 1 ? "les a déjà retirés" : "l’a déjà retiré"} ?</p><div class="champ ecart" data-k="arrivee"><div class="puces">${puceSolde("arrive-de", ROUTE, venu === ROUTE, "clock", "Pas encore")}${puceSolde("solde-hors", "1", false, "", "Oui, c’est autre chose")}</div><p class="aide">${venu === ROUTE ? "J’en tiens compte : rien ne change dans ton mois." : "Touche une réponse."}</p></div>`;
function arriveeBloc(m, X) {
  const P = new Set(passes(m)), R = m.revenus.filter((r) => !estPassee(r) && r.montant > 0 && !P.has(r.id)).sort((a, b) => b.montant - a.montant), D = m.revenus.filter((r) => estPassee(r) && !r.repris && r.montant > 0 && Math.abs(r.montant - X.trop) <= Math.max(100, r.montant * 0.02));
  const tard = aCocher(m).filter((x) => deSaDate(x) && coche(m, x) && x.montant <= X.trop + 100), qui = (r) => { const T = [...R, ...D].some((y) => y !== r && y.nom === r.nom) ? [aQui(r, m), leJour(r.jour)].filter(Boolean).join(", ") : ""; return T ? ` (${h(T)})` : ""; }, puce = (v, i, t) => puceSolde("arrive-de", v, venu === v, i, t), tout = !!venu?.startsWith("tout:"), r = (tout || venu?.startsWith("partie:")) && R.find((x) => x.id === venu.slice(venu.indexOf(":") + 1));
  return `<div class="champ ecart" data-k="arrivee"><div class="puces">${D.map((x) => puce(`deja:${x.id}`, "banknote", `« ${h(x.nom)} »${qui(x)}, ${eur(x.montant)}`)).join("")}${R.map((x) => (x.montant <= X.trop ? puceSolde("solde-passe", x.id, false, "banknote", `${h(x.nom)}${qui(x)}, ${eur(x.montant)}`) : puceSolde("arrive-de", `partie:${x.id}`, r === x, "banknote", `« ${h(x.nom)} »${qui(x)}, moins que prévu`))).join("")}${tard.map((x) => puceSolde("solde-passe", x.id, false, "clock", `« ${h(x.nom)} »${m.comptes.length > 1 ? ` (${h(aQui(x, m))})` : ""}, ${eur(x.montant)}, pas encore parti`)).join("")}${puce("epargne", "piggy-bank", "Repris de mon épargne")}${puce("autre", "plus", "Autre argent reçu")}</div>${r ? `<span class="et">Et le reste, ${eur(r.montant - X.trop)} ?</span><div class="puces">${puceSolde("arrive-reste", "partie", !tout && reste, "clock", "Il arrive plus tard")}${puceSolde("arrive-reste", "tout", tout, "check", "Rien d’autre, c’est tout")}</div>` : ""}<p class="aide">${venu?.startsWith("deja:") ? "Je l’avais déjà compté : rien ne s’ajoute, ton solde est juste." : r ? (!reste ? "Dis-moi pour le reste." : tout ? `« ${h(r.nom)} » : ${eur(X.trop)} ce mois-ci, je n’attends rien de plus.` : `J’attends encore ${eur(r.montant - X.trop)} de « ${h(r.nom)} ».`) : venu ? "C’est noté pour ce mois-ci seulement." : "Touche une réponse."}</p></div>`;
}
// Un revenu coché en entier alors qu'il manque de l'argent : il n'est peut-être arrivé qu'en partie.
const enPartie = (m, X) => aCocher(m).filter((x) => x.l === "revenus" && dits[x.id] === true && x.etat !== "passe" && x.montant - X.montant >= 100);
const nomPart = (m, v) => (v === AILLEURS ? "Autre chose" : v === MIS ? "Mis de côté" : m.depenses.find((d) => d.id === v)?.nom || "");
function ecartBloc(m, X) {
  const R = ranges(m), O = oublis(m, X), D = finale(), A = partis.filter((v) => v !== D), P = partage(X), t = somme(A, (v) => combien[v] || 0), seul = partis.length === 1;
  const mot = !partis.length ? "Touche une ou plusieurs réponses." : seul ? (D === AILLEURS ? "Rien ne change dans tes dépenses prévues." : D === MIS ? `Je note ${eur(X.montant)} mis de côté.` : `Je note ${h(nomPart(m, D))} ${eur(X.montant)}.`) : t > X.montant ? `C’est ${eur(t - X.montant)} de trop : il y a ${eur(X.montant)} à expliquer.` : P ? "" : "Dis-moi combien pour chaque réponse.";
  const lignes = seul || !partis.length ? "" : `<div class="ecart-parts">${A.map((v) => `<label class="ec-l" data-k="ep-${h(v)}"><span>${h(nomPart(m, v))}</span>${montant("ecart-combien", combien[v] ?? null, { d: { v }, nom: `Combien pour ${nomPart(m, v)}` })}</label>`).join("")}<p class="ep" data-k="ep-fin"><span>${h(nomPart(m, D))}, le reste</span><b>${t <= X.montant ? eur(X.montant - t) : "0 €"}</b></p></div>`;
  return `<div class="champ ecart" data-k="ecart"><div class="puces">${m.depenses.map((d) => puceSolde("ecart-ou", d.id, R.includes(d.id), d.icone || "tag", h(d.nom))).join("")}${puceSolde("ecart-ou", AILLEURS, partis.includes(AILLEURS), "", "Autre chose")}${parcours() === "budget" ? "" : puceSolde("ecart-ou", MIS, partis.includes(MIS), "piggy-bank", "Mis de côté")}${enPartie(m, X).map((x) => puceSolde("solde-partie", x.id, false, "banknote", `« ${h(x.nom)} »${m.revenus.some((y) => y.id !== x.id && y.nom === x.nom) && x.jour ? ` (${leJour(x.jour)})` : ""} : reçu moins que prévu`)).join("")}</div>${lignes}${mot ? `<p class="aide">${mot}</p>` : ""}</div>
  ${O.length ? `<div class="champ ecart" data-k="oublis"><span class="et">${O.length > 1 ? "Et ces charges, elles ne sont" : "Et cette charge, elle n’est"} pas encore ${O.length > 1 ? "parties" : "partie"} ?</span>${O.length > 1 ? `<div class="liste">${O.map((x) => ligneCoche(m, x)).join("")}</div><p class="aide">Coche celles qui sont déjà parties.</p><div class="puces">${puceSolde("solde-vu", "1", vu, "clock", "Pas encore, les autres")}</div>` : `<div class="liste"><div class="ligne-info"><span>${h(O[0].nom)}<small>${[leJour(O[0].jour), h(aQui(O[0], m))].filter(Boolean).join(" · ")}</small></span><b>${eur(O[0].montant)}</b></div></div><div class="puces">${puceSolde("solde-vu", "1", vu, "clock", "Pas encore")}${puceSolde("solde-passe", O[0].id, false, "check", "Si, déjà partie")}</div>`}</div>` : ""}`;
}
// Un seul compte change : on dit ce que valent les autres, et on demande de les regarder.
function aVerifier(m) {
  const L = m.comptes.filter((c) => Number.isFinite(depart[c.id]) && depart[c.id] !== c.solde && soldes[c.id] === depart[c.id]); if (!L.length) return "";
  const qui = L.length === m.comptes.length ? "Ces soldes" : L.length > 1 ? "Les autres soldes" : `Le solde de « ${h(compteNom(L[0].id, m))} »`, un = L.length === 1 && m.comptes.length > 1, A = arrivees.filter((r) => L.some((c) => c.id === (r.compte ?? c.id)) || m.comptes.length < 2);
  return `${A.length ? `<p class="aide" data-k="arrivees">${ico("banknote", 16)} <span>J’ai ajouté ${A.map((r) => `« ${h(r.nom)} », ${eur(r.montant)}`).join(" et ")}. Ta banque dit autre chose ? Recopie son chiffre.</span></p>` : ""}<p class="aide">${ico("info", 16)} ${m.comptes.length < 2 ? "Ce solde est calculé" : `${qui} ${un ? "est calculé" : "sont calculés"}`} d’après ce que tu as noté depuis la dernière fois. ${un || m.comptes.length < 2 ? "Vérifie-le" : "Vérifie-les"} dans ta banque.</p>`;
}
// Ce que le calcul a déjà retiré à sa date n'explique pas l'écart : c'est rangé à part, et ça se décoche si la banque ne l'a pas encore pris.
function rangees(m, L) {
  const O = trou.trop ? L : [...L.filter((x) => x.l === "charges"), ...L.filter((x) => x.l === "revenus")], deja = O.filter(deSaDate), A = O.filter((x) => !deSaDate(x)), li = (T) => `<div class="liste">${T.map((x) => ligneCoche(m, x)).join("")}</div>`;
  return !A.length || !deja.length ? li(O) : `${li(A)}<details class="det" data-k="deja-comptees" ${deja.some((x) => !coche(m, x)) ? "open" : ""}><summary><span>Déjà comptées : ${deja.slice(0, 2).map((x) => `« ${h(x.nom)} »`).join(", ")}${deja.length > 2 ? ` et ${deja.length - 2} autre${deja.length > 3 ? "s" : ""}` : ""}</span></summary><p class="doux">Elles devaient partir avant aujourd’hui. Décoche ce que ta banque n’a pas encore retiré.</p>${li(deja)}</details>`;
}
const ligneCoche = (m, x) => { const on = coche(m, x), devine = on && !(x.id in dits) && x.etat !== "passe"; return `<button class="coche-ligne simple ${on ? "ok" : ""}" data-k="${x.id}" data-a="solde-passe" data-v="${x.id}" role="checkbox" aria-checked="${on}"><span class="case">${ico("check", 16)}</span><b>${h(x.nom)}<small>${[leJour(x.jour), x.l === "charges" && !on ? passeLundi(m, x) : "", h(aQui(x, m)), devine ? (moisFini(m) ? "le mois est fini, à vérifier" : "la date est passée, à vérifier") : ""].filter(Boolean).join(" · ")}</small></b><em class="${x.l === "revenus" ? "plus" : ""}">${eur(x.l === "revenus" ? x.montant : -x.montant, { signe: true })}</em></button>`; };
// Un mois fini : ce que la banque dit en plus ou en moins de ce qui était noté. On le dit, sans rien demander.
const ecartFini = (m, b) => { const d = b.finApres - bilanDe(m).finApres; return !m.genere || Math.abs(d) < 100 || !m.comptes.every((c) => Number.isFinite(c.solde)) ? "" : d < 0 ? ` C’est ${eur(-d)} de moins que d’après tes notes : des dépenses n’ont pas été notées.` : ` C’est ${eur(d)} de plus que d’après tes notes.`; };
const avantPas = (m, X) => (pas === 3 && (X.route.length ? fait : aCocher(m).length) ? 2 : 1);
// Le mois d'après a commencé avec ce solde : c'est, à un jour près, celui de la fin de ce mois-ci.
const lendemain = (m, c) => { const n = E.mois[decaler(m.cle, 1)], y = n?.comptes.find((x) => x.id === c.id); return y && Number.isFinite(y.solde) && y.soldeLe >= `${n.cle}-01` && y.soldeLe <= `${n.cle}-02` ? y : null; };
const finVue = (m) => moisFini(m) && m.comptes.length > 0 && m.comptes.every((c) => lendemain(m, c)), jourDuLendemain = (m) => { const y = lendemain(m, m.comptes[0]).soldeLe; return `${+y.slice(8) === 1 ? "1er" : "2"} ${moisNom(y.slice(0, 7))}`; };
function soldesFeuille() {
  const m = M(), fini = moisFini(m), G = guide(m), X = ecart(m), complet = m.comptes.every((c) => Number.isFinite(soldes[c.id])), ok = !G || dit(m, X), b = complet && !pourGenerer && ok && !m.comptes.some((c) => sensFlou(c.id)) && bilanDe(apresPhoto(m, X)), vieux = pourGenerer && soldeVieux(m, auj());
  const avec = b ? `<p class="aide">Avec ça, il ${fini ? `t’${b.finApres < 0 ? "a manqué" : "est resté"}` : `te ${b.finApres < 0 ? "manquera" : "restera"}`} <b>${eur(Math.abs(b.finApres))}</b> fin ${moisNom(m.cle)}.${b && fini ? ecartFini(m, b) : ""}</p>` : "", recul = `<button class="lien recul-q" data-a="solde-recul" data-v="${avantPas(m, X)}">${ico("arrow-left", 18)}Revenir</button>`;
  const fin = (suite = "Continuer") => bouton(vieux ? "Générer mon mois" : ok ? "Mettre à jour" : suite, "soldes-ok", { icone: vieux ? "sparkles" : ok ? "check" : "arrow-right", d: { v: pas } });
  if (G && pas === 2) {
    const L = aCocher(m), n = L.filter((x) => coche(m, x)).length, reste = X.montant && partage(X) ? `Le reste, ${eur(X.montant)} : ${partis.map((v) => `« ${h(nomPart(m, v))} »`).join(" et ")}.` : X.montant ? `Il reste ${eur(X.montant)} partis à expliquer.` : X.trop ? `Il reste ${eur(X.trop)} arrivés à expliquer.` : X.petit && !X.garde.length ? `Tout est expliqué, à ${eur(X.petit)} près. Je garde le chiffre de ta banque.` : "Tout est expliqué.";
    return feuille("Qu’est-ce qui est passé ?", `${recul}<p>Il y a <b>${eur(trou.montant || trou.trop)} ${trou.montant ? "de moins" : "de plus"}</b> que prévu. Regarde dans ta banque, et coche ce qui ${trou.trop ? "est arrivé ou parti" : "est déjà parti"}.${L.some(deSaDate) && L.every(deSaDate) ? " J’ai coché ce qui devait partir avant aujourd’hui : décoche ce que ta banque n’a pas encore retiré." : ""}</p>${rangees(m, L)}${avec}`, { pied: `<p class="reste-q ${ok ? "ok" : ""}" role="status">${reste}</p>${fin(n ? "Continuer" : "Rien de tout ça, continuer")}` });
  }
  const moins1 = G && pas === 3 && X.trop && enMoins && venu?.endsWith(`:${enMoins}`) && m.revenus.find((r) => r.id === enMoins && r.montant > X.trop);
  if (moins1) return feuille(`« ${h(moins1.nom)} » : ${eur(X.trop)} au lieu de ${eur(moins1.montant)}`, `${recul}<p>Et les ${eur(moins1.montant - X.trop)} qui manquent ?</p><div class="champ ecart" data-k="arrivee"><div class="puces">${puceSolde("arrive-reste", "tout", reste && venu.startsWith("tout:"), "check", "C’est tout pour ce mois-ci")}${puceSolde("arrive-reste", "partie", reste && venu.startsWith("partie:"), "clock", "Ils arrivent plus tard")}</div></div>${reste ? `<p class="op-dit" role="status">${ico("info", 18)}<span>${venu.startsWith("tout:") ? `« ${h(moins1.nom)} » : ${eur(X.trop)} ce mois-ci, je n’attends rien de plus.` : `J’attends encore ${eur(moins1.montant - X.trop)} de « ${h(moins1.nom)} ».`}</span></p>` : ""}${avec}`, { pied: fin() });
  if (G && pas === 3) return feuille(X.trop ? `${eur(X.trop)} de plus que prévu` : X.montant ? `${eur(X.montant)} de moins que prévu` : "Tout est expliqué", `${recul}${X.route.length ? routeBloc(X) : X.trop ? `<p>Cet argent est arrivé sans être noté. C’était quoi ?</p>${arriveeBloc(m, X)}` : X.montant ? `<p>Cet argent est parti sans être noté. C’était quoi ?</p>${ecartBloc(m, X)}` : ""}${avec}`, { pied: fin() });
  const avant = (c) => ((vieux || !fini) && Number.isFinite(c.solde) && soldes[c.id] === null ? `<button class="lien" data-a="solde-pareil" data-v="${c.id}">Toujours ${eur(c.solde)}</button>` : fini && soldes[c.id] === null && lendemain(m, c) ? `<button class="lien" data-a="solde-pareil" data-v="${c.id}" data-o="${lendemain(m, c).solde}">${eur(lendemain(m, c).solde)} le ${+lendemain(m, c).soldeLe.slice(8) === 1 ? "1er" : "2"} ${moisNom(lendemain(m, c).soldeLe.slice(0, 7))} : le reprendre</button>` : ""), L = G ? [] : aCocher(m);
  // Un relevé met les soldes tout seul. Une IA, elle, devrait les demander : recopier va plus vite, la case est juste dessous.
  const vite = !m.genere || vieux ? "" : `${importPermis() ? `<div class="sd-vite" data-k="sd-vite">${bouton("Importer mes relevés", "importer", { cl: "creux", icone: "file-up", d: { v: "releve" } })}</div>` : ""}`;
  return feuille(vieux ? "Tes soldes d’aujourd’hui" : fini ? `Mes soldes ${finDe(m)} ${moisNom(m.cle)}` : "Mettre à jour mes soldes", `${vite}<p class="doux">${vieux ? `Tu les as notés ${leJour(+vieux.slice(8))} ${moisNom(vieux.slice(0, 7))}. Recopie ceux que tu vois dans ta banque, et je génère ton mois.` : fini ? `${importPermis() && vite ? "Ou recopie" : "Recopie"} le solde ${finDe(m)} ${moisNom(m.cle)}, il est sur ton relevé. Pas celui d’aujourd’hui.` : `${vite ? "Ou recopie" : "Recopie"} le solde que tu vois dans ta banque.`}</p>${m.comptes.map((c) => `<div class="champ" data-k="${c.id}"><span class="et">${h(compteNom(c.id, m))}</span><div class="avec-signe"><button class="signe ${enRouge(c.id) ? "on" : ""}" data-a="solde-signe" data-v="${c.id}" aria-label="Solde en moins" aria-pressed="${enRouge(c.id)}">${ico("diff", 18)}</button>${montant("solde-neuf", sansSigne(net(soldes[c.id])), { d: { v: c.id }, ph: "Solde", nom: `Solde de ${c.nom}`, moins: enRouge(c.id) })}</div>${sensBloc(c.id)}${avant(c)}</div>`).join("")}${m.comptes.some((c) => c.solde < 0 || enRouge(c.id)) || (m.genere && B().finApres < 0) ? `<p class="aide">${ico("diff", 16)} Compte à découvert ? Touche ce bouton à côté du montant.</p>` : ""}
  ${L.length ? `<div class="champ"><span class="et">Déjà passé sur ces soldes ?</span><div class="liste">${L.map((x) => ligneCoche(m, x)).join("")}</div></div>` : ""}${X.enRoute?.length ? `<div data-k="route"><p class="aide">${ico("clock", 16)} ${X.enRoute.map((o) => `${h(o.nom)}, ${eur(o.montant)}`).join(" et ")} : ${hors ? "déjà retiré. Je garde le chiffre de ta banque." : "ta banque ne l’a pas encore retiré, je crois. J’en tiens compte."}</p><div class="puces">${puceSolde("solde-parti", "1", hors, "check", "Si, déjà retiré")}</div></div>` : ""}${avec}${vieux ? "" : aVerifier(m)}`, { pied: fin() });
}
// D'une question à l'autre : la feuille repart du haut, et le lecteur d'écran relit le titre.
function versPas(n) { pas = n; vibrer(12); rendre(); setTimeout(() => { const f = document.querySelector('.voile[data-k="soldes"]:not(.sort) .f-corps'); if (f) f.scrollTop = 0; recentrer({ force: true }); }, 30); }
// En revenant en arrière, rien n'est perdu : les réponses déjà données attendent, et se corrigent.
const revenir = (n) => { vu = false; if (n === 1) fait = false; versPas(n); }, reculer = () => { if (pas === 1) return false; const m = M(); revenir(avantPas(m, ecart(m))); return true; };
// Le compte était à découvert, et un autre montant est tapé sans signe : dessus, ou encore à découvert ? On ne devine pas.
const sensFlou = (c) => !!creux[c] && Number.isFinite(soldes[c]) && soldes[c] !== 0 && Math.abs(soldes[c]) !== creux[c];
const sensBloc = (c) => (sensFlou(c) ? `<div class="sens" data-k="sens"><small>Ce compte était à découvert. Et aujourd’hui ?</small>${segments("solde-sens", [["1", `Il y a ${eur(Math.abs(soldes[c]))}`], ["-1", "À découvert"]], "", { d: { v: c }, nom: "Au-dessus de zéro, ou à découvert" })}</div>` : "");
// À découvert : le bouton le dit, et le montant suivant reste à découvert tant qu'on ne l'éteint pas.
const rouge = (c) => moins[c] ?? soldes[c] < 0, enRouge = (c) => !sensFlou(c) && rouge(c), sansSigne = (v) => (Number.isFinite(v) ? Math.abs(v) : v);
// « C'est arrivé » : le solde proposé contient déjà cet argent. Sinon, valider sans rien toucher disait « 335 € de moins que prévu ».
function arriver(r) {
  const m = M(), c = m.comptes.some((x) => x.id === r.compte) ? r.compte : m.comptes[0]?.id; if (!Number.isFinite(soldes[c])) return;
  soldes[c] += r.montant; depart[c] = soldes[c]; arrivees.push(r); if (soldes[c] >= 0) { delete creux[c]; delete moins[c]; } else creux[c] = -soldes[c];
}
// Celle dont le jour est passé, sinon la seule attendue : c'est d'elle qu'on parle quand on touche « C'est arrivé ».
const arrivables = (m) => { const j = +auj().slice(8), L = m.revenus.filter((r) => !estPassee(r) && r.montant > 0), P = L.filter((r) => r.jour && r.jour <= j); return P.length ? P : L.length === 1 ? L : []; };
function ouvrirSoldes(generer = false, venues = false, repris = false) {
  alaDate();
  const m = M(), vieux = (c) => generer && c.soldeLe && c.soldeLe < auj(), J = generer || moisFini(m) ? null : soldesConnusDe(m); // le compte tout neuf d'une autre personne, pas encore noté, ne fait pas oublier les charges parties de celui-ci
  soldes = Object.fromEntries(m.comptes.map((c) => [c.id, vieux(c) || (moisFini(m) && !(c.soldeLe >= finDuMois(m.cle))) ? null : J ? J[c.id] : c.solde])); depart = { ...soldes }; if (J && !venues && !repris) for (const c of m.comptes) if (aRevoir(c, J)) soldes[c.id] = null; /* pas de découvert inventé : la case attend le vrai solde */ dits = {}; partis = []; combien = {}; venu = null; vu = hors = fait = reste = false; pas = 1; trou = null; pourGenerer = generer; arrivees = []; enMoins = null;
  moins = Object.fromEntries(m.comptes.filter((c) => (soldes[c.id] ?? c.solde) < 0).map((c) => [c.id, true])); creux = Object.fromEntries(m.comptes.filter((c) => (soldes[c.id] ?? c.solde) < 0).map((c) => [c.id, Math.abs(soldes[c.id] ?? c.solde)])); if (repris && finVue(m)) for (const c of m.comptes) { const v = lendemain(m, c).solde; soldes[c.id] = v; delete creux[c.id]; if (v < 0) moins[c.id] = true; else delete moins[c.id]; } if (venues) for (const r of arrivables(M())) { dits[r.id] = true; arriver(r); } ouvrir("soldes", soldesFeuille, { recul: reculer, pleine: () => pas > 1 });
}
function lancer() {
  const m = M(); vibrer([20, 60, 20, 60, 40]);
  scene(m, () => { maj(() => { m.genere ??= Date.now(); delete E.vus.essai; if (!E.serie.mois.includes(m.cle)) E.serie.mois.push(m.cle); }); scrollTo({ top: 0, behavior: "instant" }); const b = B(); if (b.fin >= 0 && etatMois(m, b).ciel !== "orage") setTimeout(() => pluie(30), 260); /* pas de fête quand ça va coincer */ vibrer(30); setTimeout(() => { recentrer({ force: true }); annoncer(`Fin ${moisNom(m.cle)}, il te ${b.finApres < 0 ? "manquera" : "restera"} ${eur(Math.abs(b.finApres))}`); }, 60); });
}

// --- changer de mois -----------------------------------------------------------------
const A = { an: 0 }, finisVus = () => Object.values(E.mois).filter((m) => m.genere && m.cle < moisReel()).length;
function moisFeuille() {
  const reel = moisReel(), pas = (n) => `<button class="rond ${n < 0 ? "recul" : ""}" data-a="mois-an" data-o="${n}" aria-label="Année ${A.an + n}">${ico("chevron-right", 22)}</button>`;
  const caseDe = (k) => {
    const cle = `${A.an}-${String(k + 1).padStart(2, "0")}`, m = E.mois[cle], b = m?.genere && bilanDe(m), v = b && b.finApres - reservePasNotee(m, cle < reel), mot = b ? eur(v, { rond: true }) : m ? "à finir" : "à préparer";
    return `<button class="m-case ${m ? "la" : ""} ${cle === E.courant ? "ici" : ""}" data-k="${cle}" data-a="${m ? "voir-mois" : "mois-preparer"}" data-v="${cle}"${cle === E.courant ? ' aria-current="true"' : ""}><b>${cap(moisNom(cle))}</b><span class="m-img">${b ? meteoDessin(meteo(b), 50) : ico(m ? "pencil" : "plus", 22)}</span><small class="${b && v < 0 ? "moins" : ""}">${mot}</small>${cle === reel ? "<i>ce mois-ci</i>" : ""}</button>`;
  };
  return feuille("Mes mois", `<div class="m-an">${pas(-1)}<b>${A.an}</b>${pas(1)}</div><div class="m-douze" data-k="${A.an}">${Array.from({ length: 12 }, (_, k) => caseDe(k)).join("")}</div>${finisVus() ? `<p class="aide">${ico("info", 16)} <span>Le montant : ce qu’il te restait à la fin du mois. Pour un mois pas fini, ce qui est prévu.</span></p>` : ""}${finisVus() > 1 ? bouton("Comparer mes mois", "aller", { cl: "creux", icone: "chart-column", d: { v: "mes-chiffres" } }) : ""}${revoirAnnee()}${supprimer(M())}`);
}
function preparerFeuille(cle) {
  const p = E.mois[moisModele(Object.keys(E.mois), cle)], nom = moisNom(cle), L = [["charges", "charge"], ["depenses", "catégorie"], ["revenus", "revenu"]].filter(([l]) => p[l].length).map(([l, s]) => pluriel(p[l].length, s));
  return feuille(`Préparer ${moisNom(cle, { annee: true })}`, `<p class="doux">Je reprends tes lignes ${deMois(p.cle)}${L.length ? ` : ${L.join(", ")}` : ""}. Tu revois les montants et tu mets tes soldes.</p>${cle < moisReel() ? `<p class="aide">${ico("info", 16)} Ce mois est déjà passé : tu le remplis comme tu t’en souviens.</p>` : ""}`, { pied: `${bouton(`Préparer ${nom}`, "nouveau-mois", { icone: "calendar-plus", d: { v: cle } })}${viseIA(cle) ? bouton("Le remplir avec mon IA", "baguette", { cl: "creux", icone: "wand-sparkles", d: { o: "ia", m: cle } }) : ""}` });
}
// Pépite peut proposer ces gestes avant même le choix du parcours : on y ramène d'abord.
const sansMois = () => { if (M()) return false; dire("Choisis d’abord ton parcours."); aller(E.intro ? "choix" : "intro", {}, { racine: true }); return true; };
const versMois = (cle) => { fermer("historique"); fermer("preparer"); maj(() => { E.courant = cle; }); aller("mois", {}, { racine: true }); };
const preparer = (cle) => ouvrir("preparer", () => (E.mois[cle] ? feuille("Mois prêt", "") : preparerFeuille(cle)), { petite: true });
const oter = (cle) => { const r = photo(); maj(() => { delete E.mois[cle]; E.courant = E.mois[moisReel()] ? moisReel() : moisModele(Object.keys(E.mois), cle); E.serie.mois = E.serie.mois.filter((k) => k !== cle); }); aller("mois", {}, { racine: true }); dire(`${cap(moisNom(cle, { annee: true }))} supprimé`, { annuler: r }); };
// Le montant écrit ici passe devant le calcul. Un DCA dégelé le suit, moins ce qui est versé en dehors de lui.
const choisirEp = (v) => maj(() => { const n = (E.mois[E.courant] = choisirEpargne(M(), v)), t = v ?? bilanDe(n).epargne; if (t && n.plan?.ecrit && !n.plan.valide && pasDe(n.plan) === 0) n.plan = { ...n.plan, montant: Math.max(0, t - horsPlan(n)) }; });
const gelerIci = (v, mot) => { const r = photo(); vibrer(); maj(() => { E.mois[E.courant] = { ...(v ? gelerReste(M(), v) : degeler(M())), gelVu: 1 }; }); dire(mot, { annuler: r }); };
const trouverPoste = (v) => M().depenses.find((x) => x.id === v)?.nom || "dépense";
const op = (d) => M().depenses.find((x) => x.id === d.e)?.ops.find((o) => o.id === d.v);
// Ce que Pépite sait de la feuille ouverte, et la remise à jour quand elle a changé la ligne entre-temps.
// Un virement lu dans un relevé, sans livret nommé : une question, une fois.
function livretFeuille(l, id) { const x = M()[l].find((y) => y.id === id), vers = l === "versements"; if (!x) return feuille("Livret", ""); return feuille(vers ? "Sur quel livret ?" : "De quel livret ?", `<p>${eur(x.montant)}${x.date ? ` le ${dateCourte(x.date)}` : ""}, lu sur ton relevé.</p><div class="liste">${livrets(E).map((a) => `<button class="ligne-info choix-livret" data-a="mis-livret-ok" data-l="${l}" data-v="${h(id)}" data-o="${a.id}"><span><b>${h(a.nom)}</b><small>${eur(a.valeur || 0)}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div><button class="lien" data-a="mis-livret-ok" data-l="${l}" data-v="${h(id)}">Aucun de ceux-là</button>`); }
const SUR_MIS = { sur: () => ({ ligne: V.neuf ? null : V.x.id, liste: "versements" }), relire: () => { if (V.neuf) return; const y = M().versements.find((z) => z.id === V.x.id); if (!y) return void fermer("mis"); V.x = { ...y }; } };
const SUR_REPRIS = { sur: () => ({ ligne: W.neuf ? null : W.x.id, liste: "revenus" }), relire: () => { if (W.neuf) return; const y = M().revenus.find((z) => z.id === W.x.id); if (!y) return void fermer("repris"); W.x = { ...y }; } };
const SUR_OP = { sur: () => ({ enveloppe: O.env, ligne: O.op?.id, liste: "ops" }), relire: () => { if (!O.op) return; const p = M().depenses.find((x) => x.ops?.some((o) => o.id === O.op.id)), y = p?.ops.find((o) => o.id === O.op.id); if (!y) return void fermer("op"); if (O.montant === O.op.montant) O.montant = y.montant; if (O.note === (O.op.note || "")) O.note = y.note || ""; if (O.env === O.de) O.env = p.id; O.de = p.id; O.op = y; } };
const mauvais = (el, v) => el.closest(".euro").classList.toggle("faux", Number.isNaN(v)), net = (v) => (Number.isNaN(v) ? null : v);

agir({
  generer: (d, el) => {
    const m = M(); if (!toutVert(m)) { secouer(el); const e = pagesDe(parcours()).find((x) => !estOk(x, m)); return dire(`Il reste « ${INFO[e].nom} »`, { ton: "non" }); }
    // Un solde d'un autre jour fausserait tout : une paye arrivée depuis n'y est pas. On le recopie avant de générer.
    if (soldeVieux(m, auj())) return ouvrirSoldes(true); taire(); lancer(); // le message d'avant ne cache pas le chiffre
  },
  // Rien n'est encore rempli : le mois change de nom. Sinon l'autre mois s'ouvre à part, et celui-ci reste tel quel.
  "mois-cle": (d) => { const m = M(); if (d.v === m.cle) return; if (commence(m) || m.charges.length || m.revenus.length || m.depenses.some((x) => x.budget !== null)) return faire("nouveau-mois", { v: d.v }); maj(() => { delete E.mois[m.cle]; m.cle = d.v; E.mois[d.v] = m; E.courant = d.v; }); },
  "nouveau-mois": (d) => {
    const cle = d.v || suivant(); if (E.mois[cle]) return versMois(cle);
    maj(() => {
      const p = E.mois[moisModele(Object.keys(E.mois), cle)], n = { ...moisSuivant(p, cle), reprise: p.cle };
      // Rempli après coup, à partir du solde du début du mois : tout est passé depuis.
      if (cle < moisReel()) Object.assign(n, { apres: true, charges: n.charges.map((x) => ({ ...x, etat: "passe" })), revenus: n.revenus.map((x) => ({ ...x, etat: "passe" })) });
      E.mois[cle] = n; E.courant = cle;
    });
    fermer("historique"); fermer("preparer"); aller("mois", {}, { racine: true }); dire(`${cap(moisNom(cle))} est prêt à remplir`); // sans « Annuler » : touché après un premier solde tapé, il effaçait tout le mois
  },
  "tout-valider": (d, el) => {
    if (!d.v) A.g = d.g === "1";
    if (!d.v && sorties(M()).length) return ouvrir("passees", passeesFeuille, { petite: true }); fermer("passees"); if (d.v === "voir") return faire("etape", { v: "charges" });
    const r = photo(), S = new Set(d.v === "oui" ? sorties(M()).map((c) => c.id) : []); if (S.size) maj(() => { const m = M(); m.charges = m.charges.map((c) => (S.has(c.id) ? marquer(m, c, true) : c)); });
    if (d.v === "non") { const N = new Set(sorties(M()).map((c) => c.id)); maj(() => { const m = M(); m.charges = m.charges.map((c) => (N.has(c.id) ? { ...c, main: true } : c)); }); } // « pas encore » : la date ne la contredit pas
    const { faites, restent } = validerRemplies(), n = faites.length; if (!n) return; if (A.g && !restent.length) { A.g = false; return void faire("generer", {}, el); } vibrer([12, 40, 24]); pluie(16, el); dire(`${pluriel(n, "étape")} validée${n > 1 ? "s" : ""}${restent.length ? `, encore ${restent.length}` : ", tout est vert"}`, { annuler: r });
  },
  historique: () => { if (sansMois()) return; A.an = +E.courant.slice(0, 4); ouvrir("historique", moisFeuille); },
  "mois-an": (d) => { A.an += +d.o; rendre(); },
  "mois-pas": (d) => { const cle = decaler(E.courant, +d.o); vibrer(8); if (E.mois[cle]) versMois(cle); else preparer(cle); },
  "mois-preparer": (d) => preparer(d.v),
  "voir-mois": (d) => versMois(d.v),
  "mois-suppr": () => { const m = M(); confirmer({ titre: `Supprimer ${moisNom(m.cle, { annee: true })} ?`, texte: m.genere ? "Ses soldes, ses lignes et ses dépenses notées seront effacés." : "Tout ce que tu as rempli dans ce mois sera effacé." }, () => oter(m.cle)); },
  "copie-voir": () => { maj(() => { E.vus.copie = Date.now(); }); aller("plus", {}, { racine: true }); setTimeout(() => { const el = document.querySelector('[data-a="sauver"]'); el?.scrollIntoView({ block: "center", behavior: calme() ? "instant" : "smooth" }); el?.focus({ preventScroll: true }); }, 120); },
  "copie-non": () => maj(() => { E.vus.copie = Date.now(); }),
  // Attendu en septembre, toujours pas là en octobre : il change de mois, au lieu de se perdre.
  "revenus-tard": () => { const n = apresLui(M()); if (!n) return; const r = photo(), a = moisNom(M().cle), L = M().revenus.filter((x) => !estPassee(x) && !x.reporte && x.montant > 0); vibrer(); maj(() => { const m = M(); [E.mois[m.cle], E.mois[n.cle]] = reporterRevenus(m, n, L, id, (x) => `${x.nom} (${a})`.slice(0, 40)); }); dire(`${eur(somme(L, (x) => x.montant))} de plus à recevoir en ${moisNom(n.cle)}`, { annuler: r }); },
  "revenus-arrives": () => { const r = photo(); vibrer(); maj(() => { const m = M(); m.revenus = m.revenus.map((x) => (estPassee(x) || !(x.montant > 0) ? x : marquer(m, x, true, false))); }); dire("C’est noté : tout est arrivé", { annuler: r }); },
  "mois-epargne": () => document.querySelector(".page-mois .epargne")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }),
  "charge-partie": (d, el) => { const c = M().charges.find((x) => x.id === d.v), r = photo(); if (!c) return; maj(() => { const m = M(); m.charges = m.charges.map((x) => (x.id === d.v ? marquer(m, x, true, true) : x)); }); vibrer(); if (B().finApres >= 0) pluie(16, el); dire(`« ${c.nom} » n’est plus à venir`, { annuler: r }); },
  "charge-reste": (d) => { vibrer(8); maj(() => { const m = M(); m.charges = m.charges.map((x) => (x.id === d.v ? { ...x, ...(x.jour ? { pasDedans: true } : { main: true }) } : x)); }); }, // datée, elle se cochera toute seule demain, en plus du solde
  "corrige-ok": () => { vibrer(8); maj(() => { delete M().corrige; }); },
  "corrige-non": () => { const r = photo(); vibrer(8); maj(() => { const m = M(), S = new Set(m.corrige || []); m.charges = m.charges.map((x) => (S.has(x.id) ? marquer(m, x, false) : x)).map((x) => (S.has(x.id) ? { ...x, main: true } : x)); delete m.corrige; }); dire("C’est noté, encore à payer", { annuler: r }); },
  "mon-calcul": () => { vibrer(6); ouvrir("mon-calcul", () => feuille("Pourquoi ce chiffre ?", `${monCalcul()}<div class="liens"><button class="lien" data-a="fiche-aide" data-v="chiffre-different">Pourquoi a-t-il changé depuis hier ?</button><button class="lien" data-a="fiche-aide" data-v="ecart-avec-banque">Ma banque ne dit pas la même chose</button></div>`)); },
  "fiche-aide": (d) => d.v === "solutions" ? ouvrir("solutions", () => solutionsFeuille(d.pour)) : ouvrir("fiche-aide", () => { const F = fiches(rendre), f = F?.FAQ.find((x) => x.id === d.v); return f ? feuille(h(f.q), `${f.id === "reste-fin-de-mois" ? monCalcul() : ""}<div class="fiche-r">${riche(F.texteDe(f, parcours()))}${source(f)}</div>`) : feuille("Aide", F ? "" : `<p class="aide attente" role="status">${ico("loader-circle", 18)} La réponse arrive…</p>`); }),
  partage: (d) => { vibrer(8); maj(() => { E.reglages.partage = d.o; }); },
  virer: (d, el) => { const r = photo(); vibrer(); maj(() => { E.mois[E.courant] = virer(M(), { de: d.de, vers: d.vers, montant: +d.m }, id()); }); dire("Virement noté, tes soldes suivent", { annuler: r }); },
  devirer: (d) => maj(() => { E.mois[E.courant] = devirer(M(), d.v); }),
  // argent mis de côté
  "mis-neuf": () => { const compte = compteHabituel(); Object.assign(V, { neuf: true, livret: livretHabituel(), x: { ...(compte ? { compte } : {}), id: id(), montant: (B().voulu === undefined ? B().maintenant : B().aMettre) || null, inclus: false, date: auj() } }); ouvrir("mis", misFeuille, SUR_MIS); },
  "mis-sur": (d) => { V.livret = d.v || null; vibrer(6); rendre(); },
  "mis-sorte": (d) => { if (d.v) V.x.sorte = d.v; else delete V.x.sorte; vibrer(6); rendre(); },
  "mis-ouvrir": (d) => { const v = mouvementDe(E, M().cle, "versements", d.v); if (v?.seul) return faire("mv-voir", { v: v.a.id, op: v.op.id }); const x = M().versements.find((y) => y.id === d.v); if (x) { Object.assign(V, { neuf: false, x: { ...x } }); ouvrir("mis", misFeuille, SUR_MIS); } },
  "mis-montant": (d, el) => { const v = lire(el.value); mauvais(el, v); V.x.montant = v === null ? null : Math.abs(v); rendre(); },
  "mis-nom": (d, el) => { const n = el.value.trim().slice(0, 40); if (n) V.x.nom = n; else delete V.x.nom; }, "mis-nomme": (d) => { V.x.nom = d.v; vibrer(6); rendre(); },
  "refaire-voir": (d) => { const x = ligneARefaire(d.v); if (!x) return; Object.assign(V, { neuf: true, livret: null, x: { id: id(), montant: x.montant, inclus: false, date: auj(), ...(x.nom ? { nom: x.nom } : {}), ...(x.sorte ? { sorte: x.sorte } : {}), ...(M().comptes.some((c) => c.id === x.compte) ? { compte: x.compte } : {}) } }); ouvrir("mis", misFeuille, SUR_MIS); },
  "mis-compte": (d) => { V.x.compte = d.v; vibrer(8); rendre(); },
  "mis-inclus": () => { V.x.inclus = !V.x.inclus; rendre(); },
  "mis-ok": (d, el) => { if (!V.x.montant) { secouer(el); return dire("Mets un montant.", { ton: "non" }); } if (V.neuf && M().comptes.length > 1 && !V.x.compte) { secouer(el); return dire("Dis-moi de quel compte il est parti.", { ton: "non" }); } const sous = (misDessous()?.apres ?? 0) < 0 ? misDessous() : null; maj(() => { const m = M(), { inclus, ...y } = V.x, x = inclus ? { ...y, inclus } : y; m.versements = V.neuf ? [...m.versements, x] : m.versements.map((z) => (z.id === x.id ? x : z)); const P0 = V.neuf && x.nom && x.compte && Array.isArray(E.planCote) ? E.planCote.find((z) => z.nom === x.nom && !z.compte) : null; if (P0) P0.compte = x.compte; if (V.neuf && V.livret && !x.sorte && relierMis(E, { cle: m.cle, liste: "versements", id: x.id, actif: V.livret }, auj())) noterPatrimoine(); }); vibrer(); const trop = motDuMis(B()), sur = V.neuf && placeDe(E, M().cle, "versements", V.x.id); fermer("mis"); dire(sous ? `C’est noté. « ${sous.nom} » passe à ${eur(sous.apres)} : regarde ce que tu peux garder.` : trop ? `C’est noté. ${trop}` : sur ? `C’est noté. « ${sur.nom} » : ${eur(sur.valeur)}` : V.neuf ? "C’est noté, bien joué" : "C’est modifié"); },
  "ep-prudent": (d) => { const r = photo(); vibrer(8); maj(() => { E.mois[E.courant] = choisirEpargne(M(), +d.v); }); dire(+d.v ? `Ton épargne du mois : ${eur(+d.v)}` : "Tu gardes tout ce mois-ci", { annuler: r }); },
  "ep-voulu": (d, el) => { const v = lire(el.value); mauvais(el, v); if (!Number.isNaN(v)) choisirEp(v === null ? null : Math.abs(v)); },
  "ep-conseil": (d) => { choisirEp(+d?.v || null); vibrer(8); },
  // Un peu moins, un peu plus : 10 € d'un coup sous 200 €, 50 € au-dessus, sur des sommes rondes. Jamais sous ce qui est déjà parti.
  "ep-pas": (d) => { const b = B(), o = +d.o, n = b.voulu ?? b.epargne, p = n + (o < 0 ? -1 : 0) < 20000 ? 1000 : 5000, v = Math.max(b.dejaPlace, o < 0 ? (Math.ceil(n / p) - 1) * p : (Math.floor(n / p) + 1) * p); choisirEp(v); vibrer(6); },
  "ep-geler": (d, el) => { const b = B(), v = b.aMettre; if (!v || b.finApres < v) { secouer(el); return dire(v ? "Tu n’as pas cette somme ce mois-ci. Baisse un peu le montant." : "Mets un montant.", { ton: "non" }); } gelerIci(v, `${eur(b.dejaPlace + v)} gelés`); vibrer([12, 30, 12]); },
  "gel-ouvrir": () => { G.v = (M().gel ? B().gelReste : B().aMettre ?? B().resteAPlacer) || null; ouvrir("gel", gelFeuille); },
  "gel-montant": (d, el) => { const v = lire(el.value); mauvais(el, v); G.v = v === null ? null : Math.abs(v); rendre(); },
  "gel-ok": (d, el) => { if (!G.v) { secouer(el); return dire("Mets un montant.", { ton: "non" }); } gelerIci(G.v, `${eur(G.v)} gelés`); vibrer([12, 30, 12]); fermer("gel"); },
  "gel-reduire": (d) => gelerIci(+d.v, `Réduit à ${eur(+d.v + B().dejaPlace)}`),
  // Le montant redevient libre : celui de l'épargne, et celui du DCA s'il était validé. La répartition reste écrite.
  degeler: () => { const r = photo(), dca = planGele(M().plan), v = B().gel; vibrer(); maj(() => { E.mois[E.courant] = { ...degelerDca(degeler(M())), gelVu: 1, ...(v ? { voulu: v } : {}) }; }); dire(dca ? "Montant dégelé, ta répartition est gardée" : "Épargne dégelée", { annuler: r }); },
  "dca-montant-change": () => { maj(() => { E.mois[E.courant] = { ...degelerDca(degeler(M())), gelVu: 1 }; }); aller("dca"); }, "gel-garder": (d) => gelerIci(+d.v, `${eur(+d.v)} gelés`), "gel-non": () => gelerIci(null, "D’accord, je n’en parle plus"),
  "sol-depenses": () => { fermer("solutions"); aller("etape", { v: "depenses" }); },
  // « Pas encore » : la question se tait jusqu'à demain, et le mois dit alors ce qui tient sans cet argent.
  "pas-encore": () => { const L = aConfirmer(M()).map((r) => r.id); vibrer(8); maj(() => { for (const r of M().revenus) if (L.includes(r.id)) r.pasEncore = auj(); }); dire(L.length > 1 ? "D’accord. Je compte sans, et je te redemande demain." : "D’accord. Je compte sans lui, et je te redemande demain."); },
  "sol-arrive": () => { fermer("solutions"); faire("soldes", { v: "arrive" }); },
  "sol-livret": (d) => { fermer("solutions"); aller("actif", { v: d.v }); },
  "repris-neuf": () => { Object.assign(W, { neuf: true, x: { id: id(), nom: "Argent repris", icone: "piggy-bank", montant: null, compte: M().comptes[0]?.id, etat: "passe", unefois: true, repris: true, ...(M().cle === moisReel() ? { jour: new Date().getDate() } : {}) } }); ouvrir("repris", reprisFeuille, SUR_REPRIS); },
  "repris-ouvrir": (d) => { const v = mouvementDe(E, M().cle, "revenus", d.v); if (v?.seul) return faire("mv-voir", { v: v.a.id, op: v.op.id }); const x = M().revenus.find((y) => y.id === d.v); if (x) { Object.assign(W, { neuf: false, x: { ...x } }); ouvrir("repris", reprisFeuille, SUR_REPRIS); } },
  "repris-montant": (d, el) => { const v = lire(el.value); mauvais(el, v); W.x.montant = v === null ? null : Math.abs(v); }, "repris-compte": (d) => { W.x.compte = d.v; vibrer(8); rendre(); }, "repris-inclus": () => { W.x.etat = W.x.etat === "inclus" ? "passe" : "inclus"; rendre(); },
  "repris-ok": (d, el) => { if (!W.x.montant) { secouer(el); return dire("Mets un montant.", { ton: "non" }); } maj(() => { const m = M(), x = { ...W.x, repris: true }; m.revenus = W.neuf ? [...m.revenus, x] : m.revenus.map((z) => (z.id === x.id ? x : z)); }); vibrer(); fermer("repris"); dire(W.neuf ? "C’est noté, ton compte suit" : "C’est modifié"); },
  "repris-suppr": (d, el) => { const v = mouvementDe(E, M().cle, "revenus", d.v); if (v?.seul) return faire("mv-oter", { v: v.a.id, op: v.op.id }, el); const r = photo(); maj(() => { const m = M(); m.revenus = m.revenus.filter((x) => x.id !== d.v); }); dire("Supprimé", { annuler: r }); },
  "mis-suppr": (d, el) => { const v = mouvementDe(E, M().cle, "versements", d.v); if (v?.seul) return faire("mv-oter", { v: v.a.id, op: v.op.id }, el); const r = photo(), lie = placeDe(E, M().cle, "versements", d.v), avant = lie?.valeur; maj(() => { const m = M(); m.versements = m.versements.filter((x) => x.id !== d.v); }); const g = bilanDe(M()).gelReste, suit = lie && E.actifs.find((a) => a.id === lie.id)?.valeur !== avant; dire(`Supprimé${suit ? `, aussi sur « ${lie.nom} »` : ""}${g >= 100 ? `. Tes ${eur(g)} sont de nouveau gelés` : ""}`, { annuler: r }); },
  "mis-livret": (d) => ouvrir("mis-livret", () => livretFeuille(d.l, d.v), { petite: true }),
  "mis-livret-ok": (d) => { const r = photo(); fermer("mis-livret"); if (!d.o) { maj(() => { const x = M()[d.l].find((y) => y.id === d.v); if (x) x.ailleurs = true; }); return dire("D’accord, je ne te le demande plus", { annuler: r }); } const a = E.actifs.find((y) => y.id === d.o); maj(() => relierMis(E, { cle: M().cle, liste: d.l, id: d.v, actif: d.o }, auj())); vibrer(); const n = E.actifs.find((y) => y.id === d.o); dire(n.valeur !== a.valeur ? `« ${n.nom} » : ${eur(n.valeur)}` : `« ${n.nom} » le compte déjà`, { annuler: r }); },
  // dépenses notées
  env: (d) => ouvrir("env", () => envFeuille(d.v), { sur: () => ({ enveloppe: d.v }) }),
  "op-neuve": (d) => { if (sansMois()) return; const m = M(); if (!m.depenses.length) return ligneNeuve("depenses"); const env = d.v || (m.depenses.length === 1 ? m.depenses[0].id : null); Object.assign(O, { cat: null, env, montant: null, note: "", op: null, de: null, choisi: false, date: auj(), avant: "", autre: false, dit: null, deux: null }); if (d.prix) Object.assign(O, { montant: d.prix, date: d.jour, note: d.mot || "", autre: ![auj(), hier()].includes(d.jour) && "x" }); /* dite dans la loupe */ O.compte = dernierPayeur(m.depenses.find((x) => x.id === env)); fermer("env"); ouvrir("op", opFeuille, SUR_OP); },
  "op-ouvrir": (d) => { const o = op(d); if (!o) return; Object.assign(O, { cat: null, autre: false, dit: null, env: d.e, de: d.e, op: o, montant: o.montant, note: o.note || "", date: o.date || "", avant: o.date || "", choisi: true, compte: o.compte ?? M().depenses.find((x) => x.id === d.e).compte }); O.deCompte = O.compte; fermer("env"); ouvrir("op", opFeuille, SUR_OP); },
  "op-montant": (d, el) => { const v = lire(el.value); mauvais(el, v); O.montant = v; rendre(); },
  "op-cat": (d) => { O.cat = d.v || ""; O.neuf = id(); O.env = null; if (!O.choisi) O.compte = dernierPayeur(sienne(M())) || O.compte; vibrer(8); rendre(); },
  "op-nom": (d, el) => { O.cat = el.value; if (!O.choisi) O.compte = dernierPayeur(sienne(M())) || O.compte; rendre(); },
  "op-env": (d) => { O.cat = null; O.env = d.v; const x = M().depenses.find((y) => y.id === d.v); if (!O.choisi || !payeurs(x).includes(O.compte)) O.compte = dernierPayeur(x); vibrer(8); rendre(); },
  "op-compte": (d) => { O.compte = d.v; O.choisi = true; vibrer(8); rendre(); },
  "op-note": (d, el) => { O.note = el.value; }, "op-date": (d, el) => { O.date = el.value; O.dit = null; rendre(); },
  "op-quand": (d) => { vibrer(8); O.dit = null; O.autre = ["x", "p"].includes(d.o) && d.o; if (d.o === "p") O.date = O.date > auj() ? O.date : demain(); else if (d.o !== "x") O.date = d.o === "1" ? hier() : auj(); else if (O.date > auj()) O.date = hier(); rendre(); },
  "op-deja": (d) => { vibrer(8); O.dit = d.o === "1"; rendre(); },
  "op-encore": (d, el) => faire("op-ok", { encore: 1 }, el),
  "op-ok": (d, el) => {
    O.encore = !!d.encore;
    const non = (t) => { secouer(el); dire(t, { ton: "non" }); }; if (Number.isNaN(O.montant)) return non("Ce montant n’est pas lisible."); if (!O.montant) return non("Mets un montant."); const x = sienne(M()); if (!x) { const nom = O.cat !== null; setTimeout(() => document.querySelector(`.voile:not(.sort) ${nom ? '[data-i="op-nom"]' : '[data-a="op-env"]'}`)?.focus(), 30); return non(nom ? "Écris le nom de la catégorie." : "Choisis une catégorie."); }
    // Une date touchée, ou une dépense notée dans un autre mois que celui d'aujourd'hui : elle doit être vraie, et comptée au bon endroit.
    const ici = E.courant; if (O.op ? O.date !== O.avant : ici !== moisReel() || O.date !== auj()) {
      const futur = O.date > auj(), k = moisDeDate(O.date, futur ? "9999" : auj()); if (!k) return non("Cette date n’existe pas."); if (futur && O.montant < 0) return non("Un remboursement se note le jour où il arrive.");
      if (futur && k !== ici) return E.mois[k] && k > ici ? garderOp(el, k) : non(`${cap(moisNom(k, { annee: k.slice(0, 4) !== ici.slice(0, 4) }))} n’est pas encore prêt. Prépare d’abord ce mois, ou choisis une date plus proche.`);
      if (k !== ici && !E.mois[k] && !voisin(k)) return non(`${cap(moisNom(k, { annee: true }))} n’est pas dans tes mois. Change la date, ou prépare d’abord ce mois.`);
      if (k !== ici && (O.op || O.garde !== `${ici} ${k}`)) return ouvrir("op-mois", opMoisFeuille, { petite: true });
    }
    // La même dépense, le même jour, dans le même poste : presque toujours une deuxième saisie. On prévient une fois, et un doigt qui tremble ne compte pas pour un oui.
    const cle = `${E.courant} ${x.id} ${O.montant} ${O.date}`; if (!O.op && x.ops?.some((o) => o.montant === O.montant && o.date === O.date) && !(O.deux?.cle === cle && Date.now() - O.deux.t > 700)) { if (O.deux?.cle !== cle) O.deux = { cle, t: Date.now() }; secouer(el); return dire(`${eur(O.montant)} dans « ${x.nom} », c’est déjà noté ce jour-là. Touche encore pour l’ajouter une deuxième fois.`, { ton: "demande" }); }
    const D = dejaLa(M()); if (D.demande && D.oui === null) { secouer(document.querySelector(".voile:not(.sort) .deja") || el); return dire("Dis-moi si ton solde compte déjà cette dépense.", { ton: "non" }); }
    garderOp(el, ici);
  },
  "op-ranger": (d, el) => { const k = moisDeDate(O.date, auj()); fermer("op-mois"); if (d.v === E.courant && !O.op) O.garde = `${E.courant} ${k}`; garderOp(el, d.v); }, // la réponse vaut pour les prochaines dépenses du même genre, jusqu'à la fermeture
  "op-suppr": (d) => { const r = photo(), o = op(d); fermer("op"); maj(() => { const x = M().depenses.find((y) => y.id === d.e); x.ops = x.ops.filter((y) => y.id !== d.v); accorderLies(E, E.courant, d.v); }); dire(o ? `Supprimé : ${o.note || trouverPoste(d.e)}, ${eur(o.montant)}` : "Dépense supprimée", { annuler: r }); },
  // soldes
  soldes: (d) => { if (sansMois()) return; ouvrirSoldes(false, d?.v === "arrive", d?.v === "lendemain"); }, // « c'est arrivé » : la paye est déjà cochée
  // Dits à Pépite : { mois, compte: montant }. La même feuille, déjà remplie.
  "soldes-dits": ({ mois: k, ...V }) => {
    if (k && k !== E.courant && E.mois[k]) maj(() => { E.courant = k; }); if (sansMois()) return; const seul = !!document.querySelector('.voile[data-k="soldes"]:not(.sort)'); if (!seul) ouvrirSoldes(); pas = 1;
    for (const c of M().comptes) if (Number.isFinite(V[c.id])) { soldes[c.id] = V[c.id]; moins[c.id] = V[c.id] < 0; delete creux[c.id]; } rendre();
  },
  "solde-neuf": (d, el) => { const signe = /^\s*[-−–]/.test(el.value), v = lireSolde(el, moins, d.v); mauvais(el, v); if (signe) delete creux[d.v]; soldes[d.v] = v; rendre(); },
  "solde-sens": (d) => { moins[d.v] = d.o === "-1"; soldes[d.v] = +d.o * Math.abs(soldes[d.v]); delete creux[d.v]; vibrer(8); rendre(); },
  "arrive-reste": (d) => { if (!/^(?:partie|tout):/.test(venu || "")) return; reste = true; venu = `${d.v}:${venu.slice(venu.indexOf(":") + 1)}`; vibrer(8); rendre(); },
  "avant-dire": (d) => { const x = M().depenses.find((y) => y.id === d.v); if (!x || !compteDepuis(x)) return; AV.v = d.v; AV.montant = partiAvant(x) || null; ouvrir("avant", avantFeuille, { petite: true }); },
  "avant-montant": (d, el) => { const v = lire(el.value); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); if (Number.isNaN(v)) return; AV.montant = v === null ? null : Math.abs(v); rendre(); },
  "avant-ok": (d) => { const x = M().depenses.find((y) => y.id === AV.v), r = photo(); if (!x || !compteDepuis(x)) return fermer("avant"); const v = d.o === "0" ? 0 : AV.montant; if (v === null) return dire("Mets un montant, ou touche « Rien avant ».", { ton: "non" }); fermer("avant"); vibrer(); maj(() => { const m = M(), neuf = direAvant(m, x, v, id()); m.depenses = m.depenses.map((y) => (y.id === x.id ? neuf : y)); }); dire(`« ${x.nom} » : ton budget se compte maintenant sur tout le mois`, { annuler: r }); },
  "arrive-de": (d) => { reste = false; venu = venu === d.v ? null : d.v; vibrer(8); rendre(); },
  "solde-signe": (d) => { const flou = sensFlou(d.v); delete creux[d.v]; moins[d.v] = flou || !rouge(d.v); if (soldes[d.v]) soldes[d.v] = flou ? -Math.abs(soldes[d.v]) : -soldes[d.v]; vibrer(8); rendre(); },
  "solde-pareil": (d) => { soldes[d.v] = d.o ? +d.o : M().comptes.find((c) => c.id === d.v)?.solde ?? null; vibrer(8); rendre(); },
  "ecart-combien": (d, el) => { const v = lire(el.value); mauvais(el, v); combien[d.v] = v; vu = false; rendre(); },
  "ecart-ou": (d) => { const la = partis.includes(d.v); partis = la ? partis.filter((x) => x !== d.v) : [...partis, d.v]; delete combien[d.v]; vu = false; vibrer(8); rendre(); },
  "solde-vu": () => { vu = !vu; vibrer(8); rendre(); }, "solde-recul": (d) => revenir(+d.v), "solde-parti": () => { hors = !hors; vibrer(8); rendre(); }, "solde-hors": () => { hors = true; venu = null; versPas(!fait && aCocher(M()).length ? 2 : 3); },
  "solde-passe": (d) => { const m = M(), x = aCocher(m).find((y) => y.id === d.v); if (!x) return; dits[x.id] = !coche(m, x); const a = arrivees.find((r) => r.id === x.id), k = a && (m.comptes.some((c) => c.id === a.compte) ? a.compte : m.comptes[0].id); if (a && dits[x.id] === false && soldes[k] === depart[k]) { soldes[k] -= a.montant; depart[k] = soldes[k]; arrivees = arrivees.filter((r) => r !== a); } venu = null; vu = false; vibrer(8); rendre(); },
  "solde-partie": (d) => { reste = false; dits[d.v] = false; venu = `partie:${d.v}`; enMoins = d.v; vibrer(8); rendre(); },
  "soldes-ok": (d, el) => {
    const m0 = M(), v = m0.comptes.map((c) => soldes[c.id]); if (v.some((x) => !Number.isFinite(x))) { secouer(el); return dire(v.some(Number.isNaN) ? "Un solde n’est pas lisible." : "Il manque un solde.", { ton: "non" }); }
    const flou = m0.comptes.find((c) => sensFlou(c.id)); if (flou) { secouer(document.querySelector(".voile:not(.sort) .sens") || el); return dire(`« ${compteNom(flou.id)} » : au-dessus de zéro, ou à découvert ?`, { ton: "non" }); }
    const X = ecart(m0); if (!dit(m0, X)) {
      if (pas === 1) { const tri = trierArrivees(m0, X); if (tri) { trou = X; versPas(2); return dire(`${eur(tri.la)} : c’est ${tri.nom}. ${tri.non} n’est pas encore arrivé ?`, { ton: "demande" }); } trou = toutLEcart(m0); if (trou.montant < 100 && trou.trop < 100) trou = X; return versPas(X.route.length || !aCocher(m0).length ? 3 : 2); } if (pas === 2) { fait = true; return versPas(3); }
      const o = partis.length && oublis(m0, X).length; const bloc = document.querySelector(`.voile:not(.sort) .ecart[data-k="${o ? "oublis" : X.trop ? "arrivee" : "ecart"}"]`); bloc?.scrollIntoView?.({ block: "nearest", behavior: calme() ? "auto" : "smooth" }); secouer(bloc || el); return dire(X.trop && venu?.startsWith("partie:") ? "Et le reste, il arrive plus tard ?" : o ? "Dis-moi si c’est déjà parti, juste au-dessus." : X.montant && partis.length > 1 && !partage(X) ? (partis.some((v) => v !== finale() && !(combien[v] > 0)) ? "Dis-moi combien pour chaque réponse." : `C’est plus que les ${eur(X.montant)} à expliquer.`) : X.trop ? `Dis-moi d’où viennent ces ${eur(X.trop)}.` : `Dis-moi où sont partis ces ${eur(X.montant)}, ou touche « Autre chose ».`, { ton: "non" });
    }
    const suite = pourGenerer, r = photo(), encore = new Set(pas > 1 ? aCocher(m0).filter((x) => x.l === "charges" && !coche(m0, x)).map((x) => x.id) : []); maj(() => { const m = apresPhoto(M(), X); const jour = m.cle < moisReel() ? moisFini(m) && finDuMois(m.cle) : auj(); E.mois[E.courant] = laissees(jour ? { ...m, comptes: m.comptes.map((c) => ({ ...c, soldeLe: jour })) } : m); const N = new Set(encore.size ? aDemander(M()).filter((x) => encore.has(x.id)).map((x) => x.id) : []); if (N.size) M().charges = M().charges.map((x) => (N.has(x.id) ? { ...x, ...(x.jour ? { pasDedans: true } : { main: true }) } : x)); /* « pas encore » : déjà répondu */ }); fermer("soldes"); vibrer(); if (suite) return void lancer(); dire("Soldes à jour", { annuler: r });
  },
});
